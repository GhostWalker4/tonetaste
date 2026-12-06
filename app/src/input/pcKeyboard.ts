/**
 * Computer keyboard as a piano (docs/concepto-sotano.md): A W S E D F T G Y H U J K play one octave
 * plus the next C, and Z / X move an octave down / up. Keys are matched by physical position
 * (`event.code`), so the layout of the keyboard does not matter.
 */

const NOTE_KEYS = ['KeyA', 'KeyW', 'KeyS', 'KeyE', 'KeyD', 'KeyF', 'KeyT', 'KeyG', 'KeyY', 'KeyH', 'KeyU', 'KeyJ', 'KeyK'];

export const DEFAULT_OCTAVE = 4;
/** The octave also sets where the app's chords sound, so it stays inside the five octaves on screen. */
export const MIN_OCTAVE = 2;
export const MAX_OCTAVE = 6;

/** MIDI note for a key code in an octave (C4 = 60), or null when the key is not a piano key. */
export function pcKeyToNote(code: string, octave: number): number | null {
  const index = NOTE_KEYS.indexOf(code);
  return index < 0 ? null : (octave + 1) * 12 + index;
}

/** The letter to print on the piano key that plays `note`, if any. */
export function pcKeyLabel(note: number, octave: number): string | null {
  const index = note - (octave + 1) * 12;
  return index >= 0 && index < NOTE_KEYS.length ? NOTE_KEYS[index].slice(3) : null;
}

export function shiftOctave(octave: number, code: string): number {
  if (code === 'KeyZ') return Math.max(MIN_OCTAVE, octave - 1);
  if (code === 'KeyX') return Math.min(MAX_OCTAVE, octave + 1);
  return octave;
}

export interface PcKeyboardHandlers {
  noteOn(note: number, timeStamp: number): void;
  noteOff(note: number, timeStamp: number): void;
  octaveChanged(octave: number): void;
  /** When it returns false, key presses are ignored (the letters are not a piano everywhere). */
  isActive?(): boolean;
  /** Shared octave, so it can also be changed from outside (the arrows on the on-screen piano). */
  octave?: { current: number };
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** Listens to the computer keyboard. Returns the function that stops listening. */
export function listenPcKeyboard(handlers: PcKeyboardHandlers, target: Window = window): () => void {
  const octaveRef = handlers.octave ?? { current: DEFAULT_OCTAVE };
  // Remember which note each key started, so releasing it after an octave change stops the right one.
  const down = new Map<string, number>();

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
    if (handlers.isActive && !handlers.isActive()) return;
    const shifted = shiftOctave(octaveRef.current, event.code);
    if (shifted !== octaveRef.current) {
      octaveRef.current = shifted;
      handlers.octaveChanged(shifted);
      return;
    }
    const note = pcKeyToNote(event.code, octaveRef.current);
    if (note === null || down.has(event.code)) return;
    down.set(event.code, note);
    handlers.noteOn(note, event.timeStamp);
  };

  const onKeyUp = (event: KeyboardEvent) => {
    const note = down.get(event.code);
    if (note === undefined) return;
    down.delete(event.code);
    handlers.noteOff(note, event.timeStamp);
  };

  // A key released while the window is in the background never sends keyup: let everything go.
  const releaseAll = () => {
    for (const note of down.values()) handlers.noteOff(note, performance.now());
    down.clear();
  };

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', releaseAll);
  return () => {
    releaseAll();
    target.removeEventListener('keydown', onKeyDown);
    target.removeEventListener('keyup', onKeyUp);
    target.removeEventListener('blur', releaseAll);
  };
}
