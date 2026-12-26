import crypto from 'node:crypto';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { constantTimeSecretMatch } from '@/lib/server/url-safety';

export interface ApiKeyContext {
  keyId: string;
  ownerUid: string;
  tier: 'internal' | 'pro' | 'enterprise';
  scopes: string[];
}

export class PublicApiAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'PublicApiAuthError';
    this.status = status;
  }
}

export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const apiKeyRateWindow = new Map<string, number[]>();
const lastUsedTouchCache = new Map<string, number>();

export function resetApiKeyRateLimits(): void {
  apiKeyRateWindow.clear();
  lastUsedTouchCache.clear();
}

export function hasRequiredApiScope(scopes: string[], requiredScope?: string): boolean {
  if (!requiredScope) return true;
  if (scopes.includes('*')) return true;
  if (scopes.includes(requiredScope)) return true;
  const ns = requiredScope.split(':')[0];
  if (ns && scopes.includes(`${ns}:*`)) return true;
  return false;
}

export function checkApiKeyRateLimit(
  keyId: string,
  tier: ApiKeyContext['tier'],
  customLimitPerMinute?: number
): { allowed: boolean; limit: number; remaining: number; resetInSec: number } {
  const defaultLimit =
    tier === 'internal'
      ? 1000
      : tier === 'enterprise'
        ? Number(process.env.API_V1_RPM_ENTERPRISE || 120)
        : Number(process.env.API_V1_RPM_PRO || 30);
  const limit = Math.max(1, Number(customLimitPerMinute || defaultLimit));
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;

  const timestamps = (apiKeyRateWindow.get(keyId) || []).filter((ts) => ts > cutoff);
  if (timestamps.length >= limit) {
    apiKeyRateWindow.set(keyId, timestamps);
    const oldest = timestamps[0] || now;
    const resetInSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    return { allowed: false, limit, remaining: 0, resetInSec };
  }

  timestamps.push(now);
  apiKeyRateWindow.set(keyId, timestamps);
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - timestamps.length),
    resetInSec: 60,
  };
}

async function checkDistributedRateLimitBestEffort(
  keyId: string,
  limit: number
): Promise<{ enforced: boolean; allowed: boolean; resetInSec: number }> {
  try {
    if (typeof adminDb?.collection !== 'function' || typeof adminDb?.runTransaction !== 'function') {
      return { enforced: false, allowed: true, resetInSec: 60 };
    }
    const minuteBucket = Math.floor(Date.now() / RATE_LIMIT_WINDOW_MS);
    const docId = `${keyId}_${minuteBucket}`;
    const ref = adminDb.collection('api_key_rate_limits').doc(docId);
    if (typeof ref?.get !== 'function') {
      return { enforced: false, allowed: true, resetInSec: 60 };
    }
    let allowed = true;
    await adminDb.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const count = snap.exists ? Number(snap.data()?.count || 0) : 0;
      if (count >= limit) {
        allowed = false;
        return;
      }
      tx.set(
        ref,
        {
          keyId,
          minuteBucket,
          count: count + 1,
          expiresAt: new Date((minuteBucket + 2) * RATE_LIMIT_WINDOW_MS).toISOString(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    });
    const resetInSec = Math.max(1, Math.ceil(((minuteBucket + 1) * RATE_LIMIT_WINDOW_MS - Date.now()) / 1000));
    return { enforced: true, allowed, resetInSec };
  } catch {
    return { enforced: false, allowed: true, resetInSec: 60 };
  }
}

/**
 * Valida chaves de API externas/internas via `Authorization: Bearer vt_live_...` ou `x-api-key`.
 * Suporta também `x-worker-secret` para chamadas internas de serviço-a-serviço.
 */
export async function requirePublicApiKey(
  request: Request,
  options?: { requiredScope?: string }
): Promise<ApiKeyContext> {
  const authHeader = request.headers.get('authorization') || '';
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const rawKey = bearer || (request.headers.get('x-api-key') || '').trim();
  const workerSecret = (request.headers.get('x-worker-secret') || '').trim();

  if (
    process.env.WORKER_SHARED_SECRET &&
    workerSecret &&
    constantTimeSecretMatch(workerSecret, process.env.WORKER_SHARED_SECRET)
  ) {
    return {
      keyId: 'internal_worker',
      ownerUid: 'platform',
      tier: 'internal',
      scopes: ['*'],
    };
  }

  if (!rawKey) {
    throw new PublicApiAuthError(
      'API Key ausente. Envie Authorization: Bearer vt_live_... ou header x-api-key.',
      401
    );
  }

  const keyHash = hashApiKey(rawKey);
  const snap = await adminDb
    .collection('api_keys')
    .where('keyHash', '==', keyHash)
    .where('isActive', '==', true)
    .limit(1)
    .get();

  if (snap.empty) {
    throw new PublicApiAuthError('API Key inválida ou revogada.', 401);
  }

  const doc = snap.docs[0];
  const data = doc.data() || {};
  const tier = (data.tier as ApiKeyContext['tier']) || 'pro';
  const scopes = Array.isArray(data.scopes) ? (data.scopes as string[]) : ['*'];

  if (options?.requiredScope && !hasRequiredApiScope(scopes, options.requiredScope)) {
    throw new PublicApiAuthError(
      `Escopo insuficiente na API Key: requer '${options.requiredScope}'.`,
      403
    );
  }

  const customRpm =
    typeof data.rateLimitPerMinute === 'number' ? data.rateLimitPerMinute : undefined;
  const rl = checkApiKeyRateLimit(doc.id, tier, customRpm);
  if (!rl.allowed) {
    throw new PublicApiAuthError(
      `Limite de requisições excedido (${rl.limit}/min). Tente novamente em ${rl.resetInSec}s.`,
      429
    );
  }

  const distRl = await checkDistributedRateLimitBestEffort(doc.id, rl.limit);
  if (distRl.enforced && !distRl.allowed) {
    throw new PublicApiAuthError(
      `Limite de requisições excedido (${rl.limit}/min). Tente novamente em ${distRl.resetInSec}s.`,
      429
    );
  }

  const nowMs = Date.now();
  const lastTouch = lastUsedTouchCache.get(doc.id) || 0;
  if (nowMs - lastTouch > 60_000 && doc.ref && typeof doc.ref.update === 'function') {
    lastUsedTouchCache.set(doc.id, nowMs);
    void doc.ref
      .update({ lastUsedAtIso: new Date(nowMs).toISOString() })
      .catch(() => {});
  }

  return {
    keyId: doc.id,
    ownerUid: String(data.ownerUid || ''),
    tier,
    scopes,
  };
}
