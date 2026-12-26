import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ArtifactFamily } from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import {
  createHoloVolumeMaterial,
  type HologramUniformController,
} from './hologram-shader';

/**
 * Pool de Geometrias Compartilhadas das 3 Famílias de Artefatos 3D + Dock Magnético
 * 100% reutilizável/duplicável em todos os contêineres da Microcidade.
 */
export class SharedArtifactGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  public readonly dockBase: THREE.BufferGeometry;
  public readonly dockRing: THREE.BufferGeometry;
  public readonly officialCrown: THREE.BufferGeometry;

  // Família 1: Cápsula Acústica (Áudio / BGM)
  public readonly acousticCap: THREE.BufferGeometry;
  public readonly acousticGlass: THREE.BufferGeometry;
  public readonly acousticWaveRing: THREE.BufferGeometry;

  // Família 2: Monólito de Dados Octogonal (Planejamento / Manifesto / Cenas / Validação)
  public readonly monolithPrism: THREE.BufferGeometry;
  public readonly monolithCore: THREE.BufferGeometry;

  // Família 3: Cartucho Cinematográfico (Imagem / Vídeo / Bloco Render / MP4)
  public readonly cartridgeBody: THREE.BufferGeometry;
  public readonly cartridgeLens: THREE.BufferGeometry;
  public readonly cartridgeBar: THREE.BufferGeometry;

  constructor() {
    this.dockBase = this.track(new THREE.CylinderGeometry(0.28, 0.34, 0.16, 8));
    this.dockRing = this.track(new THREE.TorusGeometry(0.29, 0.022, 8, 16));
    this.officialCrown = this.track(new THREE.TorusGeometry(0.32, 0.026, 8, 8));

    this.acousticCap = this.track(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12));
    this.acousticGlass = this.track(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 16, 1, true));
    this.acousticWaveRing = this.track(new THREE.TorusGeometry(0.11, 0.016, 8, 16));

    this.monolithPrism = this.track(new THREE.CylinderGeometry(0.16, 0.19, 0.38, 8));
    this.monolithCore = this.track(new THREE.OctahedronGeometry(0.11, 0));

    this.cartridgeBody = this.track(new RoundedBoxGeometry(0.34, 0.26, 0.14, 2, 0.03));
    this.cartridgeLens = this.track(new THREE.CylinderGeometry(0.065, 0.065, 0.16, 14));
    this.cartridgeBar = this.track(new RoundedBoxGeometry(0.38, 0.05, 0.16, 2, 0.015));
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

