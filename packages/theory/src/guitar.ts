/**
 * The same chord on a guitar: playable shapes in standard tuning, the easiest first.
 * A shape is playable when one hand can hold it: four fingers at most (a barre counts as one),
 * no more than four frets wide, and no muted string between sounding ones.
 */
import { chordPcs, type Chord } from './chord';
import { mod12 } from './pitch';

/** Open strings, low to high: E2 A2 D3 G3 B3 E4. */
export const STANDARD_TUNING = [40, 45, 50, 55, 59, 64];

export interface GuitarShape {
  /** Fret of each string, low E first: null = not played, 0 = open. */
  frets: (number | null)[];
  /** Sounding notes (MIDI), low to high. */
  notes: number[];
  /** Lowest fretted fret (0 when every sounding string is open). */
  position: number;
  /** Fret held with a barre, if any. */
  barre: number | null;
  fingers: number;
}

export interface GuitarOptions {
  tuning?: number[];
  maxFret?: number;
  /** How many shapes to return, each at a different place of the neck. */
  limit?: number;
}

const WINDOW = 3; // frets between the lowest and the highest finger

/** "x32010"; frets from 10 up are separated with dashes. */
export function shapeLabel(shape: GuitarShape): string {
  const parts = shape.frets.map((fret) => (fret === null ? 'x' : String(fret)));
  return parts.join(parts.some((part) => part.length > 1) ? '-' : '');
}

interface Candidate extends GuitarShape {
  cost: number;
}

function evaluate(frets: (number | null)[], tuning: number[], bassPc: number, required: number[]): Candidate | null {
  const sounding = frets.flatMap((fret, string) => (fret === null ? [] : [string]));
  if (sounding.length < Math.min(4, Math.max(3, required.length))) return null;
  if (sounding[sounding.length - 1] - sounding[0] !== sounding.length - 1) return null; // a muted string inside
  const notes = sounding.map((string) => tuning[string] + (frets[string] as number));
  if (mod12(notes[0]) !== bassPc) return null;
  const sounded = new Set(notes.map(mod12));
  if (required.some((pc) => !sounded.has(pc))) return null;

  const fretted = sounding.filter((string) => (frets[string] as number) > 0);
  const open = sounding.length - fretted.length;
  const low = fretted.length ? Math.min(...fretted.map((s) => frets[s] as number)) : 0;
  const high = fretted.length ? Math.max(...fretted.map((s) => frets[s] as number)) : 0;
  if (high - low > WINDOW) return null;
  if (open > 0 && low > 4) return null; // open strings far up the neck: possible, not idiomatic

  // A barre holds the lowest fret from its first string to the top one; an open string under it cannot ring.
  const atLow = fretted.filter((s) => frets[s] === low);
  const blocked = atLow.length > 0 && sounding.some((s) => s > atLow[0] && frets[s] === 0);
  const barre = atLow.length >= 2 && !blocked ? low : null;
  const fingers = barre !== null ? 1 + fretted.length - atLow.length : fretted.length;
  if (fingers > 4) return null;

  const cost =
    0.6 * low + 1.5 * (frets.length - sounding.length) + 0.5 * fingers + 0.5 * (high - low) + (barre !== null ? 0.8 : 0) - 0.5 * open;
  return { frets, notes, position: low, barre, fingers, cost };
}

/** Playable shapes of a chord, the easiest first and then up the neck. */
export function guitarShapes(chord: Chord, options: GuitarOptions = {}): GuitarShape[] {
  const { tuning = STANDARD_TUNING, maxFret = 12, limit = 4 } = options;
  const pcs = chordPcs(chord);
  const bassPc = mod12(chord.bass ?? chord.root);
  const allowed = new Set([...pcs, bassPc]);
  // Six strings cannot always hold a big chord: the fifth is the note a guitarist drops first.
  const fifth = mod12(chord.root + 7);
  const required = pcs.filter((pc) => !(pcs.length > 4 && pc === fifth));

  const found = new Map<string, Candidate>();
  for (let start = 1; start <= maxFret - WINDOW; start++) {
    const choices = tuning.map((open) => {
      const list: (number | null)[] = [null];
      if (allowed.has(mod12(open))) list.push(0);
      for (let fret = start; fret <= start + WINDOW; fret++) if (allowed.has(mod12(open + fret))) list.push(fret);
      return list;
    });
    const frets: (number | null)[] = [];
    const walk = (string: number) => {
      if (string === tuning.length) {
        const candidate = evaluate([...frets], tuning, bassPc, required);
        if (candidate) found.set(candidate.frets.join(','), candidate);
        return;
      }
      for (const choice of choices[string]) {
        frets[string] = choice;
        walk(string + 1);
      }
      frets.length = string;
    };
    walk(0);
  }

  const sorted = [...found.values()].sort((a, b) => a.cost - b.cost || a.position - b.position);
  const picked: Candidate[] = [];
  for (const candidate of sorted) {
    if (picked.length === limit) break;
    if (picked.every((other) => Math.abs(other.position - candidate.position) >= 2)) picked.push(candidate);
  }
  const [first, ...rest] = picked;
  return (first ? [first, ...rest.sort((a, b) => a.position - b.position)] : []).map(({ cost: _cost, ...shape }) => shape);
}
