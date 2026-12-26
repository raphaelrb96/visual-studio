import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { MicrojobNodeStatus } from '@/lib/microjobs/types';
import { STATUS_VISUAL_HEX, type RobotArchetype } from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import {
  createHoloVolumeMaterial,
  type HologramUniformController,
} from './hologram-shader';

/**
 * Pool de Geometrias Compartilhadas para os 3 Níveis de Robôs
 * Permite duplicar dezenas de Agentes e Sub-Agentes sem duplicar vertex buffers na GPU.
 */
export class SharedRobotGeometryPool {
  public readonly geos: THREE.BufferGeometry[] = [];

  // Compartilhadas — Nível 2 (Stage Agent)
  public readonly pedestalBase: THREE.BufferGeometry;
  public readonly pelvis: THREE.BufferGeometry;
  public readonly torsoArmor: THREE.BufferGeometry;
  public readonly chestCore: THREE.BufferGeometry;
  public readonly shoulderPad: THREE.BufferGeometry;
  public readonly upperArm: THREE.BufferGeometry;
  public readonly forearm: THREE.BufferGeometry;
  public readonly headHelm: THREE.BufferGeometry;
  public readonly headVisor: THREE.BufferGeometry;
  public readonly spineFin: THREE.BufferGeometry;
  public readonly antenna: THREE.BufferGeometry;
  public readonly legSegment: THREE.BufferGeometry;

  // Compartilhadas — Nível 3 (Sub-Agent Drone/Arm)
  public readonly subBody: THREE.BufferGeometry;
  public readonly subRing: THREE.BufferGeometry;
  public readonly subEye: THREE.BufferGeometry;
  public readonly subPod: THREE.BufferGeometry;
  public readonly subPylon: THREE.BufferGeometry;

