/** Chord vocabulary of v0.1 — spec §1.4 (symbols) and §2 (required and optional notes). */

export type ChordTypeId =
  | 'maj' | 'min' | 'dim' | 'aug' | 'sus2' | 'sus4' | '5'
  | '6' | 'm6' | 'maj7' | '7' | 'm7' | 'm7b5' | 'dim7' | 'mMaj7' | '7sus4'
  | 'add9' | 'madd9' | 'maj9' | '9' | 'm9' | '69'
  | '11' | 'm11' | 'maj7#11' | '13' | 'm13' | 'maj13';

export type Quality = 'major' | 'minor' | 'diminished' | 'augmented' | 'suspended' | 'power';

export interface ChordTone {
  /** Tonal interval name from the root: "3M", "7m", "11A"… */
  interval: string;
  semitones: number;
  /** Must sound for the chord to be recognised (§2). */
  required: boolean;
  /** Part of the canonical chord. False for the notes §1.4 writes in parentheses. */
  voiced: boolean;
}

export interface ChordType {
  id: ChordTypeId;
  /** Short English symbol suffix, ASCII: "", "m", "maj7(#11)". */
  suffix: string;
  /** Suffix after the Roman numeral (§1.5), already with display symbols. */
  romanSuffix: string;
  tones: ChordTone[];
  /** Tie-break rule d of §3.4: lower is simpler. */
  family: number;
  quality: Quality;
  /** False for the detection-only types (§1.4). */
  suggestable: boolean;
}

export const FAMILY = { triad: 0, seventh: 1, sixth: 2, susAdd: 3, ninth: 4, extended: 5 } as const;

const SEMITONES: Record<string, number> = {
  '1P': 0, '2M': 2, '3m': 3, '3M': 4, '4P': 5, '5d': 6, '5P': 7, '5A': 8,
  '6M': 9, '7d': 9, '7m': 10, '7M': 11, '9M': 2, '11P': 5, '11A': 6, '13M': 9,
};

/** "5P" required · "5P?" optional · "(3M)" optional and left out of the canonical chord. */
function tone(spec: string): ChordTone {
  const unvoiced = spec.startsWith('(');
  const optional = unvoiced || spec.endsWith('?');
  const interval = spec.replace(/[()?]/g, '');
  return { interval, semitones: SEMITONES[interval], required: !optional, voiced: !unvoiced };
}

function def(
  id: ChordTypeId,
  suffix: string,
  romanSuffix: string,
  tones: string,
  family: number,
  quality: Quality,
  suggestable = true,
): ChordType {
  return { id, suffix, romanSuffix, tones: tones.split(' ').map(tone), family, quality, suggestable };
}

export const CHORD_TYPES: ChordType[] = [
  def('maj', '', '', '1P 3M 5P', FAMILY.triad, 'major'),
  def('min', 'm', '', '1P 3m 5P', FAMILY.triad, 'minor'),
  def('dim', 'dim', '°', '1P 3m 5d', FAMILY.triad, 'diminished'),
  def('aug', 'aug', '+', '1P 3M 5A', FAMILY.triad, 'augmented'),
  def('sus2', 'sus2', 'sus2', '1P 2M 5P', FAMILY.susAdd, 'suspended'),
  def('sus4', 'sus4', 'sus4', '1P 4P 5P', FAMILY.susAdd, 'suspended'),
  def('5', '5', '5', '1P 5P', FAMILY.triad, 'power', false),
  def('6', '6', '6', '1P 3M 5P? 6M', FAMILY.sixth, 'major'),
  def('m6', 'm6', '6', '1P 3m 5P? 6M', FAMILY.sixth, 'minor'),
  def('maj7', 'maj7', 'maj7', '1P 3M 5P? 7M', FAMILY.seventh, 'major'),
  def('7', '7', '7', '1P 3M 5P? 7m', FAMILY.seventh, 'major'),
  def('m7', 'm7', '7', '1P 3m 5P? 7m', FAMILY.seventh, 'minor'),
  def('m7b5', 'm7b5', 'ø7', '1P 3m 5d 7m', FAMILY.seventh, 'diminished'),
  def('dim7', 'dim7', '°7', '1P 3m 5d 7d', FAMILY.seventh, 'diminished'),
  def('mMaj7', 'mMaj7', '(maj7)', '1P 3m 5P? 7M', FAMILY.seventh, 'minor', false),
  def('7sus4', '7sus4', '7sus4', '1P 4P 5P 7m', FAMILY.seventh, 'suspended', false),
  def('add9', 'add9', 'add9', '1P 3M 5P? 9M', FAMILY.susAdd, 'major'),
  def('madd9', 'm(add9)', 'add9', '1P 3m 5P? 9M', FAMILY.susAdd, 'minor'),
  def('maj9', 'maj9', 'maj9', '1P 3M 5P? 7M 9M', FAMILY.ninth, 'major'),
  def('9', '9', '9', '1P 3M 5P? 7m 9M', FAMILY.ninth, 'major'),
  def('m9', 'm9', '9', '1P 3m 5P? 7m 9M', FAMILY.ninth, 'minor'),
  def('69', '6/9', '6/9', '1P 3M 5P? 6M 9M', FAMILY.ninth, 'major'),
  def('11', '11', '11', '1P (3M) 5P? 7m 9M 11P', FAMILY.extended, 'major'),
  def('m11', 'm11', '11', '1P 3m 5P? 7m 9M? 11P', FAMILY.extended, 'minor'),
  def('maj7#11', 'maj7(#11)', 'maj7(♯11)', '1P 3M 5P? 7M (9M) 11A', FAMILY.extended, 'major'),
  def('13', '13', '13', '1P 3M 5P? 7m 9M? 13M', FAMILY.extended, 'major'),
  def('m13', 'm13', '13', '1P 3m 5P? 7m 9M? 11P? 13M', FAMILY.extended, 'minor'),
  def('maj13', 'maj13', 'maj13', '1P 3M 5P? 7M 9M? (11A) 13M', FAMILY.extended, 'major'),
];

const BY_ID = new Map(CHORD_TYPES.map((type) => [type.id, type]));

export function chordType(id: ChordTypeId): ChordType {
  const type = BY_ID.get(id);
  if (!type) throw new Error(`Unknown chord type: "${id}"`);
  return type;
}
