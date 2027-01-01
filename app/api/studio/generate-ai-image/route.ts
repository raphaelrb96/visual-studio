import { NextRequest, NextResponse } from 'next/server';
import { getMediaWorkerUrl } from '@/lib/server/ai-provider-router';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';
import { resolveCommercialModelToRuntime } from '@/lib/ai/commercial-brand';

/**
 * POST /api/studio/generate-ai-image
 * Gera uma imagem IA via servidor de mídia configurado em /admin/settings (vTurbo Core).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      scenePrompt,
      style = 'cinematic dark moody 8k photorealistic',
      aspectRatio = '9:16',
      model: requestedModel,
    } = body;

    const globalSettings = await getPlatformGlobalSettings().catch(() => null);
    const model = resolveCommercialModelToRuntime({
      requestedModel: typeof requestedModel === 'string' ? requestedModel : undefined,
      category: 'image',
      globalSettings,
      fallbackModel: process.env.V1_HD_IMAGE_MODEL || 'sd-turbo',
    });

    const cleanPrompt = String(scenePrompt || 'cinematic abstract technology background').trim();
    const enrichedPrompt = `${cleanPrompt}, ${style}, dramatic lighting, high contrast, no text, professional cinematography`;

    const mediaUrl = (
      globalSettings?.infraEndpoints?.mediaWorkerUrl || getMediaWorkerUrl()
    ).replace(/\/$/, '');
    if (!mediaUrl) {
      return NextResponse.json(
        { success: false, error: 'Servidor de mídia (AI_MEDIA_WORKER_URL) não configurado.' },
        { status: 503 }
      );
    }

    const secret = process.env.WORKER_SHARED_SECRET || '';
    const workerRes = await fetch(`${mediaUrl}/image/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(secret ? { Authorization: `Bearer ${secret}`, 'x-worker-secret': secret } : {}),
      },
      body: JSON.stringify({
        prompt: enrichedPrompt,
        model,
        aspectRatio,
        outputFormat: 'webp',
        jobContext: { stage: 'studio_generate_ai_image', taskLabel: `IMAGEM · ${model}` },
      }),
      signal: AbortSignal.timeout(180000),
    });

    const data = await workerRes.json().catch(() => ({}));
    const imageUrl = data?.imageDataUrl || data?.imageUrl || null;
    if (!workerRes.ok || !imageUrl) {
      return NextResponse.json(
        {
          success: false,
          error: data?.detail || data?.error || `Falha ao gerar imagem com ${model}.`,
        },
        { status: workerRes.status >= 400 ? workerRes.status : 500 }
      );
    }

    return NextResponse.json({
      success: true,
      imageUrl,
      model: data.model || model,
      gpuSeconds: data.gpuSeconds ?? null,
      creditsConsumed: 0,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Erro interno ao gerar imagem.';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
