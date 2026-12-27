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

export type NavigationMode = 'orbital' | 'first_person';

export interface NavigationConfig {
  mode: NavigationMode;
  /** Velocidade de caminhada em m/s (Shift = 1.85x corrida) */
  walkSpeed: number;
  /** Multiplicador de sensibilidade do olhar com o mouse */
  lookSensitivity: number;
  /** Altura dos olhos da câmera em metros no modo caminhada */
  eyeHeight: number;
  /** Campo de visão (FOV em graus) */
  fov: number;
  /** Colisão inteligente (permite passar pelas portas abertas, bloqueia mesas e paredes externas) */
  collisionsEnabled: boolean;
  /** Permite voo vertical livre com Espaço/E (subir) e Q/C (descer) */
  freeFlyVertical: boolean;
}

export const DEFAULT_NAVIGATION_CONFIG: NavigationConfig = {
  mode: 'orbital',
  walkSpeed: 16,
  lookSensitivity: 1.0,
  eyeHeight: 2.15,
  fov: 56,
  collisionsEnabled: true,
  freeFlyVertical: false,
};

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
  /** Coordenada de referência do setor radial na megaestrutura industrial (1u = 1 metro) */
  position: [number, number, number];
  /** Dimensões de referência [larguraX, profundidadeZ] */
  lotSize: [number, number];
  /** Offset de câmera e alvo para enquadramento cinematográfico do setor */
  cameraOffset: [number, number, number];
  cameraTargetOffset: [number, number, number];
}

/**
 * Setores Radiais da Megaestrutura Industrial Neural (1u = 1 metro)
 * Alinhados 1:1 com os ângulos do Fluxo 2D:
 * - Norte / Topo: Arquitetura & Inicialização (Etapas 01..02)
 * - Leste / Direita: Trilha, Modelo & Ativos IA (Etapas 03..05)
 * - Sul / Base: Enriquecimento, Validação & Render (Etapas 06..08)
 * - Oeste / Esquerda: Polish, Revisão & Entrega MP4 (Etapas 09..11)
 */
