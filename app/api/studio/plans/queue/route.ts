import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';

export const dynamic = 'force-dynamic';

export interface PlanningQueueItem {
  index: number;
  total: number;
  label: string;
  topic?: string | null;
  status: 'queued' | 'running' | 'done' | 'error' | 'cancelled';
  progressPct: number;
  currentStageLabel: string;
  planId?: string | null;
  errorMessage?: string | null;
  startedAtIso?: string | null;
  finishedAtIso?: string | null;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const uid = searchParams.get('uid')?.trim() || '';
    const brandId = searchParams.get('brandId')?.trim() || '';
    const scope = searchParams.get('scope') === 'admin' ? 'admin' : 'user';
    const batchId = searchParams.get('batchId')?.trim() || '';

    if (batchId) {
      const docSnap = await adminDb.collection('planning_batches').doc(batchId).get();
      if (!docSnap.exists) {
        return NextResponse.json({ ok: false, error: 'Lote não encontrado.' }, { status: 404 });
      }
      return NextResponse.json({ ok: true, batch: { id: docSnap.id, ...docSnap.data() } });
    }

    let query: FirebaseFirestore.Query = adminDb
      .collection('planning_batches')
      .orderBy('createdAtMs', 'desc')
      .limit(30);

    if (scope !== 'admin' && uid) {
      query = adminDb
        .collection('planning_batches')
        .where('uid', '==', uid)
        .orderBy('createdAtMs', 'desc')
        .limit(30);
    }

    const snap = await query.get();
    let batches: Array<Record<string, unknown>> = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Record<string, unknown>),
    }));
    if (brandId && brandId !== 'ALL') {
      batches = batches.filter((b) => String(b.brandId || '') === brandId);
    }

    return NextResponse.json({ ok: true, count: batches.length, batches });
  } catch (err) {
    console.error('[GET /api/studio/plans/queue] Erro:', err);
    return NextResponse.json({ ok: false, error: 'Erro ao carregar fila de planejamento.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      uid?: string;
      brandId?: string;
      brandName?: string;
      idea?: string;
      title?: string;
      mode?: 'tests' | 'mass';
      count?: number;
      topics?: string[];
      pillars?: string[];
      basePayload?: Record<string, unknown>;
    };

    const uid = String(body.uid || '').trim();
    const brandId = String(body.brandId || '').trim();
    const idea = String(body.idea || body.title || '').trim();
    const mode = body.mode === 'mass' ? 'mass' : 'tests';
    const topics = Array.isArray(body.topics)
      ? body.topics.map((t) => String(t).trim()).filter(Boolean).slice(0, 200)
      : [];
    const count = Math.max(2, Math.min(200, topics.length > 0 ? topics.length : Number(body.count || 2)));
    const pillars = Array.isArray(body.pillars) ? body.pillars.map(String) : [];

    if (!uid || !brandId || !idea) {
      return NextResponse.json(
        { ok: false, error: 'uid, brandId e ideia são obrigatórios para criar a fila.' },
        { status: 400 }
      );
    }

    const nowMs = Date.now();
    const items: PlanningQueueItem[] = Array.from({ length: count }, (_, idx) => {
      const itemTopic = topics[idx] || null;
      return {
        index: idx + 1,
        total: count,
        label: itemTopic
          ? `#${idx + 1} · ${itemTopic.slice(0, 42)}`
          : mode === 'mass'
            ? `Vídeo ${idx + 1}/${count}`
            : `Teste ${idx + 1}/${count}`,
        topic: itemTopic,
        status: 'queued',
        progressPct: 0,
        currentStageLabel: 'Aguardando na fila...',
        planId: null,
        errorMessage: null,
        startedAtIso: null,
        finishedAtIso: null,
      };
    });

    const batchDoc = {
      uid,
      brandId,
      brandName: body.brandName || brandId,
      mode,
      title: String(body.title || idea.slice(0, 60)),
      idea,
      status: 'queued',
      totalItems: count,
      completedItems: 0,
      failedItems: 0,
      variedPillars: pillars,
      basePayload: body.basePayload || {},
      items,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    const ref = await adminDb.collection('planning_batches').add(batchDoc);
    return NextResponse.json({
      ok: true,
      batchId: ref.id,
      batch: { id: ref.id, ...batchDoc },
    });
  } catch (err) {
    console.error('[POST /api/studio/plans/queue] Erro:', err);
    return NextResponse.json({ ok: false, error: 'Erro ao criar fila de planejamento.' }, { status: 500 });
  }
}
