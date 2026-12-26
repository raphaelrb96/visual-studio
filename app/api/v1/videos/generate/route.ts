import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  debitCreditsForJob,
  InsufficientCreditsError,
  refundCreditsForJob,
} from '@/lib/billing/credits-engine';
import { executeMicrojobStep } from '@/lib/server/microjobs/orchestrator';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const startedAt = Date.now();
  let ownerUid = 'unknown';
  let debitedJobToken: string | null = null;
  try {
    const auth = await requirePublicApiKey(request, { requiredScope: 'videos:write' });
    ownerUid = auth.ownerUid;
    const body = (await request.json()) as {
      title?: string;
      idea?: string;
      aspectRatio?: '9:16' | '16:9' | '1:1';
      quality?: 'fast' | 'studio' | 'cinema';
      brandId?: string;
      webhookUrl?: string;
    };

    if (!body.title?.trim() || !body.idea?.trim()) {
      return NextResponse.json(
        { error: 'Campos obrigatórios: title e idea.' },
        { status: 400 }
      );
    }

    const brandId = body.brandId?.trim() || 'default';
    const jobToken = `vt_api_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    // Reserva atômica de crédito antes de enfileirar na API v1 (isenta chamadas internas)
    if (auth.tier !== 'internal') {
      await debitCreditsForJob({
        uid: auth.ownerUid,
        jobId: jobToken,
        cost: 1,
        actor: { id: auth.ownerUid, type: 'api', label: 'public_api_v1' },
        reason: `Reserva atômica via API v1 — ${body.title.trim()}`,
      });
      debitedJobToken = jobToken;
    }

    const jobRef = await adminDb
      .collection('users')
      .doc(auth.ownerUid)
      .collection('brands')
      .doc(brandId)
      .collection('jobs')
      .add({
        uid: auth.ownerUid,
        brandId,
        title: body.title.trim(),
        idea: body.idea.trim(),
        aspectRatio: body.aspectRatio || '9:16',
        quality: body.quality || 'studio',
        webhookUrl: body.webhookUrl || null,
        jobToken,
        status: 'queued',
        progress: 5,
        currentStep: 'Recebido via API v1 · Aguardando Orquestrador Cloud',
        aiProviderProfile: 'self_hosted_oss',
        executionMode: 'turbo',
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    await recordAiUsage({
      provider: 'self_hosted_oss',
      model: body.quality || 'studio',
      category: 'video',
      feature: 'api_v1_videos_generate',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      inputSummary: `${body.title.trim()} (${body.aspectRatio || '9:16'})`,
      outputSummary: `jobId=${jobRef.id}`,
      triggeredBy: auth.ownerUid,
    });

    const activeDebitToken = debitedJobToken;
    debitedJobToken = null; // transferido para o ciclo do job em background
    void executeMicrojobStep({
      uid: auth.ownerUid,
      brandId,
      jobId: jobRef.id,
      stepCode: 'step_1_init',
      taskId: 'step_1_init',
      input: { executionMode: 'turbo' },
      providerProfile: 'self_hosted_oss',
      isAdmin: auth.tier === 'internal',
    }).catch(async (dispatchErr) => {
      await jobRef
        .set(
          {
            status: 'failed',
            currentStep: `Falha ao iniciar orquestrador: ${dispatchErr instanceof Error ? dispatchErr.message : 'erro'}`,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        )
        .catch(() => {});
      if (activeDebitToken) {
        await refundCreditsForJob({
          uid: auth.ownerUid,
          jobId: activeDebitToken,
          reason: 'Estorno automático — falha ao iniciar job via API v1',
        }).catch(() => {});
      }
    });

    return NextResponse.json(
      {
        ok: true,
        jobId: jobRef.id,
        status: 'queued',
        estimatedSeconds: 45,
      },
      { status: 202 }
    );
  } catch (err) {
    if (debitedJobToken) {
      await refundCreditsForJob({
        uid: ownerUid,
        jobId: debitedJobToken,
        reason: 'Estorno automático — falha antes de enfileirar job via API v1',
      }).catch(() => {});
    }
    if (err instanceof InsufficientCreditsError) {
      return NextResponse.json(
        { error: err.message, code: 'INSUFFICIENT_CREDITS', available: err.available },
        { status: 402 }
      );
    }
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro interno ao criar vídeo.' }, { status: 500 });
  }
}
