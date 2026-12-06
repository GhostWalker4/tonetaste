import {
  hasMajorThird,
  isDiatonic,
  isHarmonicMinorChord,
  qualityOf,
  rootDegree,
  triadOnDegree,
  type Chord,
} from './chord';
import { degreeOf, romanBase, type Key } from './key';
import { mod12 } from './pitch';
import { chordType } from './vocabulary';

export type Technique = 'diatonic' | 'harmonicMinor' | 'modalInterchange' | 'secondaryDominant' | 'chromatic';
export type HarmonicFunction = 'tonic' | 'predominant' | 'dominant';

export interface Analysis {
  /** Roman numeral with display symbols: "V7", "♭VII", "viiø7", "V7/vi" (§1.5). */
  roman: string;
  technique: Technique;
  /** §6.1. Only defined for major and minor keys. */
  function: HarmonicFunction | null;
  /** For a secondary dominant: the chord it points to, and its numeral. */
  target?: Chord;
  targetRoman?: string;
  /** Where the tension wants to go: the tonic for V and vii°, the target for a secondary dominant. */
  resolvesTo?: Chord;
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const DOMINANT_TYPES = ['maj', '7', '9', '13'];

const FUNCTIONS: Partial<Record<Key['mode'], HarmonicFunction[]>> = {
  ionian: ['tonic', 'predominant', 'tonic', 'predominant', 'dominant', 'tonic', 'dominant'],
  aeolian: ['tonic', 'predominant', 'tonic', 'predominant', 'dominant', 'predominant', 'dominant'],
};

/** Roman numeral of a chord by its root and type alone, ignoring where it comes from. */
export function romanNumeral(chord: Chord, key: Key): string {
  const { index, accidental } = romanBase(chord.root, key);
  const quality = qualityOf(chord);
  const lower = quality === 'minor' || quality === 'diminished';
  return accidental + (lower ? NUMERALS[index].toLowerCase() : NUMERALS[index]) + chordType(chord.type).romanSuffix;
}

/** The parallel key a chord can be borrowed from (§7.5 b). Only major and minor borrow in v0.1. */
export function parallelKey(key: Key): Key | null {
  if (key.mode === 'ionian') return { tonic: key.tonic, mode: 'aeolian' };
  if (key.mode === 'aeolian') return { tonic: key.tonic, mode: 'ionian' };
  return null;
}

/** The diatonic triad a dominant-type chord points to, a fifth below its root (§7.5 a). */
export function secondaryTarget(chord: Chord, key: Key): Chord | null {
  if (!DOMINANT_TYPES.includes(chord.type)) return null;
  const degree = degreeOf(mod12(chord.root + 5), key);
  if (degree <= 0) return null; // not in the scale, or the tonic (that is simply V)
  let target = triadOnDegree(key, degree);
  if (key.mode === 'aeolian' && degree === 4) target = { root: target.root, type: 'maj' }; // V7/V
  return target.type === 'maj' || target.type === 'min' ? target : null;
}

/** Degree, technique and function of a chord in a key (§1.5, §6.1, §7.5). */
export function analyze(chord: Chord, key: Key): Analysis {
  const roman = romanNumeral(chord, key);
  const tonicChord = triadOnDegree(key, 0);

  if (isDiatonic(chord, key) || isHarmonicMinorChord(chord, key)) {
    const technique: Technique = isDiatonic(chord, key) ? 'diatonic' : 'harmonicMinor';
    const degree = rootDegree(chord, key);
    const fn = technique === 'harmonicMinor' ? 'dominant' : (FUNCTIONS[key.mode]?.[degree] ?? null);
    // Only the major V and the leading-tone chord really pull home.
    const offset = mod12(chord.root - key.tonic);
    const pulls = fn === 'dominant' && ((offset === 7 && hasMajorThird(chord)) || offset === 11);
    return { roman, technique, function: fn, resolvesTo: pulls ? tonicChord : undefined };
  }

  const parallel = parallelKey(key);
  if (parallel && isDiatonic(chord, parallel)) return { roman, technique: 'modalInterchange', function: null };

  const target = secondaryTarget(chord, key);
  if (target) {
    const targetRoman = romanNumeral(target, key);
    const suffix = chordType(chord.type).romanSuffix;
    return {
      roman: `V${suffix}/${targetRoman}`,
      technique: 'secondaryDominant',
      function: null,
      target,
      targetRoman,
      resolvesTo: target,
    };
  }
  return { roman, technique: 'chromatic', function: null };
}

export type CadenceId = 'authentic' | 'plagal' | 'half' | 'deceptive' | 'mixolydian' | 'andalusian';

export interface Cadence {
  id: CadenceId;
  /** Index of the first and last chord of the cadence in the progression. */
  from: number;
  to: number;
}

/** A major-quality chord on the fifth degree: V, V7, V9, V13. */
export function isDominantOfKey(chord: Chord, key: Key): boolean {
  return mod12(chord.root - key.tonic) === 7 && DOMINANT_TYPES.includes(chord.type);
}

const offsetOf = (chord: Chord, key: Key) => mod12(chord.root - key.tonic);
const isTriadQuality = (chord: Chord) => qualityOf(chord) === 'major' || qualityOf(chord) === 'minor';

/** Roman numerals of a whole progression plus its named cadences (§6.2). */
export function analyzeProgression(chords: Chord[], key: Key): { chords: Analysis[]; cadences: Cadence[] } {
  const tonicQuality = qualityOf(triadOnDegree(key, 0));
  const isTonic = (chord: Chord) => chord.root === key.tonic && isTriadQuality(chord);
  const cadences: Cadence[] = [];

  for (let i = 1; i < chords.length; i++) {
    const a = chords[i - 1];
    const b = chords[i];
    const pair = (id: CadenceId) => cadences.push({ id, from: i - 1, to: i });
    const dominant = isDominantOfKey(a, key);
    if (dominant && isTonic(b)) pair('authentic');
    if (
      dominant &&
      ((tonicQuality === 'major' && offsetOf(b, key) === 9 && qualityOf(b) === 'minor') ||
        (tonicQuality === 'minor' && offsetOf(b, key) === 8 && qualityOf(b) === 'major'))
    ) {
      pair('deceptive');
    }
    if (offsetOf(a, key) === 5 && isTriadQuality(a) && isTonic(b)) pair('plagal');
    if (offsetOf(a, key) === 10 && qualityOf(a) === 'major' && isTonic(b) && qualityOf(b) === 'major') {
      pair('mixolydian');
    }
  }

  // Andalusian cadence: i – ♭VII – ♭VI – V.
  const andalusian: [number, string][] = [[0, 'minor'], [10, 'major'], [8, 'major'], [7, 'major']];
  for (let i = 0; i + 3 < chords.length; i++) {
    const matches = andalusian.every(
      ([offset, quality], j) => offsetOf(chords[i + j], key) === offset && qualityOf(chords[i + j]) === quality,
    );
    if (matches) cadences.push({ id: 'andalusian', from: i, to: i + 3 });
  }

  // Half cadence: the phrase stops on V.
  const last = chords.length - 1;
  if (last >= 1 && isDominantOfKey(chords[last], key)) cadences.push({ id: 'half', from: last - 1, to: last });

  return { chords: chords.map((chord) => analyze(chord, key)), cadences };
}
