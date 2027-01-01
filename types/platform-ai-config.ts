/**
 * Contratos de Tipagem — Central Global de Variáveis de Ambiente e Motores de IA
 * Fonte Única da Verdade para as 9 funções de IA e endpoints de infraestrutura da plataforma.
 */

export type AiFunctionCategory =
  | 'text'
  | 'code'
  | 'image'
  | 'video'
  | 'transcription'
  | 'live_realtime'
  | 'lipsync'
  | 'faceswap'
  | 'tts';

export type AiModelHostTarget =
  | 'ubuntu_selfhosted'
  | 'cloud_run_gpu'
  | 'edge_mobile'
  | 'external_api';

export type AiModelRuntimeStatus =
  | 'ready_now'
  | 'ready_on_ubuntu'
  | 'worker_setup_required'
  | 'api_key_required';

export interface CuratedAiModelSpec {
  id: string;
  displayName: string;
  category: AiFunctionCategory;
  /** Provedor canônico usado pelo roteador (`self_hosted_oss` para Open-Source local/GPU, `gemini` só para BYOK opcional) */
  provider: 'self_hosted_oss' | 'gemini' | 'vturbo_core';
  hostTarget: AiModelHostTarget;
  license: string;
  requiresApiKey: boolean;
  runtimeStatus: AiModelRuntimeStatus;
  minRamGb: number;
  minVramGb: number;
  speedTier: 'ultra-fast' | 'fast' | 'balanced' | 'deep';
  qualityTier: 'standard' | 'high' | 'flagship';
  costLabel: string;
  recommendedFor: string;
  supportsJsonSchema?: boolean;
  supportsMultimodal?: boolean;
  supportsAlphaRgba?: boolean;
  /** Nome técnico no Ollama/worker quando difere do id */
  runtimeModelName?: string;
}

export interface AiFunctionRouteConfig {
  defaultModelId: string;
  fallbackModelId: string;
  enabledModelIds?: string[];
}

export type GlobalAiRoutingConfig = Record<AiFunctionCategory, AiFunctionRouteConfig>;

export type InfraPresetId =
  | 'ubuntu_selfhosted'
  | 'cloud_run_gpu'
  | 'hybrid_ubuntu_gpu'
  | 'custom';

export interface GlobalInfraEndpointsConfig {
  activePreset: InfraPresetId;
  /** URL OpenAI-compatível do motor LLM (ex.: https://llm.seudominio.com/v1 ou Cloud Run ai-llm-worker/v1) */
  ossLlmBaseUrl: string;
  /** URL do worker de mídia GPU (imagem, vídeo, lipsync, faceswap, xtts) */
  mediaWorkerUrl: string;
  /** URL do worker de renderização MP4 (Playwright + FFmpeg -14 LUFS) */
  renderWorkerUrl: string;
  /** URL interna do app Next.js usada pelo render-worker (/stage-render) */
  studioAppUrl: string;
  /** URL opcional do serviço de transcrição / live local (ex.: faster-whisper no Dell Ubuntu) */
  localAudioWorkerUrl?: string;
}

export interface GlobalAdminSettings {
  // Economia & Limites (preservados e retrocompatíveis)
  usdToBrlRate: number;
  brlVarianceMargin: number;
  defaultSignupCredits: number;
  maxBrandsPerFreeUser: number;
  // Campos legados preservados para 100% retrocompatibilidade
  defaultGeminiModel: string;
  defaultTtsVoice: string;
  renderTimeoutSec: number;
  studioAppUrl: string;
  // Nova Central Global v14.0 — Roteamento por Função (9 funções) + Infraestrutura Dinâmica
  aiRouting: GlobalAiRoutingConfig;
  infraEndpoints: GlobalInfraEndpointsConfig;
  /** IDs desativados explicitamente pelo ADM para ocultar dos dropdowns do usuário */
  disabledModelIds: string[];
}

export interface AiFunctionCategoryMeta {
  id: AiFunctionCategory;
  label: string;
  shortLabel: string;
  description: string;
  learningNote: string;
}
