import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { MicrojobNodeStatus } from '@/lib/microjobs/types';
import { STATUS_VISUAL_HEX, type RobotArchetype } from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import type { CyberCityAssetBundle } from './asset-loader';
import type { HologramUniformController } from './hologram-shader';

/**
 * ROBÔ AMIGÁVEL INTERATIVO (ESTILO INFANTIL / ASTRO-BOT / BAYMAX) COM 3 ESTADOS REAIS
 *
 * 1. ESTADO `trabalho` (`status === 'running'`):
 *    - Fica DE FRENTE PARA OS 2 TELÕES.
 *    - Ergue os dois braços para cima/frente e emite ONDAS DE TELEPATIA concêntricas saindo
 *      da cabeça e da antena luminosa diretamente em direção aos telões!
 * 2. ESTADO `repouso` (`status !== 'running'` e usuário distante):
 *    - Gira 180° ficando DE COSTAS PARA OS TELÕES, piscando os olhinhos LED, olhando ao redor
 *      com curiosidade e balançando suavemente.
 * 3. ESTADO `interacao` (4ª Parede com o Usuário):
 *    - Quando o usuário se aproxima (ou em `waiting_approval`), gira suavemente para OLHAR
 *      DIRETAMENTE PARA A CÂMERA DO USUÁRIO, sorri com os olhos LED (^ ^), dá pulinhos sutis
 *      de entusiasmo e acena amigavelmente com a mão direita!
 */

export type FriendlyRobotBehaviorState = 'trabalho' | 'repouso' | 'interacao';

export class SharedRobotGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  public readonly floorHalo: THREE.BufferGeometry;

  // Cabeça grande e arredondada estilo robô infantil amigável
  public readonly headShell: THREE.BufferGeometry;
  public readonly faceScreen: THREE.BufferGeometry;
  public readonly eyeOval: THREE.BufferGeometry;
  public readonly cheekBlush: THREE.BufferGeometry;
  public readonly earCap: THREE.BufferGeometry;
  public readonly antennaStem: THREE.BufferGeometry;
  public readonly antennaOrb: THREE.BufferGeometry;
  public readonly neckRing: THREE.BufferGeometry;

  // Corpo arredondado amigável + emblema no peito
  public readonly torsoBody: THREE.BufferGeometry;
  public readonly chestBadgeFrame: THREE.BufferGeometry;
  public readonly chestBadgeCore: THREE.BufferGeometry;
  public readonly bellyTrim: THREE.BufferGeometry;

  // Braços fofos arredondados + mãos/luvas
  public readonly shoulderBall: THREE.BufferGeometry;
  public readonly armCapsule: THREE.BufferGeometry;
  public readonly handMitten: THREE.BufferGeometry;

  // Perninhas curtas + botas arredondadas
  public readonly legCapsule: THREE.BufferGeometry;
  public readonly bootRounded: THREE.BufferGeometry;

  // Ondas de Telepatia emitidas pela cabeça no estado `trabalho`
  public readonly telepathyRing: THREE.BufferGeometry;
  public readonly telepathyBeamDot: THREE.BufferGeometry;

  constructor() {
    this.floorHalo = this.track(new THREE.RingGeometry(0.48, 0.62, 28));

    // Cabeça arredondada fofa (grande e simpática!)
    this.headShell = this.track(new RoundedBoxGeometry(0.56, 0.44, 0.46, 4, 0.16));
    this.faceScreen = this.track(new RoundedBoxGeometry(0.46, 0.3, 0.06, 3, 0.08));
    this.eyeOval = this.track(new THREE.CapsuleGeometry(0.044, 0.045, 6, 12));
    this.cheekBlush = this.track(new THREE.CircleGeometry(0.032, 12));
    this.earCap = this.track(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 18));
    this.antennaStem = this.track(new THREE.CylinderGeometry(0.016, 0.022, 0.18, 10));
    this.antennaOrb = this.track(new THREE.SphereGeometry(0.052, 14, 12));
    this.neckRing = this.track(new THREE.CylinderGeometry(0.13, 0.16, 0.09, 16));

    // Corpo rechonchudo e suave
    this.torsoBody = this.track(new RoundedBoxGeometry(0.54, 0.6, 0.42, 4, 0.18));
    this.chestBadgeFrame = this.track(new RoundedBoxGeometry(0.24, 0.16, 0.04, 2, 0.04));
    this.chestBadgeCore = this.track(new RoundedBoxGeometry(0.18, 0.1, 0.03, 2, 0.025));
    this.bellyTrim = this.track(new THREE.TorusGeometry(0.22, 0.022, 8, 24));

    // Braços & Mãos arredondadas
    this.shoulderBall = this.track(new THREE.SphereGeometry(0.085, 12, 10));
    this.armCapsule = this.track(new THREE.CapsuleGeometry(0.068, 0.24, 6, 12));
    this.handMitten = this.track(new THREE.SphereGeometry(0.082, 12, 10));

    // Pernas & Botas fofas
    this.legCapsule = this.track(new THREE.CapsuleGeometry(0.076, 0.22, 6, 12));
    this.bootRounded = this.track(new RoundedBoxGeometry(0.18, 0.13, 0.26, 3, 0.055));

    // Ondas concêntricas de telepatia saindo da cabeça
    this.telepathyRing = this.track(new THREE.TorusGeometry(0.24, 0.014, 8, 28));
    this.telepathyBeamDot = this.track(new THREE.SphereGeometry(0.032, 8, 8));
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

