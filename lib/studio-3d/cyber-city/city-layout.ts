import {
  STEP_EXECUTION_META,
  type MicrojobAgentBranch,
  type MicrojobArtifactRecord,
  type MicrojobNode,
  type MicrojobNodeStatus,
  type MicrojobStepCode,
} from '@/lib/microjobs/types';
import {
  ORDERED_11_IDS,
  resolveEffectiveBranchesAndArtifacts,
  SCALABLE_SUBCORE_IDS,
} from '@/components/studio/orchestrator/neural-layout';
import {
  CONTAINER_H,
  HEX_ART_R,
  HEX_POD_R,
  HEX_STAGE_R,
} from './modular-container';
import type { SkyscraperFloorSpec } from './space-environment';
import {
  mapArtifactKindToFamily,
  mapExecutionNatureToRobotArchetype,
  STATUS_VISUAL_HEX,
  TOWER_DEFINITIONS,
  type BatchScaleCitySnapshot,
  type BatchVisualItem,
  type ContainerArtifactSpec,
  type ContainerSlotSpec,
  type ContainerSubAgentSpec,
  type DepartmentTowerId,
  type HologramScreenMode,
  type NeuralSynapseLink3D,
  type SingleJobCitySnapshot,
  type StandaloneArtifactOctagonSpec,
} from './types';

export interface PlacedContainerSlot {
  spec: ContainerSlotSpec;
  position: [number, number, number];
  rotationY: number;
  floorIndex: number;
  columnIndex: number;
  useDetailedLod: boolean;
}

export interface DistrictPlacementSummary {
  towerId: DepartmentTowerId;
  slots: PlacedContainerSlot[];
  maxHeight: number;
  activeStatus: MicrojobNodeStatus;
}

export interface NeuralCity3DLayoutResult {
  summaries: DistrictPlacementSummary[];
  artifactOctagons: StandaloneArtifactOctagonSpec[];
  synapseLinks: NeuralSynapseLink3D[];
  skyscraperFloors: SkyscraperFloorSpec[];
  maxExtentRadius: number;
  maxExtentHeight: number;
}

function estimateNodeProgress(status: MicrojobNodeStatus): number {
  if (status === 'done') return 100;
  if (status === 'running') return 62;
  if (status === 'waiting_approval') return 85;
  if (status === 'error') return 42;
  return 0;
}

function resolveAggregateStatus(slots: ContainerSlotSpec[]): MicrojobNodeStatus {
  if (slots.some((s) => s.status === 'running')) return 'running';
  if (slots.some((s) => s.status === 'error')) return 'error';
  if (slots.some((s) => s.status === 'waiting_approval')) return 'waiting_approval';
  if (slots.length > 0 && slots.every((s) => s.status === 'done' || s.status === 'skipped')) {
    return 'done';
  }
  return 'pending';
}

function mapStepToTowerId(stepCode: MicrojobStepCode): DepartmentTowerId {
  switch (stepCode) {
    case 'step_1_init':
    case 'step_2_tts':
      return 'architecture_planning';
    case 'step_3_temp_model':
    case 'step_4_checkpoint_1':
      return 'audio_soundtrack';
    case 'step_5_assets':
    case 'step_5_asset_item':
    case 'step_6_enrich':
    case 'step_6_enrich_scene':
    case 'step_8_render':
    case 'step_8_render_scene':
      return 'scenes_vfx';
    default:
      return 'inspection_finish';
  }
}

function mapStepToScreenMode(stepCode: MicrojobStepCode): HologramScreenMode {
  if (stepCode === 'step_1_init') return 'blueprint';
  if (stepCode === 'step_2_tts' || stepCode === 'step_3_temp_model' || stepCode === 'step_4_checkpoint_1') {
    return 'audio';
  }
  if (
    stepCode === 'step_5_assets' ||
    stepCode === 'step_5_asset_item' ||
    stepCode === 'step_6_enrich' ||
    stepCode === 'step_6_enrich_scene' ||
    stepCode === 'step_8_render' ||
    stepCode === 'step_8_render_scene'
  ) {
    return 'vfx';
  }
  return 'audit';
}

