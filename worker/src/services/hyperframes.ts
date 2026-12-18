import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export interface FrameCompileConfig {
  resolution: { width: number; height: number };
  fps: number;
  totalDuration: number;
  appUrl?: string;
  styleId?: string;
  brandPalette?: { primary?: string; accent?: string; secondary?: string } | null;
  aspectRatio?: '9:16' | '16:9' | '1:1';
}

/**
 * Etapa 16 (v8.0): Compilação Determinística Real WebGL/HDRI/GLB/GSAP -> Sequência PNG frame_%05d.png
 * Aciona `render-engine/v8_deterministic_renderer.js` apontando para `/stage-render`
 * para rasterizar todas as camadas (Mundos, Efeitos, Objetos, Personagens e Textos Animados).
 */
export async function compileHyperframesSequence(
  scenes: any[],
  preset: any,
  config: FrameCompileConfig,
  outputDir: string
): Promise<string> {
  fs.mkdirSync(outputDir, { recursive: true });
  const framesPattern = path.join(outputDir, 'frame_%05d.png');
  const manifestPath = path.join(outputDir, 'v8_render_manifest.json');

  const aspectRatio: '9:16' | '16:9' | '1:1' =
    config.aspectRatio ||
    (config.resolution.width > config.resolution.height
      ? '16:9'
      : config.resolution.width === config.resolution.height
        ? '1:1'
        : '9:16');

  const manifest = {
    schemaVersion: '8.0.0',
    styleId: config.styleId || (typeof preset === 'string' ? preset : preset?.styleId) || 'cinematic-3d',
    brandPalette: config.brandPalette || null,
    aspectRatio,
    fps: config.fps || 30,
    scenes: scenes.map((sc: any, idx: number) => ({
      order: idx + 1,
      effectId: sc.effectId || sc.visualArchetype || 'cover-star',
      title: sc.title || `Cena ${idx + 1}`,
      headline: sc.headline || sc.text?.slice(0, 32) || '',
      narrationText: sc.text || sc.narrationText || '',
      startSec: sc.startSec ?? 0,
      durationSec: sc.durationSec || 4,
      act: sc.act || 'demo',
      worldId: sc.worldId,
      cameraMove: sc.cameraMove,
      characterBindings: sc.characterBindings,
      propBindings: sc.propBindings,
      animatedTextLayers: sc.animatedTextLayers,
      wordTimings: sc.wordTimings,
    })),
  };

  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  const rendererScript = path.resolve(
    process.cwd(),
    '..',
    'render-engine',
    'v8_deterministic_renderer.js'
  );
  const altRendererScript = path.resolve(
    process.cwd(),
    'render-engine',
    'v8_deterministic_renderer.js'
  );
  const scriptToRun = fs.existsSync(rendererScript) ? rendererScript : altRendererScript;

  const appUrl = config.appUrl || process.env.STUDIO_APP_URL || 'http://localhost:3000';
  console.log(
    `[HyperFrames v8.0] Rasterizando ${scenes.length} cenas a ${config.fps} FPS (${config.resolution.width}x${config.resolution.height}) via ${appUrl}/stage-render`
  );

  if (fs.existsSync(scriptToRun)) {
    await execFileAsync(
      process.execPath,
      [
        scriptToRun,
        '--manifest',
        manifestPath,
        '--framesDir',
        outputDir,
        '--appUrl',
        appUrl,
        '--fps',
        String(config.fps || 30),
      ],
      { timeout: 10 * 60 * 1000 }
    );
  } else {
    throw new Error(`Script renderizador v8 não encontrado em ${scriptToRun}`);
  }

  return framesPattern;
}
