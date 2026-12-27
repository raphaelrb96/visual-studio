import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { MicrojobNodeStatus } from '@/lib/microjobs/types';
import { STATUS_VISUAL_HEX, type RobotArchetype } from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import type { CyberCityAssetBundle } from './asset-loader';
import type { HologramUniformController } from './hologram-shader';

/**
 * ROBÔS AUTORAIS ARTICULADOS DE ALTA FIDELIDADE (MESMO TAMANHO 3.85m NOS 3 NÍVEIS!)
 *
 * - Todos os 3 níveis (Sub-Agente, Agente da Etapa e Orquestrador Supremo) têm a MESMA ALTURA (~3.85m),
 *   diferenciados por força, blindagem, turbinagem e equipamentos integrados!
 * - Acabamento 100% fosco/acetinado sólido (metalness <= 0.16, roughness >= 0.46) — ZERO aspecto metálico transparente.
 * - Cadeia articular completa:
 *   - Pernas funcionais (quadril + coxa + pistão + joelho + canela + tornozelo + pé) para caminhar e pular.
 *   - Tronco + Cabeça detalhada com Visor OLED 512×512 soldado em `headPivot` (4 expressões + piscadas).
 *   - Braços articulados + Mão com 5 DEDOS articulados em cada mão + `rightWeaponMount` para o Rifle Laser!
 */

export type FriendlyRobotBehaviorState = 'trabalho' | 'repouso' | 'interacao';
export type RobotHierarchyTier = 'subagent' | 'agent' | 'orchestrator';
export type RobotFaceMood = 'repouso' | 'trabalho' | 'interacao' | 'laser_combat' | 'gauntlet_magic';

export interface OrchestratorMissionPose {
  action: 'walk' | 'pickup' | 'aim' | 'fire' | 'gauntlet_raise';
  worldYaw?: number;
  recoil?: number;
  walkPhase?: number;
  aimPitch?: number;
}

export class SharedRobotGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  public readonly floorHalo: THREE.BufferGeometry;
  public readonly telepathyRing: THREE.BufferGeometry;

  // Pernas & Pés funcionais
  public readonly pelvisBlock: THREE.BufferGeometry;
  public readonly hipJoint: THREE.BufferGeometry;
  public readonly thighShell: THREE.BufferGeometry;
  public readonly pistonRod: THREE.BufferGeometry;
  public readonly kneeCap: THREE.BufferGeometry;
  public readonly shinArmor: THREE.BufferGeometry;
  public readonly bootMain: THREE.BufferGeometry;
  public readonly bootToe: THREE.BufferGeometry;

  // Tronco & Cabeça detalhada
  public readonly waistCore: THREE.BufferGeometry;
  public readonly chestCore: THREE.BufferGeometry;
  public readonly chestSubPlate: THREE.BufferGeometry;
  public readonly chestOrchPlate: THREE.BufferGeometry;
  public readonly arcRing: THREE.BufferGeometry;
  public readonly arcCore: THREE.BufferGeometry;
  public readonly neckColumn: THREE.BufferGeometry;
  public readonly helmetMain: THREE.BufferGeometry;
  public readonly helmetEarPod: THREE.BufferGeometry;
  public readonly helmetVisorBezel: THREE.BufferGeometry;
  public readonly facePlane: THREE.BufferGeometry;
  public readonly antennaStem: THREE.BufferGeometry;
  public readonly antennaTip: THREE.BufferGeometry;
  public readonly orchCrown: THREE.BufferGeometry;

  // Braços & Mão com 5 Dedos Articulados
  public readonly shoulderBall: THREE.BufferGeometry;
  public readonly upperArmMesh: THREE.BufferGeometry;
  public readonly elbowJoint: THREE.BufferGeometry;
  public readonly forearmMesh: THREE.BufferGeometry;
  public readonly forearmShield: THREE.BufferGeometry;
  public readonly palmMesh: THREE.BufferGeometry;
  public readonly fingerProx: THREE.BufferGeometry;
  public readonly fingerDist: THREE.BufferGeometry;
  public readonly thumbSeg: THREE.BufferGeometry;

  // Upgrades de Hierarquia (Agente & Orquestrador)
  public readonly pauldronAgent: THREE.BufferGeometry;
  public readonly pauldronOrch: THREE.BufferGeometry;
  public readonly pauldronTrim: THREE.BufferGeometry;
  public readonly packCompact: THREE.BufferGeometry;
  public readonly packReactorCell: THREE.BufferGeometry;
  public readonly orchThrusterPod: THREE.BufferGeometry;
  public readonly orchThrusterNozzle: THREE.BufferGeometry;
  public readonly orchWingFin: THREE.BufferGeometry;

  constructor() {
    this.floorHalo = this.track(new THREE.RingGeometry(0.62, 0.78, 32));
    this.telepathyRing = this.track(new THREE.TorusGeometry(0.28, 0.016, 8, 28));

    // Escala base ~2.20m -> multiplicada por 1.75 => 3.85m exatos!
    this.pelvisBlock = this.track(new RoundedBoxGeometry(0.46, 0.2, 0.3, 3, 0.05));
    this.hipJoint = this.track(new THREE.SphereGeometry(0.11, 12, 10));
    this.thighShell = this.track(new RoundedBoxGeometry(0.19, 0.44, 0.22, 3, 0.05));
    this.pistonRod = this.track(new THREE.CylinderGeometry(0.032, 0.032, 0.38, 10));
    this.kneeCap = this.track(new RoundedBoxGeometry(0.16, 0.16, 0.16, 2, 0.04));
    this.shinArmor = this.track(new RoundedBoxGeometry(0.18, 0.46, 0.21, 3, 0.045));
    this.bootMain = this.track(new RoundedBoxGeometry(0.21, 0.12, 0.32, 3, 0.04));
    this.bootToe = this.track(new RoundedBoxGeometry(0.19, 0.09, 0.14, 2, 0.03));

    this.waistCore = this.track(new RoundedBoxGeometry(0.36, 0.22, 0.26, 3, 0.05));
    this.chestCore = this.track(new RoundedBoxGeometry(0.54, 0.52, 0.36, 4, 0.09));
    this.chestSubPlate = this.track(new RoundedBoxGeometry(0.32, 0.22, 0.06, 2, 0.02));
    this.chestOrchPlate = this.track(new RoundedBoxGeometry(0.64, 0.44, 0.42, 4, 0.08));
    this.arcRing = this.track(new THREE.TorusGeometry(0.1, 0.022, 10, 24));
    this.arcCore = this.track(new THREE.CircleGeometry(0.075, 20));
    this.neckColumn = this.track(new THREE.CylinderGeometry(0.1, 0.12, 0.14, 14));

    this.helmetMain = this.track(new RoundedBoxGeometry(0.44, 0.4, 0.42, 4, 0.11));
    this.helmetEarPod = this.track(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 16));
    this.helmetVisorBezel = this.track(new RoundedBoxGeometry(0.38, 0.27, 0.06, 3, 0.04));
    this.facePlane = this.track(new THREE.PlaneGeometry(0.33, 0.22));
    this.antennaStem = this.track(new THREE.CylinderGeometry(0.014, 0.018, 0.18, 8));
    this.antennaTip = this.track(new THREE.SphereGeometry(0.03, 10, 8));
    this.orchCrown = this.track(new RoundedBoxGeometry(0.16, 0.12, 0.38, 2, 0.03));

    this.shoulderBall = this.track(new THREE.SphereGeometry(0.11, 12, 10));
    this.upperArmMesh = this.track(new RoundedBoxGeometry(0.15, 0.34, 0.16, 3, 0.04));
    this.elbowJoint = this.track(new THREE.SphereGeometry(0.085, 10, 8));
    this.forearmMesh = this.track(new RoundedBoxGeometry(0.14, 0.32, 0.15, 3, 0.04));
    this.forearmShield = this.track(new RoundedBoxGeometry(0.07, 0.26, 0.18, 2, 0.02));
    this.palmMesh = this.track(new RoundedBoxGeometry(0.11, 0.11, 0.06, 2, 0.02));
    this.fingerProx = this.track(new RoundedBoxGeometry(0.024, 0.065, 0.024, 1, 0.008));
    this.fingerDist = this.track(new RoundedBoxGeometry(0.021, 0.055, 0.021, 1, 0.007));
    this.thumbSeg = this.track(new RoundedBoxGeometry(0.026, 0.06, 0.026, 1, 0.008));

    this.pauldronAgent = this.track(new RoundedBoxGeometry(0.24, 0.18, 0.26, 3, 0.045));
    this.pauldronOrch = this.track(new RoundedBoxGeometry(0.32, 0.24, 0.34, 3, 0.055));
    this.pauldronTrim = this.track(new THREE.BoxGeometry(0.24, 0.032, 0.28));
    this.packCompact = this.track(new RoundedBoxGeometry(0.34, 0.36, 0.14, 3, 0.04));
    this.packReactorCell = this.track(new THREE.CylinderGeometry(0.05, 0.05, 0.32, 12));
    this.orchThrusterPod = this.track(new THREE.CylinderGeometry(0.11, 0.14, 0.42, 14));
    this.orchThrusterNozzle = this.track(new THREE.CylinderGeometry(0.085, 0.115, 0.1, 14));
    this.orchWingFin = this.track(new RoundedBoxGeometry(0.24, 0.56, 0.05, 2, 0.02));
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

