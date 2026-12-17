import { NextRequest, NextResponse } from 'next/server';
import { runCloudAiPlanningAndEnrichment } from '@/lib/server/cloud-ai-orchestrator';

/**
 * POST /api/studio/cloud-ai/run
 * Executa o cérebro IA v5.0 diretamente na nuvem via GEMINI_API_KEY (Etapa 2 + Etapa 4 em micro-lotes de 3 cenas),
 * retornando o Modelo Efêmero + cenas enriquecidas prontas para o Editor NLE ou Motor de Renderização.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      brandName = 'Marca',
      ttsPronunciation,
      title = 'Novo Vídeo IA',
      idea = '',
      styleId = 'neon-line',
      durationSec = 45,
      sceneDurationSec = 4.3,
      bgmRoutes = [],
      brandAssetRoutes = [],
    } = body || {};

    if (!idea && !title) {
      return NextResponse.json({ ok: false, error: 'Informe title ou idea.' }, { status: 400 });
    }

    const result = await runCloudAiPlanningAndEnrichment({
      brandName: String(brandName),
      ttsPronunciation: ttsPronunciation ? String(ttsPronunciation) : undefined,
      title: String(title),
      idea: String(idea || title),
      styleId: String(styleId),
      durationSec: Number(durationSec) || 45,
      sceneDurationSec: Number(sceneDurationSec) || 4.3,
      bgmRoutes: Array.isArray(bgmRoutes) ? bgmRoutes : [],
      brandAssetRoutes: Array.isArray(brandAssetRoutes) ? brandAssetRoutes : [],
    });

    return NextResponse.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro ao executar IA na nuvem';
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
