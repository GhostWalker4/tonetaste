/**
 * The app's own sound: a sampled piano, or a sampled guitar, through Tone.js (docs/decisiones.md).
 * Piano: Salamander Grand Piano by Alexander Holm, CC BY 3.0, in public/audio/salamander.
 * Guitar: steel-string acoustic from the University of Iowa Musical Instrument Samples, as edited in
 * nbrosowsky/tonejs-instruments (CC BY 3.0), in public/audio/guitarra. Both are kept in the app so it works offline.
 * Which one sounds is a setting (app/settings.ts): the piano by default, the guitar, or what the lever on
 * station 1 shows (author, 2026-12-05).
 * Tone.js is loaded on demand, and audio only starts after a user gesture (browser rule).
 */
import type { Sampler } from 'tone';
import { asset } from '../lib/asset';

export type Instrument = 'piano' | 'guitar';

type ToneModule = typeof import('tone');
let tone: ToneModule | null = null;
const samplers: Partial<Record<Instrument, Sampler>> = {};
const loadingBy: Partial<Record<Instrument, Promise<void>>> = {};
let instrument: Instrument = 'piano';
/** The sampler that sounds: the chosen one, or the piano while the guitar is still loading. */
let sampler: Sampler | null = null;
let ready = false;
/** Notes of the last chord played by `playNotes`, still held. */
let heldChord: number[] = [];

const sounding = new Set<number>();
const waitingForPedal = new Set<number>();
let sustain = false;
const levelListeners = new Set<(level: number) => void>();

function pianoUrls(): Record<string, string> {
  const urls: Record<string, string> = { C6: 'C6.mp3' };
  for (const octave of [2, 3, 4, 5]) {
    for (const [note, file] of [['C', 'C'], ['D#', 'Ds'], ['F#', 'Fs'], ['A', 'A']]) {
      urls[`${note}${octave}`] = `${file}${octave}.mp3`;
    }
  }
  return urls;
}

/** A note every minor third over the guitar's range, E2 to D5 (pitches checked one by one, 2026-12-05). */
function guitarUrls(): Record<string, string> {
  const urls: Record<string, string> = { D5: 'D5.mp3' };
  for (const octave of [2, 3, 4]) {
    for (const [note, file] of [['E', 'E'], ['G', 'G'], ['A#', 'As'], ['C#', 'Cs']]) {
      const at = note === 'C#' ? octave + 1 : octave;
      urls[`${note}${at}`] = `${file}${at}.mp3`;
    }
  }
  return urls;
}

const SOURCES: Record<Instrument, { folder: string; urls: () => Record<string, string>; release: number; volume: number }> = {
  piano: { folder: 'salamander', urls: pianoUrls, release: 1.4, volume: -6 },
  guitar: { folder: 'guitarra', urls: guitarUrls, release: 0.9, volume: -4 },
};

/** A hand strums a guitar slower than it rolls a chord on the piano. */
const STRUM: Record<Instrument, number> = { piano: 0.012, guitar: 0.028 };

/**
 * Cuts the near-silence before a sample's attack (5–13 ms in these files), keeping 1 ms before it:
 * every live note sounds that much sooner after its key.
 */
function trimStart(buffer: import('tone').ToneAudioBuffer): import('tone').ToneAudioBuffer {
  const data = buffer.getChannelData(0);
  let peak = 0;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
  const onset = data.findIndex((x) => Math.abs(x) > peak * 0.01);
  const start = Math.max(0, onset / buffer.sampleRate - 0.001);
  return start > 0 ? buffer.slice(start) : buffer;
}

function load(which: Instrument): Promise<void> {
  loadingBy[which] ??= (async () => {
    if (!tone) {
      tone = await import('tone');
      setVolume(volume);
    }
    // Not awaited: without a real gesture the browser never resolves it, and the samples can load meanwhile.
    void tone.start();
    const source = SOURCES[which];
    const files = Object.entries(source.urls());
    const buffers = await Promise.all(files.map(([, file]) => tone!.ToneAudioBuffer.fromUrl(asset(`audio/${source.folder}/${file}`))));
    const urls = Object.fromEntries(files.map(([note], i) => [note, trimStart(buffers[i])]));
    const loaded = new tone.Sampler({ urls, release: source.release }).toDestination();
    loaded.volume.value = source.volume;
    samplers[which] = loaded;
    pick();
  })().catch((error) => {
    delete loadingBy[which]; // allow another try on the next gesture
    throw error;
  });
  return loadingBy[which];
}

