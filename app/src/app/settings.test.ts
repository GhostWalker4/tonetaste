import { beforeEach, describe, expect, it, vi } from 'vitest';

const audio = vi.hoisted(() => ({ setInstrument: vi.fn(), setVolume: vi.fn() }));
vi.mock('../audio/piano', () => audio);

// The tests run without a browser: a small stand-in for localStorage.
const stored = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => stored.get(key) ?? null,
  setItem: (key: string, value: string) => void stored.set(key, value),
  clear: () => stored.clear(),
});

describe('settings', () => {
  beforeEach(() => {
    vi.resetModules();
    audio.setInstrument.mockClear();
    audio.setVolume.mockClear();
    localStorage.clear();
  });

  it('starts on the piano, and the lever alone does not change the sound', async () => {
    const settings = await import('./settings');
    expect(settings.getSettings()).toEqual(settings.DEFAULT_SETTINGS);
    settings.showInstrument('guitar');
    expect(audio.setInstrument).toHaveBeenLastCalledWith('piano');
  });

  it('follows the lever when the sound is set to «switch», and keeps the choice', async () => {
    const settings = await import('./settings');
    settings.showInstrument('guitar');
    settings.updateSettings({ sound: 'switch', volume: 40 });
    expect(audio.setInstrument).toHaveBeenLastCalledWith('guitar');
    expect(audio.setVolume).toHaveBeenLastCalledWith(40);
    expect(JSON.parse(localStorage.getItem('tonetaste.settings')!)).toMatchObject({ sound: 'switch', volume: 40 });
  });

  it('ignores broken stored values', async () => {
    localStorage.setItem('tonetaste.settings', JSON.stringify({ sound: 'banjo', volume: 900, motion: 'wild' }));
    const settings = await import('./settings');
    expect(settings.getSettings()).toMatchObject({ sound: 'piano', volume: 100, motion: 'system', guides: true });
  });
});
