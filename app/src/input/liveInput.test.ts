import { parseKey } from '@tonetaste/theory';
import { describe, expect, it } from 'vitest';
import { LiveInput } from './liveInput';

const symbol = (input: LiveInput) => {
  const { detection } = input.getSnapshot();
  return detection.kind === 'chord' ? detection.chord.symbol : detection.kind;
};

describe('live input', () => {
  it('names the chord on every change and notifies listeners', () => {
    const input = new LiveInput();
    let calls = 0;
    input.subscribe(() => calls++);
    input.setKey(parseKey('C major'));
    [60, 64, 67].forEach((note, i) => input.noteOn(note, 100 + i));
    expect(symbol(input)).toBe('C');
    input.noteOn(69, 110);
    expect(symbol(input)).toBe('C6');
    expect(calls).toBe(5);
    expect(input.getSnapshot().eventTime).toBe(110);
  });

  it('keeps the chord that was let go, not the fragments of its release (spec §3.3)', () => {
    const input = new LiveInput();
    [60, 64, 67, 69].forEach((note) => input.noteOn(note, 0));
    [69, 60, 64, 67].forEach((note, i) => input.noteOff(note, 1000 + i * 10));
    expect(input.getSnapshot().notes).toEqual([]);
    expect(symbol(input)).toBe('none');
    expect(input.getSnapshot().lastChord?.symbol).toBe('C6');
  });

  it('reports a browser without Web MIDI (Safari) instead of failing', async () => {
    // The test runtime has no Web MIDI either, exactly like Safari.
    const input = new LiveInput();
    expect(input.getSnapshot().midi).toEqual({ status: 'unsupported', devices: [] });
    await input.connectMidi();
    expect(input.getSnapshot().midi.status).toBe('unsupported');
  });

  it('a slow change of chord is a real change', () => {
    const input = new LiveInput();
    [60, 64, 67, 69].forEach((note) => input.noteOn(note, 0));
    input.noteOff(69, 1000);
    [60, 64, 67].forEach((note) => input.noteOff(note, 3000));
    expect(input.getSnapshot().lastChord?.symbol).toBe('C');
  });

  it('the pedal only counts when its button is on (spec §3.1)', () => {
    const input = new LiveInput();
    const midi = (bytes: number[]) => input.midiMessage(bytes, 0);
    const pedal: boolean[] = [];
    input.hooks = { pedal: (down) => pedal.push(down) };
    input.setPedalEnabled(true);
    midi([0xb0, 64, 127]);
    [60, 64, 67].forEach((note) => input.noteOn(note, 0));
    [60, 64, 67].forEach((note) => input.noteOff(note, 10));
    input.noteOn(57, 20);
    expect(symbol(input)).toBe('Am7');
    expect(pedal).toEqual([true]);
    input.setPedalEnabled(false);
    expect(symbol(input)).toBe('note');
  });
});
