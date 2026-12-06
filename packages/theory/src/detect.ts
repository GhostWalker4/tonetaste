import { isInKey, spellChord, type Chord } from './chord';
import { noteNameInKey, type Key } from './key';
import { mod12, type PitchClass } from './pitch';
import { CHORD_TYPES, type ChordType } from './vocabulary';

export type IntervalId = 'm2' | 'M2' | 'm3' | 'M3' | 'P4' | 'TT' | 'P5' | 'm6' | 'M6' | 'm7' | 'M7';
const INTERVALS: IntervalId[] = ['m2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7'];

export interface DetectedChord extends Chord {
  symbol: string;
  rootName: string;
  bassName?: string;
  /** The sounding pitch classes, spelled, in chord order from the root (a foreign bass comes last). */
  noteNames: string[];
  /** Intervals of the chord that are not sounding: "5P", "9M"… */
  omitted: string[];
  /** 0 = root position, 1–3 = inversion, null when the bass is a 6th, 9th, sus note or foreign (§3.5). */
  inversion: 0 | 1 | 2 | 3 | null;
  /** The bass does not belong to the chord (§3.4 step 3). */
  foreignBass: boolean;
}

export type Detection =
  | { kind: 'none' }
  | { kind: 'note'; pc: PitchClass; name: string }
  | { kind: 'interval'; notes: [string, string]; interval: IntervalId }
  | { kind: 'chord'; chord: DetectedChord; alternative?: DetectedChord; candidates: DetectedChord[] }
  | { kind: 'unrecognized'; notes: string[] }
  | { kind: 'tooMany'; notes: string[] };

interface Candidate {
  root: PitchClass;
  type: ChordType;
  omitted: string[];
  rootInBass: boolean;
  inKey: boolean;
  rootHeight: number;
}

/** Step 1 of §3.4: every root/type pair that explains all the notes and has all its required ones. */
function findCandidates(pcs: PitchClass[], bass: PitchClass, lowest: Map<PitchClass, number>, key?: Key): Candidate[] {
  const found: Candidate[] = [];
  for (const root of pcs) {
    const sounding = new Set(pcs.map((pc) => mod12(pc - root)));
    for (const type of CHORD_TYPES) {
      const explainsAll = [...sounding].every((semis) => type.tones.some((tone) => tone.semitones === semis));
      if (!explainsAll) continue;
      if (type.tones.some((tone) => tone.required && !sounding.has(tone.semitones))) continue;
      found.push({
        root,
        type,
        // Notes §1.4 writes in parentheses (the 3rd of an 11, the ♯11 of a maj13) are normally left
        // out, so their absence is not an omission (§15, decision 13).
        omitted: type.tones
          .filter((tone) => tone.voiced && !sounding.has(tone.semitones))
          .map((tone) => tone.interval),
        rootInBass: root === bass,
        inKey: key ? isInKey({ root, type: type.id }, key) : false,
        rootHeight: lowest.get(root)!,
      });
    }
  }
  // Step 2 of §3.4: rules a–e, in this order.
  return found.sort(
    (x, y) =>
      x.omitted.length - y.omitted.length ||
      Number(y.rootInBass) - Number(x.rootInBass) ||
      Number(y.inKey) - Number(x.inKey) ||
      x.type.family - y.type.family ||
      x.rootHeight - y.rootHeight,
  );
}

function inversionOf(type: ChordType, root: PitchClass, bass: PitchClass): DetectedChord['inversion'] {
  if (bass === root) return 0;
  const tone = type.tones.find((t) => t.semitones === mod12(bass - root));
  const number = tone ? parseInt(tone.interval, 10) : 0;
  return number === 3 ? 1 : number === 5 ? 2 : number === 7 ? 3 : null;
}

function describe(c: Candidate, pcs: PitchClass[], bass: PitchClass, foreign: boolean, key?: Key): DetectedChord {
  const chord: Chord = bass === c.root ? { root: c.root, type: c.type.id } : { root: c.root, type: c.type.id, bass };
  const spelled = spellChord(chord, key);
  const inChordOrder = c.type.tones.map((tone) => mod12(c.root + tone.semitones)).filter((pc) => pcs.includes(pc));
  const noteNames = [...new Set(inChordOrder)].map((pc) => spelled.nameOf(pc));
  if (foreign) noteNames.push(spelled.nameOf(bass));
  return {
    ...chord,
    symbol: spelled.symbol,
    rootName: spelled.root,
    bassName: spelled.bass,
    noteNames,
    omitted: c.omitted,
    inversion: foreign ? null : inversionOf(c.type, c.root, bass),
    foreignBass: foreign,
  };
}

/**
 * Names what is sounding (spec §3). `notes` are the MIDI numbers held right now;
 * `key` only affects spelling and tie-break rule c.
 */
export function detect(notes: number[], key?: Key): Detection {
  const sorted = [...new Set(notes)].sort((a, b) => a - b);
  if (sorted.length === 0) return { kind: 'none' };

  // §3.2: pitch classes in order of first appearance from the bottom.
  const lowest = new Map<PitchClass, number>();
  for (const midi of sorted) if (!lowest.has(mod12(midi))) lowest.set(mod12(midi), midi);
  const pcs = [...lowest.keys()];
  const bass = pcs[0];
  const names = () => pcs.map((pc) => noteNameInKey(pc, key));

  if (pcs.length === 1) return { kind: 'note', pc: bass, name: noteNameInKey(bass, key) };
  if (pcs.length >= 7) return { kind: 'tooMany', notes: names() };

  let candidates = findCandidates(pcs, bass, lowest, key);
  let foreign = false;
  if (candidates.length === 0 && pcs.length === 2) {
    const [low, high] = names();
    return { kind: 'interval', notes: [low, high], interval: INTERVALS[mod12(pcs[1] - pcs[0]) - 1] };
  }
  if (candidates.length === 0) {
    // §3.4 step 3: the same chord search without the bass.
    const rest = pcs.slice(1);
    candidates = findCandidates(rest, rest[0], lowest, key);
    foreign = true;
  }
  if (candidates.length === 0) return { kind: 'unrecognized', notes: names() };

  const used = foreign ? pcs.slice(1) : pcs;
  const described = candidates.map((c) => describe(c, used, bass, foreign, key));
  const [chord, second] = described;

  // §3.4 step 5. A second reading is worth showing when it is complete, or when it is the
  // root-position reading of the same notes (case E5: Fadd9/G is "also G11"). Symmetric
  // chords are the same chord under another name, so they show nothing.
  const symmetric = chord.type === 'aug' || chord.type === 'dim7';
  const showSecond = second && !symmetric && (second.omitted.length === 0 || second.inversion === 0);
  return { kind: 'chord', chord, alternative: showSecond ? second : undefined, candidates: described };
}