function resolveSynapseStatusAndHex(
  targetStatus?: MicrojobNodeStatus,
  isSelected?: boolean,
  isOfficial?: boolean
): { status: NeuralSynapseLink3D['status']; hex: number; pulse: boolean } {
  if (targetStatus === 'running') {
    return { status: 'running', hex: 0xf5b800, pulse: true };
  }
  if (targetStatus === 'error') {
    return { status: 'error', hex: 0xf43f5e, pulse: true };
  }
  if (isSelected) {
    return { status: 'active_focus', hex: 0xf5b800, pulse: true };
  }
  if (isOfficial || targetStatus === 'done') {
    return { status: isOfficial ? 'official' : 'done', hex: 0x10b981, pulse: true };
  }
  if (targetStatus === 'waiting_approval') {
    return { status: 'waiting_approval', hex: 0x38bdf8, pulse: true };
  }
  return { status: 'pending', hex: 0x334155, pulse: false };
}

/**
 * MODO TRABALHO INDIVIDUAL — GÊMEO 3D EXATO DO GRAFO RADIAL ASSIMÉTRICO DA ABA "FLUXO"
 *
 * - Centro (0, 0, 0): Cápsula Octogonal Central do Orquestrador (8 lados).
 * - Anel 1 (`R_STAGE = 37m`): Todas as Etapas visíveis (`ETAPA 01`..`ETAPA 11`) nos EXATOS mesmos
 *   ângulos horários da aba `Fluxo` (`-90°` topo/norte girando em sentido horário).
 * - Anel 2 Assimétrico (`R_AGENT = 58m + ringIdx * 15m`): Pods de vidro dos Agentes Especialistas
 *   irradiando APENAS das etapas que possuem agentes/subtarefas (ex.: 1 na Etapa 1, 1 na Etapa 2,
 *   2 na Etapa 3, múltiplos em anéis na Etapa 5).
 * - Anel 3 Assimétrico (`R_ARTIFACT`): Pedestais Octogonais 3D dos Artefatos Digitais irradiando
 *   a partir de cada Agente Especialista, com destaque esmeralda para `★ OFICIAL`.
 */
