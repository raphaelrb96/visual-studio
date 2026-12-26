import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { MicrojobNodeStatus } from '@/lib/microjobs/types';
import { STATUS_VISUAL_HEX, type RobotArchetype } from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import type { CyberCityAssetBundle } from './asset-loader';
import type { HologramUniformController } from './hologram-shader';

/**
 * OS 3 NÍVEIS DE ROBÔS BASEADOS EM MODELOS BLENDER REAIS (.glb RIGGED + AnimationMixer)
 *
 * - Nível 1 (Orquestrador Supremo — SINGLETON): Xbot.glb esculpido em escala humanoide (~2.4m),
 *   re-estilizado em armadura Tony Stark (Obsidian Clearcoat + Sovereign Gold) com Reator Arc
 *   acoplado diretamente ao osso torácico + animações esqueléticas reais.
 * - Nível 2 (Agentes de Trabalho — Duplicável): RobotExpressive.glb rigged (~2.2m) re-estilizado
 *   em aço industrial escuro + animações reais por status (Idle, Running, ThumbsUp, Wave).
 * - Nível 3 (Sub-Agentes — Duplicável): Unidades mecânicas de precisão com engrenagens Blender
 *   (`gears.glb`) montadas em torres de suporte dentro do galpão-contêiner.
 */

export class SharedRobotGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];
  public readonly reactorBezel: THREE.BufferGeometry;
  public readonly reactorCore: THREE.BufferGeometry;
  public readonly visorStrip: THREE.BufferGeometry;
  public readonly subPylon: THREE.BufferGeometry;
  public readonly subDome: THREE.BufferGeometry;
  public readonly subEye: THREE.BufferGeometry;
  public readonly subRing: THREE.BufferGeometry;

  constructor() {
    this.reactorBezel = this.track(new THREE.TorusGeometry(0.085, 0.018, 10, 24));
    this.reactorCore = this.track(new THREE.CircleGeometry(0.072, 24));
    this.visorStrip = this.track(new THREE.BoxGeometry(0.16, 0.032, 0.04));
    this.subPylon = this.track(new THREE.CylinderGeometry(0.08, 0.14, 0.95, 12));
    this.subDome = this.track(new THREE.SphereGeometry(0.24, 18, 14));
    this.subEye = this.track(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 14));
    this.subRing = this.track(new THREE.TorusGeometry(0.32, 0.025, 8, 24));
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
 * NÍVEL 1 — ROBÔ ORQUESTRADOR SUPREMO ESTILO TONY STARK (SINGLETON ÚNICO!)
 * Altura realista ~2.4m (enquanto os prédios industriais ao redor têm ~12m — 5× maiores!).
 */
