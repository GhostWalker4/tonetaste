import { useSyncExternalStore } from 'react';
import { attack, ensurePiano, isAudioRunning, release, resumeAudio, setSustain } from '../audio/piano';
import { initialLang, translate } from '../i18n';
import { LiveInput, type LiveSnapshot } from '../input/liveInput';
import { flushState, loadState, saveState } from '../state/persist';
import { AppStore, initialState, type AppState } from '../state/store';

/** A chord enters the history after staying put this long (spec §3.6). */
const STABLE_MS = 300;
/** Letting go of a whole chord takes less than this. */
const RELEASE_MS = 150;

export const store = new AppStore(
  initialState(translate(initialLang(), 'songs.defaultTitle', { n: 1 })),
  saveState,
);
export const live = new LiveInput();

export const useAppState = (): AppState => useSyncExternalStore(store.subscribe, store.getState);
export const useLive = (): LiveSnapshot => useSyncExternalStore(live.subscribe, live.getSnapshot);

/**
 * Wires the pieces that have nothing to do with drawing: saved state, live input, sound and history.
 * Returns the function that undoes it all.
 */
export function startSession(): () => void {
  let disposed = false;
  void loadState().then((saved) => {
    if (!disposed) store.hydrate(saved);
  });

  // Sound follows the hands. The physical pedal always sustains the sound; whether it also counts
  // for naming chords is the "Pedal" button (spec §3.1).
  live.hooks = {
    noteOn: (note, velocity) => attack(note, velocity),
    noteOff: (note) => release(note),
    pedal: (down) => setSustain(down),
  };

  // Browsers keep audio muted until the first click or key press.
  const unlock = () => {
    void ensurePiano().catch(() => {
      // Offline or blocked: the app keeps working in silence.
    });
    resumeAudio();
    if (!isAudioRunning()) return; // not every event counts as a gesture: keep trying
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  // Store -> live input.
  const syncInput = () => {
    const state = store.getState();
    const snapshot = live.getSnapshot();
    const key = state.key ?? undefined;
    if (snapshot.key !== key) live.setKey(key);
    if (snapshot.pedalEnabled !== state.pedalEnabled) live.setPedalEnabled(state.pedalEnabled);
  };
  const unsubscribeStore = store.subscribe(syncInput);
  syncInput();

  // Live input -> current chord and history.
  let stableTimer: ReturnType<typeof setTimeout> | undefined;
  let releaseTimer: ReturnType<typeof setTimeout> | undefined;
  let lastNotes: number[] = [];
  const unsubscribeLive = live.subscribe(() => {
    const { detection, notes } = live.getSnapshot();
    if (notes === lastNotes) return; // only the MIDI status or the octave changed
    const letting = notes.length < lastNotes.length;
    lastNotes = notes;
    clearTimeout(stableTimer);
    clearTimeout(releaseTimer);
    if (detection.kind !== 'chord') return;
    const { root, type, bass } = detection.chord;
    const chord = bass === undefined ? { root, type } : { root, type, bass };
    const apply = () => {
      store.setCurrent({ chord, voicing: notes, alternative: detection.alternative?.symbol, origin: 'played' });
      stableTimer = setTimeout(() => {
        store.pushHistory({ chord, voicing: notes, time: Date.now(), key: store.getState().key });
      }, STABLE_MS);
    };
    // Fingers leave the keys one after another: the smaller chords that flash by while letting go
    // only count if the player actually stays on them.
    if (letting) releaseTimer = setTimeout(apply, RELEASE_MS);
    else apply();
  });

  const stopInput = live.start();
  window.addEventListener('pagehide', flushState);

  return () => {
    disposed = true;
    clearTimeout(stableTimer);
    clearTimeout(releaseTimer);
    unsubscribeStore();
    unsubscribeLive();
    stopInput();
    live.hooks = {};
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
    window.removeEventListener('pagehide', flushState);
    flushState();
  };
}
