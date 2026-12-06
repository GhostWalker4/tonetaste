import { describe, expect, it } from 'vitest';
import { NoteTracker, analyze, detect, parseChord, predictChordCompletions } from '../src';
import { k, notes } from './helpers';

interface Expected {
  symbol: string;
  roman?: string;
  inversion?: number | null;
  alt?: string | null;
  omitted?: string[];
  spelled?: string[];
  foreignBass?: boolean;
}

// Spec §14.1. [id, key, notes, expected]
const CASES: [string, string | null, string, Expected][] = [
  ['D1', 'C major', 'C4 E4 G4', { symbol: 'C', roman: 'I', inversion: 0 }],
  ['D2', 'C major', 'E3 G3 C4', { symbol: 'C/E', roman: 'I', inversion: 1 }],
  ['D3', 'C major', 'G3 C4 E4', { symbol: 'C/G', roman: 'I', inversion: 2 }],
  ['D4', 'C major', 'A3 C4 E4', { symbol: 'Am', roman: 'vi', alt: null }],
  ['D5', 'C major', 'C4 E4 G4 A4', { symbol: 'C6', roman: 'I6', alt: 'Am7/C' }],
  ['D6', 'C major', 'A3 C4 E4 G4', { symbol: 'Am7', roman: 'vi7', alt: 'C6/A' }],
  ['D7', 'C major', 'E3 G3 A3 C4', { symbol: 'Am7/E', roman: 'vi7', inversion: 2, alt: 'C6/E' }],
  ['D8', 'G major', 'G3 B3 D4 F#4', { symbol: 'Gmaj7', roman: 'Imaj7' }],
  ['D9', 'C major', 'G3 B3 D4 F4', { symbol: 'G7', roman: 'V7' }],
  ['D10', 'C major', 'F3 G3 B3 D4', { symbol: 'G7/F', roman: 'V7', inversion: 3 }],
  ['D11', 'F major', 'C4 E4 Bb4', { symbol: 'C7', roman: 'V7', omitted: ['5P'], spelled: ['C', 'E', 'Bb'] }],
  ['D12', 'C major', 'D4 F4 A4 C5 E5', { symbol: 'Dm9', roman: 'ii9', alt: null }],
  ['D13', 'C major', 'C3 E4 G4 B4 D5', { symbol: 'Cmaj9', roman: 'Imaj9' }],
  ['D14', 'C major', 'G2 B3 F4 A4', { symbol: 'G9', roman: 'V9', omitted: ['5P'] }],
  ['D15', 'C major', 'C4 D4 G4', { symbol: 'Csus2', roman: 'Isus2', alt: 'Gsus4/C' }],
  ['D16', 'C major', 'G3 C4 D4', { symbol: 'Gsus4', roman: 'Vsus4', alt: 'Csus2/G' }],
  ['D17', 'C major', 'D4 G4 C5', { symbol: 'Gsus4/D', alt: 'Csus2/D' }],
  ['D18', null, 'C4 E4 G#4', { symbol: 'Caug', alt: null, spelled: ['C', 'E', 'G#'] }],
  ['D19', 'C minor', 'B3 D4 F4 Ab4', { symbol: 'Bdim7', roman: 'vii°7', alt: null, spelled: ['B', 'D', 'F', 'Ab'] }],
  ['D20', 'C major', 'B3 D4 F4 A4', { symbol: 'Bm7b5', roman: 'viiø7' }],
  ['D21', null, 'C3 G3', { symbol: 'C5' }],
  ['D23', 'C major', 'F#3 C4 E4 G4', { symbol: 'C/F#', roman: 'I', foreignBass: true }],
  ['D24', 'C major', 'D3 C4 E4 G4', { symbol: 'Cadd9/D', roman: 'Iadd9', inversion: null }],
  ['D25', 'C major', 'C3 C4 E4 G4 C5 E5', { symbol: 'C', roman: 'I' }],
  ['D26', 'F major', 'Bb3 D4 F4', { symbol: 'Bb', roman: 'IV' }],
  ['D27', 'E major', 'G#3 B3 D#4', { symbol: 'G#m', roman: 'iii' }],
  ['D28', 'C minor', 'Eb4 G4 Bb4', { symbol: 'Eb', roman: '♭III' }],
  ['D30', 'C major', 'C4 E4 G4 B4 F#5', { symbol: 'Cmaj7(#11)', roman: 'Imaj7(♯11)' }],
  ['D32', 'C major', 'C4 E4 A4', { symbol: 'Am/C', roman: 'vi', inversion: 1 }],
  ['D33', 'C major', 'D3 G3 C4', { symbol: 'Gsus4/D' }],
  ['E1', 'C major', 'G2 B3 F4 A4 E5', { symbol: 'G13', roman: 'V13', omitted: ['5P'] }],
  ['E2', 'C major', 'D3 F3 C4 E4 G4', { symbol: 'Dm11', roman: 'ii11', omitted: ['5P'] }],
  ['E3', 'C major', 'C3 E3 A3 D4', { symbol: 'C6/9', roman: 'I6/9', omitted: ['5P'] }],
  ['E4', 'C major', 'F3 A3 E4 B4', { symbol: 'Fmaj7(#11)', roman: 'IVmaj7(♯11)' }],
  ['E5', 'C major', 'G2 F3 A3 C4', { symbol: 'Fadd9/G', alt: 'G11' }],
];

