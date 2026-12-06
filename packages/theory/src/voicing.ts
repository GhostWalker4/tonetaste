import { chordPcs, type Chord } from './chord';
import { mod12 } from './pitch';
import { chordType } from './vocabulary';

export interface Voicing {
  bass: number;
  /** Upper voices, low to high, in close position inside E3–E5. */
  upper: number[];
  /** Bass plus upper voices, low to high. */
  notes: number[];
}

const UPPER_LOW = 52; // E3
const UPPER_HIGH = 76; // E5
const BASS_LOW = 48; // C3
const MIDDLE_C = 60;

/** Every close-position stacking of the chord that fits the upper range. */
function closePositions(pcs: number[]): number[][] {
  const positions: number[][] = [];
  for (let lowest = UPPER_LOW; lowest <= UPPER_HIGH; lowest++) {
    if (!pcs.includes(mod12(lowest))) continue;
    const voices = pcs.map((pc) => lowest + mod12(pc - lowest)).sort((a, b) => a - b);
    if (voices[voices.length - 1] <= UPPER_HIGH) positions.push(voices);
  }
  return positions;
}

/**
 * Notes for the upper voices in close position. Four-note chords leave the root to the bass (§11.1c),
 * like the right hand of the textbook; a slash chord leaves out its bass note instead.
 */
function upperPcs(chord: Chord): number[] {
  const pcs = chordPcs(chord);
  if (pcs.length < 4) return pcs;
  const drop = chord.bass !== undefined && chord.bass !== chord.root ? mod12(chord.bass) : chord.root;
  return pcs.includes(drop) ? pcs.filter((pc) => pc !== drop) : pcs;
}

/** §11.1d: two upper voices a semitone apart rub; avoided whenever another placement exists. */
const hasSemitone = (voices: number[]) => voices.some((note, i) => i > 0 && note - voices[i - 1] === 1);

const nearest = (note: number, others: number[]) => Math.min(...others.map((other) => Math.abs(other - note)));

/** Total semitones moved, each voice going to the nearest note. */
function movement(from: number[], to: number[]): number {
  if (from.length === to.length) return to.reduce((sum, note, i) => sum + Math.abs(note - from[i]), 0);
  return (
    to.reduce((sum, note) => sum + nearest(note, from), 0) + from.reduce((sum, note) => sum + nearest(note, to), 0)
  );
}

/** Ceiling for the tensions placed on top of a stacked chord (§11.1b). */
const TENSION_HIGH = 81; // A5

/** Degree number of an interval name: "9M" → 9. */
const degreeNumber = (interval: string) => parseInt(interval, 10);

/**
 * Upper voices of a chord with tensions (9, 11, 13), spec §11.1b: stacked in thirds like the
 * textbook (3, 5, 7, then the tensions on top), never squeezed into one octave. The root is left to
 * the bass. The optional 5th is left out when it would crowd the chord: with a 6th or two tensions.
 * Returns every octave placement that fits, lowest voice from E3 and tensions up to A5.
 */
function stackedPositions(chord: Chord): number[][] | null {
  const voiced = chordType(chord.type).tones.filter((tone) => tone.voiced);
  const tensions = voiced.filter((tone) => degreeNumber(tone.interval) > 7);
  if (tensions.length === 0) return null;
  const crowded = tensions.length >= 2 || voiced.some((tone) => degreeNumber(tone.interval) === 6);
  const slash = chord.bass !== undefined && chord.bass !== chord.root;
  const stack = voiced
    .filter((tone) => tone.interval !== '1P' || slash)
    .filter((tone) => !(crowded && tone.interval === '5P' && !tone.required))
    .sort((a, b) => degreeNumber(a.interval) - degreeNumber(b.interval))
    .map((tone) => mod12(chord.root + tone.semitones));
  const positions: number[][] = [];
  for (let lowest = UPPER_LOW; lowest <= UPPER_HIGH; lowest++) {
    if (mod12(lowest) !== stack[0]) continue;
    const voices = [lowest];
    for (const pc of stack.slice(1)) {
      const last = voices[voices.length - 1];
      voices.push(last + 1 + mod12(pc - last - 1)); // the first such note above the last voice
    }
    if (voices[voices.length - 1] <= TENSION_HIGH) positions.push(voices);
  }
  return positions;
}

/**
 * Voices a chord that did not come from the player's hands (spec §11): close position inside E3–E5
 * (stacked in thirds when it has tensions, §11.1b; four-note chords without the root on top, §11.1c;
 * no semitone between upper voices when it can be helped, §11.1d), the placement that moves least from the previous
 * chord, and the root (or slash note) in the bass.
 * `previous` are the upper voices of the chord before, or the notes that were played.
 */
export function voiceChord(chord: Chord, previous?: number[]): Voicing {
  const all = stackedPositions(chord) ?? closePositions(upperPcs(chord));
  const smooth = all.filter((voices) => !hasSemitone(voices));
  const positions = smooth.length ? smooth : all;
  const from = previous && previous.length ? [...previous].sort((a, b) => a - b) : null;
  const cost = (voices: number[]) => (from ? movement(from, voices) : 0);
  const upper = positions.reduce((best, voices) => {
    const diff =
      cost(voices) - cost(best) || Math.abs(voices[0] - MIDDLE_C) - Math.abs(best[0] - MIDDLE_C) || voices[0] - best[0];
    return diff < 0 ? voices : best;
  });

  let bass = BASS_LOW + mod12(chord.bass ?? chord.root);
  if (bass >= upper[0]) bass -= 12;
  return { bass, upper, notes: [bass, ...upper] };
}
