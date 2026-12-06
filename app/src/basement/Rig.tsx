/**
 * Everything that moves every frame: the camera (stops on the stair, travel to a corner, a small bounce
 * on arrival), hover, Don Tempo's hops and pendulum, the labels and the speech bubble that follow the 3D
 * scene, the embers and the cursor. Ported from the approved sketch (boceto/main.js, v3).
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ROOM, V3, cornerPose, enterPose, stopPose, tempoSpot, viaOf, type Pose } from './geometry';
import { currentStop, getUi, hopTarget, motion, registry, showStation } from './nav';
import { STATIONS, type Pickable } from './stations';
import { dotTexture, rand } from './textures';

const { lerp, clamp, smoothstep, smootherstep, damp } = THREE.MathUtils;

export const reduceMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const coarsePointer = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/** DOM elements positioned from the 3D scene. The HUD registers them here. */
export const dom = {
  tags: {} as Record<string, HTMLElement | null>,
  bubble: null as HTMLElement | null,
  panel: null as HTMLElement | null,
  cursor: null as HTMLElement | null,
  /** Soft blur over everything except the station's object. */
  focus: null as HTMLElement | null,
};

/** Don Tempo's parts, set when his model arrives. */
export const tempo = { body: null as THREE.Object3D | null, pendulum: null as THREE.Object3D | null };

/** The rod is tilted like the face plate, so the pendulum swings around this axis (docs/modelos-3d.md). */
const PEND_AXIS = new V3(0, 0.159, 0.987).normalize();
const HOVER_GLOW = new THREE.Color(0x7a3a0a);
const UP = new V3(0, 1, 0);
const EMBERS = 140;

const STOPS: Pose[] = STATIONS.map((_, index) => stopPose(index));
const CORNER_POSES: Record<number, Pose | null> = {};
const cornerOf = (index: number) => (CORNER_POSES[index] ??= cornerPose(index));
const ENTER_POSES: Record<number, Pose | null> = {};
const enterOf = (index: number) => (ENTER_POSES[index] ??= enterPose(index));

const lookMatrix = new THREE.Matrix4();
/** Orientation of a camera at `from` looking at `to`. */
function lookQuat(from: THREE.Vector3, to: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  return out.setFromRotationMatrix(lookMatrix.lookAt(from, to, UP));
}
const scratch = new V3();
/** Snappy, critically-damped tracking with a tiny organic settle on arrival. */
function spring(pos: THREE.Vector3, vel: THREE.Vector3, target: THREE.Vector3, dt: number, k = 78, c = 17.5) {
  scratch.subVectors(target, pos).multiplyScalar(k).addScaledVector(vel, -c);
  vel.addScaledVector(scratch, dt);
  pos.addScaledVector(vel, dt);
}

