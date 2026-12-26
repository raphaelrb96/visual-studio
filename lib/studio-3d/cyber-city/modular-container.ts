import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  STATUS_VISUAL_CSS,
  STATUS_VISUAL_HEX,
  type ContainerSlotSpec,
  type PickableMeta,
} from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import {
  createHoloScreenHandle,
  createHoloVolumeMaterial,
  type HologramUniformController,
  type HoloScreenHandle,
} from './hologram-shader';
import {
  createStageAgentRobot,
  createSubAgentRobot,
  type SharedRobotGeometryPool,
  type StageAgentRobotHandle,
  type SubAgentRobotHandle,
} from './robots';
import {
  createArtifact3DObject,
  type Artifact3DHandle,
  type SharedArtifactGeometryPool,
} from './artifacts';

/**
 * Dimensões ISO Sci-Fi padronizadas para encaixe perfeito tipo quebra-cabeça
 */
export const CONTAINER_W = 6.2;
export const CONTAINER_H = 3.45;
export const CONTAINER_D = 4.35;
export const CONTAINER_STACK_STEP_Y = 3.58;

/**
 * Pool único de geometrias do Contêiner Modular de Vidro.
 * Todos os contêineres (Trabalho Único e Lote em Massa) compartilham os mesmos buffers GPU.
 */
