import type {
  MicrojobExecutionNature,
  MicrojobGraphState,
  MicrojobNodeStatus,
} from '@/lib/microjobs/types';

export type TowerId =
  | 'orchestrator'
  | 'architecture_planning'
  | 'audio_soundtrack'
  | 'scenes_vfx'
  | 'inspection_finish';

export type DepartmentTowerId = Exclude<TowerId, 'orchestrator'>;

export type CityMode = 'single_job' | 'batch_scale';

export type CityQualityTier = 'high' | 'medium' | 'low';

export type RobotArchetype = 'planning' | 'ai' | 'code' | 'human';

export type ArtifactFamily =
  | 'acoustic_capsule'
  | 'data_monolith'
  | 'cinema_cartridge';

export type HologramScreenMode =
  | 'blueprint'
  | 'audio'
  | 'vfx'
  | 'audit'
  | 'batch'
  | 'orchestrator';

export type CameraPresetId = 'overview' | TowerId;

export interface DistrictDefinition {
  id: TowerId;
  name: string;
  shortName: string;
  code: string;
  description: string;
  accentHex: number;
  accentCss: string;
  /** Única exceção não-duplicável: o Orquestrador é Singleton absoluto */
  scalable: boolean;
  /** Coordenada central do bairro/praça na planta da cidade industrial (1 unidade = 1 metro) */
  position: [number, number, number];
  /** Dimensões da quadra pavimentada do bairro [larguraX, profundidadeZ] */
  lotSize: [number, number];
  /** Offset de câmera e alvo para enquadramento cinematográfico do bairro */
  cameraOffset: [number, number, number];
  cameraTargetOffset: [number, number, number];
}

/**
 * Planta Urbanística da Cidade Industrial Futurista (Escala Real: 1u = 1 metro)
 *
 * - Praça Central: Orquestrador Tony Stark (~2.4m de altura humanoide).
 * - 4 Bairros Industriais ao redor, separados por avenidas largas de asfalto (asphalt_04):
 *   cada prédio/contêiner industrial tem ~12.5m × 11.5m (~5× maior que o Orquestrador!).
 */
export const TOWER_DEFINITIONS: Record<TowerId, DistrictDefinition> = {
  orchestrator: {
    id: 'orchestrator',
    name: 'Praça do Orquestrador',
    shortName: 'Orquestrador',
    code: 'CORE-00',
    description: 'Hub Central Único (Singleton) — Robô Orquestrador comandando os 4 bairros industriais.',
    accentHex: 0xd9a01b,
    accentCss: '#e5b324',
    scalable: false,
    position: [0, 0, 0],
    lotSize: [22, 22],
    cameraOffset: [0, 4.6, 8.8],
    cameraTargetOffset: [0, 2.1, 0],
  },
  architecture_planning: {
    id: 'architecture_planning',
    name: 'Arquitetura & Planejamento',
    shortName: 'Arquitetura & Planej.',
    code: 'SETOR-01',
    description: 'Bairro de Arquitetura do Vídeo: estilo visual, roteiro, cenas e efeitos escolhidos.',
    accentHex: 0x38bdf8,
    accentCss: '#38bdf8',
    scalable: true,
    position: [-34, 0, -28],
    lotSize: [42, 32],
    cameraOffset: [16, 18, 28],
    cameraTargetOffset: [0, 5.5, 0],
  },
  audio_soundtrack: {
    id: 'audio_soundtrack',
    name: 'Áudio & Trilha Sonora',
    shortName: 'Áudio & Trilha',
    code: 'SETOR-02',
    description: 'Bairro de Síntese Vocal Neural (TTS), curadoria de trilha sonora (BGM) e checkpoint sonoro.',
    accentHex: 0xa855f7,
    accentCss: '#a855f7',
    scalable: true,
    position: [-34, 0, 28],
    lotSize: [46, 32],
    cameraOffset: [16, 18, 30],
    cameraTargetOffset: [0, 5.5, 0],
  },
  scenes_vfx: {
    id: 'scenes_vfx',
    name: 'Cenas & Efeitos Visuais',
    shortName: 'Cenas & Efeitos',
    code: 'SETOR-03',
    description: 'Bairro Industrial de GPU: modelo de cenas, geração de ativos IA, direção VFX e render farm.',
    accentHex: 0x06b6d4,
    accentCss: '#06b6d4',
    scalable: true,
    position: [34, 0, -28],
    lotSize: [46, 36],
    cameraOffset: [-16, 20, 32],
    cameraTargetOffset: [0, 6.0, 0],
  },
  inspection_finish: {
    id: 'inspection_finish',
    name: 'Inspeção & Acabamento',
    shortName: 'Inspeção & Acab.',
    code: 'SETOR-04',
    description: 'Bairro de Auditoria Determinística, polish cinematográfico, QA e masterização MP4 (-14 LUFS).',
    accentHex: 0x10b981,
    accentCss: '#10b981',
    scalable: true,
    position: [34, 0, 28],
    lotSize: [46, 36],
    cameraOffset: [-16, 20, 32],
    cameraTargetOffset: [0, 6.0, 0],
  },
};

