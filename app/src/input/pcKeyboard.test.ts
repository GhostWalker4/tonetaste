import { describe, expect, it } from 'vitest';
import { MAX_OCTAVE, MIN_OCTAVE, pcKeyLabel, pcKeyToNote, shiftOctave } from './pcKeyboard';

describe('computer keyboard as a piano', () => {
  it('maps A W S E D F T G Y H U J K to C…C, chromatically', () => {
    const codes = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK'];
    expect(codes.map((code) => pcKeyToNote(code, 4))).toEqual([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72]);
    expect(pcKeyToNote('KeyA', 3)).toBe(48);
    expect(pcKeyToNote('KeyQ', 4)).toBeNull();
  });

  it('Z and X move an octave, inside the limits', () => {
    expect(shiftOctave(4, 'KeyZ')).toBe(3);
    expect(shiftOctave(4, 'KeyX')).toBe(5);
    expect(shiftOctave(MIN_OCTAVE, 'KeyZ')).toBe(MIN_OCTAVE);
    expect(shiftOctave(MAX_OCTAVE, 'KeyX')).toBe(MAX_OCTAVE);
    expect(shiftOctave(4, 'KeyA')).toBe(4);
  });

  it('labels the piano keys with their letter', () => {
    expect(pcKeyLabel(60, 4)).toBe('A');
    expect(pcKeyLabel(61, 4)).toBe('W');
    expect(pcKeyLabel(72, 4)).toBe('K');
    expect(pcKeyLabel(73, 4)).toBeNull();
    expect(pcKeyLabel(59, 4)).toBeNull();
  });
});
