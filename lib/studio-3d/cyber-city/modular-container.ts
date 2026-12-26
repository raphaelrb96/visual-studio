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
import type { SharedOfficePropsPool } from './office-props';

/**
 * CONTAINERS HEXAGONAIS DE VIDRO EMPILHÁVEIS (MURO / COLMEIA 3D)
 *
 * - Formato Hexagonal Regular (6 pilares nos vértices, 6 lados iguais `lado = R`).
 * - As 2 paredes do fundo formam um V panorâmico de 120° totalmente coberto de ponta a ponta
 *   por 2 TELÕES ULTRA HD VERTICAIS FULL-SCREEN com bordas sofisticadas:
 *     • Telão Esquerdo: Logs reais & telemetria de execução.
 *     • Telão Direito: Animação viva de status (Executando / Aguardando / Concluído).
 * - As demais 4 paredes são 100% vidro cristalino transparente (com acesso frontal aberto).
 * - No centro: Cérebro Artificial Futurista em Cápsula de Vidro conectado por cabos neurais aos 2 telões!
 * - Containers concluídos (`status === 'done'`): 6 pilares + borda da placa superior ficam VERDES!
 */

export const HEX_STAGE_R = 6.8;
export const HEX_STAGE_H = 8.4;
export const HEX_STAGE_STACK_Y = 8.55;

export const HEX_POD_R = 5.4;
export const HEX_POD_H = 7.2;
export const HEX_POD_STACK_Y = 7.35;

export const HEX_ART_R = 4.1;
export const HEX_ART_H = 5.4;
export const HEX_ART_STACK_Y = 5.55;

// Aliases mantidos para compatibilidade com layout
export const CONTAINER_W = HEX_STAGE_R * 2;
export const CONTAINER_H = HEX_STAGE_H;
export const CONTAINER_D = HEX_STAGE_R * 2;
export const CONTAINER_STACK_STEP_Y = HEX_STAGE_STACK_Y;
export const AGENT_POD_W = HEX_POD_R * 2;
export const AGENT_POD_H = HEX_POD_H;
export const AGENT_POD_D = HEX_POD_R * 2;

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

interface HexGeometrySet {
  baseSlab: THREE.BufferGeometry;
  floorDeck: THREE.BufferGeometry;
  topPlate: THREE.BufferGeometry;
  topRimBorder: THREE.BufferGeometry;
  cornerPillar: THREE.BufferGeometry;
  glassWall: THREE.BufferGeometry;
  tvBackPanel: THREE.BufferGeometry;
  tvBezelH: THREE.BufferGeometry;
  tvBezelV: THREE.BufferGeometry;
  tvScreenPlane: THREE.BufferGeometry;
  signFrame: THREE.BufferGeometry;
  signFace: THREE.BufferGeometry;
  cableConduit: THREE.BufferGeometry;
}

