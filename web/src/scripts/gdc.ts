import { lessonBooks, type Lesson } from "./gdc-lessons";
import { keys, pitchClass, scales, scaleChords, spellNotes, tuning } from "./gdc-scales";
import { regions, makeExercise, type Pattern } from "./gdc-exercises";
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
function progression() {
  const slots = [0, 1, 2, 3].map((i) => number("chord" + i))
    .filter((i) => i >= 0 && i < triads.length);
  return slots.length ? slots : [0];
}
function showChords(active = -1) {
  const strip = element("changes");
  const degree = progression()[Math.max(0, active)];
  const pitches = triads[degree]?.map((n) => n % 12) ?? [];
  element("keyboard")
    .querySelectorAll<HTMLElement>("i")
    .forEach((key) => {
      key.classList.toggle(
        "in-chord",
        pitches.includes(Number(key.dataset.pitch)),
      );
    });
  strip.replaceChildren(
    ...progression().map((degree, i) => {
      const chip = document.createElement("span");
      chip.textContent = chordNames[degree];
      if (i === active) chip.className = "current";
      return chip;
    }),
  );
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
  drawScaleMap(name + " " + mode, key, degrees, notes);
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
  const high = Math.min(region.high, number("last-fret"));
  select("phrase").disabled = select("direction").value === "JunkBlock";
  sequence = makeExercise(
    key,
    degrees,
    region.low,
    high,
    select("direction").value,
    select("phrase").value as Pattern,
  );
  if (["Ascending", "Descending"].includes(select("direction").value)) {
    const notesPerBar = pattern.length * number("division");
    const padding = (notesPerBar - sequence.length % notesPerBar) % notesPerBar;
    sequence.push(...Array<null>(padding + notesPerBar).fill(null));
  }
  write("choose-neck", region.label + " · " + region.low + "–" + high);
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
  write("exercise", name + " " + mode);
  cursor = 0;
  iteration = 0;
  barNumber = 0;
  element("tab").replaceChildren();
  drawTab(-1);
  showChords();
  rhythm();
}
function drawScaleMap(title: string, key: number, degrees: number[], notes: string[]) {
  write("scale-map-title", title + " · Full Scale");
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
    const size = fret === 0 ? 38 : Math.round(26 + 26 * 2 ** (-fret / 12));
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
  ["e", "B", "G", "D", "A", "E"].forEach((string, index) => {
    const row = body.insertRow();
    addHeading(row, string, "row");
    for (let fret = 0; fret <= lastFret; fret++) {
      const degree = degrees.indexOf((tuning[tuning.length - 1 - index] + fret - key + 12) % 12);
      const cell = row.insertCell();
      if (markers.has(fret)) cell.classList.add("marked-fret");
      if (degree >= 0) {
        const label = document.createElement("span");
        label.textContent = notes[degree];
        cell.append(label);
        if (degree === 0) cell.classList.add("root-note");
      }
    }
  });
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
    if (measure.dataset.bar !== String(absoluteBar)) {
      measure.dataset.bar = String(absoluteBar);
      measure.replaceChildren();
      const heading = document.createElement("small");
      const isRestBar = Array.from({ length: columns }, (_, i) =>
        sequence[(absoluteBar * columns + i) % sequence.length]).every((note) => note === null);
      heading.textContent = "Bar " + (absoluteBar + 1) + (isRestBar ? " · Rest" : "");
      measure.append(heading);
      ["e", "B", "G", "D", "A", "E"].forEach((label, row) => {
        const line = document.createElement("div");
        line.className = "tab-line";
        line.style.gridTemplateColumns =
          "1ch repeat(" + columns + ", minmax(1.3ch,1fr))";
        line.append(label);
        for (let i = 0; i < columns; i++) {
          const col = slot * columns + i;
          const note = sequence[(absoluteBar * columns + i) % sequence.length];
          const cell = document.createElement("span");
          cell.textContent = note?.string === 5 - row ? String(note.fret) : "";
          cell.dataset.col = String(col);
          if (i % division === 0) cell.className = "pulse-edge";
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
function resetAccents() {
  pattern = [...accents[select("meter").value]];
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
const mobileDeck = matchMedia("(max-width: 899px)");
const modeTabs = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-focus-tab]"),
);
let mobilePanel = "Technique";

function focus(name: string) {
  if (name !== "Balanced") mobilePanel = name;
  const effectiveMobile = name === "Balanced" ? mobilePanel : name;
  rack.dataset.focus = name;
  rack.dataset.mobilePanel = effectiveMobile;
  const isMobile = mobileDeck.matches;

  rack.querySelectorAll<HTMLElement>("section").forEach((panel) => {
    const id = panel.dataset.panel!;
    const active = isMobile ? id === effectiveMobile : id === name;
    const compact = !isMobile && !active && name !== "Balanced";
    const timingRow = panel.querySelector<HTMLElement>(".row");
    const panelTray = panel.querySelector<HTMLElement>(".tray");
    if (timingRow && panelTray) {
      if (compact) panelTray.querySelector("header")!.after(timingRow);
      else panelTray.before(timingRow);
    }
    panel.classList.toggle("large", active);
    panel.classList.toggle("compact", compact);
    panel.classList.toggle("mobile-active", id === effectiveMobile);
    const tray = panel.querySelector<HTMLElement>(".tray");
    if (tray) {
      if (tray.matches(":popover-open")) tray.hidePopover();
      if (id === "EXP" || compact) tray.setAttribute("popover", "auto");
      else tray.removeAttribute("popover");
    }
    const button = panel.querySelector<HTMLButtonElement>("button.focus")!;
    button.setAttribute("aria-pressed", String(!isMobile && active));
    button.title = (active ? "Restore " : "Enlarge ") + id;
    button.setAttribute("aria-label", (active ? "Restore " : "Enlarge ") + id);
  });

  const pressedTab = isMobile ? effectiveMobile : name;
  modeTabs.forEach((tab) => {
    tab.setAttribute("aria-pressed", String(tab.dataset.focusTab === pressedTab));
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
modeTabs.forEach((tab) => {
  tab.onclick = () => focus(tab.dataset.focusTab!);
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

mobileDeck.addEventListener("change", () =>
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
function loadLesson(lesson: Lesson) {
  if (running || starting) return;
  activeLesson = lesson;
  select("key").value = String(keys.indexOf(lesson.key));
  select("scale").value = lesson.scale;
  select("position").value = lesson.region;
  select("meter").value = "4/4";
  select("direction").value = "Up and down";
  select("phrase").value = lesson.pattern;
  select("division").value = String(lesson.pulses);
  input("groove").value = "0";
  input("poly-on").checked = false;
  syncPolyrhythm();
  input("chords").checked = Boolean(lesson.backing);
  input("ramp").checked = false;
  syncRamp();
  select("preset").value = "custom";
  lesson.backing?.forEach((degree, i) => select("chord" + i).value = String(degree));
  if (fullScaleOpen()) element("scale-map").hidePopover();
  setTempo(lesson.bpm);
  resetAccents();
  arrange();
  input("chords").dispatchEvent(new Event("change", { bubbles: true }));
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
      const cover = document.createElement("span");
      cover.className = "lesson-book-icon";
      cover.setAttribute("aria-hidden", "true");
      const name = document.createElement("strong");
      name.textContent = book.name;
      const completed = book.lessons.reduce((sum, lesson) =>
        sum + Math.min(totals.get(lesson.id) ?? 0, lesson.minutes * 60), 0);
      const target = book.lessons.reduce((sum, lesson) => sum + lesson.minutes * 60, 0);
      const [meter, readout] = lessonMeter(book.name + " book progress", completed, target);
      card.append(cover, name, meter, readout);
      card.onclick = () => { selectedBook = index; renderLessons(); element("lesson-back").focus(); };
      return card;
    }));
    return;
  }
  const book = lessonBooks[selectedBook];
  write("lesson-book-title", book.name);
  element("lesson-list").replaceChildren(...book.lessons.map((lesson) => {
    const item = document.createElement("li");
    const heading = document.createElement("h4");
    heading.textContent = lesson.title;
    const settings = document.createElement("small");
    settings.textContent = [lesson.key + " " + lesson.scale, lesson.bpm + " BPM"].join(" · ");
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
    item.append(heading, settings, cue, transfer,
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
function exerciseSettings(): Exercise {
  const freeform = fullScaleOpen();
  const lesson = activeLesson;
  const matchesLesson = lesson &&
    pitchClass(select("key").selectedOptions[0].text) === pitchClass(lesson.key) &&
    select("scale").value === lesson.scale && select("meter").value === "4/4" &&
    (freeform || (select("position").value === lesson.region &&
      select("phrase").value === lesson.pattern && select("direction").value === "Up and down" &&
      number("division") === lesson.pulses));
  return {
    ...(matchesLesson ? { lesson: lesson.id } : {}),
    scale: keys[pitchClass(select("key").selectedOptions[0].text)] + " " + select("scale").value,
    region: freeform ? "Full neck" : select("position").selectedOptions[0].text,
    lastFret: number("last-fret"),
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
        const rate = e.bpm * e.notesPerPulse;
        if (e.scale && rate > fastestRate) {
          fastestRate = rate;
          fastest = e;
        }
        const region = (e.region || "").toLowerCase();
        const areas = neckAreas.map((area, index) => region.startsWith("full neck") ||
          region.includes(area.toLowerCase()) ? index : -1).filter((index) => index >= 0);
        for (const area of areas) neckTimes[area] += seconds / areas.length;
      }
      const line = document.createElement("p");
      line.textContent = [
        duration(seconds),
        e.scale,
        lessons.find((lesson) => lesson.id === e.lesson)?.title,
        e.region,
        "neck limit " + e.lastFret,
        e.pattern,
        e.direction,
        e.bpm + " BPM",
        e.meter,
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
function addScaleTimes(totals: Map<string, number>, entry: Session) {
  const segments = entry.segments || [];
  segments.forEach((segment, i) => {
    const seconds = (segments[i + 1]?.start ?? entry.seconds) - segment.start;
    const scale = segment.exercise.scale;
    if (seconds > 0) totals.set(scale, (totals.get(scale) || 0) + seconds);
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
  for (const entry of history) addScaleTimes(savedScaleTimes, entry);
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
  const showScales = select("exp-chart").value === "scales";
  chartArea.dataset.period = range;
  chartArea.classList.toggle("scale-bars", showScales);
  chartArea.classList.toggle(
    "empty-week",
    !showScales && week.every((day) => day.seconds === 0),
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
let nextTime = 0;
let pulse = 0;
let lead = 0;
const timers = new Set<number>();
function at(time: number, fn: () => void) {
  const token = window.setTimeout(
    () => {
      timers.delete(token);
      if (running) fn();
    },
    Math.max(0, (time - context!.currentTime) * 1000),
  );
  timers.add(token);
}
function tone(
  channel: string,
  time: number,
  hz: number,
  length: number,
  type: OscillatorType,
  gain: number,
  endHz = hz,
) {
  const ctx = context!,
    oscillator = ctx.createOscillator(),
    envelope = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(hz, time);
  oscillator.frequency.exponentialRampToValueAtTime(endHz, time + length);
  envelope.gain.setValueAtTime(0.0001, time);
  envelope.gain.exponentialRampToValueAtTime(gain, time + 0.002);
  envelope.gain.exponentialRampToValueAtTime(0.0001, time + length);
  oscillator.connect(envelope).connect(channelGains.get(channel)!);
  oscillator.start(time);
  oscillator.stop(time + length + 0.002);
  oscillator.onended = () => {
    oscillator.disconnect();
    envelope.disconnect();
  };
}
const voices: [number, number, OscillatorType, number][] = [
  [1460, 580, "sine", 0.045],
  [1700, 220, "sawtooth", 0.019],
  [840, 840, "sine", 0.065],
  [2400, 1200, "triangle", 0.022],
  [580, 350, "square", 0.035],
  [810, 810, "square", 0.075],
  [420, 310, "triangle", 0.045],
];
function click(time: number, level: number) {
  if (!level || !input("click-audio").checked) return;
  const index = select(level > 1 ? "accent" : "base").selectedIndex;
  const gain = level === 2 ? 0.27 : level === 3 ? 0.21 : 0.16;
  playClickVoice(index, time, gain);
}
function playClickVoice(index: number, time: number, gain: number) {
  const [hz, end, type, len] = voices[index];
  tone("click-audio", time, hz, len, type, gain, end);
  if (index === 5) tone("click-audio", time, 540, 0.06, "square", gain * 0.48);
}
function setTempo(value: number) {
  const clamped = String(Math.min(300, Math.max(30, value)));
  input("bpm").value = clamped;
  write("tempo", clamped);
  const deckBpm = document.querySelector<HTMLElement>("[data-deck-bpm]");
  if (deckBpm) deckBpm.textContent = clamped;
  rhythm();
}
function advanceRamp(repetitions: number) {
  if (input("ramp").checked && repetitions % bounded("loops") === 0 &&
      bounded("bpm") < bounded("target")) {
    setTempo(Math.min(bounded("target"), bounded("bpm") + bounded("increment")));
  }
}
function schedule() {
  const ctx = context!;
  if (nextTime < ctx.currentTime - 0.05) {
    stop("Playback interrupted · restart");
    return;
  }
  while (nextTime < ctx.currentTime + 0.1) {
    const beat = 60 / bounded("bpm");
    const groove = number("groove") / 200;
    const index = pulse % pattern.length;
    const following = (index + 1) % pattern.length;
    const span = beat * (1 + ((following % 2) - (index % 2)) * groove);
    const time = nextTime;
    click(time, lead ? 1 : pattern[index]);
    at(time, () => {
      element("tempo")
        .closest<HTMLElement>(".clock-face")!
        .style.setProperty("--swing", ++gearStep * 30 + "deg");
      [...element("pulses").children].forEach((node, i) =>
        node.classList.toggle("lit", i === index),
      );
    });
    if (!lead && input("poly-on").checked) {
      const count = bounded("poly-count");
      const ring = element("poly-pulses");
      const first = index + (index % 2) * groove;
      const last = first + span / beat;
      for (let i = 0; i < count; i++) {
        const position = i * pattern.length / count;
        if (position < first - 1e-8 || position >= last - 1e-8) continue;
        const onset = time + Math.max(0, (position - first) * beat);
        if (input("click-audio").checked)
          playClickVoice(select("poly-voice").selectedIndex, onset, 0.12);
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
      const chords = progression();
      const slot = barNumber % chords.length;
      if (input("chords").checked) {
        for (const midi of triads[chords[slot]])
          tone(
            "chords",
            time,
            440 * 2 ** ((midi - 69) / 12),
            span * 0.92,
            "sine",
            0.105,
          );
      }
      if (index === 0) at(time, () => showChords(slot));
      const playingBar = barNumber;
      const freeform = exercise.pattern === "Freeform";
      if (index === pattern.length - 1) {
        barNumber++;
        if (freeform && input("ramp").checked) advanceRamp(++freeformRampBars);
      }
      if (!freeform || !input("ramp").checked) freeformRampBars = 0;
      for (let i = 0; i < divisions; i++) {
        const pos = cursor,
          note = sequence[pos],
          onset = time + (span * i) / divisions;
        if (note && input("guide").checked && exercise.pattern !== "Freeform")
          tone(
            "guide",
            onset,
            440 * 2 ** ((note.midi - 69) / 12),
            Math.min(0.42, (span / divisions) * 0.78),
            "triangle",
            0.23,
          );
        const loop = iteration + 1;
        at(onset, () => {
          drawTab(index * divisions + i, playingBar);
          write("status", !note && !freeform ? "Rest · reset your hand" : "Playing · loop " + loop);
        });
        if (++cursor === sequence.length) {
          cursor = 0;
          iteration++;
          if (!freeform) advanceRamp(iteration);
        }
      }
    }
    nextTime += span;
    pulse++;
  }
  updateTime();
}
function stop(message = "Stopped") {
  generation++;
  starting = false;
  if (!running) return;
  updateTime(true);
  running = false;
  window.clearInterval(timer);
  timers.forEach(clearTimeout);
  timers.clear();
  for (const bus of channelGains.values()) bus.disconnect();
  channelGains.clear();
  master?.disconnect();
  session = null;
  storageKey = "";
  window.dispatchEvent(new Event("gdm-session-finished"));
  loadHistory();
  updateTime();
  write("play", "▶ Start");
  gdcRoot.classList.remove("is-running");
  write("status", message);
  element("tempo")
    .closest<HTMLElement>(".clock-face")!
    .style.setProperty("--swing", "0deg");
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

async function toggle() {
  if (running) {
    const practiced = Boolean(session?.segments?.length);
    stop();
    if (practiced) void showPracticeWelcome();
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
    master.gain.value = 0.55;
    master.connect(context.destination);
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
    lead = number("count");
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
input("bpm").onchange = () => setTempo(bounded("bpm"));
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
  "position",
  "phrase",
  "last-fret",
  "direction",
  "division",
  "meter",
]) {
  select(id).onchange = () => {
    timers.forEach(clearTimeout);
    timers.clear();
    pulse = 0;
    if (id === "meter") resetAccents();
    arrange();
  };
}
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
      "input[id], select[id]",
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
  if (values.direction === "Junk 01" || values.direction === "Junk 02") values.direction = "JunkBlock";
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
document.querySelector(".gdc")!.addEventListener("change", savePreferences);
window.addEventListener("pagehide", savePreferences);
setTempo(bounded("bpm"));
resetAccents();
const rampPower = element("ramp-power");
const syncRamp = () => rampPower.setAttribute("aria-pressed", String(input("ramp").checked));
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
