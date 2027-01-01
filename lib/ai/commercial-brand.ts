/**
 * Camada Comercial White-Label — Video Turbo Core
 *
 * Regra oficial:
 * - Para o usuário final (telas do front-end em /create, /planning, /engine, /video-editor),
 *   exibimos SEMPRE um nome comercial único da plataforma ("vTurbo Core"), sem expor
 *   nomes de modelos open-source internos (Qwen, Gemma, SDXL, Whisper) nem infraestrutura
 *   ("local", "Dell", "Ubuntu", "Nuvem GPU").
 * - No back-end e no painel ADM (/admin/settings, /admin/ia, aiUsageLogs), cada alias comercial
 *   é resolvido dinamicamente para o modelo real configurado pelo ADM em
 *   `platform_config/global_settings.aiRouting`, registrando na telemetria o modelo técnico real.
 */

import type { AiFunctionCategory, GlobalAdminSettings } from '@/types/platform-ai-config';
import { getCuratedModelById } from '@/lib/ai/curated-models-catalog';

export const COMMERCIAL_ENGINE_NAME = 'vTurbo Core';
export const COMMERCIAL_ENGINE_BADGE = 'Motor Oficial';

export const COMMERCIAL_MODELS = {
  text: {
    id: 'vturbo-core-1.0',
    label: 'vTurbo Core 1.0',
    badge: 'Padrão',
    category: 'text' as const,
  },
  image: {
    id: 'vturbo-vision-1.0',
    label: 'vTurbo Vision 1.0',
    badge: 'HD',
    category: 'image' as const,
  },
  video: {
    id: 'vturbo-motion-1.0',
    label: 'vTurbo Motion 1.0',
    badge: 'Cinematográfico',
    category: 'video' as const,
  },
} as const;

const COMMERCIAL_ALIAS_SET = new Set<string>([
  'vturbo-core',
  'vturbo-core-1.0',
  'vturbo-vision',
  'vturbo-vision-1.0',
  'vturbo-motion',
  'vturbo-motion-1.0',
  'agent-v-beta',
  'default',
  'auto',
]);

export function isCommercialModelAlias(modelId?: string | null): boolean {
  const clean = String(modelId || '').trim().toLowerCase();
  if (!clean) return true;
  return COMMERCIAL_ALIAS_SET.has(clean);
}

/**
 * Resolve qualquer alias comercial vindo do front-end (ex.: 'vturbo-core-1.0')
 * para o nome de runtime REAL configurado no ADM (`platform_config/global_settings`).
 * Se o chamador (ex.: ADM ou teste interno) passar explicitamente um ID técnico real
 * (ex.: 'qwen3:8b', 'gemma4:12b'), preserva o modelo técnico solicitado.
 */
export function resolveCommercialModelToRuntime(params: {
  requestedModel?: string | null;
  category: AiFunctionCategory;
  globalSettings?: GlobalAdminSettings | null;
  fallbackModel?: string;
}): string {
  const { requestedModel, category, globalSettings, fallbackModel } = params;
  const raw = String(requestedModel || '').trim();

  if (raw && !isCommercialModelAlias(raw)) {
    const spec = getCuratedModelById(raw);
    return spec?.runtimeModelName || raw;
  }

  const configuredId = globalSettings?.aiRouting?.[category]?.defaultModelId;
  if (configuredId) {
    const spec = getCuratedModelById(configuredId);
    return spec?.runtimeModelName || configuredId;
  }

  if (fallbackModel) return fallbackModel;
  if (category === 'code') return 'qwen2.5-coder:7b';
  if (category === 'image') return 'dreamshaper-8-lcm';
  if (category === 'video') return 'kenburns-25d';
  if (category === 'tts') return 'edge-tts-neural';
  if (category === 'transcription') return 'faster-whisper-small';
  return 'qwen3:8b';
}
