import { lessonBooks, type Lesson } from "./gdc-lessons";
import { getTuning, intervalLabel, keys, pitchClass, scales, scaleChords, spellNotes, type Scale } from "./gdc-scales";
import { regions, shapes, makeExercise, type Pattern, type ShapeId } from "./gdc-exercises";
import { attachTuner } from "./gdm-tuner";
import {
  drawShareCardFrame,
  renderShareCardGif,
  renderShareCardPng,
  type ShareCardMode,
  type ShareCardSnapshot,
} from "./gdm-share-card";
function element<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}
const input = (id: string) => element<HTMLInputElement>(id);
const select = (id: string) => element<HTMLSelectElement>(id);
const number = (id: string) => Number(input(id).value);
const status = element("status");
const statusMessage = element("status-message");
let statusAnimation: Animation | undefined;
let goalMessageUntil = 0;
let latestStatus = "Ready";
function scrollStatus() {
  statusAnimation?.cancel();
  const distance = statusMessage.scrollWidth - status.clientWidth + 8;
  if (distance <= 8 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  statusAnimation = statusMessage.animate(
    [{ transform: "translateX(0)", offset: 0 }, { transform: "translateX(0)", offset: .15 },
     { transform: "translateX(-" + distance + "px)", offset: .85 },
     { transform: "translateX(-" + distance + "px)", offset: 1 }],
    { duration: Math.max(2200, distance * 35), direction: "alternate", iterations: Infinity },
  );
}
new ResizeObserver(scrollStatus).observe(status);
function showStatus(value: string) {
  if (statusMessage.textContent === value) return;
  statusMessage.textContent = value;
  status.title = value;
  scrollStatus();
}
const write = (id: string, value: string) => {
  if (id === "status") {
    latestStatus = value;
    if (Date.now() >= goalMessageUntil) showStatus(value);
  } else element(id).textContent = value;
};
function bounded(id: string) {
  const field = input(id);
  const value =
    field.value === "" ? Number(field.defaultValue) : Math.round(number(id));
  return Math.min(Number(field.max), Math.max(Number(field.min), value));
}
const accents: Record<string, number[]> = {
  "4/4": [2, 1, 1, 1],
  "3/4": [2, 1, 1],
  "6/8": [2, 1, 1, 3, 1, 1],
  "5/4": [2, 1, 1, 3, 1],
  "7/8": [2, 1, 3, 1, 3, 1, 1],
  "12/8": [2, 1, 1, 3, 1, 1, 3, 1, 1, 3, 1, 1],
};
const states = ["Mute", "Base", "Accent", "Secondary"];
let pattern: number[] = [];
let sequence: ({ midi: number; string: number; fret: number } | null)[] = [];
let cursor = 0;
let iteration = 0;
let freeformRampBars = 0;
let chordNames: string[] = [];
let triads: number[][] = [];
let barNumber = 0;
let displayedBar = 0;
let displayedNote = -1;
let gearStep = 0;
let currentKeyPitch = 4;
let mapLabelMode: "notes" | "intervals" | "dots" = "notes";
let showChordTonesOnMap = true;
let activeChordPitches: number[] = [];
let activeChordRoot = -1;
let activeChordLabel = "";
let loopedBar: number | null = null;
let lastMapArgs: [string, number, Scale, string[]] | null = null;

function activeTuning() {
  return getTuning(select("tuning")?.value || "standard");
}

function syncBarLoopUi() {
  const clearBtn = element<HTMLButtonElement>("clear-bar-loop");
  if (clearBtn) {
    clearBtn.hidden = loopedBar === null;
    if (loopedBar !== null) clearBtn.textContent = "Unlock Bar " + (loopedBar + 1);
  }
}

const BPM_MEMORY_KEY = "gdc.bpmMemory.v1";
let bpmMemory: Record<string, number> = (() => {
  try {
    const raw = JSON.parse(localStorage.getItem(BPM_MEMORY_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
})();

function bpmMemoryKey() {
  return `${keys[currentKeyPitch]}|${select("scale").value}|${select("shape").value}`;
}

function saveBpmMemory() {
  try {
    localStorage.setItem(BPM_MEMORY_KEY, JSON.stringify(bpmMemory));
  } catch {}
}

function recordBpmMemory(bpm: number) {
  const key = bpmMemoryKey();
  const clamped = Math.min(300, Math.max(30, Math.round(bpm)));
  if (bpmMemory[key] === clamped) return;
  bpmMemory[key] = clamped;
  saveBpmMemory();
  syncBpmMemoryChip();
}

function syncBpmMemoryChip() {
  const chip = element<HTMLButtonElement>("bpm-memory");
  if (!chip) return;
  const saved = bpmMemory[bpmMemoryKey()];
  const current = bounded("bpm");
  if (Number.isFinite(saved) && saved >= 30 && saved <= 300 && saved !== current) {
    chip.hidden = false;
    chip.textContent = "Last: " + saved + " BPM";
    chip.dataset.bpm = String(saved);
  } else {
    chip.hidden = true;
    chip.textContent = "";
    delete chip.dataset.bpm;
  }
}

function syncMapChordHighlights() {
  const badge = element("map-chord-badge");
  if (badge) {
    badge.textContent =
      showChordTonesOnMap && activeChordLabel ? "CHORD · " + activeChordLabel : "";
  }
  const table = element("scale-frets");
  if (!table) return;
  table.querySelectorAll<HTMLTableCellElement>("td[data-pitch]").forEach((cell) => {
    const pitch = Number(cell.dataset.pitch);
    const inChord = showChordTonesOnMap && activeChordPitches.includes(pitch);
    cell.classList.toggle("chord-tone", inChord);
    cell.classList.toggle("chord-root", inChord && pitch === activeChordRoot);
  });
}

function progression() {
  const slots = [0, 1, 2, 3].map((i) => number("chord" + i))
    .filter((i) => i >= 0 && i < triads.length);
  return slots.length ? slots : [0];
}
function showChords(active = -1) {
  const strip = element("changes");
  const degree = progression()[Math.max(0, active)];
  const pitches = triads[degree]?.map((n) => n % 12) ?? [];
  activeChordPitches = pitches;
  activeChordRoot = pitches[0] ?? -1;
  activeChordLabel = chordNames[degree] ?? "";
  element("keyboard")
    .querySelectorAll<HTMLElement>("i")
    .forEach((key) => {
      key.classList.toggle(
        "in-chord",
        pitches.includes(Number(key.dataset.pitch)),
      );
    });
  strip.replaceChildren(
    ...progression().map((deg, i) => {
      const chip = document.createElement("span");
      chip.textContent = chordNames[deg];
      if (i === active) chip.className = "current";
      return chip;
    }),
  );
  syncMapChordHighlights();
}
function rhythm() {
  write(
    "rhythm",
    select("meter").value +
      " · " +
      bounded("bpm") +
      " BPM · " +
      pattern.length * number("division") +
      " notes/bar",
  );
}
function arrange() {
  select("theory-key").value = select("key").value;
  const name = select("key").selectedOptions[0].text;
  const key = pitchClass(name);
  currentKeyPitch = key;
  const mode = select("scale").value;
  const scale = scales[mode];
  const degrees = scale.steps;
  element("keyboard")
    .querySelectorAll<HTMLElement>("i")
    .forEach((k) =>
      k.classList.toggle(
        "in-scale",
        degrees.includes((Number(k.dataset.pitch) - key + 12) % 12),
      ),
    );
  select("theory-mode").value = mode;
  const notes = spellNotes(name, scale);
  write("tonic", notes.join(" · "));
  write("technique-notes", notes.join(" · "));
  drawScaleMap(name + " " + mode, key, scale, notes);
  const body = element<HTMLTableSectionElement>("harmony");
  body.replaceChildren();
  write("keyname", name + " " + mode);
  const relatives: Record<string, string> = {
    Major: "Relative: " + notes[5] + " minor",
    "Natural minor": "Relative: " + notes[2] + " major",
    "Harmonic minor": "Related mode: " + notes[4] + " Phrygian dominant",
    "Phrygian dominant": "Parent scale: " + notes[3] + " harmonic minor",
  };
  const majorParent: Record<string, number> = { Dorian: 6, Phrygian: 5, Lydian: 4, Mixolydian: 3, Locrian: 1 };
  const parent = majorParent[mode];
  const relation = relatives[mode] ?? (parent === undefined ? "" : "Parent: " + notes[parent] + " major");
  write("relative", [relation, scale.hint].filter(Boolean).join(" · "));
  element("harmony").closest("table")!.caption!.textContent =
    scale.backing ? name + " " + scale.backing.toLowerCase() + " backing" : "Scale harmony";
  const chords = scaleChords(name, mode);
  chordNames = chords.map((chord) => chord.name);
  triads = chords.map((chord) => chord.midi);
  for (let slot = 0; slot < 4; slot++) {
    const control = select("chord" + slot);
    for (const option of control.options) {
      const index = Number(option.value);
      if (index < 0) continue;
      const chord = chords[index];
      option.disabled = !chord;
      option.hidden = !chord;
      if (chord) option.text = chord.symbol + " · " + chord.name;
    }
    if (control.selectedOptions[0]?.disabled) {
      control.value = slot ? "-1" : "0";
      select("preset").value = "custom";
    }
  }
  for (const { symbol, name: label } of chords) {
    const row = body.insertRow();
    row.insertCell().textContent = symbol;
    row.insertCell().textContent = label;
  }
  const region =
    regions.find((r) => r.id === select("position").value) ?? regions[0];
  const lastFret = number("last-fret");
  const high = Math.min(region.high, lastFret);
  const currentShape = select("shape").value as ShapeId;
  const currentTuning = activeTuning();
  sequence = makeExercise(
    key,
    degrees,
    region.low,
    high,
    select("direction").value,
    select("phrase").value as Pattern,
    currentShape,
    currentTuning.midi,
    lastFret,
    input("root-anchor").checked,
  );
  if (["Ascending", "Descending"].includes(select("direction").value)) {
    const notesPerBar = pattern.length * number("division");
    const padding = (notesPerBar - sequence.length % notesPerBar) % notesPerBar;
    sequence.push(...Array<null>(padding + notesPerBar).fill(null));
  }
  const shapeLabel = select("shape").selectedOptions[0]?.text ?? "";
  write(
    "choose-neck",
    currentShape.startsWith("box")
      ? shapeLabel
      : region.label + " · " + region.low + "–" + high,
  );
  write("neck-range", region.label + " · frets " + region.low + "–" + high);
  const highlight = element("neck-highlight");
  highlight.setAttribute("y", String(44 + region.low * 8.9));
  highlight.setAttribute(
    "height",
    String(Math.max(8, (high - region.low) * 8.9)),
  );
  document
    .querySelectorAll<HTMLButtonElement>("[data-region]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.region === region.id)),
    );
  const tuningTag = currentTuning.id === "standard" ? "" : " · " + currentTuning.label;
  write("exercise", name + " " + mode + tuningTag);
  loopedBar = null;
  syncBarLoopUi();
  cursor = 0;
  iteration = 0;
  barNumber = 0;
  element("tab").replaceChildren();
  drawTab(-1);
  showChords();
  rhythm();
  syncBpmMemoryChip();
}
function drawScaleMap(title: string, key: number, scale: Scale, notes: string[]) {
  lastMapArgs = [title, key, scale, notes];
  const currentTuning = activeTuning();
  const tuningTag = currentTuning.id === "standard" ? "" : " · " + currentTuning.label;
  write("scale-map-title", title + tuningTag + " · Full Scale");
  const table = element<HTMLTableElement>("scale-frets");
  table.replaceChildren();
  const header = table.createTFoot().insertRow();
  const body = table.createTBody();
  const addHeading = (row: HTMLTableRowElement, label: string, scope: string) => {
    const cell = document.createElement("th");
    cell.scope = scope;
    cell.textContent = label;
    row.append(cell);
  };
  addHeading(header, "Fret", "col");
  const lastFret = number("last-fret");
  const columns = document.createElement("colgroup");
  columns.append(document.createElement("col"));
  let width = 40;
  for (let fret = 0; fret <= lastFret; fret++) {
    const column = document.createElement("col");
    const size = fret === 0 ? 38 : Math.round(28 + 26 * 2 ** (-fret / 12));
    column.style.width = size + "px";
    columns.append(column);
    width += size;
  }
  table.prepend(columns);
  table.style.minWidth = width + "px";
  const markers = new Set([3, 5, 7, 9, 12, 15, 17, 19, 21, 24]);
  for (let fret = 0; fret <= lastFret; fret++) {
    addHeading(header, String(fret), "col");
    if (markers.has(fret)) header.lastElementChild!.classList.add("marked-fret");
  }
  const degrees = scale.steps;
  const stringsHighToLow = [...currentTuning.strings].reverse();
  const midiHighToLow = [...currentTuning.midi].reverse();
  stringsHighToLow.forEach((stringName, index) => {
    const row = body.insertRow();
    addHeading(row, stringName, "row");
    for (let fret = 0; fret <= lastFret; fret++) {
      const midi = midiHighToLow[index] + fret;
      const pitch = midi % 12;
      const degree = degrees.indexOf(((midi - key) % 12 + 12) % 12);
      const cell = row.insertCell();
      cell.dataset.pitch = String(pitch);
      if (markers.has(fret)) cell.classList.add("marked-fret");
      if (degree >= 0) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "fret-btn";
        const interval = intervalLabel(degrees[degree], scale, degree);
        btn.textContent =
          mapLabelMode === "intervals"
            ? interval
            : mapLabelMode === "dots"
              ? degree === 0 ? "◉" : "●"
              : notes[degree];
        btn.title = `${notes[degree]} (${interval}) · ${stringName} string, fret ${fret}`;
        btn.setAttribute("aria-label", `Play ${notes[degree]} (${interval}) on ${stringName} string fret ${fret}`);
        btn.onclick = () => {
          void auditionMidi(midi);
          btn.classList.remove("pluck-lit");
          void btn.offsetWidth;
          btn.classList.add("pluck-lit");
        };
        cell.append(btn);
        if (degree === 0) cell.classList.add("root-note");
      }
    }
  });
  syncMapChordHighlights();
}
function fullScaleOpen() {
  return element("scale-map").matches(":popover-open");
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !event.defaultPrevented && fullScaleOpen() &&
      !document.querySelector("dialog[open], [popover=auto]:popover-open")) {
    element("scale-map").hidePopover();
    element("full-scale").focus();
  }
});

function drawTab(active: number, bar = 0) {
  displayedBar = bar;
  displayedNote = active;
  const grid = element("tab");
  const division = number("division");
  const columns = pattern.length * division;
  const slots = grid.closest("section")!.classList.contains("large") ? 6 : 3;
  if (grid.children.length !== slots) grid.replaceChildren();
  const currentSlot = bar % slots;
  const currentTuning = activeTuning();
  const stringCount = currentTuning.strings.length;
  const stringsHighToLow = [...currentTuning.strings].reverse();
  const showPicking = input("show-picking")?.checked ?? false;

  for (let slot = 0; slot < slots; slot++) {
    let measure = grid.children[slot] as HTMLElement | undefined;
    if (!measure) {
      measure = document.createElement("div");
      measure.className = "measure";
      grid.append(measure);
    }
    // Once the cursor reaches the last slot, prepare the first slot for the turn.
    const absoluteBar =
      bar -
      currentSlot +
      slot +
      (currentSlot === slots - 1 && slot === 0 ? slots : 0);
    const barKey = `${absoluteBar}:${currentTuning.id}:${showPicking ? 1 : 0}:${loopedBar === absoluteBar ? 1 : 0}`;
    if (measure.dataset.bar !== barKey) {
      measure.dataset.bar = barKey;
      measure.classList.toggle("is-looped", loopedBar === absoluteBar);
      measure.replaceChildren();
      const heading = document.createElement("button");
      heading.type = "button";
      heading.className = "measure-head";
      const isRestBar = Array.from({ length: columns }, (_, i) =>
        sequence[(absoluteBar * columns + i) % sequence.length]).every((note) => note === null);
      heading.textContent =
        "Bar " +
        (absoluteBar + 1) +
        (isRestBar ? " · Rest" : "") +
        (loopedBar === absoluteBar ? " · LOOP" : "");
      heading.title = loopedBar === absoluteBar ? "Click to unlock bar loop" : "Click to loop this bar";
      heading.onclick = () => {
        if (loopedBar === absoluteBar) {
          loopedBar = null;
        } else {
          loopedBar = absoluteBar;
          cursor = (absoluteBar * columns) % sequence.length;
          barNumber = absoluteBar;
        }
        syncBarLoopUi();
        element("tab").replaceChildren();
        drawTab(displayedNote, loopedBar ?? displayedBar);
      };
      measure.append(heading);

      if (showPicking) {
        const pickLine = document.createElement("div");
        pickLine.className = "tab-line pick-line";
        pickLine.style.gridTemplateColumns =
          "1.6ch repeat(" + columns + ", minmax(1.3ch,1fr))";
        pickLine.append("");
        for (let i = 0; i < columns; i++) {
          const seqIndex = (absoluteBar * columns + i) % sequence.length;
          const note = sequence[seqIndex];
          const stroke = document.createElement("span");
          stroke.textContent = note ? ((absoluteBar * columns + i) % 2 === 0 ? "∏" : "V") : "";
          if (i % division === 0) stroke.className = "pulse-edge";
          pickLine.append(stroke);
        }
        measure.append(pickLine);
      }

      stringsHighToLow.forEach((label, row) => {
        const line = document.createElement("div");
        line.className = "tab-line";
        line.style.gridTemplateColumns =
          "1.6ch repeat(" + columns + ", minmax(1.3ch,1fr))";
        line.append(label);
        const stringIdx = stringCount - 1 - row;
        for (let i = 0; i < columns; i++) {
          const col = slot * columns + i;
          const note = sequence[(absoluteBar * columns + i) % sequence.length];
          const cell = document.createElement("span");
          if (note?.string === stringIdx) {
            cell.textContent = String(note.fret);
            if ((((note.midi - currentKeyPitch) % 12) + 12) % 12 === 0) {
              cell.classList.add("is-root");
            }
          }
          cell.dataset.col = String(col);
          if (i % division === 0) cell.classList.add("pulse-edge");
          line.append(cell);
        }
        measure.append(line);
      });
    }
  }
  grid
    .querySelectorAll(".current")
    .forEach((node) => node.classList.remove("current"));
  grid
    .querySelectorAll(
      '[data-col="' + (active < 0 ? -1 : currentSlot * columns + active) + '"]',
    )
    .forEach((node) => node.classList.add("current"));
}
function syncMeterButtons() {
  const current = select("meter").value;
  document.querySelectorAll<HTMLButtonElement>("[data-meter-btn]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.meterBtn === current));
  });
}
function syncChronosBadges() {
  const groove = number("groove");
  write("groove-value", groove + "%");
  const badges: string[] = [];
  const sub = number("subdivision");
  if (sub === 2) badges.push("SUB 1/8");
  else if (sub === 3) badges.push("SUB 1/3");
  else if (sub === 4) badges.push("SUB 1/16");
  if (groove > 0) badges.push("SWING " + groove + "%");
  const gap = select("gap-click").value;
  if (gap !== "off") badges.push("GAP " + gap.replace("-", "+"));
  if (input("poly-on").checked)
    badges.push("POLY " + bounded("poly-count") + ":" + (pattern.length || 4));
  if (input("ramp").checked)
    badges.push("RAMP →" + bounded("target"));
  write("chronos-badges", badges.join(" · "));
}
function resetAccents() {
  pattern = [...(accents[select("meter").value] ?? accents["4/4"])];
  syncMeterButtons();
  write("chronos-bar", "BAR 01 · 1/" + pattern.length);
  const group = element("pulses");
  group.replaceChildren();
  pattern.forEach((_, i) => {
    const button = document.createElement("button");
    function label() {
      button.dataset.accent = states[pattern[i]];
      button.title = "Pulse " + (i + 1) + " · " + states[pattern[i]];
      button.ariaLabel =
        "Pulse " + (i + 1) + ", " + states[pattern[i]] + ". Change accent";
    }
    label();
    button.onclick = () => {
      pattern[i] = (pattern[i] + 1) % 4;
      label();
    };
    placePulse(button, i, pattern.length, 35);
    button.style.setProperty("--pulse-offset", (i - (pattern.length - 1) / 2) * 18 + "px");
    group.append(button);
  });
  syncChronosBadges();
}
function placePulse(node: HTMLElement, index: number, count: number, radius: number) {
  const angle = 2 * Math.PI * index / count - Math.PI / 2;
  node.style.setProperty("--pulse-x", 50 + radius * Math.cos(angle) + "%");
  node.style.setProperty("--pulse-y", 50 + radius * Math.sin(angle) + "%");
}
function syncPolyrhythm() {
  const enabled = input("poly-on").checked;
  const count = bounded("poly-count");
  const ring = element("poly-pulses");
  element("tempo").closest<HTMLElement>(".clock-face")!.classList.toggle("polyrhythm", enabled);
  element("poly-power").setAttribute("aria-pressed", String(enabled));
  input("poly-count").disabled = !enabled;
  write("poly-value", String(count));
  ring.replaceChildren();
  syncChronosBadges();
  if (!enabled) return;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement("i");
    placePulse(dot, i, count, 46);
    ring.append(dot);
  }
}
element("poly-power").onclick = () => input("poly-on").click();
input("poly-on").addEventListener("change", syncPolyrhythm);
input("poly-count").addEventListener("input", syncPolyrhythm);

