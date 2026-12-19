import * as crypto from 'crypto';
import admin, { adminDb } from '@/app/lib/firebase-admin';

export const INTEGRATIONS_VAULT_DOC = 'platform_config/integrations_vault';
const LEGACY_AI_DOC = 'platform_config/ai_integrations';
const ENC_PREFIX = 'enc:v1:';

export type IntegrationId =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'media_ai'
  | 'firebase_firestore'
  | 'firebase_storage'
  | 'edge_tts'
  | 'ffmpeg_runtime'
  | 'render_engine'
  | 'iconify_cc0'
  | 'archive_org'
  | 'stock_media'
  | 'payment_gateway'
  | 'outbound_webhooks';

export interface IntegrationVaultEntry {
  enabled: boolean;
  secretKeyEncrypted?: string;
  secondarySecretEncrypted?: string;
  publicConfig?: Record<string, string | boolean | number>;
  lastTestStatus?: 'ok' | 'warn' | 'error' | null;
  lastTestLatencyMs?: number | null;
  lastTestedAt?: string | null;
  lastTestMessage?: string | null;
  updatedBy?: string | null;
}

function getVaultKeyBuffer(): Buffer {
  const seed =
    process.env.ADMIN_VAULT_SECRET ||
    process.env.FIREBASE_PRIVATE_KEY ||
    'visual-studio-v12-local-dev-vault-key';
  return crypto.createHash('sha256').update(seed).digest();
}

export function encryptVaultSecret(plainText: string): string {
  const trimmed = plainText.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith(ENC_PREFIX)) return trimmed;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getVaultKeyBuffer(), iv);
  const encrypted = Buffer.concat([cipher.update(trimmed, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptVaultSecret(stored?: string | null): string {
  if (!stored) return '';
  if (!stored.startsWith(ENC_PREFIX)) return stored;
  try {
    const body = stored.slice(ENC_PREFIX.length);
    const [ivB64, tagB64, dataB64] = body.split('.');
    if (!ivB64 || !tagB64 || !dataB64) return '';
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getVaultKeyBuffer(),
      Buffer.from(ivB64, 'base64')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function maskVaultSecret(plain?: string | null): string {
  if (!plain || plain.length < 8) return plain ? '••••••••' : '';
  return `${plain.slice(0, 6)}••••••••${plain.slice(-4)}`;
}

export async function readVaultRaw(): Promise<Record<string, IntegrationVaultEntry>> {
  const [vaultSnap, legacySnap] = await Promise.all([
    adminDb.doc(INTEGRATIONS_VAULT_DOC).get(),
    adminDb.doc(LEGACY_AI_DOC).get(),
  ]);

  const data = (vaultSnap.exists ? vaultSnap.data() : {}) as Record<string, IntegrationVaultEntry>;

  // Retrocompatible fallback for legacy geminiApiKey
  if (!data.gemini?.secretKeyEncrypted && legacySnap.exists) {
    const leg = legacySnap.data() || {};
    if (typeof leg.geminiApiKey === 'string' && leg.geminiApiKey.trim()) {
      data.gemini = {
        ...(data.gemini || {}),
        enabled: leg.geminiEnabled !== false,
        secretKeyEncrypted: leg.geminiApiKey.trim(),
        lastTestStatus: (leg.lastTestStatus as 'ok' | 'error' | null) || null,
        lastTestMessage: (leg.lastTestMessage as string) || null,
        lastTestedAt: (leg.lastTestedAt as string) || null,
      };
    }
  }

  return data;
}

export async function resolveVaultSecret(
  id: IntegrationId,
  envVarName?: string
): Promise<{ secret: string | null; source: 'vault' | 'env' | 'none' }> {
  try {
    const vault = await readVaultRaw();
    const entry = vault[id];
    if (entry && entry.enabled !== false && entry.secretKeyEncrypted) {
      const dec = decryptVaultSecret(entry.secretKeyEncrypted);
      if (dec) return { secret: dec, source: 'vault' };
    }
  } catch {
    // ignore and fallback to env
  }

  if (envVarName && process.env[envVarName]?.trim()) {
    return { secret: process.env[envVarName]!.trim(), source: 'env' };
  }
  return { secret: null, source: 'none' };
}

export async function saveVaultEntry(params: {
  id: IntegrationId;
  enabled?: boolean;
  secretKey?: string;
  secondarySecret?: string;
  publicConfig?: Record<string, string | boolean | number>;
  updatedBy: string;
}) {
  const ref = adminDb.doc(INTEGRATIONS_VAULT_DOC);
  const snap = await ref.get();
  const prevAll = (snap.exists ? snap.data() : {}) as Record<string, IntegrationVaultEntry>;
  const prev = prevAll[params.id] || { enabled: true };

  const nextEntry: IntegrationVaultEntry = {
    ...prev,
    enabled: typeof params.enabled === 'boolean' ? params.enabled : prev.enabled ?? true,
    ...(params.publicConfig
      ? { publicConfig: { ...(prev.publicConfig || {}), ...params.publicConfig } }
      : {}),
    updatedBy: params.updatedBy,
  };

  if (typeof params.secretKey === 'string' && params.secretKey.trim()) {
    nextEntry.secretKeyEncrypted = encryptVaultSecret(params.secretKey.trim());
  }
  if (typeof params.secondarySecret === 'string' && params.secondarySecret.trim()) {
    nextEntry.secondarySecretEncrypted = encryptVaultSecret(params.secondarySecret.trim());
  }

  await ref.set(
    {
      [params.id]: nextEntry,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  return nextEntry;
}

export async function saveVaultTestResult(params: {
  id: IntegrationId;
  status: 'ok' | 'warn' | 'error';
  latencyMs: number;
  message: string;
}) {
  const ref = adminDb.doc(INTEGRATIONS_VAULT_DOC);
  await ref.set(
    {
      [params.id]: {
        lastTestStatus: params.status,
        lastTestLatencyMs: params.latencyMs,
        lastTestMessage: params.message,
        lastTestedAt: new Date().toISOString(),
      },
    },
    { merge: true }
  );
}
