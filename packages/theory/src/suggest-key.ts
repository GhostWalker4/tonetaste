import { isDiatonic, isHarmonicMinorChord, type Chord } from './chord';
import { MODES, createKey, degreeOf, type Key } from './key';
import { mod12 } from './pitch';

export interface HistoryEntry {
  chord: Chord;
  /** How long it lasted, in any unit (only the ratio to the average matters). Defaults to equal lengths. */
  duration?: number;
  /** When it was played, in milliseconds. If given, only the last 60 s count. */
  time?: number;
}

export interface KeySuggestion {
  key: Key;
  /** Other keys worth showing next to the first one ("C major or A minor: same notes", §5.2.5). */
  alternatives: Key[];
  /** Score of each of the 12 parent major scales, indexed by tonic pitch class. */
  motherScores: number[];
  /** Score of each root as tonal centre inside the winning scale, indexed by pitch class. */
  centerScores: number[];
}

const MAX_CHORDS = 16;
const WINDOW_MS = 60_000;
const MIN_CHORDS = 4;
const MIN_LEAD = 0.2;

/**
 * Suggests a key from the last stable chords, in two steps (spec §5.2): first the parent major scale,
 * then the tonal centre inside it. Returns null when there is not enough evidence.
 */
export function suggestKey(history: HistoryEntry[]): KeySuggestion | null {
  let entries = history.slice(-MAX_CHORDS);
  const latest = entries[entries.length - 1]?.time;
  if (latest !== undefined) entries = entries.filter((e) => e.time === undefined || latest - e.time <= WINDOW_MS);
  if (entries.length < MIN_CHORDS) return null;

  const mean = entries.reduce((sum, e) => sum + (e.duration ?? 1), 0) / entries.length;
  const weights = entries.map((e) => (e.duration ?? 1) / mean);

  // Step 1: parent scale.
  const motherScores = Array.from({ length: 12 }, (_, tonic) => {
    const major: Key = { tonic, mode: 'ionian' };
    const relativeMinor: Key = { tonic: mod12(tonic + 9), mode: 'aeolian' };
    return entries.reduce((score, { chord }, i) => {
      const points = isDiatonic(chord, major) ? 2 : isHarmonicMinorChord(chord, relativeMinor) ? 1 : -3;
      return score + points * weights[i];
    }, 0);
  });
  const ranked = motherScores.map((score, tonic) => ({ score, tonic })).sort((a, b) => b.score - a.score);
  const [best, second] = ranked;
  if (best.score <= 0 || (best.score - second.score) / best.score < MIN_LEAD) return null;

  // Step 2: tonal centre.
  const mother: Key = { tonic: best.tonic, mode: 'ionian' };
  const centerScores = new Array<number>(12).fill(0);
  const candidates = new Set<number>();
  entries.forEach(({ chord }, i) => {
    const root = chord.root;
    if (degreeOf(root, mother) < 0) return;
    candidates.add(root);
    centerScores[root] += weights[i];
    if (i === 0) centerScores[root] += 3;
    if (i === entries.length - 1) centerScores[root] += 3;
    const previous = entries[i - 1]?.chord.root;
    // Arriving from its fifth (G → C) or from its ♭VII (B♭ → C).
    if (previous !== undefined && (previous === mod12(root + 7) || previous === mod12(root + 10))) {
      centerScores[root] += 2;
    }
  });
  const centers = [...candidates].sort((a, b) => centerScores[b] - centerScores[a]);
  if (centers.length === 0) return null;

  const toKey = (center: number) => createKey(center, MODES[degreeOf(center, mother)]);
  const top = centerScores[centers[0]];
  const alternatives = centers
    .slice(1)
    .filter((center) => (top - centerScores[center]) / top < MIN_LEAD)
    .map(toKey);
  return { key: toKey(centers[0]), alternatives, motherScores, centerScores };
}