export class SharedContainerGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  public readonly baseSlab: THREE.BufferGeometry;
  public readonly floorGrate: THREE.BufferGeometry;
  public readonly roofSlab: THREE.BufferGeometry;
  public readonly cornerPillar: THREE.BufferGeometry;
  public readonly twistLock: THREE.BufferGeometry;
  public readonly couplerPin: THREE.BufferGeometry;
  public readonly frontGlass: THREE.BufferGeometry;
  public readonly sideGlass: THREE.BufferGeometry;
  public readonly tensionCable: THREE.BufferGeometry;
  public readonly statusBar: THREE.BufferGeometry;
  public readonly selectFrameBarH: THREE.BufferGeometry;
  public readonly selectFrameBarV: THREE.BufferGeometry;
  public readonly holoMainPlane: THREE.BufferGeometry;
  public readonly holoWingPlane: THREE.BufferGeometry;
  public readonly holoEmitterPad: THREE.BufferGeometry;
  public readonly badgePlate: THREE.BufferGeometry;

  // Geometrias simplificadas para InstancedContainerBatchStack (LOD 1/2 — 100+ contêineres)
  public readonly instChassisFrame: THREE.BufferGeometry;
  public readonly instGlassShell: THREE.BufferGeometry;
  public readonly instCoreHolo: THREE.BufferGeometry;
  public readonly instLedStrip: THREE.BufferGeometry;

  constructor() {
    this.baseSlab = this.track(new RoundedBoxGeometry(CONTAINER_W, 0.28, CONTAINER_D, 2, 0.05));
    this.floorGrate = this.track(new THREE.BoxGeometry(CONTAINER_W - 0.5, 0.04, CONTAINER_D - 0.5));
    this.roofSlab = this.track(new RoundedBoxGeometry(CONTAINER_W, 0.24, CONTAINER_D, 2, 0.05));
    this.cornerPillar = this.track(new RoundedBoxGeometry(0.24, CONTAINER_H - 0.36, 0.24, 2, 0.04));
    this.twistLock = this.track(new RoundedBoxGeometry(0.36, 0.22, 0.36, 2, 0.04));
    this.couplerPin = this.track(new THREE.CylinderGeometry(0.085, 0.085, 0.18, 10));

    this.frontGlass = this.track(new THREE.PlaneGeometry(CONTAINER_W - 0.46, CONTAINER_H - 0.56));
    this.sideGlass = this.track(new THREE.PlaneGeometry(CONTAINER_D - 0.46, CONTAINER_H - 0.56));
    this.tensionCable = this.track(new THREE.CylinderGeometry(0.016, 0.016, CONTAINER_H - 0.48, 6));
    this.statusBar = this.track(new THREE.BoxGeometry(CONTAINER_W - 0.85, 0.07, 0.08));

    this.selectFrameBarH = this.track(new THREE.BoxGeometry(CONTAINER_W + 0.16, 0.07, 0.07));
    this.selectFrameBarV = this.track(new THREE.BoxGeometry(0.07, CONTAINER_H + 0.12, 0.07));

    this.holoMainPlane = this.track(new THREE.PlaneGeometry(2.35, 1.32));
    this.holoWingPlane = this.track(new THREE.PlaneGeometry(1.05, 0.92));
    this.holoEmitterPad = this.track(new THREE.CylinderGeometry(0.45, 0.55, 0.08, 8));
    this.badgePlate = this.track(new THREE.PlaneGeometry(2.4, 0.42));

    // Versões instanciadas ultra-leves para pilhas massivas em Lote
    this.instChassisFrame = this.track(new RoundedBoxGeometry(CONTAINER_W, 0.34, CONTAINER_D, 2, 0.05));
    this.instGlassShell = this.track(
      new THREE.BoxGeometry(CONTAINER_W - 0.22, CONTAINER_H - 0.48, CONTAINER_D - 0.22)
    );
    this.instCoreHolo = this.track(new THREE.BoxGeometry(2.4, 1.35, 0.12));
    this.instLedStrip = this.track(new THREE.BoxGeometry(CONTAINER_W - 0.6, 0.11, 0.1));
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

export interface ModularContainerHandle {
  id: string;
  root: THREE.Group;
  spec: ContainerSlotSpec;
  syncSpec: (next: ContainerSlotSpec) => void;
  update: (t: number, phase: number) => void;
  dispose: () => void;
}

function createGlassHeaderTexture(code: string, title: string, accentCss: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(7, 11, 20, 0.9)';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = accentCss;
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, c.width - 6, c.height - 6);
  ctx.fillStyle = accentCss;
  ctx.fillRect(14, 18, 10, 60);
  ctx.font = '800 22px monospace';
  ctx.fillStyle = accentCss;
  ctx.fillText(code.toUpperCase(), 38, 38);
  ctx.font = '900 26px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(title.slice(0, 26), 38, 74);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * COMPONENTE-MESTRE REUTILIZÁVEL: CONTÊINER MODULAR DE VIDRO TENSIONADO (LOD 0)
 *
 * Encaixa perfeitamente vertical e horizontalmente (twist-locks + acopladores ópticos).
 * Contém Robô Agente Nível 2 + Telas Holográficas GLSL + Sub-Agentes Nível 3 + Artefatos 3D.
 */
export function createModularGlassContainer(
  initialSpec: ContainerSlotSpec,
  deps: {
    pbr: CyberPbrLibrary;
    holo: HologramUniformController;
    containerPool: SharedContainerGeometryPool;
    robotPool: SharedRobotGeometryPool;
    artifactPool: SharedArtifactGeometryPool;
    registerPickable: (obj: THREE.Object3D, meta: PickableMeta) => void;
  }
): ModularContainerHandle {
  const { pbr, holo, containerPool, robotPool, artifactPool, registerPickable } = deps;
  const root = new THREE.Group();
  let spec = initialSpec;

  const statusHex = STATUS_VISUAL_HEX[spec.status];
  const statusCss = STATUS_VISUAL_CSS[spec.status];

  const ledMat = new THREE.MeshStandardMaterial({
    color: statusHex,
    emissive: statusHex,
    emissiveIntensity: spec.status === 'running' ? 2.5 : 1.4,
    roughness: 0.2,
    toneMapped: false,
  });

  const selectFrameMat = new THREE.MeshStandardMaterial({
    color: 0xf5b800,
    emissive: 0xf5b800,
    emissiveIntensity: 2.6,
    roughness: 0.15,
    toneMapped: false,
  });

  const couplerGlowMat = createHoloVolumeMaterial(holo, spec.accentHex, 0.7, 3.8);

  // ── 1. CHASSI ESTRUTURAL CHANFRADO (BASE + TETO + 4 PILARES + 8 TWIST-LOCKS) ──
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const baseSlab = new THREE.Mesh(containerPool.baseSlab, pbr.obsidianCarbonSteel);
  baseSlab.position.y = 0.14;
  baseSlab.castShadow = true;
  baseSlab.receiveShadow = true;
  chassisGroup.add(baseSlab);

  const floorGrate = new THREE.Mesh(containerPool.floorGrate, pbr.industrialDeckGrate);
  floorGrate.position.y = 0.295;
  floorGrate.receiveShadow = true;
  chassisGroup.add(floorGrate);

  const roofSlab = new THREE.Mesh(containerPool.roofSlab, pbr.obsidianCarbonSteel);
  roofSlab.position.y = CONTAINER_H - 0.12;
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  chassisGroup.add(roofSlab);

  const halfW = CONTAINER_W / 2 - 0.14;
  const halfD = CONTAINER_D / 2 - 0.14;

  // 4 Pilares de canto + 8 Twist-Locks industriais (encaixe tipo quebra-cabeça)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const pillar = new THREE.Mesh(containerPool.cornerPillar, pbr.gunmetalArmor);
      pillar.position.set(sx * halfW, CONTAINER_H / 2, sz * halfD);
      pillar.castShadow = true;
      chassisGroup.add(pillar);

      const lockBot = new THREE.Mesh(containerPool.twistLock, pbr.titaniumHighlight);
      lockBot.position.set(sx * (CONTAINER_W / 2 - 0.12), 0.12, sz * (CONTAINER_D / 2 - 0.12));
      chassisGroup.add(lockBot);

      const lockTop = new THREE.Mesh(containerPool.twistLock, pbr.titaniumHighlight);
      lockTop.position.set(
        sx * (CONTAINER_W / 2 - 0.12),
        CONTAINER_H - 0.1,
        sz * (CONTAINER_D / 2 - 0.12)
      );
      chassisGroup.add(lockTop);

      // Pino óptico vertical no topo para conectar ao contêiner empilhado acima
      const pin = new THREE.Mesh(containerPool.couplerPin, couplerGlowMat);
      pin.position.set(sx * (halfW - 0.35), CONTAINER_H + 0.04, sz * (halfD - 0.35));
      chassisGroup.add(pin);
    }
  }

  // Cabos de tensão arquitetônica nas laterais
  for (const sx of [-1, 1]) {
    for (const tz of [-0.95, 0.95]) {
      const cable = new THREE.Mesh(containerPool.tensionCable, pbr.titaniumHighlight);
      cable.position.set(sx * (CONTAINER_W / 2 - 0.09), CONTAINER_H / 2, tz);
      chassisGroup.add(cable);
    }
  }

  // Barras LED de Status na fachada frontal (topo e base)
  const topLed = new THREE.Mesh(containerPool.statusBar, ledMat);
  topLed.position.set(0, CONTAINER_H - 0.12, CONTAINER_D / 2 + 0.01);
  const botLed = new THREE.Mesh(containerPool.statusBar, ledMat);
  botLed.position.set(0, 0.14, CONTAINER_D / 2 + 0.01);
  chassisGroup.add(topLed, botLed);

  // Placa de identificação técnica fixada na viga superior do contêiner
  let badgeTex = createGlassHeaderTexture(spec.code, spec.title, statusCss);
  const badgeMat = new THREE.MeshStandardMaterial({
    map: badgeTex,
    emissiveMap: badgeTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });
  const badgeMesh = new THREE.Mesh(containerPool.badgePlate, badgeMat);
  badgeMesh.position.set(-CONTAINER_W / 2 + 1.45, CONTAINER_H - 0.42, CONTAINER_D / 2 + 0.02);
  chassisGroup.add(badgeMesh);

  // ── 2. PAREDES DE VIDRO TENSIONADO (4 LADOS) ──
  const glassFront = new THREE.Mesh(containerPool.frontGlass, pbr.tensionGlass);
  glassFront.position.set(0, CONTAINER_H / 2, CONTAINER_D / 2 - 0.06);
  const glassBack = new THREE.Mesh(containerPool.frontGlass, pbr.tensionGlass);
  glassBack.position.set(0, CONTAINER_H / 2, -(CONTAINER_D / 2 - 0.06));
  const glassLeft = new THREE.Mesh(containerPool.sideGlass, pbr.tensionGlass);
  glassLeft.rotation.y = Math.PI / 2;
  glassLeft.position.set(-(CONTAINER_W / 2 - 0.06), CONTAINER_H / 2, 0);
  const glassRight = new THREE.Mesh(containerPool.sideGlass, pbr.tensionGlass);
  glassRight.rotation.y = Math.PI / 2;
  glassRight.position.set(CONTAINER_W / 2 - 0.06, CONTAINER_H / 2, 0);
  root.add(glassFront, glassBack, glassLeft, glassRight);

  // Moldura luminosa dourada quando o contêiner está selecionado
  const selectionGroup = new THREE.Group();
  const sfTop = new THREE.Mesh(containerPool.selectFrameBarH, selectFrameMat);
  sfTop.position.set(0, CONTAINER_H + 0.02, CONTAINER_D / 2 + 0.05);
  const sfBot = new THREE.Mesh(containerPool.selectFrameBarH, selectFrameMat);
  sfBot.position.set(0, -0.02, CONTAINER_D / 2 + 0.05);
  const sfLeft = new THREE.Mesh(containerPool.selectFrameBarV, selectFrameMat);
  sfLeft.position.set(-CONTAINER_W / 2 - 0.05, CONTAINER_H / 2, CONTAINER_D / 2 + 0.05);
  const sfRight = new THREE.Mesh(containerPool.selectFrameBarV, selectFrameMat);
  sfRight.position.set(CONTAINER_W / 2 + 0.05, CONTAINER_H / 2, CONTAINER_D / 2 + 0.05);
  selectionGroup.add(sfTop, sfBot, sfLeft, sfRight);
  selectionGroup.visible = spec.isSelected;
  root.add(selectionGroup);

  // Registra o chassi do contêiner como clicável
  registerPickable(chassisGroup, {
    selectionId: spec.selectionId,
    kind: spec.batchId
      ? 'batch_item'
      : spec.id === 'planning_architecture'
        ? 'planning'
        : 'stage',
    label: `${spec.code} · ${spec.title}`,
    subtitle: spec.subtitle,
    status: spec.status,
    towerId: spec.towerId,
    badge: spec.code,
    batchId: spec.batchId,
    itemIndex: spec.itemIndex,
    planId: spec.planId,
  });

  // ── 3. INTERIOR: ROBÔ AGENTE NÍVEL 2 + HOLOGRAMAS GLSL ──
  const stageRobot: StageAgentRobotHandle = createStageAgentRobot(
    { archetype: spec.robotArchetype, status: spec.status },
    pbr,
    robotPool
  );
  stageRobot.root.position.set(-0.65, 0.31, -0.55);
  root.add(stageRobot.root);

  registerPickable(stageRobot.root, {
    selectionId: spec.selectionId,
    kind: spec.batchId
      ? 'batch_item'
      : spec.id === 'planning_architecture'
        ? 'planning'
        : 'stage',
    label: `Robô Agente · ${spec.title}`,
    subtitle: spec.subtitle,
    status: spec.status,
    towerId: spec.towerId,
    badge: spec.code,
    batchId: spec.batchId,
    itemIndex: spec.itemIndex,
    planId: spec.planId,
  });

  // Projetor holográfico físico no piso + Tela Holográfica Principal + 2 Abas Anguladas
  const emitterPad = new THREE.Mesh(containerPool.holoEmitterPad, pbr.obsidianCarbonSteel);
  emitterPad.position.set(-0.3, 0.34, 0.72);
  root.add(emitterPad);

  const holoScreen: HoloScreenHandle = createHoloScreenHandle(holo, {
    mode: spec.screenMode,
    code: spec.code,
    title: spec.title,
    accentCss: statusCss,
    accentHex: spec.status === 'pending' ? spec.accentHex : statusHex,
    progressPct: spec.progressPct,
    lines: spec.screenLines,
  });

  const holoRig = new THREE.Group();
  holoRig.position.set(-0.3, 1.62, 0.68);
  root.add(holoRig);

  const mainScreen = new THREE.Mesh(containerPool.holoMainPlane, holoScreen.material);
  holoRig.add(mainScreen);

  const wingMat = createHoloVolumeMaterial(
    holo,
    spec.status === 'pending' ? spec.accentHex : statusHex,
    0.42,
    3.2
  );
  const leftWing = new THREE.Mesh(containerPool.holoWingPlane, wingMat);
  leftWing.position.set(-1.62, 0.04, -0.25);
  leftWing.rotation.y = 0.48;
  const rightWing = new THREE.Mesh(containerPool.holoWingPlane, wingMat);
  rightWing.position.set(1.62, 0.04, -0.25);
  rightWing.rotation.y = -0.48;
  holoRig.add(leftWing, rightWing);

  // ── 4. ROBÔS SUB-AGENTES (NÍVEL 3) & ARTEFATOS 3D EM DOCKS MAGNÉTICOS ──
  const subAgentHandles: Array<{ handle: SubAgentRobotHandle; id: string }> = [];
  const artifactHandles: Array<{ handle: Artifact3DHandle; id: string }> = [];

  const subPositions: Array<[number, number, number]> = [
    [-2.25, 0.31, -0.85],
    [-2.25, 0.31, 0.65],
    [1.85, 0.31, -1.1],
    [2.35, 0.31, -0.25],
  ];

  spec.subAgents.slice(0, 4).forEach((sub, idx) => {
    const pos = subPositions[idx] || [1.9, 0.31, -0.8];
    const subHandle = createSubAgentRobot(sub.status, pbr, robotPool);
    subHandle.root.position.set(pos[0], pos[1], pos[2]);
    subHandle.root.rotation.y = pos[0] < 0 ? 0.5 : -0.5;
    root.add(subHandle.root);
    subAgentHandles.push({ handle: subHandle, id: sub.id });

    registerPickable(subHandle.root, {
      selectionId: sub.selectionId,
      kind: 'agent',
      label: `Sub-Agente · ${sub.label}`,
      subtitle: `${sub.engine} · ${sub.runsCount} exec.`,
      status: sub.status,
      towerId: spec.towerId,
      badge: sub.roleTag || 'SUB',
    });
  });

  // Docks de Artefatos 3D (alinhados no deck direito do contêiner)
  spec.artifacts.slice(0, 6).forEach((art, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const artHandle = createArtifact3DObject(
      {
        family: art.family,
        isOfficial: art.isOfficial,
        isSelected: art.isSelected,
      },
      pbr,
      holo,
      artifactPool
    );
    artHandle.root.position.set(1.55 + col * 0.92, 0.31, 0.35 + row * 0.85 - 0.55);
    root.add(artHandle.root);
    artifactHandles.push({ handle: artHandle, id: art.id });

    registerPickable(artHandle.root, {
      selectionId: art.selectionId,
      kind: 'artifact',
      label: art.label,
      subtitle: art.isOfficial
        ? '★ Artefato Oficial Selecionado'
        : `Artefato 3D (${art.kind})`,
      status: 'done',
      towerId: spec.towerId,
      isOfficial: art.isOfficial,
    });
  });

  return {
    id: spec.id,
    root,
    get spec() {
      return spec;
    },
    syncSpec(next) {
      const prevStatus = spec.status;
      const prevTitle = spec.title;
      const prevProgress = spec.progressPct;
      const prevLinesKey = spec.screenLines.join('|');
      spec = next;

      const nextHex = STATUS_VISUAL_HEX[next.status];
      const nextCss = STATUS_VISUAL_CSS[next.status];

      selectionGroup.visible = next.isSelected;
      ledMat.color.setHex(nextHex);
      ledMat.emissive.setHex(nextHex);
      stageRobot.setStatusColor(nextHex);
      (wingMat.uniforms.uColor.value as THREE.Color).setHex(
        next.status === 'pending' ? next.accentHex : nextHex
      );

      // Atualiza tela holográfica e placa apenas se dados mudaram
      const nextLinesKey = next.screenLines.join('|');
      if (
        prevStatus !== next.status ||
        prevTitle !== next.title ||
        prevProgress !== next.progressPct ||
        prevLinesKey !== nextLinesKey
      ) {
        holoScreen.updateContent({
          mode: next.screenMode,
          code: next.code,
          title: next.title,
          accentCss: nextCss,
          accentHex: next.status === 'pending' ? next.accentHex : nextHex,
          progressPct: next.progressPct,
          lines: next.screenLines,
          boost: next.status === 'running' ? 1.45 : 1.18,
        });

        const nextBadgeTex = createGlassHeaderTexture(next.code, next.title, nextCss);
        badgeMat.map = nextBadgeTex;
        badgeMat.emissiveMap = nextBadgeTex;
        badgeMat.needsUpdate = true;
        badgeTex.dispose();
        badgeTex = nextBadgeTex;
      }

      // Sincroniza status dos sub-agentes e seleção dos artefatos
      next.subAgents.slice(0, subAgentHandles.length).forEach((sub, i) => {
        subAgentHandles[i]?.handle.setStatusColor(STATUS_VISUAL_HEX[sub.status]);
      });
      next.artifacts.slice(0, artifactHandles.length).forEach((art, i) => {
        artifactHandles[i]?.handle.setHighlighted(art.isOfficial, art.isSelected);
      });
    },
    update(t, phase) {
      stageRobot.update(t, spec.status, phase);
      holoRig.position.y = 1.62 + Math.sin(t * 2.1 + phase) * 0.035;

      if (spec.status === 'running') {
        ledMat.emissiveIntensity = 1.9 + Math.sin(t * 7.5 + phase) * 0.85;
      } else if (spec.status === 'error') {
        ledMat.emissiveIntensity = Math.sin(t * 9.0) > 0 ? 2.8 : 0.35;
      } else {
        ledMat.emissiveIntensity = spec.status === 'done' ? 1.45 : 0.7;
      }

      subAgentHandles.forEach((entry, idx) => {
        const subStatus = spec.subAgents[idx]?.status || spec.status;
        entry.handle.update(t, subStatus, phase + idx * 0.9);
      });

      artifactHandles.forEach((entry, idx) => {
        entry.handle.update(t, phase + idx * 0.75);
      });
    },
    dispose() {
      stageRobot.dispose();
      subAgentHandles.forEach((s) => s.handle.dispose());
      artifactHandles.forEach((a) => a.handle.dispose());
      ledMat.dispose();
      selectFrameMat.dispose();
      badgeMat.dispose();
      badgeTex.dispose();
    },
  };
}

