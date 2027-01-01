import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { executeMicrojobStep } from '@/lib/server/microjobs/orchestrator';
import type { UserLockedPlanSpecs } from '@/lib/studio/plan-generation-client';
import type { AiProviderProfile } from '@/types/ai';
import type { PlanningQueueItem } from '../../route';

export const dynamic = 'force-dynamic';
export const maxDuration = 3600;

async function dispatchVideoJobForPlan(args: {
  uid: string;
  brandId: string;
  planId: string;
  batchId: string;
  itemIndex: number;
  title: string;
  idea: string;
  styleId?: string;
  modelId?: string;
  durationSec?: number;
  visualGenerationMode?: 'code' | 'generative';
  providerProfile: AiProviderProfile;
  executionMode: 'auto' | 'manual';
  isAdmin: boolean;
}): Promise<{ ok: boolean; jobId?: string; error?: string }> {
  const newJobId = `job_scale_${args.batchId.slice(-6)}_${args.itemIndex}_${Date.now().toString(36)}`;
  try {
    const execRes = await executeMicrojobStep({
      uid: args.uid,
      brandId: args.brandId,
      jobId: newJobId,
      stepCode: 'step_1_init',
      taskId: 'step_1_init',
      providerProfile: args.providerProfile,
      isAdmin: args.isAdmin,
      input: {
        planId: args.planId,
        executionMode: args.executionMode,
        visualGenerationMode: args.visualGenerationMode || 'code',
        title: args.title,
        idea: args.idea,
        styleId: args.styleId,
        modelId: args.modelId,
        durationSec: args.durationSec || 30,
      },
    });
    if (!execRes.result.ok) {
      return { ok: false, error: execRes.result.error || 'Falha em step_1_init.' };
    }
    await adminDb
      .collection('users')
      .doc(args.uid)
      .collection('brands')
      .doc(args.brandId)
      .collection('plans')
      .doc(args.planId)
      .set(
        {
          status: 'dispatched',
          renderJobId: newJobId,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      )
      .catch(() => {});
    return { ok: true, jobId: newJobId };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erro interno ao criar Job de vídeo.',
    };
  }
}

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
    const baseDraftSnapshot = (data.baseDraftSnapshot || {}) as UserLockedPlanSpecs;
    const rv = currentItem.resolvedVars;
    const variedPillars = Array.isArray(data.variedPillars) ? (data.variedPillars as string[]) : [];
    const itemTopic = (currentItem.topic || rv?.topic || '').trim();
    const macroTheme = (rv?.theme || String(data.idea || '')).trim();
    const isMass = data.mode === 'mass' || data.mode === 'scale';
    const resolvedIdea = itemTopic
      ? macroTheme && !itemTopic.toLowerCase().includes(macroTheme.toLowerCase().slice(0, 20))
        ? `${itemTopic} (Tema macro: ${macroTheme})`
        : itemTopic
      : macroTheme;

    const variationDirective = isMass
      ? `\n\n### PRODUÇÃO EM ESCALA (${currentItem.label} · ${currentItem.index}/${currentItem.total})\n${itemTopic ? `Assunto exclusivo deste vídeo: "${itemTopic}".` : `Crie um assunto/ângulo 100% inédito dentro do tema macro "${macroTheme}" (episódio ${currentItem.index} de ${currentItem.total}, sem repetir abordagens anteriores).`}${variedPillars.length > 0 ? `\nPilares liberados para variar: ${variedPillars.join(', ')}.` : ''}`
      : `\n\n### VARIAÇÃO INTENCIONAL (${currentItem.label})\nEste é o teste ${currentItem.index} de ${currentItem.total}. Varie intencionalmente os seguintes pilares: ${variedPillars.join(', ') || 'abordagem criativa e gancho'}, mantendo a identidade da marca e os demais parâmetros consistentes para comparação A/B.`;

    const resolvedStyleId = rv?.styleId || (typeof basePayload.styleId === 'string' ? basePayload.styleId : undefined);
    const resolvedModelId = rv?.modelId || (typeof basePayload.modelId === 'string' ? basePayload.modelId : undefined);
    const resolvedEffects =
      (Array.isArray(rv?.selectedEffectIds) && rv.selectedEffectIds.length > 0
        ? rv.selectedEffectIds
        : Array.isArray(basePayload.selectedEffectIds)
          ? (basePayload.selectedEffectIds as string[])
          : undefined);
    const resolvedDurationSec = rv?.durationSec || Number(basePayload.durationSec || baseDraftSnapshot.durationSec || 30);
    const resolvedSceneDurSec = rv?.sceneDurationSec || Number(basePayload.sceneDurationSec || baseDraftSnapshot.sceneDurationSec || 5);
    const resolvedVisualMode: 'code' | 'generative' =
      rv?.visualGenerationMode ||
      (basePayload.visualGenerationMode === 'generative' ? 'generative' : 'code');
    const resolvedObjective = rv?.objective || (typeof basePayload.objective === 'string' ? basePayload.objective : undefined);
    const resolvedTone = rv?.narrationTone || (typeof basePayload.narrationTone === 'string' ? basePayload.narrationTone : undefined);
    const resolvedBgmType = rv?.bgmType || (typeof basePayload.bgmType === 'string' ? basePayload.bgmType : undefined);
    const resolvedBgmTrackId = rv?.bgmTrackId || baseDraftSnapshot.bgmTrackId;
    const includeBgm =
      resolvedBgmType === 'Sem Trilha (Apenas Voz + SFX)'
        ? false
        : basePayload.includeBgm !== false && baseDraftSnapshot.includeBgm !== false;

    const itemUserLockedSpecs: UserLockedPlanSpecs = {
      ...baseDraftSnapshot,
      ...(resolvedStyleId && resolvedStyleId !== 'automatico' ? { styleId: resolvedStyleId } : {}),
      ...(resolvedModelId && resolvedModelId !== 'automatico' ? { modelId: resolvedModelId } : {}),
      ...(resolvedEffects && resolvedEffects.length > 0 ? { selectedEffectIds: resolvedEffects } : {}),
      durationSec: resolvedDurationSec,
      sceneDurationSec: resolvedSceneDurSec,
      formatLocked: true,
      visualGenerationMode: resolvedVisualMode,
      ...(resolvedObjective && resolvedObjective !== 'automatico' ? { objective: resolvedObjective } : {}),
      ...(resolvedTone && resolvedTone !== 'automatico' ? { ttsTone: resolvedTone } : {}),
      includeBgm,
      ...(resolvedBgmType && resolvedBgmType !== 'automatico' ? { bgmType: resolvedBgmType } : {}),
      ...(resolvedBgmTrackId && resolvedBgmTrackId !== 'automatico' ? { bgmTrackId: resolvedBgmTrackId } : {}),
    };

    const resolvedTitle = itemTopic
      ? itemTopic.slice(0, 64)
      : `[${currentItem.label}] ${String(data.title || 'Planejamento')}`.slice(0, 64);

    const origin = req.nextUrl.origin;
    const genRes = await fetch(`${origin}/api/studio/plans/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        uid: data.uid,
        brandId: data.brandId,
        title: resolvedTitle,
        idea: resolvedIdea,
        styleId: resolvedStyleId,
        modelId: resolvedModelId,
        selectedEffectIds: resolvedEffects,
        durationSec: resolvedDurationSec,
        sceneDurationSec: resolvedSceneDurSec,
        visualGenerationMode: resolvedVisualMode,
        objective: resolvedObjective,
        narrationTone: resolvedTone,
        bgmType: resolvedBgmType,
        includeBgm,
        useMicroGroups: true,
        userLockedSpecs: itemUserLockedSpecs,
        scaleBlueprintId: typeof data.scaleBlueprintId === 'string' ? data.scaleBlueprintId : undefined,
        batchId,
        promptText: `${String(basePayload.promptText || '')}${variationDirective}`,
      }),
    });

    const genJson = await genRes.json().catch(() => ({}));
    if (genRes.ok && genJson?.planId) {
      const createdPlanId = String(genJson.planId);
      let renderJobId: string | null = null;
      let videoDispatchStatus: 'idle' | 'dispatched' | 'error' = 'idle';
      let videoDispatchError: string | null = null;
      let stageLabel = 'Concluído e salvo em Planejamentos';

      if (data.autoDispatchVideos === true) {
        const dispatch = await dispatchVideoJobForPlan({
          uid: String(data.uid),
          brandId: String(data.brandId),
          planId: createdPlanId,
          batchId,
          itemIndex: currentItem.index,
          title: String(genJson?.plan?.title || resolvedTitle),
          idea: resolvedIdea,
          styleId: String(genJson?.plan?.styleId || resolvedStyleId || ''),
          modelId: resolvedModelId,
          durationSec: resolvedDurationSec,
          visualGenerationMode: resolvedVisualMode,
          providerProfile: (basePayload.providerProfile as AiProviderProfile) || 'self_hosted_oss',
          executionMode: data.videoExecutionMode === 'manual' ? 'manual' : 'auto',
          isAdmin: Boolean(basePayload.isAdmin),
        });
        if (dispatch.ok && dispatch.jobId) {
          renderJobId = dispatch.jobId;
          videoDispatchStatus = 'dispatched';
          stageLabel = 'Plano pronto + Job de Vídeo iniciado!';
        } else {
          videoDispatchStatus = 'error';
          videoDispatchError = dispatch.error || 'Falha ao iniciar Job de vídeo.';
          stageLabel = 'Plano salvo (aviso ao iniciar Job de vídeo)';
        }
      }

      items[targetIdx] = {
        ...items[targetIdx],
        status: 'done',
        progressPct: 100,
        currentStageLabel: stageLabel,
        planId: createdPlanId,
        renderJobId,
        videoDispatchStatus,
        videoDispatchError,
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
    const dispatchedVideosCount = items.filter((i) => Boolean(i.renderJobId)).length;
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
        dispatchedVideosCount,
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
        dispatchedVideosCount,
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
    const body = (await req.json()) as {
      action?: 'retry_item' | 'cancel_pending' | 'dispatch_videos';
      itemIndex?: number;
      videoExecutionMode?: 'auto' | 'manual';
    };
    const docRef = adminDb.collection('planning_batches').doc(batchId);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ ok: false, error: 'Lote não encontrado.' }, { status: 404 });
    }
    const data = snap.data() as Record<string, unknown>;
    const basePayload = (data.basePayload || {}) as Record<string, unknown>;
    let items = (Array.isArray(data.items) ? data.items : []) as PlanningQueueItem[];

    if (body.action === 'dispatch_videos') {
      const execMode: 'auto' | 'manual' =
        body.videoExecutionMode === 'manual'
          ? 'manual'
          : data.videoExecutionMode === 'manual'
            ? 'manual'
            : 'auto';
      const nextItems: PlanningQueueItem[] = [];
      for (const it of items) {
        if (it.status === 'done' && it.planId && !it.renderJobId) {
          const dispatch = await dispatchVideoJobForPlan({
            uid: String(data.uid),
            brandId: String(data.brandId),
            planId: it.planId,
            batchId,
            itemIndex: it.index,
            title: it.label || String(data.title || 'Vídeo em Escala'),
            idea: it.topic || String(data.idea || ''),
            styleId: it.resolvedVars?.styleId,
            modelId: it.resolvedVars?.modelId,
            durationSec: it.resolvedVars?.durationSec || Number(basePayload.durationSec || 30),
            visualGenerationMode: it.resolvedVars?.visualGenerationMode || 'code',
            providerProfile: (basePayload.providerProfile as AiProviderProfile) || 'self_hosted_oss',
            executionMode: execMode,
            isAdmin: Boolean(basePayload.isAdmin),
          });
          if (dispatch.ok && dispatch.jobId) {
            nextItems.push({
              ...it,
              renderJobId: dispatch.jobId,
              videoDispatchStatus: 'dispatched',
              videoDispatchError: null,
              currentStageLabel: 'Plano pronto + Job de Vídeo iniciado!',
            });
          } else {
            nextItems.push({
              ...it,
              videoDispatchStatus: 'error',
              videoDispatchError: dispatch.error || 'Erro ao iniciar Job de vídeo.',
            });
          }
        } else {
          nextItems.push(it);
        }
      }
      items = nextItems;
    } else {
      items = items.map((it) => {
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
    }

    const hasPending = items.some((i) => i.status === 'queued' || i.status === 'running');
    const dispatchedVideosCount = items.filter((i) => Boolean(i.renderJobId)).length;
    const nextStatus = hasPending ? 'queued' : String(data.status || 'completed');

    await docRef.set(
      {
        status: nextStatus,
        dispatchedVideosCount,
        items,
        updatedAtMs: Date.now(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return NextResponse.json({
      ok: true,
      batch: { id: batchId, ...data, status: nextStatus, dispatchedVideosCount, items },
    });
  } catch (err) {
    console.error('[PATCH /api/studio/plans/queue/[batchId]/run-next] Erro:', err);
    return NextResponse.json({ ok: false, error: 'Erro ao atualizar fila.' }, { status: 500 });
  }
}
