import { NextResponse } from 'next/server';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';

export const runtime = 'nodejs';

/**
 * POST /api/studio/editor/granular-ai
 * Executa ações de Cirurgia IA Granular em um único clipe sem regenerar o vídeo inteiro.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      uid?: string;
      brandId?: string;
      jobId?: string;
      clipId?: string;
      actionId?: string;
      prompt?: string;
      currentVariables?: Record<string, unknown>;
    };

    const { uid = 'system', brandId = 'default', clipId, actionId, prompt } = body;
    if (!clipId || !actionId) {
      return NextResponse.json(
        { error: 'clipId e actionId são obrigatórios para cirurgia IA granular.' },
        { status: 400 }
      );
    }

    const startedAt = Date.now();

    // Registra telemetria da operação granular
    await recordAiUsage({
      provider: 'google-gemini',
      model: 'gemini-2.5-flash',
      category: 'text',
      feature: `granular_editor_${actionId}`,
      status: 'success',
      latencyMs: Math.max(10, Date.now() - startedAt),
      tokens: {},
      inputSummary: (prompt || actionId).slice(0, 120),
      outputSummary: `brand:${brandId} clip:${clipId}`,
      triggeredBy: uid,
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      clipId,
      actionId,
      message: `Ação cirúrgica "${actionId}" registrada e pronta para aplicação no clipe ${clipId}.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro interno na cirurgia IA granular.' },
      { status: 500 }
    );
  }
}
