import { analyze, isDominantOfKey, parallelKey } from './analyze';
import {
  chordPcs,
  hasMajorThird,
  isHarmonicMinorChord,
  isDiatonic,
  isInKey,
  qualityOf,
  rootDegree,
  sameChord,
  spellChord,
  triadOnDegree,
  type Chord,
} from './chord';
import type { Explanation, TemplateValue } from './explain';
import { characteristicPc, degreeOf, noteNameInKey, romanBase, scaleOf, tonicName, type Key } from './key';
import { mod12 } from './pitch';
import type { ChordTypeId } from './vocabulary';

export type SuggestionTechnique = 'diatonic' | 'secondaryDominant' | 'modalInterchange';

/** A colour version of a suggestion: "Cmaj7" for "C" (§7.2b). */
export interface ColorVariant {
  chord: Chord;
  /** ASCII symbol: "Cmaj7", "Em(add9)". */
  symbol: string;
  /** What it adds to the base chord, as an `added.*` term: "maj7", "9", "add9"… */
  added: string;
  /** Template 12: "It's C with a major seventh." */
  explanation: Explanation;
}

/** One applicable explanation template of §8.2, ready to render. */
export interface TemplateRef extends Explanation {
  /** Template number in the table of §8.2 (1–14). */
  id: number;
}

/** Spec §7.6. */
export interface Suggestion {
  chord: Chord;
  /** ASCII symbol: "Cm", "G7", "Bb". */
  symbol: string;
  /** Roman numeral: "iv", "♭VII", "V7/IV". */
  roman: string;
  /** 1 = safe, 2 = flavorful, 3 = bold (§7.2). */
  level: 1 | 2 | 3;
  /** 1–5: how common the move is. */
  weight: number;
  technique: SuggestionTechnique;
  outOfKey: boolean;
  /** V of the harmonic minor (§4.4). */
  harmonicMinor: boolean;
  /** Notes shared with the current chord, spelled. */
  commonNotes: string[];
  /** Every template that applies, highest priority first. */
  templates: TemplateRef[];
  /** The template to show: `templates[0]`. */
  explanation: Explanation;
  /** Up to three colour versions of this chord, the seventh first (§7.2b). */
  colors: ColorVariant[];
}

// --- Transition weights (§7.3) ------------------------------------------------------------

/** Major: row = current degree, column = next degree. */
const IONIAN_WEIGHTS = [
  [0, 3, 2, 5, 5, 4, 1],
  [2, 0, 1, 2, 5, 2, 3],
  [2, 3, 0, 4, 2, 5, 0],
  [5, 3, 2, 0, 5, 3, 2],
  [5, 1, 2, 3, 0, 4, 0],
  [3, 4, 3, 5, 4, 0, 0],
  [5, 0, 3, 0, 1, 2, 0],
];

/** Minor: the seven degrees of aeolian plus "V", the major dominant of the harmonic minor. */
const AEOLIAN_IDS = ['0', '1', '2', '3', '4', 'V', '5', '6'];
const AEOLIAN_WEIGHTS = [
  [0, 2, 4, 5, 3, 4, 5, 4],
  [2, 0, 1, 1, 3, 5, 1, 0],
  [3, 1, 0, 4, 2, 2, 4, 4],
  [4, 2, 2, 0, 3, 5, 3, 4],
  [4, 0, 1, 3, 0, 0, 4, 2],
  [5, 0, 1, 1, 0, 0, 4, 0],
  [3, 1, 3, 4, 2, 4, 0, 5],
  [5, 0, 5, 2, 1, 1, 3, 0],
];

/** Other modes: weight by root movement, in semitones upward. */
const MOVEMENT_WEIGHTS = [0, 1, 3, 2, 2, 5, 1, 4, 3, 3, 3, 1];

/** §7.4: I, V, IV, vi, ii, iii, vii. */
const DEGREE_ORDER = [0, 4, 3, 5, 1, 2, 6];

/** §7.2, level 2: colour variants, in the order the spec lists them. */
/**
 * §7.2b: colour versions by the quality of the base chord, in order of preference. Each group gives
 * at most one version (the first type that fits); `added` names it for template 12.
 */
