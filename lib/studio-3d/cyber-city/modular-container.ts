import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  STATUS_VISUAL_CSS,
  STATUS_VISUAL_HEX,
  type ContainerSlotSpec,
  type PickableMeta,
  type StandaloneArtifactOctagonSpec,
} from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import type { CyberCityAssetBundle } from './asset-loader';
import {
  createVerticalLogsScreenHandle,
  createVerticalStatusTvHandle,
  type HologramUniformController,
  type VerticalLogsScreenHandle,
  type VerticalStatusTvHandle,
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
  createFuturisticCommandConsole,
  type SharedOfficePropsPool,
} from './office-props';

/**
 * CONTAINERS RETANGULARES DE VIDRO LIMPOS (APENAS 4 COLUNAS DE CANTO + 2 TELÕES LED NO FUNDO!)
 *
 * - Estrutura retangular sem excesso de colunas: máxima clareza e legibilidade total das telas!
 * - Parede do fundo (`-Z`): 2 Telões Ultra HD planos lado a lado com bordas sofisticadas
 *   (Esquerdo = Logs reais · Direito = Feedback animado 60 FPS).
 * - Demais paredes: vidro cristalino transparente (frente `+Z` com portal aberto p/ entrar a pé).
 * - Containers concluídos (`status === 'done'`): 4 pilares + borda superior ficam VERDES!
 * - No centro: Robô Amigável Interativo (estados: trabalho/telepatia, repouso, interação 4ª parede).
 */

export const CONTAINER_W = 12.6;
export const CONTAINER_H = 8.2;
export const CONTAINER_D = 9.6;
export const CONTAINER_STACK_STEP_Y = 8.4;

export const AGENT_POD_W = 9.8;
export const AGENT_POD_H = 7.0;
export const AGENT_POD_D = 8.0;

export const ART_BOX_W = 6.2;
export const ART_BOX_H = 5.4;
export const ART_BOX_D = 6.2;

// Aliases mantidos para compatibilidade
export const HEX_STAGE_R = CONTAINER_W / 2;
export const HEX_POD_R = AGENT_POD_W / 2;
export const HEX_ART_R = ART_BOX_W / 2;

export interface ContainerCollisionBox {
  centerX: number;
  centerZ: number;
  rotationY: number;
  halfW: number;
  halfD: number;
  doorHalfW: number;
  deskLocalX: number;
  deskLocalZ: number;
  deskHalfW: number;
  deskHalfD: number;
}

interface RectContainerGeoSet {
  baseSlab: THREE.BufferGeometry;
  floorDeck: THREE.BufferGeometry;
  topBorderFB: THREE.BufferGeometry;
  topBorderLR: THREE.BufferGeometry;
  roofGlass: THREE.BufferGeometry;
  cornerPillar: THREE.BufferGeometry;
  sideGlass: THREE.BufferGeometry;
  frontWingGlass: THREE.BufferGeometry;
  frontTopGlass: THREE.BufferGeometry;
  tvBackWall: THREE.BufferGeometry;
  tvBezelH: THREE.BufferGeometry;
  tvBezelV: THREE.BufferGeometry;
  tvScreenPlane: THREE.BufferGeometry;
  signFrame: THREE.BufferGeometry;
  signFace: THREE.BufferGeometry;
}

