import type { CompiledPromptMetadata } from '@/types/prompt-schemas';

export type AiProvider = 'gemini' | 'openai' | 'anthropic' | 'self_hosted_oss' | 'vturbo_core' | (string & {});

export type AiProviderProfile = 'gemini_platform' | 'gemini_byok' | 'self_hosted_oss' | 'vturbo_core';

export interface AiGpuUsage {
  gpuModel: 'nvidia-l4' | 'nvidia-a100' | (string & {});
  gpuSeconds: number;
  workerStage?: 'tts_audio' | 'generating_assets' | 'lipsync' | 'llm_planning' | 'llm_enrichment' | 'other';
  workerService?: 'ai-llm-worker' | 'ai-media-worker' | 'ai-gpu-worker' | (string & {});
  concurrencyFactor?: number;
  cacheHit?: boolean;
  prefixCachedTokens?: number;
}

export type AiWorkTopic =
  | 'conversations'
  | 'documents'
  | 'image'
  | 'video'
  | 'audio'
  | 'other';

export type AiActivityCategory =
  | 'video'
  | 'image'
  | 'products'
  | 'seo'
  | 'text'
  | 'search'
  | 'embedding'
  | 'other';

export type AiExecutionMode = 'standard' | 'flex' | 'batch' | 'live';

export interface AiTokenUsage {
  input: number;
  output: number;
  thinking: number;
  cached: number;
  total: number;
}

export interface AiMediaUsage {
  imagesCount?: number;
  videoSeconds?: number;
  searchQueriesCount?: number;
}

export interface AiUsageLog {
  id?: string;
  createdAt?: unknown;
  timestampIso: string;
  provider: AiProvider;
  model: string;
  category: AiActivityCategory;
  feature: string;
  mode: AiExecutionMode;
  status: 'success' | 'error';
  latencyMs: number;
  tokens: AiTokenUsage;
  media?: AiMediaUsage;
  gpu?: AiGpuUsage;
  costUsd: number;
  exchangeRateBrl: number;
  costBrl: number;
  inputSummary: string;
  outputSummary: string;
  inputPayload?: Record<string, unknown>;
  outputPayload?: Record<string, unknown>;
  errorMessage?: string;
  triggeredBy?: string;
  promptMetadata?: CompiledPromptMetadata;
}

export interface AiModelPricing {
  id: string; // "<provider>:<model>"
  provider: AiProvider;
  model: string;
  displayName: string;
  workTopic?: AiWorkTopic;
  generatableTypes?: AiWorkTopic[];
  description: string;
  speedRating: 'ultra-fast' | 'fast' | 'balanced' | 'deep-reasoning';
  qualityRating: 'standard' | 'high' | 'flagship';
  contextWindowTokens: number;
  rateLimits?: {
    rpm?: number;
    tpm?: number;
  };
  pricing: {
    inputPer1MUsd: number;
    outputPer1MUsd: number;
    thinkingPer1MUsd?: number;
    cachedInputPer1MUsd?: number;
    imagePerUnitUsd?: number;
    videoPerSecondUsd?: number;
    searchPerQueryUsd?: number;
  };
  supportsFlex50PercentOff?: boolean;
  isActive: boolean;
}

export interface AiIntegrationsConfig {
  enabledProviders?: AiProvider[];
  defaultModels?: Partial<Record<AiProvider, Partial<Record<AiWorkTopic, string>>>>;
  exchangeRateBrl?: number;
}
