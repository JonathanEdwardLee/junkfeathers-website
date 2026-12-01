import type { Pattern, regions } from "./gdc-exercises";

export type Lesson = {
  id: string;
  title: string;
  cue: string;
  transfer: string;
  key: string;
  scale: string;
  bpm: number;
  minutes: number;
  region: typeof regions[number]["id"];
  pattern: Pattern;
  pulses: number;
  backing: [number, number, number, number] | null;
};

export const lessonBooks: { name: string; lessons: Lesson[] }[] = [
  {
    name: "Metal",
    lessons: [
      { id: "metal-pulse", title: "Alternate picking", cue: "Pick down–up at an even volume. Keep the hand loose when you change strings.", transfer: "Mute the guide and repeat the opening phrase from memory.", key: "E", scale: "Natural minor", bpm: 65, minutes: 3, region: "upper", pattern: "Scale steps", pulses: 2, backing: null },
      { id: "metal-flat-two", title: "The low-E pedal", cue: "Listen to F against E. Then use Full Scale and alternate the open low E with F, G, or B.", transfer: "Make a two-bar riff and land on E. Try the same rhythm in Phrygian dominant later to compare G with G♯.", key: "E", scale: "Phrygian", bpm: 70, minutes: 4, region: "upper", pattern: "Scale steps", pulses: 1, backing: [0, 0, 0, 0] },
      { id: "metal-legato", title: "Legato across strings", cue: "Pick the first note on a string, then hammer on to the next higher note on that string. Pick again when you change strings.", transfer: "Practice only the first two strings, then connect them to the next string.", key: "E", scale: "Natural minor", bpm: 60, minutes: 4, region: "upper", pattern: "Groups of three", pulses: 2, backing: null },
    ],
  },
  {
    name: "Country",
    lessons: [
      { id: "country-pentatonic", title: "G-pentatonic melody", cue: "Play one note per click. Give each note a clean attack and a clear end.", transfer: "Use just G, A, and B to make a short phrase and answer it.", key: "G", scale: "Major pentatonic", bpm: 75, minutes: 3, region: "upper", pattern: "Scale steps", pulses: 1, backing: null },
      { id: "country-targets", title: "Land on the chord", cue: "Hear G–C–D–G. Aim for B over G, E over C, and D over D.", transfer: "Use Full Scale and leave space between each chord target.", key: "G", scale: "Major pentatonic", bpm: 75, minutes: 4, region: "upper", pattern: "Scale steps", pulses: 1, backing: [0, 3, 4, 0] },
      { id: "country-answers", title: "Call and response", cue: "Answer a short G-pentatonic phrase with one that ends on G. Leave a beat of space between them.", transfer: "Play the same phrases over G and C and listen for which notes feel settled.", key: "G", scale: "Major pentatonic", bpm: 70, minutes: 4, region: "middle", pattern: "Return to the first note", pulses: 1, backing: [0, 3, 0, 3] },
    ],
  },
  {
    name: "Jazz",
    lessons: [
      { id: "jazz-dorian", title: "Hear the Dorian sixth", cue: "Play D Dorian over Dm and listen for B natural. Return to D to hear it as home.", transfer: "In Full Scale, make a phrase with F, A, B, and D.", key: "D", scale: "Dorian", bpm: 65, minutes: 3, region: "middle", pattern: "Scale steps", pulses: 1, backing: [0, 0, 0, 0] },
      { id: "jazz-resolution", title: "Follow ii–V–I", cue: "Over Dm–G–C, aim for F, then B, then C. Listen to B resolve up a half step.", transfer: "Play that line from memory, then try a different starting note.", key: "C", scale: "Major", bpm: 70, minutes: 4, region: "middle", pattern: "Scale steps", pulses: 1, backing: [1, 4, 0, -1] },
      { id: "jazz-mixolydian", title: "The dominant sound", cue: "Play G Mixolydian over a G chord. Listen to F natural, then land on B.", transfer: "Build two short phrases from G, B, D and F and give each a different ending.", key: "G", scale: "Mixolydian", bpm: 70, minutes: 4, region: "middle", pattern: "Scale steps", pulses: 1, backing: [0, 0, 0, 0] },
    ],
  },
  {
    name: "Rock",
    lessons: [
      { id: "rock-pentatonic", title: "A-minor pocket", cue: "Stay with the click through three-note groups. Listen for the groups crossing the beat.", transfer: "Take three notes from the pattern and play them as a short repeating riff.", key: "A", scale: "Minor pentatonic", bpm: 75, minutes: 3, region: "upper", pattern: "Groups of three", pulses: 2, backing: null },
      { id: "rock-blue-note", title: "Make the blue note move", cue: "Hear E♭ between D and E. Use it briefly, then settle on E or A.", transfer: "In Full Scale, play one bar of a phrase and leave the next bar empty.", key: "A", scale: "Minor blues", bpm: 70, minutes: 4, region: "upper", pattern: "Scale steps", pulses: 1, backing: [0, 3, 4, 0] },
      { id: "rock-accent", title: "Move the accent", cue: "Play two even notes per click. Accent the second note, then move the accent back to the first.", transfer: "Use the accent you prefer on a short riff of your own.", key: "E", scale: "Minor pentatonic", bpm: 80, minutes: 4, region: "upper", pattern: "Groups of four", pulses: 2, backing: null },
    ],
  },
];
