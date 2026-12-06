/**
 * Don Tempo's voice (docs/metronomo.md). Every line is a useful sentence plus, when there is one,
 * a comment stored under the same key with ".joke". He always says both: one character, no modes.
 */
import {
  analyze,
  analyzeProgression,
  formatChord,
  isInKey,
  keyName,
  mod12,
  parallelKey,
  sameChord,
  spellChord,
  type Chord,
  type Key,
  type Locale,
} from '@tonetaste/theory';
import { hasText, type TextKey } from '../i18n';

type Translate = (key: TextKey, vars?: Record<string, string | number>) => string;

export function donText(t: Translate, key: TextKey, vars?: Record<string, string | number>): string {
  const useful = t(key, vars);
  const joke = `${key}.joke`;
  return hasText(joke) ? `${useful} ${t(joke, vars)}` : useful;
}

export interface Comment {
  text: TextKey;
  vars: Record<string, string | number>;
}

/** Rule 6: a comment every two minutes at most, unless he is asked. */
export const COMMENT_EVERY_MS = 120_000;
/** How long without playing before he offers help. */
export const IDLE_MS = 50_000;

const LOOP = [0, 7, 9, 5]; // I–V–vi–IV, as semitones above the tonic

/**
 * What the last chord of `trail` (the chords chosen so far, oldest first) deserves a comment for,
 * or null. The most telling reading wins: a famous loop, then a cadence, then a chord from outside the key.
 */
export function commentOn(trail: Chord[], key: Key | null, locale: Locale): Comment | null {
  const last = trail[trail.length - 1];
  if (!last) return null;
  const name = (chord: Chord) => formatChord(spellChord(chord, key ?? undefined).symbol);
  const first: Comment = { text: last.root === 0 && last.type === 'maj' ? 'don.firstC' : 'don.first', vars: { chord: name(last) } };
  if (!key) return trail.length === 1 ? first : null;
  const keyText = keyName(key, locale);

  const four = trail.slice(-4);
  if (four.length === 4 && key.mode === 'ionian' && four.every((chord, i) => mod12(chord.root - key.tonic) === LOOP[i] && isInKey(chord, key))) {
    return { text: 'don.loop4', vars: {} };
  }

  if (trail.length >= 2) {
    const recent = trail.slice(-4);
    const cadence = analyzeProgression(recent, key).cadences.find((item) => item.to === recent.length - 1);
    if (cadence) {
      return { text: `don.cadence.${cadence.id}`, vars: { from: name(recent[cadence.to - 1]), to: name(last) } };
    }
  }

  const analysis = analyze(last, key);
  if (analysis.technique === 'secondaryDominant' && analysis.target) {
    return { text: 'don.secondary', vars: { chord: name(last), target: name(analysis.target) } };
  }
  if (analysis.technique === 'modalInterchange' && parallelKey(key)) {
    return { text: 'don.borrowed', vars: { chord: name(last), key: keyText } };
  }
  if (analysis.technique === 'chromatic') return { text: 'don.outOfKey', vars: { chord: name(last), key: keyText } };

  if (trail.length === 1) return first;
  // Four different chords of the key in a row: something is taking shape.
  const different = four.filter((chord, i) => four.findIndex((other) => sameChord(other, chord)) === i);
  if (different.length === 4 && four.every((chord) => isInKey(chord, key)) && trail.length % 4 === 0) {
    return { text: 'don.good', vars: { count: trail.length } };
  }
  return null;
}
