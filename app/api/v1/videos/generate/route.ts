import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const auth = await requirePublicApiKey(request);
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
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro interno ao criar vídeo.' }, { status: 500 });
  }
}