interface FingerRig {
  proximal: THREE.Group;
  distal: THREE.Group;
}

interface HandRig {
  wristPivot: THREE.Group;
  thumbPivot: THREE.Group;
  fingers: FingerRig[];
  weaponMount: THREE.Group;
}

interface LegRig {
  hipPivot: THREE.Group;
  kneePivot: THREE.Group;
  anklePivot: THREE.Group;
}

interface ArmRig {
  shoulderPivot: THREE.Group;
  elbowPivot: THREE.Group;
  gauntletMount: THREE.Group;
  hand: HandRig;
}

interface CustomRobotRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  pelvisPivot: THREE.Group;
  waistPivot: THREE.Group;
  chestPivot: THREE.Group;
  headPivot: THREE.Group;
  leftLeg: LegRig;
  rightLeg: LegRig;
  leftArm: ArmRig;
  rightArm: ArmRig;
  arcRingMesh: THREE.Mesh | null;
  thrusterGlowMat: THREE.MeshStandardMaterial | null;
  faceCanvas: HTMLCanvasElement;
  faceTex: THREE.CanvasTexture;
  lastFaceKey: string;
  telepathyGroup: THREE.Group;
  telepathyRings: THREE.Mesh[];
  telepathyMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  accentMat: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function drawDetailedFaceExpression(
  canvas: HTMLCanvasElement,
  mood: RobotFaceMood,
  blink: boolean,
  accentCss: string
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Fundo OLED profundo + matriz de subpixels discreta
  ctx.fillStyle = '#050910';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 2;
  for (let x = 24; x < w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 24; y < h; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const primary =
    mood === 'laser_combat' ? '#ff3b30' : mood === 'gauntlet_magic' ? '#fde047' : accentCss;
  ctx.strokeStyle = primary;
  ctx.fillStyle = primary;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (blink && mood !== 'laser_combat' && mood !== 'gauntlet_magic') {
    ctx.lineWidth = 14;
    for (const ex of [w * 0.31, w * 0.69]) {
      ctx.beginPath();
      ctx.moveTo(ex - 42, h * 0.44);
      ctx.lineTo(ex + 42, h * 0.44);
      ctx.stroke();
    }
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.68, 34, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
    return;
  }

  if (mood === 'interacao') {
    // Bochechas fofas sutis + Olhos sorridentes ^ ^ + Sorriso amplo
    ctx.fillStyle = 'rgba(244, 114, 182, 0.28)';
    for (const bx of [w * 0.18, w * 0.82]) {
      ctx.beginPath();
      ctx.ellipse(bx, h * 0.62, 24, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = primary;
    ctx.lineWidth = 16;
    for (const ex of [w * 0.31, w * 0.69]) {
      ctx.beginPath();
      ctx.arc(ex, h * 0.48, 36, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.62, 52, 0.16 * Math.PI, 0.84 * Math.PI);
    ctx.stroke();
  } else if (mood === 'laser_combat') {
    // Modo Combate Laser: olhos vermelhos intensos > < + mira tática central!
    ctx.lineWidth = 16;
    // Sobrancelhas cerradas
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.26);
    ctx.lineTo(w * 0.42, h * 0.38);
    ctx.moveTo(w * 0.82, h * 0.26);
    ctx.lineTo(w * 0.58, h * 0.38);
    ctx.stroke();

    for (const ex of [w * 0.31, w * 0.69]) {
      ctx.beginPath();
      ctx.roundRect(ex - 36, h * 0.38, 72, 40, 14);
      ctx.fill();
    }
    // Grade vocal de alerta
    ctx.lineWidth = 10;
    for (let i = -2; i <= 2; i++) {
      const bx = w * 0.5 + i * 26;
      ctx.beginPath();
      ctx.moveTo(bx, h * 0.72);
      ctx.lineTo(bx, h * 0.82);
      ctx.stroke();
    }
  } else if (mood === 'gauntlet_magic') {
    // Modo Manopla Mágica: olhos dourados radiantes com aura violeta-âmbar!
    ctx.fillStyle = 'rgba(168, 85, 247, 0.36)';
    for (const ex of [w * 0.31, w * 0.69]) {
      ctx.beginPath();
      ctx.arc(ex, h * 0.43, 62, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const ex of [w * 0.31, w * 0.69]) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(ex, h * 0.43, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(ex, h * 0.43, 22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.66, 46, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (mood === 'trabalho') {
    // Modo Trabalho: olhos concentrados com brilho de pupila + sobrancelhas + barra de dados
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(w * 0.21, h * 0.25);
    ctx.lineTo(w * 0.4, h * 0.29);
    ctx.moveTo(w * 0.79, h * 0.25);
    ctx.lineTo(w * 0.6, h * 0.29);
    ctx.stroke();

    for (const ex of [w * 0.31, w * 0.69]) {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.roundRect(ex - 34, h * 0.33, 68, 76, 24);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 12, h * 0.41, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = primary;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(w * 0.34, h * 0.76);
    ctx.lineTo(w * 0.66, h * 0.76);
    ctx.stroke();
  } else {
    // Modo Repouso: olhos expressivos grandes com pupila + sorriso simpático
    for (const ex of [w * 0.31, w * 0.69]) {
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.arc(ex, h * 0.44, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 11, h * 0.39, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = primary;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.65, 36, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
}

function buildCustomArticulatedRobotRig(opts: {
  pool: SharedRobotGeometryPool;
  tier: RobotHierarchyTier;
  armorHex: number;
  jointHex: number;
  trimHex: number;
  eyeHex: number;
}): CustomRobotRig {
  const { pool, tier, armorHex, jointHex, trimHex, eyeHex } = opts;
  const isAgent = tier === 'agent';
  const isOrch = tier === 'orchestrator';

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  // MESMA ALTURA (~3.85m) em todos os 3 níveis!
  bodyPivot.scale.setScalar(1.75);
  root.add(bodyPivot);

  // Materiais 100% FOSC0 / ACETINADO SÓLIDO (nunca metal escuro refletindo o vazio!)
  const armorMat = new THREE.MeshStandardMaterial({
    color: armorHex,
    metalness: 0.08,
    roughness: 0.52,
    envMapIntensity: 0.26,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: jointHex,
    metalness: 0.14,
    roughness: 0.58,
    envMapIntensity: 0.22,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    metalness: 0.16,
    roughness: 0.44,
    envMapIntensity: 0.3,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: eyeHex,
    emissive: eyeHex,
    emissiveIntensity: 1.05,
    metalness: 0.05,
    roughness: 0.25,
    toneMapped: true,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    color: eyeHex,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
  });
  const telepathyMat = new THREE.MeshBasicMaterial({
    color: eyeHex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Halo discreto no chão
  const halo = new THREE.Mesh(pool.floorHalo, ringMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.02;
  bodyPivot.add(halo);

  // ── 1. PELVIS & PERNAS FUNCIONAIS (QUADRIL -> JOELHO -> TORNOZELO -> PÉ) ──
  const pelvisPivot = new THREE.Group();
  pelvisPivot.position.set(0, 1.08, 0);
  bodyPivot.add(pelvisPivot);

  const pelvisMesh = new THREE.Mesh(pool.pelvisBlock, jointMat);
  pelvisMesh.castShadow = true;
  pelvisPivot.add(pelvisMesh);

  const buildLeg = (side: -1 | 1): LegRig => {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(side * 0.16, -0.06, 0);
    pelvisPivot.add(hipPivot);

    const hipBall = new THREE.Mesh(pool.hipJoint, jointMat);
    const thigh = new THREE.Mesh(pool.thighShell, armorMat);
    thigh.position.set(0, -0.22, 0);
    thigh.castShadow = true;
    if (isOrch) thigh.scale.set(1.22, 1, 1.18);
    else if (isAgent) thigh.scale.set(1.1, 1, 1.08);

    const piston = new THREE.Mesh(pool.pistonRod, trimMat);
    piston.position.set(side * 0.095, -0.22, -0.05);
    hipPivot.add(hipBall, thigh, piston);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.46, 0);
    hipPivot.add(kneePivot);

    const kneeCap = new THREE.Mesh(pool.kneeCap, isOrch ? trimMat : jointMat);
    kneeCap.position.set(0, 0, 0.04);
    const shin = new THREE.Mesh(pool.shinArmor, armorMat);
    shin.position.set(0, -0.24, 0);
    shin.castShadow = true;
    if (isOrch) shin.scale.set(1.2, 1, 1.18);
    else if (isAgent) shin.scale.set(1.08, 1, 1.08);
    kneePivot.add(kneeCap, shin);

    const anklePivot = new THREE.Group();
    anklePivot.position.set(0, -0.48, 0);
    kneePivot.add(anklePivot);

    const bootMain = new THREE.Mesh(pool.bootMain, jointMat);
    bootMain.position.set(0, -0.02, 0.03);
    bootMain.castShadow = true;
    const bootToe = new THREE.Mesh(pool.bootToe, isOrch ? trimMat : armorMat);
    bootToe.position.set(0, -0.035, 0.17);
    anklePivot.add(bootMain, bootToe);

    return { hipPivot, kneePivot, anklePivot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // ── 2. CINTURA & TRONCO (DIFERENCIADOS POR NÍVEL DE FORÇA E TURBINAGEM!) ──
  const waistPivot = new THREE.Group();
  waistPivot.position.set(0, 0.14, 0);
  pelvisPivot.add(waistPivot);

  const waistMesh = new THREE.Mesh(pool.waistCore, jointMat);
  waistMesh.position.y = 0.08;
  waistPivot.add(waistMesh);

  const chestPivot = new THREE.Group();
  chestPivot.position.set(0, 0.22, 0);
  waistPivot.add(chestPivot);

  let arcRingMesh: THREE.Mesh | null = null;
  let thrusterGlowMat: THREE.MeshStandardMaterial | null = null;

  if (isOrch) {
    // ORQUESTRADOR: o mais musculoso, blindado e turbinado!
    const heavyChest = new THREE.Mesh(pool.chestOrchPlate, armorMat);
    heavyChest.position.y = 0.24;
    heavyChest.castShadow = true;
    chestPivot.add(heavyChest);

    const arcRing = new THREE.Mesh(pool.arcRing, trimMat);
    arcRing.position.set(0, 0.27, 0.215);
    const arcCore = new THREE.Mesh(pool.arcCore, accentMat);
    arcCore.position.set(0, 0.27, 0.218);
    chestPivot.add(arcRing, arcCore);
    arcRingMesh = arcRing;

    // Turbinas / Propulsores Dorsais Duplos + Asas Douradas
    thrusterGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf5b800,
      emissive: 0xf5b800,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    });
    for (const side of [-1, 1] as const) {
      const pod = new THREE.Mesh(pool.orchThrusterPod, jointMat);
      pod.position.set(side * 0.18, 0.26, -0.25);
      pod.rotation.x = 0.14;
      const nozzle = new THREE.Mesh(pool.orchThrusterNozzle, thrusterGlowMat);
      nozzle.position.set(side * 0.18, 0.04, -0.28);
      nozzle.rotation.x = 0.14;
      const wing = new THREE.Mesh(pool.orchWingFin, trimMat);
      wing.position.set(side * 0.36, 0.34, -0.24);
      wing.rotation.set(-0.12, side * -0.25, side * -0.28);
      chestPivot.add(pod, nozzle, wing);
    }
  } else {
    const chest = new THREE.Mesh(pool.chestCore, armorMat);
    chest.position.y = 0.23;
    if (isAgent) chest.scale.set(1.12, 1.04, 1.08);
    chest.castShadow = true;
    chestPivot.add(chest);

    const chestPlate = new THREE.Mesh(pool.chestSubPlate, isAgent ? trimMat : jointMat);
    chestPlate.position.set(0, 0.26, 0.18);
    const chestBar = new THREE.Mesh(pool.arcCore, accentMat);
    chestBar.scale.set(0.85, 0.45, 1);
    chestBar.position.set(0, 0.26, 0.215);
    chestPivot.add(chestPlate, chestBar);

    // Mochila: compacta no Sub-Agente; Reator Duplo no Agente
    const pack = new THREE.Mesh(pool.packCompact, jointMat);
    pack.position.set(0, 0.24, -0.22);
    chestPivot.add(pack);
    if (isAgent) {
      for (const side of [-1, 1] as const) {
        const cell = new THREE.Mesh(pool.packReactorCell, accentMat);
        cell.position.set(side * 0.11, 0.25, -0.28);
        chestPivot.add(cell);
      }
    }
  }

  // ── 3. PESCOÇO & CABEÇA COM VISOR OLED SOLDADO EM `headPivot` ──
  const neck = new THREE.Mesh(pool.neckColumn, jointMat);
  neck.position.set(0, 0.52, 0);
  chestPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.74, 0);
  chestPivot.add(headPivot);

  const helmet = new THREE.Mesh(pool.helmetMain, armorMat);
  helmet.castShadow = true;
  headPivot.add(helmet);

  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(pool.helmetEarPod, isOrch ? trimMat : jointMat);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(side * 0.23, 0, 0);
    headPivot.add(ear);
  }

  if (isOrch) {
    const crown = new THREE.Mesh(pool.orchCrown, trimMat);
    crown.position.set(0, 0.23, 0);
    headPivot.add(crown);
  } else if (isAgent) {
    for (const side of [-1, 1] as const) {
      const ant = new THREE.Mesh(pool.antennaStem, trimMat);
      ant.position.set(side * 0.15, 0.26, -0.04);
      const tip = new THREE.Mesh(pool.antennaTip, accentMat);
      tip.position.set(side * 0.15, 0.36, -0.04);
      headPivot.add(ant, tip);
    }
  } else {
    const ant = new THREE.Mesh(pool.antennaStem, jointMat);
    ant.position.set(0, 0.25, -0.02);
    const tip = new THREE.Mesh(pool.antennaTip, accentMat);
    tip.position.set(0, 0.34, -0.02);
    headPivot.add(ant, tip);
  }

  // Moldura + Visor Facial OLED 512×512 SOLDADO diretamente em `headPivot` (NUNCA descola!)
  const visorBezel = new THREE.Mesh(pool.helmetVisorBezel, jointMat);
  visorBezel.position.set(0, 0, 0.2);
  headPivot.add(visorBezel);

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 512;
  faceCanvas.height = 512;
  drawDetailedFaceExpression(faceCanvas, 'repouso', false, '#86efac');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, toneMapped: false });
  const faceMesh = new THREE.Mesh(pool.facePlane, faceMat);
  faceMesh.position.set(0, 0, 0.234);
  headPivot.add(faceMesh);

  // Ondas de Telepatia saindo da cabeça
  const telepathyGroup = new THREE.Group();
  telepathyGroup.position.set(0, 0.18, 0.18);
  telepathyGroup.visible = false;
  headPivot.add(telepathyGroup);

  const telepathyRings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(pool.telepathyRing, telepathyMat);
    telepathyGroup.add(r);
    telepathyRings.push(r);
  }

  // ── 4. BRAÇOS ARTICULADOS + MÃO COM 5 DEDOS ARTICULADOS + ENCAIXE DO RIFLE LASER ──
  const buildArm = (side: -1 | 1): ArmRig => {
    const shoulderX = isOrch ? side * 0.42 : isAgent ? side * 0.36 : side * 0.32;
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(shoulderX, 0.42, 0);
    chestPivot.add(shoulderPivot);

    const sBall = new THREE.Mesh(pool.shoulderBall, jointMat);
    shoulderPivot.add(sBall);

    // Ombreira acoplada ao ombro conforme hierarquia
    if (isOrch) {
      const pOrch = new THREE.Mesh(pool.pauldronOrch, armorMat);
      pOrch.position.set(side * 0.05, 0.08, 0);
      pOrch.rotation.z = side * -0.2;
      const pTrim = new THREE.Mesh(pool.pauldronTrim, trimMat);
      pTrim.position.set(side * 0.05, 0.18, 0);
      pTrim.rotation.z = side * -0.2;
      shoulderPivot.add(pOrch, pTrim);
    } else if (isAgent) {
      const pAgent = new THREE.Mesh(pool.pauldronAgent, trimMat);
      pAgent.position.set(side * 0.04, 0.07, 0);
      pAgent.rotation.z = side * -0.18;
      shoulderPivot.add(pAgent);
    }

    const upperArm = new THREE.Mesh(pool.upperArmMesh, armorMat);
    upperArm.position.set(0, -0.19, 0);
    upperArm.castShadow = true;
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.37, 0);
    shoulderPivot.add(elbowPivot);

    const elbow = new THREE.Mesh(pool.elbowJoint, jointMat);
    const forearm = new THREE.Mesh(pool.forearmMesh, armorMat);
    forearm.position.set(0, -0.18, 0);
    forearm.castShadow = true;
    elbowPivot.add(elbow, forearm);

    if (isAgent || isOrch) {
      const shield = new THREE.Mesh(pool.forearmShield, isOrch ? trimMat : jointMat);
      shield.position.set(side * 0.08, -0.18, 0);
      elbowPivot.add(shield);
    }

    const wristPivot = new THREE.Group();
    wristPivot.position.set(0, -0.36, 0);
    elbowPivot.add(wristPivot);

    const palm = new THREE.Mesh(pool.palmMesh, jointMat);
    palm.position.set(0, -0.055, 0);
    wristPivot.add(palm);

    // Polegar articulado
    const thumbPivot = new THREE.Group();
    thumbPivot.position.set(-side * 0.052, -0.035, 0.025);
    thumbPivot.rotation.z = side * -0.55;
    wristPivot.add(thumbPivot);
    const thumbMesh = new THREE.Mesh(pool.thumbSeg, trimMat);
    thumbMesh.position.y = -0.028;
    thumbPivot.add(thumbMesh);

    // 4 Dedos articulados (indicador, médio, anelar, mínimo) com falange proximal e distal!
    const fingers: FingerRig[] = [];
    for (let f = 0; f < 4; f++) {
      const fx = -0.038 + f * 0.025;
      const prox = new THREE.Group();
      prox.position.set(0, -0.105, fx);
      wristPivot.add(prox);

      const proxMesh = new THREE.Mesh(pool.fingerProx, armorMat);
      proxMesh.position.y = -0.03;
      prox.add(proxMesh);

      const dist = new THREE.Group();
      dist.position.set(0, -0.062, 0);
      prox.add(dist);

      const distMesh = new THREE.Mesh(pool.fingerDist, trimMat);
      distMesh.position.y = -0.025;
      dist.add(distMesh);

      fingers.push({ proximal: prox, distal: dist });
    }

    const weaponMount = new THREE.Group();
    weaponMount.position.set(0, -0.075, 0.035);
    wristPivot.add(weaponMount);

    const gauntletMount = new THREE.Group();
    elbowPivot.add(gauntletMount);

    return {
      shoulderPivot,
      elbowPivot,
      gauntletMount,
      hand: { wristPivot, thumbPivot, fingers, weaponMount },
    };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  return {
    root,
    bodyPivot,
    pelvisPivot,
    waistPivot,
    chestPivot,
    headPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    arcRingMesh,
    thrusterGlowMat,
    faceCanvas,
    faceTex,
    lastFaceKey: '',
    telepathyGroup,
    telepathyRings,
    telepathyMat,
    ringMat,
    accentMat,
    dispose() {
      faceTex.dispose();
      faceMat.dispose();
      armorMat.dispose();
      jointMat.dispose();
      trimMat.dispose();
      accentMat.dispose();
      ringMat.dispose();
      telepathyMat.dispose();
      thrusterGlowMat?.dispose();
    },
  };
}

function setHandCurl(hand: HandRig, curlRad: number, spreadRad: number, alpha: number): void {
  hand.thumbPivot.rotation.x = THREE.MathUtils.lerp(hand.thumbPivot.rotation.x, curlRad * 0.7, alpha);
  hand.fingers.forEach((f, idx) => {
    const spread = (idx - 1.5) * spreadRad;
    f.proximal.rotation.z = THREE.MathUtils.lerp(f.proximal.rotation.z, curlRad, alpha);
    f.proximal.rotation.x = THREE.MathUtils.lerp(f.proximal.rotation.x, spread, alpha);
    f.distal.rotation.z = THREE.MathUtils.lerp(f.distal.rotation.z, curlRad * 0.9, alpha);
  });
}

function updateCustomRobot3States(opts: {
  rig: CustomRobotRig;
  state: { currentYaw: number };
  deltaSec: number;
  elapsedSec: number;
  status: MicrojobNodeStatus;
  phase: number;
  playerWorldPos?: THREE.Vector3 | null;
  interactionDistance: number;
  missionOverride: OrchestratorMissionPose | null;
  tmpWorld: THREE.Vector3;
  tmpLocal: THREE.Vector3;
}): void {
  const {
    rig,
    state,
    deltaSec,
    elapsedSec,
    status,
    phase,
    playerWorldPos,
    interactionDistance,
    missionOverride,
    tmpWorld,
    tmpLocal,
  } = opts;
  const t = elapsedSec + phase;
  const smooth = Math.min(1, deltaSec * 8.5);

  if (rig.arcRingMesh) {
    rig.arcRingMesh.rotation.z += deltaSec * (missionOverride ? 3.2 : 1.1);
  }
  if (rig.thrusterGlowMat) {
    rig.thrusterGlowMat.emissiveIntensity = missionOverride?.action === 'walk' ? 2.1 : 1.05;
  }

  let mode: FriendlyRobotBehaviorState = status === 'running' ? 'trabalho' : 'repouso';
  let userYawLocal = 0;

  if (!missionOverride && playerWorldPos) {
    rig.root.getWorldPosition(tmpWorld);
    const dist = tmpWorld.distanceTo(playerWorldPos);
    const triggerDist =
      status === 'running' ? Math.min(6.4, interactionDistance * 0.55) : interactionDistance;
    if (dist < triggerDist && dist > 0.4) {
      mode = 'interacao';
      tmpLocal.copy(playerWorldPos);
      rig.root.worldToLocal(tmpLocal);
      userYawLocal = Math.atan2(tmpLocal.x, tmpLocal.z);
    }
  }

  const faceMood: RobotFaceMood = missionOverride
    ? missionOverride.action === 'gauntlet_raise'
      ? 'gauntlet_magic'
      : 'laser_combat'
    : mode;

  const blink = ((t * 0.27) % 1) > 0.94;
  const eyeCss =
    status === 'error'
      ? '#fb7185'
      : status === 'running'
        ? '#fbbf24'
        : '#67e8f9';
  const faceKey = `${faceMood}:${blink ? 1 : 0}:${eyeCss}`;
  if (rig.lastFaceKey !== faceKey) {
    rig.lastFaceKey = faceKey;
    drawDetailedFaceExpression(rig.faceCanvas, faceMood, blink, eyeCss);
    rig.faceTex.needsUpdate = true;
  }

  // ── MODO MISSÃO DO ORQUESTRADOR (CAMINHAR / PEGAR ARMA / MIRAR / ATIRAR LASER!) ──
  if (missionOverride) {
    rig.telepathyGroup.visible = false;
    const targetYaw = missionOverride.worldYaw ?? 0;
    const diff = Math.atan2(
      Math.sin(targetYaw - state.currentYaw),
      Math.cos(targetYaw - state.currentYaw)
    );
    state.currentYaw += diff * Math.min(1, deltaSec * 9.0);
    rig.bodyPivot.rotation.y = state.currentYaw;

    if (missionOverride.action === 'walk') {
      const wp = missionOverride.walkPhase ?? t * 6.5;
      const stride = Math.sin(wp);
      const liftL = Math.max(0, Math.cos(wp));
      const liftR = Math.max(0, -Math.cos(wp));

      rig.pelvisPivot.position.y = 1.08 + Math.abs(Math.sin(wp)) * 0.05;
      rig.waistPivot.rotation.set(0.08, stride * 0.1, 0);
      rig.chestPivot.rotation.set(0.06, -stride * 0.08, 0);
      rig.headPivot.rotation.set(-0.06, 0, 0);

      rig.leftLeg.hipPivot.rotation.x = stride * 0.52;
      rig.leftLeg.kneePivot.rotation.x = liftL * 0.65;
      rig.leftLeg.anklePivot.rotation.x = -stride * 0.22;

      rig.rightLeg.hipPivot.rotation.x = -stride * 0.52;
      rig.rightLeg.kneePivot.rotation.x = liftR * 0.65;
      rig.rightLeg.anklePivot.rotation.x = stride * 0.22;

      // Braço direito segura o rifle se equipado; braço esquerdo faz contra-passo
      rig.leftArm.shoulderPivot.rotation.set(-stride * 0.45, 0, 0.14);
      rig.leftArm.elbowPivot.rotation.set(-0.45, 0, 0);
      setHandCurl(rig.leftArm.hand, -0.35, 0.04, smooth);

      rig.rightArm.shoulderPivot.rotation.set(-0.65 + stride * 0.15, 0.12, -0.14);
      rig.rightArm.elbowPivot.rotation.set(-0.75, 0, 0);
      setHandCurl(rig.rightArm.hand, -1.05, 0.02, smooth);
    } else if (missionOverride.action === 'pickup') {
      rig.pelvisPivot.position.y = 1.08;
      rig.waistPivot.rotation.set(0.08, -0.2, 0);
      rig.chestPivot.rotation.set(0.06, -0.15, 0);
      rig.headPivot.rotation.set(0.05, -0.15, 0);
      rig.leftLeg.hipPivot.rotation.x = 0;
      rig.leftLeg.kneePivot.rotation.x = 0;
      rig.rightLeg.hipPivot.rotation.x = 0;
      rig.rightLeg.kneePivot.rotation.x = 0;

      rig.rightArm.shoulderPivot.rotation.set(-1.15, -0.15, -0.15);
      rig.rightArm.elbowPivot.rotation.set(-0.45, 0, 0);
      setHandCurl(rig.rightArm.hand, -1.1, 0.02, smooth);
      rig.leftArm.shoulderPivot.rotation.set(-0.2, 0, 0.18);
      rig.leftArm.elbowPivot.rotation.set(-0.4, 0, 0);
    } else if (missionOverride.action === 'gauntlet_raise') {
      // POSE ÉPICA DA MANOPLA: ergue o braço direito bem alto para o céu liberando a atmosfera mágica!
      const powerPulse = Math.sin(t * 7.5) * 0.04;
      rig.pelvisPivot.position.y = 1.12 + Math.sin(t * 3.5) * 0.03;
      rig.waistPivot.rotation.set(-0.08, 0.08, -0.05);
      rig.chestPivot.rotation.set(-0.1, 0.12, -0.06);
      rig.headPivot.rotation.set(-0.22, -0.08, 0);

      rig.leftLeg.hipPivot.rotation.set(-0.1, 0.08, 0.12);
      rig.leftLeg.kneePivot.rotation.x = 0.12;
      rig.rightLeg.hipPivot.rotation.set(0.1, -0.08, -0.12);
      rig.rightLeg.kneePivot.rotation.x = 0.12;

      // Braço direito totalmente erguido apontando para o céu!
      rig.rightArm.shoulderPivot.rotation.set(-Math.PI + 0.15 + powerPulse, 0, -0.22);
      rig.rightArm.elbowPivot.rotation.set(-0.08, 0, 0);
      rig.rightArm.hand.wristPivot.rotation.set(0, 0, 0);
      setHandCurl(rig.rightArm.hand, -0.12, 0.16, smooth);

      // Braço esquerdo aberto para fora em postura heroica de equilíbrio de poder
      rig.leftArm.shoulderPivot.rotation.set(-0.28, 0, -0.44 - powerPulse);
      rig.leftArm.elbowPivot.rotation.set(-0.35, 0, 0);
      setHandCurl(rig.leftArm.hand, -0.22, 0.14, smooth);
    } else {
      // AIM ou FIRE: postura tática firme + Rifle Laser apontado para o alvo + recuo!
      const recoil = missionOverride.recoil ?? 0;
      const aimPitch = missionOverride.aimPitch ?? 0;

      rig.pelvisPivot.position.y = 1.02;
      rig.waistPivot.rotation.set(0.05 - recoil * 0.12, -0.12, 0);
      rig.chestPivot.rotation.set(0.04 - recoil * 0.1, -0.08, 0);
      rig.headPivot.rotation.set(-0.04 + aimPitch * 0.35, 0.12, 0);

      rig.leftLeg.hipPivot.rotation.set(-0.22, 0.1, 0.08);
      rig.leftLeg.kneePivot.rotation.x = 0.28;
      rig.rightLeg.hipPivot.rotation.set(0.18, -0.1, -0.08);
      rig.rightLeg.kneePivot.rotation.x = 0.18;

      // Braço direito aponta o Rifle para frente (+Z)
      rig.rightArm.shoulderPivot.rotation.set(-Math.PI / 2 + aimPitch - recoil * 0.18, 0.12, -0.05);
      rig.rightArm.elbowPivot.rotation.set(-0.18, 0, 0);
      rig.rightArm.hand.wristPivot.rotation.set(0.18, 0, 0);
      setHandCurl(rig.rightArm.hand, -1.15, 0.01, smooth);

      // Braço esquerdo apoia a empunhadura frontal do Rifle
      rig.leftArm.shoulderPivot.rotation.set(-Math.PI / 2 + 0.1 + aimPitch - recoil * 0.15, -0.42, 0.12);
      rig.leftArm.elbowPivot.rotation.set(-0.45, 0, 0);
      setHandCurl(rig.leftArm.hand, -1.0, 0.02, smooth);
    }
    return;
  }

  // ── 3 ESTADOS NORMAIS (TRABALHO / REPOUSO / INTERAÇÃO 4ª PAREDE) ──
  const idleLookYaw = mode === 'repouso' ? Math.sin(t * 0.95) * 0.24 : 0;
  const targetBodyYaw =
    mode === 'trabalho' ? 0 : mode === 'repouso' ? Math.PI + idleLookYaw : userYawLocal;

  const yawDiff = Math.atan2(
    Math.sin(targetBodyYaw - state.currentYaw),
    Math.cos(targetBodyYaw - state.currentYaw)
  );
  state.currentYaw += yawDiff * Math.min(1, deltaSec * 6.5);
  rig.bodyPivot.rotation.y = state.currentYaw;

  if (mode === 'trabalho') {
    // De frente para o painel de comando e telas: braços e 5 dedos operando o console + telepatia!
    rig.telepathyGroup.visible = true;
    rig.telepathyRings.forEach((ring, idx) => {
      const prog = (elapsedSec * 1.15 + idx / 4 + phase * 0.2) % 1;
      ring.position.z = 0.12 + prog * 1.65;
      ring.position.y = 0.08 + prog * 0.28;
      const sc = 0.55 + prog * 1.65;
      ring.scale.set(sc, sc, 1);
    });
    rig.telepathyMat.opacity = 0.62 + Math.sin(t * 7.0) * 0.18;

    rig.pelvisPivot.position.y = THREE.MathUtils.lerp(rig.pelvisPivot.position.y, 1.08, smooth);
    rig.waistPivot.rotation.set(0.08, Math.sin(t * 1.8) * 0.05, 0);
    rig.chestPivot.rotation.set(0.08, Math.sin(t * 2.2) * 0.06, 0);
    rig.headPivot.rotation.set(-0.08, Math.sin(t * 1.6) * 0.08, 0);

    rig.leftLeg.hipPivot.rotation.set(0, 0, 0.04);
    rig.leftLeg.kneePivot.rotation.x = 0.06;
    rig.rightLeg.hipPivot.rotation.set(0, 0, -0.04);
    rig.rightLeg.kneePivot.rotation.x = 0.06;

    // Braços estendidos sobre o painel de comando digitando/apertando botões com os dedos!
    const typeL = Math.sin(t * 5.2);
    const typeR = Math.cos(t * 5.2);
    rig.leftArm.shoulderPivot.rotation.set(-0.82 + typeL * 0.14, 0.12, 0.14);
    rig.leftArm.elbowPivot.rotation.set(-0.72 + typeL * 0.18, 0, 0);
    rig.leftArm.hand.wristPivot.rotation.set(typeL * 0.22, 0, 0);
    setHandCurl(rig.leftArm.hand, -0.55 + typeL * 0.25, 0.06, smooth);

    rig.rightArm.shoulderPivot.rotation.set(-0.82 + typeR * 0.14, -0.12, -0.14);
    rig.rightArm.elbowPivot.rotation.set(-0.72 + typeR * 0.18, 0, 0);
    rig.rightArm.hand.wristPivot.rotation.set(typeR * 0.22, 0, 0);
    setHandCurl(rig.rightArm.hand, -0.55 + typeR * 0.25, 0.06, smooth);
  } else if (mode === 'interacao') {
    // Virado para o usuário: pulinhos elásticos com flexão de joelho + tchau com braço e 5 dedos!
    rig.telepathyGroup.visible = false;

    const hop = Math.max(0, Math.sin(t * 4.8));
    const hopHeight = hop * hop * 0.18;
    const kneeBend = (1 - hop) * 0.18;

    rig.pelvisPivot.position.y = 1.08 + hopHeight - kneeBend * 0.15;
    rig.waistPivot.rotation.set(0.04, 0, Math.sin(t * 2.4) * 0.05);
    rig.chestPivot.rotation.set(-0.04, Math.sin(t * 2.4) * 0.07, Math.sin(t * 2.4) * 0.05);
    rig.headPivot.rotation.set(-0.05, 0, Math.sin(t * 2.8) * 0.09);

    rig.leftLeg.hipPivot.rotation.set(-kneeBend * 0.6, 0, 0.06);
    rig.leftLeg.kneePivot.rotation.x = kneeBend * 1.2;
    rig.leftLeg.anklePivot.rotation.x = -kneeBend * 0.6;
    rig.rightLeg.hipPivot.rotation.set(-kneeBend * 0.6, 0, -0.06);
    rig.rightLeg.kneePivot.rotation.x = kneeBend * 1.2;
    rig.rightLeg.anklePivot.rotation.x = -kneeBend * 0.6;

    // Braço direito erguido dando TCHAU vigoroso (ombro + cotovelo + pulso + 5 dedos abertos!)
    const wave = Math.sin(t * 7.8) * 0.45;
    rig.rightArm.shoulderPivot.rotation.set(-0.35, 0, -2.55 + wave * 0.25);
    rig.rightArm.elbowPivot.rotation.set(-0.4, 0, -0.45 + wave * 0.75);
    rig.rightArm.hand.wristPivot.rotation.set(0, 0, wave * 0.38);
    setHandCurl(rig.rightArm.hand, -0.15, 0.14, smooth);

    // Braço esquerdo balançando alegremente
    rig.leftArm.shoulderPivot.rotation.set(-0.2 + Math.sin(t * 4.8) * 0.22, 0, 0.24);
    rig.leftArm.elbowPivot.rotation.set(-0.45, 0, 0);
    rig.leftArm.hand.wristPivot.rotation.set(0, 0, 0);
    setHandCurl(rig.leftArm.hand, -0.35, 0.06, smooth);
  } else {
    // Repouso: de costas para as telas olhando para a frente aberta, respirando e mexendo braços
    rig.telepathyGroup.visible = false;

    const breathe = Math.sin(t * 1.9);
    rig.pelvisPivot.position.y = 1.08 + breathe * 0.015;
    rig.waistPivot.rotation.set(breathe * 0.03, Math.sin(t * 0.9) * 0.08, 0);
    rig.chestPivot.rotation.set(breathe * 0.04, Math.sin(t * 0.9) * 0.07, 0);
    rig.headPivot.rotation.set(0.03, Math.sin(t * 1.1) * 0.18, Math.sin(t * 0.8) * 0.05);

    rig.leftLeg.hipPivot.rotation.set(0, 0, 0.04);
    rig.leftLeg.kneePivot.rotation.x = 0.05;
    rig.leftLeg.anklePivot.rotation.x = 0;
    rig.rightLeg.hipPivot.rotation.set(0, 0, -0.04);
    rig.rightLeg.kneePivot.rotation.x = 0.05;
    rig.rightLeg.anklePivot.rotation.x = 0;

    rig.leftArm.shoulderPivot.rotation.set(breathe * 0.12, 0, 0.16);
    rig.leftArm.elbowPivot.rotation.set(-0.32 + breathe * 0.12, 0, 0);
    rig.leftArm.hand.wristPivot.rotation.set(0, 0, 0);
    setHandCurl(rig.leftArm.hand, -0.45, 0.04, smooth);

    rig.rightArm.shoulderPivot.rotation.set(-breathe * 0.12, 0, -0.16);
    rig.rightArm.elbowPivot.rotation.set(-0.32 - breathe * 0.12, 0, 0);
    rig.rightArm.hand.wristPivot.rotation.set(0, 0, 0);
    setHandCurl(rig.rightArm.hand, -0.45, 0.04, smooth);
  }
}

export interface SupremeOrchestratorHandle {
  root: THREE.Group;
  attachGlbModel: (assets: CyberCityAssetBundle) => void;
  setMissionOverride: (override: OrchestratorMissionPose | null) => void;
  attachWeapon: (weapon: THREE.Object3D, muzzlePoint: THREE.Object3D) => void;
  detachWeapon: () => void;
  getWeaponMuzzleWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  attachGauntlet: (gauntlet: THREE.Object3D, emitterPoint: THREE.Object3D) => void;
  detachGauntlet: () => void;
  getGauntletEmitterWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  update: (
    deltaSec: number,
    elapsedSec: number,
    targetYaw: number,
    isRunning: boolean,
    playerWorldPos?: THREE.Vector3 | null
  ) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 3 — ORQUESTRADOR SUPREMO (3.85m · Obsidiana + Dourado · Peitoral Pesado + Núcleo Arc + Turbinas)
 */
export function createSupremeOrchestratorRobot(
  _pbr: CyberPbrLibrary,
  _holo: HologramUniformController,
  pool: SharedRobotGeometryPool
): SupremeOrchestratorHandle {
  const rig = buildCustomArticulatedRobotRig({
    pool,
    tier: 'orchestrator',
    armorHex: 0x252c3a,
    jointHex: 0x161b24,
    trimHex: 0xd9a01b,
    eyeHex: 0xf5b800,
  });

  const state = { currentYaw: 0 };
  const tmpWorld = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();
  let missionOverride: OrchestratorMissionPose | null = null;
  let activeWeapon: THREE.Object3D | null = null;
  let activeMuzzle: THREE.Object3D | null = null;
  let activeGauntlet: THREE.Object3D | null = null;
  let activeGauntletEmitter: THREE.Object3D | null = null;

  return {
    root: rig.root,
    attachGlbModel() {},
    setMissionOverride(override) {
      missionOverride = override;
    },
    attachWeapon(weapon, muzzlePoint) {
      if (activeWeapon && activeWeapon.parent === rig.rightArm.hand.weaponMount) {
        rig.rightArm.hand.weaponMount.remove(activeWeapon);
      }
      activeWeapon = weapon;
      activeMuzzle = muzzlePoint;
      weapon.position.set(0, 0, 0);
      // Aponta o cano (+Z do rifle) para frente quando o braço aponta (-Math.PI/2 em X no ombro)
      weapon.rotation.set(Math.PI / 2, 0, 0);
      rig.rightArm.hand.weaponMount.add(weapon);
    },
    detachWeapon() {
      if (activeWeapon && activeWeapon.parent === rig.rightArm.hand.weaponMount) {
        rig.rightArm.hand.weaponMount.remove(activeWeapon);
      }
      activeWeapon = null;
      activeMuzzle = null;
    },
    getWeaponMuzzleWorldPos(out) {
      if (activeMuzzle) {
        activeMuzzle.getWorldPosition(out);
      } else {
        rig.rightArm.hand.weaponMount.getWorldPosition(out);
      }
      return out;
    },
    attachGauntlet(gauntlet, emitterPoint) {
      if (activeGauntlet && activeGauntlet.parent === rig.rightArm.gauntletMount) {
        rig.rightArm.gauntletMount.remove(activeGauntlet);
      }
      activeGauntlet = gauntlet;
      activeGauntletEmitter = emitterPoint;
      gauntlet.position.set(0, 0, 0);
      gauntlet.rotation.set(0, 0, 0);
      rig.rightArm.gauntletMount.add(gauntlet);
    },
    detachGauntlet() {
      if (activeGauntlet && activeGauntlet.parent === rig.rightArm.gauntletMount) {
        rig.rightArm.gauntletMount.remove(activeGauntlet);
      }
      activeGauntlet = null;
      activeGauntletEmitter = null;
    },
    getGauntletEmitterWorldPos(out) {
      if (activeGauntletEmitter) {
        activeGauntletEmitter.getWorldPosition(out);
      } else {
        rig.rightArm.gauntletMount.getWorldPosition(out);
      }
      return out;
    },
    update(deltaSec, elapsedSec, _targetYaw, isRunning, playerWorldPos) {
      updateCustomRobot3States({
        rig,
        state,
        deltaSec,
        elapsedSec,
        status: isRunning ? 'running' : 'done',
        phase: 0.4,
        playerWorldPos,
        interactionDistance: 16.5,
        missionOverride,
        tmpWorld,
        tmpLocal,
      });
    },
    setStatusColor(hex) {
      rig.accentMat.color.setHex(hex);
      rig.accentMat.emissive.setHex(hex);
      rig.ringMat.color.setHex(hex);
      rig.telepathyMat.color.setHex(hex);
    },
    dispose() {
      rig.dispose();
    },
  };
}

export interface StageAgentRobotHandle {
  root: THREE.Group;
  attachGlbModel: (assets: CyberCityAssetBundle) => void;
  update: (
    deltaSec: number,
    elapsedSec: number,
    status: MicrojobNodeStatus,
    phase: number,
    playerWorldPos?: THREE.Vector3 | null
  ) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 2 — AGENTE DA ETAPA (3.85m · Vermelho Terracota · Ombreiras Blindadas + Mochila Reator + Antenas Duplas)
 */
export function createStageAgentRobot(
  opts: {
    archetype: RobotArchetype;
    status: MicrojobNodeStatus;
  },
  _pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool,
  _assets: CyberCityAssetBundle | null
): StageAgentRobotHandle {
  const trimByArchetype: Record<RobotArchetype, number> = {
    planning: 0x0284c7,
    ai: 0x7c3aed,
    code: 0x0d9488,
    human: 0xd97706,
  };

  const rig = buildCustomArticulatedRobotRig({
    pool,
    tier: 'agent',
    armorHex: 0x9e352b,
    jointHex: 0x242c38,
    trimHex: trimByArchetype[opts.archetype],
    eyeHex: STATUS_VISUAL_HEX[opts.status],
  });

  const state = { currentYaw: opts.status === 'running' ? 0 : Math.PI };
  const tmpWorld = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();

  return {
    root: rig.root,
    attachGlbModel() {},
    update(deltaSec, elapsedSec, status, phase, playerWorldPos) {
      updateCustomRobot3States({
        rig,
        state,
        deltaSec,
        elapsedSec,
        status,
        phase,
        playerWorldPos,
        interactionDistance: 12.5,
        missionOverride: null,
        tmpWorld,
        tmpLocal,
      });
    },
    setStatusColor(hex) {
      rig.accentMat.color.setHex(hex);
      rig.accentMat.emissive.setHex(hex);
      rig.ringMat.color.setHex(hex);
      rig.telepathyMat.color.setHex(hex);
    },
    dispose() {
      rig.dispose();
    },
  };
}

export interface SubAgentRobotHandle {
  root: THREE.Group;
  attachGlbModel: (assets: CyberCityAssetBundle) => void;
  update: (
    deltaSec: number,
    elapsedSec: number,
    status: MicrojobNodeStatus,
    phase: number,
    playerWorldPos?: THREE.Vector3 | null
  ) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 1 — SUB-AGENTE (3.85m · Azul-Aço Ágil · Chassi Esbelto + Mochila Compacta)
 */
export function createSubAgentRobot(
  status: MicrojobNodeStatus,
  _pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool,
  _assets: CyberCityAssetBundle | null
): SubAgentRobotHandle {
  const rig = buildCustomArticulatedRobotRig({
    pool,
    tier: 'subagent',
    armorHex: 0x4e6c90,
    jointHex: 0x262e3c,
    trimHex: 0x38bdf8,
    eyeHex: STATUS_VISUAL_HEX[status],
  });

  const state = { currentYaw: status === 'running' ? 0 : Math.PI };
  const tmpWorld = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();

  return {
    root: rig.root,
    attachGlbModel() {},
    update(deltaSec, elapsedSec, st, phase, playerWorldPos) {
      updateCustomRobot3States({
        rig,
        state,
        deltaSec,
        elapsedSec,
        status: st,
        phase,
        playerWorldPos,
        interactionDistance: 11.5,
        missionOverride: null,
        tmpWorld,
        tmpLocal,
      });
    },
    setStatusColor(hex) {
      rig.accentMat.color.setHex(hex);
      rig.accentMat.emissive.setHex(hex);
      rig.ringMat.color.setHex(hex);
      rig.telepathyMat.color.setHex(hex);
    },
    dispose() {
      rig.dispose();
    },
  };
}
