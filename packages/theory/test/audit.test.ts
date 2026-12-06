import { describe, expect, it } from 'vitest';
import { CHORD_TYPES, chordType, detect, guitarShapes, mod12, parseChord, sameChord, voiceChord } from '../src';
import { notes } from './helpers';

/**
 * Whole-vocabulary checks (2026-11-17): what the app plays and lights must be the chord it names.
 * Every chord type, five roots, three previous chords.
 */
const ROOTS = ['C', 'F#', 'Bb', 'E', 'Ab'];
const PREVIOUS = [undefined, notes('C4 E4 G4'), notes('B3 D4 G4')];
const every = CHORD_TYPES.flatMap((type) => ROOTS.map((root) => parseChord(root + type.suffix)));
const tones = (chord: ReturnType<typeof parseChord>, which: 'voiced' | 'required') =>
  chordType(chord.type)
    .tones.filter((tone) => tone[which])
    .map((tone) => mod12(chord.root + tone.semitones));

describe('every chord of the vocabulary', () => {
  it('is voiced without doubled notes on top, and the detector names it back', () => {
    for (const chord of every) {
      for (const previous of PREVIOUS) {
        const v = voiceChord(chord, previous);
        const where = `${chord.root}:${chord.type} → ${v.notes}`;
        const upper = v.upper.map((n) => n % 12);
        expect(new Set(upper).size, where).toBe(upper.length);
        expect(v.notes.every((n) => tones(chord, 'voiced').includes(n % 12)), where).toBe(true);
        const found = detect(v.notes);
        expect(found.kind, where).toBe('chord');
        if (found.kind !== 'chord') continue;
        const named = [found.chord, found.alternative, ...found.candidates].some((c) => c && sameChord(c, chord));
        expect(named, where).toBe(true);
      }
    }
  });

  it('every guitar shape has only chord tones, every required one, and the root in the bass', () => {
    for (const chord of every) {
      for (const shape of guitarShapes(chord)) {
        const where = `${chord.root}:${chord.type} → ${shape.notes}`;
        const sounding = shape.notes.map((n) => n % 12);
        expect(sounding.every((pc) => tones(chord, 'voiced').includes(pc)), where).toBe(true);
        expect(tones(chord, 'required').every((pc) => sounding.includes(pc)), where).toBe(true);
        expect(sounding[0], where).toBe(chord.root);
      }
    }
  });
});
