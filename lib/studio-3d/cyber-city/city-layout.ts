import {
  STEP_EXECUTION_META,
  type MicrojobNode,
  type MicrojobNodeStatus,
  type TempModelArtifact,
} from '@/lib/microjobs/types';
import {
  resolveEffectiveBranchesAndArtifacts,
  SCALABLE_SUBCORE_IDS,
} from '@/components/studio/orchestrator/neural-layout';
import {
  mapArtifactKindToFamily,
  mapExecutionNatureToRobotArchetype,
  TOWER_DEFINITIONS,
  type BatchScaleCitySnapshot,
  type BatchVisualItem,
  type ContainerArtifactSpec,
  type ContainerSlotSpec,
  type ContainerSubAgentSpec,
  type DepartmentTowerId,
  type SingleJobCitySnapshot,
} from './types';
import { CONTAINER_D, CONTAINER_STACK_STEP_Y, CONTAINER_W } from './modular-container';

export interface PlacedContainerSlot {
  spec: ContainerSlotSpec;
  position: [number, number, number];
  rotationY: number;
  floorIndex: number;
  columnIndex: number;
  /** Em modo lote massivo, apenas os contêineres mais relevantes usam LOD 0 completo */
  useDetailedLod: boolean;
}

export interface TowerPlacementSummary {
  towerId: DepartmentTowerId;
  slots: PlacedContainerSlot[];
  maxHeight: number;
  activeStatus: MicrojobNodeStatus;
}

function estimateNodeProgress(status: MicrojobNodeStatus): number {
  if (status === 'done') return 100;
  if (status === 'running') return 58;
  if (status === 'waiting_approval') return 85;
  if (status === 'error') return 42;
  return 0;
}

function resolveTowerAggregateStatus(slots: ContainerSlotSpec[]): MicrojobNodeStatus {
  if (slots.some((s) => s.status === 'running')) return 'running';
  if (slots.some((s) => s.status === 'error')) return 'error';
  if (slots.some((s) => s.status === 'waiting_approval')) return 'waiting_approval';
  if (slots.length > 0 && slots.every((s) => s.status === 'done' || s.status === 'skipped')) {
    return 'done';
  }
  return 'pending';
}

/**
 * Calcula a rotação ideal para a fachada do contêiner olhar de forma cinematográfica
 * para o corredor central / observador.
 */
function getTowerBaseFacingYaw(towerId: DepartmentTowerId): number {
  switch (towerId) {
    case 'architecture_planning':
      return 0.42;
    case 'audio_soundtrack':
      return 0.52;
    case 'scenes_vfx':
      return -0.42;
    case 'inspection_finish':
      return -0.52;
  }
}

/**
 * Extrai detalhes de planejamento (cenas, efeitos, estilo, roteiro) combinando
 * `snapshot.planning` com eventuais dados reais presentes nos nós do grafo.
 */
function extractRichPlanningLines(snapshot: SingleJobCitySnapshot): {
  lines: string[];
  scenesCount: number;
  effectsCount: number;
} {
  const { planning, graph } = snapshot;
  const step3 = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
  const tempModel = (step3?.previewData?.tempModel ||
    step3?.artifacts?.find((a) => a.tempModel)?.tempModel) as TempModelArtifact | undefined;

  const sceneList =
    planning.scenes && planning.scenes.length > 0
      ? planning.scenes
      : (tempModel?.scenes || []).map((s) => ({
          order: s.order,
          title: s.title,
          effectName: s.effectName || s.effectId,
          act: s.act,
          durationSec: s.durationSec,
        }));

  const uniqueEffects = Array.from(
    new Set(
      planning.effectNames && planning.effectNames.length > 0
        ? planning.effectNames
        : sceneList.map((s) => s.effectName).filter(Boolean)
    )
  );

  const styleLabel = planning.styleId || tempModel?.styleId || 'Obsidian Studio';
  const ratioLabel = planning.aspectRatio || tempModel?.aspectRatio || '9:16';

  const lines = [
    `ESTILO: ${styleLabel} (${ratioLabel})`,
    `CENAS PLANEJADAS: ${sceneList.length || planning.totalScenes || 0} atos`,
    uniqueEffects.length > 0
      ? `EFEITOS: ${uniqueEffects.slice(0, 2).join(', ')}`
      : `BRIEF: ${(planning.narrationBrief || planning.jobTitle || 'Arquitetura de vídeo').slice(0, 34)}`,
    planning.pillar ? `PILAR: ${planning.pillar}` : `MARCA: ${planning.brandId || 'Padrão'}`,
  ];

  return {
    lines,
    scenesCount: sceneList.length || planning.totalScenes || 0,
    effectsCount: uniqueEffects.length,
  };
}

