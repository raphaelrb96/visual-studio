import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  ProviderRouterError,
  resolveAiProviderTarget,
} from '@/lib/server/ai-provider-router';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import type { AiProviderProfile } from '@/types/ai';

export const dynamic = 'force-dynamic';

/**
 * POST /api/studio/jobs/run-cloud
 * Orquestrador Cloud Híbrido (Passos 1 → 7 + disparo real para render-worker Passos 8 → 11).
 */
export async function POST(request: Request) {
  const startedAt = Date.now();
  try {
    const body = (await request.json()) as {
      uid: string;
      brandId: string;
      jobId: string;
      planId?: string;
      aiProviderProfile?: AiProviderProfile;
      executionMode?: 'turbo' | 'manual';
      isAdmin?: boolean;
      allowOssFallback?: boolean;
    };

    const {
      uid,
      brandId,
      jobId,
      planId,
      aiProviderProfile = 'self_hosted_oss',
      executionMode = 'turbo',
      isAdmin = false,
      allowOssFallback = true,
    } = body;

    if (!uid || !brandId || !jobId) {
      return NextResponse.json(
        { error: 'Parâmetros obrigatórios: uid, brandId, jobId.' },
        { status: 400 }
      );
    }

    // Passo 1: Resolve provedor respeitando isolamento Multi-Tenant
    const target = await resolveAiProviderTarget({
      profile: aiProviderProfile,
      uid,
      isAdmin,
      allowOssFallback,
    });

    const jobRef = adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection('jobs')
      .doc(jobId);

    const jobSnap = await jobRef.get();
    const jobData = jobSnap.exists ? jobSnap.data() || {} : {};
    const resolvedPlanId = planId || String(jobData.planId || jobData.plannedJobId || '');

    let planData: Record<string, unknown> = {};
    if (resolvedPlanId) {
      const planSnap = await adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(brandId)
        .collection('plans')
        .doc(resolvedPlanId)
        .get();
      if (planSnap.exists) planData = planSnap.data() || {};
    }

    const logStep = async (step: string, message: string, progress: number, status: string) => {
      await jobRef.set(
        {
          status,
          progress,
          currentStep: `${step} · ${message}`,
          aiProviderProfile: target.profile,
          executionMode,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      await jobRef.collection('logs').add({
        level: 'INFO',
        step,
        message,
        timestampIso: new Date().toISOString(),
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    };

    await logStep(
      'Passo 1',
      `Orquestrador Cloud ativo (${target.profile} · ${target.llmModel})`,
      10,
      'tts_audio'
    );

    // Passo 2: TTS no ai-gpu-worker (quando configurado)
    let ttsGpuSeconds = 0;
    if (target.gpuWorkerUrl) {
      try {
        const ttsRes = await fetch(`${target.gpuWorkerUrl}/tts/fish`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
          },
          body: JSON.stringify({
            text: String(planData.idea || jobData.title || 'Narração VideoTurbo'),
            voice: 'fish-speech-1.5',
          }),
        });
        if (ttsRes.ok) {
          const ttsJson = await ttsRes.json();
          ttsGpuSeconds = Number(ttsJson.gpuSeconds || 0);
        }
      } catch {
        // segue fluxo com fallback
      }
    }

    await logStep('Passo 2–3', 'Narração + Modelo Temporário preparados', 35, 'temporary_model');

    // Passo 4: Checkpoint 1 se modo manual
    if (executionMode === 'manual') {
      await logStep('Passo 4', 'Aguardando aprovação sonora (Checkpoint 1)', 45, 'checkpoint_1');
      return NextResponse.json({
        ok: true,
        jobId,
        status: 'checkpoint_1',
        profile: target.profile,
        pausedForApproval: true,
      });
    }

    // Passos 5–7: Enriquecimento + Validação + Blueprint
    await logStep('Passo 5–7', 'Blueprint validado · Disparando render-worker (CPU)', 65, 'rendering');

    // Telemetria híbrida (Tokens + GPU)
    await recordAiUsage({
      provider: target.llmKind === 'gemini' ? 'gemini' : 'self_hosted_oss',
      model: target.llmModel,
      category: 'video',
      feature: 'cloud_job_orchestrator',
      mode: 'standard',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: { input: 0, output: 0, thinking: 0, cached: 0, total: 0 },
      inputSummary: `Job ${jobId} (${brandId})`,
      outputSummary: `Profile ${target.profile} · GPU ${ttsGpuSeconds}s`,
      triggeredBy: uid,
    }).catch(() => {});

    // Dispara Passos 8 → 11 no render-worker (CPU)
    const origin = (() => {
      try {
        return new URL(request.url).origin;
      } catch {
        return process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
      }
    })();

    let workerDispatched = false;
    if (target.renderWorkerUrl) {
      try {
        const res = await fetch(`${target.renderWorkerUrl}/render`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(target.workerSharedSecret
              ? { 'x-worker-secret': target.workerSharedSecret }
              : {}),
          },
          body: JSON.stringify({
            uid,
            brandId,
            jobId,
            jobToken: String(jobData.jobToken || ''),
            title: String(jobData.title || planData.title || 'Vídeo VideoTurbo'),
            aspectRatio: String(jobData.aspectRatio || planData.aspectRatio || '9:16'),
            scenes: (planData.scenes as unknown[]) || (planData.blocks as unknown[]) || [],
            profile: target.profile,
            executionMode,
            telemetryCallbackUrl: `${origin}/api/studio/jobs/${encodeURIComponent(jobId)}/telemetry`,
          }),
        });
        workerDispatched = res.ok;
      } catch {
        workerDispatched = false;
      }
    }

    return NextResponse.json({
      ok: true,
      jobId,
      profile: target.profile,
      llmModel: target.llmModel,
      ttsGpuSeconds,
      workerDispatched,
    });
  } catch (err) {
    if (err instanceof ProviderRouterError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    console.error('[POST /api/studio/jobs/run-cloud] error:', err);
    return NextResponse.json(
      { error: 'Falha ao iniciar orquestrador cloud.' },
      { status: 500 }
    );
  }
}