type ColorGroup = { types: ChordTypeId[]; added: (type: ChordTypeId) => string };
const same = (added: string) => () => added;
const COLOR_GROUPS: Record<'major' | 'minor' | 'diminished' | 'dominant', ColorGroup[]> = {
  major: [
    { types: ['maj7', '7'], added: (type) => (type === 'maj7' ? 'maj7' : '7') },
    { types: ['maj9', '9'], added: same('9') },
    { types: ['add9'], added: same('add9') },
    { types: ['69'], added: same('69') },
    { types: ['6'], added: same('6') },
    { types: ['maj13', '13'], added: same('13') },
    { types: ['11'], added: same('11') },
    { types: ['maj7#11'], added: same('maj7#11') },
    { types: ['sus2'], added: same('sus2') },
    { types: ['sus4'], added: same('sus4') },
  ],
  minor: [
    { types: ['m7'], added: same('7') },
    { types: ['m9'], added: same('9') },
    { types: ['madd9'], added: same('add9') },
    { types: ['m6'], added: same('6') },
    { types: ['m13'], added: same('13') },
    { types: ['m11'], added: same('11') },
    { types: ['sus2'], added: same('sus2') },
    { types: ['sus4'], added: same('sus4') },
  ],
  diminished: [{ types: ['m7b5', 'dim7'], added: (type) => (type === 'm7b5' ? '7' : 'dim7') }],
  dominant: [
    { types: ['9'], added: same('9') },
    { types: ['13'], added: same('13') },
  ],
};
const MAX_COLORS = 3;

/** §7.5 b: chords borrowed from the parallel minor. [offset, type, weight, works best after]. */
const BORROWED_IN_MAJOR: [number, ChordTypeId, number, string[]][] = [
  [5, 'min', 4, ['5:major', '0:major']],
  [10, 'maj', 4, ['0:major', '5:major']],
  [8, 'maj', 3, ['0:major', '5:major', '5:minor']],
  [3, 'maj', 2, ['0:major']],
  [7, 'min', 2, ['0:major']],
  [2, 'm7b5', 2, ['0:major', '8:major']],
];

interface Target {
  chord: Chord;
  id: string;
}

function diatonicTargets(key: Key): Target[] {
  const targets: Target[] = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ chord: triadOnDegree(key, d), id: String(d) }));
  if (key.mode === 'aeolian') {
    targets.splice(5, 0, { chord: { root: mod12(key.tonic + 7), type: 'maj' }, id: 'V' });
  }
  return targets;
}

/** The row of the weight table the current chord uses, or null when it has none. */
function tableRow(current: Chord, key: Key): string | null {
  if (key.mode !== 'ionian' && key.mode !== 'aeolian') return null;
  if (!isInKey(current, key)) return null;
  if (isHarmonicMinorChord(current, key)) return current.type === 'dim7' ? 'vii°7' : 'V';
  const degree = rootDegree(current, key);
  return degree < 0 ? null : String(degree);
}

/** §6.2: the move that makes each mode sound like itself. */
function isCharacteristicMove(a: Chord, b: Chord, key: Key): boolean {
  if (!isDiatonic(a, key) || !isDiatonic(b, key)) return false;
  const from = rootDegree(a, key);
  const to = rootDegree(b, key);
  switch (key.mode) {
    case 'dorian':
      return (from === 0 && to === 3) || (from === 3 && to === 0);
    case 'phrygian':
    case 'lydian':
      return from === 1 && to === 0;
    case 'mixolydian':
      return from === 6 && to === 0;
    default:
      return false;
  }
}

function movementWeight(current: Chord, target: Chord, key: Key): number {
  const movement = mod12(target.root - current.root);
  if (movement === 0) return 0;
  let weight = MOVEMENT_WEIGHTS[movement];
  if (key.mode !== 'ionian' && key.mode !== 'aeolian') {
    if (chordPcs(target).includes(characteristicPc(key))) weight += 2;
    if (isCharacteristicMove(current, target, key)) weight += 2;
  }
  if (target.root === key.tonic) weight += 1;
  // A diminished triad is never a "safe" landing, as in the major and minor tables (§15, decision 15).
  return Math.min(target.type === 'dim' ? 3 : 5, weight);
}

function transitionWeight(current: Chord, target: Target, key: Key, row: string | null): number {
  if (row === null) return movementWeight(current, target.chord, key);
  if (key.mode === 'ionian') return IONIAN_WEIGHTS[Number(row)][Number(target.id)];
  if (row === 'vii°7') return target.id === '0' ? 5 : 0;
  return AEOLIAN_WEIGHTS[AEOLIAN_IDS.indexOf(row)][AEOLIAN_IDS.indexOf(target.id)];
}

// --- Explanations (§8.2) ------------------------------------------------------------------

interface Draft {
  chord: Chord;
  weight: number;
  technique: SuggestionTechnique;
  level: 1 | 2 | 3;
  /** Secondary dominant: the chord it leads to. */
  target?: Chord;
}

