import { describe, expect, it } from 'vitest';
import { voiceChord } from '@tonetaste/theory';
import type { Cell } from '../state/types';
import { voiceCells } from './music';

const cell = (root: number, type: string): Cell => ({ chord: { root, type }, origin: 'wheel', beats: 4 }) as Cell;

describe('the tape keeps every chord in its own register (author, 2026-12-05)', () => {
  it('the last chords of a saved progression sound where they sound when clicked', () => {
    // The author's intro: Aadd9 Dm9 Fadd9 Fm9. Led from Dm9, Fadd9 and Fm9 climbed an octave.
    const cells = [cell(9, 'add9'), cell(2, 'm9'), cell(5, 'add9'), cell(5, 'm9')];
    expect(voiceCells(cells)).toEqual(cells.map((c) => voiceChord(c.chord).notes));
  });

  it('a progression played twice sounds the same both times', () => {
    const turn = [cell(0, 'maj7'), cell(5, 'maj7'), cell(11, 'm7b5'), cell(4, '7'), cell(9, 'm7'), cell(2, 'm7'), cell(7, '7')];
    const voicings = voiceCells([...turn, ...turn]);
    // The first chord has nothing before it; from the second on, both turns match note for note.
    expect(voicings.slice(turn.length + 1)).toEqual(voicings.slice(1, turn.length));
    for (const notes of voicings) {
      expect(Math.min(...notes.slice(1))).toBeGreaterThanOrEqual(52);
      expect(notes[0]).toBeLessThan(notes[1]);
    }
  });

  it('the octave control moves the whole tape', () => {
    const cells = [cell(2, 'm9'), cell(5, 'add9')];
    expect(voiceCells(cells, 12)).toEqual(voiceCells(cells).map((v) => v.map((n) => n + 12)));
  });
});