export function createSupremeOrchestratorRobot(
  pbr: CyberPbrLibrary,
  _holo: HologramUniformController,
  pool: SharedRobotGeometryPool
): SupremeOrchestratorHandle {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  root.add(pivot);

  const localMats: THREE.Material[] = [];
  const arcReactorMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.25, // Só o Reator Arc no peito ultrapassa o threshold 1.85 do Bloom!
    roughness: 0.12,
    toneMapped: false,
  });
  localMats.push(arcReactorMat);

  let mixer: THREE.AnimationMixer | null = null;
  let idleAction: THREE.AnimationAction | null = null;
  let agreeAction: THREE.AnimationAction | null = null;
  let glbMounted = false;
  let currentYaw = 0;
  let lastRunning = false;

  // Fallback minimalista enquanto Xbot.glb carrega nos primeiros ms
  const loadingPlaceholder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.42, 2.2, 16),
    pbr.starkArmorObsidian
  );
  loadingPlaceholder.position.y = 1.1;
  pivot.add(loadingPlaceholder);

  const attachGlbModel = (assets: CyberCityAssetBundle) => {
    if (glbMounted || !assets.xbot) return;
    glbMounted = true;
    pivot.remove(loadingPlaceholder);
    loadingPlaceholder.geometry.dispose();

    const model = SkeletonUtils.clone(assets.xbot.scene);
    // Escala humanoide realista (~2.4m de altura — 5× menor que os galpões industriais!)
    model.scale.setScalar(1.34);

    // Re-estilização completa Tony Stark: Obsidian Clearcoat + Ouro Aeroespacial nas juntas
    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const matName = Array.isArray(mesh.material)
          ? mesh.material[0]?.name || ''
          : mesh.material?.name || '';

        if (matName.includes('Joints')) {
          mesh.material = pbr.starkArmorGold;
        } else {
          mesh.material = pbr.starkArmorObsidian;
        }
      }
    });

    // Acopla o Reator Arc diretamente ao osso torácico do esqueleto real!
    let chestBone: THREE.Object3D | null = null;
    let headBone: THREE.Object3D | null = null;
    model.traverse((obj) => {
      if (obj.name.includes('Spine2') || obj.name.includes('Spine1')) {
        chestBone = obj;
      }
      if (obj.name === 'mixamorig:Head') {
        headBone = obj;
      }
    });

    const reactorGroup = new THREE.Group();
    const bezel = new THREE.Mesh(pool.reactorBezel, pbr.starkArmorGold);
    const core = new THREE.Mesh(pool.reactorCore, arcReactorMat);
    core.position.z = 0.006;
    reactorGroup.add(bezel, core);

    if (chestBone) {
      // Posição local no osso Mixamo (em unidades do rig ~cm -> ajustado para a frente do peito)
      reactorGroup.position.set(0, 6, 13.5);
      reactorGroup.scale.setScalar(72);
      (chestBone as THREE.Object3D).add(reactorGroup);
    } else {
      reactorGroup.position.set(0, 1.48, 0.2);
      model.add(reactorGroup);
    }

    if (headBone) {
      const visor = new THREE.Mesh(pool.visorStrip, arcReactorMat);
      visor.position.set(0, 9.5, 11.2);
      visor.scale.setScalar(66);
      (headBone as THREE.Object3D).add(visor);
    }

    pivot.add(model);

    // Ativa animações esqueléticas reais do Blender/Mixamo
    if (assets.xbot.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      const idleClip =
        assets.xbot.animations.find((a) => a.name.toLowerCase() === 'idle') ||
        assets.xbot.animations[0];
      const agreeClip = assets.xbot.animations.find((a) => a.name.toLowerCase() === 'agree');
      if (idleClip) {
        idleAction = mixer.clipAction(idleClip);
        idleAction.play();
      }
      if (agreeClip) {
        agreeAction = mixer.clipAction(agreeClip);
        agreeAction.setLoop(THREE.LoopRepeat, Infinity);
      }
    }
  };

  return {
    root,
    attachGlbModel,
    update(deltaSec, elapsedSec, targetYaw, isRunning) {
      if (mixer) {
        mixer.update(deltaSec);
        if (agreeAction && idleAction && isRunning !== lastRunning) {
          lastRunning = isRunning;
          if (isRunning) {
            agreeAction.reset().fadeIn(0.45).play();
          } else {
            agreeAction.fadeOut(0.45);
          }
        }
      }

      const delta = Math.atan2(Math.sin(targetYaw - currentYaw), Math.cos(targetYaw - currentYaw));
      currentYaw += delta * Math.min(1, deltaSec * 2.5);
      pivot.rotation.y = currentYaw;

      arcReactorMat.emissiveIntensity = isRunning
        ? 1.65 + Math.sin(elapsedSec * 5.0) * 0.25
        : 1.45;
    },
    setStatusColor(hex) {
      arcReactorMat.color.setHex(hex);
      arcReactorMat.emissive.setHex(hex);
    },
    dispose() {
      if (!glbMounted) loadingPlaceholder.geometry.dispose();
      for (const m of localMats) m.dispose();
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
 * NÍVEL 2 — ROBÔ AGENTE DE TRABALHO (RobotExpressive.glb rigged — ~2.2m dentro do galpão de 11.5m!)
 */
export function createStageAgentRobot(
  opts: {
    archetype: RobotArchetype;
    status: MicrojobNodeStatus;
  },
  pbr: CyberPbrLibrary,
  assets: CyberCityAssetBundle | null
): StageAgentRobotHandle {
  const root = new THREE.Group();
  const statusHex = STATUS_VISUAL_HEX[opts.status];
  const localMats: THREE.Material[] = [];

  const accentColorByArchetype: Record<RobotArchetype, number> = {
    planning: 0xc29327,
    ai: 0x1e607a,
    code: 0x2d3748,
    human: 0x475569,
  };

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: accentColorByArchetype[opts.archetype],
    metalness: 0.85,
    roughness: 0.28,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.2,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: statusHex,
    emissive: statusHex,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    toneMapped: true,
  });
  localMats.push(armorMat, visorMat);

  let mixer: THREE.AnimationMixer | null = null;
  let activeClipName = '';
  const actionsMap = new Map<string, THREE.AnimationAction>();

  if (assets?.robotExpressive) {
    const model = SkeletonUtils.clone(assets.robotExpressive.scene);
    // RobotExpressive nativo tem ~4.5m -> escala 0.52 = ~2.3m (proporção realista dentro do galpão 11.5m!)
    model.scale.setScalar(0.52);

    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const mName = Array.isArray(mesh.material)
          ? mesh.material[0]?.name || ''
          : mesh.material?.name || '';
        if (mName === 'Main') {
          mesh.material = armorMat;
        } else if (mName === 'Grey') {
          mesh.material = pbr.gunmetalArmor;
        } else if (mName === 'Black') {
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
    // Fallback discreto caso o GLB ainda não tenha carregado
    const fallback = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.38, 2.0, 12),
      armorMat
    );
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
        else if (status === 'done') switchAnim('Idle');
        else if (status === 'error') switchAnim('No');
        else switchAnim('Idle');
      }
      visorMat.emissiveIntensity =
        status === 'running' ? 1.25 + Math.sin(elapsedSec * 6 + phase) * 0.35 : 1.05;
    },
    setStatusColor(hex) {
      visorMat.color.setHex(hex);
      visorMat.emissive.setHex(hex);
    },
    dispose() {
      mixer?.stopAllAction();
      for (const m of localMats) m.dispose();
    },
  };
}

