import { degreeOf, noteNameInKey, scaleOf, type Key } from './key';
import { mod12, normalizeName, pcOf, simplifyDoubles, transposeName, type PitchClass } from './pitch';
import { CHORD_TYPES, chordType, type ChordTypeId, type Quality } from './vocabulary';

export interface Chord {
  root: PitchClass;
  type: ChordTypeId;
  /** Bass note when it is not the root (inversion or foreign bass). */
  bass?: PitchClass;
}

export const sameChord = (a: Chord, b: Chord): boolean => a.root === b.root && a.type === b.type;

export const qualityOf = (chord: Chord): Quality => chordType(chord.type).quality;

/** Pitch classes of the canonical chord, in interval order from the root. */
export function chordPcs(chord: Chord): PitchClass[] {
  return chordType(chord.type)
    .tones.filter((tone) => tone.voiced)
    .map((tone) => mod12(chord.root + tone.semitones));
}

export const hasMajorThird = (chord: Chord): boolean => chordPcs(chord).includes(mod12(chord.root + 4));

const SUFFIX_TO_TYPE = new Map<string, ChordTypeId>([
  ...CHORD_TYPES.map((type) => [type.suffix, type.id] as [string, ChordTypeId]),
  ['madd9', 'madd9'], ['ø7', 'm7b5'], ['ø', 'm7b5'], ['°', 'dim'], ['°7', 'dim7'], ['+', 'aug'],
  ['maj7#11', 'maj7#11'], ['69', '69'], ['M7', 'maj7'], ['min', 'min'],
]);

const SPANISH_TO_ENGLISH_ROOTS: [RegExp, string][] = [
  [/\bdo\b/gi, 'C'],
  [/\bre\b/gi, 'D'],
  [/\bmi\b/gi, 'E'],
  [/\bfa\b/gi, 'F'],
  [/\bsol\b/gi, 'G'],
  [/\bla\b/gi, 'A'],
  [/\bsi\b/gi, 'B'],
];

const PHRASE_REPLACEMENTS: [RegExp, string][] = [
  [/\b(con\s+bajo\s+en|sobre|con\s+bajo|bajo)\b\s*/gi, '/'],
  [/\b(with\s+bass\s+on|over)\b\s*/gi, '/'],
  [/\b(sostenido|sost|sharp)\b/gi, '#'],
  [/\b(bemol|flat)\b/gi, 'b'],
  [/\bsus\s*(cuatro|four|4)\b/gi, 'sus4'],
  [/\bsus\s*(dos|two|2)\b/gi, 'sus2'],
  [/\bmayor\s*(siete|seven|7)\b|\bmaj\s*7\b|\bmajor\s*(seven|7)\b/gi, 'maj7'],
  [/\bmenor\s*(siete|seven|7)\b|\bminor\s*(seven|7)\b/gi, 'm7'],
  [/\bmayor\s*(nueve|nine|9)\b|\bmaj\s*9\b|\bmajor\s*(nine|9)\b/gi, 'maj9'],
  [/\bmenor\s*(nueve|nine|9)\b|\bminor\s*(nine|9)\b/gi, 'm9'],
  [/\bmenor\b|\bminor\b|\bmin\b/gi, 'm'],
  [/\bmayor\b|\bmajor\b/gi, ''],
  [/\bdisminuid[oa]\s*(siete|seven|7)\b|\bdiminished\s*7\b/gi, 'dim7'],
  [/\bdisminuid[oa]\b|\bdiminished\b/gi, 'dim'],
  [/\baumentad[oa]\b|\baugmented\b/gi, 'aug'],
  [/\bsiete\b|\bseven\b/gi, '7'],
  [/\bnueve\b|\bnine\b/gi, '9'],
  [/\bonce\b|\beleven\b/gi, '11'],
  [/\btrece\b|\bthirteen\b/gi, '13'],
];

/** Normalizes Spanish natural speech (e.g. "mi sus cuatro") or English into standard symbol format. */
export function normalizeChordInput(symbol: string): string {
  let text = symbol.trim();
  if (!text) return '';
  for (const [pattern, replacement] of PHRASE_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }
  for (const [pattern, replacement] of SPANISH_TO_ENGLISH_ROOTS) {
    text = text.replace(pattern, replacement);
  }
  text = text.replace(/\s+/g, '');
  text = normalizeName(text);
  if (/^[a-g]/i.test(text)) {
    text = text[0].toUpperCase() + text.slice(1);
  }
  text = text.replace(/\/([a-g])/i, (_, letter: string) => '/' + letter.toUpperCase());
  return text;
}

const COMMON_PREDICT_SUFFIXES = ['', 'm', '7', 'maj7', 'm7', 'sus4', 'sus2', 'dim', 'aug', 'm7b5', '9', 'maj9', 'm9', '7sus4', 'add9'];

