/** What a score needs: the key signature of a key and where each note sits on the staff. */
import { spellChord, type Chord } from './chord';
import { noteNameInKey, scaleOf, type Key } from './key';
import { LETTERS, mod12 } from './pitch';

export interface KeySignature {
  accidental: '#' | 'b' | null;
  /** Altered letters in the order they are written: F C G D A E B for sharps, B E A D G C F for flats. */
  letters: string[];
}

const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const FLAT_ORDER = [...SHARP_ORDER].reverse();

/** Modes share the signature of their parent major scale: D dorian has none, like C major. */
export function keySignature(key?: Key | null): KeySignature {
  if (!key) return { accidental: null, letters: [] };
  const names = scaleOf(key).names;
  const sharps = names.filter((name) => name.includes('#')).map((name) => name[0]);
  const flats = names.filter((name) => name.slice(1).includes('b')).map((name) => name[0]);
  if (sharps.length) return { accidental: '#', letters: SHARP_ORDER.filter((letter) => sharps.includes(letter)) };
  if (flats.length) return { accidental: 'b', letters: FLAT_ORDER.filter((letter) => flats.includes(letter)) };
  return { accidental: null, letters: [] };
}

export type StaffAccidental = '#' | 'b' | 'n' | '##' | 'bb';

export interface StaffNote {
  midi: number;
  name: string;
  /** Diatonic position: letters above C0, so C4 = 28 and every line or space is one step. */
  step: number;
  /** Sign to write beside the note, or null when the key signature already says it. */
  accidental: StaffAccidental | null;
}

const NATURAL_PC = [0, 2, 4, 5, 7, 9, 11];
const SIGNS: Record<string, StaffAccidental> = { '0': 'n', '1': '#', '-1': 'b', '2': '##', '-2': 'bb' };

/** Notes ready to be drawn. With a chord, they are spelled the way the chord spells them. */
export function staffNotes(midis: number[], key?: Key | null, chord?: Chord | null): StaffNote[] {
  const signature = keySignature(key);
  const spelled = chord ? spellChord(chord, key ?? undefined) : null;
  return [...midis]
    .sort((a, b) => a - b)
    .map((midi) => {
      const pc = mod12(midi);
      const name = spelled ? spelled.nameOf(pc) : noteNameInKey(pc, key ?? undefined);
      const letter = LETTERS.indexOf(name[0]);
      const alter = mod12(pc - NATURAL_PC[letter] + 6) - 6;
      const octave = Math.floor((midi - alter) / 12) - 1;
      const inSignature = signature.letters.includes(name[0]) ? (signature.accidental === '#' ? 1 : -1) : 0;
      return { midi, name, step: octave * 7 + letter, accidental: alter === inSignature ? null : SIGNS[String(alter)] };
    });
}