export const TOWER_DEFINITIONS: Record<TowerId, DistrictDefinition> = {
  orchestrator: {
    id: 'orchestrator',
    name: 'Núcleo Orquestrador',
    shortName: 'Núcleo Central',
    code: 'CORE-00',
    description: 'Super Cápsula Octogonal Central (Singleton) — Robô Orquestrador Supremo com 3 Telões HD, Botão Vermelho e Arsenal Laser.',
    accentHex: 0xf5b800,
    accentCss: '#f5b800',
    scalable: false,
    position: [0, 0, 0],
    lotSize: [36, 36],
    cameraOffset: [0, 12.5, 30],
    cameraTargetOffset: [0, 4.2, -2],
  },
  architecture_planning: {
    id: 'architecture_planning',
    name: 'Arquitetura & Inicialização',
    shortName: 'Inicialização & Voz',
    code: 'ALA-NORTE',
    description: 'Setor Norte do Fluxo Neural: Manifesto inicial, arquitetura do vídeo e síntese de narração.',
    accentHex: 0x38bdf8,
    accentCss: '#38bdf8',
    scalable: true,
    position: [18, 0, -68],
    lotSize: [72, 32],
    cameraOffset: [0, 32, 62],
    cameraTargetOffset: [8, 3.5, -10],
  },
  audio_soundtrack: {
    id: 'audio_soundtrack',
    name: 'Trilha & Modelo Base',
    shortName: 'Trilha & Modelo',
    code: 'ALA-NORDESTE',
    description: 'Setor Nordeste do Fluxo Neural: Curadoria de Trilha Sonora (BGM), Modelo Temporário e Checkpoint.',
    accentHex: 0xa855f7,
    accentCss: '#a855f7',
    scalable: true,
    position: [72, 0, -16],
    lotSize: [72, 32],
    cameraOffset: [46, 32, 46],
    cameraTargetOffset: [8, 3.5, -6],
  },
  scenes_vfx: {
    id: 'scenes_vfx',
    name: 'Ativos IA, Cenas & Render',
    shortName: 'Cenas & Ativos IA',
    code: 'ALA-SUL',
    description: 'Setor Sul/Sudeste do Fluxo Neural: Geração assimétrica de ativos IA, enriquecimento VFX e renderização.',
    accentHex: 0x06b6d4,
    accentCss: '#06b6d4',
    scalable: true,
    position: [14, 0, 72],
    lotSize: [86, 34],
    cameraOffset: [22, 36, 70],
    cameraTargetOffset: [4, 3.5, 8],
  },
  inspection_finish: {
    id: 'inspection_finish',
    name: 'Auditoria, Polish & MP4',
    shortName: 'Polish & Entrega',
    code: 'ALA-OESTE',
    description: 'Setor Oeste do Fluxo Neural: Validação determinística, polish cinematográfico e masterização MP4.',
    accentHex: 0x10b981,
    accentCss: '#10b981',
    scalable: true,
    position: [-72, 0, -8],
    lotSize: [72, 32],
    cameraOffset: [-48, 32, 52],
    cameraTargetOffset: [-6, 3.5, -2],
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
  /** Nível do nó na árvore neural radial: Etapa (Anel 1) ou Agente Especialista (Anel 2 assimétrico) */
  nodeTier?: 'stage' | 'specialist_agent';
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
  /** Dados reais enriquecidos para os Telões HD */
  engineLabel?: string;
  durationSec?: number;
  attempts?: number;
  summaryLog?: string;
  artifactsSummary?: string[];
  parentTaskId?: string;
  subKind?: 'branch' | 'node';
  /** Índice vertical do andar (0 no trabalho individual; 0..N-1 no modo lote) */
  floorLabel?: string;
  batchId?: string;
  batchTitle?: string;
  itemIndex?: number;
  planId?: string | null;
}

/**
 * Nó de Nível 3 na Árvore Neural 3D: Pedestal Octogonal de Artefato Digital (espelhando o octógono do Fluxo 2D)
 */
export interface StandaloneArtifactOctagonSpec {
  id: string;
  selectionId: string;
  parentTaskId?: string;
  towerId: DepartmentTowerId;
  label: string;
  subtitle: string;
  metaLine: string;
  family: ArtifactFamily;
  kind: string;
  isOfficial: boolean;
  isSelected: boolean;
  position: [number, number, number];
  rotationY: number;
}

/**
 * Conexão Sináptica Retilínea 3D no Piso da Fábrica (espelhando NeuralSynapseEdge do Fluxo 2D)
 */
export interface NeuralSynapseLink3D {
  id: string;
  from: [number, number, number];
  to: [number, number, number];
  variant: 'core' | 'agent' | 'artifact';
  colorHex: number;
  status: MicrojobNodeStatus | 'active_focus' | 'official';
  animatedPulse: boolean;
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
  kind:
    | 'orchestrator'
    | 'planning'
    | 'stage'
    | 'agent'
    | 'artifact'
    | 'batch_item'
    | 'delete_job_button'
    | 'arsenal_rack';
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
  parentTaskId?: string;
  subKind?: 'branch' | 'node';
  /** Ponto 3D exato do objeto para focar ou entrar em 1ª pessoa */
  worldPosition?: [number, number, number];
  /** Posição de entrada a pé (em frente à porta/console) no Modo Jogo 1ª Pessoa */
  walkInPosition?: [number, number, number];
  /** Ponto para onde o jogador olha ao entrar em 1ª Pessoa */
  walkInLookAt?: [number, number, number];
}

export interface OrchestratorPurgeState {
  active: boolean;
  phase:
    | 'idle'
    | 'walking_to_arsenal'
    | 'picking_weapon'
    | 'walking_to_target'
    | 'aiming'
    | 'firing'
    | 'returning_to_arsenal'
    | 'storing_weapon'
    | 'returning_to_post';
  currentTargetLabel: string;
  completedCount: number;
  totalCount: number;
}

export interface OrchestratorForgeState {
  active: boolean;
  phase:
    | 'idle'
    | 'walking_to_arsenal'
    | 'equipping_gauntlet'
    | 'walking_to_center'
    | 'casting_magic'
    | 'returning_to_arsenal'
    | 'storing_gauntlet'
    | 'returning_to_post';
  spawnedCount: number;
  movedCount: number;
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
  liveLogs?: Array<{ id: string; step: string; level: string; message: string }>;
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
