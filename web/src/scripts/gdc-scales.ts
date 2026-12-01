export const keys = [
  "C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B",
  "C♯", "D♯", "G♭", "G♯", "A♯", "C♭", "B♯", "E♯", "F♭",
];
export const tuning = [40, 45, 50, 55, 59, 64];
export const numerals = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
const letters = "CDEFGAB";
const natural = [0, 2, 4, 5, 7, 9, 11];
export function pitchClass(name: string) {
  return (natural[letters.indexOf(name[0])] + (name.includes("♯") ? 1 : name.includes("♭") ? -1 : 0) + 12) % 12;
}
type Scale = {
  steps: number[];
  letters?: number[];
  backing?: string;
  hint?: string;
};
export const scales: Record<string, Scale> = {
  Major: { steps: [0, 2, 4, 5, 7, 9, 11], hint: "Also called Ionian" },
  "Natural minor": { steps: [0, 2, 3, 5, 7, 8, 10], hint: "Also called Aeolian" },
  "Harmonic minor": { steps: [0, 2, 3, 5, 7, 8, 11] },
  "Phrygian dominant": { steps: [0, 1, 4, 5, 7, 8, 10] },
  "Major pentatonic": { steps: [0, 2, 4, 7, 9], letters: [0, 1, 2, 4, 5], backing: "Major" },
  "Minor pentatonic": { steps: [0, 3, 5, 7, 10], letters: [0, 2, 3, 4, 6], backing: "Natural minor" },
  "Minor blues": { steps: [0, 3, 5, 6, 7, 10], letters: [0, 2, 3, 4, 4, 6], backing: "Natural minor", hint: "♭5 is a passing tone" },
  Dorian: { steps: [0, 2, 3, 5, 7, 9, 10], hint: "Major scale mode 2" },
  Phrygian: { steps: [0, 1, 3, 5, 7, 8, 10], hint: "Major scale mode 3" },
  Lydian: { steps: [0, 2, 4, 6, 7, 9, 11], hint: "Major scale mode 4" },
  Mixolydian: { steps: [0, 2, 4, 5, 7, 9, 10], hint: "Major scale mode 5" },
  Locrian: { steps: [0, 1, 3, 5, 6, 8, 10], hint: "Major scale mode 7" },
  "Jazz melodic minor": { steps: [0, 2, 3, 5, 7, 9, 11], hint: "Same pitches in both directions" },
  "Dorian ♭2": { steps: [0, 1, 3, 5, 7, 9, 10], hint: "Melodic minor mode 2" },
  "Lydian augmented": { steps: [0, 2, 4, 6, 8, 9, 11], hint: "Melodic minor mode 3" },
  "Lydian dominant": { steps: [0, 2, 4, 6, 7, 9, 10], hint: "Melodic minor mode 4" },
  "Mixolydian ♭6": { steps: [0, 2, 4, 5, 7, 8, 10], hint: "Melodic minor mode 5" },
  "Locrian ♮2": { steps: [0, 2, 3, 5, 6, 8, 10], hint: "Melodic minor mode 6" },
  Altered: { steps: [0, 1, 3, 4, 6, 8, 10], letters: [0, 1, 1, 2, 4, 5, 6], hint: "Melodic minor mode 7" },
  "Locrian ♮6": { steps: [0, 1, 3, 5, 6, 9, 10], hint: "Harmonic minor mode 2" },
  "Ionian augmented": { steps: [0, 2, 4, 5, 8, 9, 11], hint: "Harmonic minor mode 3" },
  "Dorian ♯4": { steps: [0, 2, 3, 6, 7, 9, 10], hint: "Harmonic minor mode 4" },
  "Lydian ♯2": { steps: [0, 3, 4, 6, 7, 9, 11], hint: "Harmonic minor mode 6" },
  Ultralocrian: { steps: [0, 1, 3, 4, 6, 8, 9], hint: "Harmonic minor mode 7" },
  "Whole tone": { steps: [0, 2, 4, 6, 8, 10], letters: [0, 1, 2, 3, 4, 6], hint: "All whole steps" },
  "Diminished (whole–half)": { steps: [0, 2, 3, 5, 6, 8, 9, 11], letters: [0, 1, 2, 3, 4, 5, 5, 6], hint: "Alternating whole and half steps" },
  "Diminished (half–whole)": { steps: [0, 1, 3, 4, 6, 7, 9, 10], letters: [0, 1, 2, 2, 4, 4, 5, 6], hint: "Alternating half and whole steps" },
  "Hungarian minor": { steps: [0, 2, 3, 6, 7, 8, 11], hint: "Harmonic minor with a raised 4th" },
  "Double harmonic major": { steps: [0, 1, 4, 5, 7, 8, 11], hint: "Two augmented seconds" },
  "Hirajōshi (guitar)": { steps: [0, 2, 3, 7, 8], letters: [0, 1, 2, 4, 5], hint: "Equal-tempered guitar adaptation" },
  "In Sen (guitar)": { steps: [0, 1, 5, 7, 10], letters: [0, 1, 3, 4, 6], hint: "Equal-tempered guitar adaptation" },
};
export function spellNotes(name: string, scale: Scale) {
  const key = pitchClass(name);
  return scale.steps.map((interval, index) => {
    const letter = (letters.indexOf(name[0]) + (scale.letters?.[index] ?? index)) % 7;
    const offset = ((key + interval - natural[letter] + 18) % 12) - 6;
    return letters[letter] + (offset >= 0 ? "♯" : "♭").repeat(Math.abs(offset));
  });
}

export function scaleChords(name: string, mode: string) {
  const scale = scales[scales[mode].backing ?? mode];
  const notes = spellNotes(name, scale);
  const key = pitchClass(name);
  const voicings: [number[], string, string][] = [
    [[4, 7], "", ""], [[3, 7], "m", ""], [[3, 6], "dim", "°"],
    [[4, 8], "aug", "+"], [[2, 7], "sus2", "sus2"], [[5, 7], "sus4", "sus4"],
    [[7], "5", "5"], [[12], " oct.", " oct."],
  ];
  return scale.steps.map((root, index) => {
    const has = (interval: number) => scale.steps.includes((root + interval) % 12);
    const third = (scale.steps[(index + 2) % scale.steps.length] - root + 12) % 12;
    const fifth = (scale.steps[(index + 4) % scale.steps.length] - root + 12) % 12;
    const stacked = scale.steps.length === 7
      ? voicings.find(([pitches]) => pitches.length === 2 && pitches[0] === third && pitches[1] === fifth)
      : undefined;
    const dominant: [number[], string, string] | undefined =
      index === 0 && mode === "Altered" ? [[4, 6, 10], "7♭5", "7♭5"] :
      index === 0 && mode === "Lydian dominant" ? [[4, 7, 10], "7", "7"] : undefined;
    const [intervals, quality, suffix] = dominant ?? stacked ?? voicings.find(([pitches]) => pitches.every(has))!;
    const symbol = (intervals[0] === 3 ? numerals[index].toLowerCase() : numerals[index]) + suffix;
    return { symbol, name: notes[index] + quality, midi: [0, ...intervals].map((pitch) => 48 + key + root + pitch) };
  });
}
