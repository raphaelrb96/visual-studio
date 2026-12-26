import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ArtifactFamily } from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import {
  createHoloVolumeMaterial,
  type HologramUniformController,
} from './hologram-shader';

/**
 * Pool de Geometrias Compartilhadas das 3 Famílias de Artefatos 3D (Escala Industrial Real 1u = 1m)
 * Emissive calibrado (`toneMapped: true`) — zero estouro de brilho!
 */
export class SharedArtifactGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  public readonly dockBase: THREE.BufferGeometry;
  public readonly dockRing: THREE.BufferGeometry;
  public readonly officialCrown: THREE.BufferGeometry;

  public readonly acousticCap: THREE.BufferGeometry;
  public readonly acousticGlass: THREE.BufferGeometry;
  public readonly acousticWaveRing: THREE.BufferGeometry;

  public readonly monolithPrism: THREE.BufferGeometry;
  public readonly monolithCore: THREE.BufferGeometry;

  public readonly cartridgeBody: THREE.BufferGeometry;
  public readonly cartridgeLens: THREE.BufferGeometry;
  public readonly cartridgeBar: THREE.BufferGeometry;

  constructor() {
    this.dockBase = this.track(new THREE.CylinderGeometry(0.46, 0.54, 0.72, 8));
    this.dockRing = this.track(new THREE.TorusGeometry(0.48, 0.028, 8, 16));
    this.officialCrown = this.track(new THREE.TorusGeometry(0.52, 0.032, 8, 8));

    this.acousticCap = this.track(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 16));
    this.acousticGlass = this.track(new THREE.CylinderGeometry(0.24, 0.24, 0.56, 18, 1, true));
    this.acousticWaveRing = this.track(new THREE.TorusGeometry(0.17, 0.022, 8, 16));

    this.monolithPrism = this.track(new THREE.CylinderGeometry(0.26, 0.3, 0.64, 8));
    this.monolithCore = this.track(new THREE.OctahedronGeometry(0.16, 0));

    this.cartridgeBody = this.track(new RoundedBoxGeometry(0.56, 0.42, 0.22, 2, 0.04));
    this.cartridgeLens = this.track(new THREE.CylinderGeometry(0.1, 0.1, 0.25, 16));
    this.cartridgeBar = this.track(new RoundedBoxGeometry(0.62, 0.08, 0.26, 2, 0.02));
  }

  private track<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  public dispose(): void {
    for (const g of this.geos) g.dispose();
    this.geos.length = 0;
  }
}

export interface Artifact3DHandle {
  root: THREE.Group;
  update: (t: number, phase: number) => void;
  setHighlighted: (isOfficial: boolean, isSelected: boolean) => void;
  dispose: () => void;
}