interface FriendlyRobotRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  upperBody: THREE.Group;
  headPivot: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  antennaOrb: THREE.Mesh;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  telepathyGroup: THREE.Group;
  telepathyRings: THREE.Mesh[];
  eyeMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  shellMat: THREE.MeshPhysicalMaterial;
  ringMat: THREE.MeshBasicMaterial;
  telepathyMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

function buildFriendlyRobotRig(opts: {
  pool: SharedRobotGeometryPool;
  pbr: CyberPbrLibrary;
  shellHex: number;
  trimHex: number;
  eyeHex: number;
  scale: number;
}): FriendlyRobotRig {
  const { pool, pbr, shellHex, trimHex, eyeHex, scale } = opts;
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.scale.setScalar(scale);
  root.add(bodyPivot);

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: shellHex,
    metalness: 0.18,
    roughness: 0.28,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.65,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    metalness: 0.35,
    roughness: 0.35,
    envMapIntensity: 0.6,
  });

  const faceGlassMat = pbr.starkJointCarbon;

  const eyeMat = new THREE.MeshStandardMaterial({
    color: eyeHex,
    emissive: eyeHex,
    emissiveIntensity: 1.15,
    roughness: 0.15,
    toneMapped: true,
  });

  const ringMat = new THREE.MeshBasicMaterial({
    color: eyeHex,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
  });

  const telepathyMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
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

  // 1. Perninhas curtas + Botas arredondadas fofas (y = 0 .. 0.44m)
  for (const side of [-1, 1] as const) {
    const boot = new THREE.Mesh(pool.bootRounded, accentMat);
    boot.position.set(side * 0.145, 0.065, 0.03);
    boot.castShadow = true;

    const leg = new THREE.Mesh(pool.legCapsule, shellMat);
    leg.position.set(side * 0.145, 0.27, 0);
    leg.castShadow = true;
    bodyPivot.add(boot, leg);
  }

  // 2. Corpo Arredondado Amigável (y = 0.46 .. 1.06m)
  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.46, 0);
  bodyPivot.add(upperBody);

  const torso = new THREE.Mesh(pool.torsoBody, shellMat);
  torso.position.y = 0.3;
  torso.castShadow = true;
  upperBody.add(torso);

  const chestFrame = new THREE.Mesh(pool.chestBadgeFrame, accentMat);
  chestFrame.position.set(0, 0.34, 0.205);
  const chestCore = new THREE.Mesh(pool.chestBadgeCore, eyeMat);
  chestCore.position.set(0, 0.34, 0.22);
  upperBody.add(chestFrame, chestCore);

  // 3. Cabeça Grande e Fofa com Olhinhos LED Expressivos + Antena Luminosa
  const neck = new THREE.Mesh(pool.neckRing, accentMat);
  neck.position.set(0, 0.62, 0);
  upperBody.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.88, 0);
  upperBody.add(headPivot);

  const headShell = new THREE.Mesh(pool.headShell, shellMat);
  headShell.castShadow = true;
  headPivot.add(headShell);

  const faceScreen = new THREE.Mesh(pool.faceScreen, faceGlassMat);
  faceScreen.position.set(0, 0.01, 0.215);
  headPivot.add(faceScreen);

  const leftEye = new THREE.Mesh(pool.eyeOval, eyeMat);
  leftEye.position.set(-0.105, 0.025, 0.25);
  const rightEye = new THREE.Mesh(pool.eyeOval, eyeMat);
  rightEye.position.set(0.105, 0.025, 0.25);
  headPivot.add(leftEye, rightEye);

  // Fones laterais arredondados (orelhinhas de robô infantil)
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(pool.earCap, accentMat);
    ear.rotation.z = Math.PI / 2;
    ear.position.set(side * 0.295, 0.01, 0);
    headPivot.add(ear);
  }

  // Antena simpática no topo da cabeça
  const antStem = new THREE.Mesh(pool.antennaStem, accentMat);
  antStem.position.set(0, 0.29, 0);
  const antennaOrb = new THREE.Mesh(pool.antennaOrb, eyeMat);
  antennaOrb.position.set(0, 0.4, 0);
  headPivot.add(antStem, antennaOrb);

  // ── ONDAS DE TELEPATIA (saem da testa/antena em direção à frente `+Z` no estado `trabalho`!) ──
  const telepathyGroup = new THREE.Group();
  telepathyGroup.position.set(0, 0.18, 0.24);
  telepathyGroup.visible = false;
  headPivot.add(telepathyGroup);

  const telepathyRings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(pool.telepathyRing, telepathyMat);
    telepathyGroup.add(ring);
    telepathyRings.push(ring);
  }

  // 4. Braços Amigáveis Articulados
  const buildArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.34, 0.46, 0);
    upperBody.add(pivot);

    const shoulder = new THREE.Mesh(pool.shoulderBall, accentMat);
    const arm = new THREE.Mesh(pool.armCapsule, shellMat);
    arm.position.set(side * 0.03, -0.17, 0);
    arm.castShadow = true;

    const hand = new THREE.Mesh(pool.handMitten, accentMat);
    hand.position.set(side * 0.03, -0.35, 0.02);
    pivot.add(shoulder, arm, hand);
    return pivot;
  };

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);

  return {
    root,
    bodyPivot,
    upperBody,
    headPivot,
    leftEye,
    rightEye,
    antennaOrb,
    leftArmPivot,
    rightArmPivot,
    telepathyGroup,
    telepathyRings,
    eyeMat,
    accentMat,
    shellMat,
    ringMat,
    telepathyMat,
    dispose() {
      shellMat.dispose();
      accentMat.dispose();
      eyeMat.dispose();
      ringMat.dispose();
      telepathyMat.dispose();
    },
  };
}