const gdcRoot = document.querySelector<HTMLElement>(".gdc")!;
const rack = element("rack");
const compactViewport = matchMedia("(max-width: 760px)");

function focus(name: string) {
  rack.dataset.focus = name;
  const narrow = compactViewport.matches;

  rack.querySelectorAll<HTMLElement>("section").forEach((panel) => {
    const id = panel.dataset.panel!;
    const active = id === name;
    const compact = !active && name !== "Balanced";
    panel.classList.toggle("large", active);
    panel.classList.toggle("compact", compact);

    const tray = panel.querySelector<HTMLElement>(".tray");
    if (tray) {
      if (tray.matches(":popover-open")) tray.hidePopover();
      const usePopover =
        id === "EXP" ||
        compact ||
        (id === "Timing" && !active) ||
        (narrow && !active) ||
        (matchMedia("(max-width: 480px)").matches && id === "Technique");
      if (usePopover) tray.setAttribute("popover", "auto");
      else tray.removeAttribute("popover");
    }

    const button = panel.querySelector<HTMLButtonElement>("button.focus")!;
    button.setAttribute("aria-pressed", String(active));
    button.title = (active ? "Restore " : "Enlarge ") + id;
    button.setAttribute("aria-label", (active ? "Restore " : "Enlarge ") + id);
  });

  element("balance").setAttribute("aria-pressed", String(name === "Balanced"));

  try {
    if (sequence.length) drawTab(displayedNote, displayedBar);
    localStorage.setItem("gdc.layout", name);
  } catch {}
}
rack.querySelectorAll<HTMLElement>("section").forEach((panel) => {
  panel.querySelector<HTMLButtonElement>("button.focus")!.onclick = () =>
    focus(
      panel.classList.contains("large") ? "Balanced" : panel.dataset.panel!,
    );
});
element("balance").onclick = () => focus("Balanced");
try {
  const saved = localStorage.getItem("gdc.layout");
  if (saved && ["Timing", "Technique", "Theory", "EXP"].includes(saved))
    focus(saved);
  else focus("Balanced");
} catch {
  focus("Balanced");
}

compactViewport.addEventListener("change", () =>
  focus(rack.dataset.focus || "Balanced"),
);

let activeLesson: Lesson | undefined;
const lessons = lessonBooks.flatMap((book) => book.lessons);
function showLoadedLesson() {
  const button = element("open-lessons");
  button.title = activeLesson ? "Lesson loaded · " + activeLesson.title : "Lesson books";
  button.classList.toggle("lesson-loaded", Boolean(activeLesson));
}
let selectedBook: number | undefined;
const lessonDialog = element<HTMLDialogElement>("lesson-library");

function lessonTime() {
  const totals = new Map<string, number>();
  for (const entry of session ? [...history, session] : history) {
    entry.segments?.forEach(({ start, exercise }, index, segments) => {
      if (!exercise.lesson) return;
      const seconds = Math.max(0, (segments[index + 1]?.start ?? entry.seconds) - start);
      totals.set(exercise.lesson, (totals.get(exercise.lesson) ?? 0) + seconds);
    });
  }
  return totals;
}
function lessonMeter(label: string, seconds: number, target: number) {
  const meter = document.createElement("progress");
  meter.max = target;
  meter.value = Math.min(seconds, target);
  meter.setAttribute("aria-label", label);
  const readout = document.createElement("small");
  readout.textContent = duration(seconds) + " / " + duration(target);
  return [meter, readout];
}
const shapeLabels = new Map<string, string>(shapes.map((s) => [s.id, s.label]));