export function createArtifact3DObject(
  opts: {
    family: ArtifactFamily;
    isOfficial: boolean;
    isSelected: boolean;
  },
  pbr: CyberPbrLibrary,
  holo: HologramUniformController,
  pool: SharedArtifactGeometryPool
): Artifact3DHandle {
  const root = new THREE.Group();
  const baseColor = opts.isSelected
    ? 0xe5a910
    : opts.isOfficial
      ? 0x10b981
      : opts.family === 'acoustic_capsule'
        ? 0xa855f7
        : opts.family === 'data_monolith'
          ? 0x38bdf8
          : 0x06b6d4;

  const dockGlowMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: baseColor,
    emissiveIntensity: opts.isOfficial || opts.isSelected ? 1.1 : 0.6,
    roughness: 0.28,
    toneMapped: true,
  });

  const holoMat = createHoloVolumeMaterial(holo, baseColor, 0.55, 3.2);

  // Pedestal industrial robusto apoiado no piso do galpão
  const dock = new THREE.Mesh(pool.dockBase, pbr.heavySteelBeam);
  dock.position.y = 0.36;
  dock.castShadow = true;
  dock.receiveShadow = true;
  root.add(dock);

  const dockRing = new THREE.Mesh(pool.dockRing, dockGlowMat);
  dockRing.rotation.x = Math.PI / 2;
  dockRing.position.y = 0.73;
  root.add(dockRing);

  const officialCrown = new THREE.Mesh(pool.officialCrown, pbr.starkArmorGold);
  officialCrown.rotation.x = Math.PI / 2;
  officialCrown.position.y = 0.78;
  officialCrown.visible = opts.isOfficial;
  root.add(officialCrown);

  const payload = new THREE.Group();
  payload.position.y = 1.15;
  root.add(payload);

  const animatedParts: THREE.Object3D[] = [];

  if (opts.family === 'acoustic_capsule') {
    const botCap = new THREE.Mesh(pool.acousticCap, pbr.titaniumHighlight);
    botCap.position.y = -0.28;
    const topCap = new THREE.Mesh(pool.acousticCap, pbr.titaniumHighlight);
    topCap.position.y = 0.28;
    const shell = new THREE.Mesh(pool.acousticGlass, pbr.tensionGlass);
    payload.add(botCap, topCap, shell);

    for (let i = -1; i <= 1; i++) {
      const wave = new THREE.Mesh(pool.acousticWaveRing, holoMat);
      wave.rotation.x = Math.PI / 2;
      wave.position.y = i * 0.14;
      payload.add(wave);
      animatedParts.push(wave);
    }
  } else if (opts.family === 'data_monolith') {
    const prism = new THREE.Mesh(pool.monolithPrism, pbr.gunmetalArmor);
    prism.castShadow = true;
    const core = new THREE.Mesh(pool.monolithCore, holoMat);
    core.position.y = 0.36;
    const rim = new THREE.Mesh(pool.acousticWaveRing, dockGlowMat);
    rim.rotation.x = Math.PI / 2;
    rim.scale.setScalar(1.7);
    rim.position.y = 0.32;
    payload.add(prism, core, rim);
    animatedParts.push(core);
  } else {
    const body = new THREE.Mesh(pool.cartridgeBody, pbr.heavySteelBeam);
    body.castShadow = true;
    const topBar = new THREE.Mesh(
      pool.cartridgeBar,
      opts.isOfficial ? pbr.starkArmorGold : pbr.titaniumHighlight
    );
    topBar.position.y = 0.22;
    const lensL = new THREE.Mesh(pool.cartridgeLens, dockGlowMat);
    lensL.rotation.x = Math.PI / 2;
    lensL.position.set(-0.14, 0, 0.02);
    const lensR = new THREE.Mesh(pool.cartridgeLens, holoMat);
    lensR.rotation.x = Math.PI / 2;
    lensR.position.set(0.14, 0, 0.02);
    payload.add(body, topBar, lensL, lensR);
    animatedParts.push(lensR);
  }

  return {
    root,
    update(t, phase) {
      payload.rotation.y = t * 0.85 + phase;
      if (opts.family === 'acoustic_capsule') {
        animatedParts.forEach((ring, idx) => {
          const s = 0.82 + Math.abs(Math.sin(t * 3.8 + phase + idx * 0.9)) * 0.32;
          ring.scale.set(s, s, 1);
        });
      } else if (opts.family === 'data_monolith' && animatedParts[0]) {
        animatedParts[0].rotation.y = -t * 1.6;
        animatedParts[0].rotation.x = t * 1.1;
      }
      if (officialCrown.visible) {
        officialCrown.rotation.z = -t * 0.6;
      }
    },
    setHighlighted(isOfficial, isSelected) {
      const nextHex = isSelected
        ? 0xe5a910
        : isOfficial
          ? 0x10b981
          : opts.family === 'acoustic_capsule'
            ? 0xa855f7
            : opts.family === 'data_monolith'
              ? 0x38bdf8
              : 0x06b6d4;
      dockGlowMat.color.setHex(nextHex);
      dockGlowMat.emissive.setHex(nextHex);
      dockGlowMat.emissiveIntensity = isOfficial || isSelected ? 1.15 : 0.6;
      (holoMat.uniforms.uColor.value as THREE.Color).setHex(nextHex);
      officialCrown.visible = isOfficial;
    },
    dispose() {
      dockGlowMat.dispose();
    },
  };
}
