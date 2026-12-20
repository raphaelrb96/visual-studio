import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';

export const dynamic = 'force-dynamic';

const SETTINGS_DOC = 'platform_config/global_settings';

export interface GlobalAdminSettings {
  usdToBrlRate: number;
  brlVarianceMargin: number;
  defaultSignupCredits: number;
  maxBrandsPerFreeUser: number;
  defaultGeminiModel: string;
  defaultTtsVoice: string;
  renderTimeoutSec: number;
  studioAppUrl: string;
}

const DEFAULT_SETTINGS: GlobalAdminSettings = {
  usdToBrlRate: 5.85,
  brlVarianceMargin: 0.3,
  defaultSignupCredits: 50,
  maxBrandsPerFreeUser: 1,
  defaultGeminiModel: 'gemini-2.5-flash',
  defaultTtsVoice: 'pt-BR-AntonioNeural',
  renderTimeoutSec: 180,
  studioAppUrl: process.env.STUDIO_APP_URL || 'http://localhost:3000',
};

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const snap = await adminDb.doc(SETTINGS_DOC).get();
    const data = snap.exists ? snap.data() || {} : {};
    return NextResponse.json({
      settings: { ...DEFAULT_SETTINGS, ...data },
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load global settings' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as Partial<GlobalAdminSettings>;

    const ref = adminDb.doc(SETTINGS_DOC);
    const prevSnap = await ref.get();
    const prev = prevSnap.exists ? prevSnap.data() || {} : {};

    const nextSettings: GlobalAdminSettings = {
      usdToBrlRate: Number(body.usdToBrlRate ?? DEFAULT_SETTINGS.usdToBrlRate),
      brlVarianceMargin: Number(body.brlVarianceMargin ?? DEFAULT_SETTINGS.brlVarianceMargin),
      defaultSignupCredits: Number(body.defaultSignupCredits ?? DEFAULT_SETTINGS.defaultSignupCredits),
      maxBrandsPerFreeUser: Number(body.maxBrandsPerFreeUser ?? DEFAULT_SETTINGS.maxBrandsPerFreeUser),
      defaultGeminiModel: String(body.defaultGeminiModel || DEFAULT_SETTINGS.defaultGeminiModel),
      defaultTtsVoice: String(body.defaultTtsVoice || DEFAULT_SETTINGS.defaultTtsVoice),
      renderTimeoutSec: Number(body.renderTimeoutSec ?? DEFAULT_SETTINGS.renderTimeoutSec),
      studioAppUrl: String(body.studioAppUrl || DEFAULT_SETTINGS.studioAppUrl),
    };

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'global_settings',
        entityId: 'global_settings',
        action: 'update',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: prev,
        after: nextSettings as unknown as Record<string, unknown>,
        idempotencyKey: `global_settings:${Date.now()}`,
        reason: 'Configurações globais da plataforma atualizadas pelo Admin',
      },
      (tx) => {
        tx.set(
          ref,
          {
            ...nextSettings,
            updatedByAdminUid: session.uid,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    );

    return NextResponse.json({ ok: true, settings: nextSettings });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to save global settings' }, { status: 500 });
  }
}