function loadLesson(lesson: Lesson) {
  if (running || starting) return;
  activeLesson = lesson;
  select("key").value = String(keys.indexOf(lesson.key));
  select("scale").value = lesson.scale;
  select("position").value = lesson.region;
  select("shape").value = lesson.shape ?? "auto";
  select("tuning").value = lesson.tuning ?? "standard";
  input("root-anchor").checked = Boolean(lesson.rootAnchor);
  input("show-picking").checked = Boolean(lesson.showPicking);
  select("meter").value = lesson.meter ?? "4/4";
  select("direction").value = lesson.direction ?? "Up and down";
  select("phrase").value = lesson.pattern;
  select("division").value = String(lesson.pulses);
  input("groove").value = String(lesson.groove ?? 0);
  select("subdivision").value = String(lesson.subdivision ?? 1);
  select("gap-click").value = lesson.gapClick ?? "off";
  input("poly-on").checked = Boolean(lesson.polyCount);
  if (lesson.polyCount) input("poly-count").value = String(lesson.polyCount);
  input("chords").checked = Boolean(lesson.backing);
  const useRamp = Boolean(lesson.rampStep && lesson.rampTarget);
  input("ramp").checked = useRamp;
  if (lesson.rampStep) input("increment").value = String(lesson.rampStep);
  if (lesson.rampTarget) input("target").value = String(lesson.rampTarget);
  if (lesson.rampLoops) input("loops").value = String(lesson.rampLoops);
  select("preset").value = "custom";
  lesson.backing?.forEach((degree, i) => (select("chord" + i).value = String(degree)));
  if (fullScaleOpen()) element("scale-map").hidePopover();
  tuner.refreshStrings();
  setTempo(lesson.bpm);
  resetAccents();
  syncPolyrhythm();
  syncRamp();
  arrange();
  input("chords").dispatchEvent(new Event("change", { bubbles: true }));
  savePreferences();
  lessonDialog.close();
  showLoadedLesson();
  write("status", lesson.title + " · Press Start");
}
function renderLessons() {
  updateTime();
  const totals = lessonTime();
  const books = element("lesson-books");
  const chapters = element("lesson-chapters");
  books.hidden = selectedBook !== undefined;
  chapters.hidden = selectedBook === undefined;
  element("lesson-back").hidden = selectedBook === undefined;
  write("lesson-active", activeLesson ? "Loaded · " + activeLesson.title : "Choose a lesson book.");
  element("lesson-clear").hidden = !activeLesson;
  if (selectedBook === undefined) {
    books.replaceChildren(...lessonBooks.map((book, index) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "lesson-book";
      const head = document.createElement("div");
      head.className = "lesson-book-head";
      const cover = document.createElement("span");
      cover.className = "lesson-book-icon";
      cover.setAttribute("aria-hidden", "true");
      const name = document.createElement("strong");
      name.textContent = book.name;
      const count = document.createElement("span");
      count.className = "lesson-book-count";
      count.textContent = book.lessons.length + " chapters";
      head.append(cover, name, count);
      const tagline = document.createElement("small");
      tagline.className = "lesson-book-tagline";
      tagline.textContent = book.tagline;
      const completed = book.lessons.reduce((sum, lesson) =>
        sum + Math.min(totals.get(lesson.id) ?? 0, lesson.minutes * 60), 0);
      const target = book.lessons.reduce((sum, lesson) => sum + lesson.minutes * 60, 0);
      const [meter, readout] = lessonMeter(book.name + " book progress", completed, target);
      card.append(head, tagline, meter, readout);
      card.onclick = () => { selectedBook = index; renderLessons(); element("lesson-back").focus(); };
      return card;
    }));
    return;
  }
  const book = lessonBooks[selectedBook];
  write("lesson-book-title", book.name + " · " + book.lessons.length + " chapters");
  element("lesson-list").replaceChildren(...book.lessons.map((lesson) => {
    const item = document.createElement("li");
    const headingRow = document.createElement("div");
    headingRow.className = "lesson-chapter-head";
    const heading = document.createElement("h4");
    heading.textContent = lesson.title;
    headingRow.append(heading);
    if (lesson.level) {
      const badge = document.createElement("span");
      badge.className = "lesson-level";
      badge.textContent = lesson.level;
      headingRow.append(badge);
    }
    const settings = document.createElement("small");
    settings.className = "lesson-meta";
    settings.textContent = [
      lesson.key + " " + lesson.scale,
      lesson.shape && lesson.shape !== "auto" ? shapeLabels.get(lesson.shape) : "",
      lesson.tuning && lesson.tuning !== "standard" ? getTuning(lesson.tuning).label : "",
      lesson.meter && lesson.meter !== "4/4" ? lesson.meter : "",
      lesson.bpm + " BPM",
      lesson.groove ? "Groove " + lesson.groove + "%" : "",
      lesson.gapClick && lesson.gapClick !== "off"
        ? "Gap " + lesson.gapClick.replace("-", "+")
        : "",
      lesson.polyCount ? `Poly ${lesson.polyCount}:${(accents[lesson.meter ?? "4/4"] ?? accents["4/4"]).length}` : "",
      lesson.rampTarget ? `Ramp →${lesson.rampTarget}` : "",
      lesson.rootAnchor ? "Root-to-root" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const cue = document.createElement("p");
    cue.textContent = lesson.cue;
    const transfer = document.createElement("p");
    transfer.textContent = lesson.transfer;
    const button = document.createElement("button");
    button.type = "button";
    button.disabled = running || starting;
    button.textContent = button.disabled ? "Stop practice to load" : "Load lesson";
    button.setAttribute("aria-label", button.textContent + " · " + lesson.title);
    button.onclick = () => loadLesson(lesson);
    item.append(headingRow, settings, cue, transfer,
      ...lessonMeter(lesson.title + " progress", totals.get(lesson.id) ?? 0, lesson.minutes * 60), button);
    return item;
  }));
}
element("open-lessons").onclick = () => {
  selectedBook = undefined;
  renderLessons();
  lessonDialog.showModal();
};
element("lesson-back").onclick = () => {
  selectedBook = undefined;
  renderLessons();
  element("lesson-books").querySelector("button")?.focus();
};
element("lesson-clear").onclick = () => {
  activeLesson = undefined;
  showLoadedLesson();
  savePreferences();
  renderLessons();
};

type Exercise = {
  lesson?: string;
  scale: string;
  region: string;
  shape?: ShapeId;
  tuning?: string;
  fretRange?: [number, number];
  rootAnchor?: boolean;
  subdivision?: number;
  groove?: number;
  gapClick?: string;
  loopedBar?: number;
  lastFret: number;
  pattern: string;
  direction: string;
  bpm: number;
  meter: string;
  notesPerPulse: number;
  notesPerBar: number;
};
type Segment = { start: number; exercise: Exercise };
type Session = {
  date: string;
  seconds: number;
  segments?: Segment[];
  began?: string;
};

function sequenceFretRange(): [number, number] | undefined {
  let min = Infinity;
  let max = -Infinity;
  for (const n of sequence) {
    if (!n) continue;
    if (n.fret < min) min = n.fret;
    if (n.fret > max) max = n.fret;
  }
  return Number.isFinite(min) ? [min, max] : undefined;
}

function neckZonesForRange(minFret: number, maxFret: number): number[] {
  const zones: number[] = [];
  if (minFret <= 7) zones.push(0);
  if (maxFret >= 8 && minFret <= 14) zones.push(1);
  if (maxFret >= 15) zones.push(2);
  return zones.length ? zones : [0];
}

function regionLabelForFrets(minFret: number, maxFret: number): string {
  const zones = neckZonesForRange(minFret, maxFret);
  if (zones.length === 3) return "Full neck";
  if (zones.length === 2) {
    return zones[0] === 0 && zones[1] === 1
      ? "Upper + middle"
      : zones[0] === 1 && zones[1] === 2
        ? "Middle + lower"
        : "Full neck";
  }
  return zones[0] === 0 ? "Upper" : zones[0] === 1 ? "Middle" : "Lower";
}

function exerciseSettings(): Exercise {
  const freeform = fullScaleOpen();
  const lesson = activeLesson;
  const currentShape = (select("shape").value || "auto") as ShapeId;
  const currentTuningId = select("tuning").value || "standard";
  const lastFret = number("last-fret");
  const fretRange: [number, number] | undefined = freeform
    ? [0, lastFret]
    : sequenceFretRange();
  const regionLabel = freeform
    ? "Full neck"
    : currentShape !== "auto" && fretRange
      ? regionLabelForFrets(fretRange[0], fretRange[1])
      : select("position").selectedOptions[0].text;
  const sub = number("subdivision");
  const groove = number("groove");
  const gap = select("gap-click").value;
  const matchesLesson =
    lesson &&
    pitchClass(select("key").selectedOptions[0].text) === pitchClass(lesson.key) &&
    select("scale").value === lesson.scale &&
    select("meter").value === (lesson.meter ?? "4/4") &&
    currentTuningId === (lesson.tuning ?? "standard") &&
    (freeform ||
      (currentShape === (lesson.shape ?? "auto") &&
        (currentShape.startsWith("box") || select("position").value === lesson.region) &&
        select("phrase").value === lesson.pattern &&
        select("direction").value === (lesson.direction ?? "Up and down") &&
        number("division") === lesson.pulses));
  return {
    ...(matchesLesson ? { lesson: lesson.id } : {}),
    scale: keys[pitchClass(select("key").selectedOptions[0].text)] + " " + select("scale").value,
    region: regionLabel,
    ...(freeform ? {} : { shape: currentShape }),
    tuning: currentTuningId,
    ...(fretRange ? { fretRange } : {}),
    ...(input("root-anchor").checked && !freeform ? { rootAnchor: true } : {}),
    ...(sub > 1 ? { subdivision: sub } : {}),
    ...(groove > 0 ? { groove } : {}),
    ...(gap !== "off" ? { gapClick: gap } : {}),
    ...(!freeform && loopedBar !== null ? { loopedBar } : {}),
    lastFret,
    pattern: freeform ? "Freeform" : select("phrase").disabled ? "Scale steps" : select("phrase").value,
    direction: freeform ? "" : select("direction").value,
    bpm: bounded("bpm"),
    meter: select("meter").value,
    notesPerPulse: freeform ? 0 : number("division"),
    notesPerBar: freeform ? 0 : number("division") * pattern.length,
  };
}
function duration(seconds: number) {
  const whole = Math.round(seconds);
  const hours = Math.floor(whole / 3600);
  return hours ? hours + "h " + Math.floor((whole % 3600) / 60) + "m" : Math.floor(whole / 60) + "m " + (whole % 60) + "s";
}
// Practice-time milestones in minutes, tuned for early wins and longer-term goals.
const earlyScaleMilestones = [0, 5, 15, 30, 60, 120, 300, 600, 1500, 3000];
const wizardMilestone = 20_000 * 3600;
const scaleMilestones = [
  ...earlyScaleMilestones,
  // From Level 10 at 50 hours, grow the thresholds evenly on a log scale.
  ...Array.from({ length: 89 }, (_, i) => Math.round(3000 * 200 ** ((i + 1) / 90))),
  10_000 * 60,
];
const journalScaleTimes = new Map<string, number>();
function renderScaleExperience() {
  const ranking = element("scale-totals");
  ranking.replaceChildren();
  const order = select("scale-sort").value === "least" ? 1 : -1;
  for (const [scale, seconds] of [...journalScaleTimes].sort((a, b) =>
    order * (a[1] - b[1]) || a[0].localeCompare(b[0]))) {
    const level = scaleMilestones.filter((threshold) => seconds >= threshold * 60).length;
    const floor = scaleMilestones[level - 1] * 60;
    const level100 = level === scaleMilestones.length;
    const ceiling = level100 ? wizardMilestone : scaleMilestones[level] * 60;
    const next = level100 ? "20,000h" : "LV " + (level + 1);
    const row = document.createElement("div");
    row.className = "scale-stat";
    const title = document.createElement("strong");
    title.textContent = scale;
    const badge = document.createElement("b");
    badge.textContent = "LV " + level;
    const meter = document.createElement("progress");
    meter.max = ceiling - floor;
    meter.value = Math.min(meter.max, seconds - floor);
    meter.setAttribute("aria-label", scale + " progress toward " + next);
    const info = document.createElement("small");
    info.textContent = duration(seconds) + " total · " +
      (seconds >= wizardMilestone
        ? "20,000h milestone reached"
        : duration(Math.ceil(ceiling - seconds)) + " to " + next);
    row.append(title, badge, meter, info);
    ranking.append(row);
  }
  if (!journalScaleTimes.size) ranking.textContent = "No timed scales recorded yet.";
}
select("scale-sort").onchange = renderScaleExperience;

