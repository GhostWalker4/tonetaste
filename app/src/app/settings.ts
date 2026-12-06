/**
 * The player's own settings (author, 2026-12-05), kept in this browser: which instrument sounds, how loud,
 * whether the interface moves, and whether Don Tempo's guide opens by itself the first time.
 * By default the piano always sounds, even with the guitar neck on screen.
 */
import { useSyncExternalStore } from 'react';
import { setInstrument, setVolume, type Instrument } from '../audio/piano';

/** `switch`: the piano/guitar lever on station 1 also changes the sound. */
export type SoundChoice = Instrument | 'switch';

export interface Settings {
  sound: SoundChoice;
  /** 0–100. */
  volume: number;
  /** `system` follows the operating system's «reduce motion». */
  motion: 'system' | 'reduced';
  /** Don Tempo's guide opens by itself the first time a station is entered. */
  guides: boolean;
}

export const DEFAULT_SETTINGS: Settings = { sound: 'piano', volume: 80, motion: 'system', guides: true };

const STORAGE_KEY = 'tonetaste.settings';

function load(): Settings {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Settings>;
    const settings = { ...DEFAULT_SETTINGS, ...stored };
    if (!['piano', 'guitar', 'switch'].includes(settings.sound)) settings.sound = DEFAULT_SETTINGS.sound;
    if (!['system', 'reduced'].includes(settings.motion)) settings.motion = DEFAULT_SETTINGS.motion;
    settings.volume = Number.isFinite(settings.volume) ? Math.min(100, Math.max(0, Math.round(settings.volume))) : DEFAULT_SETTINGS.volume;
    settings.guides = settings.guides !== false;
    return settings;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

let current = load();
const listeners = new Set<() => void>();

/** The instrument the station 1 lever shows (not saved: the screen opens on the piano). */
let shown: Instrument = 'piano';

function apply(): void {
  setInstrument(current.sound === 'switch' ? shown : current.sound);
  setVolume(current.volume);
  if (typeof document !== 'undefined') document.documentElement.classList.toggle('reducir', current.motion === 'reduced');
}
apply();

export const getSettings = (): Settings => current;

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Not being able to remember a setting is not worth an error.
  }
  apply();
  listeners.forEach((listener) => listener());
}

export function useSettings(): Settings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSettings,
  );
}

export const shownInstrument = (): Instrument => shown;

/** The lever on station 1 moved: the sound follows it only when the settings say so. */
export function showInstrument(next: Instrument): void {
  shown = next;
  apply();
}

/** True when the interface should not move: the player's setting or the operating system's. */
export function reducedMotion(): boolean {
  return current.motion === 'reduced' || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
