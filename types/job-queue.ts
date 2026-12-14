export type RenderJobStatus =
  | 'queued'
  | 'downloading_assets'
  | 'tts_audio'
  | 'compiling'
  | 'rendering'
  | 'qa_check'
  | 'done'
  | 'failed'
  | 'cancelled';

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
  priority: JobPriority;
  progress: number;
  currentStep: string;
  currentFrame?: number;
  totalFrames?: number;
  jobToken: string;
  promptText?: string;
  manifestAssets: JobManifestAsset[];
  outputUrl?: string;
  errorMessage?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  startedAt?: unknown;
  finishedAt?: unknown;
}

export interface JobLogEntry {
  id: string;
  jobId: string;
  uid: string;
  level: JobLogLevel;
  step: string;
  message: string;
  command?: string;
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
  { status: 'queued', label: 'Na Fila' },
  { status: 'downloading_assets', label: 'Baixando Assets' },
  { status: 'tts_audio', label: 'Áudio / TTS' },
  { status: 'compiling', label: 'Compilando' },
  { status: 'rendering', label: 'Renderizando' },
  { status: 'qa_check', label: 'QA Visual' },
  { status: 'done', label: 'Concluído' },
];

export const ACTIVE_JOB_STATUSES: RenderJobStatus[] = [
  'queued',
  'downloading_assets',
  'tts_audio',
  'compiling',
  'rendering',
  'qa_check',
];