export function buildSingleJobCityLayout(
  snapshot: SingleJobCitySnapshot
): NeuralCity3DLayoutResult {
  const { graph, selectedSelectionId, executionMode, planning } = snapshot;

  const nodeById = new Map<string, MicrojobNode>();
  const subtasksByParent = new Map<string, MicrojobNode[]>();
  for (const n of graph.nodes) {
    nodeById.set(n.taskId, n);
    if (n.category === 'subtask' && n.parentTaskId) {
      const list = subtasksByParent.get(n.parentTaskId) || [];
      list.push(n);
      subtasksByParent.set(n.parentTaskId, list);
    }
  }

  const visibleStageIds =
    executionMode === 'auto'
      ? ORDERED_11_IDS.filter(
          (id) => id !== 'step_4_checkpoint_1' && id !== 'step_10_checkpoint_2'
        )
      : ORDERED_11_IDS;

  interface AgentSlot3D {
    id: string;
    branch: MicrojobAgentBranch;
    subtaskNode?: MicrojobNode;
    artifacts: MicrojobArtifactRecord[];
  }

  interface StageColumn3D {
    taskId: string;
    stepNumber: number;
    node: MicrojobNode;
    towerId: DepartmentTowerId;
    screenMode: HologramScreenMode;
    agentSlots: AgentSlot3D[];
    allArtifacts: MicrojobArtifactRecord[];
  }

  const stageCols: StageColumn3D[] = [];
  visibleStageIds.forEach((taskId, idx) => {
    const n = nodeById.get(taskId);
    if (!n) return;

    const { branches, artifacts } = resolveEffectiveBranchesAndArtifacts(n);
    const dynamicSubtasks = subtasksByParent.get(taskId) || [];
    const agentSlots: AgentSlot3D[] = [];

    for (const br of branches) {
      const brArts = artifacts.filter((a) => a.agentId === br.agentId);
      agentSlots.push({
        id: br.agentId,
        branch: br,
        artifacts: brArts,
      });
    }

    for (const sub of dynamicSubtasks) {
      const subResolved = resolveEffectiveBranchesAndArtifacts(sub);
      const subNature = STEP_EXECUTION_META[sub.stepCode]?.nature || 'ai';
      agentSlots.push({
        id: sub.taskId,
        subtaskNode: sub,
        branch: {
          agentId: sub.taskId,
          parentTaskId: taskId,
          stepCode: sub.stepCode,
          label: sub.label,
          executionNature: subNature,
          engine: sub.engineMode || sub.recommendedModel || 'Worker',
          model: sub.recommendedModel,
          status: sub.status,
          durationMs: sub.durationMs,
          runsCount: sub.attempts || 0,
          createdAt: sub.startedAt || new Date().toISOString(),
          lastRunAt: sub.finishedAt || sub.startedAt || new Date().toISOString(),
          specs: {
            ...(sub.engineMode ? { modo: sub.engineMode } : {}),
            ...(sub.recommendedModel ? { modelo: sub.recommendedModel } : {}),
          },
        },
        artifacts: subResolved.artifacts,
      });
    }

    stageCols.push({
      taskId,
      stepNumber: idx + 1,
      node: n,
      towerId: mapStepToTowerId(n.stepCode),
      screenMode: mapStepToScreenMode(n.stepCode),
      agentSlots,
      allArtifacts: agentSlots.flatMap((s) => s.artifacts),
    });
  });

  const bucketSlots: Record<DepartmentTowerId, PlacedContainerSlot[]> = {
    architecture_planning: [],
    audio_soundtrack: [],
    scenes_vfx: [],
    inspection_finish: [],
  };
  const artifactOctagons: StandaloneArtifactOctagonSpec[] = [];
  const synapseLinks: NeuralSynapseLink3D[] = [];

  const R_CORE_OCTAGON = 9.0;
  const R_STAGE = 34.5;
  const R_AGENT_BASE = 51.5;
  const AGENT_ROW_STEP = 13.0;
  const AGENT_COL_TANG_STEP = HEX_POD_R * Math.sqrt(3) + 1.4;
  const ART_COL_TANG_STEP = HEX_ART_R * Math.sqrt(3) + 1.2;

  let maxExtentRadius = 72;
  const maxExtentHeight = CONTAINER_H + 4;

  const makeTrimmedLinkEndpoint = (
    ax: number,
    az: number,
    bx: number,
    bz: number,
    trimStart: number,
    trimEnd: number
  ): { from: [number, number, number]; to: [number, number, number] } => {
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const ux = dx / len;
    const uz = dz / len;
    return {
      from: [ax + ux * trimStart, 0.14, az + uz * trimStart],
      to: [bx - ux * trimEnd, 0.14, bz - uz * trimEnd],
    };
  };

  const totalStages = Math.max(1, stageCols.length);
  const sectorAngle = (Math.PI * 2) / totalStages;

  stageCols.forEach((col, colIdx) => {
    // EXATA MESMA FÓRMULA ANGULAR DA ABA 2D "FLUXO" (`x -> X`, `y -> Z`)!
    const angle = -Math.PI / 2 + (colIdx / totalStages) * Math.PI * 2;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const perpX = -sinA;
    const perpZ = cosA;

    const stageX = cosA * R_STAGE;
    const stageZ = sinA * R_STAGE;
    // Porta frontal (+Z local) voltada para o Núcleo Octogonal Central
    const inwardRotY = Math.atan2(-cosA, -sinA);

    const meta = STEP_EXECUTION_META[col.node.stepCode];
    const isStageSelected = selectedSelectionId === col.taskId;
    const stepCodeLabel = `ETAPA ${String(col.stepNumber).padStart(2, '0')}`;
    const cleanTitle = col.node.label.replace(/^\d+\.\s*/, '');

    const activeEngine = String(
      col.node.previewData?.voiceEngine ||
        col.node.previewData?.llmModel ||
        col.node.recommendedModel ||
        (meta?.nature === 'code'
          ? 'Motor Determinístico'
          : meta?.nature === 'human'
            ? 'Revisão Humana'
            : 'Nuvem IA')
    );

    const subSpecs: ContainerSubAgentSpec[] = col.agentSlots.map((s) => ({
      id: s.id,
      selectionId: s.id,
      label: s.branch.label,
      engine: s.branch.engine,
      status: s.branch.status,
      runsCount: s.branch.runsCount,
    }));

    const artSpecs: ContainerArtifactSpec[] = col.allArtifacts.map((a) => ({
      id: a.artifactId,
      selectionId: a.artifactId,
      label: a.label,
      family: mapArtifactKindToFamily(a.kind),
      kind: a.kind,
      isOfficial: a.isSelected,
      isSelected: selectedSelectionId === a.artifactId,
    }));

    const stageLines =
      col.taskId === 'step_1_init'
        ? [
            `ESTILO: ${planning.styleId || 'Obsidian'} (${planning.aspectRatio || '9:16'})`,
            `STATUS: ${col.node.status.toUpperCase()}`,
            `AGENTES: ${col.agentSlots.length} · ARTEFATOS: ${col.allArtifacts.length}`,
            col.node.summaryLog
              ? col.node.summaryLog.slice(0, 40)
              : `PROJETO: ${(planning.jobTitle || 'Vídeo IA').slice(0, 32)}`,
          ]
        : [
            `STATUS: ${col.node.status.toUpperCase()} · ${meta?.badgeLabel || 'Etapa'}`,
            `MOTOR: ${activeEngine.slice(0, 32)}`,
            `AGENTES: ${col.agentSlots.length} · ARTEFATOS: ${col.allArtifacts.length}`,
            col.node.summaryLog
              ? col.node.summaryLog.slice(0, 40)
              : (meta?.shortPurpose || cleanTitle).slice(0, 40),
          ];

    const stageSpec: ContainerSlotSpec = {
      id: col.taskId,
      selectionId: col.taskId,
      towerId: col.towerId,
      nodeTier: 'stage',
      code: stepCodeLabel,
      title: cleanTitle,
      subtitle: `${meta?.badgeLabel || 'Etapa'} · ${col.agentSlots.length} ag · ${col.allArtifacts.length} art`,
      status: col.node.status,
      progressPct: estimateNodeProgress(col.node.status),
      robotArchetype: mapExecutionNatureToRobotArchetype(meta?.nature, col.taskId === 'step_1_init'),
      screenMode: col.screenMode,
      accentHex: TOWER_DEFINITIONS[col.towerId].accentHex,
      isSelected: isStageSelected,
      isScalable: SCALABLE_SUBCORE_IDS.has(col.taskId),
      screenLines: stageLines,
      subAgents: subSpecs,
      artifacts: artSpecs,
    };

    bucketSlots[col.towerId].push({
      spec: stageSpec,
      position: [stageX, 0, stageZ],
      rotationY: inwardRotY,
      floorIndex: 0,
      columnIndex: colIdx,
      useDetailedLod: true,
    });

    // Conexão Sináptica Retilínea Nível 0 -> Nível 1 (Centro do Octógono -> Container da Etapa)
    const coreEdge = resolveSynapseStatusAndHex(col.node.status, isStageSelected, false);
    const coreSeg = makeTrimmedLinkEndpoint(
      0,
      0,
      stageX,
      stageZ,
      R_CORE_OCTAGON,
      HEX_STAGE_R + 0.25
    );

    synapseLinks.push({
      id: `syn-core-${col.taskId}`,
      from: coreSeg.from,
      to: coreSeg.to,
      variant: 'core',
      colorHex: coreEdge.hex,
      status: coreEdge.status,
      animatedPulse: coreEdge.pulse,
    });

    // ── NÍVEL 2 PLANO NO MESMO ANDAR: SUBTRABALHOS (ZERO EMPILHAMENTO DE CONTAINERS INTERNOS!) ──
    if (col.agentSlots.length > 0) {
      const maxColsPerRow = Math.max(
        1,
        Math.min(3, Math.floor((R_AGENT_BASE * sectorAngle * 0.92) / AGENT_COL_TANG_STEP))
      );
      const totalRows = Math.ceil(col.agentSlots.length / maxColsPerRow);

      col.agentSlots.forEach((slot, slotIdx) => {
        const rowIdx = Math.floor(slotIdx / maxColsPerRow);
        const colInRow = slotIdx % maxColsPerRow;
        const itemsInRow = Math.min(maxColsPerRow, col.agentSlots.length - rowIdx * maxColsPerRow);
        const tangOffset = (colInRow - (itemsInRow - 1) / 2) * AGENT_COL_TANG_STEP;
        const currentR = R_AGENT_BASE + rowIdx * AGENT_ROW_STEP;

        const agentX = cosA * currentR + perpX * tangOffset;
        const agentZ = sinA * currentR + perpZ * tangOffset;

        maxExtentRadius = Math.max(maxExtentRadius, Math.hypot(agentX, agentZ) + HEX_POD_R + 5);

        const isAgentSelected = selectedSelectionId === slot.id;
        const hasOfficialChild = slot.artifacts.some((a) => a.isSelected);

        const specPairs = Object.entries(slot.branch.specs || {})
          .slice(0, 2)
          .map(([k, v]) => `${k.toUpperCase()}: ${v}`);

        const agentPodSpec: ContainerSlotSpec = {
          id: `pod_${slot.id}`,
          selectionId: slot.id,
          towerId: col.towerId,
          nodeTier: 'specialist_agent',
          code: 'SUB-AGENTE',
          title: slot.branch.label,
          subtitle: `Motor: ${slot.branch.engine} · ${slot.artifacts.length} art`,
          status: slot.branch.status,
          progressPct: estimateNodeProgress(slot.branch.status),
          robotArchetype: mapExecutionNatureToRobotArchetype(slot.branch.executionNature),
          screenMode: col.screenMode,
          accentHex: TOWER_DEFINITIONS[col.towerId].accentHex,
          isSelected: isAgentSelected,
          isScalable: false,
          screenLines: [
            `MOTOR: ${slot.branch.engine.slice(0, 32)}`,
            `EXECUÇÕES: ${slot.branch.runsCount}x · ${slot.branch.status.toUpperCase()}`,
            ...specPairs,
          ],
          subAgents: [],
          artifacts: [],
        };

        bucketSlots[col.towerId].push({
          spec: agentPodSpec,
          position: [agentX, 0, agentZ],
          rotationY: inwardRotY,
          floorIndex: 0,
          columnIndex: slotIdx,
          useDetailedLod: true,
        });

        const agEdge = resolveSynapseStatusAndHex(
          slot.branch.status,
          isAgentSelected,
          hasOfficialChild
        );
        const agSeg = makeTrimmedLinkEndpoint(
          stageX,
          stageZ,
          agentX,
          agentZ,
          HEX_STAGE_R + 0.25,
          HEX_POD_R + 0.25
        );
        synapseLinks.push({
          id: `syn-ag-${col.taskId}-${slot.id}`,
          from: agSeg.from,
          to: agSeg.to,
          variant: 'agent',
          colorHex: agEdge.hex,
          status: agEdge.status,
          animatedPulse: agEdge.pulse,
        });
      });

      // ── NÍVEL 3 PLANO NO MESMO ANDAR: MÓDULOS DATA CENTER DE ARTEFATOS ──
      if (col.allArtifacts.length > 0) {
        const artRadius = R_AGENT_BASE + totalRows * AGENT_ROW_STEP + 1.5;

        col.allArtifacts.forEach((art, artIdx) => {
          const artTang = (artIdx - (col.allArtifacts.length - 1) / 2) * ART_COL_TANG_STEP;
          const artX = cosA * artRadius + perpX * artTang;
          const artZ = sinA * artRadius + perpZ * artTang;
          const isArtSelected = selectedSelectionId === art.artifactId;

          maxExtentRadius = Math.max(maxExtentRadius, Math.hypot(artX, artZ) + HEX_ART_R + 5);

          const detailMetric = art.durationSec
            ? `${art.durationSec}s`
            : art.bgmName
              ? art.bgmName.slice(0, 22)
              : art.kind;

          artifactOctagons.push({
            id: art.artifactId,
            selectionId: art.artifactId,
            towerId: col.towerId,
            label: art.label,
            subtitle: art.isSelected
              ? `★ Data Center Oficial · ${cleanTitle}`
              : `Módulo Data Center (${art.kind})`,
            metaLine: `${detailMetric} · v${art.versionIndex}`,
            family: mapArtifactKindToFamily(art.kind),
            kind: art.kind,
            isOfficial: art.isSelected,
            isSelected: isArtSelected,
            position: [artX, 0, artZ],
            rotationY: inwardRotY,
          });

          const artEdge = resolveSynapseStatusAndHex('done', isArtSelected, art.isSelected);
          const artSeg = makeTrimmedLinkEndpoint(
            cosA * R_AGENT_BASE,
            sinA * R_AGENT_BASE,
            artX,
            artZ,
            HEX_POD_R + 0.25,
            HEX_ART_R + 0.25
          );
          synapseLinks.push({
            id: `syn-art-${col.taskId}-${art.artifactId}`,
            from: artSeg.from,
            to: artSeg.to,
            variant: 'artifact',
            colorHex: artEdge.hex,
            status: artEdge.status,
            animatedPulse: isArtSelected || art.isSelected,
          });
        });
      }
    }
  });

  const districtOrder: DepartmentTowerId[] = [
    'architecture_planning',
    'audio_soundtrack',
    'scenes_vfx',
    'inspection_finish',
  ];

  const summaries: DistrictPlacementSummary[] = districtOrder.map((towerId) => {
    const slots = bucketSlots[towerId];
    return {
      towerId,
      slots,
      maxHeight: CONTAINER_H + 0.5,
      activeStatus: resolveAggregateStatus(slots.map((s) => s.spec)),
    };
  });

  return {
    summaries,
    artifactOctagons,
    synapseLinks,
    skyscraperFloors: [],
    maxExtentRadius,
    maxExtentHeight,
  };
}