/**
 * Cria um dos 3 Objetos 3D de Artefato apoiado fisicamente em seu Dock Magnético:
 * 1. `acoustic_capsule`  (Voz / Trilha Sonora BGM)
 * 2. `data_monolith`     (Planejamento / Manifesto / Modelo Temp. / Validação)
 * 3. `cinema_cartridge`  (Imagem IA / Vídeo IA / Bloco Render / MP4 Final)
 */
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
    ? 0xf5b800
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
    emissiveIntensity: opts.isOfficial || opts.isSelected ? 2.1 : 1.0,
    roughness: 0.2,
    toneMapped: false,
  });

  const holoMat = createHoloVolumeMaterial(holo, baseColor, 0.82, 4.5);

  // Dock Magnético físico apoiado no deck do contêiner
  const dock = new THREE.Mesh(pool.dockBase, pbr.obsidianCarbonSteel);
  dock.position.y = 0.08;
  dock.castShadow = true;
  root.add(dock);

  const dockRing = new THREE.Mesh(pool.dockRing, dockGlowMat);
  dockRing.rotation.x = Math.PI / 2;
  dockRing.position.y = 0.165;
  root.add(dockRing);

  // Coroa dourada soberana quando é o Artefato Oficial escolhido
  const officialCrown = new THREE.Mesh(pool.officialCrown, pbr.sovereignGold);
  officialCrown.rotation.x = Math.PI / 2;
  officialCrown.position.y = 0.2;
  officialCrown.visible = opts.isOfficial;
  root.add(officialCrown);

  // Grupo giratório do objeto 3D acoplado sobre o dock
  const payload = new THREE.Group();
  payload.position.y = 0.36;
  root.add(payload);

  const animatedParts: THREE.Object3D[] = [];

  if (opts.family === 'acoustic_capsule') {
    // Família 1: Cápsula Acústica com anéis holográficos de frequência
    const botCap = new THREE.Mesh(pool.acousticCap, pbr.titaniumHighlight);
    botCap.position.y = -0.17;
    const topCap = new THREE.Mesh(pool.acousticCap, pbr.titaniumHighlight);
    topCap.position.y = 0.17;
    const shell = new THREE.Mesh(pool.acousticGlass, pbr.tensionGlass);
    payload.add(botCap, topCap, shell);

    for (let i = -1; i <= 1; i++) {
      const wave = new THREE.Mesh(pool.acousticWaveRing, holoMat);
      wave.rotation.x = Math.PI / 2;
      wave.position.y = i * 0.09;
      payload.add(wave);
      animatedParts.push(wave);
    }
  } else if (opts.family === 'data_monolith') {
    // Família 2: Monólito Octogonal de 8 lados + núcleo holográfico interno
    const prism = new THREE.Mesh(pool.monolithPrism, pbr.gunmetalArmor);
    prism.castShadow = true;
    const core = new THREE.Mesh(pool.monolithCore, holoMat);
    core.position.y = 0.22;
    const rim = new THREE.Mesh(pool.acousticWaveRing, dockGlowMat);
    rim.rotation.x = Math.PI / 2;
    rim.scale.setScalar(1.65);
    rim.position.y = 0.19;
    payload.add(prism, core, rim);
    animatedParts.push(core);
  } else {
    // Família 3: Cartucho Cinematográfico blindado com lentes ópticas emissivas
    const body = new THREE.Mesh(pool.cartridgeBody, pbr.obsidianCarbonSteel);
    body.castShadow = true;
    const topBar = new THREE.Mesh(
      pool.cartridgeBar,
      opts.isOfficial ? pbr.sovereignGold : pbr.titaniumHighlight
    );
    topBar.position.y = 0.14;
    const lensL = new THREE.Mesh(pool.cartridgeLens, dockGlowMat);
    lensL.rotation.x = Math.PI / 2;
    lensL.position.set(-0.08, 0, 0.01);
    const lensR = new THREE.Mesh(pool.cartridgeLens, holoMat);
    lensR.rotation.x = Math.PI / 2;
    lensR.position.set(0.08, 0, 0.01);
    payload.add(body, topBar, lensL, lensR);
    animatedParts.push(lensR);
  }

  return {
    root,
    update(t, phase) {
      payload.rotation.y = t * 1.1 + phase;
      if (opts.family === 'acoustic_capsule') {
        animatedParts.forEach((ring, idx) => {
          const s = 0.78 + Math.abs(Math.sin(t * 4.5 + phase + idx * 0.9)) * 0.42;
          ring.scale.set(s, s, 1);
        });
      } else if (opts.family === 'data_monolith' && animatedParts[0]) {
        animatedParts[0].rotation.y = -t * 2.2;
        animatedParts[0].rotation.x = t * 1.4;
      }
      if (officialCrown.visible) {
        officialCrown.rotation.z = -t * 0.8;
      }
    },
    setHighlighted(isOfficial, isSelected) {
      const nextHex = isSelected
        ? 0xf5b800
        : isOfficial
          ? 0x10b981
          : opts.family === 'acoustic_capsule'
            ? 0xa855f7
            : opts.family === 'data_monolith'
              ? 0x38bdf8
              : 0x06b6d4;
      dockGlowMat.color.setHex(nextHex);
      dockGlowMat.emissive.setHex(nextHex);
      dockGlowMat.emissiveIntensity = isOfficial || isSelected ? 2.2 : 1.0;
      (holoMat.uniforms.uColor.value as THREE.Color).setHex(nextHex);
      officialCrown.visible = isOfficial;
    },
    dispose() {
      dockGlowMat.dispose();
    },
  };
}
