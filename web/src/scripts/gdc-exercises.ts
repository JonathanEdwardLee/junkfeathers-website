import { tuning as defaultTuning } from "./gdc-scales";

export const regions = [
  { id: "upper", label: "Upper", low: 0, high: 8 },
  { id: "middle", label: "Middle", low: 6, high: 16 },
  { id: "lower", label: "Lower", low: 14, high: 24 },
  { id: "upper-middle", label: "Upper + middle", low: 0, high: 16 },
  { id: "middle-lower", label: "Middle + lower", low: 6, high: 24 },
  { id: "full", label: "Full neck", low: 0, high: 24 },
] as const;

export const shapes = [
  { id: "auto", label: "Neck route" },
  { id: "3nps", label: "3 notes / string" },
  { id: "box1", label: "Box 1 (Pos 1)" },
  { id: "box2", label: "Box 2 (Pos 2)" },
  { id: "box3", label: "Box 3 (Pos 3)" },
  { id: "box4", label: "Box 4 (Pos 4)" },
  { id: "box5", label: "Box 5 (Pos 5)" },
  { id: "single", label: "Single string" },
] as const;

export type ShapeId = typeof shapes[number]["id"];

export const patterns = {
  "Scale steps": [0],
  "Groups of three": [0, 1, 2],
  "Groups of four": [0, 1, 2, 3],
  "Diatonic thirds": [0, 2],
  "Triad outlines": [0, 2, 4],
  "Reverse groups of three": [2, 1, 0],
  "Return to the first note": [0, 1, 0, 2],
} as const;

export type Pattern = keyof typeof patterns;
export type Note = { midi: number; string: number; fret: number };

function isInScale(midi: number, key: number, degrees: number[]) {
  return degrees.includes((((midi - key) % 12) + 12) % 12);
}

function isRoot(midi: number, key: number) {
  return (((midi - key) % 12) + 12) % 12 === 0;
}

function build3Nps(
  key: number,
  degrees: number[],
  low: number,
  high: number,
  tuningMidi: number[],
  lastFret: number,
): Note[] {
  const perString = degrees.length <= 5 ? 2 : 3;
  const open0 = tuningMidi[0];

  // Anchor on the lowest root in [low, high] on string 0, else lowest scale note in [low, high].
  let startFret = -1;
  for (let fret = low; fret <= Math.min(high, lastFret); fret++) {
    if (isRoot(open0 + fret, key)) {
      startFret = fret;
      break;
    }
  }
  if (startFret < 0) {
    for (let fret = low; fret <= Math.min(high, lastFret); fret++) {
      if (isInScale(open0 + fret, key, degrees)) {
        startFret = fret;
        break;
      }
    }
  }
  if (startFret < 0) startFret = 0;

  // Build strictly ascending scale pitches from open0 + startFret upward.
  const maxMidi = tuningMidi[tuningMidi.length - 1] + lastFret;
  const scalePitches: number[] = [];
  for (let midi = open0 + startFret; midi <= maxMidi; midi++) {
    if (isInScale(midi, key, degrees)) scalePitches.push(midi);
  }

  const result: Note[] = [];
  let pitchIdx = 0;
  for (let s = 0; s < tuningMidi.length && pitchIdx < scalePitches.length; s++) {
    const open = tuningMidi[s];
    let placed = 0;
    while (placed < perString && pitchIdx < scalePitches.length) {
      const midi = scalePitches[pitchIdx];
      const fret = midi - open;
      if (fret < 0) {
        pitchIdx++;
        continue;
      }
      if (fret > lastFret) break;
      result.push({ string: s, fret, midi });
      pitchIdx++;
      placed++;
    }
  }
  return result;
}

function buildBoxPosition(
  boxIndex: number, // 0..4
  key: number,
  degrees: number[],
  tuningMidi: number[],
  lastFret: number,
): Note[] {
  const open0 = tuningMidi[0];
  const rootOnLow = (((key - (open0 % 12)) % 12) + 12) % 12;

  // For 5-note pentatonics, anchor each of the 5 boxes on each pentatonic degree (2 notes/string).
  if (degrees.length === 5) {
    let startFret = (rootOnLow + degrees[boxIndex]) % 12;
    if (startFret === 0 && boxIndex > 0 && lastFret >= 16) startFret = 12;
    const maxMidi = tuningMidi[tuningMidi.length - 1] + lastFret;
    const scalePitches: number[] = [];
    for (let midi = open0 + startFret; midi <= maxMidi; midi++) {
      if (isInScale(midi, key, degrees)) scalePitches.push(midi);
    }
    const result: Note[] = [];
    let idx = 0;
    for (let s = 0; s < tuningMidi.length && idx < scalePitches.length; s++) {
      const open = tuningMidi[s];
      let placed = 0;
      while (placed < 2 && idx < scalePitches.length) {
        const midi = scalePitches[idx];
        const fret = midi - open;
        if (fret < 0) {
          idx++;
          continue;
        }
        if (fret > lastFret) break;
        result.push({ string: s, fret, midi });
        idx++;
        placed++;
      }
    }
    return result;
  }

  // For 6+ note scales (diatonic, modes, harmonic/melodic minor, etc.), use 5 CAGED fret windows.
  const cagedOffsets = [0, 2, 4, 7, 9];
  let anchor = (rootOnLow + cagedOffsets[boxIndex]) % 12;
  let boxLow = Math.max(0, anchor - 1);
  if (boxLow + 4 > lastFret) boxLow = Math.max(0, lastFret - 4);
  const boxHigh = Math.min(lastFret, boxLow + 4);

  const seenMidi = new Set<number>();
  const result: Note[] = [];
  for (let s = 0; s < tuningMidi.length; s++) {
    const open = tuningMidi[s];
    for (let fret = boxLow; fret <= boxHigh; fret++) {
      const midi = open + fret;
      if (seenMidi.has(midi)) continue;
      if (isInScale(midi, key, degrees)) {
        seenMidi.add(midi);
        result.push({ string: s, fret, midi });
      }
    }
  }
  return result.sort((a, b) => a.midi - b.midi);
}

