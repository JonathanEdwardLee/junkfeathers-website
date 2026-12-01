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
  const ascending: Note[] = [];
  // Finish each four-fret position before shifting along the neck.
  for (let position = low; position <= high; position += 4) {
    const end = Math.min(position + 3, high);
    const notes: Note[] = [];
    for (const [string, open] of tuning.entries()) {
      for (let fret = position; fret <= end; fret++) {
        const midi = open + fret;
        if (degrees.includes((midi - key + 12) % 12)) notes.push({ string, fret, midi });
      }
    }
    ascending.push(...notes.sort((a, b) => a.midi - b.midi || a.string - b.string));
  }
  const offsets = patterns[pattern];
  function phrase(notes: Note[]) {
    return notes.flatMap((_, i) => offsets.flatMap((n) => notes[i + n] ? [notes[i + n]] : []));
  }
  const descending = [...ascending].reverse();
  if (direction === "Ascending") return phrase(ascending);
  if (direction === "Descending") return phrase(descending);
  const climb = phrase(ascending);
  const descent = phrase(descending);
  return [...climb, ...descent.slice(1, -1)];
}
