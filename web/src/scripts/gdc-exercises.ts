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

  if (direction === "Junk 02") {
    const allNotes = [...pitches.values()].flat();
    const strings = tuning.map((_, string) =>
      allNotes.filter((note) => note.string === string).sort((a, b) => a.fret - b.fret));
    const windows = Math.max(1, ...strings.map((notes) => notes.length - 4));
    const result: Note[] = [];
    const appendTurn = (index: number, descending: boolean) => {
      const climb = strings.flatMap((notes) => {
        const start = Math.min(index, Math.max(0, notes.length - 5));
        return notes.slice(start, start + 5);
      });
      if (descending) climb.reverse();
      result.push(...climb, ...climb.slice(0, -1).reverse());
    };
    for (let i = 0; i < windows; i++) appendTurn(i, false);
    for (let i = windows - 1; i >= 0; i--) appendTurn(i, true);
    return result;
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

  if (direction === "Junk 01") {
    const width = Math.min(5, ascending.length);
    const windows = ascending.slice(0, ascending.length - width + 1)
      .map((_, index) => ascending.slice(index, index + width));
    const turn = (notes: Note[]) => [...notes, ...notes.slice(0, -1).reverse()];
    return [
      ...windows.flatMap(turn),
      ...windows.reverse().flatMap((notes) => turn([...notes].reverse())),
    ];
  }
  const offsets = patterns[pattern];
  const phrase = (notes: Note[]) =>
    notes.flatMap((_, i) => offsets.flatMap((n) => notes[i + n] ? [notes[i + n]] : []));
  const descending = [...ascending].reverse();
  if (direction === "Ascending") return phrase(ascending);
  if (direction === "Descending") return phrase(descending);
  return [...phrase(ascending), ...phrase(descending).slice(1, -1)];
}
