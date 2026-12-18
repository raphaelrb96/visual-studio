import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import {
  AI_PRICING_CATALOG_COLLECTION,
  invalidateAiPricingCache,
} from '@/lib/ai-telemetry/logger';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';
import type { AiModelPricing } from '@/types/ai';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const snap = await adminDb.collection(AI_PRICING_CATALOG_COLLECTION).get();
    const models = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AiModelPricing, 'id'>),
    }));
    return NextResponse.json({ models });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load AI models' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdmin(request, ['superadmin', 'ops', 'financial_analyst']);
    const body = (await request.json()) as AiModelPricing;
    const id = body.id || `${body.provider}:${body.model}`;

    const docRef = adminDb.collection(AI_PRICING_CATALOG_COLLECTION).doc(id);
    const existing = await docRef.get();
    const before = existing.exists ? (existing.data() as Record<string, unknown>) : null;
    const payload: Omit<AiModelPricing, 'id'> = {
      provider: body.provider,
      model: body.model,
      displayName: body.displayName,
      workTopic: body.workTopic,
      generatableTypes: body.generatableTypes || [],
      description: body.description || '',
      speedRating: body.speedRating || 'fast',
      qualityRating: body.qualityRating || 'high',
      contextWindowTokens: Number(body.contextWindowTokens || 1_000_000),
      rateLimits: body.rateLimits,
      pricing: body.pricing,
      supportsFlex50PercentOff: Boolean(body.supportsFlex50PercentOff),
      isActive: body.isActive ?? true,
    };

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'ai_model_pricing',
        entityId: id,
        action: existing.exists ? 'update' : 'create',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before,
        after: payload as unknown as Record<string, unknown>,
        idempotencyKey: `ai_model:${id}:${Date.now()}`,
        reason: 'Admin updated AI pricing catalog',
      },
      (tx) => {
        tx.set(docRef, payload, { merge: true });
      }
    );

    invalidateAiPricingCache();
    return NextResponse.json({ model: { id, ...payload } });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to save AI model' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireAdmin(request, ['superadmin']);
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'Missing model id' }, { status: 400 });
    }

    const docRef = adminDb.collection(AI_PRICING_CATALOG_COLLECTION).doc(id);
    const existing = await docRef.get();

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'ai_model_pricing',
        entityId: id,
        action: 'delete',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: existing.exists ? (existing.data() as Record<string, unknown>) : null,
        after: null,
        idempotencyKey: `ai_model_del:${id}:${Date.now()}`,
        reason: 'Admin removed AI model from pricing catalog',
      },
      (tx) => {
        tx.delete(docRef);
      }
    );

    invalidateAiPricingCache();
    return NextResponse.json({ deleted: id });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to delete AI model' }, { status: 500 });
  }
}
