/**
 * Resolvedor Central de Configurações Globais & Roteamento de IA (Fonte Única da Verdade)
 *
 * Hierarquia de resolução em 3 camadas:
 *   1. Firestore (`platform_config/global_settings`) editado no ADM (`/admin/settings`)
 *   2. Variáveis de ambiente (`.env.local` / Cloud Run env)
 *   3. Padrões seguros open-source (`DEFAULT_AI_ROUTING_CONFIG`)
 *
 * Mantém cache em memória de 15 segundos com invalidação instantânea ao salvar no ADM.
 */

import { adminDb } from '@/app/lib/firebase-admin';
import {
  DEFAULT_AI_ROUTING_CONFIG,
  getCuratedModelById,
} from '@/lib/ai/curated-models-catalog';
import { DEFAULT_GEMINI_API_MODEL } from '@/lib/server/gemini-interactions';
import type {
  AiFunctionCategory,
  GlobalAdminSettings,
  GlobalAiRoutingConfig,
  GlobalInfraEndpointsConfig,
} from '@/types/platform-ai-config';

export const GLOBAL_SETTINGS_DOC = 'platform_config/global_settings';

const CACHE_TTL_MS = 15_000;
let settingsCache: { data: GlobalAdminSettings; expiresAt: number } | null = null;

export function invalidatePlatformSettingsCache(): void {
  settingsCache = null;
}