export interface SubAgentRobotHandle {
  root: THREE.Group;
  update: (t: number, status: MicrojobNodeStatus, phase: number) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 3 — SUB-AGENTE MECÂNICO INDUSTRIAL (Usa engrenagens Blender `gears.glb` + módulo óptico)
 */
export function createSubAgentRobot(
  status: MicrojobNodeStatus,
  pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool,
  assets: CyberCityAssetBundle | null
): SubAgentRobotHandle {
  const root = new THREE.Group();
  const hex = STATUS_VISUAL_HEX[status];

  const eyeMat = new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 1.2,
    roughness: 0.2,
    toneMapped: true,
  });

  const pylon = new THREE.Mesh(pool.subPylon, pbr.heavySteelBeam);
  pylon.position.y = 0.48;
  pylon.castShadow = true;
  root.add(pylon);

  const head = new THREE.Group();
  head.position.y = 1.05;
  root.add(head);

  const dome = new THREE.Mesh(pool.subDome, pbr.gunmetalArmor);
  dome.castShadow = true;
  head.add(dome);

  const eye = new THREE.Mesh(pool.subEye, eyeMat);
  eye.rotation.x = Math.PI / 2;
  eye.position.set(0, 0, 0.23);
  head.add(eye);

  const ring = new THREE.Mesh(pool.subRing, pbr.titaniumHighlight);
  ring.rotation.x = Math.PI / 2;
  head.add(ring);

  let gearUnit: THREE.Object3D | null = null;
  if (assets?.gears) {
    gearUnit = assets.gears.scene.clone(true);
    gearUnit.scale.setScalar(0.14);
    gearUnit.position.set(0, 0.28, 0);
    gearUnit.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) {
        (c as THREE.Mesh).material = pbr.starkArmorGold;
      }
    });
    head.add(gearUnit);
  }

  return {
    root,
    update(t, st, phase) {
      const active = st === 'running';
      head.rotation.y = Math.sin(t * (active ? 2.6 : 0.8) + phase) * 0.45;
      ring.rotation.z = t * (active ? 3.2 : 0.7) + phase;
      if (gearUnit) {
        gearUnit.rotation.y = -t * (active ? 2.8 : 0.5);
      }
      eyeMat.emissiveIntensity = active ? 1.3 + Math.sin(t * 7 + phase) * 0.3 : 1.0;
    },
    setStatusColor(colorHex) {
      eyeMat.color.setHex(colorHex);
      eyeMat.emissive.setHex(colorHex);
    },
    dispose() {
      eyeMat.dispose();
    },
  };
}