export interface InstancedBatchContainerEntry {
  spec: ContainerSlotSpec;
  position: THREE.Vector3;
  rotationY: number;
}

export interface InstancedBatchStackHandle {
  root: THREE.Group;
  raycastMeshes: THREE.InstancedMesh[];
  getMetaByInstanceId: (instanceId: number) => PickableMeta | null;
  updateColors: (entries: InstancedBatchContainerEntry[]) => void;
  dispose: () => void;
}

/**
 * EMPILHAMENTO MASSIVO DE CONTÊINERES VIA InstancedMesh (LOD 1/2 — 60 FPS PARA 200+ ITENS EM LOTE!)
 * Usa apenas 5 draw calls totais para desenhar centenas de contêineres de vidro empilhados.
 */
export function createInstancedBatchStack(
  entries: InstancedBatchContainerEntry[],
  pbr: CyberPbrLibrary,
  pool: SharedContainerGeometryPool
): InstancedBatchStackHandle {
  const root = new THREE.Group();
  const count = Math.max(1, entries.length);

  const baseInst = new THREE.InstancedMesh(pool.instChassisFrame, pbr.obsidianCarbonSteel, count);
  const roofInst = new THREE.InstancedMesh(pool.instChassisFrame, pbr.obsidianCarbonSteel, count);
  const glassInst = new THREE.InstancedMesh(pool.instGlassShell, pbr.tensionGlass, count);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.8,
    roughness: 0.2,
    toneMapped: false,
  });
  const ledInst = new THREE.InstancedMesh(pool.instLedStrip, ledMat, count);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const coreInst = new THREE.InstancedMesh(pool.instCoreHolo, coreMat, count);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const metaList: PickableMeta[] = [];

  const applyTransformsAndColors = (list: InstancedBatchContainerEntry[]) => {
    metaList.length = 0;
    list.forEach((entry, i) => {
      const { position, rotationY, spec } = entry;

      // Base
      dummy.position.set(position.x, position.y + 0.17, position.z);
      dummy.rotation.set(0, rotationY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      baseInst.setMatrixAt(i, dummy.matrix);

      // Teto
      dummy.position.set(position.x, position.y + CONTAINER_H - 0.17, position.z);
      dummy.updateMatrix();
      roofInst.setMatrixAt(i, dummy.matrix);

      // Vidro tensionado
      dummy.position.set(position.x, position.y + CONTAINER_H / 2, position.z);
      dummy.updateMatrix();
      glassInst.setMatrixAt(i, dummy.matrix);

      // LED frontal (deslocado no eixo Z local do contêiner)
      const sin = Math.sin(rotationY);
      const cos = Math.cos(rotationY);
      const frontOff = CONTAINER_D / 2 + 0.04;
      dummy.position.set(
        position.x + sin * frontOff,
        position.y + CONTAINER_H - 0.2,
        position.z + cos * frontOff
      );
      dummy.updateMatrix();
      ledInst.setMatrixAt(i, dummy.matrix);

      // Núcleo holográfico interno
      dummy.position.set(
        position.x + sin * 0.4,
        position.y + CONTAINER_H * 0.52,
        position.z + cos * 0.4
      );
      dummy.updateMatrix();
      coreInst.setMatrixAt(i, dummy.matrix);

      const hex = spec.isSelected ? 0xf5b800 : STATUS_VISUAL_HEX[spec.status];
      color.setHex(hex);
      ledInst.setColorAt(i, color);
      coreInst.setColorAt(i, color);

      metaList.push({
        selectionId: spec.selectionId,
        kind: 'batch_item',
        label: `${spec.code} · ${spec.title}`,
        subtitle: spec.subtitle,
        status: spec.status,
        towerId: spec.towerId,
        badge: spec.code,
        batchId: spec.batchId,
        itemIndex: spec.itemIndex,
        planId: spec.planId,
      });
    });

    baseInst.instanceMatrix.needsUpdate = true;
    roofInst.instanceMatrix.needsUpdate = true;
    glassInst.instanceMatrix.needsUpdate = true;
    ledInst.instanceMatrix.needsUpdate = true;
    coreInst.instanceMatrix.needsUpdate = true;
    if (ledInst.instanceColor) ledInst.instanceColor.needsUpdate = true;
    if (coreInst.instanceColor) coreInst.instanceColor.needsUpdate = true;
  };

  applyTransformsAndColors(entries);

  baseInst.castShadow = true;
  baseInst.receiveShadow = true;
  roofInst.castShadow = true;

  root.add(baseInst, roofInst, glassInst, ledInst, coreInst);

  return {
    root,
    raycastMeshes: [glassInst, baseInst],
    getMetaByInstanceId(instanceId) {
      return metaList[instanceId] || null;
    },
    updateColors(nextEntries) {
      if (nextEntries.length !== count) return;
      applyTransformsAndColors(nextEntries);
    },
    dispose() {
      ledMat.dispose();
      coreMat.dispose();
      baseInst.dispose();
      roofInst.dispose();
      glassInst.dispose();
      ledInst.dispose();
      coreInst.dispose();
    },
  };
}