  constructor() {
    this.pedestalBase = this.track(new THREE.CylinderGeometry(0.46, 0.56, 0.14, 8));
    this.pelvis = this.track(new RoundedBoxGeometry(0.46, 0.18, 0.34, 2, 0.04));
    this.torsoArmor = this.track(new RoundedBoxGeometry(0.66, 0.56, 0.42, 3, 0.06));
    this.chestCore = this.track(new THREE.OctahedronGeometry(0.11, 1));
    this.shoulderPad = this.track(new RoundedBoxGeometry(0.24, 0.22, 0.32, 2, 0.05));
    this.upperArm = this.track(new THREE.CylinderGeometry(0.065, 0.055, 0.36, 10));
    this.forearm = this.track(new RoundedBoxGeometry(0.11, 0.34, 0.13, 2, 0.03));
    this.headHelm = this.track(new RoundedBoxGeometry(0.36, 0.28, 0.34, 3, 0.06));
    this.headVisor = this.track(new RoundedBoxGeometry(0.32, 0.08, 0.06, 2, 0.02));
    this.spineFin = this.track(new RoundedBoxGeometry(0.1, 0.46, 0.12, 2, 0.02));
    this.antenna = this.track(new THREE.CylinderGeometry(0.012, 0.02, 0.26, 8));
    this.legSegment = this.track(new RoundedBoxGeometry(0.16, 0.42, 0.2, 2, 0.03));

    this.subBody = this.track(new RoundedBoxGeometry(0.38, 0.26, 0.36, 3, 0.06));
    this.subRing = this.track(new THREE.TorusGeometry(0.28, 0.022, 8, 20));
    this.subEye = this.track(new THREE.SphereGeometry(0.085, 12, 12));
    this.subPod = this.track(new THREE.CylinderGeometry(0.045, 0.065, 0.22, 8));
    this.subPylon = this.track(new THREE.CylinderGeometry(0.035, 0.055, 0.48, 8));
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
  update: (t: number, targetYaw: number, isRunning: boolean) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 1 — ROBÔ ORQUESTRADOR SUPREMO ("APEX SOVEREIGN")
 * SINGLETON ÚNICO no universo 3D — instalado no topo da Torre do Orquestrador.
 */
export function createSupremeOrchestratorRobot(
  pbr: CyberPbrLibrary,
  holo: HologramUniformController
): SupremeOrchestratorHandle {
  const root = new THREE.Group();
  const localGeos: THREE.BufferGeometry[] = [];
  const localMats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    localGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    localMats.push(m);
    return m;
  };

  const accentEmissive = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5b800,
      emissive: 0xf5b800,
      emissiveIntensity: 2.2,
      metalness: 0.2,
      roughness: 0.15,
      toneMapped: false,
    })
  );

  const holoReactorMat = createHoloVolumeMaterial(holo, 0xf5b800, 0.85, 5.5);
  const holoCyanMat = createHoloVolumeMaterial(holo, 0x38bdf8, 0.55, 3.5);

  // Pedestal soberano hexagonal em camadas
  const dais1 = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(2.15, 2.45, 0.42, 8)),
    pbr.obsidianCarbonSteel
  );
  dais1.position.y = 0.21;
  dais1.castShadow = true;
  dais1.receiveShadow = true;
  root.add(dais1);

  const daisTrim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(2.12, 0.045, 8, 8)),
    pbr.sovereignGold
  );
  daisTrim.rotation.x = Math.PI / 2;
  daisTrim.rotation.z = Math.PI / 8;
  daisTrim.position.y = 0.43;
  root.add(daisTrim);

  // Corpo soberano articulado (gira em direção ao departamento em execução)
  const chassisPivot = new THREE.Group();
  chassisPivot.position.y = 0.44;
  root.add(chassisPivot);

  // Pernas monumentais blindadas em postura heróica
  for (const side of [-1, 1]) {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.52, 0, 0);

    const foot = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.46, 0.22, 0.72, 2, 0.05)),
      pbr.obsidianCarbonSteel
    );
    foot.position.set(0, 0.11, 0.08);
    foot.castShadow = true;

    const shin = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.36, 0.98, 0.42, 3, 0.06)),
      pbr.gunmetalArmor
    );
    shin.position.set(0, 0.68, -0.02);
    shin.castShadow = true;

    const kneeGold = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.28, 0.22, 0.24, 2, 0.04)),
      pbr.sovereignGold
    );
    kneeGold.position.set(0, 1.15, 0.16);

    const thigh = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.4, 0.85, 0.44, 3, 0.06)),
      pbr.obsidianCarbonSteel
    );
    thigh.position.set(0, 1.58, 0);
    thigh.castShadow = true;

    legGroup.add(foot, shin, kneeGold, thigh);
    chassisPivot.add(legGroup);
  }

  // Pélvis e cintura hidráulica
  const pelvis = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.36, 0.42, 0.76, 3, 0.08)),
    pbr.obsidianCarbonSteel
  );
  pelvis.position.y = 2.08;
  pelvis.castShadow = true;
  chassisPivot.add(pelvis);

  const waistCore = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.42, 0.52, 0.46, 8)),
    pbr.titaniumHighlight
  );
  waistCore.position.y = 2.46;
  chassisPivot.add(waistCore);

  // Torso Supremo (Armadura Obsidian & Gold + Reator Torácico Volumétrico)
  const upperBody = new THREE.Group();
  upperBody.position.y = 2.68;
  chassisPivot.add(upperBody);

  const chestMain = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(1.88, 1.38, 1.06, 4, 0.12)),
    pbr.obsidianCarbonSteel
  );
  chestMain.position.y = 0.68;
  chestMain.castShadow = true;
  upperBody.add(chestMain);

  // Placas peitorais douradas chanfradas
  for (const side of [-1, 1]) {
    const chestPlate = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.62, 0.78, 0.2, 3, 0.05)),
      pbr.sovereignGold
    );
    chestPlate.position.set(side * 0.52, 0.78, 0.52);
    chestPlate.rotation.y = -side * 0.18;
    upperBody.add(chestPlate);
  }

  // Reator central do Orquestrador Supremo
  const reactorHousing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.32, 0.06, 10, 16)),
    pbr.sovereignGold
  );
  reactorHousing.position.set(0, 0.74, 0.54);
  upperBody.add(reactorHousing);

  const reactorCore = new THREE.Mesh(
    trackGeo(new THREE.IcosahedronGeometry(0.24, 1)),
    holoReactorMat
  );
  reactorCore.position.set(0, 0.74, 0.56);
  upperBody.add(reactorCore);

  // Cabeça / Elmo Soberano com Coroa Geométrica & Visor Contínuo
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0.08);
  upperBody.add(headGroup);

  const helm = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.76, 0.64, 0.74, 3, 0.1)),
    pbr.obsidianCarbonSteel
  );
  helm.castShadow = true;
  headGroup.add(helm);

  const crownCrest = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.16, 0.42, 0.86, 2, 0.03)),
    pbr.sovereignGold
  );
  crownCrest.position.set(0, 0.32, -0.02);
  headGroup.add(crownCrest);

  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.1, 0.52, 0.16, 2, 0.02)),
      pbr.sovereignGold
    );
    horn.position.set(side * 0.36, 0.36, 0.05);
    horn.rotation.z = -side * 0.28;
    headGroup.add(horn);
  }

  const visor = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(0.68, 0.15, 0.14, 2, 0.03)),
    accentEmissive
  );
  visor.position.set(0, 0.04, 0.34);
  headGroup.add(visor);

  // Braços articulados de comando
  const buildArm = (side: -1 | 1): THREE.Group => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 1.18, 1.12, 0);

    const pauldron = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.62, 0.54, 0.82, 3, 0.08)),
      pbr.sovereignGold
    );
    pauldron.position.set(side * 0.06, 0.12, 0);
    pauldron.rotation.z = -side * 0.22;
    pauldron.castShadow = true;

    const bicep = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.82, 10)),
      pbr.gunmetalArmor
    );
    bicep.position.set(side * 0.08, -0.45, 0);

    const forearm = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(0.28, 0.86, 0.34, 2, 0.05)),
      pbr.obsidianCarbonSteel
    );
    forearm.position.set(side * 0.08, -1.08, 0.26);
    forearm.rotation.x = -0.62;
    forearm.castShadow = true;

    const wristEmitter = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.15, 0.03, 8, 12)),
      accentEmissive
    );
    wristEmitter.position.set(side * 0.08, -1.36, 0.54);
    wristEmitter.rotation.x = Math.PI / 2 - 0.62;

    shoulder.add(pauldron, bicep, forearm, wristEmitter);
    upperBody.add(shoulder);
    return shoulder;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Halo Giroscópico Dorsal (3 anéis contra-rotativos)
  const gyroRoot = new THREE.Group();
  gyroRoot.position.set(0, 1.05, -0.82);
  upperBody.add(gyroRoot);

  const gyroOuter = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.75, 0.045, 10, 48)),
    pbr.sovereignGold
  );
  const gyroMid = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.38, 0.035, 10, 40)),
    holoReactorMat
  );
  const gyroInner = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.02, 0.025, 8, 32)),
    holoCyanMat
  );
  gyroRoot.add(gyroOuter, gyroMid, gyroInner);

  // Arena Holográfica 360° flutuando ao redor da Cidadela do Orquestrador
  const arenaRing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.2, 3.2, 0.88, 36, 1, true)),
    holoReactorMat
  );
  arenaRing.position.y = 2.65;
  root.add(arenaRing);

  const arenaOrbitLine = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(3.35, 0.028, 8, 64)),
    accentEmissive
  );
  arenaOrbitLine.rotation.x = Math.PI / 2;
  arenaOrbitLine.position.y = 2.18;
  root.add(arenaOrbitLine);

  let currentYaw = 0;

  return {
    root,
    update(t, targetYaw, isRunning) {
      // Rotação suave em direção ao distrito ativo
      const delta = Math.atan2(Math.sin(targetYaw - currentYaw), Math.cos(targetYaw - currentYaw));
      currentYaw += delta * 0.045;
      chassisPivot.rotation.y = currentYaw;

      // Respiração mecânica sutil + comando dos braços
      upperBody.position.y = 2.68 + Math.sin(t * 1.9) * 0.045;
      headGroup.rotation.y = Math.sin(t * 0.9) * 0.16;

      const speed = isRunning ? 2.8 : 1.15;
      leftArm.rotation.x = -0.35 + Math.sin(t * speed) * (isRunning ? 0.24 : 0.09);
      rightArm.rotation.x = -0.35 + Math.cos(t * speed * 0.92) * (isRunning ? 0.24 : 0.09);

      // Giroscópio soberano e reator
      const gyroMult = isRunning ? 1.85 : 0.7;
      gyroOuter.rotation.z = t * 0.32 * gyroMult;
      gyroMid.rotation.x = t * 0.65 * gyroMult;
      gyroMid.rotation.y = t * 0.45 * gyroMult;
      gyroInner.rotation.z = -t * 1.05 * gyroMult;
      gyroInner.rotation.x = Math.sin(t * 0.8) * 0.5;

      reactorCore.rotation.y = t * 1.6;
      reactorCore.rotation.x = t * 0.9;
      arenaRing.rotation.y = -t * 0.18;
    },
    setStatusColor(hex) {
      accentEmissive.color.setHex(hex);
      accentEmissive.emissive.setHex(hex);
      (holoReactorMat.uniforms.uColor.value as THREE.Color).setHex(hex);
    },
    dispose() {
      for (const g of localGeos) g.dispose();
      for (const m of localMats) m.dispose();
    },
  };
}

