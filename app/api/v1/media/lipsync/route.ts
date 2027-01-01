import { NextResponse } from 'next/server';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  createSignedMediaUploadTarget,
  finalizeDirectUploadedMedia,
  saveGeneratedMediaToStorage,
} from '@/lib/server/storage-media-save';
import { getMediaWorkerUrl } from '@/lib/server/ai-provider-router';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';
import { getPlatformFeatureFlags } from '@/lib/admin/feature-flags-server';
import {
  debitCreditsForJob,
  estimateMediaCreditCost,
  InsufficientCreditsError,
  refundCreditsForJob,
} from '@/lib/billing/credits-engine';
import { checkGpuBudgetAlert } from '@/lib/billing/gpu-budget';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const startedAt = Date.now();
  let ownerUid = 'unknown';
  let model = 'latentsync-1.6';
  let debitedJobId: string | null = null;
  try {
    const auth = await requirePublicApiKey(request, { requiredScope: 'media:lipsync' });
    ownerUid = auth.ownerUid;
    const body = (await request.json()) as {
      videoUrl?: string;
      audioUrl?: string;
      model?: string;
      brandId?: string;
    };
    if (!body.videoUrl?.trim() || !body.audioUrl?.trim()) {
      return NextResponse.json({ error: 'Campos obrigatórios: videoUrl e audioUrl.' }, { status: 400 });
    }

    const globalSettings = await getPlatformGlobalSettings().catch(() => null);
    model =
      (typeof body.model === 'string' && body.model.trim()) ||
      globalSettings?.aiRouting?.lipsync?.defaultModelId ||
      'latentsync-1.6';

    const gpuUrl = (
      globalSettings?.infraEndpoints?.mediaWorkerUrl || getMediaWorkerUrl()
    ).replace(/\/$/, '');
    if (!gpuUrl) {
      return NextResponse.json({ error: 'Motor de lip-sync indisponível no momento.' }, { status: 503 });
    }

    const budget = await checkGpuBudgetAlert().catch(() => null);
    if (budget?.blockHeavyGpu) {
      return NextResponse.json(
        { error: 'Orçamento de GPU atingiu 100%; lip-sync temporariamente bloqueado.' },
        { status: 503 }
      );
    }

    let allowDirectUpload = true;
    try {
      const flags = await getPlatformFeatureFlags();
      if (flags.enableDirectSignedMediaUpload === false) allowDirectUpload = false;
    } catch {
      // mantém default
    }

    if (auth.tier !== 'internal') {
      const creditCost = estimateMediaCreditCost({ kind: 'lipsync' });
      const jobToken = `v1_ls_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      await debitCreditsForJob({
        uid: ownerUid,
        jobId: jobToken,
        cost: creditCost,
        actor: { id: ownerUid, type: 'api', label: 'public_api_v1_lipsync' },
        reason: `API v1 LipSync (${model})`,
      });
      debitedJobId = jobToken;
    }

    const directTarget =
      allowDirectUpload && typeof createSignedMediaUploadTarget === 'function'
        ? await createSignedMediaUploadTarget({
            ownerUid,
            brandId: body.brandId,
            folder: 'lipsync',
            extension: 'mp4',
            contentType: 'video/mp4',
          })
        : null;

    const res = await fetch(`${gpuUrl}/lipsync/latentsync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.WORKER_SHARED_SECRET ? { 'x-worker-secret': process.env.WORKER_SHARED_SECRET } : {}),
      },
      body: JSON.stringify({
        videoUrl: body.videoUrl.trim(),
        audioUrl: body.audioUrl.trim(),
        model,
        ...(directTarget
          ? { uploadSignedUrl: directTarget.signedUrl, uploadContentType: 'video/mp4' }
          : {}),
      }),
      signal: AbortSignal.timeout(290_000),
    });

    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      videoDataUrl?: string;
      uploadedDirect?: boolean;
      gpuSeconds?: number;
      detail?: string;
    };
    const gpuSeconds = Number(json.gpuSeconds || 0);
    const usedDirect = Boolean(res.ok && json.uploadedDirect && directTarget);

    if (!res.ok && debitedJobId) {
      await refundCreditsForJob({
        uid: ownerUid,
        jobId: debitedJobId,
        reason: `Estorno API v1 LipSync: ${json.detail || `HTTP ${res.status}`}`,
      }).catch(() => {});
      debitedJobId = null;
    }

    let outputUrl: string | null = null;
    let storagePath: string | null = null;
    if (usedDirect && directTarget) {
      if (typeof finalizeDirectUploadedMedia === 'function') {
        await finalizeDirectUploadedMedia(directTarget.storagePath);
      }
      outputUrl = directTarget.publicUrl;
      storagePath = directTarget.storagePath;
    } else if (res.ok && json.videoDataUrl) {
      const saved = await saveGeneratedMediaToStorage({
        ownerUid,
        brandId: body.brandId,
        folder: 'lipsync',
        extension: 'mp4',
        contentType: 'video/mp4',
        dataUrl: json.videoDataUrl,
      });
      outputUrl = saved.publicUrl;
      storagePath = saved.storagePath;
    }

    await recordAiUsage({
      provider: 'self_hosted_oss',
      model,
      category: 'video',
      feature: 'api_v1_media_lipsync',
      status: res.ok ? 'success' : 'error',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      gpu: {
        gpuModel: 'nvidia-l4',
        gpuSeconds,
        workerStage: 'lipsync',
        workerService: 'ai-media-worker',
      },
      inputSummary: body.videoUrl.trim().slice(0, 120),
      outputSummary: storagePath || (res.ok ? 'ok' : 'error'),
      ...(res.ok ? {} : { errorMessage: json.detail || `HTTP ${res.status}` }),
      triggeredBy: ownerUid,
    });

    return NextResponse.json(
      { ok: res.ok, outputUrl, storagePath, gpuSeconds },
      { status: res.status }
    );
  } catch (err) {
    if (debitedJobId) {
      await refundCreditsForJob({
        uid: ownerUid,
        jobId: debitedJobId,
        reason: 'Estorno automático por exceção em API v1 LipSync',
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
    void recordAiUsage({
      provider: 'self_hosted_oss',
      model,
      category: 'video',
      feature: 'api_v1_media_lipsync',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      inputSummary: 'api_v1_media_lipsync',
      outputSummary: 'exception',
      errorMessage: err instanceof Error ? err.message : String(err),
      triggeredBy: ownerUid,
    });
    return NextResponse.json({ error: 'Erro ao processar lip-sync.' }, { status: 500 });
  }
}