describe('§14.1 chord detection', () => {
  it.each(CASES)('%s  [%s]  %s', (_id, keyText, noteText, expected) => {
    const key = k(keyText);
    const result = detect(notes(noteText), key);
    expect(result.kind).toBe('chord');
    if (result.kind !== 'chord') return;
    expect(result.chord.symbol).toBe(expected.symbol);
    if (expected.roman && key) expect(analyze(result.chord, key).roman).toBe(expected.roman);
    if (expected.inversion !== undefined) expect(result.chord.inversion).toBe(expected.inversion);
    if (expected.alt !== undefined) expect(result.alternative?.symbol ?? null).toBe(expected.alt);
    if (expected.omitted) expect(result.chord.omitted).toEqual(expected.omitted);
    if (expected.spelled) expect(result.chord.noteNames).toEqual(expected.spelled);
    if (expected.foreignBass !== undefined) expect(result.chord.foreignBass).toBe(expected.foreignBass);
  });

  it('§15.13: the usual voicings of 11th and 13th chords keep their own name', () => {
    const name = (text: string) => {
      const result = detect(notes(text), k('F major'));
      return result.kind === 'chord' ? result.chord.symbol : result.kind;
    };
    expect(name('C3 G3 Bb3 D4 F4')).toBe('C11');
    expect(name('C3 E3 G3 B3 D4 A4')).toBe('Cmaj13');
  });

  it('D19: vii°7 in minor comes from the harmonic minor', () => {
    const key = k('C minor')!;
    const result = detect(notes('B3 D4 F4 Ab4'), key);
    if (result.kind !== 'chord') throw new Error('expected a chord');
    expect(analyze(result.chord, key).technique).toBe('harmonicMinor');
  });

  it('D21: a fourth with the fifth on top is still a power chord', () => {
    const result = detect(notes('G3 C4'));
    expect(result.kind === 'chord' && result.chord.symbol).toBe('C5/G');
  });

  it('D22: two notes that are not a fifth give an interval', () => {
    const result = detect(notes('C4 E4'));
    expect(result).toMatchObject({ kind: 'interval', interval: 'M3', notes: ['C', 'E'] });
  });

  it('D29: seven pitch classes are too many', () => {
    const result = detect(notes('C4 D4 E4 F4 G4 A4 B4'), k('C major'));
    expect(result.kind).toBe('tooMany');
  });

  it('D31: sustain pedal keeps released notes sounding', () => {
    const tracker = new NoteTracker();
    tracker.setPedalEnabled(true);
    tracker.setPedal(true);
    for (const n of notes('C4 E4 G4')) tracker.noteOn(n);
    for (const n of notes('C4 E4 G4')) tracker.noteOff(n);
    tracker.noteOn(notes('A3')[0]);
    const result = detect(tracker.notes(), k('C major'));
    expect(result.kind === 'chord' && result.chord.symbol).toBe('Am7');
    tracker.setPedal(false);
    expect(tracker.notes()).toEqual(notes('A3'));
  });

  it('pedal is ignored unless enabled; MIDI messages drive the tracker', () => {
    const tracker = new NoteTracker();
    tracker.handleMessage([0xb0, 64, 127]);
    tracker.handleMessage([0x90, 60, 100]);
    tracker.handleMessage([0x90, 60, 0]); // note-on with velocity 0 is a note-off
    expect(tracker.notes()).toEqual([]);
  });

  it('single note and no notes', () => {
    expect(detect([])).toEqual({ kind: 'none' });
    expect(detect(notes('Bb3'), k('F major'))).toMatchObject({ kind: 'note', name: 'Bb' });
    expect(detect([61])).toMatchObject({ kind: 'note', name: 'C#' });
  });

  it('unrecognised clusters report their notes', () => {
    const result = detect(notes('C4 C#4 D4'));
    expect(result.kind).toBe('unrecognized');
  });

  it('parses Spanish and natural language chord expressions gracefully', () => {
    expect(parseChord('mi sus cuatro')).toEqual({ root: 4, type: 'sus4' });
    expect(parseChord('do mayor siete')).toEqual({ root: 0, type: 'maj7' });
    expect(parseChord('fa sostenido menor siete')).toEqual({ root: 6, type: 'm7' });
    expect(parseChord('la menor con bajo en mi')).toEqual({ root: 9, type: 'min', bass: 4 });
    expect(parseChord('sol siete')).toEqual({ root: 7, type: '7' });
    expect(parseChord('si bemol')).toEqual({ root: 10, type: 'maj' });
    expect(predictChordCompletions('mi sus')).toContain('Esus4');
    expect(predictChordCompletions('do m')).toContain('Cm');
  });

  it('§3.6: detection runs in well under 5 ms', () => {
    const key = k('C major');
    const input = notes('G2 B3 F4 A4 E5');
    const start = performance.now();
    for (let i = 0; i < 500; i++) detect(input, key);
    expect((performance.now() - start) / 500).toBeLessThan(5);
  });
});
