import admin, { adminDb } from '@/app/lib/firebase-admin';

const CONFIG_DOC_REF = () => adminDb.collection('platform_config').doc('ai_integrations');

let keyCache: { apiKey: string | null; expiresAt: number } | null = null;
const CACHE_TTL_MS = 30_000;

export function invalidateAiKeyCache(): void {
  keyCache = null;
}

export function maskApiKey(key?: string | null): string {
  if (!key || key.length < 10) return '';
  return `${key.slice(0, 6)}••••••••${key.slice(-4)}`;
}

export async function resolveGeminiApiKey(): Promise<string | null> {
  const now = Date.now();
  if (keyCache && keyCache.expiresAt > now) {
    return keyCache.apiKey;
  }

  try {
    const snap = await CONFIG_DOC_REF().get();
    if (snap.exists) {
      const data = snap.data() || {};
      const dbKey = typeof data.geminiApiKey === 'string' ? data.geminiApiKey.trim() : '';
      if (dbKey && data.geminiEnabled !== false) {
        keyCache = { apiKey: dbKey, expiresAt: now + CACHE_TTL_MS };
        return dbKey;
      }
    }
  } catch {
    // Fallback to env var if Firestore read fails
  }

  const envKey = process.env.GEMINI_API_KEY?.trim() || null;
  keyCache = { apiKey: envKey, expiresAt: now + CACHE_TTL_MS };
  return envKey;
}

export async function getAiIntegrationsStatus() {
  const snap = await CONFIG_DOC_REF().get();
  const data = snap.exists ? snap.data() || {} : {};
  const dbKey = typeof data.geminiApiKey === 'string' ? data.geminiApiKey.trim() : '';
  const envKey = process.env.GEMINI_API_KEY?.trim() || '';
  const effectiveKey = dbKey && data.geminiEnabled !== false ? dbKey : envKey;

  return {
    geminiEnabled: data.geminiEnabled !== false,
    hasDbKey: Boolean(dbKey),
    hasEnvKey: Boolean(envKey),
    source: dbKey && data.geminiEnabled !== false ? 'admin_vault' : envKey ? 'env' : 'none',
    maskedKey: maskApiKey(effectiveKey),
    lastTestStatus: (data.lastTestStatus as string) || null,
    lastTestMessage: (data.lastTestMessage as string) || null,
    lastTestedAt: (data.lastTestedAt as string) || null,
    updatedBy: (data.updatedBy as string) || null,
  };
}

export async function saveGeminiApiKey(params: {
  geminiApiKey?: string;
  geminiEnabled?: boolean;
  updatedBy: string;
}) {
  const patch: Record<string, unknown> = {
    updatedBy: params.updatedBy,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };
  if (typeof params.geminiApiKey === 'string' && params.geminiApiKey.trim()) {
    patch.geminiApiKey = params.geminiApiKey.trim();
  }
  if (typeof params.geminiEnabled === 'boolean') {
    patch.geminiEnabled = params.geminiEnabled;
  }
  await CONFIG_DOC_REF().set(patch, { merge: true });
  invalidateAiKeyCache();
}

export async function saveGeminiTestResult(status: 'ok' | 'error', message: string) {
  await CONFIG_DOC_REF().set(
    {
      lastTestStatus: status,
      lastTestMessage: message,
      lastTestedAt: new Date().toISOString(),
    },
    { merge: true }
  );
}
