import type { AiProviderProfile } from '@/types/ai';
import type { MicrojobGraphState } from '@/lib/microjobs/types';

export type {
  MicrojobApiRequest,
  MicrojobApiResponse,
  MicrojobExecutionResult,
  MicrojobGraphState,
  MicrojobNode,
  MicrojobNodeStatus,
  MicrojobStepCode,
  SceneEngineMode,
} from '@/lib/microjobs/types';

export type RenderJobStatus =
  | 'queued'
  | 'downloading_assets'
  | 'script_generation'
  | 'temporary_model'
  | 'checkpoint_1'
  | 'generating_assets'
  | 'enriching'
  | 'validating'
  | 'ai_media_generation'
  | 'public_media_search'
  | 'visual_code_generation'
  | 'sound_search'
  | 'awaiting_approval'
  | 'tts_audio'
  | 'compiling'
  | 'rendering'
  | 'polishing'
  | 'checkpoint_2'
  | 'mixing'
  | 'qa_check'
  | 'done'
  | 'failed'
  | 'cancelled';

export type ExecutionMode = 'turbo' | 'manual';

export type ApprovalStage =
  | 'audio_checkpoint'
  | 'final_preview_checkpoint'
  | 'script_approval'
  | 'media_approval'
  | 'blocks_approval'
  | 'scenes_approval'
  | 'sound_approval';

export interface JobBlockState {
  index: number;
  startSec: number;
  endSec: number;
  subStage: string;
  status: 'pending' | 'running' | 'done' | 'failed';
  summary?: string;
  updatedAt?: string;
}

export interface JobApprovalGate {
  stage: ApprovalStage;
  title: string;
  summary: string;
  content: string;
  decision: 'pending' | 'approved' | 'changes_requested';
  feedback?: string;
  editedContent?: string;
  updatedAt?: unknown;
}

export type JobLogLevel = 'INFO' | 'CMD' | 'WARN' | 'ERR';

export type JobPriority = 'low' | 'normal' | 'high';

export interface JobManifestAsset {
  name: string;
  storageUrl: string;
  localPath: string;
  required: boolean;
}

export interface RenderJobRecord {
  id: string;
  uid: string;
  projectId?: string;
  brandId: string;
  styleId: string;
  title: string;
  status: RenderJobStatus;
  executionMode?: ExecutionMode;
  executionEngine?: 'local' | 'cloud_api';
  providerProfile?: AiProviderProfile;
  microjobGraph?: MicrojobGraphState;
  approvalGate?: JobApprovalGate;
  priority: JobPriority;
  progress: number;
  currentStep: string;
  workflowStepNumber?: number;
  fullNarration?: string;
  narrationAudioUrl?: string;
  narrationWords?: Array<{ word: string; startSec: number; endSec: number }>;
  soundtrackRoute?: string;
  temporaryModel?: Record<string, unknown>;
  generatedCustomAssets?: Array<Record<string, unknown>>;
  polishManifest?: Record<string, unknown>;
  currentFrame?: number;
  totalFrames?: number;
  blockSizeSec?: number;
  sceneSizeSec?: number;
  totalBlocks?: number;
  currentBlock?: number;
  blocksState?: JobBlockState[];
  jobToken: string;
  promptText?: string;
  manifestAssets: JobManifestAsset[];
  outputUrl?: string;
  thumbnailUrl?: string;
  storagePath?: string;
  outputFilename?: string;
  errorMessage?: string;
  durationMs?: number;
  tokensUsed?: number;
  inputTokens?: number;
  outputTokens?: number;
  modelUsed?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  startedAt?: unknown;
  finishedAt?: unknown;
}

export type TelemetryDetails =
  | {
      type: 'ai_image_input';
      index: number;
      total: number;
      prompt: string;
      visualIntent?: string;
      localPath: string;
    }
  | {
      type: 'public_media_url';
      query: string;
      url: string;
      accepted: boolean;
      reason: string;
      localPath?: string;
    }
  | {
      type: 'favorite_audio_sync';
      totalFavorites: number;
      rolesSummary: string;
    }
  | {
      type: 'block_progress';
      blockIndex: number;
      totalBlocks: number;
      startSec: number;
      endSec: number;
      subStage: string;
      blockStatus: 'pending' | 'running' | 'done' | 'failed';
      summary?: string;
    }
  | {
      type: 'video_delivered';
      videoId: string;
      outputUrl: string;
      thumbnailUrl?: string;
      outputFilename?: string;
    };

export interface JobLogEntry {
  id: string;
  jobId: string;
  uid: string;
  level: JobLogLevel;
  step: string;
  message: string;
  command?: string;
  details?: TelemetryDetails;
  frame?: number;
  totalFrames?: number;
  timestamp?: unknown;
}

export interface UiPreferences {
  sidebarCollapsed: boolean;
  activeBrandId?: string;
  activeStyleId?: string;
  updatedAt?: unknown;
}

export const JOB_PIPELINE_STEPS: Array<{
  status: RenderJobStatus;
  label: string;
  traits?: Array<'ai' | 'scalable' | 'user_interaction' | 'deterministic'>;
}> = [
  { status: 'queued', label: '1. Inicialização & Fila', traits: ['deterministic'] },
  { status: 'tts_audio', label: '2. Síntese de Voz + Tempos', traits: ['deterministic'] },
  { status: 'temporary_model', label: '3. Trilha Sonora + Modelo Temporário', traits: ['ai'] },
  { status: 'checkpoint_1', label: '4. Checkpoint 1 · Aprovação Sonora', traits: ['user_interaction'] },
  { status: 'generating_assets', label: '5. Geração de Ativos Novos', traits: ['ai', 'scalable'] },
  { status: 'enriching', label: '6. Enriquecimento & Espaços', traits: ['ai', 'scalable'] },
  { status: 'validating', label: '7. Validação & Coleta Seletiva', traits: ['deterministic', 'scalable'] },
  { status: 'rendering', label: '8. Renderização dos Blocos', traits: ['deterministic', 'scalable'] },
  { status: 'polishing', label: '9. Check-up Final & Polish', traits: ['ai'] },
  { status: 'checkpoint_2', label: '10. Checkpoint 2 · Prévia Final', traits: ['user_interaction'] },
  { status: 'done', label: '11. Mixagem Final, Capa & Entrega', traits: ['deterministic'] },
];

export const ACTIVE_JOB_STATUSES: RenderJobStatus[] = [
  'queued',
  'downloading_assets',
  'script_generation',
  'temporary_model',
  'checkpoint_1',
  'generating_assets',
  'enriching',
  'validating',
  'ai_media_generation',
  'public_media_search',
  'visual_code_generation',
  'sound_search',
  'awaiting_approval',
  'tts_audio',
  'compiling',
  'rendering',
  'polishing',
  'checkpoint_2',
  'mixing',
  'qa_check',
];
