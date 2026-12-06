import { Note } from 'tonal';

/** 0–11, C = 0. */
export type PitchClass = number;

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];

/** Spec §1.2 rule 4: the most common spelling when there is no key. */
export const DEFAULT_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

export const mod12 = (n: number): number => ((n % 12) + 12) % 12;

/** Accepts ♯ ♭ 𝄫 𝄪 and returns the ASCII form used in code and files. */
export function normalizeName(text: string): string {
  return text.replace(/𝄫/g, 'bb').replace(/𝄪/g, '##').replace(/♯/g, '#').replace(/♭/g, 'b');
}

/** ASCII accidentals -> on-screen symbols. Safe on chord symbols: no suffix contains "b" or "#". */
export function toDisplay(text: string): string {
  return text.replace(/#/g, '♯').replace(/b/g, '♭').replace(/♭♭/g, '𝄫').replace(/♯♯/g, '𝄪');
}

export function letterIndex(name: string): number {
  const index = LETTERS.indexOf(name[0]);
  if (index < 0) throw new Error(`Not a note name: "${name}"`);
  return index;
}

export function pcOf(name: string): PitchClass {
  const match = /^([A-G])([#b]*)/.exec(normalizeName(name));
  if (!match) throw new Error(`Not a note name: "${name}"`);
  let pc = NATURAL_PC[LETTERS.indexOf(match[1])];
  for (const accidental of match[2]) pc += accidental === '#' ? 1 : -1;
  return mod12(pc);
}

/** Scientific pitch: C4 = 60. */
export function midiOf(name: string): number {
  const midi = Note.midi(normalizeName(name));
  if (midi == null) throw new Error(`Not a note with octave: "${name}"`);
  return midi;
}

/** Spells a pitch class with a given letter (0 = C … 6 = B), adding whatever accidentals it needs. */
export function spellWithLetter(letter: number, pc: PitchClass): string {
  const diff = mod12(pc - NATURAL_PC[letter]);
  return LETTERS[letter] + (diff <= 6 ? '#'.repeat(diff) : 'b'.repeat(12 - diff));
}

/** Spec §1.2 rule 3: double accidentals become their simple enharmonic. */
export function simplifyDoubles(name: string): string {
  const accidentals = name.slice(1);
  if (accidentals.length < 2) return name;
  return (accidentals[0] === '#' ? SHARP_NAMES : FLAT_NAMES)[pcOf(name)];
}

/** Transposes a pitch-class name by a Tonal interval ("3M", "7d"…), keeping the correct letter. */
export function transposeName(name: string, interval: string): string {
  return Note.transpose(name, interval);
}
