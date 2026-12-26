import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { MicrojobNodeStatus } from '@/lib/microjobs/types';
import { STATUS_VISUAL_HEX, type RobotArchetype } from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import type { CyberCityAssetBundle } from './asset-loader';
import type { HologramUniformController } from './hologram-shader';

/**
 * ROBÔS MECÂNICOS FUTURISTAS REAIS (`RobotExpressive.glb` RIGGED + AnimationMixer)
 *
 * - Todos os 3 níveis têm cara de robô futurista de verdade e ficam com os pés apoiados no chão!
 * - Nível 1 (Comandante / Orquestrador — Singleton): `RobotExpressive.glb` escala `0.78` (~3.4m),
 *   blindagem Obsidian Clearcoat + Ouro Aeroespacial + visor LED luminoso.
 * - Nível 2 (Agente de Etapa): `RobotExpressive.glb` escala `0.52` (~2.3m), blindagem colorida por setor
 *   e animações reais (`Walking` quando rodando, `Wave` quando aguardando, `No` em erro, `Idle`).
 * - Nível 3 (Sub-Agente): `RobotExpressive.glb` compacto escala `0.38` (~1.7m) em aço grafite.
 */

export class SharedRobotGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];
  public readonly floorHalo: THREE.BufferGeometry;
  public readonly commanderCrest: THREE.BufferGeometry;

  constructor() {
    this.floorHalo = this.track(new THREE.RingGeometry(0.65, 0.78, 32));
    this.commanderCrest = this.track(new THREE.BoxGeometry(0.18, 0.35, 0.52));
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

export interface SupremeOrchestratorHandle {
  root: THREE.Group;
  attachGlbModel: (assets: CyberCityAssetBundle) => void;
  update: (deltaSec: number, elapsedSec: number, targetYaw: number, isRunning: boolean) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 1 — ROBÔ COMANDANTE / ORQUESTRADOR (`RobotExpressive.glb` escala 0.78 · pés no chão!)
 */
export function createSupremeOrchestratorRobot(
  pbr: CyberPbrLibrary,
  _holo: HologramUniformController,
  pool: SharedRobotGeometryPool
): SupremeOrchestratorHandle {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  root.add(pivot);

  const visorMat = new THREE.MeshStandardMaterial({
    color: 0xf5b800,
    emissive: 0xf5b800,
    emissiveIntensity: 1.45,
    roughness: 0.2,
    toneMapped: true,
  });

  const placeholder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.55, 2.8, 12),
    pbr.starkArmorObsidian
  );
  placeholder.position.y = 1.4;
  pivot.add(placeholder);

  let mixer: THREE.AnimationMixer | null = null;
  let activeClipName = '';
  const actionsMap = new Map<string, THREE.AnimationAction>();
  let glbMounted = false;
  let currentYaw = 0;

  const attachGlbModel = (assets: CyberCityAssetBundle) => {
    if (glbMounted || !assets.robotExpressive) return;
    glbMounted = true;
    pivot.remove(placeholder);
    placeholder.geometry.dispose();

    const model = SkeletonUtils.clone(assets.robotExpressive.scene);
    model.scale.setScalar(0.78);

    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mName = Array.isArray(mesh.material)
          ? mesh.material[0]?.name || ''
          : mesh.material?.name || '';
        if (mName === 'Main') {
          mesh.material = pbr.starkArmorObsidian;
        } else if (mName === 'Grey') {
          mesh.material = pbr.starkArmorGold;
        } else if (mName === 'Black') {
          mesh.material = mesh.name.includes('Head') ? visorMat : pbr.starkJointCarbon;
        }
      }
    });

    pivot.add(model);

    if (assets.robotExpressive.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      for (const clip of assets.robotExpressive.animations) {
        actionsMap.set(clip.name, mixer.clipAction(clip));
      }
      const idle = actionsMap.get('Idle') || actionsMap.values().next().value;
      if (idle) {
        idle.play();
        activeClipName = idle.getClip().name;
      }
    }
  };

  const switchAnim = (name: string) => {
    if (!mixer || activeClipName === name) return;
    const next = actionsMap.get(name);
    const prev = actionsMap.get(activeClipName);
    if (!next) return;
    if (prev) prev.fadeOut(0.35);
    next.reset().fadeIn(0.35).play();
    activeClipName = name;
  };

  return {
    root,
    attachGlbModel,
    update(deltaSec, elapsedSec, targetYaw, isRunning) {
      if (mixer) {
        mixer.update(deltaSec);
        switchAnim(isRunning ? 'ThumbsUp' : 'Idle');
      }
      const delta = Math.atan2(Math.sin(targetYaw - currentYaw), Math.cos(targetYaw - currentYaw));
      currentYaw += delta * Math.min(1, deltaSec * 2.5);
      pivot.rotation.y = currentYaw;
      visorMat.emissiveIntensity = isRunning ? 1.55 + Math.sin(elapsedSec * 5) * 0.25 : 1.25;
    },
    setStatusColor(hex) {
      visorMat.color.setHex(hex);
      visorMat.emissive.setHex(hex);
    },
    dispose() {
      if (!glbMounted) placeholder.geometry.dispose();
      visorMat.dispose();
      mixer?.stopAllAction();
    },
  };
}

