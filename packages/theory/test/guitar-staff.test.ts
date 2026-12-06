import { describe, expect, it } from 'vitest';
import { chordPcs, guitarShapes, keySignature, mod12, parseChord, shapeLabel, staffNotes } from '../src';
import { k, notes } from './helpers';

const best = (symbol: string) => shapeLabel(guitarShapes(parseChord(symbol))[0]);

describe('guitar shapes', () => {
  it.each([
    ['C', 'x32010'],
    ['G', '320003'],
    ['D', 'xx0232'],
    ['A', 'x02220'],
    ['E', '022100'],
    ['Am', 'x02210'],
    ['Em', '022000'],
    ['Dm', 'xx0231'],
    ['F', '133211'],
    ['E7', '020100'],
    ['G7', '320001'],
    ['Am7', 'x02010'],
    ['Cmaj7', 'x32000'],
    ['C/G', '332010'],
  ])('the first shape of %s is the one every guitarist learns: %s', (symbol, label) => {
    expect(best(symbol)).toBe(label);
  });

  it.each(['Bm', 'F#m7', 'Bb', 'Ebmaj7', 'C#dim', 'G7sus4', 'Dm7b5', 'Aaug', 'C9', 'Am/E', 'Db'])(
    'every shape of %s is playable and is that chord',
    (symbol) => {
      const chord = parseChord(symbol);
      const pcs = chordPcs(chord);
      const shapes = guitarShapes(chord);
      expect(shapes.length).toBeGreaterThan(0);
      for (const shape of shapes) {
        expect(shape.frets).toHaveLength(6);
        expect(shape.fingers).toBeLessThanOrEqual(4);
        const fretted = shape.frets.filter((f): f is number => f !== null && f > 0);
        if (fretted.length) expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(3);
        // Only chord tones, the right bass, and nothing essential missing (the fifth may go in big chords).
        for (const note of shape.notes) expect(pcs).toContain(mod12(note));
        expect(mod12(shape.notes[0])).toBe(chord.bass ?? chord.root);
        const sounded = new Set(shape.notes.map(mod12));
        const optional = pcs.length > 4 ? mod12(chord.root + 7) : -1;
        for (const pc of pcs) if (pc !== optional) expect(sounded.has(pc)).toBe(true);
      }
    },
  );

  it('offers the chord in several places of the neck, the easiest first', () => {
    const shapes = guitarShapes(parseChord('C'));
    expect(shapes.length).toBeGreaterThan(1);
    expect(new Set(shapes.map((s) => s.position)).size).toBe(shapes.length);
  });

  it('gives the sounding notes low to high', () => {
    expect(guitarShapes(parseChord('E'))[0].notes).toEqual(notes('E2 B2 E3 G#3 B3 E4'));
  });
});

describe('key signature', () => {
  it.each([
    ['C major', null, []],
    ['G major', '#', ['F']],
    ['A major', '#', ['F', 'C', 'G']],
    ['F major', 'b', ['B']],
    ['Eb major', 'b', ['B', 'E', 'A']],
    ['A minor', null, []],
    ['E minor', '#', ['F']],
    ['D dorian', null, []],
    ['E phrygian', null, []],
    ['B minor', '#', ['F', 'C']],
  ])('%s', (key, accidental, letters) => {
    expect(keySignature(k(key))).toEqual({ accidental, letters });
  });

  it('has none without a key', () => {
    expect(keySignature(null)).toEqual({ accidental: null, letters: [] });
  });
});

describe('notes on the staff', () => {
  const C4 = 28;
  it('places notes by letter and octave', () => {
    const staff = staffNotes(notes('C4 E4 G4'), k('C major'));
    expect(staff.map((n) => n.step)).toEqual([C4, C4 + 2, C4 + 4]);
    expect(staff.map((n) => n.accidental)).toEqual([null, null, null]);
  });

  it('does not repeat what the key signature already says', () => {
    const staff = staffNotes(notes('D4 F#4 A4'), k('G major'));
    expect(staff.map((n) => n.accidental)).toEqual([null, null, null]);
  });

  it('marks notes outside the key, naturals included', () => {
    expect(staffNotes(notes('F4'), k('G major'))[0]).toMatchObject({ name: 'F', accidental: 'n' });
    expect(staffNotes(notes('F#4'), k('C major'))[0]).toMatchObject({ name: 'F#', accidental: '#' });
  });

  it('spells the notes the way the chord does', () => {
    const staff = staffNotes(notes('E3 G#3 B3'), k('A minor'), parseChord('E'));
    expect(staff[1]).toMatchObject({ name: 'G#', accidental: '#', step: C4 - 7 + 4 });
  });
});