function mapBatchStatusToNodeStatus(status: BatchVisualItem['status']): MicrojobNodeStatus {
  if (status === 'running') return 'running';
  if (status === 'done') return 'done';
  if (status === 'error') return 'error';
  if (status === 'cancelled') return 'skipped';
  return 'pending';
}

function classifyBatchItemToDistrict(item: BatchVisualItem): DepartmentTowerId {
  const stage = (item.currentStageLabel || '').toLowerCase();
  if (item.status === 'done') return 'inspection_finish';
  if (
    stage.includes('áudio') ||
    stage.includes('audio') ||
    stage.includes('voz') ||
    stage.includes('trilha')
  ) {
    return 'audio_soundtrack';
  }
  if (
    stage.includes('cena') ||
    stage.includes('efeito') ||
    stage.includes('render') ||
    stage.includes('ativo')
  ) {
    return 'scenes_vfx';
  }
  if (
    stage.includes('valida') ||
    stage.includes('polish') ||
    stage.includes('final') ||
    stage.includes('mp4')
  ) {
    return 'inspection_finish';
  }
  return 'architecture_planning';
}

/**
 * MODO LOTE EM ESCALA — ANEL RADIAL NEURAL COM EMPILHAMENTO VERTICAL POR TRABALHO/PLANEJAMENTO
 */
