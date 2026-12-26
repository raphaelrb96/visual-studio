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

export interface TowerDefinition {
  id: TowerId;
  name: string;
  shortName: string;
  code: string;
  description: string;
  accentHex: number;
  accentCss: string;
  /** Única exceção não-duplicável: a Torre do Orquestrador é Singleton absoluto */
  scalable: boolean;
  /** Coordenada base da torre na plataforma da microcidade */
  position: [number, number, number];
  /** Posição e alvo recomendados para o preset de câmera */
  cameraOffset: [number, number, number];
  cameraTargetOffset: [number, number, number];
}

export const TOWER_DEFINITIONS: Record<TowerId, TowerDefinition> = {
  orchestrator: {
    id: 'orchestrator',
    name: 'Torre do Orquestrador',
    shortName: 'Orquestrador',
    code: 'CORE-00',
    description: 'Cidadela Central Única (Singleton) — Robô Supremo comandando toda a microcidade.',
    accentHex: 0xf5b800,
    accentCss: '#f5b800',
    scalable: false,
    position: [0, 0, -2.5],
    cameraOffset: [0, 12.5, 16.5],
    cameraTargetOffset: [0, 4.6, 0],
  },
  architecture_planning: {
    id: 'architecture_planning',
    name: 'Arquitetura & Planejamento',
    shortName: 'Arquitetura & Planej.',
    code: 'TWR-01',
    description: 'Estilo visual, roteiro, cenas planejadas, efeitos escolhidos e manifesto inicial.',
    accentHex: 0x38bdf8,
    accentCss: '#38bdf8',
    scalable: true,
    position: [-15.5, 0, -11.5],
    cameraOffset: [12.5, 9.5, 13.5],
    cameraTargetOffset: [0, 3.8, 0],
  },
  audio_soundtrack: {
    id: 'audio_soundtrack',
    name: 'Áudio & Trilha Sonora',
    shortName: 'Áudio & Trilha',
    code: 'TWR-02',
    description: 'Síntese neural de voz (TTS), curadoria de trilha sonora (BGM) e checkpoint sonoro.',
    accentHex: 0xa855f7,
    accentCss: '#a855f7',
    scalable: true,
    position: [-16.0, 0, 10.5],
    cameraOffset: [13.5, 9.8, 13.5],
    cameraTargetOffset: [0, 4.8, 0],
  },
  scenes_vfx: {
    id: 'scenes_vfx',
    name: 'Cenas & Efeitos Visuais',
    shortName: 'Cenas & Efeitos',
    code: 'TWR-03',
    description: 'Modelo temporário, geração GPU de imagens/vídeos, direção de cenas e renderização.',
    accentHex: 0x06b6d4,
    accentCss: '#06b6d4',
    scalable: true,
    position: [16.0, 0, -10.5],
    cameraOffset: [-13.5, 10.8, 14.5],
    cameraTargetOffset: [0, 5.8, 0],
  },
  inspection_finish: {
    id: 'inspection_finish',
    name: 'Inspeção & Acabamento',
    shortName: 'Inspeção & Acab.',
    code: 'TWR-04',
    description: 'Validação determinística SFX/mídias, polish cinematográfico, QA e entrega MP4 (-14 LUFS).',
    accentHex: 0x10b981,
    accentCss: '#10b981',
    scalable: true,
    position: [15.5, 0, 11.0],
    cameraOffset: [-13.0, 10.5, 14.0],
    cameraTargetOffset: [0, 5.4, 0],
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
  running: 0xf5b800,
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
  /** Metadata extra para modo lote (empilhamento massivo) */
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
  batchId?: string;
  itemIndex?: number;
  planId?: string | null;
}

export interface CityTelemetryStats {
  fps: number;
  drawCalls: number;
  triangles: number;
  containerCount: number;
  qualityTier: CityQualityTier;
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
