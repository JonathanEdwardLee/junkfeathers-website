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
  const ascending: Note[] = [];
  // Spread the leftover frets across positions so the last position isn't a single fret.
  const width = high - low + 1;
  const positions = Math.ceil(width / 4);
  for (let position = 0; position < positions; position++) {
    const start = low + Math.floor(position * width / positions);
    const end = low + Math.floor((position + 1) * width / positions);
    for (let lane = 0; lane < tuning.length; lane++) {
      const string = position % 2 ? tuning.length - 1 - lane : lane;
      const notes: Note[] = [];
      for (let fret = start; fret < end; fret++) {
        const midi = tuning[string] + fret;
        if (degrees.includes((midi - key + 12) % 12)) notes.push({ string, fret, midi });
      }
      ascending.push(...(lane % 2 ? notes.reverse() : notes));
    }
  }

  const offsets = patterns[pattern];
  const phrase = (notes: Note[]) =>
    notes.flatMap((_, i) => offsets.flatMap((n) => notes[i + n] ? [notes[i + n]] : []));
  const descending = [...ascending].reverse();
  const ordered = direction === "Ascending" ? phrase(ascending) :
    direction === "Descending" ? phrase(descending) :
    [...phrase(ascending), ...phrase(descending).slice(1, -1)];

  const local = (from: Note, to: Note) =>
    Math.abs(from.string - to.string) <= 1 && Math.abs(from.fret - to.fret) <= 4;
  const neighbors = new Map<Note, Note[]>();
  const addBridge = (from: Note, to: Note, output: Note[]) => {
    if (local(from, to)) return;
    const previous = new Map<Note, Note>([[from, from]]);
    const queue = [from];
    for (let i = 0; i < queue.length && !previous.has(to); i++) {
      const note = queue[i];
      if (!neighbors.has(note)) neighbors.set(note, ascending.filter((next) => local(note, next)));
      for (const next of neighbors.get(note)!) {
        if (previous.has(next)) continue;
        previous.set(next, note);
        queue.push(next);
      }
    }
    const bridge: Note[] = [];
    if (previous.has(to))
      for (let note = previous.get(to)!; note !== from; note = previous.get(note)!) bridge.push(note);
    output.push(...bridge.reverse());
  };
  const route: Note[] = [];
  ordered.forEach((note, i) => {
    route.push(note);
    addBridge(note, ordered[(i + 1) % ordered.length], route);
  });
  // Break repeated-fret runs with a nearby in-scale note on the same string.
  // Seed from the end so the same check applies across the loop boundary.
  const varied: Note[] = [];
  for (const note of route) {
    const previous = varied.at(-1) ?? route.at(-1);
    const earlier = varied.at(-2) ?? route.at(varied.length - 2);
    if (previous?.fret === note.fret && earlier?.fret === note.fret) {
      const alternate = ascending.find((candidate) =>
        candidate.string === previous.string && candidate.fret !== note.fret &&
        local(previous, candidate) && local(candidate, note));
      if (alternate) varied.push(alternate);
    }
    varied.push(note);
  }
  return varied;
}