/**
 * Máquina de 3 Estados do Robô Amigável:
 * - `trabalho`: DE FRENTE PARA AS TELAS (`facingAngle = 0`), braços erguidos, ondas de telepatia saindo da cabeça!
 * - `repouso`: DE COSTAS PARA AS TELAS (`facingAngle = Math.PI`), respirando, piscando e olhando curioso.
 * - `interacao`: Vira-se para a CÂMERA DO USUÁRIO (4ª parede), sorri com os olhos e acena feliz!
 */
function updateFriendlyRobot3States(params: {
  rig: FriendlyRobotRig;
  state: {
    currentYaw: number;
    headYaw: number;
    headPitch: number;
    headRoll: number;
  };
  deltaSec: number;
  elapsedSec: number;
  status: MicrojobNodeStatus;
  phase: number;
  playerWorldPos?: THREE.Vector3 | null;
  interactionDistance: number;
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
    tmpWorld,
    tmpLocal,
  } = params;

  const t = elapsedSec + phase * 3.17;
  const smooth = Math.min(1, deltaSec * 5.8);

  // 1. Determina o estado atual (`trabalho` | `repouso` | `interacao`)
  let mode: FriendlyRobotBehaviorState = status === 'running' ? 'trabalho' : 'repouso';
  let userYawLocal = 0;
  let userPitchLocal = 0;

  if (status === 'waiting_approval') {
    mode = 'interacao';
    userYawLocal = Math.PI; // voltado para a frente do container chamando atenção
  }

  if (playerWorldPos) {
    rig.root.getWorldPosition(tmpWorld);
    const dist = tmpWorld.distanceTo(playerWorldPos);
    // Se o usuário chegou perto, entra no estado `interacao` (quebra a 4ª parede e acena!)
    // OBS: quando está em `trabalho` (`running`), só interrompe para interagir se o usuário entrar bem perto (< 6.5m)
    const triggerDist = status === 'running' ? Math.min(6.2, interactionDistance * 0.55) : interactionDistance;
    if (dist < triggerDist && dist > 0.4) {
      mode = 'interacao';
      tmpLocal.copy(playerWorldPos);
      rig.root.worldToLocal(tmpLocal);
      userYawLocal = Math.atan2(tmpLocal.x, tmpLocal.z);
      const horiz = Math.max(0.8, Math.hypot(tmpLocal.x, tmpLocal.z));
      userPitchLocal = THREE.MathUtils.clamp(-Math.atan2(tmpLocal.y - 1.35, horiz), -0.35, 0.35);
    }
  }

  // 2. Rotação suave do corpo conforme o estado
  // No container, `root.rotation.y = Math.PI` -> `bodyPivot.rotation.y = 0` olha p/ `-Z` (TELAS), `Math.PI` olha p/ `+Z` (PORTA/COSTAS p/ telas)
  const targetBodyYaw =
    mode === 'trabalho' ? 0 : mode === 'repouso' ? Math.PI : userYawLocal;

  const yawDiff = Math.atan2(
    Math.sin(targetBodyYaw - state.currentYaw),
    Math.cos(targetBodyYaw - state.currentYaw)
  );
  state.currentYaw += yawDiff * Math.min(1, deltaSec * 4.5);
  rig.bodyPivot.rotation.y = state.currentYaw;

  // 3. Piscada natural dos olhinhos LED a cada ~3.8s
  const blinkPhase = (t * 0.27) % 1;
  const blinkScaleY = blinkPhase > 0.94 ? 0.14 : 1.0;

  // 4. Animação específica de cada um dos 3 estados!
  if (mode === 'trabalho') {
    // ── ESTADO TRABALHO: DE FRENTE PARA AS TELAS + BRAÇOS ERGUIDOS + TELEPATIA NA CABEÇA! ──
    rig.telepathyGroup.visible = true;
    rig.telepathyRings.forEach((ring, idx) => {
      const prog = (elapsedSec * 1.15 + idx / 4 + phase * 0.2) % 1;
      ring.position.z = 0.12 + prog * 1.85;
      ring.position.y = 0.08 + prog * 0.35;
      const sc = 0.45 + prog * 1.55;
      ring.scale.set(sc, sc, 1);
    });
    rig.telepathyMat.opacity = 0.62 + Math.sin(t * 7.0) * 0.18;

    // Flutuação leve de concentração psíquica + ambos os braços bem erguidos emitindo sinal telepático
    rig.upperBody.position.y = 0.46 + Math.sin(t * 4.2) * 0.025;
    rig.leftArmPivot.rotation.set(-2.55 + Math.sin(t * 5.0) * 0.14, 0.12, -0.42);
    rig.rightArmPivot.rotation.set(-2.55 + Math.cos(t * 5.0) * 0.14, -0.12, 0.42);

    state.headYaw = THREE.MathUtils.lerp(state.headYaw, Math.sin(t * 2.2) * 0.14, smooth);
    state.headPitch = THREE.MathUtils.lerp(state.headPitch, -0.14, smooth);
    state.headRoll = THREE.MathUtils.lerp(state.headRoll, Math.sin(t * 3.1) * 0.06, smooth);

    // Olhos bem abertos e focados + antena brilhando
    rig.leftEye.scale.set(1.08, 1.12 * blinkScaleY, 1);
    rig.rightEye.scale.set(1.08, 1.12 * blinkScaleY, 1);
    rig.antennaOrb.scale.setScalar(1.18 + Math.sin(t * 10.0) * 0.15);
  } else if (mode === 'interacao') {
    // ── ESTADO INTERAÇÃO: 4ª PAREDE COM O USUÁRIO (ACENO FELIZ + OLHOS SORRIDENTES + PULINHOS) ──
    rig.telepathyGroup.visible = false;

    const hop = Math.abs(Math.sin(t * 4.5)) * 0.06;
    rig.upperBody.position.y = 0.46 + hop;

    // Braço direito erguido acenando alegremente para o usuário!
    rig.rightArmPivot.rotation.set(-2.35, -0.15, -0.45 + Math.sin(t * 9.5) * 0.38);
    rig.leftArmPivot.rotation.set(-0.35 + Math.sin(t * 3.0) * 0.12, 0.1, 0.25);

    state.headYaw = THREE.MathUtils.lerp(state.headYaw, 0, smooth);
    state.headPitch = THREE.MathUtils.lerp(state.headPitch, userPitchLocal, smooth);
    state.headRoll = THREE.MathUtils.lerp(state.headRoll, Math.sin(t * 3.4) * 0.12, smooth);

    // Olhos sorridentes fofos (largos e achatadinhos estilo ^ ^)
    rig.leftEye.scale.set(1.22, 0.52, 1);
    rig.rightEye.scale.set(1.22, 0.52, 1);
    rig.antennaOrb.scale.setScalar(1.05);
  } else {
    // ── ESTADO REPOUSO: DE COSTAS PARA AS TELAS, RELAXADO E CURIOSO ──
    rig.telepathyGroup.visible = false;

    rig.upperBody.position.y = 0.46 + Math.sin(t * 2.1) * 0.016;
    rig.leftArmPivot.rotation.set(-0.15 + Math.sin(t * 1.8) * 0.08, 0, 0.16);
    rig.rightArmPivot.rotation.set(-0.15 + Math.cos(t * 1.8) * 0.08, 0, -0.16);

    const idleLook = Math.sin(t * 0.75) * 0.38;
    const idleTilt = Math.sin(t * 0.55) * 0.1;
    state.headYaw = THREE.MathUtils.lerp(state.headYaw, idleLook, smooth);
    state.headPitch = THREE.MathUtils.lerp(state.headPitch, 0.04, smooth);
    state.headRoll = THREE.MathUtils.lerp(state.headRoll, idleTilt, smooth);

    rig.leftEye.scale.set(1.0, blinkScaleY, 1);
    rig.rightEye.scale.set(1.0, blinkScaleY, 1);
    rig.antennaOrb.scale.setScalar(0.95);
  }

  rig.headPivot.rotation.set(state.headPitch, state.headYaw, state.headRoll);
}