/** Points the sound at the chosen instrument once it has loaded; until then the piano stands in. */
function pick(): void {
  const next = samplers[instrument] ?? samplers.piano ?? null;
  if (next !== sampler) sampler?.releaseAll();
  sampler = next;
  ready = sampler !== null;
}

/** Loads the chosen instrument. Call it from a click or a key press, or the browser will keep audio muted. */
export function ensurePiano(): Promise<void> {
  return load(instrument);
}

export const getInstrument = (): Instrument => instrument;

/** From now on everything sounds on this instrument (loaded at once if the audio is already running). */
export function setInstrument(next: Instrument): void {
  if (next === instrument) return;
  instrument = next;
  heldChord = [];
  pick();
  // Before the first gesture nothing loads: `ensurePiano` will load the chosen instrument then.
  if (tone) void load(next).catch(() => undefined);
}

let volume = 80;

/** The master volume, 0–100 (a setting). */
export function setVolume(percent: number): void {
  volume = percent;
  if (tone) tone.getDestination().volume.value = percent <= 0 ? -Infinity : 20 * Math.log10(percent / 100);
}

export const isPianoReady = (): boolean => ready;

/** True once the browser lets audio out. Until then, every gesture should call `ensurePiano` again. */
export function isAudioRunning(): boolean {
  return tone?.getContext().state === 'running';
}

/** Asks the browser again to let audio out; only works inside a click or a key press. */
export function resumeAudio(): void {
  if (tone && !isAudioRunning()) void tone.start();
}

const noteName = (midi: number) => tone!.Frequency(midi, 'midi').toNote();
const kick = (level: number) => levelListeners.forEach((listener) => listener(level));

/** Something to move the VU meter with: called with 0–1 every time a note starts. */
export function onLevel(listener: (level: number) => void): () => void {
  levelListeners.add(listener);
  return () => levelListeners.delete(listener);
}


/**
 * Plays a chord (or a single note) for a fixed time, slightly strummed like a hand would.
 * A new chord lifts the hand from the previous one, so two chords never blur into one sound.
 * Single notes (strums, arpeggios) leave it alone, and so do keys held on the player's keyboard.
 */
export function playNotes(midis: number[], seconds = 1.6, velocity = 0.75): void {
  kick(velocity);
  if (!ready || !sampler || !tone) return;
  const now = tone.now();
  if (midis.length > 1) {
    const lift = heldChord.filter((midi) => !sounding.has(midi));
    if (lift.length) sampler.triggerRelease(lift.map(noteName), now);
    heldChord = [...midis];
  }
  midis.forEach((midi, i) => sampler!.triggerAttackRelease(noteName(midi), seconds, now + i * STRUM[instrument], velocity));
}

/** A key goes down (live playing). */
export function attack(midi: number, velocity = 0.8): void {
  kick(velocity);
  waitingForPedal.delete(midi);
  sounding.add(midi);
  // `immediate()`, not the default `now()`: Tone.js schedules 100 ms ahead (its lookAhead), which a
  // player hears as lag between the key and the sound. Live notes go out at once.
  if (ready && sampler && tone) sampler.triggerAttack(noteName(midi), tone.immediate(), velocity);
}

/** A key comes up. With the sustain pedal down the note keeps ringing until the pedal is lifted. */
export function release(midi: number): void {
  if (!sounding.has(midi)) return;
  if (sustain) {
    waitingForPedal.add(midi);
    return;
  }
  sounding.delete(midi);
  if (ready && sampler && tone) sampler.triggerRelease(noteName(midi), tone.immediate());
}

export function setSustain(down: boolean): void {
  sustain = down;
  if (down) return;
  for (const midi of waitingForPedal) {
    sounding.delete(midi);
    if (ready && sampler && tone) sampler.triggerRelease(noteName(midi), tone.immediate());
  }
  waitingForPedal.clear();
}

/** Stops everything that was scheduled or is ringing. */
export function silence(): void {
  sounding.clear();
  waitingForPedal.clear();
  heldChord = [];
  for (const each of Object.values(samplers)) each?.releaseAll();
}