export class SharedContainerGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  public readonly stageRect: RectContainerGeoSet;
  public readonly podRect: RectContainerGeoSet;
  public readonly artRect: RectContainerGeoSet;

  // InstancedMesh Retangular para Lote
  public readonly instBase: THREE.BufferGeometry;
  public readonly instPillar: THREE.BufferGeometry;
  public readonly instGlass: THREE.BufferGeometry;

  constructor() {
    this.stageRect = this.buildRectSet(CONTAINER_W, CONTAINER_H, CONTAINER_D, 0.38, 3.6, 3.8);
    this.podRect = this.buildRectSet(AGENT_POD_W, AGENT_POD_H, AGENT_POD_D, 0.34, 3.0, 3.5);
    this.artRect = this.buildRectSet(ART_BOX_W, ART_BOX_H, ART_BOX_D, 0.28, 2.6, 3.2);

    this.instBase = this.track(new RoundedBoxGeometry(CONTAINER_W, 0.34, CONTAINER_D, 2, 0.05));
    this.instPillar = this.track(new RoundedBoxGeometry(0.38, CONTAINER_H - 0.2, 0.38, 2, 0.05));
    this.instGlass = this.track(
      new THREE.BoxGeometry(CONTAINER_W - 0.5, CONTAINER_H - 0.7, CONTAINER_D - 0.5)
    );
  }

  private buildRectSet(
    W: number,
    H: number,
    D: number,
    colThick: number,
    doorW: number,
    doorH: number
  ): RectContainerGeoSet {
    const innerH = H - 0.68;
    const wingW = Math.max(0.6, (W - colThick * 2 - doorW) / 2);
    // 2 Telões planos lado a lado cobrindo a parede traseira inteira com pequena folga central
    const tvW = (W - colThick * 2 - 0.36) / 2;
    const tvH = innerH - 0.2;
    const bezel = 0.18;

    return {
      baseSlab: this.track(new RoundedBoxGeometry(W, 0.34, D, 2, 0.05)),
      floorDeck: this.track(new THREE.BoxGeometry(W - 0.48, 0.06, D - 0.48)),
      topBorderFB: this.track(new RoundedBoxGeometry(W, 0.34, 0.38, 2, 0.04)),
      topBorderLR: this.track(new RoundedBoxGeometry(0.38, 0.34, D - 0.38, 2, 0.04)),
      roofGlass: this.track(new THREE.PlaneGeometry(W - 0.64, D - 0.64)),
      cornerPillar: this.track(new RoundedBoxGeometry(colThick, H - 0.14, colThick, 2, 0.05)),
      sideGlass: this.track(new THREE.PlaneGeometry(D - colThick * 2, innerH)),
      frontWingGlass: this.track(new THREE.PlaneGeometry(wingW, innerH)),
      frontTopGlass: this.track(new THREE.PlaneGeometry(doorW, Math.max(0.4, innerH - doorH))),
      tvBackWall: this.track(new THREE.BoxGeometry(tvW, tvH, 0.16)),
      tvBezelH: this.track(new RoundedBoxGeometry(tvW + 0.04, bezel, 0.24, 2, 0.03)),
      tvBezelV: this.track(new RoundedBoxGeometry(bezel, tvH, 0.24, 2, 0.03)),
      tvScreenPlane: this.track(new THREE.PlaneGeometry(tvW - bezel * 2, tvH - bezel * 2)),
      signFrame: this.track(new RoundedBoxGeometry(W * 0.68, 0.96, 0.18, 2, 0.04)),
      signFace: this.track(new THREE.PlaneGeometry(W * 0.65, 0.84)),
    };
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
  collisionBox: ContainerCollisionBox;
  attachGlbModel: (assets: CyberCityAssetBundle) => void;
  syncSpec: (next: ContainerSlotSpec) => void;
  update: (
    deltaSec: number,
    elapsedSec: number,
    phase: number,
    playerWorldPos?: THREE.Vector3 | null
  ) => void;
  dispose: () => void;
}