export interface StageAgentRobotHandle {
  root: THREE.Group;
  update: (t: number, status: MicrojobNodeStatus, phase: number) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 2 — ROBÔ AGENTE DE TRABALHO ("STAGE UNIT")
 * Duplicável e escalável — 1 por Contêiner Modular de Vidro.
 */
export function createStageAgentRobot(
  opts: {
    archetype: RobotArchetype;
    status: MicrojobNodeStatus;
  },
  pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool
): StageAgentRobotHandle {
  const root = new THREE.Group();
  const statusHex = STATUS_VISUAL_HEX[opts.status];

  const statusMat = new THREE.MeshStandardMaterial({
    color: statusHex,
    emissive: statusHex,
    emissiveIntensity: opts.status === 'running' ? 2.4 : 1.5,
    metalness: 0.2,
    roughness: 0.2,
    toneMapped: false,
  });

  // Base de acoplamento no deck do contêiner
  const base = new THREE.Mesh(pool.pedestalBase, pbr.obsidianCarbonSteel);
  base.position.y = 0.07;
  base.receiveShadow = true;
  root.add(base);

  // Pernas articuladas
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(pool.legSegment, pbr.gunmetalArmor);
    leg.position.set(side * 0.17, 0.34, 0);
    leg.castShadow = true;
    root.add(leg);
  }