element("open-journal").onclick = () => {
  updateTime();
  journalScaleTimes.clear();
  const meters = new Map<string, number>();
  const tuningTimes = new Map<string, number>();
  const shapeTimes = new Map<string, number>();
  const neckAreas = ["Upper", "Middle", "Lower"];
  const neckTimes = [0, 0, 0];
  let fastest: Exercise | undefined;
  let fastestRate = 0;
  const list = element("session-list");
  list.replaceChildren();
  const sessions = session ? [...history, session] : [...history];
  sessions.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (b.began || "").localeCompare(a.began || ""),
  );
  for (const entry of sessions) {
    const group = document.createElement("details");
    const heading = document.createElement("summary");
    heading.textContent =
      (entry.began ? new Date(entry.began).toLocaleString() : entry.date) +
      " · " +
      duration(entry.seconds);
    group.append(heading);
    const segments = entry.segments || [];
    if (!segments.length || segments[0].start > 0.05) {
      const info = document.createElement("p");
      info.textContent = entry.segments
        ? "Count-in · " + duration(segments[0]?.start ?? entry.seconds)
        : "Earlier session · exercise unknown";
      group.append(info);
    }
    segments.forEach(({ start, exercise: e }, i) => {
      const seconds = Math.max(
        0,
        (segments[i + 1]?.start ?? entry.seconds) - start,
      );
      if (seconds > 0) {
        if (e.scale) journalScaleTimes.set(e.scale, (journalScaleTimes.get(e.scale) || 0) + seconds);
        if (e.meter) meters.set(e.meter, (meters.get(e.meter) || 0) + seconds);
        const tuningId = e.tuning || "standard";
        tuningTimes.set(tuningId, (tuningTimes.get(tuningId) || 0) + seconds);
        if (e.pattern !== "Freeform") {
          const shapeId = e.shape || "auto";
          shapeTimes.set(shapeId, (shapeTimes.get(shapeId) || 0) + seconds);
        }
        const rate = e.bpm * e.notesPerPulse;
        if (e.scale && rate > fastestRate) {
          fastestRate = rate;
          fastest = e;
        }
        let areas: number[];
        if (Array.isArray(e.fretRange) && e.fretRange.length === 2) {
          areas = neckZonesForRange(e.fretRange[0], e.fretRange[1]);
        } else {
          const region = (e.region || "").toLowerCase();
          areas = neckAreas
            .map((area, index) =>
              region.startsWith("full neck") || region.includes(area.toLowerCase())
                ? index
                : -1,
            )
            .filter((index) => index >= 0);
        }
        for (const area of areas) neckTimes[area] += seconds / areas.length;
      }
      const line = document.createElement("p");
      const shapeText = e.shape ? shapeLabels.get(e.shape) : "";
      const tuningText = e.tuning && e.tuning !== "standard" ? getTuning(e.tuning).label : "";
      const fretText =
        Array.isArray(e.fretRange) && e.fretRange.length === 2 && e.pattern !== "Freeform"
          ? `frets ${e.fretRange[0]}–${e.fretRange[1]}`
          : "";
      line.textContent = [
        duration(seconds),
        e.scale,
        lessons.find((lesson) => lesson.id === e.lesson)?.title,
        shapeText,
        tuningText,
        e.region,
        fretText || "neck limit " + e.lastFret,
        e.pattern,
        e.direction,
        e.rootAnchor ? "Root-to-root" : "",
        e.loopedBar !== undefined ? "Loop Bar " + (e.loopedBar + 1) : "",
        e.bpm + " BPM",
        e.meter,
        e.groove ? "Groove " + e.groove + "%" : "",
        e.gapClick ? "Gap " + e.gapClick.replace("-", "+") : "",
        e.notesPerPulse ? e.notesPerPulse + " notes/pulse" : "",
        e.notesPerBar ? e.notesPerBar + " notes/bar" : "",
      ].filter(Boolean).join(" · ");
      group.append(line);
    });
    list.append(group);
  }
  if (!sessions.length)
    list.textContent = "Start a practice session to record your first entry.";
  renderScaleExperience();
  const topMeter = [...meters].sort((a, b) => b[1] - a[1])[0];
  write("journal-meter", topMeter ? topMeter[0] + " · " + duration(topMeter[1]) : "—");
  write("journal-speed", fastest ? fastest.scale + " · " + fastestRate + " notes/min" : "—");
  const topTuning = [...tuningTimes].sort((a, b) => b[1] - a[1])[0];
  write(
    "journal-tuning",
    topTuning ? getTuning(topTuning[0]).label + " · " + duration(topTuning[1]) : "—",
  );
  const neck = element("journal-neck");
  neck.replaceChildren();
  const neckTotal = neckTimes.reduce((sum, value) => sum + value, 0);
  neckAreas.forEach((name, index) => {
    const area = document.createElement("div");
    const label = document.createElement("strong");
    label.textContent = name;
    const share = document.createElement("span");
    const percentage = neckTotal ? 100 * neckTimes[index] / neckTotal : 0;
    share.textContent = neckTotal ? Math.round(percentage) + "%" : "—";
    const meter = document.createElement("meter");
    meter.max = 100;
    meter.value = percentage;
    meter.setAttribute("aria-label", name + " neck practice share");
    meter.hidden = !neckTotal;
    area.append(label, share, meter);
    neck.append(area);
  });
  const shapeBox = element("journal-shapes");
  shapeBox.replaceChildren();
  const shapeTotal = [...shapeTimes.values()].reduce((sum, v) => sum + v, 0);
  shapes.forEach(({ id, label }) => {
    const secs = shapeTimes.get(id) || 0;
    const pct = shapeTotal ? (100 * secs) / shapeTotal : 0;
    const cell = document.createElement("div");
    cell.className = secs > 0 ? "shape-stat" : "shape-stat is-neglected";
    const name = document.createElement("strong");
    name.textContent = label;
    const val = document.createElement("span");
    val.textContent = secs > 0 ? duration(secs) : "Unpracticed";
    const meter = document.createElement("meter");
    meter.max = 100;
    meter.value = pct;
    meter.setAttribute("aria-label", label + " practice share");
    meter.hidden = !shapeTotal;
    cell.append(name, val, meter);
    shapeBox.append(cell);
  });
  element<HTMLDialogElement>("journal").showModal();
};
let session: Session | null = null;
let storageKey = "";
let sessionPrefix = "gdc.session.";
let cloudRows = new Map<string, string>();
let started = 0;
let storedAt = 0;
let priorSeconds = 0;
let history: Session[] = [];
const savedScaleTimes = new Map<string, number>();
const savedShapeTimes = new Map<string, number>();
function addScaleTimes(totals: Map<string, number>, entry: Session) {
  const segments = entry.segments || [];
  segments.forEach((segment, i) => {
    const seconds = (segments[i + 1]?.start ?? entry.seconds) - segment.start;
    const scale = segment.exercise.scale;
    if (seconds > 0) totals.set(scale, (totals.get(scale) || 0) + seconds);
  });
}
function addShapeTimes(totals: Map<string, number>, entry: Session) {
  const segments = entry.segments || [];
  segments.forEach((segment, i) => {
    const seconds = (segments[i + 1]?.start ?? entry.seconds) - segment.start;
    if (seconds <= 0 || segment.exercise.pattern === "Freeform") return;
    const shapeId = segment.exercise.shape || "auto";
    totals.set(shapeId, (totals.get(shapeId) || 0) + seconds);
  });
}
let storageOK = true;
function loadHistory() {
  history = [];
  try {
    const combined = new Map<string, Session>();
    function include(id: string, raw: string) {
      try {
        const item = JSON.parse(raw);
        if (
          typeof item?.date === "string" &&
          Number.isFinite(item.seconds) &&
          item.seconds > (combined.get(id)?.seconds ?? 0)
        )
          combined.set(id, item);
      } catch {}
    }
    for (const [id, value] of cloudRows) include(id, value);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!;
      if (key.startsWith(sessionPrefix))
        include(key.slice(sessionPrefix.length), localStorage.getItem(key)!);
    }
    if (storageKey) combined.delete(storageKey.slice(sessionPrefix.length));
    history = [...combined.values()];
  } catch {
    storageOK = false;
  }
  savedScaleTimes.clear();
  savedShapeTimes.clear();
  for (const entry of history) {
    addScaleTimes(savedScaleTimes, entry);
    addShapeTimes(savedShapeTimes, entry);
  }
  priorSeconds = history.reduce((sum, s) => sum + s.seconds, 0);
  displaySecond = -1;
}
let displaySecond = -1;
let previousGoal: { key: string; target: number; seconds: number } | undefined;
let celebratedGoal = "";
function celebrateGoal(key: string) {
  if (celebratedGoal === key) return;
  celebratedGoal = key;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {}
  write("goal-announcement", "Daily practice goal reached.");
  goalMessageUntil = Date.now() + 6500;
  showStatus("Daily quest complete!");
  window.setTimeout(() => showStatus(latestStatus), 6500);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const stage = element("gdm-celebration");
  const burst = document.createElement("div");
  burst.className = "gdm-burst";
  for (let i = 0; i < 80; i++) {
    const particle = document.createElement("i");
    particle.style.left = (i + Math.random()) / 80 * 100 + "%";
    particle.style.setProperty("--dx", (Math.random() - .5) * 160 + "px");
    particle.style.setProperty("--pixel", (5 + i % 5) + "px");
    particle.style.animationDuration = (3400 + Math.random() * 1700) + "ms";
    particle.style.animationDelay = (i % 9) * 85 + "ms";
    burst.append(particle);
  }
  stage.replaceChildren(burst);
  window.setTimeout(() => burst.remove(), 6000);
}
function chart(practiceAdvanced = false) {
  const totals = new Map<string, number>();
  for (const entry of session ? [...history, session] : history) {
    totals.set(entry.date, (totals.get(entry.date) || 0) + entry.seconds);
  }
  const range = select("exp-chart").value;
  const now = new Date();
  const dateKey = (d: Date) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  const todayKey = dateKey(now);
  const today = totals.get(todayKey) || 0;
  const months = new Map<string, number>();
  if (range === "year")
    for (const [date, seconds] of totals) {
      const key = date.slice(0, 7);
      months.set(key, (months.get(key) || 0) + seconds);
    }
  const count = range === "year" ? 12 : range === "month" ? 30 : 7;
  const week = Array.from({ length: count }, (_, i) => {
    const date = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - count + 1 + i,
    );
    if (range === "year")
      date.setFullYear(now.getFullYear(), now.getMonth() - 11 + i, 1);
    const key = dateKey(date);
    const monthly = range === "year";
    const days = monthly
      ? i === 11
        ? now.getDate()
        : new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
      : 1;
    const label = monthly
      ? date.toLocaleDateString(undefined, { month: "narrow" })
      : range === "month"
        ? i % 7 === 0 || i === 29
          ? String(date.getDate())
          : ""
        : date.toLocaleDateString(undefined, { weekday: "short" });
    return {
      key: monthly ? key.slice(0, 7) : key,
      label,
      goal: days * number("daily-goal") * 60,
      seconds: monthly
        ? months.get(key.slice(0, 7)) || 0
        : totals.get(key) || 0,
    };
  });
  const daily = element<HTMLProgressElement>("daily-progress");
  daily.max = number("daily-goal") * 60;
  daily.value = today;
  const goalKey = "gdm.goal." + sessionPrefix + todayKey;
  const reached = today >= daily.max;
  daily.closest(".goal-meter")!.classList.toggle("quest-complete", reached);
  if (
    practiceAdvanced && reached && previousGoal?.key === goalKey &&
    previousGoal.target === daily.max && previousGoal.seconds < daily.max
  ) celebrateGoal(goalKey);
  previousGoal = { key: goalKey, target: daily.max, seconds: today };
  write(
    "daily-time",
    Math.floor(today / 60) +
      ":" +
      String(Math.floor(today % 60)).padStart(2, "0"),
  );
  write(
    "goal-label",
    today >= daily.max
      ? "Target reached"
      : "of " + number("daily-goal") + " min",
  );
  const chartArea = element("history");
  const showScales = range === "scales";
  const showShapes = range === "shapes";
  const showRankBars = showScales || showShapes;
  chartArea.dataset.period = range;
  chartArea.classList.toggle("scale-bars", showRankBars);
  chartArea.classList.toggle(
    "empty-week",
    !showRankBars && week.every((day) => day.seconds === 0),
  );
  if (showScales) {
    const times = new Map(savedScaleTimes);
    if (session) addScaleTimes(times, session);
    const top = [...times].sort((a, b) => b[1] - a[1]).slice(0, 3);
    write("week-summary", "Most practiced scales · all time");
    chartArea.replaceChildren();
    for (const [name, seconds] of top) {
      const row = document.createElement("div");
      const label = document.createElement("span");
      label.textContent = name + " · " + duration(seconds);
      const bar = document.createElement("i");
      bar.style.width = (100 * seconds) / top[0][1] + "%";
      row.append(label, bar);
      chartArea.append(row);
    }
    if (!top.length)
      chartArea.textContent = "Play a scale to see its time here.";
    return;
  }
  if (showShapes) {
    const times = new Map(savedShapeTimes);
    if (session) addShapeTimes(times, session);
    const practicedCount = [...times.values()].filter((v) => v > 0).length;
    const top = [...times].sort((a, b) => b[1] - a[1]).slice(0, 3);
    write("week-summary", `Scale shapes · ${practicedCount}/${shapes.length} practiced`);
    chartArea.replaceChildren();
    for (const [id, seconds] of top) {
      const row = document.createElement("div");
      const label = document.createElement("span");
      label.textContent = (shapeLabels.get(id) ?? id) + " · " + duration(seconds);
      const bar = document.createElement("i");
      bar.style.width = (100 * seconds) / top[0][1] + "%";
      row.append(label, bar);
      chartArea.append(row);
    }
    if (!top.length)
      chartArea.textContent = "Practice a box or 3NPS shape to track coverage.";
    return;
  }
  write(
    "week-summary",
    (range === "year"
      ? "Last 12 months"
      : range === "month"
        ? "Last 30 days"
        : "Last 7 days") +
      " · " +
      Math.floor(week.reduce((sum, d) => sum + d.seconds, 0) / 60) +
      " min · " +
      week.filter((d) => d.seconds > 0).length +
      (range === "year" ? " active months" : " active days"),
  );
  const max = Math.max(
    1,
    ...week.map((day) => Math.max(day.seconds, day.goal)),
  );
  element("history").replaceChildren(
    ...week.map((day) => {
      const column = document.createElement("div");
      column.className = "day";
      column.title =
        day.key +
        " · " +
        Math.floor(day.seconds / 60) +
        "m " +
        Math.floor(day.seconds % 60) +
        "s";
      column.setAttribute("aria-label", column.title);
      column.setAttribute("role", "img");
      const bar = document.createElement("i");
      bar.className = "bar";
      const value = document.createElement("small");
      value.textContent =
        day.seconds >= 60
          ? Math.floor(day.seconds / 60) + "m"
          : day.seconds >= 1
            ? "<1m"
            : "0";
      const track = document.createElement("span");
      track.className = "goal-track";
      track.style.setProperty("--ghost", (100 * day.goal) / max + "%");
      bar.style.height = (100 * day.seconds) / max + "%";
      track.append(bar);
      const label = document.createElement("span");
      label.textContent = day.label || " ";
      column.title += " · goal " + day.goal / 60 + " min";
      column.setAttribute("aria-label", column.title);
      column.append(...(range === "week" ? [value] : []), track, label);
      return column;
    }),
  );
}
function updateTime(force = false) {
  if (session && context) {
    session.seconds = Math.max(0, context.currentTime - started);
    if (running && session.seconds >= 10) {
      recordBpmMemory(bounded("bpm"));
    }
    if (force || session.seconds - storedAt >= 5) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(session));
      } catch {
        storageOK = false;
      }
      storedAt = session.seconds;
    }
  }
  const seconds = Math.floor(priorSeconds + (session?.seconds || 0));
  if (seconds === displaySecond && !force) return;
  displaySecond = seconds;
  chart(Boolean(session && running));
  const points = Math.floor(seconds / 60);
  write("points", String(points));
  const days = new Set(history.map((s) => s.date));
  if (session) days.add(session.date);
  write(
    "practice",
    Math.floor(seconds / 60) +
      "m " +
      (seconds % 60) +
      "s active · " +
      days.size +
      (days.size === 1 ? " practice day" : " practice days") +
      (storageOK ? "" : " · Browser storage unavailable"),
  );
}
let context: AudioContext | null = null;
let master: GainNode | null = null;
let limiter: DynamicsCompressorNode | null = null;
const channelGains = new Map<string, GainNode>();
function channelLevel(id: string) {
  return input(id).checked ? number(id + "-level") / 100 : 0;
}
for (const id of ["click-audio", "guide", "chords"]) {
  const applyLevel = () => {
    if (context)
      channelGains
        .get(id)
        ?.gain.setTargetAtTime(channelLevel(id), context.currentTime, 0.004);
  };
  input(id).addEventListener("change", applyLevel);
  input(id + "-level").addEventListener("input", applyLevel);
}
let running = false;
let starting = false;
let generation = 0;
let timer = 0;
let visualFrame = 0;
let nextTime = 0;
let pulse = 0;
let lead = 0;
let noiseBuffer: AudioBuffer | null = null;
type VisualEvent = { time: number; fn: () => void };
let visualQueue: VisualEvent[] = [];

