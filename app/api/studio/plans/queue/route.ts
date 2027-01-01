import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import type {
  ScaleMatrixRow,
  ScaleResolvedItemVars,
  UserLockedPlanSpecs,
} from '@/lib/studio/plan-generation-client';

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
  renderJobId?: string | null;
  videoDispatchStatus?: 'idle' | 'dispatched' | 'error';
  videoDispatchError?: string | null;
  resolvedVars?: ScaleResolvedItemVars;
  errorMessage?: string | null;
  startedAtIso?: string | null;
  finishedAtIso?: string | null;
}

function stripUndefined(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(stripUndefined).filter((v) => v !== undefined);
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (!k.trim() || v === undefined) continue;
    const c = stripUndefined(v);
    if (c !== undefined) out[k] = c;
  }
  return out;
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
      mode?: 'tests' | 'mass' | 'scale';
      count?: number;
      topics?: string[];
      pillars?: string[];
      basePayload?: Record<string, unknown>;
      baseDraftSnapshot?: UserLockedPlanSpecs;
      matrixItems?: ScaleMatrixRow[];
      scaleBlueprintId?: string;
      scaleBlueprintName?: string;
      autoDispatchVideos?: boolean;
      videoExecutionMode?: 'auto' | 'manual';
    };

    const uid = String(body.uid || '').trim();
    const brandId = String(body.brandId || '').trim();
    const matrixItems = Array.isArray(body.matrixItems) ? body.matrixItems.slice(0, 200) : [];
    const idea = String(
      body.idea ||
        body.title ||
        matrixItems[0]?.topic ||
        matrixItems[0]?.resolvedVars?.theme ||
        ''
    ).trim();
    const mode = body.mode === 'scale' ? 'scale' : body.mode === 'mass' ? 'mass' : 'tests';
    const topics = Array.isArray(body.topics)
      ? body.topics.map((t) => String(t).trim()).filter(Boolean).slice(0, 200)
      : [];
    const pillars = Array.isArray(body.pillars) ? body.pillars.map(String) : [];

    if (!uid || !brandId || (!idea && matrixItems.length === 0)) {
      return NextResponse.json(
        { ok: false, error: 'uid, brandId e ideia/matriz são obrigatórios para criar a fila.' },
        { status: 400 }
      );
    }

    const nowMs = Date.now();
    let items: PlanningQueueItem[];
    if (matrixItems.length > 0) {
      const total = matrixItems.length;
      items = matrixItems.map((row, idx) => ({
        index: idx + 1,
        total,
        label: row.label || (row.topic ? `#${idx + 1} · ${row.topic.slice(0, 42)}` : `Vídeo ${idx + 1}/${total}`),
        topic: row.topic ?? row.resolvedVars?.topic ?? null,
        status: 'queued',
        progressPct: 0,
        currentStageLabel: 'Aguardando na fila...',
        planId: null,
        renderJobId: null,
        videoDispatchStatus: 'idle',
        videoDispatchError: null,
        resolvedVars: stripUndefined(row.resolvedVars) as ScaleResolvedItemVars,
        errorMessage: null,
        startedAtIso: null,
        finishedAtIso: null,
      }));
    } else {
      const count = Math.max(2, Math.min(200, topics.length > 0 ? topics.length : Number(body.count || 2)));
      items = Array.from({ length: count }, (_, idx) => {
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
          renderJobId: null,
          videoDispatchStatus: 'idle',
          videoDispatchError: null,
          errorMessage: null,
          startedAtIso: null,
          finishedAtIso: null,
        };
      });
    }

    const batchDoc = stripUndefined({
      uid,
      brandId,
      brandName: body.brandName || brandId,
      mode,
      title: String(body.title || body.scaleBlueprintName || idea.slice(0, 60) || 'Lote em Escala'),
      idea: idea || String(body.title || 'Produção em escala'),
      status: 'queued',
      totalItems: items.length,
      completedItems: 0,
      failedItems: 0,
      dispatchedVideosCount: 0,
      variedPillars: pillars,
      scaleBlueprintId: body.scaleBlueprintId || null,
      scaleBlueprintName: body.scaleBlueprintName || null,
      autoDispatchVideos: Boolean(body.autoDispatchVideos),
      videoExecutionMode: body.videoExecutionMode === 'manual' ? 'manual' : 'auto',
      basePayload: body.basePayload || {},
      baseDraftSnapshot: body.baseDraftSnapshot || {},
      items,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    }) as Record<string, unknown>;

    const ref = await adminDb.collection('planning_batches').add({
      ...batchDoc,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Atualiza telemetria da Receita de Escala Reutilizável (se vinculada)
    if (body.scaleBlueprintId) {
      await adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(brandId)
        .collection('scale_blueprints')
        .doc(body.scaleBlueprintId)
        .set(
          {
            runsCount: admin.firestore.FieldValue.increment(1),
            lastRunBatchId: ref.id,
            updatedAtMs: nowMs,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        )
        .catch(() => {});
    }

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