export function buildEnvFallbackEndpoints(): GlobalInfraEndpointsConfig {
  const mediaUrl = (
    process.env.AI_MEDIA_WORKER_URL ||
    process.env.AI_GPU_WORKER_URL ||
    ''
  ).replace(/\/$/, '');
  const directLlm = (process.env.OSS_LLM_BASE_URL || '').replace(/\/$/, '');
  const ossLlmBaseUrl = directLlm || (mediaUrl ? `${mediaUrl}/v1` : '');
  const renderWorkerUrl = (process.env.RENDER_WORKER_URL || '').replace(/\/$/, '');
  const studioAppUrl = (process.env.STUDIO_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  const localAudioWorkerUrl = (process.env.LOCAL_AUDIO_WORKER_URL || '').replace(/\/$/, '');

  const isCloudRunLlm = ossLlmBaseUrl.includes('.run.app');
  const activePreset = ossLlmBaseUrl
    ? isCloudRunLlm
      ? 'cloud_run_gpu'
      : 'ubuntu_selfhosted'
    : 'cloud_run_gpu';

  return {
    activePreset,
    ossLlmBaseUrl,
    mediaWorkerUrl: mediaUrl,
    renderWorkerUrl,
    studioAppUrl,
    localAudioWorkerUrl,
  };
}

export function buildDefaultGlobalSettings(): GlobalAdminSettings {
  const infraEndpoints = buildEnvFallbackEndpoints();
  return {
    usdToBrlRate: 5.85,
    brlVarianceMargin: 0.3,
    defaultSignupCredits: 50,
    maxBrandsPerFreeUser: 1,
    defaultGeminiModel: DEFAULT_GEMINI_API_MODEL,
    defaultTtsVoice: 'pt-BR-AntonioNeural',
    renderTimeoutSec: 180,
    studioAppUrl: infraEndpoints.studioAppUrl,
    aiRouting: {
      text: {
        defaultModelId: process.env.OSS_LLM_MODEL || DEFAULT_AI_ROUTING_CONFIG.text.defaultModelId,
        fallbackModelId: DEFAULT_AI_ROUTING_CONFIG.text.fallbackModelId,
      },
      code: { ...DEFAULT_AI_ROUTING_CONFIG.code },
      image: {
        defaultModelId:
          process.env.DEFAULT_OSS_IMAGE_MODEL ||
          process.env.V1_FAST_IMAGE_MODEL ||
          DEFAULT_AI_ROUTING_CONFIG.image.defaultModelId,
        fallbackModelId: DEFAULT_AI_ROUTING_CONFIG.image.fallbackModelId,
      },
      video: { ...DEFAULT_AI_ROUTING_CONFIG.video },
      transcription: { ...DEFAULT_AI_ROUTING_CONFIG.transcription },
      live_realtime: { ...DEFAULT_AI_ROUTING_CONFIG.live_realtime },
      lipsync: { ...DEFAULT_AI_ROUTING_CONFIG.lipsync },
      faceswap: { ...DEFAULT_AI_ROUTING_CONFIG.faceswap },
      tts: { ...DEFAULT_AI_ROUTING_CONFIG.tts },
    },
    infraEndpoints,
    disabledModelIds: [],
  };
}

function mergeAiRouting(
  defaults: GlobalAiRoutingConfig,
  raw: unknown
): GlobalAiRoutingConfig {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const result = {} as GlobalAiRoutingConfig;
  const categories = Object.keys(defaults) as AiFunctionCategory[];
  for (const cat of categories) {
    const def = defaults[cat];
    const item = src[cat] && typeof src[cat] === 'object' ? (src[cat] as Record<string, unknown>) : {};
    result[cat] = {
      defaultModelId:
        typeof item.defaultModelId === 'string' && item.defaultModelId.trim()
          ? item.defaultModelId.trim()
          : def.defaultModelId,
      fallbackModelId:
        typeof item.fallbackModelId === 'string' && item.fallbackModelId.trim()
          ? item.fallbackModelId.trim()
          : def.fallbackModelId,
      ...(Array.isArray(item.enabledModelIds)
        ? {
            enabledModelIds: item.enabledModelIds
              .map((v) => String(v || '').trim())
              .filter(Boolean),
          }
        : {}),
    };
  }
  return result;
}

function mergeInfraEndpoints(
  defaults: GlobalInfraEndpointsConfig,
  raw: unknown,
  legacyStudioAppUrl?: unknown
): GlobalInfraEndpointsConfig {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const cleanUrl = (val: unknown, fallback: string) => {
    if (typeof val === 'string' && val.trim()) {
      return val.trim().replace(/\/$/, '');
    }
    return fallback;
  };
  const presetRaw = String(src.activePreset || defaults.activePreset);
  const activePreset =
    presetRaw === 'ubuntu_selfhosted' ||
    presetRaw === 'cloud_run_gpu' ||
    presetRaw === 'hybrid_ubuntu_gpu' ||
    presetRaw === 'custom'
      ? presetRaw
      : defaults.activePreset;

  return {
    activePreset,
    ossLlmBaseUrl: cleanUrl(src.ossLlmBaseUrl, defaults.ossLlmBaseUrl),
    mediaWorkerUrl: cleanUrl(src.mediaWorkerUrl, defaults.mediaWorkerUrl),
    renderWorkerUrl: cleanUrl(src.renderWorkerUrl, defaults.renderWorkerUrl),
    studioAppUrl: cleanUrl(
      src.studioAppUrl,
      typeof legacyStudioAppUrl === 'string' && legacyStudioAppUrl.trim()
        ? legacyStudioAppUrl.trim().replace(/\/$/, '')
        : defaults.studioAppUrl
    ),
    localAudioWorkerUrl: cleanUrl(src.localAudioWorkerUrl, defaults.localAudioWorkerUrl || ''),
  };
}

export function normalizeGlobalSettings(raw: Record<string, unknown> | null | undefined): GlobalAdminSettings {
  const defaults = buildDefaultGlobalSettings();
  const src = raw || {};
  const infraEndpoints = mergeInfraEndpoints(
    defaults.infraEndpoints,
    src.infraEndpoints,
    src.studioAppUrl
  );
  return {
    usdToBrlRate: Number(src.usdToBrlRate ?? defaults.usdToBrlRate) || defaults.usdToBrlRate,
    brlVarianceMargin: Number(src.brlVarianceMargin ?? defaults.brlVarianceMargin),
    defaultSignupCredits: Number(src.defaultSignupCredits ?? defaults.defaultSignupCredits),
    maxBrandsPerFreeUser: Number(src.maxBrandsPerFreeUser ?? defaults.maxBrandsPerFreeUser),
    defaultGeminiModel:
      typeof src.defaultGeminiModel === 'string' && src.defaultGeminiModel.trim()
        ? src.defaultGeminiModel.trim()
        : defaults.defaultGeminiModel,
    defaultTtsVoice:
      typeof src.defaultTtsVoice === 'string' && src.defaultTtsVoice.trim()
        ? src.defaultTtsVoice.trim()
        : defaults.defaultTtsVoice,
    renderTimeoutSec: Number(src.renderTimeoutSec ?? defaults.renderTimeoutSec) || defaults.renderTimeoutSec,
    studioAppUrl: infraEndpoints.studioAppUrl,
    aiRouting: mergeAiRouting(defaults.aiRouting, src.aiRouting),
    infraEndpoints,
    disabledModelIds: Array.isArray(src.disabledModelIds)
      ? src.disabledModelIds.map((v) => String(v || '').trim()).filter(Boolean)
      : [],
  };
}

/**
 * Lê as configurações globais mesclando Firestore (`platform_config/global_settings`) -> `.env` -> Defaults.
 * Cache em memória de 15s para zero latência no runtime.
 */
export async function getPlatformGlobalSettings(
  forceRefresh = false
): Promise<GlobalAdminSettings> {
  const now = Date.now();
  if (!forceRefresh && settingsCache && settingsCache.expiresAt > now) {
    return settingsCache.data;
  }

  try {
    const snap = await adminDb.doc(GLOBAL_SETTINGS_DOC).get();
    const raw = snap.exists ? ((snap.data() || {}) as Record<string, unknown>) : null;
    const normalized = normalizeGlobalSettings(raw);
    settingsCache = { data: normalized, expiresAt: now + CACHE_TTL_MS };
    return normalized;
  } catch {
    return buildDefaultGlobalSettings();
  }
}

/**
 * Retorna o nome de modelo efetivo (runtimeModelName ou id) para uma das 9 funções de IA.
 */
export async function getDefaultModelForFunction(
  category: AiFunctionCategory,
  forceRefresh = false
): Promise<{ modelId: string; runtimeModelName: string; fallbackModelId: string }> {
  const settings = await getPlatformGlobalSettings(forceRefresh);
  const route = settings.aiRouting[category];
  const spec = getCuratedModelById(route.defaultModelId);
  return {
    modelId: route.defaultModelId,
    runtimeModelName: spec?.runtimeModelName || route.defaultModelId,
    fallbackModelId: route.fallbackModelId,
  };
}

export async function getEffectiveWorkerEndpoints(
  forceRefresh = false
): Promise<GlobalInfraEndpointsConfig> {
  const settings = await getPlatformGlobalSettings(forceRefresh);
  return settings.infraEndpoints;
}