function clearVisualQueue() {
  visualQueue = [];
  if (visualFrame) {
    window.cancelAnimationFrame(visualFrame);
    visualFrame = 0;
  }
}

function pumpVisualQueue() {
  if (!running || !context) {
    visualFrame = 0;
    return;
  }
  const now = context.currentTime + 0.008;
  while (visualQueue.length && visualQueue[0].time <= now) {
    const next = visualQueue.shift()!;
    next.fn();
  }
  visualFrame = window.requestAnimationFrame(pumpVisualQueue);
}

function at(time: number, fn: () => void) {
  let idx = visualQueue.length;
  while (idx > 0 && visualQueue[idx - 1].time > time) idx--;
  visualQueue.splice(idx, 0, { time, fn });
  if (!visualFrame && running) {
    visualFrame = window.requestAnimationFrame(pumpVisualQueue);
  }
}

const pluckCache = new Map<string, AudioBuffer>();

function getNoiseBuffer(ctx: AudioContext) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.2));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function getPluckBuffer(ctx: AudioContext, midi: number) {
  const key = `${ctx.sampleRate}:${midi}`;
  const cached = pluckCache.get(key);
  if (cached) return cached;
  const freq = 440 * 2 ** ((midi - 69) / 12);
  const sr = ctx.sampleRate;
  const duration = 0.85;
  const totalSamples = Math.floor(sr * duration);
  const period = Math.max(2, Math.round(sr / freq));
  const buffer = ctx.createBuffer(1, totalSamples, sr);
  const out = buffer.getChannelData(0);

  // Karplus-Strong plucked guitar string excitation + damped averaging loop.
  const ring = new Float32Array(period);
  let last = 0;
  for (let i = 0; i < period; i++) {
    // Slightly filtered pick burst for warm acoustic/electric guitar attack
    const white = Math.random() * 2 - 1;
    last = 0.55 * white + 0.45 * last;
    ring[i] = last;
  }
  const decay = 0.9945;
  let ptr = 0;
  for (let i = 0; i < totalSamples; i++) {
    const cur = ring[ptr];
    const next = ring[(ptr + 1) % period];
    const filtered = decay * 0.5 * (cur + next);
    out[i] = cur;
    ring[ptr] = filtered;
    ptr = (ptr + 1) % period;
  }
  if (pluckCache.size > 96) pluckCache.clear();
  pluckCache.set(key, buffer);
  return buffer;
}

function playPluckedString(
  ctx: AudioContext,
  destination: AudioNode,
  time: number,
  midi: number,
  length: number,
  gain: number,
) {
  const source = ctx.createBufferSource();
  source.buffer = getPluckBuffer(ctx, midi);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(3400, time);
  filter.frequency.exponentialRampToValueAtTime(1150, time + Math.min(0.6, length));
  const env = ctx.createGain();
  const stopAfter = Math.min(0.82, Math.max(0.14, length));
  env.gain.setValueAtTime(Math.max(0.0001, gain), time);
  env.gain.setValueAtTime(Math.max(0.0001, gain), time + Math.max(0.02, stopAfter - 0.05));
  env.gain.exponentialRampToValueAtTime(0.0001, time + stopAfter);
  source.connect(filter).connect(env).connect(destination);
  source.start(time);
  source.stop(time + stopAfter + 0.01);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    env.disconnect();
  };
}

async function auditionMidi(midi: number) {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") await context.resume();
    const dest = channelGains.get("guide") ?? master ?? context.destination;
    playPluckedString(context, dest, context.currentTime + 0.005, midi, 0.72, 0.26);
  } catch {}
}

function noiseBurst(
  channel: string,
  time: number,
  duration: number,
  filterType: BiquadFilterType,
  freq: number,
  q: number,
  gain: number,
) {
  const ctx = context!;
  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, time);
  filter.Q.setValueAtTime(q, time);
  const env = ctx.createGain();
  env.gain.setValueAtTime(Math.max(0.0001, gain), time);
  env.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  source.connect(filter).connect(env).connect(channelGains.get(channel)!);
  source.start(time);
  source.stop(time + duration + 0.006);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
    env.disconnect();
  };
}

function tone(
  channel: string,
  time: number,
  hz: number,
  length: number,
  type: OscillatorType,
  gain: number,
  endHz = hz,
  filterFreq?: number,
) {
  const ctx = context!,
    oscillator = ctx.createOscillator(),
    envelope = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(hz, time);
  if (endHz !== hz) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), time + length);
  }
  envelope.gain.setValueAtTime(0.0001, time);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), time + 0.002);
  envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
  let tail: AudioNode = envelope;
  let filter: BiquadFilterNode | undefined;
  if (filterFreq) {
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterFreq, time);
    envelope.connect(filter);
    tail = filter;
  }
  oscillator.connect(envelope);
  tail.connect(channelGains.get(channel)!);
  oscillator.start(time);
  oscillator.stop(time + length + 0.004);
  oscillator.onended = () => {
    oscillator.disconnect();
    envelope.disconnect();
    filter?.disconnect();
  };
}

function playClickVoice(index: number, time: number, gain: number) {
  switch (index) {
    case 0: // Wood block — hollow dual-sine resonance + crisp wood knock
      tone("click-audio", time, 1120, 0.036, "sine", gain * 0.95, 760);
      tone("click-audio", time, 1680, 0.018, "triangle", gain * 0.45, 1180);
      noiseBurst("click-audio", time, 0.012, "bandpass", 2400, 3.2, gain * 0.55);
      break;
    case 1: // Tape clack — Orpheus mechanical transient snap
      noiseBurst("click-audio", time, 0.015, "bandpass", 3200, 2.4, gain * 0.95);
      tone("click-audio", time, 940, 0.018, "triangle", gain * 0.55, 240);
      break;
    case 2: // Soft beep — smooth rounded sine ping
      tone("click-audio", time, 880, 0.055, "sine", gain * 0.85, 860);
      break;
    case 3: // Rim click — sharp woody stick transient
      tone("click-audio", time, 1880, 0.02, "triangle", gain * 0.72, 1120);
      noiseBurst("click-audio", time, 0.011, "highpass", 3600, 1.2, gain * 0.8);
      break;
    case 4: // Analog pulse — punchy filtered synth pulse
      tone("click-audio", time, 620, 0.032, "square", gain * 0.65, 360, 1750);
      break;
    case 5: { // Cowbell — realistic metallic percussion partials + woody stick impact
      const ctx = context!;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1240, time);
      filter.Q.setValueAtTime(3.1, time);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.exponentialRampToValueAtTime(gain * 1.15, time + 0.002);
      env.gain.exponentialRampToValueAtTime(gain * 0.28, time + 0.032);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.125);
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = "square";
      o2.type = "triangle";
      o1.frequency.setValueAtTime(545, time);
      o2.frequency.setValueAtTime(815, time);
      o1.connect(filter);
      o2.connect(filter);
      filter.connect(env).connect(channelGains.get("click-audio")!);
      o1.start(time);
      o2.start(time);
      o1.stop(time + 0.13);
      o2.stop(time + 0.13);
      o1.onended = () => {
        o1.disconnect();
        o2.disconnect();
        filter.disconnect();
        env.disconnect();
      };
      noiseBurst("click-audio", time, 0.01, "bandpass", 3200, 2.5, gain * 0.55);
      break;
    }
    case 7: { // Kick — punchy studio acoustic kick with beater transient
      const ctx = context!;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(160, time);
      osc.frequency.exponentialRampToValueAtTime(54, time + 0.042);
      osc.frequency.exponentialRampToValueAtTime(38, time + 0.14);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.exponentialRampToValueAtTime(gain * 1.65, time + 0.003);
      env.gain.exponentialRampToValueAtTime(gain * 0.6, time + 0.055);
      env.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);
      osc.connect(env).connect(channelGains.get("click-audio")!);
      osc.start(time);
      osc.stop(time + 0.16);
      osc.onended = () => {
        osc.disconnect();
        env.disconnect();
      };
      noiseBurst("click-audio", time, 0.012, "bandpass", 2400, 1.8, gain * 0.45);
      break;
    }
    case 8: { // Snare — resonant drum shell + crisp snare-wire noise tail
      tone("click-audio", time, 205, 0.072, "triangle", gain * 0.95, 132);
      tone("click-audio", time, 340, 0.032, "sine", gain * 0.45, 210);
      noiseBurst("click-audio", time, 0.13, "highpass", 1750, 0.9, gain * 1.05);
      noiseBurst("click-audio", time, 0.055, "bandpass", 3500, 1.5, gain * 0.65);
      break;
    }
    default: // Low tick — warm woody bass thud
      tone("click-audio", time, 340, 0.042, "sine", gain * 0.95, 175);
      noiseBurst("click-audio", time, 0.01, "bandpass", 1100, 2.0, gain * 0.35);
      break;
  }
}

