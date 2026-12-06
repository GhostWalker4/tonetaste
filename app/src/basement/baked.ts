/**
 * Baked lighting. The scene is lit offline in Blender (scripts/escenario/construir.py) and the result is
 * stored in every vertex; the app has no real-time lights at all. A small shader patch reads that stored
 * light as the surface's irradiance, so textures, normal maps and reflections keep working on top of it.
 */
import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import layout from './escenario.json';

/** Overall brightness of the baked light. The bake stores sqrt(L / lmax). */
const GAIN = layout.lmax * Math.PI * 1.55;
/** Light for the few things that move and so cannot be baked (Don Tempo). */
const AMBIENT = new THREE.Color(1.0, 0.78, 0.56).multiplyScalar(3.4);

type Standard = THREE.MeshStandardMaterial;
const patched = new Map<string, Standard>();

function patch(source: Standard, mode: 'vertex' | 'ambient'): Standard {
  const key = `${source.uuid}:${mode}`;
  const cached = patched.get(key);
  if (cached) return cached;
  const material = source.clone();
  material.vertexColors = false; // the "colour" attribute is light, not paint
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bakeGain = { value: GAIN };
    shader.uniforms.bakeAmbient = { value: AMBIENT };
    if (mode === 'vertex') {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 bake;\nvarying vec3 vBake;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBake = bake;');
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float bakeGain;\nuniform vec3 bakeAmbient;\n${mode === 'vertex' ? 'varying vec3 vBake;' : ''}`)
      .replace(
        '#include <lights_fragment_maps>',
        `${mode === 'vertex' ? 'irradiance += vBake * vBake * bakeGain;' : 'irradiance += bakeAmbient;'}\n#include <lights_fragment_maps>`,
      );
  };
  material.customProgramCacheKey = () => `baked-${mode}`;
  patched.set(key, material);
  return material;
}

/** Makes every mesh under `root` use its baked light (or the ambient light, if it has none). */
export function applyBakedLight(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh<THREE.BufferGeometry, Standard>;
    if (!mesh.isMesh || mesh.userData.baked) return;
    mesh.userData.baked = true;
    const light = mesh.geometry.getAttribute('color');
    if (light) {
      mesh.geometry.setAttribute('bake', light);
      mesh.geometry.deleteAttribute('color');
    }
    if ((mesh.material as THREE.Material).type !== 'MeshStandardMaterial' && (mesh.material as THREE.Material).type !== 'MeshPhysicalMaterial') return;
    mesh.material = patch(mesh.material, light ? 'vertex' : 'ambient');
  });
}

/** Gives a group its own materials, so it can glow under the pointer without lighting up its twins. */
export function ownMaterials(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh<THREE.BufferGeometry, Standard>;
    if (!mesh.isMesh) return;
    const source = mesh.material;
    mesh.material = source.clone();
    mesh.material.onBeforeCompile = source.onBeforeCompile;
    mesh.material.customProgramCacheKey = source.customProgramCacheKey;
    mesh.userData.baseEmissive = mesh.material.emissive.clone();
  });
}

/** Loads a meshopt-compressed GLB. Suspends until it is here. */
export function useGlb(url: string): THREE.Group {
  return useLoader(GLTFLoader, url, (loader) => loader.setMeshoptDecoder(MeshoptDecoder)).scene;
}

export const SCENE_URLS = {
  /** Shell of the room, the stair, the station objects and the radio: the first view. */
  first: new URL('../../../assets/escenario/sotano-inicio.glb', import.meta.url).href,
  /** Everything else in the room. */
  room: new URL('../../../assets/escenario/sotano-cuarto.glb', import.meta.url).href,
  tempo: new URL('../../../assets/modelos/metronomo.glb', import.meta.url).href,
};
