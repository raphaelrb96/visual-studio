import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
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
export type FixerUpgradeTier = 'subagent' | 'agent' | 'orchestrator';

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
  state.currentYaw += yawDiff * Math.min(1, deltaSec * 7.0);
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

interface FixerGlbInstance {
  pivot: THREE.Group;
  bodyGroup: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  torsoBone: THREE.Object3D | null;
  upperTorsoBone: THREE.Object3D | null;
  leftShoulderBone: THREE.Object3D | null;
  leftUpperArmBone: THREE.Object3D | null;
  leftForearmBone: THREE.Object3D | null;
  rightShoulderBone: THREE.Object3D | null;
  rightUpperArmBone: THREE.Object3D | null;
  rightForearmBone: THREE.Object3D | null;
  baseTorsoQuat: THREE.Quaternion;
  baseUpperTorsoQuat: THREE.Quaternion;
  baseLeftShoulderQuat: THREE.Quaternion;
  baseLeftUpperArmQuat: THREE.Quaternion;
  baseLeftForearmQuat: THREE.Quaternion;
  baseRightShoulderQuat: THREE.Quaternion;
  baseRightUpperArmQuat: THREE.Quaternion;
  baseRightForearmQuat: THREE.Quaternion;
  faceCanvas: HTMLCanvasElement;
  faceTex: THREE.CanvasTexture;
  faceMat: THREE.MeshBasicMaterial;
  lastFaceKey: string;
  telepathyGroup: THREE.Group;
  telepathyRings: THREE.Mesh[];
  telepathyMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  dispose: () => void;
}

const REMOVED_NODE_RE = /wrench|ring thingy|top_103|ground|text/i;
const REMOVED_MAT_RE = /^(wrench|base|material_0)$/i;

