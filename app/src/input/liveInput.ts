import { NoteTracker, detect, type DetectedChord, type Detection, type Key } from '@tonetaste/theory';
import { MidiInput, type MidiState } from './midi';
import { DEFAULT_OCTAVE, MAX_OCTAVE, MIN_OCTAVE, listenPcKeyboard } from './pcKeyboard';

/** Letting go of a whole chord takes less than this. */
const RELEASE_WINDOW_MS = 150;

export interface LiveSnapshot {
  /** MIDI notes that count as sounding, low to high. */
  notes: number[];
  detection: Detection;
  /** The last chord named; stays on screen, dimmed, when nothing sounds (spec §3.3). */
  lastChord: DetectedChord | null;
  key: Key | undefined;
  pedalEnabled: boolean;
  midi: MidiState;
  /** Octave of the computer keyboard. */
  octave: number;
  /** `performance.now()`-based time of the input event that produced this snapshot. */
  eventTime: number;
}

/** Raw events, for whoever makes the sound. */
export interface LiveListeners {
  noteOn?(note: number, velocity: number): void;
  noteOff?(note: number): void;
  /** The physical sustain pedal (CC64), whether or not it counts for detection. */
  pedal?(down: boolean): void;
}

/**
 * Live input (hito 2): merges Web MIDI, the computer keyboard and the on-screen piano into one set of
 * sounding notes, and names it on every change. Detection runs synchronously inside the input event,
 * so the chord reaches the screen in the same frame (spec §3.6: under 50 ms).
 */
export class LiveInput {
  private tracker = new NoteTracker();
  private listeners = new Set<() => void>();
  private midi: MidiInput;
  private stopKeyboard: (() => void) | null = null;
  private snapshot: LiveSnapshot;
  /** The chord that was sounding when the player started letting go, and when. */
  private release: { chord: DetectedChord; time: number } | null = null;
  /** False while the letter keys must not play notes (for example, walking the basement stair). */
  pcKeyboardActive = true;
  /** Hooks for sound. */
  hooks: LiveListeners = {};
  private octave = { current: DEFAULT_OCTAVE };

  constructor() {
    this.midi = new MidiInput(
      (data, timeStamp) => this.midiMessage(data, timeStamp),
      (midi) => this.publish({ midi }),
    );
    this.snapshot = {
      notes: [],
      detection: { kind: 'none' },
      lastChord: null,
      key: undefined,
      pedalEnabled: false,
      midi: this.midi.getState(),
      octave: DEFAULT_OCTAVE,
      eventTime: 0,
    };
  }

  /** Starts listening. Returns the function that stops everything. */
  start(): () => void {
    this.stopKeyboard = listenPcKeyboard({
      noteOn: (note, timeStamp) => this.noteOn(note, timeStamp),
      noteOff: (note, timeStamp) => this.noteOff(note, timeStamp),
      octaveChanged: (octave) => this.publish({ octave }),
      isActive: () => this.pcKeyboardActive,
      octave: this.octave,
    });
    void this.midi.connectIfAllowed();
    return () => {
      this.stopKeyboard?.();
      this.stopKeyboard = null;
      this.midi.dispose();
    };
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): LiveSnapshot => this.snapshot;

  /** Moves the computer keyboard an octave up or down (the arrows on the on-screen piano). */
  shiftOctave(delta: number) {
    const next = Math.min(MAX_OCTAVE, Math.max(MIN_OCTAVE, this.octave.current + delta));
    if (next === this.octave.current) return;
    this.octave.current = next;
    this.publish({ octave: next });
  }

  connectMidi(): Promise<void> {
    return this.midi.connect();
  }

  /** A raw MIDI message: note-on, note-off (or note-on with velocity 0) and CC64. */
  midiMessage(data: ArrayLike<number>, timeStamp = performance.now()) {
    const status = data[0] & 0xf0;
    if (status === 0x90 && data[2] > 0) this.hooks.noteOn?.(data[1], data[2] / 127);
    else if (status === 0x80 || status === 0x90) this.hooks.noteOff?.(data[1]);
    else if (status === 0xb0 && data[1] === 64) this.hooks.pedal?.(data[2] >= 64);
    if (this.tracker.handleMessage(data)) this.update(timeStamp);
  }

  noteOn(note: number, timeStamp = performance.now(), velocity = 0.8) {
    this.hooks.noteOn?.(note, velocity);
    this.tracker.noteOn(note);
    this.update(timeStamp);
  }

  noteOff(note: number, timeStamp = performance.now()) {
    this.hooks.noteOff?.(note);
    this.tracker.noteOff(note);
    this.update(timeStamp);
  }

  setKey(key: Key | undefined) {
    // The remembered chord was spelled for the old key; drop it instead of showing a stale name.
    this.snapshot = { ...this.snapshot, key, lastChord: null };
    this.update(performance.now());
  }

  setPedalEnabled(enabled: boolean) {
    this.tracker.setPedalEnabled(enabled);
    this.snapshot = { ...this.snapshot, pedalEnabled: enabled };
    this.update(performance.now());
  }

  private update(eventTime: number) {
    const notes = this.tracker.notes();
    const detection = detect(notes, this.snapshot.key);
    const previous = this.snapshot;
    let lastChord = previous.lastChord;

    // Fingers never leave the keys at the same instant. When a chord is let go, the partial chords
    // that flash by on the way to silence must not replace it as "the last chord".
    if (notes.length > previous.notes.length) this.release = null;
    else if (notes.length < previous.notes.length && !this.release && previous.detection.kind === 'chord') {
      this.release = { chord: previous.detection.chord, time: eventTime };
    }
    if (detection.kind === 'chord') lastChord = detection.chord;
    if (notes.length === 0 && this.release) {
      if (eventTime - this.release.time <= RELEASE_WINDOW_MS) lastChord = this.release.chord;
      this.release = null;
    }
    this.publish({ notes, detection, lastChord, eventTime });
  }

  private publish(patch: Partial<LiveSnapshot>) {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener();
  }
}
