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
import {
  createOrangeWorkstationDesk,
  type SharedOfficePropsPool,
} from './office-props';

/**
 * CONTAINER DE VIDRO PANORÂMICO 360° (4 PAREDES DE VIDRO · 16.5m × 11.2m × 12.5m)
 *
 * - Posicionado lado a lado em fila horizontal reta dentro de cada departamento.
 * - Interior focado em operação tecnológica: console central, display 1024×576,
 *   Robô Agente (RobotExpressive.glb), Sub-Agentes, plataforma de Artefatos 3D e 2 racks.
 */
export const CONTAINER_W = 16.5;
export const CONTAINER_H = 11.2;
export const CONTAINER_D = 12.5;
export const CONTAINER_STACK_STEP_Y = 11.4;

export class SharedContainerGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  public readonly baseSlab: THREE.BufferGeometry;
  public readonly floorDeck: THREE.BufferGeometry;
  public readonly hazardCurb: THREE.BufferGeometry;
  public readonly roofSlab: THREE.BufferGeometry;
  public readonly cornerColumn: THREE.BufferGeometry;
  public readonly twistLock: THREE.BufferGeometry;

  public readonly frontBackGlass: THREE.BufferGeometry;
  public readonly sideGlass: THREE.BufferGeometry;
  public readonly mullionV: THREE.BufferGeometry;
  public readonly transomFB: THREE.BufferGeometry;
  public readonly transomLR: THREE.BufferGeometry;

  public readonly statusBar: THREE.BufferGeometry;
  public readonly fasciaSignFrame: THREE.BufferGeometry;
  public readonly fasciaSignFace: THREE.BufferGeometry;
  public readonly roofVentUnit: THREE.BufferGeometry;
  public readonly gantryBeam: THREE.BufferGeometry;
  public readonly selectFrameH: THREE.BufferGeometry;
  public readonly selectFrameV: THREE.BufferGeometry;

  // Painel central suspenso em pórtico transparente
  public readonly wallDisplayFrame: THREE.BufferGeometry;
  public readonly wallDisplayPlane: THREE.BufferGeometry;
  public readonly displayStandPillar: THREE.BufferGeometry;

  // Elementos Secundários Fictícios Internos (Mobiliário & Hardware Futurista)
  public readonly commandDeskBody: THREE.BufferGeometry;
  public readonly commandDeskTop: THREE.BufferGeometry;
  public readonly subDeskBody: THREE.BufferGeometry;
  public readonly subMonitor: THREE.BufferGeometry;
  public readonly serverRackBody: THREE.BufferGeometry;
  public readonly serverRackLed: THREE.BufferGeometry;
  public readonly artifactGalleryDeck: THREE.BufferGeometry;
  public readonly floorCableConduitX: THREE.BufferGeometry;
  public readonly floorCableConduitZ: THREE.BufferGeometry;
  public readonly auxTelemetryTable: THREE.BufferGeometry;

  // Versões instanciadas 4-lados de vidro para empilhamento massivo em Lote (LOD 1/2)
  public readonly instChassisFrame: THREE.BufferGeometry;
  public readonly instPillar: THREE.BufferGeometry;
  public readonly instGlassShell: THREE.BufferGeometry;
  public readonly instLedStrip: THREE.BufferGeometry;

  constructor() {
    this.baseSlab = this.track(new RoundedBoxGeometry(CONTAINER_W, 0.72, CONTAINER_D, 2, 0.1));
    this.floorDeck = this.track(new THREE.BoxGeometry(CONTAINER_W - 0.9, 0.08, CONTAINER_D - 0.9));
    this.hazardCurb = this.track(new THREE.BoxGeometry(CONTAINER_W + 0.12, 0.22, 0.18));
    this.roofSlab = this.track(new RoundedBoxGeometry(CONTAINER_W + 0.2, 0.85, CONTAINER_D + 0.2, 2, 0.1));

    this.cornerColumn = this.track(new RoundedBoxGeometry(0.68, CONTAINER_H - 0.6, 0.68, 2, 0.08));
    this.twistLock = this.track(new RoundedBoxGeometry(0.92, 0.48, 0.92, 2, 0.06));

    // 4 Paredes 100% envidraçadas
    this.frontBackGlass = this.track(new THREE.PlaneGeometry(CONTAINER_W - 1.1, CONTAINER_H - 2.9));
    this.sideGlass = this.track(new THREE.PlaneGeometry(CONTAINER_D - 1.1, CONTAINER_H - 2.9));
    this.mullionV = this.track(new THREE.BoxGeometry(0.16, CONTAINER_H - 2.8, 0.22));
    this.transomFB = this.track(new THREE.BoxGeometry(CONTAINER_W - 1.0, 0.2, 0.24));
    this.transomLR = this.track(new THREE.BoxGeometry(0.24, 0.2, CONTAINER_D - 1.0));

    this.statusBar = this.track(new THREE.BoxGeometry(CONTAINER_W - 2.0, 0.14, 0.14));
    this.fasciaSignFrame = this.track(new RoundedBoxGeometry(11.6, 1.9, 0.34, 2, 0.06));
    this.fasciaSignFace = this.track(new THREE.PlaneGeometry(11.3, 1.72));

    this.roofVentUnit = this.track(new RoundedBoxGeometry(3.2, 0.72, 2.6, 2, 0.08));
    this.gantryBeam = this.track(new THREE.BoxGeometry(CONTAINER_W - 1.6, 0.36, 0.42));

    this.selectFrameH = this.track(new THREE.BoxGeometry(CONTAINER_W + 0.36, 0.14, 0.14));
    this.selectFrameV = this.track(new THREE.BoxGeometry(0.14, CONTAINER_H + 0.24, 0.14));

    this.wallDisplayFrame = this.track(new RoundedBoxGeometry(8.1, 4.6, 0.24, 2, 0.05));
    this.wallDisplayPlane = this.track(new THREE.PlaneGeometry(7.8, 4.4));
    this.displayStandPillar = this.track(new RoundedBoxGeometry(0.26, 6.2, 0.26, 2, 0.04));

    // Mobiliário & Hardware Secundário
    this.commandDeskBody = this.track(new RoundedBoxGeometry(3.8, 0.95, 1.25, 2, 0.06));
    this.commandDeskTop = this.track(new RoundedBoxGeometry(4.1, 0.12, 1.45, 2, 0.04));
    this.subDeskBody = this.track(new RoundedBoxGeometry(1.75, 0.85, 0.95, 2, 0.05));
    this.subMonitor = this.track(new RoundedBoxGeometry(1.15, 0.68, 0.08, 2, 0.02));
    this.serverRackBody = this.track(new RoundedBoxGeometry(1.35, 4.4, 1.25, 2, 0.06));
    this.serverRackLed = this.track(new THREE.BoxGeometry(0.95, 0.08, 0.06));
    this.artifactGalleryDeck = this.track(new RoundedBoxGeometry(4.6, 0.24, 7.6, 2, 0.06));
    this.floorCableConduitX = this.track(new THREE.BoxGeometry(11.0, 0.05, 0.36));
    this.floorCableConduitZ = this.track(new THREE.BoxGeometry(0.36, 0.05, 8.2));
    this.auxTelemetryTable = this.track(new RoundedBoxGeometry(2.4, 0.92, 1.15, 2, 0.05));

    // InstancedMesh 4-lados de vidro
    this.instChassisFrame = this.track(new RoundedBoxGeometry(CONTAINER_W, 0.85, CONTAINER_D, 2, 0.1));
    this.instPillar = this.track(new RoundedBoxGeometry(0.62, CONTAINER_H - 0.8, 0.62, 2, 0.08));
    this.instGlassShell = this.track(
      new THREE.BoxGeometry(CONTAINER_W - 0.8, CONTAINER_H - 1.7, CONTAINER_D - 0.8)
    );
    this.instLedStrip = this.track(new THREE.BoxGeometry(CONTAINER_W - 1.8, 0.18, 0.18));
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
 * PAVILHÃO MODULAR DE VIDRO 360° (TODAS AS 4 PAREDES DE VIDRO · 18.5m × 11.4m × 15.0m)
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
    officePropsPool: SharedOfficePropsPool;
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
    officePropsPool,
    worldPosition,
    registerPickable,
  } = deps;
  const root = new THREE.Group();
  let spec = initialSpec;

  const statusHex = STATUS_VISUAL_HEX[spec.status];
  const statusCss = STATUS_VISUAL_CSS[spec.status];
  const accentColor = spec.status === 'pending' ? spec.accentHex : statusHex;

  const ledMat = new THREE.MeshStandardMaterial({
    color: statusHex,
    emissive: statusHex,
    emissiveIntensity: spec.status === 'running' ? 1.3 : 0.8,
    roughness: 0.25,
    toneMapped: true,
  });

  const subScreenMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: accentColor,
    emissiveIntensity: 0.42,
    roughness: 0.35,
    toneMapped: true,
  });

  const selectFrameMat = new THREE.MeshStandardMaterial({
    color: 0xe5a910,
    emissive: 0xe5a910,
    emissiveIntensity: 1.25,
    roughness: 0.2,
    toneMapped: true,
  });

  // ── 1. ESTRUTURA METÁLICA + PISO + TETO + 4 PAREDES PANORÂMICAS DE VIDRO ──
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

  // Faixas de segurança na frente e atrás
  const curbF = new THREE.Mesh(containerPool.hazardCurb, pbr.hazardStripeMat);
  curbF.position.set(0, 0.24, CONTAINER_D / 2 + 0.04);
  const curbB = new THREE.Mesh(containerPool.hazardCurb, pbr.hazardStripeMat);
  curbB.position.set(0, 0.24, -(CONTAINER_D / 2 + 0.04));
  structureGroup.add(curbF, curbB);

  const roofSlab = new THREE.Mesh(containerPool.roofSlab, pbr.heavySteelBeam);
  roofSlab.position.y = CONTAINER_H - 0.42;
  roofSlab.castShadow = true;
  roofSlab.receiveShadow = true;
  structureGroup.add(roofSlab);

  // 4 Pilares de canto + 8 Twist-Locks de encaixe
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

  // Ponte rolante interna + unidades HVAC de teto
  const gantry = new THREE.Mesh(containerPool.gantryBeam, pbr.gunmetalArmor);
  gantry.position.set(0, CONTAINER_H - 1.45, 1.4);
  structureGroup.add(gantry);

  for (const vx of [-4.8, 4.8]) {
    const vent = new THREE.Mesh(containerPool.roofVentUnit, pbr.gunmetalArmor);
    vent.position.set(vx, CONTAINER_H - 0.05, -2.5);
    structureGroup.add(vent);
  }

  // Montantes e travessas nas 4 fachadas envidraçadas
  const fbGlassY = (CONTAINER_H - 2.1) / 2 + 0.52;
  for (const sz of [-1, 1]) {
    for (const mx of [-4.5, 0, 4.5]) {
      const mul = new THREE.Mesh(containerPool.mullionV, pbr.heavySteelBeam);
      mul.position.set(mx, fbGlassY, sz * (CONTAINER_D / 2 - 0.14));
      structureGroup.add(mul);
    }
    const tr = new THREE.Mesh(containerPool.transomFB, pbr.heavySteelBeam);
    tr.position.set(0, CONTAINER_H - 2.25, sz * (CONTAINER_D / 2 - 0.12));
    structureGroup.add(tr);
  }
  for (const sx of [-1, 1]) {
    for (const mz of [-3.5, 3.5]) {
      const mul = new THREE.Mesh(containerPool.mullionV, pbr.heavySteelBeam);
      mul.position.set(sx * (CONTAINER_W / 2 - 0.14), fbGlassY, mz);
      structureGroup.add(mul);
    }
    const tr = new THREE.Mesh(containerPool.transomLR, pbr.heavySteelBeam);
    tr.position.set(sx * (CONTAINER_W / 2 - 0.12), CONTAINER_H - 2.25, 0);
    structureGroup.add(tr);
  }

  // Barra LED de status frontal + Placa Industrial 100% legível
  const statusBar = new THREE.Mesh(containerPool.statusBar, ledMat);
  statusBar.position.set(0, CONTAINER_H - 2.42, CONTAINER_D / 2 + 0.04);
  structureGroup.add(statusBar);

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
    emissiveIntensity: 0.2,
    roughness: 0.88,
    metalness: 0.0,
    toneMapped: true,
  });
  const signFace = new THREE.Mesh(containerPool.fasciaSignFace, signMat);
  signFace.position.set(0, CONTAINER_H - 1.25, CONTAINER_D / 2 + 0.33);
  structureGroup.add(signFace);

  // TODAS AS 4 PAREDES DE VIDRO PANORÂMICO!
  const frontGlass = new THREE.Mesh(containerPool.frontBackGlass, pbr.tensionGlass);
  frontGlass.position.set(0, fbGlassY, CONTAINER_D / 2 - 0.18);
  const backGlass = new THREE.Mesh(containerPool.frontBackGlass, pbr.tensionGlass);
  backGlass.position.set(0, fbGlassY, -(CONTAINER_D / 2 - 0.18));
  const leftGlass = new THREE.Mesh(containerPool.sideGlass, pbr.tensionGlass);
  leftGlass.rotation.y = Math.PI / 2;
  leftGlass.position.set(-(CONTAINER_W / 2 - 0.18), fbGlassY, 0);
  const rightGlass = new THREE.Mesh(containerPool.sideGlass, pbr.tensionGlass);
  rightGlass.rotation.y = Math.PI / 2;
  rightGlass.position.set(CONTAINER_W / 2 - 0.18, fbGlassY, 0);
  root.add(frontGlass, backGlass, leftGlass, rightGlass);

  // Moldura de seleção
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

  // ── 2. INTERIOR OPERACIONAL DO CONTAINER DE VIDRO (SEM PLANTAS OU ABAJURES) ──
  const furnitureGroup = new THREE.Group();
  root.add(furnitureGroup);

  const mainDesk = createOrangeWorkstationDesk(
    {
      leadName: spec.code,
      roleLabel: spec.title,
      accentCss: statusCss,
    },
    officePropsPool,
    pbr
  );
  mainDesk.position.set(0, 0.78, 1.8);
  furnitureGroup.add(mainDesk);

  // 2 Racks de servidor no fundo
  for (const rx of [-6.4, 6.4]) {
    const rack = new THREE.Mesh(containerPool.serverRackBody, pbr.heavySteelBeam);
    rack.position.set(rx, 2.98, -4.6);
    rack.castShadow = true;
    furnitureGroup.add(rack);
  }

  // ── 3. DISPLAY CENTRAL EM PÓRTICO TRANSPARENTE (VISÍVEL DE AMBOS OS LADOS) ──
  const displayPostL = new THREE.Mesh(containerPool.displayStandPillar, pbr.heavySteelBeam);
  displayPostL.position.set(-4.15, 3.85, -3.2);
  const displayPostR = new THREE.Mesh(containerPool.displayStandPillar, pbr.heavySteelBeam);
  displayPostR.position.set(4.15, 3.85, -3.2);
  const displayFrame = new THREE.Mesh(containerPool.wallDisplayFrame, pbr.heavySteelBeam);
  displayFrame.position.set(0, 4.15, -3.2);
  root.add(displayPostL, displayPostR, displayFrame);

  const holoScreen: HoloScreenHandle = createHoloScreenHandle(holo, {
    mode: spec.screenMode,
    code: spec.code,
    title: spec.title,
    accentCss: statusCss,
    accentHex: accentColor,
    progressPct: spec.progressPct,
    lines: spec.screenLines,
  });

  const displayMeshFront = new THREE.Mesh(containerPool.wallDisplayPlane, holoScreen.material);
  displayMeshFront.position.set(0, 4.15, -3.05);
  const displayMeshBack = new THREE.Mesh(containerPool.wallDisplayPlane, holoScreen.material);
  displayMeshBack.position.set(0, 4.15, -3.35);
  displayMeshBack.rotation.y = Math.PI;
  root.add(displayMeshFront, displayMeshBack);

  // ── 4. AGENTE PRINCIPAL SINTEZÓIDE VISÃO (NÍVEL 2) NO CENTRO ──
  const stageRobot: StageAgentRobotHandle = createStageAgentRobot(
    { archetype: spec.robotArchetype, status: spec.status },
    pbr,
    robotPool,
    assets
  );
  stageRobot.root.position.set(0, 0.78, 0.75);
  root.add(stageRobot.root);
  registerPickable(stageRobot.root, {
    ...containerMeta,
    label: `Agente · ${spec.title}`,
  });

  // ── 5. ESTAÇÃO ESQUERDA: ROBÔS SUB-AGENTES + CONSOLES COMPACTOS ──
  const subAgentHandles: Array<{ handle: SubAgentRobotHandle; id: string }> = [];
  const subCoords: Array<[number, number, number]> = [
    [-5.8, 0.78, -1.5],
    [-5.8, 0.78, 2.1],
    [-3.6, 0.78, -1.5],
    [-3.6, 0.78, 2.1],
  ];
  spec.subAgents.slice(0, 4).forEach((sub, idx) => {
    const pos = subCoords[idx] || [-5.8, 0.78, 0];

    const subDesk = createOrangeWorkstationDesk(
      {
        leadName: sub.roleTag || 'SUB',
        roleLabel: sub.label,
        accentCss: statusCss,
        compact: true,
      },
      officePropsPool,
      pbr
    );
    subDesk.position.set(pos[0], 0.78, pos[2] + 0.95);
    furnitureGroup.add(subDesk);

    const subHandle = createSubAgentRobot(sub.status, pbr, robotPool, assets);
    subHandle.root.position.set(pos[0], pos[1], pos[2]);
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

  // ── 6. ESTAÇÃO DIREITA: PLATAFORMA ELEVADA & DOCKS DE ARTEFATOS 3D ──
  const galleryDeck = new THREE.Mesh(containerPool.artifactGalleryDeck, pbr.gunmetalArmor);
  galleryDeck.position.set(5.3, 0.9, 0.8);
  galleryDeck.receiveShadow = true;
  galleryDeck.castShadow = true;
  furnitureGroup.add(galleryDeck);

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
    artHandle.root.position.set(4.35 + col * 1.9, 1.02, -1.5 + row * 2.2);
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
      subScreenMat.emissive.setHex(next.status === 'pending' ? next.accentHex : nextHex);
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
          ? 1.15 + Math.sin(elapsedSec * 5.0 + phase) * 0.3
          : spec.status === 'error'
            ? Math.sin(elapsedSec * 7.0) > 0
              ? 1.35
              : 0.35
            : 0.8;

      subAgentHandles.forEach((entry, idx) => {
        entry.handle.update(
          deltaSec,
          elapsedSec,
          spec.subAgents[idx]?.status || spec.status,
          phase + idx
        );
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
      subScreenMat.dispose();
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
 * EMPILHAMENTO MASSIVO COM TODAS AS 4 PAREDES DE VIDRO VIA InstancedMesh (LOD 1/2)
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
  const glassInst = new THREE.InstancedMesh(pool.instGlassShell, pbr.tensionGlass, count);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.95,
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

      // Cubo 100% vidro tensionado nos 4 lados
      dummy.position.set(position.x, position.y + CONTAINER_H / 2, position.z);
      dummy.updateMatrix();
      glassInst.setMatrixAt(i, dummy.matrix);

      const frontOff = CONTAINER_D / 2 + 0.06;
      dummy.position.set(
        position.x + sin * frontOff,
        position.y + CONTAINER_H - 1.5,
        position.z + cos * frontOff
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
    glassInst.instanceMatrix.needsUpdate = true;
    ledInst.instanceMatrix.needsUpdate = true;
    if (ledInst.instanceColor) ledInst.instanceColor.needsUpdate = true;
  };

  applyAll(entries);
  baseInst.castShadow = true;
  baseInst.receiveShadow = true;
  roofInst.castShadow = true;

  root.add(baseInst, roofInst, glassInst, ledInst);

  return {
    root,
    raycastMeshes: [glassInst, baseInst],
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
      glassInst.dispose();
      ledInst.dispose();
    },
  };
}
