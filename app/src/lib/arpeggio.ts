import type { MidiNote } from '@tonetaste/theory';
import type { Arpeggio, Cell } from '../state/types';

/** Eight eighth-note steps: one 4/4 bar. */
export const ARP_STEPS = 8;

/**
 * The notes an arpeggio walks over: the chord's notes in the voicing's order (bass, then the upper
 * voices), stacked close from the lowest one, plus that stack again an octave higher. Stacking close
 * keeps the arpeggio where its octave says: moving the spread voicing whole carried the gap between the
 * bass and the upper voices, so «octave 4» sounded in 5 and 6.
 * The lowest note lands within a tritone of the octave's C (C4 = 60 is octave 4: F♯3 to F4). Placing it
 * always above that C put a bass of B nearly an octave over one of C: Cmaj7/B climbed to G6 (author,
 * 2026-12-05).
 */
export function arpPool(voicing: number[], octave: number): number[] {
  const pcs = [...new Set([...voicing].sort((a, b) => a - b).map((n) => ((n % 12) + 12) % 12))];
  if (pcs.length === 0) return [];
  const stack = [(octave + 1) * 12 + (pcs[0] > 5 ? pcs[0] - 12 : pcs[0])];
  for (const pc of pcs.slice(1)) {
    const last = stack[stack.length - 1];
    stack.push(last + (((pc - last) % 12) + 12) % 12);
  }
  return [...stack, ...stack.slice(1).map((n) => n + 12)];
}

/** The note of step `step`: the same position in any chord, so a pattern follows the progression. */
export const noteAt = (pattern: number[], step: number, voicing: number[], octave: number): number => {
  const pool = arpPool(voicing, octave);
  return pool[pattern[step % pattern.length] % pool.length];
};

/** True when the part's arpeggio sounds over this cell (its lamp is on). */
export const cellHasArp = (cell: Cell | undefined): boolean => !!cell && cell.arp !== false;

/**
 * Every note a saved arpeggio plays over some cells, in beats from `offset`: an eighth per step, the
 * pattern starting again at each cell, nothing over cells whose lamp is off or on muted steps.
 * `voicings` are the notes each cell plays (voiceCells).
 */
export function arpeggioNotes(cells: Cell[], voicings: number[][], arpeggio: Arpeggio, offset = 0): MidiNote[] {
  const notes: MidiNote[] = [];
  let start = offset;
  cells.forEach((cell, index) => {
    const voicing = voicings[index] ?? [];
    if (cellHasArp(cell) && voicing.length > 0) {
      for (let eighth = 0; eighth < cell.beats * 2; eighth++) {
        const step = eighth % ARP_STEPS;
        if (arpeggio.muted[step]) continue;
        notes.push({ start: start + eighth / 2, beats: 0.5, note: noteAt(arpeggio.pattern, step, voicing, arpeggio.octave) });
      }
    }
    start += cell.beats;
  });
  return notes;
}
