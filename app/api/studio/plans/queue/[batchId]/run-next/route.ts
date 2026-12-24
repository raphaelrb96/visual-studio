import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import type { PlanningQueueItem } from '../../route';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await context.params;
    const body = (await req.json().catch(() => ({}))) as { itemIndex?: number };

    const docRef = adminDb.collection('planning_batches').doc(batchId);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ ok: false, error: 'Lote não encontrado.' }, { status: 404 });
    }

    const data = snap.data() as Record<string, unknown>;
    const items = (Array.isArray(data.items) ? data.items : []) as PlanningQueueItem[];
    const targetIdx =
      typeof body.itemIndex === 'number'
        ? items.findIndex((i) => i.index === body.itemIndex)
        : items.findIndex((i) => i.status === 'queued');

    if (targetIdx === -1) {
      return NextResponse.json({ ok: true, done: true, batch: { id: batchId, ...data } });
    }

    const currentItem = items[targetIdx];
    const startedIso = new Date().toISOString();
    items[targetIdx] = {
      ...currentItem,
      status: 'running',
      progressPct: 25,
      currentStageLabel: 'Etapa 1 · Gerando Planejamento Geral e Cenas...',
      errorMessage: null,
      startedAtIso: startedIso,
    };

    await docRef.set(
      {
        status: 'running',
        items,
        updatedAtMs: Date.now(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    const basePayload = (data.basePayload || {}) as Record<string, unknown>;
    const variedPillars = Array.isArray(data.variedPillars) ? (data.variedPillars as string[]) : [];
    const itemTopic = currentItem.topic?.trim() || '';
    const isMass = data.mode === 'mass';
    const resolvedIdea = itemTopic || String(data.idea || '');
    const variationDirective = isMass
      ? `\n\n### PRODUÇÃO EM MASSA (${currentItem.label} · ${currentItem.index}/${currentItem.total})\n${itemTopic ? `Assunto exclusivo deste vídeo: "${itemTopic}".` : `Crie um assunto/ângulo 100% inédito dentro do tema macro "${String(data.idea || '')}" (episódio ${currentItem.index} de ${currentItem.total}, sem repetir abordagens anteriores).`}\nPilares liberados para variar: ${variedPillars.join(', ') || 'Assunto, Gancho'}. Demais parâmetros permanecem fixos conforme as preferências do lote.`
      : `\n\n### VARIAÇÃO INTENCIONAL (${currentItem.label})\nEste é o teste ${currentItem.index} de ${currentItem.total}. Varie intencionalmente os seguintes pilares: ${variedPillars.join(', ') || 'abordagem criativa e gancho'}, mantendo a identidade da marca e os demais parâmetros consistentes para comparação A/B.`;

    const origin = req.nextUrl.origin;
    const genRes = await fetch(`${origin}/api/studio/plans/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        uid: data.uid,
        brandId: data.brandId,
        title: itemTopic ? itemTopic.slice(0, 64) : `[${currentItem.label}] ${String(data.title || 'Planejamento')}`,
        idea: resolvedIdea,
        promptText: `${String(basePayload.promptText || '')}${variationDirective}`,
      }),
    });

    const genJson = await genRes.json().catch(() => ({}));
    if (genRes.ok && genJson?.planId) {
      items[targetIdx] = {
        ...items[targetIdx],
        status: 'done',
        progressPct: 100,
        currentStageLabel: 'Concluído e salvo em Planejamentos',
        planId: String(genJson.planId),
        finishedAtIso: new Date().toISOString(),
      };
    } else {
      items[targetIdx] = {
        ...items[targetIdx],
        status: 'error',
        progressPct: 0,
        currentStageLabel: 'Falha na geração',
        errorMessage: String(genJson?.error || `Erro HTTP ${genRes.status}`),
        finishedAtIso: new Date().toISOString(),
      };
    }

    const completedItems = items.filter((i) => i.status === 'done').length;
    const failedItems = items.filter((i) => i.status === 'error').length;
    const hasPending = items.some((i) => i.status === 'queued' || i.status === 'running');
    const batchStatus = hasPending
      ? 'running'
      : failedItems > 0 && completedItems > 0
        ? 'partial_error'
        : failedItems > 0
          ? 'error'
          : 'completed';

    await docRef.set(
      {
        status: batchStatus,
        completedItems,
        failedItems,
        items,
        updatedAtMs: Date.now(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return NextResponse.json({
      ok: true,
      done: !hasPending,
      processedIndex: currentItem.index,
      batch: {
        id: batchId,
        ...data,
        status: batchStatus,
        completedItems,
        failedItems,
        items,
      },
    });
  } catch (err) {
    console.error('[POST /api/studio/plans/queue/[batchId]/run-next] Erro:', err);
    return NextResponse.json({ ok: false, error: 'Erro ao processar próximo item da fila.' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ batchId: string }> }
) {
  try {
    const { batchId } = await context.params;
    const body = (await req.json()) as { action?: 'retry_item' | 'cancel_pending'; itemIndex?: number };
    const docRef = adminDb.collection('planning_batches').doc(batchId);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ ok: false, error: 'Lote não encontrado.' }, { status: 404 });
    }
    const data = snap.data() as Record<string, unknown>;
    const items = ((Array.isArray(data.items) ? data.items : []) as PlanningQueueItem[]).map((it) => {
      if (body.action === 'retry_item' && it.index === body.itemIndex) {
        return {
          ...it,
          status: 'queued' as const,
          progressPct: 0,
          currentStageLabel: 'Reenfileirado para nova tentativa...',
          errorMessage: null,
        };
      }
      if (body.action === 'cancel_pending' && it.status === 'queued') {
        return {
          ...it,
          status: 'cancelled' as const,
          currentStageLabel: 'Cancelado pelo usuário',
        };
      }
      return it;
    });

    const hasPending = items.some((i) => i.status === 'queued' || i.status === 'running');
    const nextStatus = hasPending ? 'queued' : 'completed';

    await docRef.set(
      {
        status: nextStatus,
        items,
        updatedAtMs: Date.now(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return NextResponse.json({ ok: true, batch: { id: batchId, ...data, status: nextStatus, items } });
  } catch (err) {
    console.error('[PATCH /api/studio/plans/queue/[batchId]/run-next] Erro:', err);
    return NextResponse.json({ ok: false, error: 'Erro ao atualizar fila.' }, { status: 500 });
  }
}
