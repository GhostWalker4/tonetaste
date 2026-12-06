/**
 * Navigation of the basement: where the camera is, which station is shown, what is open.
 * `ui` is what React draws; `motion` is what changes every frame and never re-renders anything.
 */
import * as THREE from 'three';
import { useSyncExternalStore } from 'react';
import type { TextKey } from '../i18n';
import { cornerPose } from './geometry';
import { LAST, STATIONS, stationKey, type Pickable } from './stations';

export type Mode = 'idle' | 'stairs' | 'corner';

export interface Line {
  text: TextKey;
  vars?: Record<string, string | number>;
}

export interface UiState {
  /** idle = welcome screen; stairs = scrolling the stair; corner = at a station's corner. */
  mode: Mode;
  /** Station whose title is on screen. */
  shown: number;
  panel: 'intro' | 'settings' | null;
  /** Station of the corner the camera is at (or travelling to). */
  corner: number;
  workspace: 'chords' | 'songs' | null;
  /** The camera is flying into the station's object; the work screen opens when it arrives. */
  entering: boolean;
  /** What Don Tempo is saying; `id` changes on every new line. */
  line: (Line & { id: number }) | null;
  /** The models needed for the first view are loaded. */
  ready: boolean;
  failed: boolean;
}

let ui: UiState = {
  mode: 'idle', shown: 0, panel: null, corner: -1, workspace: null, entering: false, line: null, ready: false, failed: false,
};
const listeners = new Set<() => void>();
const setUi = (patch: Partial<UiState>) => {
  ui = { ...ui, ...patch };
  listeners.forEach((listener) => listener());
};
export const getUi = (): UiState => ui;
export const useUi = (): UiState =>
  useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, getUi);

/** Per-frame state, read and written by the camera rig. */
export const motion = {
  t: 0,
  tTarget: 0,
  travel: 0,
  travelTarget: 0,
  /** 0 = at the corner, 1 = inside the station's object (the work screen takes over). */
  zoom: 0,
  zoomTarget: 0,
  cornerIndex: -1,
  hover: null as Pickable | null,
  /** 0 silent · 0.4 just finished · 1 talking: the pendulum speeds up with it. */
  talking: 0,
  mouse: new THREE.Vector2(),
  mousePx: new THREE.Vector2(typeof window === 'undefined' ? 0 : window.innerWidth / 2, typeof window === 'undefined' ? 0 : window.innerHeight / 2),
  pointerMoved: false,
  /** Bumped to make Don Tempo hop to `tempoSpot(...)`. */
  hop: 0,
  hopCorner: false,
  cursorKick: 0,
};

/** Clickable groups of the scene and where their labels go. Filled when the scene arrives. */
export const registry = {
  objects: {} as Record<string, THREE.Object3D>,
  anchors: {} as Record<string, THREE.Vector3>,
};
const clampStop = (value: number) => THREE.MathUtils.clamp(value, 0, LAST);
export const currentStop = (): number => clampStop(Math.round(motion.t));

let lineId = 0;
export function say(text: TextKey, vars?: Line['vars']): void {
  setUi({ line: { text, vars, id: ++lineId } });
}
export const hush = (): void => setUi({ line: null });

function hop(index: number, inCorner: boolean) {
  motion.hopCorner = inCorner;
  motion.hop++;
  hopTarget = index;
}
/** Station Don Tempo is heading to (read by the rig together with `motion.hop`). */
export let hopTarget = 0;

export function markReady(): void {
  setUi({ ready: true });
}
export function markFailed(): void {
  setUi({ failed: true });
}

/** The welcome screen is dismissed: the stair becomes scrollable. */
export function enter(): void {
  setUi({ mode: 'stairs', shown: -1 });
  showStation(0);
}

/** Called by the rig when the camera settles near a stop. */
export function showStation(index: number): void {
  if (index === ui.shown) return;
  setUi({ shown: index });
  hop(index, false);
  if (ui.mode === 'stairs') say(index === 0 ? 'tempo.welcome' : stationKey(index, 'tempo'));
}

export function goTo(index: number): void {
  motion.tTarget = clampStop(index);
}

export function pick(target: Pickable): void {
  if (ui.mode === 'idle') return;
  if (target === 'ajustes') {
    setUi({ panel: 'settings' });
    say('tempo.settings');
    return;
  }
  if (ui.mode === 'corner') return;
  if (target === currentStop() && Math.abs(motion.t - motion.tTarget) < 0.25) enterCorner(target);
  else goTo(target);
}

let introTimer: ReturnType<typeof setTimeout> | undefined;

export function enterCorner(index: number, calm = false): void {
  if (!cornerPose(index)) return;
  motion.cornerIndex = index;
  motion.travelTarget = 1;
  setUi({ mode: 'corner', corner: index, panel: null });
  hop(index, true);
  say(STATIONS[index].soon ? 'tempo.cornerSoon' : 'tempo.corner');
  clearTimeout(introTimer);
  // The short intro panel waits for the camera to arrive (snappy 380ms transition).
  introTimer = setTimeout(() => {
    if (ui.mode === 'corner' && ui.corner === index) setUi({ panel: 'intro' });
  }, calm ? 0 : 380);
}

export function exitCorner(): void {
  clearTimeout(introTimer);
  if (ui.mode !== 'corner') {
    setUi({ panel: null });
    return;
  }
  motion.travelTarget = 0;
  motion.zoomTarget = 0;
  clearTimeout(enterTimer);
  setUi({ mode: 'stairs', panel: null, workspace: null, entering: false });
  hop(currentStop(), false);
}

let enterTimer: ReturnType<typeof setTimeout> | undefined;

/** "Start": the camera flies into the station's object and the work screen opens when it gets there. */
export function openWorkspace(workspace: 'chords' | 'songs', calm = false): void {
  clearTimeout(enterTimer);
  if (ui.workspace) {
    setUi({ workspace }); // switching screens from inside one: no trip
    return;
  }
  motion.zoomTarget = 1;
  setUi({ panel: null, entering: true });
  hush();
  enterTimer = setTimeout(() => setUi({ workspace, entering: false }), calm ? 0 : 400);
}

/** Back from the work screen: the camera pulls out to the corner and the intro panel returns. */
export function closeWorkspace(): void {
  clearTimeout(enterTimer);
  motion.zoomTarget = 0;
  setUi({ workspace: null, entering: false, panel: ui.mode === 'corner' ? 'intro' : null });
}export const closePanel = (): void => setUi({ panel: null });

/** Wheel input: free scrolling that snaps to the nearest stop shortly after it ends. */
let snapTimer: ReturnType<typeof setTimeout> | undefined;
export function scrollBy(deltaY: number): void {
  if (ui.mode !== 'stairs') return;
  motion.tTarget = clampStop(motion.tTarget + deltaY * 0.0018);
  clearTimeout(snapTimer);
  snapTimer = setTimeout(() => (motion.tTarget = Math.round(motion.tTarget)), 160);
}
