import { NextResponse } from 'next/server';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';
import { invalidateAiKeyCache } from '@/lib/admin/ai-integrations';
import {
  decryptVaultSecret,
  maskVaultSecret,
  readVaultRaw,
  saveVaultEntry,
  type IntegrationId,
} from '@/lib/admin/integrations-vault';

export const dynamic = 'force-dynamic';

const ENV_MAP: Partial<Record<IntegrationId, string>> = {
  gemini: 'GEMINI_API_KEY',
  openai: 'OPENAI_API_KEY',
  anthropic: 'ANTHROPIC_API_KEY',
  media_ai: 'MEDIA_AI_API_KEY',
  stock_media: 'PEXELS_API_KEY',
  payment_gateway: 'STRIPE_SECRET_KEY',
};

const ALL_IDS: IntegrationId[] = [
  'gemini',
  'openai',
  'anthropic',
  'media_ai',
  'firebase_firestore',
  'firebase_storage',
  'edge_tts',
  'ffmpeg_runtime',
  'render_engine',
  'iconify_cc0',
  'archive_org',
  'stock_media',
  'payment_gateway',
  'outbound_webhooks',
];

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const raw = await readVaultRaw();

    const integrations = ALL_IDS.map((id) => {
      const entry = raw[id];
      const envVar = ENV_MAP[id];
      const envVal = envVar ? process.env[envVar]?.trim() || '' : '';
      const vaultPlain = entry?.secretKeyEncrypted
        ? decryptVaultSecret(entry.secretKeyEncrypted)
        : '';
      const effective = vaultPlain && entry?.enabled !== false ? vaultPlain : envVal;
      const source = vaultPlain && entry?.enabled !== false ? 'vault' : envVal ? 'env' : 'none';

      return {
        id,
        enabled: entry?.enabled !== false,
        source,
        maskedValue: maskVaultSecret(effective),
        publicConfig: entry?.publicConfig || {},
        lastTestStatus: entry?.lastTestStatus || null,
        lastTestLatencyMs: entry?.lastTestLatencyMs ?? null,
        lastTestedAt: entry?.lastTestedAt || null,
        lastTestMessage: entry?.lastTestMessage || null,
      };
    });

    return NextResponse.json({ integrations });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load integrations' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      id: IntegrationId;
      enabled?: boolean;
      secretKey?: string;
      secondarySecret?: string;
      publicConfig?: Record<string, string | boolean | number>;
    };

    if (!body.id || !ALL_IDS.includes(body.id)) {
      return NextResponse.json({ error: 'Invalid integration id' }, { status: 400 });
    }

    await saveVaultEntry({
      id: body.id,
      enabled: body.enabled,
      secretKey: body.secretKey,
      secondarySecret: body.secondarySecret,
      publicConfig: body.publicConfig,
      updatedBy: session.uid,
    });

    if (body.id === 'gemini') {
      invalidateAiKeyCache();
    }

    await appendLedgerEntry({
      scope: 'public',
      ownerId: null,
      entityType: 'integration',
      entityId: body.id,
      action: 'update',
      actor: { id: session.uid, type: 'admin', label: session.role },
      after: {
        enabled: body.enabled,
        secretUpdated: Boolean(body.secretKey?.trim()),
      },
      idempotencyKey: `integration:${body.id}:${Date.now()}`,
      reason: `Configuração de integração ${body.id} atualizada no Cofre`,
    });

    return NextResponse.json({ ok: true, id: body.id });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to save integration' }, { status: 500 });
  }
}