  const pelvis = new THREE.Mesh(pool.pelvis, pbr.obsidianCarbonSteel);
  pelvis.position.y = 0.62;
  root.add(pelvis);

  // Torso pivô
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.72;
  root.add(torsoGroup);

  const armorMat =
    opts.archetype === 'planning'
      ? pbr.obsidianCarbonSteel
      : opts.archetype === 'human'
        ? pbr.titaniumHighlight
        : pbr.gunmetalArmor;

  const torso = new THREE.Mesh(pool.torsoArmor, armorMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  torsoGroup.add(torso);

  // Acento metálico no peito conforme arquétipo
  const chestCore = new THREE.Mesh(pool.chestCore, statusMat);
  chestCore.position.set(0, 0.32, 0.22);
  torsoGroup.add(chestCore);

  const spineFin = new THREE.Mesh(
    pool.spineFin,
    opts.archetype === 'planning' ? pbr.sovereignGold : pbr.titaniumHighlight
  );
  spineFin.position.set(0, 0.3, -0.22);
  torsoGroup.add(spineFin);

  // Cabeça & Visor Óptico
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, 0.02);
  torsoGroup.add(headGroup);

  const helm = new THREE.Mesh(pool.headHelm, pbr.obsidianCarbonSteel);
  helm.castShadow = true;
  headGroup.add(helm);

  const visor = new THREE.Mesh(pool.headVisor, statusMat);
  visor.position.set(0, 0.02, 0.16);
  headGroup.add(visor);

  // Detalhes distintos por arquétipo (planning / ai / code / human)
  if (opts.archetype === 'ai') {
    for (const side of [-1, 1]) {
      const ant = new THREE.Mesh(pool.antenna, pbr.titaniumHighlight);
      ant.position.set(side * 0.14, 0.24, -0.04);
      ant.rotation.z = -side * 0.2;
      headGroup.add(ant);
    }
  } else if (opts.archetype === 'planning') {
    const crest = new THREE.Mesh(pool.headVisor, pbr.sovereignGold);
    crest.scale.set(0.4, 1.4, 3.8);
    crest.position.set(0, 0.18, 0);
    headGroup.add(crest);
  } else if (opts.archetype === 'code') {
    const sensor = new THREE.Mesh(pool.shoulderPad, pbr.titaniumHighlight);
    sensor.scale.set(0.9, 0.45, 0.75);
    sensor.position.set(0, 0.18, 0.04);
    headGroup.add(sensor);
  }

