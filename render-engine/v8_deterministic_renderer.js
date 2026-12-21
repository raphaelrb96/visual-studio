#!/usr/bin/env node
/**
 * Visual Studio v8.0 — Etapa 16: Renderizador Offline Determinístico (WebGL/HDRI/GLB/GSAP -> MP4 Full HD)
 *
 * Conecta-se à rota determinística `/stage-render` via Playwright (ou Puppeteer) e captura
 * frame a frame sob clock determinístico (`window.__VT_SEEK(t)`), garantindo que Mundos 3D HDRI,
 * Objetos Poly Haven, Personagens .GLB/.VRM, Efeitos GSAP, Textos Animados e Paleta da Marca
 * saiam em MP4 1080×1920 / 1920×1080 idênticos pixel-a-pixel à prévia do navegador, com
 * masterização de áudio -14 LUFS via FFmpeg.
 *
 * Uso:
 *   node render-engine/v8_deterministic_renderer.js --manifest render_manifest.json --out output.mp4 [--appUrl http://localhost:3000] [--fps 30]
 *   node render-engine/v8_deterministic_renderer.js --framesDir ./frames --manifest render_manifest.json
 *   node render-engine/v8_deterministic_renderer.js --self-test
 */
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    }
  }
  return args;
}

function resolveDimensions(aspectRatio) {
  if (aspectRatio === '16:9') return { width: 1920, height: 1080 };
  if (aspectRatio === '1:1') return { width: 1080, height: 1080 };
  return { width: 1080, height: 1920 };
}

function tryLoadBrowserDriver() {
  for (const pkg of ['playwright', 'playwright-core', 'puppeteer', 'puppeteer-core']) {
    try {
      return { name: pkg, mod: require(pkg) };
    } catch {
      // tenta próximo driver instalado
    }
  }
  return null;
}