export const ORDERED_TOWER_IDS: TowerId[] = [
  'orchestrator',
  'architecture_planning',
  'audio_soundtrack',
  'scenes_vfx',
  'inspection_finish',
];

export const STATUS_VISUAL_HEX: Record<MicrojobNodeStatus, number> = {
  done: 0x10b981,
  running: 0xe5a910,
  waiting_approval: 0x38bdf8,
  error: 0xf43f5e,
  pending: 0x475569,
  skipped: 0x334155,
};

export const STATUS_VISUAL_CSS: Record<MicrojobNodeStatus, string> = {
  done: '#10b981',
  running: '#f5b800',
  waiting_approval: '#38bdf8',
  error: '#f43f5e',
  pending: '#64748b',
  skipped: '#475569',
};

export interface PlanningSceneSummary {
  order: number;
  title: string;
  effectName: string;
  act?: string;
  durationSec?: number;
}

export interface PlanningOverviewData {
  jobId?: string;
  jobTitle: string;
  brandId?: string;
  styleId?: string;
  aspectRatio?: '9:16' | '16:9' | '1:1' | string;
  narrationBrief?: string;
  pillar?: string;
  totalScenes?: number;
  scenes?: PlanningSceneSummary[];
  effectNames?: string[];
  plannedStatus?: MicrojobNodeStatus;
}

export interface ContainerSubAgentSpec {
  id: string;
  selectionId: string;
  label: string;
  engine: string;
  status: MicrojobNodeStatus;
  runsCount: number;
  roleTag?: string;
}

export interface ContainerArtifactSpec {
  id: string;
  selectionId: string;
  label: string;
  family: ArtifactFamily;
  kind: string;
  isOfficial: boolean;
  isSelected: boolean;
}

export interface ContainerSlotSpec {
  id: string;
  selectionId: string;
  towerId: DepartmentTowerId;
  code: string;
  title: string;
  subtitle: string;
  status: MicrojobNodeStatus;
  progressPct: number;
  robotArchetype: RobotArchetype;
  screenMode: HologramScreenMode;
  accentHex: number;
  isSelected: boolean;
  isScalable: boolean;
  screenLines: string[];
  subAgents: ContainerSubAgentSpec[];
  artifacts: ContainerArtifactSpec[];
  /** Índice vertical do andar (0 no trabalho individual; 0..N-1 no modo lote/múltiplos trabalhos) */
  floorLabel?: string;
  batchId?: string;
  batchTitle?: string;
  itemIndex?: number;
  planId?: string | null;
}

export interface BatchVisualItem {
  id: string;
  batchId: string;
  batchTitle: string;
  pillar?: string;
  index: number;
  total: number;
  label: string;
  topic?: string | null;
  status: 'queued' | 'running' | 'done' | 'error' | 'cancelled';
  progressPct: number;
  currentStageLabel: string;
  planId?: string | null;
  errorMessage?: string | null;
}

export interface PickableMeta {
  selectionId: string;
  kind: 'orchestrator' | 'planning' | 'stage' | 'agent' | 'artifact' | 'batch_item';
  label: string;
  subtitle: string;
  status: MicrojobNodeStatus;
  towerId: TowerId;
  isOfficial?: boolean;
  badge?: string;
  floorLabel?: string;
  batchId?: string;
  itemIndex?: number;
  planId?: string | null;
  /** Ponto 3D exato do objeto para a ação "Focar Câmera neste Contêiner" do menu de contexto */
  worldPosition?: [number, number, number];
}

export interface ContextMenuEventPayload {
  meta: PickableMeta;
  x: number;
  y: number;
}

export interface CityTelemetryStats {
  fps: number;
  drawCalls: number;
  triangles: number;
  containerCount: number;
  qualityTier: CityQualityTier;
  assetsLoaded: boolean;
}

export interface SingleJobCitySnapshot {
  mode: 'single_job';
  graph: MicrojobGraphState;
  planning: PlanningOverviewData;
  selectedSelectionId: string;
  executionMode: 'auto' | 'manual';
}

export interface BatchScaleCitySnapshot {
  mode: 'batch_scale';
  batchTitle: string;
  items: BatchVisualItem[];
  selectedItemId: string;
  activeTowerFilter?: DepartmentTowerId | 'all';
}

export type CitySceneSnapshot = SingleJobCitySnapshot | BatchScaleCitySnapshot;

export function mapExecutionNatureToRobotArchetype(
  nature?: MicrojobExecutionNature,
  isPlanning?: boolean
): RobotArchetype {
  if (isPlanning) return 'planning';
  if (nature === 'ai') return 'ai';
  if (nature === 'human') return 'human';
  return 'code';
}

export function mapArtifactKindToFamily(kind: string): ArtifactFamily {
  if (kind === 'narration' || kind === 'bgm') {
    return 'acoustic_capsule';
  }
  if (
    kind === 'manifest' ||
    kind === 'plan_blueprint' ||
    kind === 'temp_model' ||
    kind === 'scene_code' ||
    kind === 'validation'
  ) {
    return 'data_monolith';
  }
  return 'cinema_cartridge';
}
