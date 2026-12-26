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
import {
  CONTAINER_D,
  CONTAINER_H,
  CONTAINER_STACK_STEP_Y,
  CONTAINER_W,
} from './modular-container';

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

function estimateNodeProgress(status: MicrojobNodeStatus): number {
  if (status === 'done') return 100;
  if (status === 'running') return 58;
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

  return {
    lines: [
      `ESTILO: ${styleLabel} (${ratioLabel})`,
      `CENAS PLANEJADAS: ${sceneList.length || planning.totalScenes || 0} atos`,
      uniqueEffects.length > 0
        ? `EFEITOS: ${uniqueEffects.slice(0, 2).join(', ')}`
        : `BRIEF: ${(planning.narrationBrief || planning.jobTitle || 'Arquitetura de vídeo').slice(0, 34)}`,
      planning.pillar ? `PILAR: ${planning.pillar}` : `MARCA: ${planning.brandId || 'Padrão'}`,
    ],
    scenesCount: sceneList.length || planning.totalScenes || 0,
    effectsCount: uniqueEffects.length,
  };
}

/**
 * Posições horizontais dentro de cada BAIRRO INDUSTRIAL (Térreo / Andar 0 — ZERO empilhamento em trabalho único!)
 * Cada prédio industrial (12.6m × 9.4m) fica separado em seu lote com ruas/corredores de serviço entre eles.
 */
function placeBuildingsHorizontallyInDistrict(
  towerId: DepartmentTowerId,
  specs: ContainerSlotSpec[]
): PlacedContainerSlot[] {
  const [cx, , cz] = TOWER_DEFINITIONS[towerId].position;
  const gapX = CONTAINER_W + 3.2; // 15.8m entre centros -> 3.2m de rua interna entre galpões
  const gapZ = CONTAINER_D + 4.0; // 13.4m entre fileiras
  // Todos os 4 bairros orientam suas fachadas de vidro levemente para a câmera/avenida sul (+Z)
  // permitindo enxergar placas, robôs e telas dos 4 bairros ao mesmo tempo na visão geral!
  const facingYaw = cx < 0 ? 0.16 : -0.16;

  const count = specs.length;
  const cols = count <= 2 ? count : 2;
  const rows = Math.ceil(count / cols);

  return specs.map((spec, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = cx + (col - (cols - 1) / 2) * gapX;
    const z = cz + (row - (rows - 1) / 2) * gapZ;

    return {
      spec,
      position: [x, 0.25, z], // TÉRREO (Andar 0) — ZERO empilhamento no trabalho individual!
      rotationY: facingYaw,
      floorIndex: 0,
      columnIndex: idx,
      useDetailedLod: true,
    };
  });
}

/**
 * MODO TRABALHO INDIVIDUAL (1 Vídeo):
 * - 4 Bairros Industriais distintos separados por avenidas de asfalto ao redor da Praça do Orquestrador.
 * - ZERO empilhamento vertical: todos os contêineres ficam lado a lado no térreo de cada bairro!
 */
