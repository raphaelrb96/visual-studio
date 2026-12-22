import { adminDb } from '@/app/lib/firebase-admin';
import type { AiProviderProfile } from '@/types/ai';

export interface ResolvedProviderTarget {
  profile: AiProviderProfile;
  llmKind: 'gemini' | 'oss_openai_compat';
  apiKey?: string;
  llmBaseUrl?: string;
  llmModel: string;
  gpuWorkerUrl?: string;
  renderWorkerUrl?: string;
  workerSharedSecret?: string;
}

export class ProviderRouterError extends Error {
  status: number;
  code: string;
  constructor(message: string, code = 'PROVIDER_UNAVAILABLE', status = 400) {
    super(message);
    this.name = 'ProviderRouterError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Resolve o provedor de IA respeitando isolamento estrito Multi-Tenant:
 * - gemini_platform: apenas para ADM/Plataforma (usa env ou cofre platform_config/integrations_vault).
 * - gemini_byok: exige a chave Gemini própria do usuário em users/{uid}/secrets/integrations.
 * - self_hosted_oss: direciona LLM para Qwen3-Coder/DeepSeek-V4 e mídias para ai-gpu-worker (NVIDIA L4).
 */
export async function resolveAiProviderTarget(params: {
  profile: AiProviderProfile;
  uid: string;
  isAdmin?: boolean;
  allowOssFallback?: boolean;
}): Promise<ResolvedProviderTarget> {
  const { profile, uid, isAdmin = false, allowOssFallback = false } = params;
  const gpuWorkerUrl = (process.env.AI_GPU_WORKER_URL || '').replace(/\/$/, '');
  const renderWorkerUrl = (process.env.RENDER_WORKER_URL || '').replace(/\/$/, '');
  const workerSharedSecret = process.env.WORKER_SHARED_SECRET || '';

  if (profile === 'gemini_platform') {
    if (!isAdmin) {
      throw new ProviderRouterError(
        'Perfil gemini_platform é restrito a administradores. Configure sua própria chave em /settings ou use o motor open-source.',
        'ADMIN_ONLY_PROFILE',
        403
      );
    }
    const platformKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || '';
    if (!platformKey) {
      throw new ProviderRouterError(
        'GEMINI_API_KEY da plataforma não configurada no servidor.',
        'MISSING_PLATFORM_KEY',
        500
      );
    }
    return {
      profile: 'gemini_platform',
      llmKind: 'gemini',
      apiKey: platformKey,
      llmModel: process.env.GEMINI_DEFAULT_MODEL || 'gemini-2.5-flash',
      gpuWorkerUrl,
      renderWorkerUrl,
      workerSharedSecret,
    };
  }

  if (profile === 'gemini_byok') {
    const secretSnap = await adminDb
      .collection('users')
      .doc(uid)
      .collection('secrets')
      .doc('integrations')
      .get();
    const userKey = secretSnap.exists ? String(secretSnap.data()?.geminiApiKey || '').trim() : '';

    if (!userKey) {
      if (allowOssFallback && gpuWorkerUrl) {
        return {
          profile: 'self_hosted_oss',
          llmKind: 'oss_openai_compat',
          llmBaseUrl: process.env.OSS_LLM_BASE_URL || `${gpuWorkerUrl}/v1`,
          llmModel: process.env.OSS_LLM_MODEL || 'qwen3-coder',
          gpuWorkerUrl,
          renderWorkerUrl,
          workerSharedSecret,
        };
      }
      throw new ProviderRouterError(
        'Chave Gemini (BYOK) não configurada. Cadastre sua API Key em /settings para executar na nuvem.',
        'MISSING_USER_BYOK_KEY',
        402
      );
    }

    return {
      profile: 'gemini_byok',
      llmKind: 'gemini',
      apiKey: userKey,
      llmModel: process.env.GEMINI_DEFAULT_MODEL || 'gemini-2.5-flash',
      gpuWorkerUrl,
      renderWorkerUrl,
      workerSharedSecret,
    };
  }

  // self_hosted_oss
  return {
    profile: 'self_hosted_oss',
    llmKind: 'oss_openai_compat',
    llmBaseUrl: process.env.OSS_LLM_BASE_URL || (gpuWorkerUrl ? `${gpuWorkerUrl}/v1` : ''),
    llmModel: process.env.OSS_LLM_MODEL || 'qwen3-coder',
    gpuWorkerUrl,
    renderWorkerUrl,
    workerSharedSecret,
  };
}
