import { exportMidi, spellChord, voiceChord, type Chord, type Key, type MidiNote } from '@tonetaste/theory';
import { playNotes, silence } from '../audio/piano';
import type { Arpeggio, Cell } from '../state/types';
import { ARP_STEPS, arpeggioNotes, cellHasArp, noteAt } from './arpeggio';

/** ASCII symbol of a chord in a key: "Bb", "Am7/E". */
export const symbolOf = (chord: Chord, key: Key | null | undefined): string => spellChord(chord, key ?? undefined).symbol;

/** The lowest an upper voice goes (spec §11.1). */
const E3 = 52;
const mean = (notes: number[]): number => notes.reduce((sum, n) => sum + n, 0) / notes.length;

/**
 * The upper voices led from the chord before, moved by whole octaves to sit as close as they can to
 * where the chord sounds on its own (spec §11.5, 2026-12-05): leading alone let a progression climb an
 * octave over a few chords, so the tape sounded higher than the same cell clicked.
 */
function anchoredUpper(chord: Chord, previous: number[] | undefined): number[] {
  const { bass, upper: home } = voiceChord(chord);
  if (!previous?.length || home.length === 0) return home;
  const led = voiceChord(chord, previous).upper;
  // Within a tritone of the chord's own register, the smooth leading stays as it is.
  const near = (voices: number[]) => Math.abs(mean(voices) - mean(home)) <= 6;
  if (near(led)) return led;
  // Otherwise the same voices an octave away, if that lands near and above the bass; or the chord alone.
  const fits = (voices: number[]) => near(voices) && voices[0] > bass && voices[0] >= E3;
  return [led.map((n) => n - 12), led.map((n) => n + 12)].find(fits) ?? home;
}

/**
 * The notes each cell plays (spec §11): the player's own voicing when the chord was played,
 * otherwise the engine's, led smoothly from the cell before but kept in the chord's own register.
 */
export function voiceCells(cells: Cell[], shift = 0): number[][] {
  let previous: number[] | undefined;
  return cells.map((cell) => {
    if (cell.voicing?.length) {
      previous = cell.voicing.map((n) => n - shift);
      return cell.voicing;
    }
    const { bass } = voiceChord(cell.chord);
    const upper = anchoredUpper(cell.chord, previous);
    previous = upper;
    // The bass stays under the upper voices (spec §11.3).
    let low = bass;
    while (upper.length && low >= Math.min(...upper)) low -= 12;
    return [low, ...upper].map((n) => n + shift);
  });
}

/** Semitones the app's chords move for an octave of the octave control (4 is the engine's own register). */
export const octaveShift = (octave: number): number => (octave - 4) * 12;

/** Some cells and the arpeggio saved with them: a part of a song, or the tape. */
export interface Part {
  cells: Cell[];
  arpeggio?: Arpeggio;
}

/**
 * Builds the .mid file of some parts (spec §13) and hands it to the browser as a download: the chords
 * in one track and, when any part keeps an arpeggio, the arpeggio in a second one.
 */
export function downloadMidi(options: {
  parts: Part[];
  key: Key | null;
  bpm: number;
  projectName: string;
  trackName: string;
  arpTrackName: string;
  fileName: string;
  /** The octave control, in semitones (the file sounds where the tape sounded). */
  shift?: number;
}): void {
  const cells = options.parts.flatMap((part) => part.cells);
  const voicings = voiceCells(cells, options.shift);
  const arpNotes: MidiNote[] = [];
  let first = 0;
  let offset = 0;
  for (const part of options.parts) {
    const own = voicings.slice(first, first + part.cells.length);
    if (part.arpeggio) arpNotes.push(...arpeggioNotes(part.cells, own, part.arpeggio, offset));
    first += part.cells.length;
    offset += part.cells.reduce((sum, cell) => sum + cell.beats, 0);
  }
  const bytes = exportMidi({
    name: options.projectName,
    bpm: options.bpm,
    trackName: options.trackName,
    cells: cells.map((cell, i) => ({
      notes: voicings[i],
      beats: cell.beats,
      label: symbolOf(cell.chord, options.key),
    })),
    arpeggio: { trackName: options.arpTrackName, notes: arpNotes },
  });
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'audio/midi' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = options.fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Plays cells one after another at a tempo. `onStep` gets the index and the notes of each cell
 * (and -1 when it ends or is stopped). Returns the function that stops it.
 */
export function playCells(
  cells: Cell[],
  bpm: number,
  onStep: (index: number, notes: number[]) => void,
  /** Asked at the end of the tape: true starts it again. */
  loop: () => boolean = () => false,
  /** The octave control, in semitones. */
  shift = 0,
  /** The part's saved arpeggio: it sounds over the cells whose lamp is on. */
  arpeggio?: Arpeggio,
): () => void {
  const voicings = voiceCells(cells, shift);
  const beat = 60 / bpm;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let arpTimers: ReturnType<typeof setTimeout>[] = [];
  let stopped = false;

  /** The arpeggio over one cell: an eighth per step, the pattern starting again on each chord. */
  const arpOver = (index: number) => {
    const voicing = voicings[index];
    if (!arpeggio || !cellHasArp(cells[index]) || voicing.length === 0) return;
    const eighth = beat / 2;
    arpTimers = Array.from({ length: cells[index].beats * 2 }, (_, k) => k)
      .filter((k) => !arpeggio.muted[k % ARP_STEPS])
      .map((k) =>
        setTimeout(() => playNotes([noteAt(arpeggio.pattern, k % ARP_STEPS, voicing, arpeggio.octave)], eighth * 1.6, 0.72), k * eighth * 1000),
      );
  };

  const step = (index: number) => {
    if (stopped) return;
    if (index >= cells.length && loop()) index = 0;
    if (index >= cells.length) {
      stopped = true;
      onStep(-1, []);
      return;
    }
    const seconds = cells[index].beats * beat;
    playNotes(voicings[index], seconds * 0.95);
    arpOver(index);
    onStep(index, voicings[index]);
    timer = setTimeout(() => step(index + 1), seconds * 1000);
  };
  step(0);

  return () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    arpTimers.forEach(clearTimeout);
    silence();
    onStep(-1, []);
  };
}
