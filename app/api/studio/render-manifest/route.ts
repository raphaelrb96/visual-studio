import { NextRequest, NextResponse } from 'next/server';
import { BUILTIN_VIDEO_MODELS } from '@/lib/video-models';

export const dynamic = 'force-dynamic';

/**
 * POST /api/studio/render-manifest
 * Compila um manifesto determinístico v8.0 pronto para renderização offline pixel-perfeita
 * via `node render-engine/v8_deterministic_renderer.js --manifest <arquivo.json> --out output.mp4`.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      title?: string;
      modelId?: string;
      styleId?: string;
      aspectRatio?: '9:16' | '16:9' | '1:1';
      fps?: number;
      captionThemeId?: string;
      brandPalette?: { primary?: string; accent?: string; secondary?: string } | null;
      scenes?: unknown[];
      audio?: { narrationPath?: string; bgmPath?: string; sfxCues?: unknown[] };
    };

    const fallbackModel =
      BUILTIN_VIDEO_MODELS.find((m) => m.id === body.modelId) || BUILTIN_VIDEO_MODELS[0];

    const manifest = {
      schemaVersion: '8.0.0',
      generatedAt: new Date().toISOString(),
      title: body.title || fallbackModel.name,
      styleId: body.styleId || fallbackModel.defaultStyleId || 'cinematic-3d',
      captionThemeId: body.captionThemeId || fallbackModel.defaultCaptionThemeId || 'hormozi-pop',
      aspectRatio: body.aspectRatio || fallbackModel.aspectRatio || '9:16',
      fps: body.fps || 30,
      brandPalette: body.brandPalette || null,
      scenes:
        Array.isArray(body.scenes) && body.scenes.length > 0
          ? body.scenes
          : fallbackModel.scenes,
      audio: body.audio || {},
      cliCommand:
        'node render-engine/v8_deterministic_renderer.js --manifest render_manifest_v8.json --out output_v8.mp4 --appUrl http://localhost:3000',
    };

    return NextResponse.json({
      ok: true,
      manifest,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro ao gerar manifesto v8' },
      { status: 500 }
    );
  }
}