function click(time: number, level: number) {
  if (!level || !input("click-audio").checked) return;
  const index = select(level > 1 ? "accent" : "base").selectedIndex;
  const gain = level === 2 ? 0.68 : level === 3 ? 0.52 : 0.42;
  playClickVoice(index, time, gain);
}

function playChordBar(time: number, midiNotes: number[], barLength: number) {
  const ctx = context!;
  const bus = channelGains.get("chords")!;
  const duration = Math.min(3.6, Math.max(0.35, barLength * 0.94));
  const perVoice = 0.055 / Math.max(1, Math.sqrt(midiNotes.length / 3));
  midiNotes.forEach((midi, idx) => {
    const onset = time + idx * 0.014;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(440 * 2 ** ((midi - 69) / 12), onset);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1600, onset);
    filter.frequency.exponentialRampToValueAtTime(680, onset + duration);
    env.gain.setValueAtTime(0.0001, onset);
    env.gain.exponentialRampToValueAtTime(perVoice, onset + 0.022);
    env.gain.exponentialRampToValueAtTime(perVoice * 0.45, onset + duration * 0.65);
    env.gain.exponentialRampToValueAtTime(0.0001, onset + duration);
    osc.connect(filter).connect(env).connect(bus);
    osc.start(onset);
    osc.stop(onset + duration + 0.01);
    osc.onended = () => {
      osc.disconnect();
      filter.disconnect();
      env.disconnect();
    };
  });
}

/**
 * Musical subdivision offset within a single main beat [0, 1).
 * Keeps main beat pulses strictly rock-solid and swings offbeat 8ths/16ths.
 */
function subdivisionOffset(index: number, count: number, groovePct: number) {
  if (count <= 1 || index === 0) return 0;
  if (count === 2) return 0.5 + (groovePct / 100) * 0.25;
  if (count === 4) {
    const base = index / 4;
    return index % 2 === 1 ? base + (groovePct / 100) * 0.125 : base;
  }
  return index / count;
}

function isGapSilentBar(bar: number) {
  const mode = select("gap-click").value;
  if (mode === "off") return false;
  const [playBars, silentBars] = mode.split("-").map(Number);
  if (!playBars || !silentBars) return false;
  return bar % (playBars + silentBars) >= playBars;
}

function setTempo(value: number) {
  const clamped = String(Math.min(300, Math.max(30, Math.round(value))));
  input("bpm").value = clamped;
  input("tempo").value = clamped;
  const deckBpm = document.querySelector<HTMLInputElement>("[data-deck-bpm]");
  if (deckBpm) deckBpm.value = clamped;
  rhythm();
  syncChronosBadges();
  syncBpmMemoryChip();
}

function advanceRamp(repetitions: number) {
  if (input("ramp").checked && repetitions % bounded("loops") === 0 &&
      bounded("bpm") < bounded("target")) {
    setTempo(Math.min(bounded("target"), bounded("bpm") + bounded("increment")));
  }
}

function schedule() {
  const ctx = context!;
  if (nextTime < ctx.currentTime - 0.15) {
    nextTime = ctx.currentTime + 0.04;
  }
  while (nextTime < ctx.currentTime + 0.12) {
    const beat = 60 / bounded("bpm");
    const groovePct = number("groove");
    const index = pulse % pattern.length;
    const time = nextTime;
    const gapSilent = !lead && isGapSilentBar(barNumber);
    const barDisplay = barNumber + 1;
    const totalPulses = pattern.length;

    if (!gapSilent) {
      click(time, lead ? (index === 0 ? 2 : 1) : pattern[index]);
    }

    const subCount = lead ? 1 : number("subdivision");
    if (!lead && !gapSilent && subCount > 1 && input("click-audio").checked) {
      for (let s = 1; s < subCount; s++) {
        const subOnset = time + beat * subdivisionOffset(s, subCount, groovePct);
        playClickVoice(6, subOnset, 0.24);
      }
    }

    const leadSnapshot = lead;
    at(time, () => {
      const face = element("tempo").closest<HTMLElement>(".clock-face")!;
      face.style.setProperty("--swing", ++gearStep * 30 + "deg");
      face.classList.toggle("gap-silent", gapSilent);
      [...element("pulses").children].forEach((node, i) =>
        node.classList.toggle("lit", i === index),
      );
      write(
        "chronos-bar",
        leadSnapshot
          ? "COUNT · " + leadSnapshot
          : (gapSilent ? "GAP " : "BAR ") +
              String(barDisplay).padStart(2, "0") +
              " · " +
              (index + 1) +
              "/" +
              totalPulses,
      );
    });

    if (!lead && input("poly-on").checked) {
      const count = bounded("poly-count");
      const ring = element("poly-pulses");
      const first = index;
      const last = index + 1;
      for (let i = 0; i < count; i++) {
        const position = (i * pattern.length) / count;
        if (position < first - 1e-8 || position >= last - 1e-8) continue;
        const onset = time + Math.max(0, (position - first) * beat);
        if (!gapSilent && input("click-audio").checked)
          playClickVoice(select("poly-voice").selectedIndex, onset, 0.34);
        const dot = ring.children[i];
        at(onset, () => {
          ring.querySelector(".lit")?.classList.remove("lit");
          dot?.classList.add("lit");
        });
      }
    }

    if (lead) {
      const remaining = lead--;
      at(time, () => write("status", "Count-in · " + remaining));
      if (!lead) pulse = -1;
    } else {
      const exercise = exerciseSettings();
      at(time, () => {
        const segments = session?.segments;
        if (
          segments &&
          JSON.stringify(segments.at(-1)?.exercise) !== JSON.stringify(exercise)
        )
          segments.push({ start: Math.max(0, time - started), exercise });
      });
      const divisions = number("division");
      const notesPerBar = pattern.length * divisions;
      const chords = progression();
      const slot = barNumber % chords.length;
      if (index === 0) {
        if (input("chords").checked && triads[chords[slot]]) {
          playChordBar(time, triads[chords[slot]], beat * pattern.length);
        }
        at(time, () => showChords(slot));
      }
      const freeform = exercise.pattern === "Freeform";
      const activeBar = !freeform && loopedBar !== null ? loopedBar : barNumber;
      if (index === pattern.length - 1) {
        barNumber++;
        if (freeform && input("ramp").checked) advanceRamp(++freeformRampBars);
      }
      if (!freeform || !input("ramp").checked) freeformRampBars = 0;
      for (let i = 0; i < divisions; i++) {
        const barCol = index * divisions + i;
        const pos =
          !freeform && loopedBar !== null
            ? (loopedBar * notesPerBar + barCol) % sequence.length
            : cursor;
        const note = sequence[pos],
          offsetFrac = subdivisionOffset(i, divisions, groovePct),
          nextFrac =
            i + 1 < divisions
              ? subdivisionOffset(i + 1, divisions, groovePct)
              : 1,
          noteSpan = beat * Math.max(0.1, nextFrac - offsetFrac),
          onset = time + beat * offsetFrac;
        if (note && input("guide").checked && !freeform) {
          playPluckedString(
            ctx,
            channelGains.get("guide")!,
            onset,
            note.midi,
            Math.min(0.65, noteSpan * 1.15),
            0.16,
          );
        }
        const loop = iteration + 1;
        const lockedBar = loopedBar;
        at(onset, () => {
          drawTab(barCol, activeBar);
          write(
            "status",
            gapSilent
              ? "Gap click · hold time"
              : lockedBar !== null && !freeform
                ? "Looping Bar " + (lockedBar + 1)
                : !note && !freeform
                  ? "Rest · reset your hand"
                  : "Playing · loop " + loop,
          );
        });
        if (!freeform && loopedBar !== null) {
          if (barCol === notesPerBar - 1) {
            iteration++;
            advanceRamp(iteration);
          }
        } else if (++cursor === sequence.length) {
          cursor = 0;
          iteration++;
          if (!freeform) advanceRamp(iteration);
        }
      }
    }
    nextTime += beat;
    pulse++;
  }
  updateTime();
}

function practiceEvent(eventName: "gdm_practice_start" | "gdm_practice_complete") {
  document.dispatchEvent(new CustomEvent("jf:analytics-intent", { detail: { eventName } }));
}

function stop(message = "Stopped") {
  generation++;
  starting = false;
  if (!running) return;
  updateTime(true);
  running = false;
  window.clearInterval(timer);
  clearVisualQueue();
  for (const bus of channelGains.values()) bus.disconnect();
  channelGains.clear();
  master?.disconnect();
  limiter?.disconnect();
  master = null;
  limiter = null;
  session = null;
  storageKey = "";
  window.dispatchEvent(new Event("gdm-session-finished"));
  loadHistory();
  updateTime();
  write("play", "▶ Start");
  gdcRoot.classList.remove("is-running");
  write("status", message);
  const face = element("tempo").closest<HTMLElement>(".clock-face")!;
  face.style.setProperty("--swing", "0deg");
  face.classList.remove("gap-silent");
  write("chronos-bar", "BAR 01 · 1/" + (pattern.length || 4));
  drawTab(-1);
  showChords();
  element("pulses").querySelector(".lit")?.classList.remove("lit");
  element("poly-pulses").querySelector(".lit")?.classList.remove("lit");
}
const tipLink = import.meta.env.PUBLIC_GDM_TIP_LINK ??
  (import.meta.env.PROD ? "https://buy.stripe.com/9B6aEY3CFapD96B2iE0oM00" : "");
let welcomeShownAt = 0;
let welcomeOwner: string | undefined;
async function showPracticeWelcome(requested = false) {
  const key = "gdm.welcome.shownAt";
  const now = Date.now();
  try {
    welcomeShownAt = Math.max(welcomeShownAt, Number(localStorage.getItem(key)) || 0);
  } catch {}
  if (!requested && now - welcomeShownAt < 24 * 60 * 60 * 1000) return;
  const epoch = generation;
  const owner = welcomeOwner;
  if (owner === undefined && accountPanel) return;
  const tip = element<HTMLButtonElement>("gdm-tip");
  const status = element("tip-status");
  tip.disabled = true;
  tip.onclick = null;
  status.textContent = "Tips open when checkout is connected.";
  try {
    let identity = owner;
    if (!identity) {
      identity = localStorage.getItem("gdm.tip.guest") || crypto.randomUUID();
      localStorage.setItem("gdm.tip.guest", identity);
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("gdm-tip:" + identity));
    const ref = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const cacheKey = "gdm.supported." + ref;
    if (!requested && localStorage.getItem(cacheKey)) return;
    if (tipLink) {
      const response = await fetch("/api/gdm-support.php", {
        method: "POST", body: ref, cache: "no-store", signal: AbortSignal.timeout(4000),
      });
      if (!response.ok) return;
      const result = await response.json();
      if (!requested && result.supported === true) {
        localStorage.setItem(cacheKey, "1");
        return;
      }
      if (typeof result.supported !== "boolean") return;
      const link = new URL(tipLink);
      if (link.origin !== "https://buy.stripe.com") return;
      link.searchParams.set("client_reference_id", ref);
      tip.onclick = () => location.assign(link.href);
      tip.disabled = false;
      status.textContent = "";
    }
  } catch {
    if (tipLink) return;
  }
  const dialog = element<HTMLDialogElement>("practice-welcome");
  if (generation !== epoch || welcomeOwner !== owner || (!requested && (running || starting)) || document.hidden || dialog.open) return;
  dialog.showModal();
  if (requested) return;
  welcomeShownAt = now;
  try {
    localStorage.setItem(key, String(now));
  } catch {}
}
const shortcutMenu = element<HTMLDetailsElement>("gdm-menu");
shortcutMenu.querySelector("nav")?.addEventListener("click", () => {
  shortcutMenu.open = false;
});
document.addEventListener("click", (event) => {
  if (event.target instanceof Node && !shortcutMenu.contains(event.target)) shortcutMenu.open = false;
});
shortcutMenu.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !shortcutMenu.open) return;
  shortcutMenu.open = false;
  shortcutMenu.querySelector("summary")?.focus();
});
element("menu-support").addEventListener("click", () => void showPracticeWelcome(true));
element("menu-beta-test").addEventListener("click", () => {
  document.dispatchEvent(new CustomEvent("jf:open-beta-tester"));
});