/**
 * CONTAINER RETANGULAR DE VIDRO (4 COLUNAS DE CANTO + 2 TELÕES PLANOS NO FUNDO + ROBÔ AMIGÁVEL)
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
    rotationY: number;
    registerPickable: (obj: THREE.Object3D, meta: PickableMeta) => void;
  }
): ModularContainerHandle {
  const {
    pbr,
    holo,
    assets,
    containerPool,
    robotPool,
    officePropsPool,
    worldPosition,
    rotationY,
    registerPickable,
  } = deps;

  const root = new THREE.Group();
  let spec = initialSpec;
  const isPod = spec.nodeTier === 'specialist_agent';

  const W = isPod ? AGENT_POD_W : CONTAINER_W;
  const H = isPod ? AGENT_POD_H : CONTAINER_H;
  const D = isPod ? AGENT_POD_D : CONTAINER_D;
  const colThick = isPod ? 0.34 : 0.38;
  const doorW = isPod ? 3.0 : 3.6;
  const doorH = isPod ? 3.5 : 3.8;
  const rectGeo = isPod ? containerPool.podRect : containerPool.stageRect;
  const floorY = 0.36;
  const innerCenterY = H / 2;

  const statusHex = STATUS_VISUAL_HEX[spec.status];
  const statusCss = STATUS_VISUAL_CSS[spec.status];
  const accentColor = spec.status === 'pending' ? spec.accentHex : statusHex;
  const isDoneInitial = spec.status === 'done';

  const selectFrameMat = new THREE.MeshStandardMaterial({
    color: 0xf5b800,
    emissive: 0xf5b800,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    toneMapped: true,
  });

  // ── 1. ESTRUTURA RETANGULAR LIMPA (APENAS 4 COLUNAS DE CANTO + BORDA SUPERIOR VERDE SE `done`) ──
  const structureGroup = new THREE.Group();
  root.add(structureGroup);

  const baseSlab = new THREE.Mesh(rectGeo.baseSlab, pbr.heavySteelBeam);
  baseSlab.position.y = 0.17;
  baseSlab.receiveShadow = true;
  structureGroup.add(baseSlab);

  const floorDeck = new THREE.Mesh(rectGeo.floorDeck, pbr.industrialDeckGrate);
  floorDeck.position.y = floorY;
  floorDeck.receiveShadow = true;
  structureGroup.add(floorDeck);

  // 4 Vigas da borda superior (ficam VERDES quando `status === 'done'`)
  const topBeams: THREE.Mesh[] = [];
  const roofY = H - 0.17;
  const topMatInit = isDoneInitial ? pbr.doneGreenTopTrimMat : pbr.heavySteelBeam;

  const tbF = new THREE.Mesh(rectGeo.topBorderFB, topMatInit);
  tbF.position.set(0, roofY, D / 2 - 0.19);
  const tbB = new THREE.Mesh(rectGeo.topBorderFB, topMatInit);
  tbB.position.set(0, roofY, -(D / 2 - 0.19));
  const tbL = new THREE.Mesh(rectGeo.topBorderLR, topMatInit);
  tbL.position.set(-(W / 2 - 0.19), roofY, 0);
  const tbR = new THREE.Mesh(rectGeo.topBorderLR, topMatInit);
  tbR.position.set(W / 2 - 0.19, roofY, 0);
  topBeams.push(tbF, tbB, tbL, tbR);
  structureGroup.add(tbF, tbB, tbL, tbR);

  // Teto transparente cristalino
  const roofGlass = new THREE.Mesh(rectGeo.roofGlass, pbr.tensionGlass);
  roofGlass.rotation.x = -Math.PI / 2;
  roofGlass.position.y = roofY + 0.04;
  root.add(roofGlass);

  // APENAS 4 PILARES DE CANTO (ficam VERDES quando `status === 'done'`)
  const cornerPillars: THREE.Mesh[] = [];
  const colMatInit = isDoneInitial ? pbr.doneGreenPillarMat : pbr.heavySteelBeam;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(rectGeo.cornerPillar, colMatInit);
      col.position.set(sx * (W / 2 - colThick / 2), H / 2, sz * (D / 2 - colThick / 2));
      col.castShadow = true;
      structureGroup.add(col);
      cornerPillars.push(col);
    }
  }

  // Moldura discreta de seleção
  const selectBar = new THREE.Mesh(rectGeo.topBorderFB, selectFrameMat);
  selectBar.scale.set(1.02, 0.45, 0.5);
  selectBar.position.set(0, H + 0.06, D / 2 - 0.05);
  selectBar.visible = spec.isSelected;
  root.add(selectBar);

  // ── 2. PAREDE DO FUNDO (`-Z`): 2 TELÕES ULTRA HD PLANOS LADO A LADO (1024×1360) ──
  const buildStatusLabel = (st: string) =>
    st === 'done'
      ? 'CONCLUÍDO'
      : st === 'running'
        ? 'EXECUTANDO'
        : st === 'waiting_approval'
          ? 'APROVAÇÃO'
          : st === 'error'
            ? 'ERRO'
            : 'PENDENTE';

  const logsScreen: VerticalLogsScreenHandle = createVerticalLogsScreenHandle(holo, {
    mode: spec.screenMode,
    code: spec.code,
    title: spec.title,
    subtitle: spec.subtitle,
    accentCss: statusCss,
    accentHex: accentColor,
    progressPct: spec.progressPct,
    lines: spec.summaryLog ? [spec.summaryLog, ...spec.screenLines] : spec.screenLines,
    statusLabel: buildStatusLabel(spec.status),
    engineLabel: spec.engineLabel || 'Núcleo Studio',
    durationLabel:
      typeof spec.durationSec === 'number' ? `${spec.durationSec}s` : `${Math.round(spec.progressPct)}%`,
    subCountLabel: isPod ? `${spec.attempts || 0} exec` : `${spec.subAgents.length}`,
    artCountLabel: `${spec.artifacts.length || spec.artifactsSummary?.length || 0}`,
  });

  const statusTv: VerticalStatusTvHandle = createVerticalStatusTvHandle(holo, {
    code: spec.code,
    title: spec.title,
    status: spec.status,
    accentCss: statusCss,
    accentHex: accentColor,
    progressPct: spec.progressPct,
    artifactLines: spec.artifactsSummary,
  });

  const tvW = (W - colThick * 2 - 0.36) / 2;
  const tvH = H - 0.88;
  const backWallZ = -(D / 2 - 0.16);

  const mountFlatBackTv = (offsetX: number, screenMat: THREE.Material) => {
    const grp = new THREE.Group();
    grp.position.set(offsetX, innerCenterY, backWallZ);

    const back = new THREE.Mesh(rectGeo.tvBackWall, pbr.starkArmorObsidian);
    back.position.z = -0.05;
    back.castShadow = true;

    const bTop = new THREE.Mesh(rectGeo.tvBezelH, pbr.gunmetalArmor);
    bTop.position.set(0, tvH / 2 - 0.09, 0.04);
    const bBot = new THREE.Mesh(rectGeo.tvBezelH, pbr.gunmetalArmor);
    bBot.position.set(0, -(tvH / 2 - 0.09), 0.04);
    const bL = new THREE.Mesh(rectGeo.tvBezelV, pbr.gunmetalArmor);
    bL.position.set(-(tvW / 2 - 0.09), 0, 0.04);
    const bR = new THREE.Mesh(rectGeo.tvBezelV, pbr.gunmetalArmor);
    bR.position.set(tvW / 2 - 0.09, 0, 0.04);

    const face = new THREE.Mesh(rectGeo.tvScreenPlane, screenMat);
    face.position.z = 0.085;

    grp.add(back, bTop, bBot, bL, bR, face);
    structureGroup.add(grp);
  };

  // Telão Esquerdo: Logs Reais · Telão Direito: Animação 60 FPS de Feedback
  mountFlatBackTv(-(tvW / 2 + 0.08), logsScreen.material);
  mountFlatBackTv(tvW / 2 + 0.08, statusTv.material);

  // ── 3. APENAS LATERAIS EM VIDRO CRISTALINO · PAREDE FRONTAL (+Z) 100% ABERTA! ──
  const leftGlass = new THREE.Mesh(rectGeo.sideGlass, pbr.tensionGlass);
  leftGlass.rotation.y = Math.PI / 2;
  leftGlass.position.set(-(W / 2 - 0.14), innerCenterY, 0);
  const rightGlass = new THREE.Mesh(rectGeo.sideGlass, pbr.tensionGlass);
  rightGlass.rotation.y = Math.PI / 2;
  rightGlass.position.set(W / 2 - 0.14, innerCenterY, 0);
  root.add(leftGlass, rightGlass);

  // Placa de identificação superior (acima da moldura, zero obstrução!)
  const buildFasciaSub = (s: ContainerSlotSpec) =>
    s.floorLabel ? `${s.floorLabel} · ${s.subtitle}` : s.subtitle;

  let signTex = pbr.createIndustrialSignTexture(
    spec.code,
    spec.title,
    statusCss,
    buildFasciaSub(spec)
  );
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.16,
    roughness: 0.88,
    toneMapped: true,
  });

  const signY = H + 0.48;
  const signFrame = new THREE.Mesh(rectGeo.signFrame, pbr.heavySteelBeam);
  signFrame.position.set(0, signY, D / 2 - 0.08);
  const signFaceF = new THREE.Mesh(rectGeo.signFace, signMat);
  signFaceF.position.set(0, signY, D / 2 + 0.02);
  const signFaceB = signFaceF.clone();
  signFaceB.rotation.y = Math.PI;
  signFaceB.position.z = D / 2 - 0.18;
  structureGroup.add(signFrame, signFaceF, signFaceB);

  // ── 3b. MESA / PAINEL DE COMANDO FUTURISTA NA FRENTE DOS 2 TELÕES (VOLTADA P/ O ROBÔ +Z) ──
  const consoleZ = isPod ? -(D / 2 - 1.75) : -(D / 2 - 2.05);
  const cmdConsole = createFuturisticCommandConsole(
    {
      scale: isPod ? 0.92 : 1.12,
      accentCss: statusCss,
      title: spec.code,
    },
    officePropsPool,
    pbr
  );
  cmdConsole.position.set(0, floorY, consoleZ);
  root.add(cmdConsole);

  // ── 4. ROBÔ SEMPRE EM PÉ NA FRENTE DO PAINEL DE COMANDO E DAS TELAS ──
  // - `trabalho`: virado para o painel e os 2 telões (-Z)
  // - `repouso`: de costas para a tela, virado para a frente/porta aberta do container (+Z)
  // - `interacao`: virado para o usuário, dando pulinhos e tchau!
  let stageRobot: StageAgentRobotHandle | null = null;
  let specialistRobot: SubAgentRobotHandle | null = null;

  if (isPod) {
    specialistRobot = createSubAgentRobot(spec.status, pbr, robotPool, assets);
    specialistRobot.root.position.set(0, floorY, -(D / 2 - 3.35));
    specialistRobot.root.rotation.y = Math.PI;
    root.add(specialistRobot.root);
  } else {
    stageRobot = createStageAgentRobot(
      { archetype: spec.robotArchetype, status: spec.status },
      pbr,
      robotPool,
      assets
    );
    stageRobot.root.position.set(0, floorY, -(D / 2 - 4.05));
    stageRobot.root.rotation.y = Math.PI;
    root.add(stageRobot.root);
  }

  // Metadados de seleção & entrada em 1ª pessoa
  const sinR = Math.sin(rotationY);
  const cosR = Math.cos(rotationY);
  const walkEntryDist = D / 2 + 1.2;
  const walkInPosition: [number, number, number] = [
    worldPosition[0] + sinR * walkEntryDist,
    worldPosition[1] + 2.15,
    worldPosition[2] + cosR * walkEntryDist,
  ];
  const walkInLookAt: [number, number, number] = [
    worldPosition[0] - sinR * 2.0,
    worldPosition[1] + 2.6,
    worldPosition[2] - cosR * 2.0,
  ];

  const containerMeta: PickableMeta = {
    selectionId: spec.selectionId,
    kind: spec.batchId
      ? 'batch_item'
      : isPod
        ? 'agent'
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
    parentTaskId: spec.parentTaskId,
    subKind: spec.subKind,
    worldPosition: [worldPosition[0], worldPosition[1] + H * 0.45, worldPosition[2]],
    walkInPosition,
    walkInLookAt,
  };
  registerPickable(structureGroup, containerMeta);
  if (stageRobot) registerPickable(stageRobot.root, containerMeta);
  if (specialistRobot) registerPickable(specialistRobot.root, containerMeta);

  const collisionBox: ContainerCollisionBox = {
    centerX: worldPosition[0],
    centerZ: worldPosition[2],
    rotationY,
    halfW: W / 2,
    halfD: D / 2,
    doorHalfW: W / 2 - 0.35,
    deskLocalX: 0,
    deskLocalZ: consoleZ,
    deskHalfW: isPod ? 1.95 : 2.45,
    deskHalfD: isPod ? 0.7 : 0.85,
  };

  return {
    id: spec.id,
    root,
    collisionBox,
    attachGlbModel(nextAssets) {
      if (stageRobot) {
        stageRobot.attachGlbModel(nextAssets);
        registerPickable(stageRobot.root, containerMeta);
      }
      if (specialistRobot) {
        specialistRobot.attachGlbModel(nextAssets);
        registerPickable(specialistRobot.root, containerMeta);
      }
    },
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
      const isDone = next.status === 'done';

      selectBar.visible = next.isSelected;
      stageRobot?.setStatusColor(nextHex);
      specialistRobot?.setStatusColor(nextHex);

      // Pilares e borda superior VERDES nos containers concluídos!
      const pMat = isDone ? pbr.doneGreenPillarMat : pbr.heavySteelBeam;
      const tMat = isDone ? pbr.doneGreenTopTrimMat : pbr.heavySteelBeam;
      for (const p of cornerPillars) p.material = pMat;
      for (const tb of topBeams) tb.material = tMat;

      const nextLinesKey = next.screenLines.join('|');
      if (
        prevStatus !== next.status ||
        prevTitle !== next.title ||
        prevProgress !== next.progressPct ||
        prevLinesKey !== nextLinesKey
      ) {
        logsScreen.updateContent({
          mode: next.screenMode,
          code: next.code,
          title: next.title,
          subtitle: next.subtitle,
          accentCss: nextCss,
          accentHex: next.status === 'pending' ? next.accentHex : nextHex,
          progressPct: next.progressPct,
          lines: next.summaryLog ? [next.summaryLog, ...next.screenLines] : next.screenLines,
          statusLabel: buildStatusLabel(next.status),
          engineLabel: next.engineLabel || 'Núcleo Studio',
          durationLabel:
            typeof next.durationSec === 'number'
              ? `${next.durationSec}s`
              : `${Math.round(next.progressPct)}%`,
          subCountLabel: isPod ? `${next.attempts || 0} exec` : `${next.subAgents.length}`,
          artCountLabel: `${next.artifacts.length || next.artifactsSummary?.length || 0}`,
        });

        statusTv.updateContent({
          code: next.code,
          title: next.title,
          status: next.status,
          accentCss: nextCss,
          accentHex: next.status === 'pending' ? next.accentHex : nextHex,
          progressPct: next.progressPct,
          artifactLines: next.artifactsSummary,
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
    },
    update(deltaSec, elapsedSec, phase, playerWorldPos) {
      stageRobot?.update(deltaSec, elapsedSec, spec.status, phase, playerWorldPos);
      specialistRobot?.update(deltaSec, elapsedSec, spec.status, phase, playerWorldPos);
    },
    dispose() {
      stageRobot?.dispose();
      specialistRobot?.dispose();
      selectFrameMat.dispose();
      signMat.dispose();
      signTex.dispose();
    },
  };
}

export interface StandaloneArtifactOctagonHandle {
  id: string;
  root: THREE.Group;
  update: (elapsedSec: number, phase: number) => void;
  syncSpec: (next: StandaloneArtifactOctagonSpec) => void;
  dispose: () => void;
}

/**
 * CONTAINER RETANGULAR COMPACTO DE ARTEFATO DATA CENTER (4 PILARES VERDES + BARRIL / BLADE / COFRE)
 */
