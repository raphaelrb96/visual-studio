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
  let model = 'facefusion-3';
  let debitedJobId: string | null = null;
  try {
    const auth = await requirePublicApiKey(request, { requiredScope: 'media:faceswap' });
    ownerUid = auth.ownerUid;
    const body = (await request.json()) as {
      sourceFaceUrl?: string;
      targetVideoUrl?: string;
      enhanceFace?: boolean;
      model?: string;
      brandId?: string;
    };
    if (!body.sourceFaceUrl?.trim() || !body.targetVideoUrl?.trim()) {
      return NextResponse.json(
        { error: 'Campos obrigatórios: sourceFaceUrl e targetVideoUrl.' },
        { status: 400 }
      );
    }

    const globalSettings = await getPlatformGlobalSettings().catch(() => null);
    model =
      (typeof body.model === 'string' && body.model.trim()) ||
      globalSettings?.aiRouting?.faceswap?.defaultModelId ||
      'facefusion-3';

    const gpuUrl = (
      globalSettings?.infraEndpoints?.mediaWorkerUrl || getMediaWorkerUrl()
    ).replace(/\/$/, '');
    if (!gpuUrl) {
      return NextResponse.json({ error: 'Motor de face-swap indisponível no momento.' }, { status: 503 });
    }

    const budget = await checkGpuBudgetAlert().catch(() => null);
    if (budget?.blockHeavyGpu) {
      return NextResponse.json(
        { error: 'Orçamento de GPU atingiu 100%; face-swap temporariamente bloqueado.' },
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
      const creditCost = estimateMediaCreditCost({ kind: 'faceswap' });
      const jobToken = `v1_fs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      await debitCreditsForJob({
        uid: ownerUid,
        jobId: jobToken,
        cost: creditCost,
        actor: { id: ownerUid, type: 'api', label: 'public_api_v1_faceswap' },
        reason: `API v1 FaceSwap (${model})`,
      });
      debitedJobId = jobToken;
    }

    const directTarget =
      allowDirectUpload && typeof createSignedMediaUploadTarget === 'function'
        ? await createSignedMediaUploadTarget({
            ownerUid,
            brandId: body.brandId,
            folder: 'faceswap',
            extension: 'mp4',
            contentType: 'video/mp4',
          })
        : null;

    const res = await fetch(`${gpuUrl}/faceswap/video`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.WORKER_SHARED_SECRET ? { 'x-worker-secret': process.env.WORKER_SHARED_SECRET } : {}),
      },
      body: JSON.stringify({
        sourceFaceUrl: body.sourceFaceUrl.trim(),
        targetVideoUrl: body.targetVideoUrl.trim(),
        model,
        enhanceFace: body.enhanceFace !== false,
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
        reason: `Estorno API v1 FaceSwap: ${json.detail || `HTTP ${res.status}`}`,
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
        folder: 'faceswap',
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
      feature: 'api_v1_media_faceswap',
      status: res.ok ? 'success' : 'error',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      gpu: {
        gpuModel: 'nvidia-l4',
        gpuSeconds,
        workerStage: 'generating_assets',
        workerService: 'ai-media-worker',
      },
      inputSummary: body.targetVideoUrl.trim().slice(0, 120),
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
        reason: 'Estorno automático por exceção em API v1 FaceSwap',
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
      feature: 'api_v1_media_faceswap',
      status: 'error',
      latencyMs: Date.now() - startedAt,
      tokens: {},
      inputSummary: 'api_v1_media_faceswap',
      outputSummary: 'exception',
      errorMessage: err instanceof Error ? err.message : String(err),
      triggeredBy: ownerUid,
    });
    return NextResponse.json({ error: 'Erro ao processar troca de rosto.' }, { status: 500 });
  }
}
