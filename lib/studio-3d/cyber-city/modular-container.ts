import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  STATUS_VISUAL_CSS,
  STATUS_VISUAL_HEX,
  type ContainerSlotSpec,
  type PickableMeta,
} from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import type { CyberCityAssetBundle } from './asset-loader';
import {
  createHoloScreenHandle,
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
 * ESCALA INDUSTRIAL REAL (5× O ORQUESTRADOR TONY STARK DE ~2.4m!)
 *
 * Cada galpão-contêiner industrial tem 12.6m de largura × 11.4m de altura × 9.4m de profundidade.
 * - Trabalho Individual: fica no Térreo (Andar 0) dentro do seu Bairro Industrial.
 * - Múltiplos Trabalhos / Lote: empilha verticalmente (1 andar = 1 planejamento ou 1 trabalho).
 */
export const CONTAINER_W = 12.6;
export const CONTAINER_H = 11.4;
export const CONTAINER_D = 9.4;
export const CONTAINER_STACK_STEP_Y = 11.6;

export class SharedContainerGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  public readonly baseSlab: THREE.BufferGeometry;
  public readonly floorDeck: THREE.BufferGeometry;
  public readonly hazardCurb: THREE.BufferGeometry;
  public readonly roofSlab: THREE.BufferGeometry;
  public readonly cornerColumn: THREE.BufferGeometry;
  public readonly twistLock: THREE.BufferGeometry;
  public readonly sideWallSolid: THREE.BufferGeometry;
  public readonly backWallSolid: THREE.BufferGeometry;
  public readonly frontGlass: THREE.BufferGeometry;
  public readonly mullionV: THREE.BufferGeometry;
  public readonly transomH: THREE.BufferGeometry;
  public readonly statusBar: THREE.BufferGeometry;
  public readonly fasciaSignFrame: THREE.BufferGeometry;
  public readonly fasciaSignFace: THREE.BufferGeometry;
  public readonly roofVentUnit: THREE.BufferGeometry;
  public readonly gantryBeam: THREE.BufferGeometry;
  public readonly selectFrameH: THREE.BufferGeometry;
  public readonly selectFrameV: THREE.BufferGeometry;
  public readonly wallDisplayFrame: THREE.BufferGeometry;
  public readonly wallDisplayPlane: THREE.BufferGeometry;

  // Versões instanciadas ultra-leves para pilhas massivas em Lote (LOD 1/2)
  public readonly instChassisFrame: THREE.BufferGeometry;
  public readonly instBackAndSides: THREE.BufferGeometry;
  public readonly instFrontGlass: THREE.BufferGeometry;
  public readonly instLedStrip: THREE.BufferGeometry;

  constructor() {
    this.baseSlab = this.track(new RoundedBoxGeometry(CONTAINER_W, 0.72, CONTAINER_D, 2, 0.1));
    this.floorDeck = this.track(new THREE.BoxGeometry(CONTAINER_W - 0.9, 0.08, CONTAINER_D - 0.9));
    this.hazardCurb = this.track(new THREE.BoxGeometry(CONTAINER_W + 0.12, 0.24, 0.18));
    this.roofSlab = this.track(new RoundedBoxGeometry(CONTAINER_W + 0.2, 0.85, CONTAINER_D + 0.2, 2, 0.1));

    this.cornerColumn = this.track(new RoundedBoxGeometry(0.68, CONTAINER_H - 0.6, 0.68, 2, 0.08));
    this.twistLock = this.track(new RoundedBoxGeometry(0.92, 0.48, 0.92, 2, 0.06));

    // Paredes laterais e traseira em chapa metálica corrugada real (Poly Haven PBR!)
    this.sideWallSolid = this.track(new THREE.BoxGeometry(0.32, CONTAINER_H - 1.5, CONTAINER_D - 1.2));
    this.backWallSolid = this.track(new THREE.BoxGeometry(CONTAINER_W - 1.2, CONTAINER_H - 1.5, 0.36));

    // Cortina frontal panorâmica de vidro arquitetônico (totalmente transparente por dentro)
    this.frontGlass = this.track(new THREE.PlaneGeometry(CONTAINER_W - 1.1, CONTAINER_H - 2.9));
    this.mullionV = this.track(new THREE.BoxGeometry(0.16, CONTAINER_H - 2.8, 0.24));
    this.transomH = this.track(new THREE.BoxGeometry(CONTAINER_W - 1.0, 0.2, 0.26));

    // Barra LED de status fina e controlada (não ofusca!)
    this.statusBar = this.track(new THREE.BoxGeometry(CONTAINER_W - 1.6, 0.14, 0.14));

    // Placa industrial gigante 100% legível na viga superior frontal
    this.fasciaSignFrame = this.track(new RoundedBoxGeometry(9.6, 1.9, 0.34, 2, 0.06));
    this.fasciaSignFace = this.track(new THREE.PlaneGeometry(9.3, 1.72));

    // Equipamentos de teto industrial (exaustores / unidades HVAC + viga ponte-rolante interna)
    this.roofVentUnit = this.track(new RoundedBoxGeometry(2.6, 0.72, 2.2, 2, 0.08));
    this.gantryBeam = this.track(new THREE.BoxGeometry(CONTAINER_W - 1.4, 0.38, 0.44));

    this.selectFrameH = this.track(new THREE.BoxGeometry(CONTAINER_W + 0.36, 0.14, 0.14));
    this.selectFrameV = this.track(new THREE.BoxGeometry(0.14, CONTAINER_H + 0.24, 0.14));

    // Painel de telemetria gigante montado na parede interna (visível e legível através do vidro!)
    this.wallDisplayFrame = this.track(new RoundedBoxGeometry(7.2, 4.15, 0.24, 2, 0.05));
    this.wallDisplayPlane = this.track(new THREE.PlaneGeometry(6.9, 3.88));

    // InstancedMesh (LOD 1/2 para empilhamento massivo em lote)
    this.instChassisFrame = this.track(new RoundedBoxGeometry(CONTAINER_W, 0.85, CONTAINER_D, 2, 0.1));
    this.instBackAndSides = this.track(
      new THREE.BoxGeometry(CONTAINER_W - 0.5, CONTAINER_H - 1.6, CONTAINER_D - 0.6)
    );
    this.instFrontGlass = this.track(new THREE.PlaneGeometry(CONTAINER_W - 1.2, CONTAINER_H - 2.6));
    this.instLedStrip = this.track(new THREE.BoxGeometry(CONTAINER_W - 1.4, 0.18, 0.18));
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
  update: (deltaSec: number, elapsedSec: number, phase: number) => void;
  dispose: () => void;
}

/**
 * GALPÃO-CONTÊINER INDUSTRIAL MODULAR DE ESCALA 5× (`12.6m × 11.4m × 9.4m`)
 *
 * - Paredes em aço corrugado real Poly Haven (`box_profile_metal_sheet`) + vigas pesadas + vidro cristalino.
 * - Robô Agente Blender rigged (`RobotExpressive.glb` ~2.3m) + Sub-Agentes (`gears.glb`) + Artefatos 3D.
 * - Placa superior e tela interna 100% nítidas (`toneMapped: true`, zero estouramento de brilho).
 */
export function createModularGlassContainer(
  initialSpec: ContainerSlotSpec,
  deps: {
    pbr: CyberPbrLibrary;
    holo: HologramUniformController;
    assets: CyberCityAssetBundle | null;
    containerPool: SharedContainerGeometryPool;
    robotPool: SharedRobotGeometryPool;
    artifactPool: SharedArtifactGeometryPool;
    worldPosition: [number, number, number];
    registerPickable: (obj: THREE.Object3D, meta: PickableMeta) => void;
  }
): ModularContainerHandle {
  const {
    pbr,
    holo,
    assets,
    containerPool,
    robotPool,
    artifactPool,
    worldPosition,
    registerPickable,
  } = deps;
  const root = new THREE.Group();
  let spec = initialSpec;

  const statusHex = STATUS_VISUAL_HEX[spec.status];
  const statusCss = STATUS_VISUAL_CSS[spec.status];

  const ledMat = new THREE.MeshStandardMaterial({
    color: statusHex,
    emissive: statusHex,
    emissiveIntensity: spec.status === 'running' ? 1.35 : 0.85,
    roughness: 0.25,
    toneMapped: true,
  });

  const selectFrameMat = new THREE.MeshStandardMaterial({
    color: 0xe5a910,
    emissive: 0xe5a910,
    emissiveIntensity: 1.3,
    roughness: 0.2,
    toneMapped: true,
  });

  // ── 1. ESTRUTURA INDUSTRIAL PESADA (BASE + PAREDES CORRUGADAS + PILARES + TWIST-LOCKS) ──
  const structureGroup = new THREE.Group();
  root.add(structureGroup);

  const baseSlab = new THREE.Mesh(containerPool.baseSlab, pbr.heavySteelBeam);
  baseSlab.position.y = 0.36;
  baseSlab.castShadow = true;
  baseSlab.receiveShadow = true;
  structureGroup.add(baseSlab);

  const floorDeck = new THREE.Mesh(containerPool.floorDeck, pbr.industrialDeckGrate);
  floorDeck.position.y = 0.74;
  floorDeck.receiveShadow = true;
  structureGroup.add(floorDeck);

  // Faixa de segurança industrial na entrada do galpão
  const curb = new THREE.Mesh(containerPool.hazardCurb, pbr.hazardStripeMat);
  curb.position.set(0, 0.24, CONTAINER_D / 2 + 0.04);
  structureGroup.add(curb);

  const roofSlab = new THREE.Mesh(containerPool.roofSlab, pbr.heavySteelBeam);
  roofSlab.position.y = CONTAINER_H - 0.42;
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  structureGroup.add(roofSlab);

  // Paredes laterais e parede traseira em aço corrugado fotográfico real!
  const leftWall = new THREE.Mesh(containerPool.sideWallSolid, pbr.corrugatedWallMat);
  leftWall.position.set(-(CONTAINER_W / 2 - 0.28), CONTAINER_H / 2, 0);
  leftWall.castShadow = true;
  leftWall.receiveShadow = true;

  const rightWall = new THREE.Mesh(containerPool.sideWallSolid, pbr.corrugatedWallMat);
  rightWall.position.set(CONTAINER_W / 2 - 0.28, CONTAINER_H / 2, 0);
  rightWall.castShadow = true;
  rightWall.receiveShadow = true;

  const backWall = new THREE.Mesh(containerPool.backWallSolid, pbr.corrugatedWallMat);
  backWall.position.set(0, CONTAINER_H / 2, -(CONTAINER_D / 2 - 0.28));
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  structureGroup.add(leftWall, rightWall, backWall);

  // 4 Pilares metálicos H-beam + 8 Twist-Locks de encaixe nos vértices
  const halfW = CONTAINER_W / 2 - 0.34;
  const halfD = CONTAINER_D / 2 - 0.34;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(containerPool.cornerColumn, pbr.heavySteelBeam);
      col.position.set(sx * halfW, CONTAINER_H / 2, sz * halfD);
      col.castShadow = true;
      structureGroup.add(col);

      const lockBot = new THREE.Mesh(containerPool.twistLock, pbr.titaniumHighlight);
      lockBot.position.set(sx * (CONTAINER_W / 2 - 0.24), 0.28, sz * (CONTAINER_D / 2 - 0.24));
      const lockTop = new THREE.Mesh(containerPool.twistLock, pbr.titaniumHighlight);
      lockTop.position.set(
        sx * (CONTAINER_W / 2 - 0.24),
        CONTAINER_H - 0.26,
        sz * (CONTAINER_D / 2 - 0.24)
      );
      structureGroup.add(lockBot, lockTop);
    }
  }

  // Ponte rolante interna de fábrica sob o teto
  const gantry = new THREE.Mesh(containerPool.gantryBeam, pbr.gunmetalArmor);
  gantry.position.set(0, CONTAINER_H - 1.45, 0.8);
  structureGroup.add(gantry);

  // Unidades HVAC discretas embutidas no recuo do teto
  for (const vx of [-3.4, 3.4]) {
    const vent = new THREE.Mesh(containerPool.roofVentUnit, pbr.gunmetalArmor);
    vent.position.set(vx, CONTAINER_H - 0.05, -2.0);
    structureGroup.add(vent);
  }

  // Montantes verticais e travessa da fachada envidraçada
  for (const mx of [-2.4, 2.4]) {
    const mullion = new THREE.Mesh(containerPool.mullionV, pbr.heavySteelBeam);
    mullion.position.set(mx, (CONTAINER_H - 2.1) / 2 + 0.55, CONTAINER_D / 2 - 0.12);
    structureGroup.add(mullion);
  }
  const transom = new THREE.Mesh(containerPool.transomH, pbr.heavySteelBeam);
  transom.position.set(0, CONTAINER_H - 2.25, CONTAINER_D / 2 - 0.1);
  structureGroup.add(transom);

  // Barra fina LED de status (legível e contida)
  const statusBar = new THREE.Mesh(containerPool.statusBar, ledMat);
  statusBar.position.set(0, CONTAINER_H - 2.42, CONTAINER_D / 2 + 0.04);
  structureGroup.add(statusBar);

  // PLACA DE FACHADA INDUSTRIAL 100% LEGÍVEL (Zero Bloom!)
  const fasciaFrame = new THREE.Mesh(containerPool.fasciaSignFrame, pbr.heavySteelBeam);
  fasciaFrame.position.set(0, CONTAINER_H - 1.25, CONTAINER_D / 2 + 0.14);
  structureGroup.add(fasciaFrame);

  const buildFasciaSub = (s: ContainerSlotSpec) =>
    s.floorLabel ? `${s.floorLabel} · ${s.subtitle}` : s.subtitle;

  let signTex = pbr.createIndustrialSignTexture(
    spec.code,
    spec.title,
    statusCss,
    buildFasciaSub(spec)
  );
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xcad4e0,
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.2, // 100% legível e fosca — nunca aciona Bloom!
    roughness: 0.88,
    metalness: 0.0,
    toneMapped: true,
  });
  const signFace = new THREE.Mesh(containerPool.fasciaSignFace, signMat);
  signFace.position.set(0, CONTAINER_H - 1.25, CONTAINER_D / 2 + 0.33);
  structureGroup.add(signFace);

  // Cortina de vidro arquitetônico panorâmica (cristalina!)
  const frontGlass = new THREE.Mesh(containerPool.frontGlass, pbr.tensionGlass);
  frontGlass.position.set(0, (CONTAINER_H - 2.1) / 2 + 0.52, CONTAINER_D / 2 - 0.16);
  root.add(frontGlass);

  // Moldura de seleção (só aparece quando selecionado)
  const selectionGroup = new THREE.Group();
  const sfTop = new THREE.Mesh(containerPool.selectFrameH, selectFrameMat);
  sfTop.position.set(0, CONTAINER_H + 0.06, CONTAINER_D / 2 + 0.22);
  const sfBot = new THREE.Mesh(containerPool.selectFrameH, selectFrameMat);
  sfBot.position.set(0, 0.06, CONTAINER_D / 2 + 0.22);
  const sfL = new THREE.Mesh(containerPool.selectFrameV, selectFrameMat);
  sfL.position.set(-CONTAINER_W / 2 - 0.12, CONTAINER_H / 2, CONTAINER_D / 2 + 0.22);
  const sfR = new THREE.Mesh(containerPool.selectFrameV, selectFrameMat);
  sfR.position.set(CONTAINER_W / 2 + 0.12, CONTAINER_H / 2, CONTAINER_D / 2 + 0.22);
  selectionGroup.add(sfTop, sfBot, sfL, sfR);
  selectionGroup.visible = spec.isSelected;
  root.add(selectionGroup);

  const containerMeta: PickableMeta = {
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
    floorLabel: spec.floorLabel,
    batchId: spec.batchId,
    itemIndex: spec.itemIndex,
    planId: spec.planId,
    worldPosition: [worldPosition[0], worldPosition[1] + CONTAINER_H * 0.45, worldPosition[2]],
  };
  registerPickable(structureGroup, containerMeta);

  // ── 2. INTERIOR DO GALPÃO: TELA GIGANTE LEGÍVEL (Posicionada sem corte pela viga frontal!) ──
  const displayFrame = new THREE.Mesh(containerPool.wallDisplayFrame, pbr.heavySteelBeam);
  displayFrame.position.set(0, 4.05, -(CONTAINER_D / 2 - 0.65));
  root.add(displayFrame);

  const holoScreen: HoloScreenHandle = createHoloScreenHandle(holo, {
    mode: spec.screenMode,
    code: spec.code,
    title: spec.title,
    accentCss: statusCss,
    accentHex: spec.status === 'pending' ? spec.accentHex : statusHex,
    progressPct: spec.progressPct,
    lines: spec.screenLines,
  });

  const displayMesh = new THREE.Mesh(containerPool.wallDisplayPlane, holoScreen.material);
  displayMesh.position.set(0, 4.05, -(CONTAINER_D / 2 - 0.82));
  root.add(displayMesh);

  // Robô Agente Nível 2 (Blender RobotExpressive.glb rigged ~2.3m — escala real dentro do galpão 11.4m!)
  const stageRobot: StageAgentRobotHandle = createStageAgentRobot(
    { archetype: spec.robotArchetype, status: spec.status },
    pbr,
    assets
  );
  stageRobot.root.position.set(0, 0.78, 0.9);
  root.add(stageRobot.root);
  registerPickable(stageRobot.root, {
    ...containerMeta,
    label: `Robô Agente · ${spec.title}`,
  });

  // Sub-Agentes Nível 3 (lado esquerdo do galpão)
  const subAgentHandles: Array<{ handle: SubAgentRobotHandle; id: string }> = [];
  const subCoords: Array<[number, number, number]> = [
    [-4.2, 0.78, -1.6],
    [-4.2, 0.78, 1.4],
    [-2.5, 0.78, -1.8],
    [-2.5, 0.78, 1.8],
  ];
  spec.subAgents.slice(0, 4).forEach((sub, idx) => {
    const pos = subCoords[idx] || [-3.8, 0.78, 0];
    const subHandle = createSubAgentRobot(sub.status, pbr, robotPool, assets);
    subHandle.root.position.set(pos[0], pos[1], pos[2]);
    subHandle.root.rotation.y = 0.6;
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
      worldPosition: [worldPosition[0], worldPosition[1] + 2.5, worldPosition[2]],
    });
  });

  // Artefatos 3D em Docks Industriais (lado direito do galpão)
  const artifactHandles: Array<{ handle: Artifact3DHandle; id: string }> = [];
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
    artHandle.root.position.set(2.8 + col * 1.65, 0.78, -1.8 + row * 1.65);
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
      worldPosition: [worldPosition[0], worldPosition[1] + 2.5, worldPosition[2]],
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
        });

        const nextSignTex = pbr.createIndustrialSignTexture(
          next.code,
          next.title,
          nextCss,
          buildFasciaSub(next)
        );
        signMat.map = nextSignTex;
        signMat.emissiveMap = nextSignTex;
        signMat.needsUpdate = true;
        signTex.dispose();
        signTex = nextSignTex;
      }

      next.subAgents.slice(0, subAgentHandles.length).forEach((sub, i) => {
        subAgentHandles[i]?.handle.setStatusColor(STATUS_VISUAL_HEX[sub.status]);
      });
      next.artifacts.slice(0, artifactHandles.length).forEach((art, i) => {
        artifactHandles[i]?.handle.setHighlighted(art.isOfficial, art.isSelected);
      });
    },
    update(deltaSec, elapsedSec, phase) {
      stageRobot.update(deltaSec, elapsedSec, spec.status, phase);
      ledMat.emissiveIntensity =
        spec.status === 'running'
          ? 1.15 + Math.sin(elapsedSec * 5.0 + phase) * 0.35
          : spec.status === 'error'
            ? Math.sin(elapsedSec * 7.0) > 0
              ? 1.4
              : 0.35
            : 0.85;

      subAgentHandles.forEach((entry, idx) => {
        entry.handle.update(elapsedSec, spec.subAgents[idx]?.status || spec.status, phase + idx);
      });
      artifactHandles.forEach((entry, idx) => {
        entry.handle.update(elapsedSec, phase + idx * 0.7);
      });
    },
    dispose() {
      stageRobot.dispose();
      subAgentHandles.forEach((s) => s.handle.dispose());
      artifactHandles.forEach((a) => a.handle.dispose());
      ledMat.dispose();
      selectFrameMat.dispose();
      signMat.dispose();
      signTex.dispose();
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
 * EMPILHAMENTO INDUSTRIAL MASSIVO VIA InstancedMesh (LOD 1/2 — 4 draw calls para 100+ andares!)
 */
export function createInstancedBatchStack(
  entries: InstancedBatchContainerEntry[],
  pbr: CyberPbrLibrary,
  pool: SharedContainerGeometryPool
): InstancedBatchStackHandle {
  const root = new THREE.Group();
  const count = Math.max(1, entries.length);

  const baseInst = new THREE.InstancedMesh(pool.instChassisFrame, pbr.heavySteelBeam, count);
  const roofInst = new THREE.InstancedMesh(pool.instChassisFrame, pbr.heavySteelBeam, count);
  const bodyInst = new THREE.InstancedMesh(pool.instBackAndSides, pbr.corrugatedWallMat, count);
  const glassInst = new THREE.InstancedMesh(pool.instFrontGlass, pbr.tensionGlass, count);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.0,
    roughness: 0.25,
    toneMapped: true,
  });
  const ledInst = new THREE.InstancedMesh(pool.instLedStrip, ledMat, count);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const metaList: PickableMeta[] = [];

  const applyAll = (list: InstancedBatchContainerEntry[]) => {
    metaList.length = 0;
    list.forEach((entry, i) => {
      const { position, rotationY, spec } = entry;
      const sin = Math.sin(rotationY);
      const cos = Math.cos(rotationY);

      dummy.rotation.set(0, rotationY, 0);
      dummy.scale.set(1, 1, 1);

      dummy.position.set(position.x, position.y + 0.42, position.z);
      dummy.updateMatrix();
      baseInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(position.x, position.y + CONTAINER_H - 0.42, position.z);
      dummy.updateMatrix();
      roofInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(position.x, position.y + CONTAINER_H / 2, position.z);
      dummy.updateMatrix();
      bodyInst.setMatrixAt(i, dummy.matrix);

      const frontOff = CONTAINER_D / 2 + 0.04;
      dummy.position.set(
        position.x + sin * frontOff,
        position.y + CONTAINER_H / 2,
        position.z + cos * frontOff
      );
      dummy.updateMatrix();
      glassInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        position.x + sin * (frontOff + 0.06),
        position.y + CONTAINER_H - 1.5,
        position.z + cos * (frontOff + 0.06)
      );
      dummy.updateMatrix();
      ledInst.setMatrixAt(i, dummy.matrix);

      const hex = spec.isSelected ? 0xe5a910 : STATUS_VISUAL_HEX[spec.status];
      color.setHex(hex);
      ledInst.setColorAt(i, color);

      metaList.push({
        selectionId: spec.selectionId,
        kind: 'batch_item',
        label: `${spec.code} · ${spec.title}`,
        subtitle: spec.subtitle,
        status: spec.status,
        towerId: spec.towerId,
        badge: spec.code,
        floorLabel: spec.floorLabel,
        batchId: spec.batchId,
        itemIndex: spec.itemIndex,
        planId: spec.planId,
        worldPosition: [position.x, position.y + CONTAINER_H * 0.45, position.z],
      });
    });

    baseInst.instanceMatrix.needsUpdate = true;
    roofInst.instanceMatrix.needsUpdate = true;
    bodyInst.instanceMatrix.needsUpdate = true;
    glassInst.instanceMatrix.needsUpdate = true;
    ledInst.instanceMatrix.needsUpdate = true;
    if (ledInst.instanceColor) ledInst.instanceColor.needsUpdate = true;
  };

  applyAll(entries);
  baseInst.castShadow = true;
  baseInst.receiveShadow = true;
  bodyInst.castShadow = true;
  bodyInst.receiveShadow = true;

  root.add(baseInst, roofInst, bodyInst, glassInst, ledInst);

  return {
    root,
    raycastMeshes: [bodyInst, baseInst],
    getMetaByInstanceId(instanceId) {
      return metaList[instanceId] || null;
    },
    updateColors(nextEntries) {
      if (nextEntries.length !== count) return;
      applyAll(nextEntries);
    },
    dispose() {
      ledMat.dispose();
      baseInst.dispose();
      roofInst.dispose();
      bodyInst.dispose();
      glassInst.dispose();
      ledInst.dispose();
    },
  };
}