export function createStandaloneArtifactOctagon(
  initialSpec: StandaloneArtifactOctagonSpec,
  deps: {
    pbr: CyberPbrLibrary;
    holo: HologramUniformController;
    containerPool: SharedContainerGeometryPool;
    artifactPool: SharedArtifactGeometryPool;
    registerPickable: (obj: THREE.Object3D, meta: PickableMeta) => void;
  }
): StandaloneArtifactOctagonHandle {
  const { pbr, holo, containerPool, artifactPool, registerPickable } = deps;
  const root = new THREE.Group();
  let spec = initialSpec;

  const W = ART_BOX_W;
  const H = ART_BOX_H;
  const D = ART_BOX_D;
  const colThick = 0.28;
  const rectGeo = containerPool.artRect;

  const resolveCss = (s: StandaloneArtifactOctagonSpec) =>
    s.isSelected ? '#f5b800' : s.isOfficial ? '#10b981' : '#38bdf8';

  const baseSlab = new THREE.Mesh(rectGeo.baseSlab, pbr.heavySteelBeam);
  baseSlab.position.y = 0.17;
  baseSlab.receiveShadow = true;
  root.add(baseSlab);

  const floorDeck = new THREE.Mesh(rectGeo.floorDeck, pbr.industrialDeckGrate);
  floorDeck.position.y = 0.36;
  root.add(floorDeck);

  // 4 Pilares & Borda Superior VERDES (artefato concluído!)
  const roofY = H - 0.17;
  const tbF = new THREE.Mesh(rectGeo.topBorderFB, pbr.doneGreenTopTrimMat);
  tbF.position.set(0, roofY, D / 2 - 0.18);
  const tbB = tbF.clone();
  tbB.position.z = -(D / 2 - 0.18);
  const tbL = new THREE.Mesh(rectGeo.topBorderLR, pbr.doneGreenTopTrimMat);
  tbL.position.set(-(W / 2 - 0.18), roofY, 0);
  const tbR = tbL.clone();
  tbR.position.x = W / 2 - 0.18;
  root.add(tbF, tbB, tbL, tbR);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const col = new THREE.Mesh(rectGeo.cornerPillar, pbr.doneGreenPillarMat);
      col.position.set(sx * (W / 2 - colThick / 2), H / 2, sz * (D / 2 - colThick / 2));
      col.castShadow = true;
      root.add(col);
    }
  }

  // Paredes cristalinas de vidro
  const leftG = new THREE.Mesh(rectGeo.sideGlass, pbr.tensionGlass);
  leftG.rotation.y = Math.PI / 2;
  leftG.position.set(-(W / 2 - 0.12), H / 2, 0);
  const rightG = leftG.clone();
  rightG.position.x = W / 2 - 0.12;
  const backG = new THREE.Mesh(rectGeo.sideGlass, pbr.tensionGlass);
  backG.position.set(0, H / 2, -(D / 2 - 0.12));
  root.add(leftG, rightG, backG);

  // Módulo Data Center de Alta Tecnologia
  const artHandle: Artifact3DHandle = createArtifact3DObject(
    {
      family: spec.family,
      isOfficial: spec.isOfficial,
      isSelected: spec.isSelected,
    },
    pbr,
    holo,
    artifactPool
  );
  artHandle.root.scale.setScalar(1.38);
  artHandle.root.position.y = 0.38;
  root.add(artHandle.root);

  let signTex = pbr.createIndustrialSignTexture(
    spec.isOfficial ? '★ DATA CENTER OFICIAL' : 'MÓDULO DATA CENTER',
    spec.label,
    resolveCss(spec),
    spec.metaLine
  );
  const signMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.16,
    roughness: 0.88,
    toneMapped: true,
  });
  const signFrame = new THREE.Mesh(rectGeo.signFrame, pbr.heavySteelBeam);
  signFrame.position.set(0, H + 0.42, D / 2 - 0.08);
  const signFace = new THREE.Mesh(rectGeo.signFace, signMat);
  signFace.position.set(0, H + 0.42, D / 2 + 0.02);
  root.add(signFrame, signFace);

  const sinR = Math.sin(spec.rotationY);
  const cosR = Math.cos(spec.rotationY);
  registerPickable(root, {
    selectionId: spec.selectionId,
    kind: 'artifact',
    label: spec.label,
    subtitle: spec.subtitle,
    status: 'done',
    towerId: spec.towerId,
    isOfficial: spec.isOfficial,
    badge: spec.isOfficial ? 'OFICIAL' : 'DATA CENTER',
    parentTaskId: spec.parentTaskId,
    worldPosition: [spec.position[0], spec.position[1] + H * 0.5, spec.position[2]],
    walkInPosition: [
      spec.position[0] + sinR * (D / 2 + 2.4),
      spec.position[1] + 2.15,
      spec.position[2] + cosR * (D / 2 + 2.4),
    ],
    walkInLookAt: [spec.position[0], spec.position[1] + 2.0, spec.position[2]],
  });

  return {
    id: spec.id,
    root,
    update(elapsedSec, phase) {
      artHandle.update(elapsedSec, phase);
    },
    syncSpec(next) {
      const changed =
        next.isOfficial !== spec.isOfficial ||
        next.isSelected !== spec.isSelected ||
        next.label !== spec.label;
      spec = next;
      artHandle.setHighlighted(next.isOfficial, next.isSelected);
      if (changed) {
        const nextTex = pbr.createIndustrialSignTexture(
          next.isOfficial ? '★ DATA CENTER OFICIAL' : 'MÓDULO DATA CENTER',
          next.label,
          resolveCss(next),
          next.metaLine
        );
        signMat.map = nextTex;
        signMat.emissiveMap = nextTex;
        signMat.needsUpdate = true;
        signTex.dispose();
        signTex = nextTex;
      }
    },
    dispose() {
      artHandle.dispose();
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
 * INSTANCED MESH RETANGULAR DE VIDRO (4 PILARES VERDES PARA `done`)
 */
export function createInstancedBatchStack(
  entries: InstancedBatchContainerEntry[],
  pbr: CyberPbrLibrary,
  pool: SharedContainerGeometryPool
): InstancedBatchStackHandle {
  const root = new THREE.Group();
  const count = Math.max(1, entries.length);

  const baseInst = new THREE.InstancedMesh(pool.instBase, pbr.heavySteelBeam, count);
  const glassInst = new THREE.InstancedMesh(pool.instGlass, pbr.tensionGlass, count);

  const pillarColorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.55,
    roughness: 0.42,
    toneMapped: true,
  });
  const pillarInst = new THREE.InstancedMesh(pool.instPillar, pillarColorMat, count * 4);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const metaList: PickableMeta[] = [];

  const applyAll = (list: InstancedBatchContainerEntry[]) => {
    metaList.length = 0;
    const halfX = CONTAINER_W / 2 - 0.2;
    const halfZ = CONTAINER_D / 2 - 0.2;
    const corners: Array<[number, number]> = [
      [-halfX, -halfZ],
      [halfX, -halfZ],
      [-halfX, halfZ],
      [halfX, halfZ],
    ];

    list.forEach((entry, i) => {
      const { position, rotationY, spec } = entry;
      const sin = Math.sin(rotationY);
      const cos = Math.cos(rotationY);

      dummy.rotation.set(0, rotationY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(position.x, position.y + 0.17, position.z);
      dummy.updateMatrix();
      baseInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(position.x, position.y + CONTAINER_H / 2, position.z);
      dummy.updateMatrix();
      glassInst.setMatrixAt(i, dummy.matrix);

      const trimHex = spec.isSelected
        ? 0xf5b800
        : spec.status === 'done'
          ? 0x10b981
          : 0x243044;
      color.setHex(trimHex);

      corners.forEach(([lx, lz], ci) => {
        const wx = position.x + lx * cos + lz * sin;
        const wz = position.z - lx * sin + lz * cos;
        dummy.position.set(wx, position.y + CONTAINER_H / 2, wz);
        dummy.updateMatrix();
        pillarInst.setMatrixAt(i * 4 + ci, dummy.matrix);
        pillarInst.setColorAt(i * 4 + ci, color);
      });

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
        walkInPosition: [
          position.x + sin * (CONTAINER_D / 2 + 2.4),
          position.y + 2.15,
          position.z + cos * (CONTAINER_D / 2 + 2.4),
        ],
        walkInLookAt: [position.x, position.y + 2.4, position.z],
      });
    });

    baseInst.instanceMatrix.needsUpdate = true;
    glassInst.instanceMatrix.needsUpdate = true;
    pillarInst.instanceMatrix.needsUpdate = true;
    if (pillarInst.instanceColor) pillarInst.instanceColor.needsUpdate = true;
  };

  applyAll(entries);
  root.add(baseInst, glassInst, pillarInst);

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
      pillarColorMat.dispose();
      baseInst.dispose();
      glassInst.dispose();
      pillarInst.dispose();
    },
  };
}