export class SharedContainerGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  public readonly stageHex: HexGeometrySet;
  public readonly podHex: HexGeometrySet;
  public readonly artHex: HexGeometrySet;

  // InstancedMesh Hexagonal para empilhamento massivo em Lote
  public readonly instHexBase: THREE.BufferGeometry;
  public readonly instHexTopRim: THREE.BufferGeometry;
  public readonly instHexPillar: THREE.BufferGeometry;
  public readonly instHexGlass: THREE.BufferGeometry;

  constructor() {
    this.stageHex = this.buildHexSet(HEX_STAGE_R, HEX_STAGE_H, 0.36);
    this.podHex = this.buildHexSet(HEX_POD_R, HEX_POD_H, 0.32);
    this.artHex = this.buildHexSet(HEX_ART_R, HEX_ART_H, 0.26);

    // InstancedMesh hexagonal para lotes massivos
    this.instHexBase = this.track(new THREE.CylinderGeometry(HEX_STAGE_R, HEX_STAGE_R, 0.34, 6));
    this.instHexTopRim = this.track(new THREE.TorusGeometry(HEX_STAGE_R - 0.08, 0.16, 8, 6));
    this.instHexPillar = this.track(new THREE.CylinderGeometry(0.24, 0.24, HEX_STAGE_H - 0.2, 6));
    this.instHexGlass = this.track(
      new THREE.CylinderGeometry(HEX_STAGE_R - 0.2, HEX_STAGE_R - 0.2, HEX_STAGE_H - 0.65, 6, 1, true)
    );
  }

  private buildHexSet(R: number, H: number, pillarThick: number): HexGeometrySet {
    const sideW = R; // Em hexágono regular, cada lado tem comprimento exato = R
    const innerH = H - 0.64;
    const tvW = sideW - pillarThick * 1.15;
    const tvH = innerH - 0.16;
    const bezel = 0.22;

    return {
      baseSlab: this.track(new THREE.CylinderGeometry(R, R + 0.12, 0.34, 6)),
      floorDeck: this.track(new THREE.CylinderGeometry(R - 0.22, R - 0.22, 0.06, 6)),
      topPlate: this.track(new THREE.CylinderGeometry(R - 0.24, R - 0.24, 0.14, 6)),
      topRimBorder: this.track(new THREE.TorusGeometry(R - 0.06, 0.18, 8, 6)),
      cornerPillar: this.track(
        new THREE.CylinderGeometry(pillarThick * 0.56, pillarThick * 0.56, H - 0.12, 6)
      ),
      glassWall: this.track(new THREE.PlaneGeometry(sideW - pillarThick * 1.1, innerH)),
      tvBackPanel: this.track(new THREE.BoxGeometry(tvW, tvH, 0.18)),
      tvBezelH: this.track(new RoundedBoxGeometry(tvW + 0.04, bezel, 0.26, 2, 0.03)),
      tvBezelV: this.track(new RoundedBoxGeometry(bezel, tvH, 0.26, 2, 0.03)),
      tvScreenPlane: this.track(new THREE.PlaneGeometry(tvW - bezel * 2, tvH - bezel * 2)),
      signFrame: this.track(new RoundedBoxGeometry(sideW * 0.88, 0.96, 0.18, 2, 0.04)),
      signFace: this.track(new THREE.PlaneGeometry(sideW * 0.84, 0.84)),
      cableConduit: this.track(new THREE.BoxGeometry(0.16, 0.06, R * 0.72)),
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

/**
 * Calcula os 6 vértices e centros de face de um hexágono regular orientado com:
 * - Vértice 0 em `(0, -R)` (fundo central — encontro dos 2 Telões Verticais em V de 120°!)
 * - Vértice 3 em `(0, +R)` (frente central — portal de entrada aberto!)
 */
function computeHexVertices(R: number): Array<[number, number]> {
  const verts: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3;
    verts.push([Math.sin(ang) * R, -Math.cos(ang) * R]);
  }
  return verts;
}

export interface ModularContainerHandle {
  id: string;
  root: THREE.Group;
  spec: ContainerSlotSpec;
  collisionBox: ContainerCollisionBox;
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
 * CONTAINER HEXAGONAL DE VIDRO EMPILHÁVEL COM 2 TELÕES LED FULL-SCREEN NO FUNDO + CÉREBRO EM CÁPSULA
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
    worldPosition,
    rotationY,
    registerPickable,
  } = deps;

  const root = new THREE.Group();
  let spec = initialSpec;
  const isPod = spec.nodeTier === 'specialist_agent';

  const R = isPod ? HEX_POD_R : HEX_STAGE_R;
  const H = isPod ? HEX_POD_H : HEX_STAGE_H;
  const hexGeo = isPod ? containerPool.podHex : containerPool.stageHex;
  const floorY = 0.36;
  const innerCenterY = H / 2;

  const statusHex = STATUS_VISUAL_HEX[spec.status];
  const statusCss = STATUS_VISUAL_CSS[spec.status];
  const accentColor = spec.status === 'pending' ? spec.accentHex : statusHex;

  const cableGlowMat = new THREE.MeshStandardMaterial({
    color: statusHex,
    emissive: statusHex,
    emissiveIntensity: spec.status === 'running' ? 0.95 : 0.4,
    roughness: 0.3,
    toneMapped: true,
  });

  const selectRimMat = new THREE.MeshStandardMaterial({
    color: 0xf5b800,
    emissive: 0xf5b800,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    toneMapped: true,
  });

  // ── 1. ESTRUTURA HEXAGONAL EMPILHÁVEL (6 PILARES + BORDA SUPERIOR VERDES QUANDO `done`!) ──
  const structureGroup = new THREE.Group();
  root.add(structureGroup);

  const baseSlab = new THREE.Mesh(hexGeo.baseSlab, pbr.heavySteelBeam);
  baseSlab.position.y = 0.17;
  baseSlab.receiveShadow = true;
  structureGroup.add(baseSlab);

  const floorDeck = new THREE.Mesh(hexGeo.floorDeck, pbr.industrialDeckGrate);
  floorDeck.position.y = floorY;
  floorDeck.receiveShadow = true;
  structureGroup.add(floorDeck);

  // Placa de teto translúcida no miolo + Borda Hexagonal Superior (fica VERDE quando `status === 'done'`!)
  const topPlate = new THREE.Mesh(hexGeo.topPlate, pbr.tensionGlass);
  topPlate.position.y = H - 0.1;
  root.add(topPlate);

  const isDoneInitial = spec.status === 'done';
  const topRimBorder = new THREE.Mesh(
    hexGeo.topRimBorder,
    isDoneInitial ? pbr.doneGreenTopTrimMat : pbr.heavySteelBeam
  );
  topRimBorder.rotation.x = Math.PI / 2;
  // Alinha os vértices do Torus(6) aos vértices do Cylinder(6) (em `(sin, -cos)`)
  topRimBorder.rotation.z = Math.PI / 2;
  topRimBorder.position.y = H - 0.12;
  structureGroup.add(topRimBorder);

  const selectRim = new THREE.Mesh(hexGeo.topRimBorder, selectRimMat);
  selectRim.rotation.x = Math.PI / 2;
  selectRim.rotation.z = Math.PI / 2;
  selectRim.scale.setScalar(1.03);
  selectRim.position.y = H - 0.02;
  selectRim.visible = spec.isSelected;
  root.add(selectRim);

  // 6 Pilares de canto nos vértices do hexágono (ficam VERDES quando `status === 'done'`!)
  const verts = computeHexVertices(R);
  const cornerPillars: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const [vx, vz] = verts[i];
    const pillar = new THREE.Mesh(
      hexGeo.cornerPillar,
      isDoneInitial ? pbr.doneGreenPillarMat : pbr.heavySteelBeam
    );
    pillar.position.set(vx, H / 2, vz);
    pillar.castShadow = true;
    structureGroup.add(pillar);
    cornerPillars.push(pillar);
  }

  // ── 2. OS 2 TELÕES ULTRA HD VERTICAIS FULL-SCREEN NAS 2 PAREDES DO FUNDO (FACES 5 E 0) ──
  const logsScreen: VerticalLogsScreenHandle = createVerticalLogsScreenHandle(holo, {
    mode: spec.screenMode,
    code: spec.code,
    title: spec.title,
    subtitle: spec.subtitle,
    accentCss: statusCss,
    accentHex: accentColor,
    progressPct: spec.progressPct,
    lines: spec.screenLines,
  });

  const statusTv: VerticalStatusTvHandle = createVerticalStatusTvHandle(holo, {
    code: spec.code,
    title: spec.title,
    status: spec.status,
    accentCss: statusCss,
    accentHex: accentColor,
    progressPct: spec.progressPct,
  });

  const buildFullScreenWallTv = (
    vA: [number, number],
    vB: [number, number],
    screenMat: THREE.Material
  ) => {
    const mx = (vA[0] + vB[0]) / 2;
    const mz = (vA[1] + vB[1]) / 2;
    const wallGroup = new THREE.Group();
    wallGroup.position.set(mx, innerCenterY, mz);
    // Face +Z do telão aponta diretamente para o centro do hexágono!
    wallGroup.lookAt(0, innerCenterY, 0);

    const tvH = H - 0.8;
    const tvW = R - (isPod ? 0.32 : 0.36) * 1.15;

    // Painel traseiro opaco escuro sofisticado (NÃO transparente nestes 2 lados!)
    const backPanel = new THREE.Mesh(hexGeo.tvBackPanel, pbr.starkArmorObsidian);
    backPanel.position.z = -0.06;
    backPanel.castShadow = true;
    wallGroup.add(backPanel);

    // Moldura / Borda Chanfrada Sofisticada de 4 lados ao redor da Super TV Vertical
    const bezelTop = new THREE.Mesh(hexGeo.tvBezelH, pbr.gunmetalArmor);
    bezelTop.position.set(0, tvH / 2 - 0.11, 0.04);
    const bezelBot = new THREE.Mesh(hexGeo.tvBezelH, pbr.gunmetalArmor);
    bezelBot.position.set(0, -(tvH / 2 - 0.11), 0.04);
    const bezelL = new THREE.Mesh(hexGeo.tvBezelV, pbr.gunmetalArmor);
    bezelL.position.set(-(tvW / 2 - 0.11), 0, 0.04);
    const bezelR = new THREE.Mesh(hexGeo.tvBezelV, pbr.gunmetalArmor);
    bezelR.position.set(tvW / 2 - 0.11, 0, 0.04);
    wallGroup.add(bezelTop, bezelBot, bezelL, bezelR);

    // Tela LED Ultra HD de ponta a ponta
    const screenMesh = new THREE.Mesh(hexGeo.tvScreenPlane, screenMat);
    screenMesh.position.z = 0.085;
    wallGroup.add(screenMesh);

    structureGroup.add(wallGroup);
  };

  // Parede Traseira Esquerda (v5 -> v0): TELÃO DE LOGS REAIS
  buildFullScreenWallTv(verts[5], verts[0], logsScreen.material);
  // Parede Traseira Direita (v0 -> v1): TELÃO ANIMADO DE STATUS (Executando / Aguardando)
  buildFullScreenWallTv(verts[0], verts[1], statusTv.material);

  // ── 3. AS OUTRAS 4 PAREDES DO HEXÁGONO: VIDRO CRISTALINO TRANSPARENTE (PORTAL FRONTAL ABERTO!) ──
  // Faces 1 (dir) e 4 (esq) = vidro total; Face 2 (frente dir) = vidro total; Face 3 (frente esq) = PORTA ABERTA p/ entrar a pé!
  for (const faceIdx of [1, 2, 4]) {
    const vA = verts[faceIdx];
    const vB = verts[(faceIdx + 1) % 6];
    const mx = (vA[0] + vB[0]) / 2;
    const mz = (vA[1] + vB[1]) / 2;
    const glass = new THREE.Mesh(hexGeo.glassWall, pbr.tensionGlass);
    glass.position.set(mx, innerCenterY, mz);
    glass.lookAt(0, innerCenterY, 0);
    root.add(glass);
  }

  // Placa de identificação montada acima da borda frontal (sem tampar o vidro!)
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

  const signY = H + 0.42;
  const signFrame = new THREE.Mesh(hexGeo.signFrame, pbr.heavySteelBeam);
  signFrame.position.set(0, signY, R * 0.82);
  const signFaceF = new THREE.Mesh(hexGeo.signFace, signMat);
  signFaceF.position.set(0, signY, R * 0.82 + 0.1);
  const signFaceB = signFaceF.clone();
  signFaceB.rotation.y = Math.PI;
  signFaceB.position.z = R * 0.82 - 0.1;
  structureGroup.add(signFrame, signFaceF, signFaceB);

  // ── 4. CÉREBRO FUTURISTA ARTIFICIAL EM CÁPSULA DE VIDRO CONECTADO AOS 2 TELÕES! ──
  let stageBrain: StageAgentRobotHandle | null = null;
  let specialistBrain: SubAgentRobotHandle | null = null;

  if (isPod) {
    specialistBrain = createSubAgentRobot(spec.status, pbr, robotPool, assets);
    specialistBrain.root.position.set(0, floorY, 0.35);
    root.add(specialistBrain.root);
  } else {
    stageBrain = createStageAgentRobot(
      { archetype: spec.robotArchetype, status: spec.status },
      pbr,
      robotPool,
      assets
    );
    stageBrain.root.position.set(0, floorY, 0.45);
    root.add(stageBrain.root);
  }

  // 2 Cabos ópticos de fibra ligando a cápsula do Cérebro diretamente às bases dos 2 Telões Verticais!
  const leftTvMidX = (verts[5][0] + verts[0][0]) / 2;
  const leftTvMidZ = (verts[5][1] + verts[0][1]) / 2;
  const rightTvMidX = (verts[0][0] + verts[1][0]) / 2;
  const rightTvMidZ = (verts[0][1] + verts[1][1]) / 2;

  for (const [tx, tz] of [
    [leftTvMidX * 0.88, leftTvMidZ * 0.88],
    [rightTvMidX * 0.88, rightTvMidZ * 0.88],
  ]) {
    const startX = 0;
    const startZ = isPod ? 0.35 : 0.45;
    const midX = (startX + tx) / 2;
    const midZ = (startZ + tz) / 2;
    const cable = new THREE.Mesh(hexGeo.cableConduit, cableGlowMat);
    cable.position.set(midX, floorY + 0.04, midZ);
    cable.rotation.y = Math.atan2(tx - startX, tz - startZ);
    root.add(cable);
  }

  // Metadados de seleção & entrada em 1ª pessoa
  const sinR = Math.sin(rotationY);
  const cosR = Math.cos(rotationY);
  const walkEntryDist = R + 1.4;
  const walkInPosition: [number, number, number] = [
    worldPosition[0] + sinR * walkEntryDist,
    worldPosition[1] + 2.15,
    worldPosition[2] + cosR * walkEntryDist,
  ];
  const walkInLookAt: [number, number, number] = [
    worldPosition[0] - sinR * 2.0,
    worldPosition[1] + 2.8,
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
    worldPosition: [worldPosition[0], worldPosition[1] + H * 0.45, worldPosition[2]],
    walkInPosition,
    walkInLookAt,
  };
  registerPickable(structureGroup, containerMeta);
  if (stageBrain) registerPickable(stageBrain.root, containerMeta);
  if (specialistBrain) registerPickable(specialistBrain.root, containerMeta);

  const collisionBox: ContainerCollisionBox = {
    centerX: worldPosition[0],
    centerZ: worldPosition[2],
    rotationY,
    halfW: R * 0.86,
    halfD: R * 0.9,
    doorHalfW: 2.8,
    deskLocalX: 0,
    deskLocalZ: 0.4,
    deskHalfW: 1.05,
    deskHalfD: 1.05,
  };

  return {
    id: spec.id,
    root,
    collisionBox,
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

      selectRim.visible = next.isSelected;
      cableGlowMat.color.setHex(nextHex);
      cableGlowMat.emissive.setHex(nextHex);
      stageBrain?.setStatusColor(nextHex);
      specialistBrain?.setStatusColor(nextHex);

      // Atualiza cor VERDE nos 6 pilares e na borda superior quando concluído!
      const targetPillarMat = isDone ? pbr.doneGreenPillarMat : pbr.heavySteelBeam;
      const targetTopMat = isDone ? pbr.doneGreenTopTrimMat : pbr.heavySteelBeam;
      topRimBorder.material = targetTopMat;
      for (const p of cornerPillars) p.material = targetPillarMat;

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
          lines: next.screenLines,
        });

        statusTv.updateContent({
          code: next.code,
          title: next.title,
          status: next.status,
          accentCss: nextCss,
          accentHex: next.status === 'pending' ? next.accentHex : nextHex,
          progressPct: next.progressPct,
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
      stageBrain?.update(deltaSec, elapsedSec, spec.status, phase, playerWorldPos);
      specialistBrain?.update(deltaSec, elapsedSec, spec.status, phase, playerWorldPos);
      cableGlowMat.emissiveIntensity =
        spec.status === 'running' ? 0.85 + Math.sin(elapsedSec * 5.0 + phase) * 0.25 : 0.35;
    },
    dispose() {
      stageBrain?.dispose();
      specialistBrain?.dispose();
      cableGlowMat.dispose();
      selectRimMat.dispose();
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
 * CONTAINER HEXAGONAL EMPILHÁVEL DE ARTEFATO DATA CENTER (BARRIL / RACK BLADE / COFRE)
 * - Também em formato hexagonal de vidro empilhável com pilares e borda superior VERDES!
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

  const R = HEX_ART_R;
  const H = HEX_ART_H;
  const hexGeo = containerPool.artHex;

  const resolveCss = (s: StandaloneArtifactOctagonSpec) =>
    s.isSelected ? '#f5b800' : s.isOfficial ? '#10b981' : '#38bdf8';

  const baseSlab = new THREE.Mesh(hexGeo.baseSlab, pbr.heavySteelBeam);
  baseSlab.position.y = 0.17;
  baseSlab.receiveShadow = true;
  root.add(baseSlab);

  const floorDeck = new THREE.Mesh(hexGeo.floorDeck, pbr.industrialDeckGrate);
  floorDeck.position.y = 0.36;
  root.add(floorDeck);

  // Artefato já foi gerado/concluído -> Pilares e Borda Superior VERDES!
  const topRim = new THREE.Mesh(hexGeo.topRimBorder, pbr.doneGreenTopTrimMat);
  topRim.rotation.x = Math.PI / 2;
  topRim.rotation.z = Math.PI / 2;
  topRim.position.y = H - 0.12;
  root.add(topRim);

  const verts = computeHexVertices(R);
  for (let i = 0; i < 6; i++) {
    const [vx, vz] = verts[i];
    const col = new THREE.Mesh(hexGeo.cornerPillar, pbr.doneGreenPillarMat);
    col.position.set(vx, H / 2, vz);
    col.castShadow = true;
    root.add(col);
  }

  // Paredes cristalinas de vidro no container hexagonal do Data Center (frente aberta p/ inspeção)
  for (const faceIdx of [0, 1, 2, 4, 5]) {
    const vA = verts[faceIdx];
    const vB = verts[(faceIdx + 1) % 6];
    const mx = (vA[0] + vB[0]) / 2;
    const mz = (vA[1] + vB[1]) / 2;
    const glass = new THREE.Mesh(hexGeo.glassWall, pbr.tensionGlass);
    glass.position.set(mx, H / 2, mz);
    glass.lookAt(0, H / 2, 0);
    root.add(glass);
  }

  // Módulo Data Center de Alta Tecnologia (Barril Criogênico / Gabinete Blade NVMe / Cofre)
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

  // Placa frontal superior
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
  const signFrame = new THREE.Mesh(hexGeo.signFrame, pbr.heavySteelBeam);
  signFrame.position.set(0, H + 0.36, R * 0.82);
  const signFace = new THREE.Mesh(hexGeo.signFace, signMat);
  signFace.position.set(0, H + 0.36, R * 0.82 + 0.1);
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
    worldPosition: [spec.position[0], spec.position[1] + H * 0.5, spec.position[2]],
    walkInPosition: [
      spec.position[0] + sinR * (R + 2.2),
      spec.position[1] + 2.15,
      spec.position[2] + cosR * (R + 2.2),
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
 * EMPILHAMENTO HEXAGONAL EM LOTE VIA InstancedMesh (MURO 3D COM PILARES & BORDA VERDES PARA `done`)
 */
export function createInstancedBatchStack(
  entries: InstancedBatchContainerEntry[],
  pbr: CyberPbrLibrary,
  pool: SharedContainerGeometryPool
): InstancedBatchStackHandle {
  const root = new THREE.Group();
  const count = Math.max(1, entries.length);

  const baseInst = new THREE.InstancedMesh(pool.instHexBase, pbr.heavySteelBeam, count);
  const glassInst = new THREE.InstancedMesh(pool.instHexGlass, pbr.tensionGlass, count);

  const pillarColorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.55,
    roughness: 0.42,
    toneMapped: true,
  });
  const topRimInst = new THREE.InstancedMesh(pool.instHexTopRim, pillarColorMat, count);
  const pillarInst = new THREE.InstancedMesh(pool.instHexPillar, pillarColorMat, count * 6);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const metaList: PickableMeta[] = [];
  const verts = computeHexVertices(HEX_STAGE_R);

  const applyAll = (list: InstancedBatchContainerEntry[]) => {
    metaList.length = 0;
    list.forEach((entry, i) => {
      const { position, rotationY, spec } = entry;
      const sin = Math.sin(rotationY);
      const cos = Math.cos(rotationY);

      dummy.rotation.set(0, rotationY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(position.x, position.y + 0.17, position.z);
      dummy.updateMatrix();
      baseInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(position.x, position.y + HEX_STAGE_H / 2, position.z);
      dummy.updateMatrix();
      glassInst.setMatrixAt(i, dummy.matrix);

      const trimHex = spec.isSelected
        ? 0xf5b800
        : spec.status === 'done'
          ? 0x10b981
          : 0x243044;
      color.setHex(trimHex);

      dummy.position.set(position.x, position.y + HEX_STAGE_H - 0.12, position.z);
      dummy.rotation.set(Math.PI / 2, 0, Math.PI / 2 - rotationY);
      dummy.updateMatrix();
      topRimInst.setMatrixAt(i, dummy.matrix);
      topRimInst.setColorAt(i, color);

      dummy.rotation.set(0, rotationY, 0);
      verts.forEach(([lx, lz], vi) => {
        const wx = position.x + lx * cos + lz * sin;
        const wz = position.z - lx * sin + lz * cos;
        dummy.position.set(wx, position.y + HEX_STAGE_H / 2, wz);
        dummy.updateMatrix();
        pillarInst.setMatrixAt(i * 6 + vi, dummy.matrix);
        pillarInst.setColorAt(i * 6 + vi, color);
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
        worldPosition: [position.x, position.y + HEX_STAGE_H * 0.45, position.z],
        walkInPosition: [
          position.x + sin * (HEX_STAGE_R + 2.2),
          position.y + 2.15,
          position.z + cos * (HEX_STAGE_R + 2.2),
        ],
        walkInLookAt: [position.x, position.y + 2.4, position.z],
      });
    });

    baseInst.instanceMatrix.needsUpdate = true;
    glassInst.instanceMatrix.needsUpdate = true;
    topRimInst.instanceMatrix.needsUpdate = true;
    pillarInst.instanceMatrix.needsUpdate = true;
    if (topRimInst.instanceColor) topRimInst.instanceColor.needsUpdate = true;
    if (pillarInst.instanceColor) pillarInst.instanceColor.needsUpdate = true;
  };

  applyAll(entries);
  root.add(baseInst, glassInst, topRimInst, pillarInst);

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
      topRimInst.dispose();
      pillarInst.dispose();
    },
  };
}