const wrapPi = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function Rig() {
  const { camera, size } = useThree() as { camera: THREE.PerspectiveCamera; size: { width: number; height: number } };

  const embers = useMemo(() => {
    const positions = new Float32Array(EMBERS * 3);
    for (let i = 0; i < EMBERS; i++) positions.set([(rand() * 2 - 1) * (ROOM.hx - 0.3), rand() * 3, ROOM.back + rand() * (ROOM.front - ROOM.back)], i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      map: dotTexture(), size: 0.028, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55, color: 0xffb070,
    });
    return { points: new THREE.Points(geometry, material), positions, velocity: new Float32Array(EMBERS * 3) };
  }, []);

  const s = useRef({
    started: false,
    cam: { pos: new V3(), vel: new V3(), target: new V3(), tvel: new V3() },
    wantPos: new V3(), wantTarget: new V3(), ctrl: new V3(), right: new V3(),
    wantQuat: new THREE.Quaternion(), quatB: new THREE.Quaternion(), quat: new THREE.Quaternion(),
    mouseSm: new THREE.Vector2(),
    raycaster: new THREE.Raycaster(),
    hop: -1, hopT: 1, landT: 1, from: new V3(), to: new V3(),
    pendPhase: 0,
    lastHover: null as Pickable | null,
    glow: {} as Record<string, number>,
    base: {} as Record<string, { y: number; rotY: number }>,
    cursor: { x: 0, y: 0, vx: 0, vy: 0, ang: 0, w: 0, scale: 1, still: 9, heading: 0 },
    projected: new V3(), closest: new V3(), point: new V3(),
  }).current;

  const pickUnderPointer = (): Pickable | null => {
    s.raycaster.setFromCamera(motion.mouse, camera);
    for (const hit of s.raycaster.intersectObjects(Object.values(registry.objects), true)) {
      for (let node: THREE.Object3D | null = hit.object; node; node = node.parent) {
        if (node.userData.station !== undefined) return node.userData.station as Pickable;
      }
    }
    return null;
  };
  // The pointer handlers outside the canvas use the same picking.
  pickRef.current = pickUnderPointer;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const time = state.clock.elapsedTime;
    const ui = getUi();
    const { cam } = s;
    const stops = STATIONS.length - 1;

    // --- where the camera wants to be ---
    // 1. On the stair: between the poses of two neighbouring stops.
    s.mouseSm.lerp(motion.mouse, 1 - Math.exp(-dt * 8));
    if (ui.mode !== 'corner') {
      motion.t = damp(motion.t, motion.tTarget, reduceMotion ? 18 : 10.5, dt);
      if (Math.abs(motion.t - motion.tTarget) < 0.002) motion.t = motion.tTarget;
      if (ui.mode === 'stairs' && Math.abs(motion.t - currentStop()) < 0.3) showStation(currentStop());
    }
    const i0 = clamp(Math.floor(motion.t), 0, stops);
    const i1 = clamp(i0 + 1, 0, stops);
    const f = smootherstep(motion.t - i0, 0, 1);
    const a = STOPS[i0];
    const b = STOPS[i1];
    s.wantPos.lerpVectors(a.pos, b.pos, f);
    s.wantTarget.lerpVectors(a.target, b.target, f);
    let wantFov = lerp(a.fov, b.fov, f);
    motion.travel = damp(motion.travel, motion.travelTarget, reduceMotion ? 24 : 8.5, dt);
    motion.zoom = damp(motion.zoom, motion.zoomTarget, reduceMotion ? 30 : 10.0, dt);
    if (!reduceMotion) {
      // The room leans a little towards the pointer, except in the corners, where nothing moves without reason.
      const k = 1 - smootherstep(motion.travel, 0, 1);
      s.right.subVectors(s.wantTarget, s.wantPos).cross(UP).normalize();
      s.wantTarget.addScaledVector(s.right, s.mouseSm.x * 0.3 * k);
      s.wantTarget.y += s.mouseSm.y * 0.15 * k;
      s.wantPos.addScaledVector(s.right, s.mouseSm.x * 0.1 * k);
      if (ui.mode === 'idle') s.wantPos.y += Math.sin(time * 0.4) * 0.04;
    }
    lookQuat(s.wantPos, s.wantTarget, s.wantQuat);

    // 2. The trip to a corner. The camera turns by blending directions (never by sweeping the point it
    //    looks at through the room), so there is no dip or spin on the way.
    const corner = motion.cornerIndex > 0 ? cornerOf(motion.cornerIndex) : null;
    if (motion.travel > 0.001 && corner) {
      const e = smootherstep(motion.travel, 0, 1);
      // The curve bends through a point chosen in Blender so that it clears the stair, the lamps and the furniture.
      const via = viaOf(motion.cornerIndex);
      if (via) s.ctrl.copy(via);
      else s.ctrl.lerpVectors(s.wantPos, corner.pos, 0.5).y += 0.2;
      s.wantPos.multiplyScalar((1 - e) * (1 - e)).addScaledVector(s.ctrl, 2 * (1 - e) * e).addScaledVector(corner.pos, e * e);
      s.wantQuat.slerp(lookQuat(corner.pos, corner.target, s.quatB), e);
      wantFov = lerp(wantFov, corner.fov, e);
      // 3. "Start": the camera goes into the station's object (the computer screen, the cassette shelf).
      const enter = enterOf(motion.cornerIndex);
      if (motion.zoom > 0.001 && enter) {
        const z = smootherstep(motion.zoom, 0, 1);
        s.wantPos.lerp(enter.pos, z);
        s.wantQuat.slerp(lookQuat(enter.pos, enter.target, s.quatB), z);
        wantFov = lerp(wantFov, enter.fov, z);
      }
    } else if (motion.travelTarget === 0) {
      motion.cornerIndex = -1;
    }

    if (reduceMotion || !s.started) {
      cam.pos.copy(s.wantPos);
      s.quat.copy(s.wantQuat);
      s.started = true;
    } else {
      spring(cam.pos, cam.vel, s.wantPos, dt);
      s.quat.slerp(s.wantQuat, 1 - Math.exp(-dt * 12));
    }
    camera.position.copy(cam.pos);
    camera.quaternion.copy(s.quat);
    if (Math.abs(camera.fov - wantFov) > 0.01) {
      camera.fov = damp(camera.fov, wantFov, 9, dt);
      camera.updateProjectionMatrix();
    }

    // --- hover ---
    if (ui.mode !== 'idle' && (motion.pointerMoved || motion.travel > 0.001 || Math.abs(motion.t - motion.tTarget) > 0.001)) {
      motion.pointerMoved = false;
      motion.hover = ui.mode === 'stairs' && !ui.panel ? pickUnderPointer() : null;
      dom.cursor?.classList.toggle('activo', motion.hover !== null);
    if (motion.hover !== s.lastHover) s.lastHover = motion.hover;
    }
    for (const [key, object] of Object.entries(registry.objects)) {
      const id: Pickable = key === 'ajustes' ? 'ajustes' : Number(key);
      const wanted = motion.hover === id ? 1 : id === ui.shown && ui.mode === 'stairs' ? 0.35 : 0;
      const before = s.glow[key] ?? 0;
      const glow = damp(before, wanted, 8, dt);
      s.glow[key] = glow;
      const base = (s.base[key] ??= { y: object.position.y, rotY: object.rotation.y });
      if (Math.abs(glow - before) > 0.0005) {
        object.traverse((node) => {
          const mesh = node as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
          if (mesh.isMesh && mesh.userData.baseEmissive) mesh.material.emissive.copy(mesh.userData.baseEmissive).lerp(HOVER_GLOW, glow * 0.5);
        });
      }
      if (!reduceMotion) {
        object.position.y = base.y + glow * 0.012 * (1 + Math.sin(time * 3) * 0.3);
      }
    }

    // --- Don Tempo ---
    const body = tempo.body;
    if (body) {
      if (s.hop !== motion.hop) {
        const first = s.hop === -1;
        s.hop = motion.hop;
        s.to.copy(tempoSpot(hopTarget, motion.hopCorner));
        if (first) body.position.copy(s.to);
        s.from.copy(body.position);
        s.hopT = first ? 1 : 0;
      }
      if (s.hopT < 1) {
        s.hopT = Math.min(1, s.hopT + dt / (reduceMotion ? 0.01 : 0.65));
        const e = smoothstep(s.hopT, 0, 1);
        body.position.lerpVectors(s.from, s.to, e);
        body.position.y += Math.sin(e * Math.PI) * (0.35 + s.from.distanceTo(s.to) * 0.12);
        if (s.hopT >= 1) s.landT = 0;
      }
      // Squash and stretch on landing.
      s.landT = Math.min(1, s.landT + dt * 2.6);
      const squash = s.landT < 1 && !reduceMotion ? Math.sin(s.landT * Math.PI * 2.5) * (1 - s.landT) * 0.18 : 0;
      body.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
      body.rotation.y = Math.atan2(camera.position.x - body.position.x, camera.position.z - body.position.z);
    }
    if (tempo.pendulum) {
      const bpm = motion.talking > 0.5 ? 132 : motion.talking > 0 ? 96 : 60;
      s.pendPhase += (dt * Math.PI * bpm) / 60;
      tempo.pendulum.quaternion.setFromAxisAngle(PEND_AXIS, Math.sin(s.pendPhase) * (reduceMotion ? 0.05 : 0.24));
    }

    // --- DOM that follows the scene: speech bubble and labels ---
    const { bubble, panel } = dom;
    if (bubble) {
      const panelWidth = ui.panel && panel ? panel.offsetWidth : 0;
      let docked = true;
      if (body) {
        s.projected.copy(body.position);
        s.projected.y += 0.45;
        s.projected.project(camera);
        // While Don Tempo is anywhere on screen (even at its bottom edge) the bubble sits right over his
        // head, and its tail points at him; it only docks when he is out of sight.
        if (s.projected.z < 1 && Math.abs(s.projected.x) < 1 && s.projected.y < 0.9 && s.projected.y > -1.1) {
          const x = ((s.projected.x + 1) / 2) * size.width;
          const y = Math.min(size.height - 8, ((1 - s.projected.y) / 2) * size.height);
          const minX = panelWidth ? panelWidth + 16 : 12;
          const maxX = Math.max(minX, Math.max(size.width * 0.62, x + 40) - bubble.offsetWidth - 12);
          const left = clamp(x - 24, minX, maxX);
          bubble.style.transform = `translate(${left}px, ${Math.max(70, y - bubble.offsetHeight - 14)}px)`;
          bubble.style.setProperty('--cola', `${clamp(x - left - 10, 14, bubble.offsetWidth - 34)}px`);
          docked = false;
        }
      }
      if (docked) bubble.style.transform = `translate(${panelWidth ? panelWidth + 16 : 30}px, 86px)`;
      bubble.classList.toggle('acoplado', docked);
    }
    for (const [key, element] of Object.entries(dom.tags)) {
      const anchor = registry.anchors[key];
      if (!element || !anchor) continue;
      const id: Pickable = key === 'ajustes' ? 'ajustes' : Number(key);
      s.projected.copy(anchor).project(camera);
      const current = id === ui.shown;
      const visible =
        ui.mode === 'stairs' && motion.travel < 0.05 && s.projected.z < 1 &&
        Math.abs(s.projected.x) < 1 && Math.abs(s.projected.y) < 1 && (ui.shown === 0 || current || id === 'ajustes');
      element.classList.toggle('visible', visible);
      element.classList.toggle('activa', current);
      if (visible) {
        element.style.transform = `translate(${((s.projected.x + 1) / 2) * size.width}px, ${((1 - s.projected.y) / 2) * size.height}px) translate(-50%, -100%)`;
      }
    }

    // --- the chosen station stands out: everything around its object goes softly out of focus ---
    if (dom.focus) {
      const anchor = typeof ui.shown === 'number' && ui.shown > 0 ? registry.anchors[String(ui.shown)] : null;
      const on = !!anchor && ui.mode === 'stairs' && motion.travel < 0.05 && Math.abs(motion.t - (ui.shown as number)) < 0.25;
      dom.focus.classList.toggle('visible', on);
      if (anchor && on) {
        s.projected.copy(anchor).project(camera);
        dom.focus.style.setProperty('--fx', `${((s.projected.x + 1) / 2) * size.width}px`);
        dom.focus.style.setProperty('--fy', `${((1 - s.projected.y) / 2) * size.height + size.height * 0.1}px`);
      }
    }
    // --- embers: few and discreet; they drift up and step aside from the pointer ---
    if (!reduceMotion) {
      s.raycaster.setFromCamera(motion.mouse, camera);
      const ray = s.raycaster.ray;
      const p = embers.positions;
      const v = embers.velocity;
      for (let i = 0; i < EMBERS; i++) {
        const j = i * 3;
        s.point.set(p[j], p[j + 1], p[j + 2]);
        ray.closestPointToPoint(s.point, s.closest);
        const distance = s.closest.distanceTo(s.point);
        if (distance < 0.35) {
          const push = (0.35 - distance) * 2 * dt;
          s.point.sub(s.closest).normalize();
          v[j] += s.point.x * push;
          v[j + 1] += s.point.y * push;
          v[j + 2] += s.point.z * push;
        }
        v[j] = v[j] * 0.97 + Math.sin(time * 0.5 + i) * 0.0001;
        v[j + 1] = v[j + 1] * 0.97 + 0.00022;
        v[j + 2] = v[j + 2] * 0.97 + Math.cos(time * 0.4 + i) * 0.0001;
        p[j] += v[j];
        p[j + 1] += v[j + 1];
        p[j + 2] += v[j + 2];
        if (p[j + 1] > ROOM.h) p[j + 1] = 0.1;
      }
      embers.points.geometry.attributes.position.needsUpdate = true;
    }

    // --- cursor: a compass-needle arrowhead that points where the mouse is going ---
    const cursorEl = dom.cursor;
    if (cursorEl && !coarsePointer && !reduceMotion && dt > 0) {
      const cur = s.cursor;
      const k = 1 - Math.exp(-dt * 26);
      const nx = lerp(cur.x, motion.mousePx.x, k);
      const ny = lerp(cur.y, motion.mousePx.y, k);
      cur.vx = lerp(cur.vx, (nx - cur.x) / dt, 0.35);
      cur.vy = lerp(cur.vy, (ny - cur.y) / dt, 0.35);
      cur.x = nx;
      cur.y = ny;
      const speed = Math.hypot(cur.vx, cur.vy);
      if (speed > 60) {
        cur.heading = Math.atan2(cur.vy, cur.vx) + Math.PI / 2;
        cur.still = 0;
      } else {
        cur.still += dt;
      }
      const error = wrapPi((cur.still > 0.55 ? 0 : cur.heading) - cur.ang);
      cur.w += (error * 150 - cur.w * 15) * dt;
      cur.ang += cur.w * dt;
      const stretch = Math.min(speed / 1600, 1);
      cur.scale = damp(cur.scale, cursorEl.classList.contains('activo') ? 1.3 : 1, 10, dt);
      motion.cursorKick = Math.max(0, motion.cursorKick - dt * 5);
      const kick = motion.cursorKick;
      cursorEl.style.transform = `translate(${cur.x}px, ${cur.y}px) rotate(${cur.ang}rad) scale(${cur.scale * (1 - stretch * 0.18) * (1 + kick * 0.3)}, ${cur.scale * (1 + stretch * 0.85) * (1 - kick * 0.25)})`;
    }
  });

  return <primitive object={embers.points} />;
}

/** Picks whatever is under the pointer; set by the rig, used by the pointer handlers. */
export const pickRef: { current: () => Pickable | null } = { current: () => null };
