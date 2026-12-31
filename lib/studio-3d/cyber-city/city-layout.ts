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
import { resolveSpecialistForMicrojob } from '@/lib/agents/specialists-registry';
import {
  AGENT_POD_D,
  AGENT_POD_W,
  ART_BOX_D,
  ART_BOX_W,
  CONTAINER_D,
  CONTAINER_H,
  CONTAINER_W,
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

  const R_CORE_OCTAGON = 16.5;
  // Mega-Espaçamento ampliado em todos os níveis (zero sobreposição + amplo espaço para o Orquestrador marchar e atirar!)
  const STAGE_MIN_ARC = CONTAINER_W + 15.0; // >= 15.0m de folga livre entre etapas vizinhas
  const SUB_SLOT_ARC = AGENT_POD_W + 9.0;   // >= 9.0m de folga livre entre sub-agentes vizinhos
  const ART_SLOT_ARC = ART_BOX_W + 7.5;     // >= 7.5m de folga livre entre módulos Data Center

  // 1. Fatia angular proporcional à demanda de cada etapa (considerando sub-agentes e largura dos seus artefatos filhos)
  const weights = stageCols.map((col) => {
    const nSub = col.agentSlots.length;
    const subSpanSum = col.agentSlots.reduce((acc, s) => {
      const colsNeeded = Math.min(3, Math.max(1, s.artifacts.length));
      const artSpan = s.artifacts.length > 0 ? colsNeeded * (ART_BOX_W + 2.6) : 0;
      return acc + Math.max(SUB_SLOT_ARC, artSpan);
    }, 0);
    const wSub = nSub > 0 ? (subSpanSum + 7.0) / STAGE_MIN_ARC : 1.0;
    return Math.max(1.0, wSub);
  });
  const totalWeight = Math.max(1, weights.reduce((acc, w) => acc + w, 0));

  const wedges: Array<{ angle: number; wedgeAngle: number; nSub: number; nArt: number }> = [];
  let cursorAngle = -Math.PI / 2;
  stageCols.forEach((col, i) => {
    const wedgeAngle = (weights[i] / totalWeight) * Math.PI * 2;
    const centerAngle = cursorAngle + wedgeAngle * 0.5;
    wedges.push({
      angle: centerAngle,
      wedgeAngle,
      nSub: col.agentSlots.length,
      nArt: col.allArtifacts.length,
    });
    cursorAngle += wedgeAngle;
  });
  // Alinha a Etapa 01 exatamente no Norte (-PI/2) girando o círculo inteiro pela metade da 1ª fatia
  if (wedges.length > 0) {
    const northShift = -Math.PI / 2 - wedges[0].angle;
    for (const w of wedges) w.angle += northShift;
  }

  // 2. Raios dinâmicos em 3 anéis concêntricos: artefatos ficam logo atrás de seu próprio sub-agente pai
  let reqRStage = 66;
  let reqRAgent = 102;
  for (let i = 0; i < wedges.length; i++) {
    const w = wedges[i];
    const col = stageCols[i];
    const safeW = Math.max(0.18, w.wedgeAngle);
    reqRStage = Math.max(reqRStage, STAGE_MIN_ARC / safeW);
    if (w.nSub > 0) {
      const subSpanSum = col.agentSlots.reduce((acc, s) => {
        const colsNeeded = Math.min(3, Math.max(1, s.artifacts.length));
        const artSpan = s.artifacts.length > 0 ? colsNeeded * (ART_BOX_W + 2.6) : 0;
        return acc + Math.max(SUB_SLOT_ARC, artSpan);
      }, 0);
      reqRAgent = Math.max(reqRAgent, (subSpanSum + 10.0) / safeW);
    }
  }

  const R_STAGE = Math.ceil(reqRStage);
  const R_AGENT = Math.max(R_STAGE + 34, Math.ceil(reqRAgent));
  const R_ART = R_AGENT + AGENT_POD_D / 2 + ART_BOX_D / 2 + 7.5;

  const STAGE_TRIM = CONTAINER_D / 2 + 0.35;
  const AGENT_TRIM = AGENT_POD_D / 2 + 0.35;
  const ART_TRIM = ART_BOX_D / 2 + 0.35;

  let maxExtentRadius = R_AGENT + AGENT_POD_D + 12;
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

  stageCols.forEach((col, colIdx) => {
    const wedge = wedges[colIdx];
    const angle = wedge.angle;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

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
      engineLabel: activeEngine,
      durationSec: col.node.durationMs ? +(col.node.durationMs / 1000).toFixed(1) : undefined,
      attempts: col.node.attempts,
      summaryLog: col.node.summaryLog || meta?.shortPurpose || cleanTitle,
      artifactsSummary: col.allArtifacts.map(
        (a) => `${a.isSelected ? '★ ' : ''}${a.label} (${a.kind})`
      ),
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

    // Conexão Sináptica Retilínea Nível 0 -> Nível 1 (corredor 100% livre!)
    const coreEdge = resolveSynapseStatusAndHex(col.node.status, isStageSelected, false);
    const coreSeg = makeTrimmedLinkEndpoint(
      0,
      0,
      stageX,
      stageZ,
      R_CORE_OCTAGON,
      STAGE_TRIM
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

    // ── NÍVEL 2 EM ARCO ÚNICO DESOBSTRUÍDO: SUBTRABALHOS COM FOLGA >= 5.2m E ZERO LINHAS SOB CONTAINERS! ──
    const agentPosMap = new Map<string, { x: number; z: number; angle: number }>();
    if (col.agentSlots.length > 0) {
      const nSub = col.agentSlots.length;
      const maxUsableWedge = Math.max(0.01, wedge.wedgeAngle - 5.5 / R_AGENT);
      const subAngleStep =
        nSub <= 1 ? 0 : Math.min(maxUsableWedge / nSub, (SUB_SLOT_ARC + 1.8) / R_AGENT);

      col.agentSlots.forEach((slot, slotIdx) => {
        const subAngle = angle + (slotIdx - (nSub - 1) / 2) * subAngleStep;
        const subCos = Math.cos(subAngle);
        const subSin = Math.sin(subAngle);
        const agentX = subCos * R_AGENT;
        const agentZ = subSin * R_AGENT;
        const agentRotY = Math.atan2(-subCos, -subSin);

        agentPosMap.set(slot.id, { x: agentX, z: agentZ, angle: subAngle });
        maxExtentRadius = Math.max(maxExtentRadius, R_AGENT + AGENT_POD_D + 12);

        const isAgentSelected = selectedSelectionId === slot.id;
        const hasOfficialChild = slot.artifacts.some((a) => a.isSelected);

        const specPairs = Object.entries(slot.branch.specs || {})
          .slice(0, 2)
          .map(([k, v]) => `${k.toUpperCase()}: ${v}`);

        const podSpecialist =
          slot.branch.specialist ||
          resolveSpecialistForMicrojob({
            stepCode: slot.branch.stepCode,
            subjobRole: slot.branch.subjobRole,
            kind: typeof slot.subtaskNode?.input?.kind === 'string' ? slot.subtaskNode.input.kind : undefined,
            mode: typeof slot.subtaskNode?.input?.mode === 'string' ? slot.subtaskNode.input.mode : undefined,
          });

        const agentPodSpec: ContainerSlotSpec = {
          id: `pod_${slot.id}`,
          selectionId: slot.id,
          parentTaskId: col.taskId,
          subKind: slot.subtaskNode ? 'node' : 'branch',
          towerId: col.towerId,
          nodeTier: 'specialist_agent',
          code: podSpecialist.specialistCode.toUpperCase(),
          title: slot.branch.label,
          subtitle: `${podSpecialist.specialistDisplayName} · ${slot.artifacts.length} art`,
          status: slot.branch.status,
          progressPct: estimateNodeProgress(slot.branch.status),
          robotArchetype: mapExecutionNatureToRobotArchetype(slot.branch.executionNature),
          screenMode: col.screenMode,
          accentHex: TOWER_DEFINITIONS[col.towerId].accentHex,
          isSelected: isAgentSelected,
          isScalable: false,
          engineLabel: slot.branch.engine,
          durationSec: slot.branch.durationMs ? +(slot.branch.durationMs / 1000).toFixed(1) : undefined,
          attempts: slot.branch.runsCount,
          summaryLog: slot.subtaskNode?.summaryLog || `${podSpecialist.specialistDisplayName} · ${slot.branch.status.toUpperCase()}`,
          artifactsSummary: slot.artifacts.map(
            (a) => `${a.isSelected ? '★ ' : ''}${a.label} (${a.kind})`
          ),
          screenLines: [
            `AGENTE: ${podSpecialist.specialistDisplayName.slice(0, 34)}`,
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
          rotationY: agentRotY,
          floorIndex: 0,
          columnIndex: slotIdx,
          useDetailedLod: true,
        });

        // Linha reta em leque limpo saindo da traseira da Etapa até a frente do Sub-Agente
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
          STAGE_TRIM + 0.5,
          AGENT_TRIM + 0.5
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

      // ── NÍVEL 3 CONTEXTUAL: ARTEFATOS POSICIONADOS DIRETAMENTE ATRÁS DO PRÓPRIO SUB-AGENTE PAI ──
      if (col.allArtifacts.length > 0) {
        const subSlotMaxAngle =
          col.agentSlots.length <= 1
            ? Math.max(0.08, wedge.wedgeAngle - 4.0 / R_ART)
            : Math.min(
                (wedge.wedgeAngle - 3.5 / R_AGENT) / col.agentSlots.length,
                (SUB_SLOT_ARC + 4.5) / R_ART
              );

        const artifactsByAgent = new Map<string, MicrojobArtifactRecord[]>();
        for (const art of col.allArtifacts) {
          const list = artifactsByAgent.get(art.agentId) || [];
          list.push(art);
          artifactsByAgent.set(art.agentId, list);
        }

        for (const [agentId, arts] of artifactsByAgent.entries()) {
          const parentPos = agentPosMap.get(agentId);
          const baseAngle = parentPos ? parentPos.angle : angle;
          const sourceX = parentPos ? parentPos.x : cosA * R_AGENT;
          const sourceZ = parentPos ? parentPos.z : sinA * R_AGENT;

          const rowSpacing = ART_BOX_D + 3.4;

          arts.forEach((art, idxInParent) => {
            const row = Math.floor(idxInParent / 3);
            const colInRow = idxInParent % 3;
            const itemsInThisRow = Math.min(3, arts.length - row * 3);
            const radiusRow = R_ART + row * rowSpacing;

            const desiredStep = (ART_BOX_W + 2.6) / radiusRow;
            const maxStepInSlot =
              itemsInThisRow <= 1
                ? 0
                : Math.min(desiredStep, subSlotMaxAngle / Math.max(1, itemsInThisRow - 1));
            const artAngle =
              baseAngle + (colInRow - (itemsInThisRow - 1) / 2) * maxStepInSlot;

            const artCos = Math.cos(artAngle);
            const artSin = Math.sin(artAngle);
            const artX = artCos * radiusRow;
            const artZ = artSin * radiusRow;
            const artRotY = Math.atan2(-artCos, -artSin);
            const isArtSelected = selectedSelectionId === art.artifactId;

            maxExtentRadius = Math.max(maxExtentRadius, radiusRow + ART_BOX_D + 10);

            const detailMetric = art.durationSec
              ? `${art.durationSec}s`
              : art.bgmName
                ? art.bgmName.slice(0, 22)
                : art.kind;

            artifactOctagons.push({
              id: art.artifactId,
              selectionId: art.artifactId,
              parentTaskId: col.taskId,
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
              rotationY: artRotY,
            });

            const artEdge = resolveSynapseStatusAndHex('done', isArtSelected, art.isSelected);
            const artSeg = makeTrimmedLinkEndpoint(
              sourceX,
              sourceZ,
              artX,
              artZ,
              AGENT_TRIM + 0.4,
              ART_TRIM + 0.4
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
            px - Math.cos(colAngle) * (CONTAINER_D / 2 + 0.35),
            0.14,
            pz - Math.sin(colAngle) * (CONTAINER_D / 2 + 0.35),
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
