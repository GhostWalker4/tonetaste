/**
 * The basement in 3D (hito 4). The room is designed after the reference image, laid out, checked for
 * overlaps and lit in Blender (scripts/escenario/construir.py), and arrives here with its lighting
 * already baked: there is not a single real-time light in this scene.
 * The first view (shell, stair, station objects, Don Tempo) loads first; the rest of the room after.
 */
import { Canvas, useThree } from '@react-three/fiber';
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SCENE_URLS, ownMaterials, applyBakedLight, useGlb } from './baked';
import { ANCHORS, GLOWS, HOME, POSTER_COUNT, ROOM, tempoSpot } from './geometry';
import { markFailed, markReady, registry } from './nav';
import { Rig, tempo } from './Rig';
import { POSTERS, dotTexture, neonTexture, posterTexture } from './textures';

/** Renderer look: warm grade, a little fog, and a faint environment so metals have something to reflect. */
function Atmosphere() {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.0;
    scene.background = new THREE.Color(0x1a0f08);
    scene.fog = new THREE.FogExp2(0x2a170b, 0.02);
    const pmrem = new THREE.PMREMGenerator(gl);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;
    scene.environmentIntensity = 0.3;
    return () => {
      environment.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

/**
 * Texture coordinates of a flat wall sheet, worked out from its shape: left to right and bottom to top
 * as seen from the front. (The exported ones are packed for the baked scene's own textures.)
 */
function frontUvs(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const n = new THREE.Vector3(normal.getX(0), normal.getY(0), normal.getZ(0)).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(n).normalize();
  const p = new THREE.Vector3();
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    const u = p.dot(right);
    minU = Math.min(minU, u); maxU = Math.max(maxU, u);
    minV = Math.min(minV, p.y); maxV = Math.max(maxV, p.y);
  }
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i);
    uv[i * 2] = (p.dot(right) - minU) / (maxU - minU);
    uv[i * 2 + 1] = (p.y - minV) / (maxV - minV);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** A soft warm halo on every lamp, so each one reads as switched on. Sprites, not lights. */
function Glows() {
  const group = useMemo(() => {
    const root = new THREE.Group();
    const map = dotTexture();
    for (const [x, y, z, size] of GLOWS) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, color: 0xffa54a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      sprite.position.set(x, y, z);
      sprite.scale.setScalar(size);
      root.add(sprite);
    }
    return root;
  }, []);
  return <primitive object={group} />;
}

const STATION_NODES = ['estacion-1', 'estacion-2', 'estacion-3', 'estacion-4', 'estacion-5', 'ajustes'];

/** Shell of the room, the stair with one object per station, the settings radio and Don Tempo. */
function FirstView() {
  const scene = useGlb(SCENE_URLS.first);
  const metronome = useGlb(SCENE_URLS.tempo);

  // Don Tempo is the one thing that moves, so he is lit by a constant warm light instead of a baked one.
  const body = useMemo(() => {
    const copy = metronome.clone(true);
    copy.scale.setScalar(1.25);
    applyBakedLight(copy);
    copy.position.copy(tempoSpot(0, false));
    return copy;
  }, [metronome]);

  const neon = useMemo(() => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.47),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }),
    );
    mesh.position.set(-1.55, 2.55, ROOM.back + 0.03);
    return mesh;
  }, []);

  // The loaded scene is prepared in place (never re-parented): baked light, then the clickable groups.
  useLayoutEffect(() => {
    applyBakedLight(scene);
    for (const name of STATION_NODES) {
      const node = scene.getObjectByName(name);
      if (!node) continue;
      const key = name === 'ajustes' ? 'ajustes' : name.slice(-1);
      if (node.userData.station === undefined) ownMaterials(node);
      node.userData.station = key === 'ajustes' ? 'ajustes' : Number(key);
      registry.objects[key] = node;
      registry.anchors[key] = ANCHORS[key];
    }
    body.traverse((node) => {
      if (node.name === 'pendulo') tempo.pendulum = node;
    });
    tempo.body = body;
    markReady();
    return () => {
      tempo.body = null;
      tempo.pendulum = null;
    };
  }, [scene, body]);
  // Invented posters and the neon sign are drawn here, once the display fonts are available.
  useEffect(() => {
    let cancelled = false;
    const fonts = [document.fonts.load('700 40px Caveat'), document.fonts.load('800 40px Fraunces'), document.fonts.load('500 16px "IBM Plex Mono"')];
    void Promise.allSettled(fonts).then(() => {
      if (cancelled) return;
      for (let i = 0; i < POSTER_COUNT; i++) {
        // The named node holds the mesh; take the mesh itself.
        let sheet: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
        scene.getObjectByName(`poster-${i}`)?.traverse((node) => {
          if ((node as THREE.Mesh).isMesh) sheet ??= node as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
        });
        if (!sheet || sheet.userData.poster) continue;
        sheet.userData.poster = true;
        frontUvs(sheet.geometry);
        const texture = posterTexture(POSTERS[i % POSTERS.length]);
        const source = sheet.material;
        sheet.material = source.clone();
        sheet.material.onBeforeCompile = source.onBeforeCompile;
        sheet.material.customProgramCacheKey = source.customProgramCacheKey;
        sheet.material.color.set(0xffffff);
        sheet.material.map = texture;
      }
      const sign = neon.material as THREE.MeshBasicMaterial;
      sign.map = neonTexture('ensayando…');
      sign.opacity = 1;
      sign.needsUpdate = true;
    });
    return () => {
      cancelled = true;
    };
  }, [scene, neon]);

  return (
    <>
      <primitive object={scene} />
      <primitive object={body} />
      <primitive object={neon} />
    </>
  );
}

/** The rest of the room: the five corners and everything that makes it a lived-in studio. */
function Room() {
  const scene = useGlb(SCENE_URLS.room);
  useLayoutEffect(() => applyBakedLight(scene), [scene]);
  return <primitive object={scene} />;
}

/** Defers loading the heavy 31.5MB background room until after the first view is mounted. */
function DeferredRoom() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof requestIdleCallback === 'function') {
      const handle = requestIdleCallback(() => setReady(true), { timeout: 1200 });
      return () => cancelIdleCallback(handle);
    }
    const timer = setTimeout(() => setReady(true), 200);
    return () => clearTimeout(timer);
  }, []);

  if (!ready) return null;
  return <Room />;
}

/** If the scene cannot be loaded, the app offers the screens without 3D instead of a blank page. */
class LoadGuard extends Component<{ children: ReactNode; critical?: boolean }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    if (this.props.critical) markFailed();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Scene({ paused }: { paused: boolean }) {
  return (
    <Canvas
      className="escena"
      frameloop={paused ? 'never' : 'always'}
      dpr={[1, 1.25]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: HOME.fov, near: 0.03, far: 40, position: HOME.pos.toArray() }}
      aria-hidden="true"
    >
      <Atmosphere />
      <Rig />
      <Glows />
      <LoadGuard critical>
        <Suspense fallback={null}>
          <FirstView />
        </Suspense>
      </LoadGuard>
      <LoadGuard>
        <Suspense fallback={null}>
          <DeferredRoom />
        </Suspense>
      </LoadGuard>
    </Canvas>
  );
}