/**
 * Constrói o layout das 4 Torres Departamentais Escaláveis para Modo Trabalho Único.
 * (A Torre do Orquestrador é sempre Singleton no centro e montada separadamente.)
 */
export function buildSingleJobCityLayout(
  snapshot: SingleJobCitySnapshot
): TowerPlacementSummary[] {
  const { graph, selectedSelectionId, executionMode, planning } = snapshot;
  const nodeById = new Map<string, MicrojobNode>();
  for (const n of graph.nodes) nodeById.set(n.taskId, n);

  // Agrupa sub-tarefas filhas (`step_5_asset_item`, `step_6_enrich_scene`, `step_7_validate_scene`, `step_8_render_scene`)
  const subtasksByParent = new Map<string, MicrojobNode[]>();
  for (const n of graph.nodes) {
    if (n.category === 'subtask' && n.parentTaskId) {
      const arr = subtasksByParent.get(n.parentTaskId) || [];
      arr.push(n);
      subtasksByParent.set(n.parentTaskId, arr);
    }
  }

  const buildNodeContainer = (
    node: MicrojobNode,
    towerId: DepartmentTowerId,
    code: string,
    screenMode: ContainerSlotSpec['screenMode'],
    opts?: {
      idOverride?: string;
      titleOverride?: string;
      filterRole?: 'bgm' | 'temp_model';
    }
  ): ContainerSlotSpec => {
    const meta = STEP_EXECUTION_META[node.stepCode];
    const { branches, artifacts } = resolveEffectiveBranchesAndArtifacts(node);

    const filteredBranches = opts?.filterRole
      ? branches.filter((b) =>
          opts.filterRole === 'bgm'
            ? b.subjobRole === 'bgm' || b.agentId.includes(':bgm:')
            : b.subjobRole !== 'bgm' && !b.agentId.includes(':bgm:')
        )
      : branches;

    const filteredArtifacts = opts?.filterRole
      ? artifacts.filter((a) => (opts.filterRole === 'bgm' ? a.kind === 'bgm' : a.kind !== 'bgm'))
      : artifacts;

    const childSubtasks = subtasksByParent.get(node.taskId) || [];

    const subAgents: ContainerSubAgentSpec[] = [
      ...filteredBranches.map((br) => ({
        id: br.agentId,
        selectionId: br.agentId,
        label: br.label,
        engine: br.engine,
        status: br.status,
        runsCount: br.runsCount,
        roleTag: br.subjobRole === 'bgm' ? 'BGM' : br.subjobRole === 'temp_model' ? 'MODEL' : 'AG',
      })),
      ...childSubtasks.map((st) => ({
        id: st.taskId,
        selectionId: st.taskId,
        label: st.label,
        engine: st.recommendedModel || st.engineMode || 'Sub-Worker',
        status: st.status,
        runsCount: Math.max(1, st.attempts || 1),
        roleTag: typeof st.sceneIndex === 'number' ? `C0${st.sceneIndex + 1}` : 'SUB',
      })),
    ];

    const mappedArtifacts: ContainerArtifactSpec[] = filteredArtifacts.map((art) => ({
      id: art.artifactId,
      selectionId: art.artifactId,
      label: art.label,
      family: mapArtifactKindToFamily(art.kind),
      kind: art.kind,
      isOfficial: art.isSelected,
      isSelected: selectedSelectionId === art.artifactId,
    }));

    const branchSummary =
      subAgents.length > 0
        ? `SUB-AGENTES: ${subAgents.length} (${subAgents[0].engine.slice(0, 18)})`
        : `NATUREZA: ${meta?.badgeLabel || 'Código'}`;

    const artSummary =
      mappedArtifacts.length > 0
        ? `ARTEFATOS 3D: ${mappedArtifacts.length} (${mappedArtifacts.filter((a) => a.isOfficial).length} oficial)`
        : meta?.shortPurpose || node.label;

    return {
      id: opts?.idOverride || node.taskId,
      selectionId: node.taskId,
      towerId,
      code,
      title: opts?.titleOverride || node.label,
      subtitle: `${meta?.badgeLabel || 'Etapa'} · ${node.status}`,
      status: node.status,
      progressPct: estimateNodeProgress(node.status),
      robotArchetype: mapExecutionNatureToRobotArchetype(meta?.nature),
      screenMode,
      accentHex: TOWER_DEFINITIONS[towerId].accentHex,
      isSelected: selectedSelectionId === node.taskId,
      isScalable: SCALABLE_SUBCORE_IDS.has(node.taskId),
      screenLines: [
        `STATUS: ${node.status.toUpperCase()}`,
        branchSummary,
        artSummary,
        node.summaryLog ? node.summaryLog.slice(0, 40) : `MOTOR: ${node.recommendedModel || 'Cloud-First'}`,
      ],
      subAgents,
      artifacts: mappedArtifacts,
    };
  };

  // ── TORRE 1: ARQUITETURA & PLANEJAMENTO ──
  const richPlan = extractRichPlanningLines(snapshot);
  const planContainer: ContainerSlotSpec = {
    id: 'planning_architecture',
    selectionId: 'planning_architecture',
    towerId: 'architecture_planning',
    code: 'PLN-00',
    title: 'Arquitetura do Vídeo',
    subtitle: `Estilo ${planning.styleId || 'Padrão'} · ${richPlan.scenesCount} cenas · ${richPlan.effectsCount} efeitos`,
    status: planning.plannedStatus || 'done',
    progressPct: 100,
    robotArchetype: 'planning',
    screenMode: 'blueprint',
    accentHex: TOWER_DEFINITIONS.architecture_planning.accentHex,
    isSelected: selectedSelectionId === 'planning_architecture',
    isScalable: true,
    screenLines: richPlan.lines,
    subAgents: [
      {
        id: 'sub_plan_style',
        selectionId: 'planning_architecture',
        label: `Arquiteto de Estilo (${planning.styleId || 'Default'})`,
        engine: 'Style Blueprint',
        status: 'done',
        runsCount: 1,
        roleTag: 'EST',
      },
      {
        id: 'sub_plan_scenes',
        selectionId: 'planning_architecture',
        label: `Roteiro & Cenas (${richPlan.scenesCount} cenas)`,
        engine: 'Scene Planner',
        status: 'done',
        runsCount: 1,
        roleTag: 'CEN',
      },
    ],
    artifacts: [
      {
        id: 'art_plan_blueprint',
        selectionId: 'planning_architecture',
        label: 'Blueprint de Arquitetura',
        family: 'data_monolith',
        kind: 'plan_blueprint',
        isOfficial: true,
        isSelected: selectedSelectionId === 'planning_architecture',
      },
    ],
  };

  const t1Slots: ContainerSlotSpec[] = [planContainer];
  const s1 = nodeById.get('step_1_init');
  if (s1) t1Slots.push(buildNodeContainer(s1, 'architecture_planning', 'E01', 'blueprint'));

  // ── TORRE 2: ÁUDIO & TRILHA SONORA ──
  const t2Slots: ContainerSlotSpec[] = [];
  const s2 = nodeById.get('step_2_tts');
  if (s2) t2Slots.push(buildNodeContainer(s2, 'audio_soundtrack', 'E02', 'audio'));
  const s3 = nodeById.get('step_3_temp_model');
  if (s3) {
    t2Slots.push(
      buildNodeContainer(s3, 'audio_soundtrack', 'E03-BGM', 'audio', {
        idOverride: 'step_3_bgm_container',
        titleOverride: 'Trilha Sonora (BGM)',
        filterRole: 'bgm',
      })
    );
  }
  const s4 = nodeById.get('step_4_checkpoint_1');
  if (s4 && executionMode === 'manual') {
    t2Slots.push(buildNodeContainer(s4, 'audio_soundtrack', 'E04-QA', 'audio'));
  }

  // ── TORRE 3: CENAS & EFEITOS VISUAIS ──
  const t3Slots: ContainerSlotSpec[] = [];
  if (s3) {
    t3Slots.push(
      buildNodeContainer(s3, 'scenes_vfx', 'E03-MOD', 'vfx', {
        idOverride: 'step_3_model_container',
        titleOverride: 'Modelo & Cenas Base',
        filterRole: 'temp_model',
      })
    );
  }
  const s5 = nodeById.get('step_5_assets');
  if (s5) t3Slots.push(buildNodeContainer(s5, 'scenes_vfx', 'E05-IA', 'vfx'));
  const s6 = nodeById.get('step_6_enrich');
  if (s6) t3Slots.push(buildNodeContainer(s6, 'scenes_vfx', 'E06-FX', 'vfx'));
  const s8 = nodeById.get('step_8_render');
  if (s8) t3Slots.push(buildNodeContainer(s8, 'scenes_vfx', 'E08-RND', 'vfx'));

  // ── TORRE 4: INSPEÇÃO & ACABAMENTO ──
  const t4Slots: ContainerSlotSpec[] = [];
  const s7 = nodeById.get('step_7_validate');
  if (s7) t4Slots.push(buildNodeContainer(s7, 'inspection_finish', 'E07-AUD', 'audit'));
  const s9 = nodeById.get('step_9_polish');
  if (s9) t4Slots.push(buildNodeContainer(s9, 'inspection_finish', 'E09-POL', 'audit'));
  const s10 = nodeById.get('step_10_checkpoint_2');
  if (s10 && executionMode === 'manual') {
    t4Slots.push(buildNodeContainer(s10, 'inspection_finish', 'E10-QA', 'audit'));
  }
  const s11 = nodeById.get('step_11_mix_deliver');
  if (s11) t4Slots.push(buildNodeContainer(s11, 'inspection_finish', 'E11-MP4', 'audit'));

  const byTower: Array<{ id: DepartmentTowerId; specs: ContainerSlotSpec[] }> = [
    { id: 'architecture_planning', specs: t1Slots },
    { id: 'audio_soundtrack', specs: t2Slots },
    { id: 'scenes_vfx', specs: t3Slots },
    { id: 'inspection_finish', specs: t4Slots },
  ];

  return byTower.map(({ id, specs }) => {
    const def = TOWER_DEFINITIONS[id];
    const baseYaw = getTowerBaseFacingYaw(id);
    const placed: PlacedContainerSlot[] = specs.map((spec, floorIndex) => ({
      spec,
      position: [def.position[0], 0.5 + floorIndex * CONTAINER_STACK_STEP_Y, def.position[2]],
      rotationY: baseYaw,
      floorIndex,
      columnIndex: 0,
      useDetailedLod: true,
    }));

    return {
      towerId: id,
      slots: placed,
      maxHeight: 0.5 + Math.max(1, placed.length) * CONTAINER_STACK_STEP_Y,
      activeStatus: resolveTowerAggregateStatus(specs),
    };
  });
}