export interface SupremeOrchestratorHandle {
  root: THREE.Group;
  attachGlbModel: (assets: CyberCityAssetBundle) => void;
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
 * NÍVEL 1 — ROBÔ COMANDANTE AMIGÁVEL DO NÚCLEO ORQUESTRADOR (~2.7m · Branco Pérola + Dourado)
 */
export function createSupremeOrchestratorRobot(
  pbr: CyberPbrLibrary,
  _holo: HologramUniformController,
  pool: SharedRobotGeometryPool
): SupremeOrchestratorHandle {
  const rig = buildFriendlyRobotRig({
    pool,
    pbr,
    shellHex: 0xe8edf5,
    trimHex: 0xd9a01b,
    eyeHex: 0x38bdf8,
    scale: 1.78,
  });

  const state = { currentYaw: 0, headYaw: 0, headPitch: 0, headRoll: 0 };
  const tmpWorld = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();

  return {
    root: rig.root,
    attachGlbModel() {},
    update(deltaSec, elapsedSec, _targetYaw, isRunning, playerWorldPos) {
      updateFriendlyRobot3States({
        rig,
        state,
        deltaSec,
        elapsedSec,
        status: isRunning ? 'running' : 'done',
        phase: 0.4,
        playerWorldPos,
        interactionDistance: 16.5,
        tmpWorld,
        tmpLocal,
      });
    },
    setStatusColor(hex) {
      rig.eyeMat.color.setHex(hex);
      rig.eyeMat.emissive.setHex(hex);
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
 * NÍVEL 2 — ROBÔ AMIGÁVEL DE ETAPA (~1.95m · Branco Pérola + Detalhes por Setor)
 */
export function createStageAgentRobot(
  opts: {
    archetype: RobotArchetype;
    status: MicrojobNodeStatus;
  },
  pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool,
  _assets: CyberCityAssetBundle | null
): StageAgentRobotHandle {
  const trimByArchetype: Record<RobotArchetype, number> = {
    planning: 0x0284c7,
    ai: 0x7c3aed,
    code: 0x0d9488,
    human: 0xd97706,
  };
  const eyeHex = STATUS_VISUAL_HEX[opts.status];

  const rig = buildFriendlyRobotRig({
    pool,
    pbr,
    shellHex: 0xe6ecf5,
    trimHex: trimByArchetype[opts.archetype],
    eyeHex,
    scale: 1.28,
  });

  const state = {
    currentYaw: opts.status === 'running' ? 0 : Math.PI,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
  };
  const tmpWorld = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();

  return {
    root: rig.root,
    update(deltaSec, elapsedSec, status, phase, playerWorldPos) {
      updateFriendlyRobot3States({
        rig,
        state,
        deltaSec,
        elapsedSec,
        status,
        phase,
        playerWorldPos,
        interactionDistance: 12.0,
        tmpWorld,
        tmpLocal,
      });
    },
    setStatusColor(hex) {
      rig.eyeMat.color.setHex(hex);
      rig.eyeMat.emissive.setHex(hex);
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
 * NÍVEL 3 — MINI ROBÔ AMIGÁVEL DE SUBTRABALHO (~1.62m · Fofo e Compacto)
 */
export function createSubAgentRobot(
  status: MicrojobNodeStatus,
  pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool,
  _assets: CyberCityAssetBundle | null
): SubAgentRobotHandle {
  const rig = buildFriendlyRobotRig({
    pool,
    pbr,
    shellHex: 0xdde5f0,
    trimHex: 0x3b82f6,
    eyeHex: STATUS_VISUAL_HEX[status],
    scale: 1.06,
  });

  const state = {
    currentYaw: status === 'running' ? 0 : Math.PI,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
  };
  const tmpWorld = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();

  return {
    root: rig.root,
    update(deltaSec, elapsedSec, st, phase, playerWorldPos) {
      updateFriendlyRobot3States({
        rig,
        state,
        deltaSec,
        elapsedSec,
        status: st,
        phase,
        playerWorldPos,
        interactionDistance: 10.5,
        tmpWorld,
        tmpLocal,
      });
    },
    setStatusColor(hex) {
      rig.eyeMat.color.setHex(hex);
      rig.eyeMat.emissive.setHex(hex);
      rig.ringMat.color.setHex(hex);
      rig.telepathyMat.color.setHex(hex);
    },
    dispose() {
      rig.dispose();
    },
  };
}