export function buildSingleJobCityLayout(
  snapshot: SingleJobCitySnapshot
): DistrictPlacementSummary[] {
  const { graph, selectedSelectionId, executionMode, planning } = snapshot;
  const nodeById = new Map<string, MicrojobNode>();
  for (const n of graph.nodes) nodeById.set(n.taskId, n);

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
        subAgents.length > 0
          ? `SUB-AGENTES: ${subAgents.length} (${subAgents[0].engine.slice(0, 18)})`
          : `NATUREZA: ${meta?.badgeLabel || 'Código'}`,
        mappedArtifacts.length > 0
          ? `ARTEFATOS 3D: ${mappedArtifacts.length} (${mappedArtifacts.filter((a) => a.isOfficial).length} oficial)`
          : meta?.shortPurpose || node.label,
        node.summaryLog ? node.summaryLog.slice(0, 40) : `MOTOR: ${node.recommendedModel || 'Cloud-First'}`,
      ],
      subAgents,
      artifacts: mappedArtifacts,
    };
  };

  // ── BAIRRO 1: ARQUITETURA & PLANEJAMENTO ──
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
        label: `Arquiteto de Estilo (${planning.styleId || 'Padrão'})`,
        engine: 'Style Blueprint',
        status: 'done',
        runsCount: 1,
        roleTag: 'EST',
      },
      {
        id: 'sub_plan_scenes',
        selectionId: 'planning_architecture',
        label: `Cenas & Efeitos (${richPlan.scenesCount} cenas)`,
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

  const d1Specs: ContainerSlotSpec[] = [planContainer];
  const s1 = nodeById.get('step_1_init');
  if (s1) d1Specs.push(buildNodeContainer(s1, 'architecture_planning', 'E01', 'blueprint'));

  // ── BAIRRO 2: ÁUDIO & TRILHA SONORA ──
  const d2Specs: ContainerSlotSpec[] = [];
  const s2 = nodeById.get('step_2_tts');
  if (s2) d2Specs.push(buildNodeContainer(s2, 'audio_soundtrack', 'E02', 'audio'));
  const s3 = nodeById.get('step_3_temp_model');
  if (s3) {
    d2Specs.push(
      buildNodeContainer(s3, 'audio_soundtrack', 'E03-BGM', 'audio', {
        idOverride: 'step_3_bgm_container',
        titleOverride: 'Trilha Sonora (BGM)',
        filterRole: 'bgm',
      })
    );
  }
  const s4 = nodeById.get('step_4_checkpoint_1');
  if (s4 && executionMode === 'manual') {
    d2Specs.push(buildNodeContainer(s4, 'audio_soundtrack', 'E04-QA', 'audio'));
  }

  // ── BAIRRO 3: CENAS & EFEITOS VISUAIS ──
  const d3Specs: ContainerSlotSpec[] = [];
  if (s3) {
    d3Specs.push(
      buildNodeContainer(s3, 'scenes_vfx', 'E03-MOD', 'vfx', {
        idOverride: 'step_3_model_container',
        titleOverride: 'Modelo & Cenas Base',
        filterRole: 'temp_model',
      })
    );
  }
  const s5 = nodeById.get('step_5_assets');
  if (s5) d3Specs.push(buildNodeContainer(s5, 'scenes_vfx', 'E05-IA', 'vfx'));
  const s6 = nodeById.get('step_6_enrich');
  if (s6) d3Specs.push(buildNodeContainer(s6, 'scenes_vfx', 'E06-FX', 'vfx'));
  const s8 = nodeById.get('step_8_render');
  if (s8) d3Specs.push(buildNodeContainer(s8, 'scenes_vfx', 'E08-RND', 'vfx'));

  // ── BAIRRO 4: INSPEÇÃO & ACABAMENTO ──
  const d4Specs: ContainerSlotSpec[] = [];
  const s7 = nodeById.get('step_7_validate');
  if (s7) d4Specs.push(buildNodeContainer(s7, 'inspection_finish', 'E07-AUD', 'audit'));
  const s9 = nodeById.get('step_9_polish');
  if (s9) d4Specs.push(buildNodeContainer(s9, 'inspection_finish', 'E09-POL', 'audit'));
  const s10 = nodeById.get('step_10_checkpoint_2');
  if (s10 && executionMode === 'manual') {
    d4Specs.push(buildNodeContainer(s10, 'inspection_finish', 'E10-QA', 'audit'));
  }
  const s11 = nodeById.get('step_11_mix_deliver');
  if (s11) d4Specs.push(buildNodeContainer(s11, 'inspection_finish', 'E11-MP4', 'audit'));

  const districts: Array<{ id: DepartmentTowerId; specs: ContainerSlotSpec[] }> = [
    { id: 'architecture_planning', specs: d1Specs },
    { id: 'audio_soundtrack', specs: d2Specs },
    { id: 'scenes_vfx', specs: d3Specs },
    { id: 'inspection_finish', specs: d4Specs },
  ];

  return districts.map(({ id, specs }) => {
    const placed = placeBuildingsHorizontallyInDistrict(id, specs);
    return {
      towerId: id,
      slots: placed,
      maxHeight: CONTAINER_H + 0.5,
      activeStatus: resolveAggregateStatus(specs),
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

function classifyBatchItemToDistrict(item: BatchVisualItem): DepartmentTowerId {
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
 * MODO MÚLTIPLOS TRABALHOS / LOTE EM MASSA:
 * - AQUI SIM acontece o empilhamento vertical por trabalho/planejamento!
 * - No Bairro 1 (`Arquitetura & Planejamento`): cada andar vertical = 1 PLANEJAMENTO (`ANDAR 01 · PLANEJAMENTO #1`, `ANDAR 02 · PLANEJAMENTO #2`...).
 * - Nos Bairros 2, 3 e 4: cada andar vertical = 1 TRABALHO (`ANDAR 01 · TRABALHO #1`, `ANDAR 02 · TRABALHO #2`...).
 */
export function buildBatchScaleCityLayout(
  snapshot: BatchScaleCitySnapshot
): DistrictPlacementSummary[] {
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

  // Orçamento de contêineres LOD 0 (detalhados com robô Blender + tela 768x432) para garantir 60fps
  let detailedBudget = 8;

  return districtOrder.map((towerId) => {
    const def = TOWER_DEFINITIONS[towerId];
    const [cx, , cz] = def.position;
    const facingYaw = cx < 0 ? 0.18 : -0.18;
    const items = buckets[towerId];
    const maxFloorsPerStack = 8;
    const isPlanningDistrict = towerId === 'architecture_planning';

    const placed: PlacedContainerSlot[] = items.map((item, idx) => {
      const col = Math.floor(idx / maxFloorsPerStack);
      const floor = idx % maxFloorsPerStack;
      const nodeStatus = mapBatchStatusToNodeStatus(item.status);
      const isSelected = snapshot.selectedItemId === item.id;

      const offsetX = (col % 2 === 0 ? -1 : 1) * (col === 0 ? 0 : (CONTAINER_W + 3.0) * 0.5);
      const offsetZ = Math.floor(col / 2) * (CONTAINER_D + 3.6) * (cz < 0 ? -1 : 1);

      const useDetailed =
        isSelected ||
        item.status === 'running' ||
        (floor === 0 && col === 0 && detailedBudget > 0) ||
        (items.length <= 8 && detailedBudget > 0);
      if (useDetailed) detailedBudget = Math.max(0, detailedBudget - 1);

      const floorTag = isPlanningDistrict
        ? `ANDAR ${String(floor + 1).padStart(2, '0')} · PLANEJAMENTO #${item.index + 1}`
        : `ANDAR ${String(floor + 1).padStart(2, '0')} · TRABALHO #${item.index + 1}`;

      const spec: ContainerSlotSpec = {
        id: item.id,
        selectionId: item.id,
        towerId,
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
        subAgents: [
          {
            id: `${item.id}_sub`,
            selectionId: item.id,
            label: isPlanningDistrict ? 'Sub-Arquiteto' : 'Sub-Worker',
            engine: item.pillar || 'Batch AI',
            status: nodeStatus,
            runsCount: 1,
            roleTag: isPlanningDistrict ? 'PLN' : 'JOB',
          },
        ],
        artifacts:
          item.status === 'done'
            ? [
                {
                  id: `${item.id}_art`,
                  selectionId: item.id,
                  label: isPlanningDistrict
                    ? `Plano #${item.index + 1}`
                    : `Entrega #${item.index + 1}`,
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
        position: [cx + offsetX, 0.25 + floor * CONTAINER_STACK_STEP_Y, cz + offsetZ],
        rotationY: facingYaw,
        floorIndex: floor,
        columnIndex: col,
        useDetailedLod: useDetailed,
      };
    });

    const maxFloorCount = placed.reduce((acc, p) => Math.max(acc, p.floorIndex + 1), 1);

    return {
      towerId,
      slots: placed,
      maxHeight: 0.25 + maxFloorCount * CONTAINER_STACK_STEP_Y,
      activeStatus: resolveAggregateStatus(placed.map((p) => p.spec)),
    };
  });
}