function mapBatchStatusToNodeStatus(status: BatchVisualItem['status']): MicrojobNodeStatus {
  if (status === 'running') return 'running';
  if (status === 'done') return 'done';
  if (status === 'error') return 'error';
  if (status === 'cancelled') return 'skipped';
  return 'pending';
}

function classifyBatchItemToTower(item: BatchVisualItem): DepartmentTowerId {
  const stage = (item.currentStageLabel || '').toLowerCase();
  if (item.status === 'done') return 'inspection_finish';
  if (stage.includes('áudio') || stage.includes('audio') || stage.includes('voz') || stage.includes('trilha')) {
    return 'audio_soundtrack';
  }
  if (stage.includes('cena') || stage.includes('efeito') || stage.includes('render') || stage.includes('ativo')) {
    return 'scenes_vfx';
  }
  if (stage.includes('valida') || stage.includes('polish') || stage.includes('final') || stage.includes('mp4')) {
    return 'inspection_finish';
  }
  return 'architecture_planning';
}

/**
 * Constrói o empilhamento em escala massiva (Modo Trabalho em Lote)
 * reutilizando EXATAMENTE o mesmo componente de Contêiner Modular ao redor do
 * Orquestrador Supremo ÚNICO.
 *
 * - Até 12 contêineres mais relevantes (running / selecionado / base das torres) usam LOD 0 completo.
 * - Demais contêineres empilhados usam InstancedBatchStack (60 FPS mesmo com 100+ itens!).
 */