/** Predicts potential chord completions while the user is typing. */
export function predictChordCompletions(symbol: string): string[] {
  const norm = symbol.trim().toLowerCase();
  if (!norm || norm.length < 1) return [];

  const rootsMap: Record<string, string> = {
    do: 'C', c: 'C',
    re: 'D', d: 'D',
    mi: 'E', e: 'E',
    fa: 'F', f: 'F',
    sol: 'G', g: 'G',
    la: 'A', a: 'A',
    si: 'B', b: 'B',
  };

  let root = '';
  let rest = norm;

  for (const [k, v] of Object.entries(rootsMap)) {
    if (norm.startsWith(k)) {
      root = v;
      rest = norm.slice(k.length).trim();
      break;
    }
  }

  if (!root) return [];

  if (rest.startsWith('#') || rest.startsWith('sostenido') || rest.startsWith('sost') || rest.startsWith('sharp')) {
    root += '#';
    rest = rest.replace(/^(#|sostenido|sost|sharp)/, '').trim();
  } else if (rest.startsWith('b') || rest.startsWith('bemol') || rest.startsWith('flat')) {
    root += 'b';
    rest = rest.replace(/^(b|bemol|flat)/, '').trim();
  }

  const matches = COMMON_PREDICT_SUFFIXES.filter((s) => {
    if (!rest) return true;
    if (s.toLowerCase().startsWith(rest)) return true;
    if (rest.startsWith('sus') && s.startsWith('sus')) return true;
    if (rest.startsWith('may') && s.startsWith('maj')) return true;
    if (rest.startsWith('men') && s.startsWith('m')) return true;
    return false;
  }).slice(0, 5);

  return matches.map((s) => root + s);
}

/** Parses an English or Spanish natural chord symbol: "C", "mi sus cuatro", "F#m7b5", "do mayor 7". */
export function parseChord(symbol: string): Chord {
  const normalized = normalizeChordInput(symbol);
  let text = normalized;
  if (/^[a-g]/i.test(text)) {
    text = text[0].toUpperCase() + text.slice(1);
  }
  text = text.replace(/\/([a-g])/i, (_, letter: string) => '/' + letter.toUpperCase());
  const match = /^([A-G][#b]*)(.*)$/.exec(text);
  if (!match) throw new Error(`Not a chord symbol: "${symbol}"`);
  let suffix = match[2];
  let bass: PitchClass | undefined;
  const slash = /^(.*)\/([A-G][#b]*)$/.exec(suffix);
  if (slash) {
    suffix = slash[1];
    bass = pcOf(slash[2]);
  }
  const type = SUFFIX_TO_TYPE.get(suffix);
  if (!type) throw new Error(`Unknown chord type in "${symbol}"`);
  const root = pcOf(match[1]);
  return bass === undefined || bass === root ? { root, type } : { root, type, bass };
}

export interface SpelledChord {
  root: string;
  bass?: string;
  /** Short English symbol in ASCII: "Bb", "Cmaj7(#11)", "Am7/E". */
  symbol: string;
  /** Tones of the canonical chord. */
  tones: { interval: string; pc: PitchClass; name: string }[];
  /** Name of any pitch class as this chord spells it (chord tones by interval, others by key). */
  nameOf(pc: PitchClass): string;
}

/** Spec §1.2: root by key or origin, chord tones by intervals from the root. */
export function spellChord(chord: Chord, key?: Key): SpelledChord {
  const type = chordType(chord.type);
  const root = noteNameInKey(chord.root, key);
  const byPc = new Map<PitchClass, string>();
  const all = type.tones.map((tone) => {
    let name = transposeName(root, tone.interval);
    // Double accidentals are kept only where they are the point of the chord: the 𝄫7 of a dim7.
    if (chord.type !== 'dim7') name = simplifyDoubles(name);
    const pc = mod12(chord.root + tone.semitones);
    if (!byPc.has(pc)) byPc.set(pc, name);
    return { interval: tone.interval, pc, name, voiced: tone.voiced };
  });
  const nameOf = (pc: PitchClass) => byPc.get(mod12(pc)) ?? noteNameInKey(pc, key);
  const hasBass = chord.bass !== undefined && chord.bass !== chord.root;
  const bass = hasBass ? nameOf(chord.bass!) : undefined;
  return {
    root,
    bass,
    symbol: root + type.suffix + (bass ? `/${bass}` : ''),
    tones: all.filter((tone) => tone.voiced).map(({ interval, pc, name }) => ({ interval, pc, name })),
    nameOf,
  };
}

/** Spec §4.3: a chord is diatonic when all its notes belong to the scale. */
export function isDiatonic(chord: Chord, key: Key): boolean {
  const scale = scaleOf(key).pcs;
  return chordPcs(chord).every((pc) => scale.includes(pc));
}

/** Spec §4.4: in aeolian, V, V7 and vii°7 of the harmonic minor count as "safe". */
export function isHarmonicMinorChord(chord: Chord, key: Key): boolean {
  if (key.mode !== 'aeolian') return false;
  const offset = mod12(chord.root - key.tonic);
  return (offset === 7 && (chord.type === 'maj' || chord.type === '7')) || (offset === 11 && chord.type === 'dim7');
}

export const isInKey = (chord: Chord, key: Key): boolean => isDiatonic(chord, key) || isHarmonicMinorChord(chord, key);

/** The diatonic triad on a scale degree (0–6). */
export function triadOnDegree(key: Key, degree: number): Chord {
  const pcs = scaleOf(key).pcs;
  const root = pcs[degree % 7];
  const third = mod12(pcs[(degree + 2) % 7] - root);
  const fifth = mod12(pcs[(degree + 4) % 7] - root);
  const type: ChordTypeId = fifth === 6 ? 'dim' : third === 4 ? 'maj' : 'min';
  return { root, type };
}

/**
 * Every diatonic chord of the key (§4.3), degree by degree. The engine keeps no fixed lists:
 * it tries each type on each degree and keeps what fits the scale.
 */
export function diatonicChords(key: Key, types?: ChordTypeId[]): Chord[] {
  const wanted = types ?? CHORD_TYPES.filter((type) => type.suggestable).map((type) => type.id);
  const result: Chord[] = [];
  for (const root of scaleOf(key).pcs) {
    for (const type of wanted) {
      const chord: Chord = { root, type };
      if (isDiatonic(chord, key)) result.push(chord);
    }
  }
  return result;
}

/** Scale degree (0–6) of the chord root, or -1. */
export const rootDegree = (chord: Chord, key: Key): number => degreeOf(chord.root, key);
