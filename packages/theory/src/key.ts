import {
  DEFAULT_NAMES,
  letterIndex,
  mod12,
  normalizeName,
  pcOf,
  simplifyDoubles,
  spellWithLetter,
  transposeName,
  type PitchClass,
} from './pitch';

/** Spec §4.1. The order matters: mode n starts on degree n of its parent major scale. */
export const MODES = ['ionian', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'aeolian', 'locrian'] as const;
export type Mode = (typeof MODES)[number];

export interface Key {
  tonic: PitchClass;
  mode: Mode;
  /** Use the other spelling of an enharmonically tied key (§1.3): G♭ major, A♭ minor, D♯ minor. */
  alt?: boolean;
}

export const MODE_INTERVALS: Record<Mode, number[]> = {
  ionian: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
};
const IONIAN = MODE_INTERVALS.ionian;

/** Semitones above the tonic of the note that defines each mode (§4.1). */
const CHARACTERISTIC: Record<Mode, number> = {
  ionian: 11, dorian: 9, phrygian: 1, lydian: 6, mixolydian: 10, aeolian: 8, locrian: 6,
};

const MAJOR_SCALE = ['1P', '2M', '3M', '4P', '5P', '6M', '7M'];
const PARENT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Chromatic degrees relative to the major scale: [numeral index, accidental]. */
const CHROMATIC: [number, string][] = [
  [0, ''], [1, '♭'], [1, ''], [2, '♭'], [2, ''], [3, ''],
  [3, '♯'], [4, ''], [5, '♭'], [5, ''], [6, '♭'], [6, ''],
];

const MODE_ALIASES: Record<string, Mode> = { major: 'ionian', minor: 'aeolian' };

/** Tonic of the parent major scale (§5.2): D dorian -> C. */
export function parentTonic(key: Key): PitchClass {
  return mod12(key.tonic - IONIAN[MODES.indexOf(key.mode)]);
}

/** True for the keys that have two equally valid spellings (§1.3). */
export function hasAlternateSpelling(key: Key): boolean {
  const parent = parentTonic(key);
  return parent === 6 || (parent === 11 && key.mode === 'aeolian');
}

function parentName(key: Key): string {
  const parent = parentTonic(key);
  // Defaults of §1.3: F♯ major, G♯ minor (parent B) and E♭ minor (parent G♭).
  if (parent === 6) return (key.mode === 'aeolian') !== !!key.alt ? 'Gb' : 'F#';
  if (parent === 11 && key.mode === 'aeolian' && key.alt) return 'Cb';
  return PARENT_NAMES[parent];
}

export interface Scale {
  pcs: PitchClass[];
  /** One letter per degree (§1.2 rule 1). */
  names: string[];
}

const scaleCache = new Map<string, Scale>();

export function scaleOf(key: Key): Scale {
  const id = `${key.tonic}|${key.mode}|${key.alt ? 1 : 0}`;
  let scale = scaleCache.get(id);
  if (!scale) {
    const parent = parentName(key);
    const major = MAJOR_SCALE.map((interval) => transposeName(parent, interval));
    const start = MODES.indexOf(key.mode);
    const names = major.map((_, i) => major[(i + start) % 7]);
    scale = { names, pcs: names.map(pcOf) };
    scaleCache.set(id, scale);
  }
  return scale;
}

export function createKey(tonic: string | PitchClass, mode: Mode, alt?: boolean): Key {
  if (typeof tonic === 'number') return alt ? { tonic: mod12(tonic), mode, alt } : { tonic: mod12(tonic), mode };
  const name = normalizeName(tonic);
  const key: Key = { tonic: pcOf(name), mode };
  if (alt === undefined && hasAlternateSpelling(key) && scaleOf(key).names[0] !== name) {
    const other: Key = { ...key, alt: true };
    if (scaleOf(other).names[0] === name) return other;
  }
  return alt ? { ...key, alt } : key;
}

/** "C major", "A minor", "D dorian", "F# lydian". */
export function parseKey(text: string): Key {
  const [tonic, modeText = 'major'] = text.trim().split(/\s+/);
  const lower = modeText.toLowerCase();
  const mode = MODE_ALIASES[lower] ?? (lower as Mode);
  if (!MODES.includes(mode)) throw new Error(`Unknown mode: "${modeText}"`);
  return createKey(tonic, mode);
}

export const tonicName = (key: Key): string => scaleOf(key).names[0];

/** Index (0–6) of a pitch class in the scale, or -1. */
export const degreeOf = (pc: PitchClass, key: Key): number => scaleOf(key).pcs.indexOf(mod12(pc));

export const characteristicPc = (key: Key): PitchClass => mod12(key.tonic + CHARACTERISTIC[key.mode]);

/** Numeral index (0 = I … 6 = VII) and accidental of any pitch class, relative to the major scale (§1.5). */
export function romanBase(pc: PitchClass, key: Key): { index: number; accidental: string } {
  const offset = mod12(pc - key.tonic);
  const degree = degreeOf(pc, key);
  if (degree >= 0) {
    const diff = offset - IONIAN[degree];
    return { index: degree, accidental: diff === 0 ? '' : diff < 0 ? '♭' : '♯' };
  }
  const [index, accidental] = CHROMATIC[offset];
  return { index, accidental };
}

/**
 * Spelling of a single pitch class (§1.2): by the scale when it belongs to it, by its chromatic
 * degree otherwise (♭VI of C is A♭, the raised 7th of A minor is G♯), and the default names without a key.
 */
export function noteNameInKey(pc: PitchClass, key?: Key): string {
  pc = mod12(pc);
  if (!key) return DEFAULT_NAMES[pc];
  const scale = scaleOf(key);
  const degree = scale.pcs.indexOf(pc);
  if (degree >= 0) return scale.names[degree];
  const letter = (letterIndex(scale.names[0]) + romanBase(pc, key).index) % 7;
  return simplifyDoubles(spellWithLetter(letter, pc));
}