function buildTemplates(current: Chord, draft: Draft, key: Key, common: string[]): TemplateRef[] {
  const b = draft.chord;
  const symbolOf = (chord: Chord) => spellChord({ root: chord.root, type: chord.type }, key).symbol;
  const tonicTriad = triadOnDegree(key, 0);
  const tonicQuality = qualityOf(tonicTriad);
  const qa = qualityOf(current);
  const qb = qualityOf(b);
  const offsetA = mod12(current.root - key.tonic);
  const offsetB = mod12(b.root - key.tonic);
  const movement = mod12(b.root - current.root);
  const plain = draft.technique === 'diatonic';
  const toTonic = plain && sameChord(b, tonicTriad);
  const fromDominant = isDominantOfKey(current, key);

  const shared: Record<string, TemplateValue> = {
    A: { chord: spellChord(current, key).symbol },
    B: { chord: symbolOf(b) },
    rootA: { note: noteNameInKey(current.root, key) },
    rootB: { note: spellChord(b, key).root },
    n: common.length,
    common: { notes: common },
    tonic: { note: tonicName(key) },
    mode: { mode: key.mode },
  };
  const out: TemplateRef[] = [];
  const add = (id: number, extra: Record<string, TemplateValue> = {}, variant?: string) =>
    out.push({ id, key: `t${id}${variant ? `_${variant}` : ''}`, vars: { ...shared, ...extra } });

  if (fromDominant && toTonic) add(1);
  if (
    fromDominant &&
    plain &&
    ((tonicQuality === 'major' && offsetB === 9 && qb === 'minor') ||
      (tonicQuality === 'minor' && offsetB === 8 && qb === 'major'))
  ) {
    add(2);
  }
  if (toTonic && offsetA === 5 && qa === tonicQuality && (qa === 'major' || qa === 'minor')) add(3);

  if (draft.technique === 'secondaryDominant' && draft.target) {
    add(4, { X: { chord: symbolOf(draft.target) }, note: { note: spellChord(b, key).nameOf(mod12(b.root + 4)) } });
  }
  if (draft.technique === 'modalInterchange') {
    // The first tone of the chord that the key does not have is the one that changes the colour.
    const foreign = chordPcs(b).find((pc) => degreeOf(pc, key) < 0);
    const pc = foreign ?? b.root;
    const offset = mod12(pc - key.tonic);
    const color =
      b.type === 'm7b5' ? 'dark' : offset === 10 ? 'rock' : offset === 9 ? 'dorian' : offset === 4 ? 'picardy' : 'melancholy';
    add(5, {
      parallel: { keyMode: key.mode === 'ionian' ? 'aeolian' : 'ionian' },
      note: { note: spellChord(b, key).nameOf(pc) },
      color: { term: `color.${color}` },
    });
  }
  if (plain && isCharacteristicMove(current, b, key)) add(6);
  if (toTonic && offsetA === 10 && qa === 'major' && tonicQuality === 'major') add(7);

  {
    if (movement === 5) add(8);
    if (movement === 7) add(8, {}, 'up');
    const relatives =
      (qa === 'major' && qb === 'minor' && mod12(current.root - b.root) === 3) ||
      (qa === 'minor' && qb === 'major' && mod12(b.root - current.root) === 3);
    if (relatives) add(9);
    if ((movement === 8 || movement === 9) && common.length >= 2) add(10);
    if ([1, 2, 10, 11].includes(movement)) {
      const step = { term: movement === 2 || movement === 10 ? 'step.tone' : 'step.semitone' };
      add(11, { step }, movement <= 2 ? 'up' : 'down');
    }
  }
  // In major and minor the characteristic note is in most chords, so it explains nothing (§15, decision 16).
  const modal = key.mode !== 'ionian' && key.mode !== 'aeolian';
  if (modal && chordPcs(b).includes(characteristicPc(key))) {
    add(13, { note: { note: spellChord(b, key).nameOf(characteristicPc(key)) } });
  }
  add(14, {}, common.length === 0 ? 'none' : common.length === 1 ? 'one' : undefined);
  return out;
}

// --- Suggestions (§7) ---------------------------------------------------------------------

/**
 * "Chords that go well" after the current one (spec §7.1, v0.1). Returns every suggestion,
 * grouped by level and already in display order; use `topSuggestions` for the three per level.
 */