  // Braços articulados operando as telas holográficas à frente (+Z)
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.44, 0.48, 0);

    const pad = new THREE.Mesh(
      pool.shoulderPad,
      opts.archetype === 'planning' ? pbr.sovereignGold : pbr.obsidianCarbonSteel
    );
    pad.castShadow = true;

    const upper = new THREE.Mesh(pool.upperArm, pbr.rubberJointMat);
    upper.position.set(0, -0.22, 0.04);
    upper.rotation.x = -0.35;

    const lower = new THREE.Mesh(pool.forearm, pbr.gunmetalArmor);
    lower.position.set(0, -0.4, 0.26);
    lower.rotation.x = -1.15;

    arm.add(pad, upper, lower);
    torsoGroup.add(arm);
    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  return {
    root,
    update(t, status, phase) {
      const isRunning = status === 'running';
      const isError = status === 'error';
      const isWaiting = status === 'waiting_approval';

      torsoGroup.position.y = 0.72 + Math.sin(t * 2.6 + phase) * 0.018;
      chestCore.rotation.y = t * (isRunning ? 3.5 : 1.0) + phase;

      if (isRunning) {
        // Manipulando intensamente os painéis holográficos
        leftArm.rotation.x = -0.45 + Math.sin(t * 9.5 + phase) * 0.22;
        rightArm.rotation.x = -0.45 + Math.cos(t * 9.5 + phase) * 0.22;
        leftArm.rotation.z = 0.12 + Math.sin(t * 4.2 + phase) * 0.08;
        rightArm.rotation.z = -0.12 - Math.cos(t * 4.2 + phase) * 0.08;
        headGroup.rotation.y = Math.sin(t * 3.2 + phase) * 0.26;
        headGroup.rotation.x = 0.08 + Math.sin(t * 5.0 + phase) * 0.06;
        statusMat.emissiveIntensity = 1.9 + Math.sin(t * 8 + phase) * 0.7;
      } else if (isError) {
        leftArm.rotation.x = -1.1 + Math.sin(t * 10) * 0.18;
        rightArm.rotation.x = -1.1 - Math.sin(t * 10) * 0.18;
        headGroup.rotation.y = Math.sin(t * 12) * 0.35;
        statusMat.emissiveIntensity = Math.sin(t * 10) > 0 ? 3.0 : 0.4;
      } else if (isWaiting) {
        leftArm.rotation.x = -0.25;
        rightArm.rotation.x = -0.65 + Math.sin(t * 3.0 + phase) * 0.12;
        headGroup.rotation.y = Math.sin(t * 1.4 + phase) * 0.28;
        statusMat.emissiveIntensity = 1.6 + Math.sin(t * 4.0) * 0.5;
      } else {
        leftArm.rotation.x = -0.22 + Math.sin(t * 1.5 + phase) * 0.05;
        rightArm.rotation.x = -0.22 + Math.cos(t * 1.5 + phase) * 0.05;
        headGroup.rotation.y = Math.sin(t * 0.9 + phase) * 0.15;
        statusMat.emissiveIntensity = status === 'done' ? 1.5 : 0.6;
      }
    },
    setStatusColor(hex) {
      statusMat.color.setHex(hex);
      statusMat.emissive.setHex(hex);
    },
    dispose() {
      statusMat.dispose();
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
 * NÍVEL 3 — ROBÔ SUB-AGENTE ("SUB-UNIT / DRONE-ARM")
 * Unidade compacta mecânica sobre pilone retrátil/estabilizador para cada branch/sub-tarefa.
 */
export function createSubAgentRobot(
  status: MicrojobNodeStatus,
  pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool
): SubAgentRobotHandle {
  const root = new THREE.Group();
  const hex = STATUS_VISUAL_HEX[status];

  const eyeMat = new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: status === 'running' ? 2.4 : 1.4,
    roughness: 0.15,
    toneMapped: false,
  });

  // Pilone de suporte físico ancorado no piso/trilho do contêiner
  const pylon = new THREE.Mesh(pool.subPylon, pbr.obsidianCarbonSteel);
  pylon.position.y = 0.24;
  root.add(pylon);

  // Cabeça/Corpo robótico articulado no topo do pilone
  const headUnit = new THREE.Group();
  headUnit.position.y = 0.58;
  root.add(headUnit);

  const body = new THREE.Mesh(pool.subBody, pbr.gunmetalArmor);
  body.castShadow = true;
  headUnit.add(body);

  const eye = new THREE.Mesh(pool.subEye, eyeMat);
  eye.position.set(0, 0, 0.17);
  headUnit.add(eye);

  const gyroRing = new THREE.Mesh(pool.subRing, pbr.titaniumHighlight);
  gyroRing.rotation.x = Math.PI / 2;
  headUnit.add(gyroRing);

  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(pool.subPod, pbr.obsidianCarbonSteel);
    pod.position.set(side * 0.24, -0.02, 0.04);
    pod.rotation.x = Math.PI / 2;
    headUnit.add(pod);
  }

  return {
    root,
    update(t, st, phase) {
      const active = st === 'running';
      headUnit.position.y = 0.58 + Math.sin(t * (active ? 6.0 : 2.2) + phase) * 0.035;
      headUnit.rotation.y = Math.sin(t * (active ? 3.2 : 1.1) + phase) * 0.4;
      gyroRing.rotation.z = t * (active ? 4.5 : 1.1) + phase;
      eyeMat.emissiveIntensity = active ? 2.0 + Math.sin(t * 9 + phase) * 0.8 : 1.3;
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
