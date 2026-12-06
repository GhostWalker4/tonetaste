import { parseChord } from '@tonetaste/theory';
import { describe, expect, it } from 'vitest';
import type { Cell } from '../state/types';
import { arpPool, arpeggioNotes, noteAt } from './arpeggio';

const cell = (symbol: string, extra: Partial<Cell> = {}): Cell => ({ chord: parseChord(symbol), origin: 'wheel', beats: 4, ...extra });
const C = [60, 64, 67];
const Am = [57, 60, 64];
const arp = { pattern: [0, 1, 2, 3, 4, 3, 2, 1], muted: Array(8).fill(false), octave: 4 };

describe('saved arpeggio notes', () => {
  it('the pool is the voicing plus its upper notes an octave higher, in the chosen octave', () => {
    expect(arpPool(C, 4)).toEqual([60, 64, 67, 76, 79]);
    expect(arpPool(C, 5)).toEqual([72, 76, 79, 88, 91]);
    expect(noteAt(arp.pattern, 4, C, 4)).toBe(79);
  });

  it('a spread voicing is stacked close, so octave 4 sounds in octave 4 (author, 2026-12-05)', () => {
    // Dm9 voiced D3 · F4 A4 C5 E5: before, the gap from the bass moved along and the steps reached C7.
    expect(arpPool([50, 65, 69, 72, 76], 4)).toEqual([62, 65, 69, 72, 76, 77, 81, 84, 88]);
  });

  it('eight eighths over each lit bar, the pattern starting again on every chord', () => {
    const notes = arpeggioNotes([cell('C'), cell('Am')], [C, Am], arp);
    expect(notes).toHaveLength(16);
    expect(notes.slice(0, 3)).toEqual([
      { start: 0, beats: 0.5, note: 60 },
      { start: 0.5, beats: 0.5, note: 64 },
      { start: 1, beats: 0.5, note: 67 },
    ]);
    // Am voiced A3 C4 E4 stays near C4: A3 C4 E4.
    expect(notes[8]).toEqual({ start: 4, beats: 0.5, note: 57 });
  });

  it('a bass late in the octave goes under its C, not nearly an octave over it (author, 2026-12-05)', () => {
    // Cmaj7/B voiced B2 · C4 E4 G4: it started on B4 and its steps climbed to G6.
    expect(arpPool([47, 60, 64, 67], 4)).toEqual([59, 60, 64, 67, 72, 76, 79]);
    expect(arpPool([55, 59, 62], 4)).toEqual([55, 59, 62, 71, 74]); // G: G3 B3 D4
    expect(arpPool([53, 57, 60], 4)).toEqual([65, 69, 72, 81, 84]); // F: F4 A4 C5
  });

  it('a lamp switched off leaves its chord without arpeggio (a chorus with it only in bars 5–8)', () => {
    const cells = Array.from({ length: 8 }, (_, i) => cell('C', i < 4 ? { arp: false } : {}));
    const notes = arpeggioNotes(cells, cells.map(() => C), arp);
    expect(notes).toHaveLength(32);
    expect(notes[0].start).toBe(16);
  });

  it('muted steps are silent, and an offset places the part inside the whole song', () => {
    const muted = [false, true, false, true, false, true, false, true];
    const notes = arpeggioNotes([cell('C')], [C], { ...arp, muted }, 8);
    expect(notes.map((n) => n.start)).toEqual([8, 9, 10, 11]);
  });

  it('a two-beat cell plays four steps', () => {
    expect(arpeggioNotes([cell('C', { beats: 2 })], [C], arp)).toHaveLength(4);
  });
});