async function toggle() {
  if (running) {
    const practiced = Boolean(session?.segments?.length);
    stop();
    if (practiced) {
      practiceEvent("gdm_practice_complete");
      void showPracticeWelcome();
    }
    return;
  }
  if (starting) return;
  starting = true;
  const attempt = ++generation;
  try {
    context ??= new AudioContext();
    await context.resume();
    if (attempt !== generation || document.hidden) return;
    master = context.createGain();
    master.gain.value = 0.72;
    limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 12;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.08;
    master.connect(limiter).connect(context.destination);
    for (const id of ["click-audio", "guide", "chords"]) {
      const bus = context.createGain();
      bus.gain.value = channelLevel(id);
      bus.connect(master);
      channelGains.set(id, bus);
    }
    running = true;
    cursor = 0;
    iteration = 0;
    freeformRampBars = 0;
    barNumber = 0;
    pulse = 0;
    lead = number("count") * pattern.length;
    started = context.currentTime + 0.06;
    storedAt = 0;
    nextTime = started;
    const now = new Date();
    storageKey = sessionPrefix + crypto.randomUUID();
    session = {
      date: [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
      ].join("-"),
      seconds: 0,
      began: now.toISOString(),
      segments: [],
    };
    write("play", "■ Stop");
    gdcRoot.classList.add("is-running");
    schedule();
    timer = window.setInterval(schedule, 25);
    practiceEvent("gdm_practice_start");
  } catch {
    stop();
    write("status", "Audio unavailable · try Start again");
  } finally {
    starting = false;
  }
}
element("play").onclick = toggle;
let taps: number[] = [];
function handleTap() {
  const now = performance.now();
  if (now - (taps.at(-1) || 0) > 2200) taps = [];
  taps = [...taps.slice(-5), now];
  if (taps.length > 1) {
    setTempo(Math.round((60000 * (taps.length - 1)) / (now - taps[0])));
    savePreferences();
  }
}
element("tap").onclick = handleTap;
document.querySelectorAll<HTMLButtonElement>("[data-deck-tap]").forEach((btn) => {
  btn.onclick = handleTap;
});
document.querySelectorAll<HTMLButtonElement>("[data-bpm-step]").forEach((btn) => {
  btn.onclick = (event) => {
    const base = Number(btn.dataset.bpmStep) || 0;
    const step = event.shiftKey ? base * 5 : base;
    setTempo(bounded("bpm") + step);
    savePreferences();
  };
});
function bindEditableBpm(field: HTMLInputElement | null) {
  if (!field) return;
  field.addEventListener("focus", () => field.select());
  field.addEventListener("click", () => field.select());
  const commit = () => {
    const raw = Number(field.value);
    setTempo(Number.isFinite(raw) && field.value.trim() !== "" ? raw : bounded("bpm"));
    savePreferences();
  };
  field.addEventListener("change", commit);
  field.addEventListener("blur", commit);
  field.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
      field.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      field.value = String(bounded("bpm"));
      field.blur();
    }
  });
}
bindEditableBpm(input("tempo"));
bindEditableBpm(document.querySelector<HTMLInputElement>("[data-deck-bpm]"));
input("bpm").addEventListener("input", () => setTempo(bounded("bpm")));
input("bpm").addEventListener("change", () => {
  setTempo(bounded("bpm"));
  savePreferences();
});
document.querySelectorAll<HTMLButtonElement>("[data-meter-btn]").forEach((btn) => {
  btn.onclick = () => {
    const target = btn.dataset.meterBtn!;
    if (select("meter").value === target) return;
    select("meter").value = target;
    select("meter").dispatchEvent(new Event("change", { bubbles: true }));
  };
});
input("groove").addEventListener("input", syncChronosBadges);
select("subdivision").addEventListener("change", syncChronosBadges);
select("gap-click").addEventListener("change", syncChronosBadges);
select("theory-key").onchange = () => {
  select("key").value = select("theory-key").value;
  select("key").dispatchEvent(new Event("change", { bubbles: true }));
};
select("theory-mode").onchange = () => {
  select("scale").value = select("theory-mode").value;
  select("scale").dispatchEvent(new Event("change", { bubbles: true }));
};
select("exp-chart").onchange = () => chart();
select("daily-goal").onchange = () => chart();
for (const id of [
  "key",
  "scale",
  "shape",
  "tuning",
  "position",
  "phrase",
  "last-fret",
  "direction",
  "division",
  "meter",
]) {
  select(id).onchange = () => {
    clearVisualQueue();
    pulse = 0;
    if (id === "meter") resetAccents();
    if (id === "tuning") tuner.refreshStrings();
    arrange();
  };
}
const tuner = attachTuner(
  element<HTMLDialogElement>("tuner-dialog"),
  activeTuning,
  auditionMidi,
);
function openTuner() {
  if (running || starting) stop("Stopped for tuner");
  tuner.open();
}
element("open-tuner").onclick = openTuner;

function flashStatus(message: string, ms = 3200) {
  goalMessageUntil = Date.now() + ms;
  showStatus(message);
  window.setTimeout(() => {
    if (Date.now() >= goalMessageUntil) showStatus(latestStatus);
  }, ms + 50);
}

element("bpm-memory").onclick = () => {
  const saved = Number(element("bpm-memory").dataset.bpm);
  if (!Number.isFinite(saved) || saved < 30 || saved > 300) return;
  setTempo(saved);
  savePreferences();
  flashStatus("Recalled " + saved + " BPM");
};

function buildDrillUrl(): string {
  const url = new URL(window.location.href);
  url.search = "";
  const p = url.searchParams;
  p.set("key", select("key").value);
  p.set("scale", select("scale").value);
  p.set("shape", select("shape").value);
  p.set("tuning", select("tuning").value);
  p.set("region", select("position").value);
  p.set("pattern", select("phrase").value);
  p.set("dir", select("direction").value);
  p.set("div", select("division").value);
  p.set("bpm", String(bounded("bpm")));
  p.set("meter", select("meter").value);
  if (input("root-anchor").checked) p.set("root", "1");
  if (input("show-picking").checked) p.set("pick", "1");
  if (select("subdivision").value !== "1") p.set("sub", select("subdivision").value);
  if (number("groove") > 0) p.set("groove", String(number("groove")));
  if (select("gap-click").value !== "off") p.set("gap", select("gap-click").value);
  if (input("chords").checked) p.set("chords", "1");
  return url.toString();
}

async function copyDrillLink() {
  const url = buildDrillUrl();
  try {
    window.history.replaceState(null, "", url);
  } catch {}
  let copied = false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      copied = true;
    }
  } catch {}
  flashStatus(copied ? "Drill link copied!" : "Drill URL ready in address bar");
}
element("share-drill").onclick = () => void copyDrillLink();
element("menu-share-drill").onclick = () => void copyDrillLink();

input("root-anchor").addEventListener("change", () => {
  clearVisualQueue();
  pulse = 0;
  arrange();
});
input("show-picking").addEventListener("change", () => {
  element("tab").replaceChildren();
  drawTab(displayedNote, displayedBar);
});
element("clear-bar-loop").onclick = () => {
  loopedBar = null;
  syncBarLoopUi();
  element("tab").replaceChildren();
  drawTab(displayedNote, displayedBar);
};
document.querySelectorAll<HTMLButtonElement>("[data-map-labels]").forEach((btn) => {
  btn.onclick = () => {
    mapLabelMode = btn.dataset.mapLabels as "notes" | "intervals" | "dots";
    document.querySelectorAll<HTMLButtonElement>("[data-map-labels]").forEach((b) => {
      b.setAttribute("aria-pressed", String(b === btn));
    });
    if (lastMapArgs) drawScaleMap(...lastMapArgs);
  };
});
element("map-chord-tones").onclick = () => {
  showChordTonesOnMap = !showChordTonesOnMap;
  element("map-chord-tones").setAttribute("aria-pressed", String(showChordTonesOnMap));
  syncMapChordHighlights();
};
select("preset").onchange = () => {
  if (select("preset").value === "custom") return;
  select("preset").value.split(",").forEach((value, i) => {
    if (Number(value) < triads.length) select("chord" + i).value = value;
    else {
      select("chord" + i).value = i ? "-1" : "0";
      select("preset").value = "custom";
    }
  });
  showChords();
};
for (let i = 0; i < 4; i++)
  select("chord" + i).onchange = () => {
    select("preset").value = "custom";
    showChords();
  };
for (const id of ["target", "loops", "increment"])
  input(id).onchange = () => {
    input(id).value = String(bounded(id));
    syncChronosBadges();
  };
document.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (document.querySelector("dialog[open]")) return;
  const target = event.target instanceof HTMLElement ? event.target : null;
  const inFormField = Boolean(
    target?.closest("input, select, textarea, [contenteditable]"),
  );
  const inInteractive = Boolean(
    target?.closest("button, a, summary, input, select, textarea, [contenteditable]"),
  );

  if (event.code === "Space" && !event.repeat && !inInteractive) {
    event.preventDefault();
    void toggle();
    return;
  }
  if (inFormField) return;

  if (event.code === "KeyP" && !event.repeat) {
    event.preventDefault();
    void toggle();
  } else if (event.code === "ArrowUp" || event.code === "BracketRight") {
    event.preventDefault();
    setTempo(bounded("bpm") + (event.shiftKey ? 5 : 1));
    savePreferences();
  } else if (event.code === "ArrowDown" || event.code === "BracketLeft") {
    event.preventDefault();
    setTempo(bounded("bpm") - (event.shiftKey ? 5 : 1));
    savePreferences();
  } else if (event.code === "KeyT" && !event.repeat) {
    event.preventDefault();
    handleTap();
  } else if (event.code === "KeyU" && !event.repeat) {
    event.preventDefault();
    openTuner();
  } else if (event.code === "KeyM" && !event.repeat) {
    event.preventDefault();
    input("click-audio").click();
  } else if (event.code === "KeyG" && !event.repeat) {
    event.preventDefault();
    input("guide").click();
  } else if (event.code === "KeyC" && !event.repeat) {
    event.preventDefault();
    input("chords").click();
  } else if (event.code === "KeyF" && !event.repeat) {
    event.preventDefault();
    const map = element("scale-map");
    if (fullScaleOpen()) map.hidePopover();
    else map.showPopover();
  } else if (event.code === "Digit0" && !event.repeat) {
    event.preventDefault();
    focus("Balanced");
  } else if (event.code === "Digit1" && !event.repeat) {
    event.preventDefault();
    focus("Timing");
  } else if (event.code === "Digit2" && !event.repeat) {
    event.preventDefault();
    focus("Technique");
  } else if (event.code === "Digit3" && !event.repeat) {
    event.preventDefault();
    focus("Theory");
  } else if (event.code === "Digit4" && !event.repeat) {
    event.preventDefault();
    focus("EXP");
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop("Paused · return to start");
});
window.addEventListener("pagehide", () => stop());
window.addEventListener("storage", () => {
  loadHistory();
  updateTime();
});
const neckDialog = element<HTMLDialogElement>("neck-dialog");
element("choose-neck").onclick = () => {
  neckDialog.showModal();
  neckDialog.querySelector<HTMLButtonElement>("[aria-pressed=true]")?.focus();
};
neckDialog
  .querySelectorAll<HTMLButtonElement>("[data-region]")
  .forEach((button) => {
    button.onclick = () => {
      select("position").value = button.dataset.region!;
      select("position").dispatchEvent(new Event("change", { bubbles: true }));
    };
  });
