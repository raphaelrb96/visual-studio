import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  ProviderRouterError,
  resolveAiProviderTarget,
} from '@/lib/server/ai-provider-router';
import type { AiProviderProfile } from '@/types/ai';

export const dynamic = 'force-dynamic';

/**
 * POST /api/studio/jobs/run-cloud
 * Orquestrador Cloud Híbrido (Passos 1 → 7 + disparo para render-worker Passos 8 → 11).
 */
export async function POST(request: Request) {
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
      aiProviderProfile = 'gemini_byok',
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

    await jobRef.set(
      {
        status: 'tts_audio',
        progress: 12,
        currentStep: `Passo 1–2 · Orquestrador Cloud ativo (${target.profile})`,
        aiProviderProfile: target.profile,
        executionMode,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    await jobRef.collection('logs').add({
      level: 'INFO',
      step: 'Passo 1',
      message: `Orquestrador Cloud iniciado · Perfil: ${target.profile} · LLM: ${target.llmModel} · Modo: ${executionMode}`,
      timestampIso: new Date().toISOString(),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Dispara para o render-worker (CPU) se já estiver implantado no Cloud Run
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
            profile: target.profile,
            executionMode,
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
      gpuWorkerConfigured: Boolean(target.gpuWorkerUrl),
      renderWorkerConfigured: Boolean(target.renderWorkerUrl),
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