export interface StageAgentRobotHandle {
  root: THREE.Group;
  update: (deltaSec: number, elapsedSec: number, status: MicrojobNodeStatus, phase: number) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 2 — ROBÔ AGENTE DE ETAPA (`RobotExpressive.glb` escala 0.52 · pés no chão!)
 */
export function createStageAgentRobot(
  opts: {
    archetype: RobotArchetype;
    status: MicrojobNodeStatus;
  },
  pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool,
  assets: CyberCityAssetBundle | null
): StageAgentRobotHandle {
  const root = new THREE.Group();
  const statusHex = STATUS_VISUAL_HEX[opts.status];

  const armorByArchetype: Record<RobotArchetype, number> = {
    planning: 0x0284c7,
    ai: 0x7c3aed,
    code: 0x0d9488,
    human: 0xd97706,
  };

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: armorByArchetype[opts.archetype],
    metalness: 0.78,
    roughness: 0.26,
    clearcoat: 0.7,
    envMapIntensity: 1.15,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: statusHex,
    emissive: statusHex,
    emissiveIntensity: 1.25,
    roughness: 0.2,
    toneMapped: true,
  });

  const ringMat = new THREE.MeshBasicMaterial({
    color: statusHex,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });

  const halo = new THREE.Mesh(pool.floorHalo, ringMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.04;
  root.add(halo);

  let mixer: THREE.AnimationMixer | null = null;
  let activeClipName = '';
  const actionsMap = new Map<string, THREE.AnimationAction>();

  if (assets?.robotExpressive) {
    const model = SkeletonUtils.clone(assets.robotExpressive.scene);
    model.scale.setScalar(0.52);

    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mName = Array.isArray(mesh.material)
          ? mesh.material[0]?.name || ''
          : mesh.material?.name || '';
        if (mName === 'Main') mesh.material = armorMat;
        else if (mName === 'Grey') mesh.material = pbr.gunmetalArmor;
        else if (mName === 'Black') {
          mesh.material = mesh.name.includes('Head') ? visorMat : pbr.starkJointCarbon;
        }
      }
    });

    root.add(model);

    if (assets.robotExpressive.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      for (const clip of assets.robotExpressive.animations) {
        actionsMap.set(clip.name, mixer.clipAction(clip));
      }
      const idle = actionsMap.get('Idle') || actionsMap.values().next().value;
      if (idle) {
        idle.play();
        activeClipName = idle.getClip().name;
      }
    }
  } else {
    const fallback = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 2.0, 12), armorMat);
    fallback.position.y = 1.0;
    root.add(fallback);
  }

  const switchAnim = (name: string) => {
    if (!mixer || activeClipName === name) return;
    const next = actionsMap.get(name);
    const prev = actionsMap.get(activeClipName);
    if (!next) return;
    if (prev) prev.fadeOut(0.35);
    next.reset().fadeIn(0.35).play();
    activeClipName = name;
  };

  return {
    root,
    update(deltaSec, elapsedSec, status, phase) {
      if (mixer) {
        mixer.update(deltaSec);
        if (status === 'running') switchAnim('Walking');
        else if (status === 'waiting_approval') switchAnim('Wave');
        else if (status === 'error') switchAnim('No');
        else switchAnim('Idle');
      }
      visorMat.emissiveIntensity =
        status === 'running' ? 1.3 + Math.sin(elapsedSec * 6 + phase) * 0.3 : 1.05;
    },
    setStatusColor(hex) {
      visorMat.color.setHex(hex);
      visorMat.emissive.setHex(hex);
      ringMat.color.setHex(hex);
    },
    dispose() {
      mixer?.stopAllAction();
      armorMat.dispose();
      visorMat.dispose();
      ringMat.dispose();
    },
  };
}

export interface SubAgentRobotHandle {
  root: THREE.Group;
  update: (deltaSec: number, elapsedSec: number, status: MicrojobNodeStatus, phase: number) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 3 — ROBÔ SUB-AGENTE (`RobotExpressive.glb` compacto escala 0.38 · pés no chão!)
 */
export function createSubAgentRobot(
  status: MicrojobNodeStatus,
  pbr: CyberPbrLibrary,
  _pool: SharedRobotGeometryPool,
  assets: CyberCityAssetBundle | null
): SubAgentRobotHandle {
  const root = new THREE.Group();
  const hex = STATUS_VISUAL_HEX[status];

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b485c,
    metalness: 0.78,
    roughness: 0.3,
    clearcoat: 0.55,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    toneMapped: true,
  });

  let mixer: THREE.AnimationMixer | null = null;

  if (assets?.robotExpressive) {
    const model = SkeletonUtils.clone(assets.robotExpressive.scene);
    model.scale.setScalar(0.38);

    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mName = Array.isArray(mesh.material)
          ? mesh.material[0]?.name || ''
          : mesh.material?.name || '';
        if (mName === 'Main') mesh.material = armorMat;
        else if (mName === 'Grey') mesh.material = pbr.titaniumHighlight;
        else if (mName === 'Black') {
          mesh.material = mesh.name.includes('Head') ? visorMat : pbr.starkJointCarbon;
        }
      }
    });

    root.add(model);

    if (assets.robotExpressive.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      const idle =
        assets.robotExpressive.animations.find((a) => a.name === 'Idle') ||
        assets.robotExpressive.animations[0];
      if (idle) {
        const action = mixer.clipAction(idle);
        action.time = Math.random() * 2.0;
        action.play();
      }
    }
  } else {
    const fallback = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.5, 10), armorMat);
    fallback.position.y = 0.75;
    root.add(fallback);
  }

  return {
    root,
    update(deltaSec, elapsedSec, st, phase) {
      mixer?.update(deltaSec);
      visorMat.emissiveIntensity =
        st === 'running' ? 1.3 + Math.sin(elapsedSec * 6 + phase) * 0.3 : 1.0;
    },
    setStatusColor(colorHex) {
      visorMat.color.setHex(colorHex);
      visorMat.emissive.setHex(colorHex);
    },
    dispose() {
      mixer?.stopAllAction();
      armorMat.dispose();
      visorMat.dispose();
    },
  };
}
