/**
 * Where everything is. The scene is laid out, checked for overlaps and baked in Blender
 * (scripts/escenario/construir.py), which writes escenario.json: camera poses, label anchors and
 * Don Tempo's places. The app only reads it, so the two can never drift apart.
 */
import * as THREE from 'three';
import layout from './escenario.json';

export const V3 = THREE.Vector3;
export const ROOM = layout.room;

type Triple = number[];
const vec = (t: Triple) => new V3(t[0], t[1], t[2]);

export interface Pose {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

const poses = layout.poses as Record<string, { pos: Triple; target: Triple; fov: number }>;
const pose = (name: string): Pose => ({ pos: vec(poses[name].pos), target: vec(poses[name].target), fov: poses[name].fov });

/** The overview of the room. */
export const HOME: Pose = pose('home');
/** Camera at each station's object on the stair. */
export const stopPose = (index: number): Pose => (index === 0 ? HOME : pose(`stop-${index}`));
/** Camera at each station's corner of the room. */
export const cornerPose = (index: number): Pose | null => (poses[`corner-${index}`] ? pose(`corner-${index}`) : null);

/** Close-up the camera flies into when a station's work screen opens (the monitor, the cassette shelf). */
export const enterPose = (index: number): Pose | null => (poses[`enter-${index}`] ? pose(`enter-${index}`) : null);

const spots = layout.spots as Record<string, Triple>;
/** Where Don Tempo stands: beside each station's object, in each corner, and at home by the radio. */
export function tempoSpot(index: number, inCorner: boolean): THREE.Vector3 {
  if (index === 0) return vec(spots.home);
  return vec(spots[`${inCorner ? 'corner' : 'step'}-${index}`] ?? spots.home);
}

/** Point just above each clickable group, where its label goes. Keys: "1"…"5" and "ajustes". */
export const ANCHORS: Record<string, THREE.Vector3> = Object.fromEntries(
  Object.entries(layout.anchors as Record<string, Triple>).map(([key, value]) => [key, vec(value)]),
);

export const POSTER_COUNT = layout.posters;

/** Every lamp of the room: where the app draws its warm halo. [x, y, z, size in metres] */
export const GLOWS: number[][] = (layout as { glows?: number[][] }).glows ?? [];

const vias = (layout as { vias?: Record<string, number[]> }).vias ?? {};
/** Control point of the curve the camera flies from a station's stop to its corner. */
export const viaOf = (index: number): THREE.Vector3 | null => (vias[index] ? vec(vias[index]) : null);
