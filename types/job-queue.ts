export type RenderJobStatus =
  | 'queued'
  | 'downloading_assets'
  | 'script_generation'
  | 'ai_media_generation'
  | 'public_media_search'
  | 'visual_code_generation'
  | 'sound_search'
  | 'awaiting_approval'
  | 'tts_audio'
  | 'compiling'
  | 'rendering'
  | 'qa_check'
  | 'done'
  | 'failed'
  | 'cancelled';

export type ExecutionMode = 'turbo' | 'manual';

export type ApprovalStage =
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
  approvalGate?: JobApprovalGate;
  priority: JobPriority;
  progress: number;
  currentStep: string;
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
  { status: 'downloading_assets', label: '1. Referências (Loop N×)', traits: ['ai', 'scalable'] },
  { status: 'script_generation', label: '2. Roteiro + BGM + Modelo', traits: ['ai'] },
  { status: 'tts_audio', label: '3. Narração Contínua', traits: ['deterministic'] },
  { status: 'compiling', label: '4. Enriquecer Lotes (3×)', traits: ['ai', 'scalable'] },
  { status: 'public_media_search', label: '5. Validador & Mídias', traits: ['deterministic', 'scalable'] },
  { status: 'rendering', label: '6. Render Chunks (Loop)', traits: ['deterministic', 'scalable'] },
  { status: 'qa_check', label: '7. Concat & Áudio -14 LUFS', traits: ['deterministic'] },
  { status: 'done', label: '8. Thumbnail & Entrega', traits: ['deterministic'] },
];

export const ACTIVE_JOB_STATUSES: RenderJobStatus[] = [
  'queued',
  'downloading_assets',
  'script_generation',
  'ai_media_generation',
  'public_media_search',
  'visual_code_generation',
  'sound_search',
  'awaiting_approval',
  'tts_audio',
  'compiling',
  'rendering',
  'qa_check',
];
