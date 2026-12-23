import { NextRequest, NextResponse } from 'next/server';
import { verifyStudioBearerAuth } from '@/lib/server/verify-auth';
import { executeMicrojobStep } from '@/lib/server/microjobs/orchestrator';
import {
  isValidMicrojobStepCode,
  type MicrojobApiRequest,
  type MicrojobApiResponse,
} from '@/lib/microjobs/types';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ stepCode: string }> }
) {
  try {
    const { stepCode } = await context.params;
    if (!isValidMicrojobStepCode(stepCode)) {
      const payload: MicrojobApiResponse = {
        ok: false,
        error: `Etapa de microtrabalho inválida: "${stepCode}".`,
      };
      return NextResponse.json(payload, { status: 400 });
    }

    const auth = await verifyStudioBearerAuth(req);
    const body = (await req.json().catch(() => ({}))) as Partial<MicrojobApiRequest>;

    const isAdmin = auth.email === 'super@admin.com';
    const uid = (isAdmin && body.uid) || auth.uid || body.uid || '';
    const brandId = String(body.brandId || '').trim();
    const jobId = String(body.jobId || '').trim();

    if (!uid || !brandId || !jobId) {
      const payload: MicrojobApiResponse = {
        ok: false,
        error: 'Parâmetros obrigatórios: uid, brandId e jobId.',
      };
      return NextResponse.json(payload, { status: 400 });
    }

    const execution = await executeMicrojobStep({
      uid,
      brandId,
      jobId,
      stepCode,
      taskId: body.taskId,
      input: body.input || {},
      providerProfile: body.providerProfile || (isAdmin ? 'gemini_platform' : 'self_hosted_oss'),
      isAdmin,
    });

    const response: MicrojobApiResponse = {
      ok: execution.result.ok,
      node: execution.node,
      result: execution.result,
      graph: execution.graph,
      error: execution.result.error,
    };

    return NextResponse.json(response, { status: execution.result.ok ? 200 : 422 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro interno ao executar microtrabalho.';
    const payload: MicrojobApiResponse = { ok: false, error: message };
    return NextResponse.json(payload, { status: 500 });
  }
}