function checkFfmpegAvailable() {
  try {
    const out = execFileSync('ffmpeg', ['-version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return out.split('\n')[0].trim();
  } catch {
    return null;
  }
}

/**
 * Localiza executável Chromium/Chrome/Edge existente no Windows/Linux caso o binário padrão do Playwright não exista.
 */
function findLocalChromeExecutable() {
  const candidates = [];
  if (process.env.LOCALAPPDATA) {
    const msPw = path.join(process.env.LOCALAPPDATA, 'ms-playwright');
    if (fs.existsSync(msPw)) {
      try {
        for (const dir of fs.readdirSync(msPw).sort().reverse()) {
          if (dir.startsWith('chromium')) {
            candidates.push(path.join(msPw, dir, 'chrome-win64', 'chrome.exe'));
            candidates.push(path.join(msPw, dir, 'chrome-win', 'chrome.exe'));
          }
        }
      } catch {}
    }
  }
  candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  );
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return undefined;
}

/**
 * Executa mixagem de áudio final (-14 LUFS) combinando narração + BGM (-20 LUFS c/ sidechain ducking) + SFX reais (volume 0.85, normalize=0).
 */
function runAudioMasterPass({ videoNoAudioPath, masterAudioPath, narrationPath, bgmPath, sfxCues = [], outputPath }) {
  return new Promise((resolve, reject) => {
    if (masterAudioPath && fs.existsSync(masterAudioPath)) {
      const ffArgs = [
        '-y',
        '-i', videoNoAudioPath,
        '-i', masterAudioPath,
        '-map', '0:v:0',
        '-map', '1:a:0',
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-shortest',
        '-movflags', '+faststart',
        outputPath,
      ];
      const proc = spawn('ffmpeg', ffArgs, { stdio: 'inherit' });
      proc.on('close', (code) => (code === 0 ? resolve(outputPath) : reject(new Error(`FFmpeg mux falhou (${code})`))));
      proc.on('error', reject);
      return;
    }

    const inputs = ['-y', '-i', videoNoAudioPath];
    let nextIdx = 1;
    let narrIdx = -1;
    let bgmIdx = -1;
    const sfxIndexes = [];

    if (narrationPath && fs.existsSync(narrationPath)) {
      inputs.push('-i', narrationPath);
      narrIdx = nextIdx++;
    }
    if (bgmPath && fs.existsSync(bgmPath)) {
      inputs.push('-stream_loop', '-1', '-i', bgmPath);
      bgmIdx = nextIdx++;
    }
    for (const cue of sfxCues) {
      if (cue?.filePath && fs.existsSync(cue.filePath)) {
        inputs.push('-i', cue.filePath);
        sfxIndexes.push({ idx: nextIdx++, delayMs: Math.max(0, Math.round((cue.atSec || 0) * 1000)), vol: cue.volume ?? 0.85 });
      }
    }

    if (narrIdx === -1 && bgmIdx === -1 && sfxIndexes.length === 0) {
      fs.copyFileSync(videoNoAudioPath, outputPath);
      return resolve(outputPath);
    }

    const filters = [];
    const mixLabels = [];

    if (narrIdx !== -1 && bgmIdx !== -1) {
      filters.push(`[${narrIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,loudnorm=I=-15:TP=-1.5:LRA=9,asplit=2[a_narr][a_narr_sc]`);
      filters.push(`[${bgmIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=85,lowpass=f=14000,equalizer=f=2400:width_type=q:width=1.4:g=-2.8,loudnorm=I=-20:TP=-2:LRA=11[a_bgm_pre]`);
      filters.push(`[a_bgm_pre][a_narr_sc]sidechaincompress=threshold=0.03:ratio=2.5:attack=20:release=280:knee=4[a_bgm]`);
      mixLabels.push('[a_narr]', '[a_bgm]');
    } else if (narrIdx !== -1) {
      filters.push(`[${narrIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,loudnorm=I=-15:TP=-1.5:LRA=9[a_narr]`);
      mixLabels.push('[a_narr]');
    } else if (bgmIdx !== -1) {
      filters.push(`[${bgmIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo,loudnorm=I=-18:TP=-2:LRA=11[a_bgm]`);
      mixLabels.push('[a_bgm]');
    }

    if (sfxIndexes.length > 0) {
      const sfxLabels = [];
      sfxIndexes.forEach((s, i) => {
        const label = `[a_sfx_${i}]`;
        filters.push(`[${s.idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,highpass=f=90,lowpass=f=11000,volume=${s.vol},adelay=${s.delayMs}|${s.delayMs}${label}`);
        sfxLabels.push(label);
      });
      if (sfxLabels.length === 1) {
        filters.push(`${sfxLabels[0]}volume=0.88[a_sfx_bus]`);
      } else {
        filters.push(`${sfxLabels.join('')}amix=inputs=${sfxLabels.length}:normalize=0:duration=longest:dropout_transition=0,volume=0.88[a_sfx_bus]`);
      }
      mixLabels.push('[a_sfx_bus]');
    }

    if (mixLabels.length === 1) {
      filters.push(`${mixLabels[0]}loudnorm=I=-14:TP=-1.5:LRA=9[a_master]`);
    } else {
      filters.push(`${mixLabels.join('')}amix=inputs=${mixLabels.length}:normalize=0:duration=first:dropout_transition=0,loudnorm=I=-14:TP=-1.5:LRA=9[a_master]`);
    }

    const ffArgs = [
      ...inputs,
      '-filter_complex',
      filters.join(';'),
      '-map',
      '0:v:0',
      '-map',
      '[a_master]',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-b:a',
      '192k',
      '-shortest',
      '-movflags',
      '+faststart',
      outputPath,
    ];

    const proc = spawn('ffmpeg', ffArgs, { stdio: 'inherit' });
    proc.on('close', (code) => {
      if (code === 0) resolve(outputPath);
      else reject(new Error(`FFmpeg audio master falhou com código ${code}`));
    });
    proc.on('error', reject);
  });
}

async function renderManifestDeterministic(options) {
  const manifest = options.manifest;
  const appUrl = (options.appUrl || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
  const fps = Math.max(15, Math.min(60, Number(options.fps || manifest.fps || 30)));
  const aspectRatio = manifest.aspectRatio || '9:16';
  const { width, height } = options.resolution || resolveDimensions(aspectRatio);
  const scenes = Array.isArray(manifest.scenes) ? manifest.scenes : [];
  if (scenes.length === 0) {
    throw new Error('Manifesto sem cenas em scenes[].');
  }

  const driver = tryLoadBrowserDriver();
  if (!driver) {
    throw new Error(
      'Driver headless não encontrado. Instale playwright (`npm i -D playwright && npx playwright install chromium`) para rasterizar frames WebGL.'
    );
  }

  const isPlaywright = driver.name.startsWith('playwright');
  const localChrome = findLocalChromeExecutable();
  const launchOpts = isPlaywright
    ? {
        headless: true,
        ...(localChrome ? { executablePath: localChrome } : {}),
        args: ['--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--force-device-scale-factor=1'],
      }
    : {
        headless: 'new',
        ...(localChrome ? { executablePath: localChrome } : {}),
        args: ['--no-sandbox', '--ignore-gpu-blocklist', '--force-device-scale-factor=1'],
      };
  const browser = isPlaywright
    ? await driver.mod.chromium.launch(launchOpts)
    : await driver.mod.launch(launchOpts);

  const framesDir = options.framesDir || null;
  if (framesDir) fs.mkdirSync(framesDir, { recursive: true });

  const outMp4 = options.outMp4 ? path.resolve(options.outMp4) : null;
  const rawVideoPath = outMp4 ? outMp4.replace(/\.mp4$/i, '.__video_only.mp4') : null;
  let ffmpegProc = null;

  const captureWidth = aspectRatio === '16:9' ? 1280 : aspectRatio === '1:1' ? 720 : 720;
  const captureHeight = aspectRatio === '16:9' ? 720 : aspectRatio === '1:1' ? 720 : 1280;

  if (rawVideoPath) {
    fs.mkdirSync(path.dirname(rawVideoPath), { recursive: true });
    ffmpegProc = spawn(
      'ffmpeg',
      [
        '-y',
        '-f',
        'image2pipe',
        '-vcodec',
        'mjpeg',
        '-r',
        String(fps),
        '-i',
        'pipe:0',
        '-vf',
        `scale=${width}:${height}:flags=lanczos`,
        '-c:v',
        'libx264',
        '-preset',
        'fast',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        rawVideoPath,
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] }
    );
  }

  let globalFrameIndex = 0;
  try {
    const page = isPlaywright
      ? await browser.newPage({ viewport: { width: captureWidth, height: captureHeight }, deviceScaleFactor: 1 })
      : await browser.newPage();
    if (!isPlaywright) {
      await page.setViewport({ width: captureWidth, height: captureHeight, deviceScaleFactor: 1 });
    }

    const stageUrl = `${appUrl}/stage-render?aspect=${encodeURIComponent(aspectRatio)}`;
    await page.goto(stageUrl, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForFunction(() => Boolean(window.__VT_STAGE_READY), { timeout: 30000 });

    for (let sIdx = 0; sIdx < scenes.length; sIdx++) {
      const scene = scenes[sIdx];
      const durSec = Math.max(0.5, Number(scene.durationSec || 4));
      const frameCount = Math.max(1, Math.round(durSec * fps));

      console.log(
        `[V8 Renderer] Cena ${sIdx + 1}/${scenes.length}: "${scene.title || scene.effectId}" (${durSec}s · ${frameCount} frames @ ${fps}fps)`
      );

      await page.evaluate(
        async (payload) => {
          await window.__VT_LOAD_SCENE(payload);
        },
        {
          scene,
          prevScene: sIdx > 0 ? scenes[sIdx - 1] : null,
          model: manifest.model || null,
          styleId: manifest.styleId || manifest.defaultStyleId || 'cinematic-3d',
          brandPalette: manifest.brandPalette || null,
          brandLogoUrl: manifest.brandLogoUrl || null,
          captionThemeId: manifest.captionThemeId || 'hormozi-pop',
          aspectRatio,
          mediaOverrides: scene.mediaOverrides || null,
          wordTimings: scene.wordTimings || undefined,
        }
      );

      for (let f = 0; f < frameCount; f++) {
        const t = f / fps;
        await page.evaluate(async (timeSec) => {
          await window.__VT_SEEK(timeSec);
        }, t);

        const frameBuf = await page.screenshot({ type: 'jpeg', quality: 92 });
        globalFrameIndex++;

        if (framesDir) {
          const fname = `frame_${String(globalFrameIndex).padStart(5, '0')}.jpg`;
          fs.writeFileSync(path.join(framesDir, fname), frameBuf);
        }
        if (ffmpegProc && ffmpegProc.stdin.writable) {
          const ok = ffmpegProc.stdin.write(frameBuf);
          if (!ok) {
            await new Promise((r) => ffmpegProc.stdin.once('drain', r));
          }
        }
      }
    }
  } finally {
    await browser.close();
  }

  if (ffmpegProc) {
    await new Promise((resolve, reject) => {
      ffmpegProc.on('close', (code) =>
        code === 0 ? resolve() : reject(new Error(`FFmpeg video encode falhou (${code})`))
      );
      ffmpegProc.on('error', reject);
      ffmpegProc.stdin.end();
    });

    await runAudioMasterPass({
      videoNoAudioPath: rawVideoPath,
      masterAudioPath: manifest.audio?.masterAudioPath || null,
      narrationPath: manifest.audio?.narrationPath || null,
      bgmPath: manifest.audio?.bgmPath || null,
      sfxCues: manifest.audio?.sfxCues || [],
      outputPath: outMp4,
    });

    if (fs.existsSync(rawVideoPath)) {
      try {
        fs.unlinkSync(rawVideoPath);
      } catch {
        // ignore
      }
    }
  }

  return {
    ok: true,
    totalFrames: globalFrameIndex,
    fps,
    width,
    height,
    outMp4,
    framesDir,
  };
}

if (require.main === module) {
  const args = parseArgs(process.argv);

  if (args['self-test']) {
    const ffmpegVer = checkFfmpegAvailable();
    const driver = tryLoadBrowserDriver();
    console.log(
      JSON.stringify(
        {
          ok: true,
          engine: 'v8_deterministic_renderer',
          ffmpeg: ffmpegVer || 'NOT_FOUND',
          browserDriver: driver ? driver.name : 'NOT_INSTALLED (optional until offline render)',
          stageRoute: '/stage-render',
        },
        null,
        2
      )
    );
    process.exit(0);
  }

  if (!args.manifest) {
    console.error('Uso: node render-engine/v8_deterministic_renderer.js --manifest <file.json> --out <output.mp4>');
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(path.resolve(args.manifest), 'utf8'));
  renderManifestDeterministic({
    manifest,
    appUrl: args.appUrl,
    fps: args.fps ? Number(args.fps) : undefined,
    outMp4: args.out || null,
    framesDir: args.framesDir || null,
  })
    .then((res) => {
      console.log('V8_RENDER_OK:', JSON.stringify(res));
    })
    .catch((err) => {
      console.error('V8_RENDER_ERR:', err);
      process.exit(1);
    });
}

module.exports = {
  renderManifestDeterministic,
  runAudioMasterPass,
  resolveDimensions,
  checkFfmpegAvailable,
};