export function suggestNext(current: Chord, key: Key): Suggestion[] {
  const currentPcs = chordPcs(current);
  const spelledCurrent = spellChord(current, key);
  const commonWith = (chord: Chord) => chordPcs(chord).filter((pc) => currentPcs.includes(pc));

  // §7.4: weight, then common notes, then the order of the degrees.
  const rank = (a: Draft, b: Draft) =>
    b.weight - a.weight ||
    commonWith(b.chord).length - commonWith(a.chord).length ||
    DEGREE_ORDER.indexOf(romanBase(a.chord.root, key).index) - DEGREE_ORDER.indexOf(romanBase(b.chord.root, key).index);

  const row = tableRow(current, key);
  const diatonic: Draft[] = diatonicTargets(key)
    .filter((target) => target.chord.root !== current.root)
    .map((target) => {
      const weight = transitionWeight(current, target, key, row);
      const draft: Draft = { chord: target.chord, weight, technique: 'diatonic', level: weight >= 4 ? 1 : 2 };
      return draft;
    })
    .filter((draft) => draft.weight > 0)
    .sort(rank);

  const safe = diatonic.filter((d) => d.level === 1);
  const flavorful = diatonic.filter((d) => d.level === 2 && d.weight >= 2);
  // Weight-1 diatonic moves are rare, but case S6 keeps level 3 for chords outside the key.
  const rare = diatonic.filter((d) => d.weight === 1);

  const levelTwo = [...flavorful, ...rare];

  // Level 3 (§7.5).
  const bold: Draft[] = [];
  const pushBold = (draft: Draft) => {
    if (draft.weight <= 0 || sameChord(draft.chord, current) || isInKey(draft.chord, key)) return;
    if (!bold.some((other) => sameChord(other.chord, draft.chord))) bold.push(draft);
  };
  const currentId = `${mod12(current.root - key.tonic)}:${qualityOf(current)}`;
  if (key.mode === 'ionian') {
    for (const [offset, type, weight, after] of BORROWED_IN_MAJOR) {
      const bonus = after.includes(currentId) ? 1 : 0;
      pushBold({
        chord: { root: mod12(key.tonic + offset), type },
        weight: Math.min(5, weight + bonus),
        technique: 'modalInterchange',
        level: 3,
      });
    }
  } else if (key.mode === 'aeolian') {
    pushBold({ chord: { root: mod12(key.tonic + 5), type: 'maj' }, weight: 3, technique: 'modalInterchange', level: 3 });
    if (mod12(current.root - key.tonic) === 7 && hasMajorThird(current)) {
      pushBold({ chord: { root: key.tonic, type: 'maj' }, weight: 2, technique: 'modalInterchange', level: 3 });
    }
  }
  // Secondary dominants: a path to each of the three best continuations.
  for (const next of diatonic.slice(0, 3)) {
    if (next.chord.root === key.tonic) continue;
    if (next.chord.type !== 'maj' && next.chord.type !== 'min') continue;
    pushBold({
      chord: { root: mod12(next.chord.root + 7), type: '7' },
      weight: next.weight - 1,
      technique: 'secondaryDominant',
      level: 3,
      target: next.chord,
    });
  }
  bold.sort(rank);

  return [...safe, ...levelTwo, ...bold].map((draft) => {
    const common = commonWith(draft.chord).map((pc) => spelledCurrent.nameOf(pc));
    const templates = buildTemplates(current, draft, key, common);
    const outOfKey = !isInKey(draft.chord, key);
    return {
      chord: draft.chord,
      symbol: spellChord(draft.chord, key).symbol,
      roman: analyze(draft.chord, key).roman,
      level: draft.level,
      weight: draft.weight,
      technique: draft.technique,
      outOfKey,
      harmonicMinor: isHarmonicMinorChord(draft.chord, key),
      commonNotes: common,
      templates,
      explanation: templates[0],
      colors: colorVariants(draft, current, key),
    };
  });
}

/**
 * §7.2b: up to three colour versions of a suggestion. A version counts when the notes it adds to the
 * base chord belong to the reference scale: the key, or the parallel key for a borrowed chord.
 */
function colorVariants(draft: Draft, current: Chord, key: Key): ColorVariant[] {
  const base = draft.chord;
  const quality = base.type === '7' ? 'dominant' : qualityOf(base);
  if (quality !== 'major' && quality !== 'minor' && quality !== 'diminished' && quality !== 'dominant') return [];
  if (quality !== 'dominant' && base.type !== 'maj' && base.type !== 'min' && base.type !== 'dim') return [];
  const reference = draft.technique === 'modalInterchange' ? (parallelKey(key) ?? key) : key;
  const scale = scaleOf(reference).pcs;
  const basePcs = chordPcs(base);
  const baseSymbol = spellChord(base, key).symbol;

  const out: ColorVariant[] = [];
  for (const group of COLOR_GROUPS[quality]) {
    if (out.length === MAX_COLORS) break;
    const type = group.types.find((candidate) => {
      const chord: Chord = { root: base.root, type: candidate };
      return !sameChord(chord, current) && chordPcs(chord).every((pc) => basePcs.includes(pc) || scale.includes(pc));
    });
    if (!type) continue;
    const chord: Chord = { root: base.root, type };
    const added = group.added(type);
    out.push({
      chord,
      symbol: spellChord(chord, key).symbol,
      added,
      explanation: { key: 't12', vars: { base: { chord: baseSymbol }, added: { term: `added.${added}` } } },
    });
  }
  return out;
}

/** §7.2: at most three per level, so the screen never gets crowded. */
export function topSuggestions(all: Suggestion[], perLevel = 3): Suggestion[] {
  return ([1, 2, 3] as const).flatMap((level) => all.filter((s) => s.level === level).slice(0, perLevel));
}
