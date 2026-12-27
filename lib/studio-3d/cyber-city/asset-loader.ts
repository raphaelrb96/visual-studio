import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

/**
 * Carregador e Cache Singleton de Assets Blender Reais (.glb / .gltf / .hdr)
 *
 * Carrega uma única vez os modelos esculpidos de alto detalhamento e os props industriais
 * fotogramétricos de `public/3d/cyber-city/`, reutilizando buffers GPU em toda a cidade.
 */

export interface LoadedGltfAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export interface CyberCityAssetBundle {
  hdriTexture: THREE.DataTexture | null;
  robotFixer: LoadedGltfAsset | null;
  xbot: LoadedGltfAsset | null;
  robotExpressive: LoadedGltfAsset | null;
  ionDrive: LoadedGltfAsset | null;
  gears: LoadedGltfAsset | null;
  streetLamp: LoadedGltfAsset | null;
  roadBarrier: LoadedGltfAsset | null;
  generator: LoadedGltfAsset | null;
  industrialPipes: LoadedGltfAsset | null;
  floodLights: LoadedGltfAsset | null;
}

const BASE = '/3d/cyber-city';

let sharedPromise: Promise<CyberCityAssetBundle> | null = null;

function safeLoadGltf(loader: GLTFLoader, url: string): Promise<LoadedGltfAsset | null> {
  return new Promise((resolve) => {
    loader.load(
      url,
      (gltf: GLTF) => {
        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            mesh.castShadow = true;
            mesh.receiveShadow = true;
          }
        });
        resolve({ scene: gltf.scene, animations: gltf.animations || [] });
      },
      undefined,
      (err) => {
        console.warn(`[CyberCityAssets] Falha ao carregar ${url}:`, err);
        resolve(null);
      }
    );
  });
}

function safeLoadHdri(loader: RGBELoader, url: string): Promise<THREE.DataTexture | null> {
  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        resolve(tex);
      },
      undefined,
      (err) => {
        console.warn(`[CyberCityAssets] Falha ao carregar HDRI ${url}:`, err);
        resolve(null);
      }
    );
  });
}

export function loadCyberCityAssets(): Promise<CyberCityAssetBundle> {
  if (sharedPromise) return sharedPromise;

  const gltfLoader = new GLTFLoader();
  const rgbeLoader = new RGBELoader();

  sharedPromise = Promise.all([
    safeLoadHdri(rgbeLoader, `${BASE}/hdri/modern_buildings_night_1k.hdr`),
    safeLoadGltf(gltfLoader, `${BASE}/models/robot_fixer.glb`),
    Promise.resolve(null),
    safeLoadGltf(gltfLoader, `${BASE}/models/RobotExpressive.glb`),
    Promise.resolve(null),
    safeLoadGltf(gltfLoader, `${BASE}/models/gears.glb`),
    safeLoadGltf(gltfLoader, `${BASE}/props/street_lamp_01/street_lamp_01_1k.gltf`),
    safeLoadGltf(gltfLoader, `${BASE}/props/concrete_road_barrier/concrete_road_barrier_1k.gltf`),
    safeLoadGltf(gltfLoader, `${BASE}/props/portable_generator/portable_generator_1k.gltf`),
    safeLoadGltf(
      gltfLoader,
      `${BASE}/props/modular_industrial_pipes_01/modular_industrial_pipes_01_1k.gltf`
    ),
    Promise.resolve(null),
  ]).then(
    ([
      hdriTexture,
      robotFixer,
      xbot,
      robotExpressive,
      ionDrive,
      gears,
      streetLamp,
      roadBarrier,
      generator,
      industrialPipes,
      floodLights,
    ]) => ({
      hdriTexture,
      robotFixer,
      xbot,
      robotExpressive,
      ionDrive,
      gears,
      streetLamp,
      roadBarrier,
      generator,
      industrialPipes,
      floodLights,
    })
  );

  return sharedPromise;
}
