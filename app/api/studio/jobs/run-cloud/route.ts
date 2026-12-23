import { NextResponse } from 'next/server';
import { executeMicrojobStep } from '@/lib/server/microjobs/orchestrator';
import type { AiProviderProfile } from '@/types/ai';

export const dynamic = 'force-dynamic';

/**
 * POST /api/studio/jobs/run-cloud
 * Wrapper de compatibilidade: delega 100% para o Orquestrador DAG unificado (step_1_init).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      uid: string;
      brandId: string;
      jobId: string;
      planId?: string;
      aiProviderProfile?: AiProviderProfile;
      providerProfile?: AiProviderProfile;
      executionMode?: 'turbo' | 'manual';
      isAdmin?: boolean;
    };

    const uid = String(body.uid || '').trim();
    const brandId = String(body.brandId || '').trim();
    const jobId = String(body.jobId || '').trim();

    if (!uid || !brandId || !jobId) {
      return NextResponse.json(
        { ok: false, error: 'Parâmetros obrigatórios: uid, brandId e jobId.' },
        { status: 400 }
      );
    }

    const execution = await executeMicrojobStep({
      uid,
      brandId,
      jobId,
      stepCode: 'step_1_init',
      taskId: 'step_1_init',
      input: {
        planId: body.planId,
        executionMode: body.executionMode || 'turbo',
      },
      providerProfile: body.providerProfile || body.aiProviderProfile || (body.isAdmin ? 'gemini_platform' : 'self_hosted_oss'),
      isAdmin: Boolean(body.isAdmin),
    });

    return NextResponse.json({
      ok: execution.result.ok,
      jobId,
      status: execution.graph.state,
      node: execution.node,
      graph: execution.graph,
      error: execution.result.error,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Falha ao iniciar orquestrador DAG.';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