export function buildBatchScaleCityLayout(
  snapshot: BatchScaleCitySnapshot
): NeuralCity3DLayoutResult {
  const buckets: Record<DepartmentTowerId, BatchVisualItem[]> = {
    architecture_planning: [],
    audio_soundtrack: [],
    scenes_vfx: [],
    inspection_finish: [],
  };

  snapshot.items.forEach((item) => {
    buckets[classifyBatchItemToDistrict(item)].push(item);
  });

  const districtOrder: DepartmentTowerId[] = [
    'architecture_planning',
    'audio_soundtrack',
    'scenes_vfx',
    'inspection_finish',
  ];

  const baseAngles: Record<DepartmentTowerId, number> = {
    architecture_planning: -Math.PI / 2,
    audio_soundtrack: 0,
    scenes_vfx: Math.PI / 2,
    inspection_finish: Math.PI,
  };

  const synapseLinks: NeuralSynapseLink3D[] = [];
  let detailedBudget = 10;

  const summaries: DistrictPlacementSummary[] = districtOrder.map((towerId) => {
    const def = TOWER_DEFINITIONS[towerId];
    const items = buckets[towerId];
    const maxFloorsPerStack = 6;
    const totalCols = Math.max(1, Math.ceil(items.length / maxFloorsPerStack));
    const isPlanningDistrict = towerId === 'architecture_planning';
    const sectorBaseAngle = baseAngles[towerId];

    const placed: PlacedContainerSlot[] = items.map((item, idx) => {
      const col = Math.floor(idx / maxFloorsPerStack);
      const floor = idx % maxFloorsPerStack;
      const nodeStatus = mapBatchStatusToNodeStatus(item.status);
      const isSelected = snapshot.selectedItemId === item.id;

      const angleSpread = Math.min(1.1, totalCols * 0.34);
      const colAngle =
        totalCols === 1
          ? sectorBaseAngle
          : sectorBaseAngle + ((col / (totalCols - 1)) - 0.5) * angleSpread;
      const radius = 38.0 + Math.floor(col / 4) * 18.0;
      const px = Math.cos(colAngle) * radius;
      const pz = Math.sin(colAngle) * radius;
      const rotY = Math.atan2(-Math.cos(colAngle), -Math.sin(colAngle));

      const useDetailed =
        isSelected ||
        item.status === 'running' ||
        (floor === 0 && detailedBudget > 0);
      if (useDetailed) detailedBudget = Math.max(0, detailedBudget - 1);

      const floorTag = isPlanningDistrict
        ? `ANDAR ${String(floor + 1).padStart(2, '0')} · PLANEJAMENTO #${item.index + 1}`
        : `ANDAR ${String(floor + 1).padStart(2, '0')} · TRABALHO #${item.index + 1}`;

      if (floor === 0) {
        const edge = resolveSynapseStatusAndHex(nodeStatus, isSelected, item.status === 'done');
        synapseLinks.push({
          id: `syn-batch-${towerId}-col-${col}`,
          from: [Math.cos(colAngle) * 9.4, 0.14, Math.sin(colAngle) * 9.4],
          to: [
            px - Math.cos(colAngle) * (HEX_STAGE_R + 0.25),
            0.14,
            pz - Math.sin(colAngle) * (HEX_STAGE_R + 0.25),
          ],
          variant: 'core',
          colorHex: edge.hex,
          status: edge.status,
          animatedPulse: edge.pulse,
        });
      }

      const spec: ContainerSlotSpec = {
        id: item.id,
        selectionId: item.id,
        towerId,
        nodeTier: 'stage',
        code: isPlanningDistrict
          ? `PLN #${String(item.index + 1).padStart(2, '0')}`
          : `JOB #${String(item.index + 1).padStart(2, '0')}`,
        title: item.topic || item.label || `Item #${item.index + 1}`,
        subtitle: `${item.currentStageLabel || item.status} · ${Math.round(item.progressPct)}%`,
        floorLabel: floorTag,
        status: nodeStatus,
        progressPct: item.progressPct,
        robotArchetype: isPlanningDistrict
          ? 'planning'
          : towerId === 'inspection_finish'
            ? 'code'
            : 'ai',
        screenMode: isPlanningDistrict ? 'blueprint' : 'batch',
        accentHex: def.accentHex,
        isSelected,
        isScalable: true,
        screenLines: [
          floorTag,
          `LOTE: ${item.batchTitle.slice(0, 32)}`,
          `FASE: ${(item.currentStageLabel || item.status).slice(0, 34)}`,
          item.errorMessage
            ? `ERRO: ${item.errorMessage.slice(0, 34)}`
            : `PILAR: ${item.pillar || 'Padrão'} · ${Math.round(item.progressPct)}%`,
        ],
        subAgents: [],
        artifacts: [],
        batchId: item.batchId,
        batchTitle: item.batchTitle,
        itemIndex: item.index,
        planId: item.planId,
      };

      return {
        spec,
        position: [px, 0, pz],
        rotationY: rotY,
        floorIndex: 0,
        columnIndex: col,
        useDetailedLod: useDetailed,
      };
    });

    return {
      towerId,
      slots: placed,
      maxHeight: CONTAINER_H + 2,
      activeStatus: resolveAggregateStatus(placed.map((p) => p.spec)),
    };
  });

  // No Modo Lote: cada trabalho gera 1 ANDAR INTEIRO da sala industrial formando um ARRANHA-CÉU!
  const skyscraperFloors: SkyscraperFloorSpec[] = snapshot.items.map((item, idx) => {
    const st = mapBatchStatusToNodeStatus(item.status);
    const hex = STATUS_VISUAL_HEX[st];
    const css =
      st === 'done'
        ? '#10b981'
        : st === 'running'
          ? '#f5b800'
          : st === 'error'
            ? '#f43f5e'
            : '#64748b';
    return {
      floorIndex: idx,
      title: item.topic || item.label || `Trabalho #${item.index + 1}`,
      subtitle: `${item.currentStageLabel || item.status} · ${Math.round(item.progressPct)}%`,
      statusHex: hex,
      statusCss: css,
    };
  });

  // Mantém o térreo (Andar 01) populado com os hexágonos do lote em fila radial plana (sem empilhar containers internos)
  const flatSummaries = summaries.map((sum) => ({
    ...sum,
    slots: sum.slots.map((s) => ({
      ...s,
      position: [s.position[0], 0, s.position[2]] as [number, number, number],
      floorIndex: 0,
    })),
    maxHeight: CONTAINER_H + 2,
  }));

  return {
    summaries: flatSummaries,
    artifactOctagons: [],
    synapseLinks,
    skyscraperFloors,
    maxExtentRadius: 72,
    maxExtentHeight: CONTAINER_H + 4,
  };
}