function buildSingleString(
  key: number,
  degrees: number[],
  low: number,
  high: number,
  tuningMidi: number[],
): Note[] {
  const open = tuningMidi[0];
  const result: Note[] = [];
  for (let fret = low; fret <= high; fret++) {
    const midi = open + fret;
    if (isInScale(midi, key, degrees)) {
      result.push({ string: 0, fret, midi });
    }
  }
  return result;
}

function buildNeckRoute(
  key: number,
  degrees: number[],
  low: number,
  high: number,
  tuningMidi: number[],
): Note[] {
  const pitches = new Map<number, Note[]>();
  for (const [string, open] of tuningMidi.entries()) {
    for (let fret = low; fret <= high; fret++) {
      const midi = open + fret;
      if (!isInScale(midi, key, degrees)) continue;
      const candidates = pitches.get(midi) ?? [];
      candidates.push({ string, fret, midi });
      pitches.set(midi, candidates);
    }
  }

  const rows = [...pitches.entries()].sort(([a], [b]) => a - b).map(([, notes]) => notes);
  if (!rows.length) return [];

  const previous: number[][] = [];
  let costs: number[] = [];
  rows.forEach((notes, index) => {
    const last = rows[index - 1];
    const parents: number[] = [];
    const targetFret = low + (high - low) * index / Math.max(1, rows.length - 1);
    function nextCost(note: Note) {
      const positionCost = Math.abs(note.fret - targetFret) * 0.45;
      if (!last) return positionCost;
      let best = Infinity;
      let parent = 0;
      last.forEach((from, i) => {
        const strings = note.string - from.string;
        const frets = Math.abs(note.fret - from.fret);
        const cost = costs[i] + positionCost + frets + Math.max(0, frets - 3) * 4
          + Math.abs(strings) * 2 + Math.max(0, Math.abs(strings) - 1) * 45
          + (strings < 0 ? 18 : 0);
        if (cost < best) {
          best = cost;
          parent = i;
        }
      });
      parents.push(parent);
      return best;
    }
    costs = notes.map(nextCost);
    previous.push(parents);
  });

  let finger = costs.indexOf(Math.min(...costs));
  const ascending: Note[] = [];
  for (let i = rows.length - 1; i >= 0; i--) {
    ascending.push(rows[i][finger]);
    finger = previous[i][finger];
  }
  ascending.reverse();
  return ascending;
}

export function makeExercise(
  key: number,
  degrees: number[],
  low: number,
  high: number,
  direction: string,
  pattern: Pattern,
  shape: ShapeId = "auto",
  tuningMidi: number[] = defaultTuning,
  lastFret = 24,
  rootAnchor = false,
): Note[] {
  if (direction === "JunkBlock") {
    const firstFret = Math.max(1, low);
    const lastStart = Math.max(firstFret, high - 4);
    const windows = Array.from({ length: lastStart - firstFret + 1 }, (_, i) => firstFret + i);
    const result: Note[] = [];
    for (const start of [...windows, ...windows.slice(1, -1).reverse()]) {
      const climb: Note[] = [];
      for (const [string, open] of tuningMidi.entries()) {
        for (let fret = start; fret <= Math.min(start + 4, high); fret++) {
          const midi = open + fret;
          if (isInScale(midi, key, degrees)) climb.push({ string, fret, midi });
        }
      }
      result.push(...climb, ...climb.slice(0, -1).reverse());
    }
    return result;
  }

  let ascending: Note[];
  if (shape === "3nps") {
    ascending = build3Nps(key, degrees, low, high, tuningMidi, lastFret);
  } else if (shape.startsWith("box")) {
    const idx = Math.min(4, Math.max(0, Number(shape.slice(3)) - 1));
    ascending = buildBoxPosition(idx, key, degrees, tuningMidi, lastFret);
  } else if (shape === "single") {
    ascending = buildSingleString(key, degrees, low, high, tuningMidi);
  } else {
    ascending = buildNeckRoute(key, degrees, low, high, tuningMidi);
  }

  if (rootAnchor && ascending.length > 2) {
    const firstRoot = ascending.findIndex((n) => isRoot(n.midi, key));
    let lastRoot = -1;
    for (let i = ascending.length - 1; i >= 0; i--) {
      if (isRoot(ascending[i].midi, key)) {
        lastRoot = i;
        break;
      }
    }
    if (firstRoot >= 0 && lastRoot > firstRoot) {
      ascending = ascending.slice(firstRoot, lastRoot + 1);
    }
  }

  if (!ascending.length) return [];

  const offsets = patterns[pattern];
  const phrase = (notes: Note[]) =>
    notes.flatMap((_, i) => offsets.flatMap((n) => notes[i + n] ? [notes[i + n]] : []));
  const descending = [...ascending].reverse();
  if (direction === "Ascending") return phrase(ascending);
  if (direction === "Descending") return phrase(descending);
  return [...phrase(ascending), ...phrase(descending).slice(1, -1)];
}