function drawFixerFaceExpression(
  canvas: HTMLCanvasElement,
  mode: FriendlyRobotBehaviorState,
  blink: boolean,
  eyeCss: string
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Fundo LCD escuro sutil com grade leve
  ctx.fillStyle = '#07110d';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(134, 239, 172, 0.08)';
  ctx.lineWidth = 2;
  for (let x = 16; x < w; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 16; y < h; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.strokeStyle = eyeCss;
  ctx.fillStyle = eyeCss;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (blink) {
    ctx.lineWidth = 10;
    for (const ex of [w * 0.32, w * 0.68]) {
      ctx.beginPath();
      ctx.moveTo(ex - 26, h * 0.43);
      ctx.lineTo(ex + 26, h * 0.43);
      ctx.stroke();
    }
  } else if (mode === 'interacao') {
    // Olhos sorridentes ^ ^ + sorriso feliz (estilo exato da capa do Robot Fixer!)
    ctx.lineWidth = 12;
    for (const ex of [w * 0.32, w * 0.68]) {
      ctx.beginPath();
      ctx.arc(ex, h * 0.45, 24, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.58, 34, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  } else if (mode === 'trabalho') {
    // Olhos focados brilhantes + barra de processamento
    for (const ex of [w * 0.32, w * 0.68]) {
      ctx.beginPath();
      ctx.roundRect(ex - 20, h * 0.31, 40, 48, 16);
      ctx.fill();
    }
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(w * 0.33, h * 0.72);
    ctx.lineTo(w * 0.67, h * 0.72);
    ctx.stroke();
  } else {
    // Repouso: olhinhos calmos + boca neutra simpática
    for (const ex of [w * 0.32, w * 0.68]) {
      ctx.beginPath();
      ctx.arc(ex, h * 0.43, 21, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.61, 22, 0.22 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();
  }
}

/**
 * Monta o Robot Fixer real (`robot_fixer.glb`) mantendo 100% da silhueta e detalhamento
 * originais (sem peças low-poly acopladas), remove por código a chave inglesa, chão e textos,
 * ajusta escala grande e imponente por nível e ativa o visor facial expressivo animado!
 */
function instantiateFixerGlbTier(opts: {
  assets: CyberCityAssetBundle;
  tier: FixerUpgradeTier;
  pbr: CyberPbrLibrary;
  pool: SharedRobotGeometryPool;
  accentHex: number;
  eyeHex: number;
}): FixerGlbInstance | null {
  const gltf = opts.assets.robotFixer;
  if (!gltf) return null;

  const cloned = SkeletonUtils.clone(gltf.scene) as THREE.Group;

  // Paleta sólida e fosca (ZERO metal espelhado!) fiel ao Robot Fixer original
  const armorBaseColor =
    opts.tier === 'orchestrator'
      ? 0x4b5568 // Titânio médio sólido
      : opts.tier === 'agent'
        ? 0x9e382e // Vermelho terracota sólido autêntico do Robot Fixer!
        : 0x4d6b8e; // Azul-aço sólido para Sub-Agente
  const jointColor = opts.tier === 'orchestrator' ? 0xd4a024 : 0x2c3442;

  const clonedMats: THREE.Material[] = [];
  const toHide: THREE.Object3D[] = [];

  cloned.traverse((obj) => {
    if (obj.name && REMOVED_NODE_RE.test(obj.name)) {
      toHide.push(obj);
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const hasBlockedMat = mats.some((m) => m && m.name && REMOVED_MAT_RE.test(m.name));
      if (hasBlockedMat) {
        toHide.push(mesh);
        return;
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      const fixedMats = mats.map((m) => {
        if (!m) return m;
        const std = m.clone() as THREE.MeshStandardMaterial;
        clonedMats.push(std);
        if (std.name === 'Fixer_A') {
          std.color.setHex(armorBaseColor);
          std.emissive.setHex(0x000000);
          std.emissiveIntensity = 0;
          std.metalness = 0.05;
          std.roughness = 0.58;
          std.envMapIntensity = 0.25;
        } else if (std.name === 'Fixer_B') {
          std.color.setHex(jointColor);
          std.emissive.setHex(0x000000);
          std.emissiveIntensity = 0;
          std.metalness = 0.08;
          std.roughness = 0.64;
          std.envMapIntensity = 0.22;
        } else if (std.name === 'Fixer_Glass') {
          std.color.setHex(0x060b09);
          std.emissive.setHex(0x000000);
          std.emissiveIntensity = 0;
          std.metalness = 0.0;
          std.roughness = 0.35;
          std.transparent = false;
          std.opacity = 1;
          std.side = THREE.FrontSide;
        }
        std.needsUpdate = true;
        return std;
      });
      mesh.material = Array.isArray(mesh.material) ? fixedMats : fixedMats[0];
    }
  });
  for (const obj of toHide) {
    obj.visible = false;
  }

  // 2. Mede APENAS os meshes visíveis do robô para normalizar altura e apoiar pés em y=0
  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const meshBox = new THREE.Box3();
  cloned.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh && obj.visible) {
      meshBox.setFromObject(obj);
      if (!meshBox.isEmpty()) box.union(meshBox);
    }
  });

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Escalas grandes e proporcionais aos containers de 8.2m e Núcleo de 10.8m!
  const targetHeight =
    opts.tier === 'orchestrator' ? 5.65 : opts.tier === 'agent' ? 4.25 : 3.25;
  const rawHeight = Math.max(0.2, size.y);
  const normScale = targetHeight / rawHeight;

  const pivot = new THREE.Group();
  const bodyGroup = new THREE.Group();
  pivot.add(bodyGroup);

  cloned.scale.setScalar(normScale);
  cloned.position.set(
    -center.x * normScale,
    -box.min.y * normScale,
    -center.z * normScale
  );
  bodyGroup.add(cloned);

  // 3. Materiais leves de aura e telepatia (sem peças low-poly acopladas!)
  const ringMat = new THREE.MeshBasicMaterial({
    color: opts.eyeHex,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
  });

  const telepathyMat = new THREE.MeshBasicMaterial({
    color: opts.eyeHex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const halo = new THREE.Mesh(opts.pool.floorHalo, ringMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.02;
  halo.scale.setScalar(opts.tier === 'orchestrator' ? 3.2 : opts.tier === 'agent' ? 2.3 : 1.75);
  bodyGroup.add(halo);

  // 4. Localiza a cadeia completa de ossos (Cabeça + Tronco + Ombros + Braços + Cotovelos)
  let headBone: THREE.Object3D | null = null;
  let torsoBone: THREE.Object3D | null = null;
  let upperTorsoBone: THREE.Object3D | null = null;
  let leftShoulderBone: THREE.Object3D | null = null;
  let leftUpperArmBone: THREE.Object3D | null = null;
  let leftForearmBone: THREE.Object3D | null = null;
  let rightShoulderBone: THREE.Object3D | null = null;
  let rightUpperArmBone: THREE.Object3D | null = null;
  let rightForearmBone: THREE.Object3D | null = null;

  cloned.traverse((obj) => {
    switch (obj.name) {
      case 'Bone_96':
        headBone = obj;
        break;
      case 'Torso_89':
        torsoBone = obj;
        break;
      case 'Torso.001_66':
        upperTorsoBone = obj;
        break;
      case 'Arm.L_33':
        leftShoulderBone = obj;
        break;
      case 'Arm.L.001_32':
        leftUpperArmBone = obj;
        break;
      case 'Arm.L.002_31':
        leftForearmBone = obj;
        break;
      case 'Arm.R_59':
        rightShoulderBone = obj;
        break;
      case 'Arm.R.001_58':
        rightUpperArmBone = obj;
        break;
      case 'Arm.R.002_57':
        rightForearmBone = obj;
        break;
    }
  });

  const qOf = (b: THREE.Object3D | null) =>
    b ? b.quaternion.clone() : new THREE.Quaternion();

  const baseTorsoQuat = qOf(torsoBone);
  const baseUpperTorsoQuat = qOf(upperTorsoBone);
  const baseLeftShoulderQuat = qOf(leftShoulderBone);
  const baseLeftUpperArmQuat = qOf(leftUpperArmBone);
  const baseLeftForearmQuat = qOf(leftForearmBone);
  const baseRightShoulderQuat = qOf(rightShoulderBone);
  const baseRightUpperArmQuat = qOf(rightUpperArmBone);
  const baseRightForearmQuat = qOf(rightForearmBone);

  // 5. Inicializa pose natural via mixer ANTES de soldar o visor facial no tronco superior (`Torso.001_66`)
  let mixer: THREE.AnimationMixer | null = null;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(cloned);
    const act = mixer.clipAction(gltf.animations[0]);
    act.play();
    mixer.setTime(0.45);
  }

  // Tela LCD Expressiva SOLDADA em `upperTorsoBone` (`Torso.001_66`) após a pose inicial para NUNCA descolar!
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 256;
  faceCanvas.height = 256;
  drawFixerFaceExpression(faceCanvas, 'repouso', false, '#86efac');
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTex,
    transparent: false,
    toneMapped: false,
  });

  const facePlaneGeo = new THREE.PlaneGeometry(targetHeight * 0.088, targetHeight * 0.082);
  const faceMesh = new THREE.Mesh(facePlaneGeo, faceMat);
  const faceHost = (upperTorsoBone || torsoBone) as THREE.Object3D | null;
  if (faceHost) {
    bodyGroup.updateMatrixWorld(true);
    const visorWorld = new THREE.Vector3(0, targetHeight * 0.905, targetHeight * 0.072);
    bodyGroup.localToWorld(visorWorld);
    faceHost.worldToLocal(visorWorld);
    faceMesh.position.copy(visorWorld);

    const parentWorldQ = new THREE.Quaternion();
    const bodyWorldQ = new THREE.Quaternion();
    faceHost.getWorldQuaternion(parentWorldQ);
    bodyGroup.getWorldQuaternion(bodyWorldQ);
    faceMesh.quaternion.copy(parentWorldQ.invert().multiply(bodyWorldQ));

    const invS = 1 / normScale;
    faceMesh.scale.set(invS, invS, invS);
    faceHost.add(faceMesh);
  } else {
    faceMesh.position.set(0, targetHeight * 0.905, targetHeight * 0.072);
    bodyGroup.add(faceMesh);
  }

  // 6. Ondas de Telepatia emitidas da cabeça no estado `trabalho`
  const telepathyGroup = new THREE.Group();
  telepathyGroup.position.set(0, targetHeight * 0.98, targetHeight * 0.08);
  telepathyGroup.visible = false;
  bodyGroup.add(telepathyGroup);

  const telepathyRings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(opts.pool.telepathyRing, telepathyMat);
    telepathyGroup.add(ring);
    telepathyRings.push(ring);
  }

  return {
    pivot,
    bodyGroup,
    mixer,
    torsoBone,
    upperTorsoBone,
    leftShoulderBone,
    leftUpperArmBone,
    leftForearmBone,
    rightShoulderBone,
    rightUpperArmBone,
    rightForearmBone,
    baseTorsoQuat,
    baseUpperTorsoQuat,
    baseLeftShoulderQuat,
    baseLeftUpperArmQuat,
    baseLeftForearmQuat,
    baseRightShoulderQuat,
    baseRightUpperArmQuat,
    baseRightForearmQuat,
    faceCanvas,
    faceTex,
    faceMat,
    lastFaceKey: '',
    telepathyGroup,
    telepathyRings,
    telepathyMat,
    ringMat,
    dispose() {
      mixer?.stopAllAction();
      facePlaneGeo.dispose();
      faceTex.dispose();
      faceMat.dispose();
      for (const m of clonedMats) m.dispose();
      ringMat.dispose();
      telepathyMat.dispose();
    },
  };
}

const _tmpDeltaQ = new THREE.Quaternion();
const _tmpDeltaE = new THREE.Euler();
const _tmpTargetQ = new THREE.Quaternion();

/**
 * Aplica rotação no espaço do PAI (corpo) via `premultiply`, evitando eixos locais torcidos dos ossos do FBX!
 */
function slerpBoneParentSpace(
  bone: THREE.Object3D | null,
  baseQuat: THREE.Quaternion,
  rx: number,
  ry: number,
  rz: number,
  alpha: number
): void {
  if (!bone) return;
  _tmpDeltaE.set(rx, ry, rz, 'XYZ');
  _tmpDeltaQ.setFromEuler(_tmpDeltaE);
  _tmpTargetQ.copy(_tmpDeltaQ).multiply(baseQuat);
  bone.quaternion.slerp(_tmpTargetQ, alpha);
}

function updateFixerGlb3States(opts: {
  fixer: FixerGlbInstance;
  state: { currentYaw: number; headYaw: number; headPitch: number };
  deltaSec: number;
  elapsedSec: number;
  status: MicrojobNodeStatus;
  phase: number;
  playerWorldPos?: THREE.Vector3 | null;
  interactionDistance: number;
  tmpWorld: THREE.Vector3;
  tmpLocal: THREE.Vector3;
}): void {
  const { fixer, state, deltaSec, elapsedSec, status, phase, playerWorldPos, interactionDistance, tmpWorld, tmpLocal } = opts;
  const t = elapsedSec + phase;
  const smooth = Math.min(1, deltaSec * 8.0);

  let mode: FriendlyRobotBehaviorState = status === 'running' ? 'trabalho' : 'repouso';
  let userYawLocal = 0;

  if (playerWorldPos) {
    fixer.pivot.getWorldPosition(tmpWorld);
    const dist = tmpWorld.distanceTo(playerWorldPos);
    const triggerDist =
      status === 'running' ? Math.min(6.2, interactionDistance * 0.55) : interactionDistance;
    if (dist < triggerDist && dist > 0.4) {
      mode = 'interacao';
      tmpLocal.copy(playerWorldPos);
      fixer.pivot.worldToLocal(tmpLocal);
      userYawLocal = Math.atan2(tmpLocal.x, tmpLocal.z);
    }
  }

  // Expressão facial LCD viva
  const blink = ((t * 0.28) % 1) > 0.94;
  const eyeCss =
    status === 'error'
      ? '#fb7185'
      : status === 'running'
        ? '#fbbf24'
        : '#86efac';
  const faceKey = `${mode}:${blink ? 1 : 0}:${eyeCss}`;
  if (fixer.lastFaceKey !== faceKey) {
    fixer.lastFaceKey = faceKey;
    drawFixerFaceExpression(fixer.faceCanvas, mode, blink, eyeCss);
    fixer.faceTex.needsUpdate = true;
  }

  // Giro suave do corpo inteiro
  const idleLookYaw = mode === 'repouso' ? Math.sin(t * 0.95) * 0.25 : 0;
  const targetBodyYaw =
    mode === 'trabalho'
      ? 0
      : mode === 'repouso'
        ? Math.PI + idleLookYaw
        : userYawLocal;

  const yawDiff = Math.atan2(
    Math.sin(targetBodyYaw - state.currentYaw),
    Math.cos(targetBodyYaw - state.currentYaw)
  );
  state.currentYaw += yawDiff * Math.min(1, deltaSec * 6.5);
  fixer.bodyGroup.rotation.y = state.currentYaw;

  if (mode === 'trabalho') {
    // ── TRABALHO: ambos os braços erguidos e mexendo bem + telepatia para as telas ──
    fixer.bodyGroup.position.y = Math.sin(t * 3.0) * 0.03;
    fixer.telepathyGroup.visible = true;
    fixer.telepathyRings.forEach((ring, idx) => {
      const prog = (elapsedSec * 1.15 + idx / 4 + phase * 0.2) % 1;
      ring.position.z = 0.25 + prog * 2.2;
      ring.position.y = 0.1 + prog * 0.35;
      const sc = 0.9 + prog * 2.4;
      ring.scale.set(sc, sc, 1);
    });
    fixer.telepathyMat.opacity = 0.62 + Math.sin(t * 7.0) * 0.18;

    const breathe = Math.sin(t * 2.8) * 0.05;
    slerpBoneParentSpace(fixer.torsoBone, fixer.baseTorsoQuat, 0.04 + breathe, 0, 0, smooth);
    slerpBoneParentSpace(fixer.upperTorsoBone, fixer.baseUpperTorsoQuat, -0.05, Math.sin(t * 1.8) * 0.08, 0, smooth);

    // Braço esquerdo (+X) e direito (-X) erguidos e mexendo ativamente em direção às telas!
    slerpBoneParentSpace(fixer.leftShoulderBone, fixer.baseLeftShoulderQuat, -0.4 + Math.sin(t * 3.8) * 0.18, 0.55, 0.45 + Math.sin(t * 3.8) * 0.24, smooth);
    slerpBoneParentSpace(fixer.leftUpperArmBone, fixer.baseLeftUpperArmQuat, 0, 0.35, 0.25 + Math.sin(t * 3.8) * 0.2, smooth);
    slerpBoneParentSpace(fixer.leftForearmBone, fixer.baseLeftForearmQuat, 0.65 + Math.sin(t * 3.8) * 0.32, 0, 0, smooth);

    slerpBoneParentSpace(fixer.rightShoulderBone, fixer.baseRightShoulderQuat, -0.4 + Math.cos(t * 3.8) * 0.18, -0.55, -0.45 - Math.cos(t * 3.8) * 0.24, smooth);
    slerpBoneParentSpace(fixer.rightUpperArmBone, fixer.baseRightUpperArmQuat, 0, -0.35, -0.25 - Math.cos(t * 3.8) * 0.2, smooth);
    slerpBoneParentSpace(fixer.rightForearmBone, fixer.baseRightForearmQuat, 0.65 + Math.cos(t * 3.8) * 0.32, 0, 0, smooth);
  } else if (mode === 'interacao') {
    // ── INTERAÇÃO (4ª PAREDE): PULINHOS ALEGRES SUAVES + TCHAU BEM VISÍVEL COM O BRAÇO DIREITO! ──
    fixer.telepathyGroup.visible = false;

    const hopWave = Math.sin(t * 4.6);
    fixer.bodyGroup.position.y = hopWave > 0 ? Math.sin(hopWave * Math.PI) * 0.22 : 0;

    const sway = Math.sin(t * 2.5) * 0.07;
    const wave = Math.sin(t * 7.8) * 0.68;
    slerpBoneParentSpace(fixer.torsoBone, fixer.baseTorsoQuat, Math.sin(t * 4.6) * 0.04, 0, sway * 0.5, smooth);
    slerpBoneParentSpace(fixer.upperTorsoBone, fixer.baseUpperTorsoQuat, -0.05, Math.sin(t * 2.5) * 0.08, sway, smooth);

    // Braço direito (-X): bem erguido dando TCHAU vigoroso e alegre!
    slerpBoneParentSpace(fixer.rightShoulderBone, fixer.baseRightShoulderQuat, -0.25, -0.15, -0.92 + wave * 0.22, smooth);
    slerpBoneParentSpace(fixer.rightUpperArmBone, fixer.baseRightUpperArmQuat, 0, 0, -0.5 + wave * 0.3, smooth);
    slerpBoneParentSpace(fixer.rightForearmBone, fixer.baseRightForearmQuat, 0.4, 0, -0.9 + wave, smooth);

    // Braço esquerdo (+X): mexendo alegremente acompanhando os pulinhos
    slerpBoneParentSpace(fixer.leftShoulderBone, fixer.baseLeftShoulderQuat, 0.1, 0, -0.95 + Math.sin(t * 4.6) * 0.22, smooth);
    slerpBoneParentSpace(fixer.leftUpperArmBone, fixer.baseLeftUpperArmQuat, 0, 0, -0.15, smooth);
    slerpBoneParentSpace(fixer.leftForearmBone, fixer.baseLeftForearmQuat, 0.35 + Math.sin(t * 4.6) * 0.18, 0, 0, smooth);
  } else {
    // ── REPOUSO: pés no chão, respiração + braços mexendo naturalmente ao lado do corpo ──
    fixer.telepathyGroup.visible = false;
    fixer.bodyGroup.position.y = 0;

    const breathe = Math.sin(t * 1.9) * 0.04;
    const lookTwist = Math.sin(t * 1.05) * 0.1;
    slerpBoneParentSpace(fixer.torsoBone, fixer.baseTorsoQuat, breathe, 0, 0, smooth);
    slerpBoneParentSpace(fixer.upperTorsoBone, fixer.baseUpperTorsoQuat, breathe * 0.8, lookTwist, Math.sin(t * 0.95) * 0.04, smooth);

    slerpBoneParentSpace(fixer.leftShoulderBone, fixer.baseLeftShoulderQuat, Math.sin(t * 2.0) * 0.16, 0, -1.18, smooth);
    slerpBoneParentSpace(fixer.leftUpperArmBone, fixer.baseLeftUpperArmQuat, 0, 0, -0.12 + Math.sin(t * 2.0) * 0.08, smooth);
    slerpBoneParentSpace(fixer.leftForearmBone, fixer.baseLeftForearmQuat, 0.28 + Math.sin(t * 2.0) * 0.16, 0, 0, smooth);

    slerpBoneParentSpace(fixer.rightShoulderBone, fixer.baseRightShoulderQuat, -Math.sin(t * 2.0) * 0.16, 0, 1.18, smooth);
    slerpBoneParentSpace(fixer.rightUpperArmBone, fixer.baseRightUpperArmQuat, 0, 0, 0.12 - Math.sin(t * 2.0) * 0.08, smooth);
    slerpBoneParentSpace(fixer.rightForearmBone, fixer.baseRightForearmQuat, 0.28 - Math.sin(t * 2.0) * 0.16, 0, 0, smooth);
  }
}

/**
 * NÍVEL 3 (SUPREMO) — ROBÔ COMANDANTE DO NÚCLEO ORQUESTRADOR (Robot Fixer + Upgrade Pesado Dourado)
 */
export function createSupremeOrchestratorRobot(
  pbr: CyberPbrLibrary,
  _holo: HologramUniformController,
  pool: SharedRobotGeometryPool
): SupremeOrchestratorHandle {
  const root = new THREE.Group();
  const fallbackRig = buildFriendlyRobotRig({
    pool,
    pbr,
    shellHex: 0xe8edf5,
    trimHex: 0xd9a01b,
    eyeHex: 0xf5b800,
    scale: 1.95,
  });
  root.add(fallbackRig.root);

  let fixerInst: FixerGlbInstance | null = null;
  let activeHex = 0xf5b800;

  const state = { currentYaw: 0, headYaw: 0, headPitch: 0, headRoll: 0 };
  const tmpWorld = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();

  return {
    root,
    attachGlbModel(assets) {
      if (fixerInst || !assets.robotFixer) return;
      fixerInst = instantiateFixerGlbTier({
        assets,
        tier: 'orchestrator',
        pbr,
        pool,
        accentHex: 0xf5b800,
        eyeHex: activeHex,
      });
      if (fixerInst) {
        fallbackRig.root.visible = false;
        root.add(fixerInst.pivot);
      }
    },
    update(deltaSec, elapsedSec, _targetYaw, isRunning, playerWorldPos) {
      if (fixerInst) {
        updateFixerGlb3States({
          fixer: fixerInst,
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
      } else {
        updateFriendlyRobot3States({
          rig: fallbackRig,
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
      }
    },
    setStatusColor(hex) {
      activeHex = hex;
      fallbackRig.eyeMat.color.setHex(hex);
      fallbackRig.eyeMat.emissive.setHex(hex);
      fallbackRig.ringMat.color.setHex(hex);
      fallbackRig.telepathyMat.color.setHex(hex);
      if (fixerInst) {
        fixerInst.ringMat.color.setHex(hex);
        fixerInst.telepathyMat.color.setHex(hex);
      }
    },
    dispose() {
      fixerInst?.dispose();
      fallbackRig.dispose();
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
 * NÍVEL 2 (AGENTE DE ETAPA) — Robot Fixer + Upgrade 1 (Mochila Reator + Ombreiras + Antenas)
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
  const trimByArchetype: Record<RobotArchetype, number> = {
    planning: 0x0284c7,
    ai: 0x7c3aed,
    code: 0x0d9488,
    human: 0xd97706,
  };
  let activeHex = STATUS_VISUAL_HEX[opts.status];
  const root = new THREE.Group();

  const fallbackRig = buildFriendlyRobotRig({
    pool,
    pbr,
    shellHex: 0xe6ecf5,
    trimHex: trimByArchetype[opts.archetype],
    eyeHex: activeHex,
    scale: 1.28,
  });
  root.add(fallbackRig.root);

  let fixerInst: FixerGlbInstance | null = null;
  const attachGlbModel = (bundle: CyberCityAssetBundle) => {
    if (fixerInst || !bundle.robotFixer) return;
    fixerInst = instantiateFixerGlbTier({
      assets: bundle,
      tier: 'agent',
      pbr,
      pool,
      accentHex: trimByArchetype[opts.archetype],
      eyeHex: activeHex,
    });
    if (fixerInst) {
      fallbackRig.root.visible = false;
      root.add(fixerInst.pivot);
    }
  };
  if (assets) attachGlbModel(assets);

  const state = {
    currentYaw: opts.status === 'running' ? 0 : Math.PI,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
  };
  const tmpWorld = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();

  return {
    root,
    attachGlbModel,
    update(deltaSec, elapsedSec, status, phase, playerWorldPos) {
      if (fixerInst) {
        updateFixerGlb3States({
          fixer: fixerInst,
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
      } else {
        updateFriendlyRobot3States({
          rig: fallbackRig,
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
      }
    },
    setStatusColor(hex) {
      activeHex = hex;
      fallbackRig.eyeMat.color.setHex(hex);
      fallbackRig.eyeMat.emissive.setHex(hex);
      fallbackRig.ringMat.color.setHex(hex);
      fallbackRig.telepathyMat.color.setHex(hex);
      if (fixerInst) {
        fixerInst.ringMat.color.setHex(hex);
        fixerInst.telepathyMat.color.setHex(hex);
      }
    },
    dispose() {
      fixerInst?.dispose();
      fallbackRig.dispose();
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
 * NÍVEL 1 (SUB-AGENTE) — Robot Fixer Base Limpo (sem chave inglesa, 1.88m)
 */
export function createSubAgentRobot(
  status: MicrojobNodeStatus,
  pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool,
  assets: CyberCityAssetBundle | null
): SubAgentRobotHandle {
  let activeHex = STATUS_VISUAL_HEX[status];
  const root = new THREE.Group();

  const fallbackRig = buildFriendlyRobotRig({
    pool,
    pbr,
    shellHex: 0xdde5f0,
    trimHex: 0x3b82f6,
    eyeHex: activeHex,
    scale: 1.06,
  });
  root.add(fallbackRig.root);

  let fixerInst: FixerGlbInstance | null = null;
  const attachGlbModel = (bundle: CyberCityAssetBundle) => {
    if (fixerInst || !bundle.robotFixer) return;
    fixerInst = instantiateFixerGlbTier({
      assets: bundle,
      tier: 'subagent',
      pbr,
      pool,
      accentHex: 0x3b82f6,
      eyeHex: activeHex,
    });
    if (fixerInst) {
      fallbackRig.root.visible = false;
      root.add(fixerInst.pivot);
    }
  };
  if (assets) attachGlbModel(assets);

  const state = {
    currentYaw: status === 'running' ? 0 : Math.PI,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
  };
  const tmpWorld = new THREE.Vector3();
  const tmpLocal = new THREE.Vector3();

  return {
    root,
    attachGlbModel,
    update(deltaSec, elapsedSec, st, phase, playerWorldPos) {
      if (fixerInst) {
        updateFixerGlb3States({
          fixer: fixerInst,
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
      } else {
        updateFriendlyRobot3States({
          rig: fallbackRig,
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
      }
    },
    setStatusColor(hex) {
      activeHex = hex;
      fallbackRig.eyeMat.color.setHex(hex);
      fallbackRig.eyeMat.emissive.setHex(hex);
      fallbackRig.ringMat.color.setHex(hex);
      fallbackRig.telepathyMat.color.setHex(hex);
      if (fixerInst) {
        fixerInst.ringMat.color.setHex(hex);
        fixerInst.telepathyMat.color.setHex(hex);
      }
    },
    dispose() {
      fixerInst?.dispose();
      fallbackRig.dispose();
    },
  };
}