export function buildBatchScaleCityLayout(
  snapshot: BatchScaleCitySnapshot
): TowerPlacementSummary[] {
  const buckets: Record<DepartmentTowerId, BatchVisualItem[]> = {
    architecture_planning: [],
    audio_soundtrack: [],
    scenes_vfx: [],
    inspection_finish: [],
  };

  snapshot.items.forEach((item) => {
    const tower = classifyBatchItemToTower(item);
    buckets[tower].push(item);
  });

  const towerOrder: DepartmentTowerId[] = [
    'architecture_planning',
    'audio_soundtrack',
    'scenes_vfx',
    'inspection_finish',
  ];

  // Limite de contêineres LOD 0 (detalhados com robô animado + shader GLSL) para manter 60fps
  let remainingDetailedBudget = 12;

  return towerOrder.map((towerId) => {
    const def = TOWER_DEFINITIONS[towerId];
    const baseYaw = getTowerBaseFacingYaw(towerId);
    const items = buckets[towerId];
    const maxStackFloors = 6; // A cada 6 andares cria uma coluna adjacente formando um bloco de arranha-céus

    const placed: PlacedContainerSlot[] = items.map((item, idx) => {
      const col = Math.floor(idx / maxStackFloors);
      const floor = idx % maxStackFloors;
      const nodeStatus = mapBatchStatusToNodeStatus(item.status);
      const isSelected = snapshot.selectedItemId === item.id;

      // Posicionamento em grid de colunas ao redor do ponto base da torre
      const gridColX = (col % 2) * (CONTAINER_W + 0.9) * (def.position[0] < 0 ? -1 : 1);
      const gridColZ = Math.floor(col / 2) * (CONTAINER_D + 1.1) * (def.position[2] < 0 ? -1 : 1);

      const useDetailed =
        isSelected ||
        item.status === 'running' ||
        (floor === 0 && col === 0 && remainingDetailedBudget > 0) ||
        (items.length <= 12 && remainingDetailedBudget > 0);
      if (useDetailed) remainingDetailedBudget = Math.max(0, remainingDetailedBudget - 1);

      const spec: ContainerSlotSpec = {
        id: item.id,
        selectionId: item.id,
        towerId,
        code: `LOTE #${String(item.index + 1).padStart(2, '0')}`,
        title: item.topic || item.label || `Vídeo #${item.index + 1}`,
        subtitle: `${item.currentStageLabel || item.status} · ${Math.round(item.progressPct)}%`,
        status: nodeStatus,
        progressPct: item.progressPct,
        robotArchetype:
          towerId === 'architecture_planning'
            ? 'planning'
            : towerId === 'inspection_finish'
              ? 'code'
              : 'ai',
        screenMode: towerId === 'architecture_planning' ? 'blueprint' : 'batch',
        accentHex: def.accentHex,
        isSelected,
        isScalable: true,
        screenLines: [
          `LOTE: ${item.batchTitle.slice(0, 32)}`,
          `ETAPA: ${(item.currentStageLabel || item.status).slice(0, 34)}`,
          item.pillar ? `PILAR: ${item.pillar}` : `ITEM: ${item.index + 1} / ${item.total}`,
          item.errorMessage ? `ERRO: ${item.errorMessage.slice(0, 34)}` : `PROGRESSO: ${Math.round(item.progressPct)}%`,
        ],
        subAgents: [
          {
            id: `${item.id}_sub`,
            selectionId: item.id,
            label: 'Sub-Worker Lote',
            engine: item.pillar || 'Batch AI',
            status: nodeStatus,
            runsCount: 1,
            roleTag: 'LOTE',
          },
        ],
        artifacts: item.status === 'done'
          ? [
              {
                id: `${item.id}_art`,
                selectionId: item.id,
                label: `Plano/Entrega #${item.index + 1}`,
                family: towerId === 'inspection_finish' ? 'cinema_cartridge' : 'data_monolith',
                kind: 'plan_blueprint',
                isOfficial: true,
                isSelected,
              },
            ]
          : [],
        batchId: item.batchId,
        batchTitle: item.batchTitle,
        itemIndex: item.index,
        planId: item.planId,
      };

      return {
        spec,
        position: [
          def.position[0] + gridColX,
          0.5 + floor * CONTAINER_STACK_STEP_Y,
          def.position[2] + gridColZ,
        ],
        rotationY: baseYaw,
        floorIndex: floor,
        columnIndex: col,
        useDetailedLod: useDetailed,
      };
    });

    const maxFloorCount = placed.reduce((acc, p) => Math.max(acc, p.floorIndex + 1), 1);

    return {
      towerId,
      slots: placed,
      maxHeight: 0.5 + maxFloorCount * CONTAINER_STACK_STEP_Y,
      activeStatus: resolveTowerAggregateStatus(placed.map((p) => p.spec)),
    };
  });
}
