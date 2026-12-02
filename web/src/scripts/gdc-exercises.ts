import { tuning } from "./gdc-scales";

export const regions = [
  { id: "upper", label: "Upper", low: 0, high: 8 },
  { id: "middle", label: "Middle", low: 6, high: 16 },
  { id: "lower", label: "Lower", low: 14, high: 24 },
  { id: "upper-middle", label: "Upper + middle", low: 0, high: 16 },
  { id: "middle-lower", label: "Middle + lower", low: 6, high: 24 },
  { id: "full", label: "Full neck", low: 0, high: 24 },
] as const;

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
type Note = { midi: number; string: number; fret: number };
export function makeExercise(
  key: number,
  degrees: number[],
  low: number,
  high: number,
  direction: string,
  pattern: Pattern,
): Note[] {
  if (direction === "JunkBlock") {
    const firstFret = Math.max(1, low);
    const lastStart = Math.max(firstFret, high - 4);
    const windows = Array.from({ length: lastStart - firstFret + 1 }, (_, i) => firstFret + i);
    const result: Note[] = [];
    for (const start of [...windows, ...windows.slice(1, -1).reverse()]) {
      const climb: Note[] = [];
      for (const [string, open] of tuning.entries()) {
        for (let fret = start; fret <= Math.min(start + 4, high); fret++) {
          const midi = open + fret;
          if (degrees.includes((midi - key + 12) % 12)) climb.push({ string, fret, midi });
        }
      }
      result.push(...climb, ...climb.slice(0, -1).reverse());
    }
    return result;
  }

  const pitches = new Map<number, Note[]>();
  for (const [string, open] of tuning.entries()) {
    for (let fret = low; fret <= high; fret++) {
      const midi = open + fret;
      if (!degrees.includes((midi - key + 12) % 12)) continue;
      const candidates = pitches.get(midi) ?? [];
      candidates.push({ string, fret, midi });
      pitches.set(midi, candidates);
    }
  }

  // Follow the pitches in order and choose a linked fingering across the strings.
  const rows = [...pitches.entries()].sort(([a], [b]) => a - b).map(([, notes]) => notes);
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

  const offsets = patterns[pattern];
  const phrase = (notes: Note[]) =>
    notes.flatMap((_, i) => offsets.flatMap((n) => notes[i + n] ? [notes[i + n]] : []));
  const descending = [...ascending].reverse();
  if (direction === "Ascending") return phrase(ascending);
  if (direction === "Descending") return phrase(descending);
  return [...phrase(ascending), ...phrase(descending).slice(1, -1)];
}