const preferences = Array.from(
  document
    .querySelector(".gdc")!
    .querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      "input[id]:not(#tempo), select[id]",
    ),
);
function savePreferences() {
  try {
    const values = Object.fromEntries(
      preferences.map((field) => [
        field.id,
        field instanceof HTMLInputElement && field.type === "checkbox"
          ? field.checked
          : field.value,
      ]),
    );
    localStorage.setItem("gdc.settings.v1", JSON.stringify({ ...values, lesson: activeLesson?.id }));
  } catch {
    storageOK = false;
  }
}
try {
  const values = JSON.parse(localStorage.getItem("gdc.settings.v1") || "{}");
  if (
    values.direction === "JunkBlock" ||
    values.direction === "Junk 01" ||
    values.direction === "Junk 02"
  ) {
    values.direction = "Up and down";
  }
  if (values.count === "4") values.count = "1";
  activeLesson = lessons.find((lesson) => lesson.id === values.lesson);
  showLoadedLesson();
  // Import the old five-fret preference into the nearest overlapping region.
  if (typeof values.position === "string" && /^\d+$/.test(values.position)) {
    const center = Number(values.position) + 2;
    values.position = center <= 7 ? "upper" : center <= 15 ? "middle" : "lower";
  }
  for (const field of preferences) {
    const value = values[field.id];
    if (field instanceof HTMLSelectElement) {
      if (Array.from(field.options).some((option) => option.value === value))
        field.value = value;
    } else if (field.type === "checkbox") {
      if (typeof value === "boolean") field.checked = value;
    } else if (
      typeof value === "string" &&
      value !== "" &&
      Number.isFinite(Number(value))
    ) {
      field.value = String(
        Math.min(
          Number(field.max),
          Math.max(Number(field.min), Math.round(Number(value))),
        ),
      );
    }
  }
} catch {
  storageOK = false;
}
function applyDrillParams(): boolean {
  const params = new URLSearchParams(window.location.search);
  const selectMap: [string, string][] = [
    ["key", "key"],
    ["scale", "scale"],
    ["shape", "shape"],
    ["tuning", "tuning"],
    ["region", "position"],
    ["pattern", "phrase"],
    ["dir", "direction"],
    ["div", "division"],
    ["meter", "meter"],
    ["sub", "subdivision"],
    ["gap", "gap-click"],
  ];
  let matched = false;
  for (const [param, fieldId] of selectMap) {
    const raw = params.get(param);
    if (raw === null) continue;
    const field = select(fieldId);
    if (Array.from(field.options).some((opt) => opt.value === raw)) {
      field.value = raw;
      matched = true;
    }
  }
  const bpmRaw = params.get("bpm");
  if (bpmRaw !== null && bpmRaw.trim() !== "" && Number.isFinite(Number(bpmRaw))) {
    input("bpm").value = String(Math.min(300, Math.max(30, Math.round(Number(bpmRaw)))));
    matched = true;
  }
  const grooveRaw = params.get("groove");
  if (grooveRaw !== null && grooveRaw.trim() !== "" && Number.isFinite(Number(grooveRaw))) {
    input("groove").value = String(Math.min(66, Math.max(0, Math.round(Number(grooveRaw)))));
    matched = true;
  }
  const boolMap: [string, string][] = [
    ["root", "root-anchor"],
    ["pick", "show-picking"],
    ["chords", "chords"],
  ];
  for (const [param, fieldId] of boolMap) {
    const raw = params.get(param);
    if (raw === "1" || raw === "true") {
      input(fieldId).checked = true;
      matched = true;
    } else if (raw === "0" || raw === "false") {
      input(fieldId).checked = false;
      matched = true;
    }
  }
  if (matched) {
    activeLesson = undefined;
    showLoadedLesson();
  }
  return matched;
}
const loadedSharedDrill = applyDrillParams();
document.querySelector(".gdc")!.addEventListener("change", savePreferences);
window.addEventListener("pagehide", savePreferences);
setTempo(bounded("bpm"));
resetAccents();
const rampPower = element("ramp-power");
const syncRamp = () => {
  rampPower.setAttribute("aria-pressed", String(input("ramp").checked));
  syncChronosBadges();
};
rampPower.onclick = () => input("ramp").click();
input("ramp").addEventListener("change", syncRamp);
syncRamp();
document.querySelectorAll<HTMLButtonElement>("[data-mute-for]").forEach((button) => {
  const channel = input(button.dataset.muteFor!);
  const syncMute = () => button.setAttribute("aria-pressed", String(!channel.checked));
  button.onclick = () => channel.click();
  channel.addEventListener("change", syncMute);
  syncMute();
});
document.querySelectorAll<HTMLButtonElement>("[data-deck-click]").forEach((button) => {
  const channel = input("click-audio");
  const syncDeckClick = () => button.setAttribute("aria-pressed", String(channel.checked));
  button.onclick = () => channel.click();
  channel.addEventListener("change", syncDeckClick);
  syncDeckClick();
});
syncPolyrhythm();
arrange();
loadHistory();
updateTime();
if (loadedSharedDrill) write("status", "Shared drill loaded · Press Start");

function levelForMinutes(minutes: number) {
  return Math.max(1, scaleMilestones.filter((m) => minutes >= m).length);
}

function buildShareSnapshot(): ShareCardSnapshot {
  updateTime();
  const allSessions = session ? [...history, session] : [...history];
  const totalSeconds = Math.floor(priorSeconds + (session?.seconds || 0));
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalExp = totalMinutes;
  const overallLevel = levelForMinutes(totalExp);
  const overallFloorExp = scaleMilestones[overallLevel - 1] ?? 0;
  const overallNextExp =
    scaleMilestones[overallLevel] ?? Math.max(overallFloorExp + 60, totalExp + 60);

  const dayTotals = new Map<string, number>();
  for (const entry of allSessions) {
    dayTotals.set(entry.date, (dayTotals.get(entry.date) || 0) + entry.seconds);
  }
  const now = new Date();
  const dateKey = (d: Date) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  const todayKey = dateKey(now);
  const todaySeconds = dayTotals.get(todayKey) || 0;
  const dailyGoalMinutes = number("daily-goal") || 15;
  const dailyGoalSeconds = dailyGoalMinutes * 60;
  const dailyComplete = todaySeconds >= dailyGoalSeconds;

  const rawWeek = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
    const key = dateKey(d);
    const label = d.toLocaleDateString(undefined, { weekday: "narrow" });
    return { label, seconds: dayTotals.get(key) || 0 };
  });
  const maxBar = Math.max(dailyGoalSeconds, ...rawWeek.map((w) => w.seconds), 1);
  const weekBars = rawWeek.map((w) => ({
    label: w.label,
    ratio: Math.min(1, w.seconds / maxBar),
  }));

  const scaleTimes = new Map(savedScaleTimes);
  if (session) addScaleTimes(scaleTimes, session);

  let fastestText = "—";
  let fastestRate = 0;
  for (const entry of allSessions) {
    const segs = entry.segments || [];
    segs.forEach(({ start, exercise: e }, idx) => {
      const secs = Math.max(0, (segs[idx + 1]?.start ?? entry.seconds) - start);
      const rate = e.bpm * e.notesPerPulse;
      if (secs > 0 && e.scale && rate > fastestRate) {
        fastestRate = rate;
        fastestText = `${e.bpm} BPM · ${rate} n/m`;
      }
    });
  }

  const activeScaleName = keys[currentKeyPitch] + " " + select("scale").value;
  const activeScaleSeconds = scaleTimes.get(activeScaleName) || 0;
  const topEntry = [...scaleTimes].sort((a, b) => b[1] - a[1])[0];
  const topScaleName = topEntry?.[0] ?? activeScaleName;
  const topScaleSeconds = topEntry?.[1] ?? activeScaleSeconds;

  return {
    totalExp,
    overallLevel,
    overallNextExp,
    overallFloorExp,
    totalMinutes,
    practiceDays: dayTotals.size,
    todaySeconds,
    dailyGoalMinutes,
    dailyComplete,
    fastestText,
    topScaleName,
    topScaleLevel: levelForMinutes(topScaleSeconds / 60),
    topScaleSeconds,
    activeScaleName,
    activeScaleLevel: levelForMinutes(activeScaleSeconds / 60),
    activeScaleSeconds,
    weekBars,
  };
}

const shareDialog = element<HTMLDialogElement>("share-exp-dialog");
const shareCanvas = element<HTMLCanvasElement>("share-card-preview");
const shareStatus = element("share-card-status");
const shareNativeBtn = element<HTMLButtonElement>("share-native-btn");
let shareMode: ShareCardMode = "overall";
let shareSnapshot: ShareCardSnapshot | null = null;
let sharePreviewTimer = 0;
let sharePreviewFrame = 0;

function stopSharePreview() {
  if (sharePreviewTimer) {
    window.clearInterval(sharePreviewTimer);
    sharePreviewTimer = 0;
  }
}

function drawSharePreview() {
  if (!shareSnapshot) return;
  const ctx = shareCanvas.getContext("2d");
  if (!ctx) return;
  drawShareCardFrame(ctx, shareCanvas.width, shareSnapshot, shareMode, sharePreviewFrame, 12);
}

function setShareMode(mode: ShareCardMode) {
  shareMode = mode;
  sharePreviewFrame = 0;
  shareDialog.querySelectorAll<HTMLButtonElement>("[data-share-mode]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.shareMode === mode));
  });
  drawSharePreview();
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function openShareExpDialog(defaultMode?: ShareCardMode) {
  const journalDialog = element<HTMLDialogElement>("journal");
  if (journalDialog.open) journalDialog.close();
  shareSnapshot = buildShareSnapshot();
  const initialMode = defaultMode ?? (shareSnapshot.dailyComplete ? "daily" : "overall");
  setShareMode(initialMode);
  shareStatus.textContent = "PNG (1080×1080) works best on Facebook & Instagram · GIF loops on Reddit, Discord & X.";
  shareNativeBtn.hidden = !(
    typeof navigator.share === "function" && typeof navigator.canShare === "function"
  );
  stopSharePreview();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    sharePreviewTimer = window.setInterval(() => {
      sharePreviewFrame = (sharePreviewFrame + 1) % 12;
      drawSharePreview();
    }, 180);
  }
  shareDialog.showModal();
}

shareDialog.addEventListener("close", stopSharePreview);
shareDialog.querySelectorAll<HTMLButtonElement>("[data-share-mode]").forEach((btn) => {
  btn.onclick = () => setShareMode(btn.dataset.shareMode as ShareCardMode);
});

element("share-download-png").onclick = async () => {
  if (!shareSnapshot) return;
  shareStatus.textContent = "Rendering 1080×1080 PNG…";
  try {
    const blob = await renderShareCardPng(shareSnapshot, shareMode, 1080);
    triggerBlobDownload(blob, `gdm-exp-${shareMode}.png`);
    shareStatus.textContent = `Saved gdm-exp-${shareMode}.png (${Math.round(blob.size / 1024)} KB)`;
  } catch {
    shareStatus.textContent = "Could not export PNG in this browser.";
  }
};

element("share-download-gif").onclick = () => {
  if (!shareSnapshot) return;
  const gifBtn = element<HTMLButtonElement>("share-download-gif");
  gifBtn.disabled = true;
  shareStatus.textContent = "Encoding animated GIF…";
  window.setTimeout(() => {
    try {
      const blob = renderShareCardGif(shareSnapshot!, shareMode, 480, 12, 14);
      triggerBlobDownload(blob, `gdm-exp-${shareMode}.gif`);
      shareStatus.textContent = `Saved gdm-exp-${shareMode}.gif (${Math.round(blob.size / 1024)} KB)`;
    } catch {
      shareStatus.textContent = "Could not encode GIF in this browser.";
    } finally {
      gifBtn.disabled = false;
    }
  }, 24);
};

shareNativeBtn.onclick = async () => {
  if (!shareSnapshot) return;
  try {
    const blob = await renderShareCardPng(shareSnapshot, shareMode, 1080);
    const file = new File([blob], `gdm-exp-${shareMode}.png`, { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        title: "Guitar Discipline Machine // GDM-01",
        text: `LV ${shareSnapshot.overallLevel} · ${shareSnapshot.totalExp} EXP on Guitar Discipline Machine`,
        files: [file],
      });
      shareStatus.textContent = "Shared!";
    } else {
      triggerBlobDownload(blob, `gdm-exp-${shareMode}.png`);
      shareStatus.textContent = "Saved PNG (native file sharing not supported on this device).";
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return;
    shareStatus.textContent = "Share canceled or unavailable — use Download PNG/GIF.";
  }
};

element("open-share-exp").onclick = () => openShareExpDialog();
element("menu-share-exp").onclick = () => openShareExpDialog();
element("journal-share-exp").onclick = () => openShareExpDialog();

const accountPanel = document.querySelector<HTMLElement>(
  "[data-account-config]",
);
if (accountPanel) {
  import("./gdm-account")
    .then(({ connectAccount }) =>
      connectAccount(
        JSON.parse(accountPanel.dataset.accountConfig!),
        (uid) => {
          welcomeOwner = uid;
          const prefix = uid ? "gdm." + uid + ".session." : "gdc.session.";
          if (prefix !== sessionPrefix) stop();
          sessionPrefix = prefix;
        },
        (rows) => {
          cloudRows = rows;
          loadHistory();
          updateTime();
        },
      ),
    )
    .catch(() =>
      write(
        "sync-state",
        "Account connection unavailable · guest practice is ready",
      ),
    );
}
