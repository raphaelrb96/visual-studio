import { adminDb } from '@/app/lib/firebase-admin';
import { invalidateCloudCatalogCache } from '@/lib/server/cloud-catalog-snapshot';
import { invalidateAiPricingCache } from '@/lib/ai-telemetry/logger';
import { computePrefixCacheHash } from '@/lib/prompts/universal-prompt-engine';

export interface AiEngineCacheState {
  cacheRevision: string;
  updatedAtIso: string;
  reason: string;
  promptTemplatesCount: number;
  specialistAgentsCount: number;
}

const CACHE_DOC_PATH = 'platform_config/ai_engine_cache_state';

let localCacheState: { data: AiEngineCacheState; expiresAt: number } | null = null;
const LOCAL_TTL_MS = 30_000;

/**
 * Invalida caches em memória da Matriz (catálogo Cloud-First + tabela de preços IA).
 */
export function invalidateAllMatrixCaches(): void {
  invalidateCloudCatalogCache();
  invalidateAiPricingCache();
  localCacheState = null;
}

/**
 * Incrementa a revisão de cache do motor de IA no Firestore (`platform_config/ai_engine_cache_state`),
 * sinalizando à Matriz, ao vLLM e ao container Edge (`agent-vturbo`) para sincronizar templates,
 * reconstruir FTS5 e pré-aquecer os slots de KV Cache (`~/.vturbo/kv-slots/`).
 */
export async function bumpAiEngineCacheRevision(params: {
  reason: string;
  seedText?: string;
  promptTemplatesCount?: number;
  specialistAgentsCount?: number;
}): Promise<AiEngineCacheState> {
  invalidateAllMatrixCaches();
  const updatedAtIso = new Date().toISOString();
  const cacheRevision = computePrefixCacheHash(
    `${updatedAtIso}|${params.reason}|${params.seedText || ''}`
  );
  const state: AiEngineCacheState = {
    cacheRevision,
    updatedAtIso,
    reason: params.reason,
    promptTemplatesCount: params.promptTemplatesCount ?? 30,
    specialistAgentsCount: params.specialistAgentsCount ?? 20,
  };

  try {
    await adminDb.doc(CACHE_DOC_PATH).set(state, { merge: true });
  } catch (err) {
    console.warn('[ai-engine-cache] Aviso ao persistir revisão de cache:', err);
  }

  localCacheState = { data: state, expiresAt: Date.now() + LOCAL_TTL_MS };
  return state;
}

/**
 * Lê o estado atual de cache do motor de IA (usado em `P0` e `step_1_init · Estruturar Workflow`).
 */
export async function getAiEngineCacheState(): Promise<AiEngineCacheState> {
  const now = Date.now();
  if (localCacheState && localCacheState.expiresAt > now) {
    return localCacheState.data;
  }

  try {
    const snap = await adminDb.doc(CACHE_DOC_PATH).get();
    if (snap.exists) {
      const d = (snap.data() || {}) as Partial<AiEngineCacheState>;
      const state: AiEngineCacheState = {
        cacheRevision: String(d.cacheRevision || computePrefixCacheHash('v2.1-initial')),
        updatedAtIso: String(d.updatedAtIso || new Date().toISOString()),
        reason: String(d.reason || 'synced'),
        promptTemplatesCount: Number(d.promptTemplatesCount || 30),
        specialistAgentsCount: Number(d.specialistAgentsCount || 20),
      };
      localCacheState = { data: state, expiresAt: now + LOCAL_TTL_MS };
      return state;
    }
  } catch {
    // fallback seguro
  }

  const fallback: AiEngineCacheState = {
    cacheRevision: computePrefixCacheHash('v2.1-default'),
    updatedAtIso: new Date().toISOString(),
    reason: 'default_init',
    promptTemplatesCount: 30,
    specialistAgentsCount: 20,
  };
  localCacheState = { data: fallback, expiresAt: now + LOCAL_TTL_MS };
  return fallback;
}
