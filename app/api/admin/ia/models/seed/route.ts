import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import {
  AI_PRICING_CATALOG_COLLECTION,
  invalidateAiPricingCache,
} from '@/lib/ai-telemetry/logger';
import { GEMINI_DEFAULT_MODELS } from '@/lib/ai-telemetry/seedGeminiCatalog';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';

export async function POST(request: Request) {
  try {
    const session = await requireAdmin(request, ['superadmin', 'ops', 'financial_analyst']);
    const batch = adminDb.batch();

    for (const model of GEMINI_DEFAULT_MODELS) {
      const ref = adminDb.collection(AI_PRICING_CATALOG_COLLECTION).doc(model.id);
      batch.set(ref, model, { merge: true });
    }
    await batch.commit();

    await appendLedgerEntry({
      scope: 'public',
      ownerId: null,
      entityType: 'ai_model_pricing',
      entityId: 'seed_gemini_defaults',
      action: 'create',
      actor: { id: session.uid, type: 'admin', label: session.role },
      after: { modelsCount: GEMINI_DEFAULT_MODELS.length },
      idempotencyKey: `seed_gemini:${Date.now()}`,
      reason: 'Seed inicial de modelos Gemini no catálogo de preços',
    });

    invalidateAiPricingCache();
    return NextResponse.json({ seeded: GEMINI_DEFAULT_MODELS.length });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to seed Gemini catalog' }, { status: 500 });
  }
}
