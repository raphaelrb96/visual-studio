export type RenderJobStatus =
  | 'queued'
  | 'downloading_assets'
  | 'script_generation'
  | 'ai_media_generation'
  | 'public_media_search'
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
  | 'sound_approval';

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
  approvalGate?: JobApprovalGate;
  priority: JobPriority;
  progress: number;
  currentStep: string;
  currentFrame?: number;
  totalFrames?: number;
  jobToken: string;
  promptText?: string;
  manifestAssets: JobManifestAsset[];
  outputUrl?: string;
  thumbnailUrl?: string;
  storagePath?: string;
  outputFilename?: string;
  errorMessage?: string;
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
}> = [
  { status: 'queued', label: '1. Fila & Início' },
  { status: 'script_generation', label: '2. Roteiro' },
  { status: 'ai_media_generation', label: '4. Mídia IA (3+)' },
  { status: 'public_media_search', label: '5. Busca Pública' },
  { status: 'sound_search', label: '7. Buscador Sons' },
  { status: 'tts_audio', label: '9a. Voz & Mix' },
  { status: 'compiling', label: '9b. Compilação' },
  { status: 'rendering', label: '9c. Render' },
  { status: 'qa_check', label: '9d. QA & Thumb' },
  { status: 'done', label: '10. Entrega' },
];

export const ACTIVE_JOB_STATUSES: RenderJobStatus[] = [
  'queued',
  'downloading_assets',
  'script_generation',
  'ai_media_generation',
  'public_media_search',
  'sound_search',
  'awaiting_approval',
  'tts_audio',
  'compiling',
  'rendering',
  'qa_check',
];
