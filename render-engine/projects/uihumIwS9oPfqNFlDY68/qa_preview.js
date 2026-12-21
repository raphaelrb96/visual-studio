#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const PROJECT_DIR = __dirname;
const MANIFEST_PATH = path.join(PROJECT_DIR, 'render_manifest.json');
const QA_DIR = path.join(PROJECT_DIR, 'stage_qa');
fs.mkdirSync(QA_DIR, { recursive: true });

function findChrome() {
  const candidates = [];
  if (process.env.LOCALAPPDATA) {
    const msPw = path.join(process.env.LOCALAPPDATA, 'ms-playwright');
    if (fs.existsSync(msPw)) {
      for (const dir of fs.readdirSync(msPw).sort().reverse()) {
        if (dir.startsWith('chromium')) {
          candidates.push(path.join(msPw, dir, 'chrome-win64', 'chrome.exe'));
        }
      }
    }
  }
  candidates.push('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');
  return candidates.find((c) => fs.existsSync(c));
}

async function main() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  // 12 cenas representativas cobrindo TODAS as famílias de efeitos em pixar-3d 16:9
  const sampleOrders = [1, 2, 5, 7, 9, 10, 11, 12, 16, 18, 21, 28];
  const samples = sampleOrders.map((ord) => manifest.scenes.find((s) => s.order === ord)).filter(Boolean);

  const chrome = findChrome();
  const browser = await chromium.launch({
    headless: true,
    ...(chrome ? { executablePath: chrome } : {}),
    args: ['--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--force-device-scale-factor=1'],
  });

  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.goto('http://localhost:3000/stage-render?aspect=16:9', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForFunction(() => Boolean(window.__VT_STAGE_READY), { timeout: 30000 });

    const shotPaths = [];
    for (const sc of samples) {
      await page.evaluate(
        async (payload) => {
          await window.__VT_LOAD_SCENE(payload);
        },
        {
          scene: sc,
          prevScene: null,
          model: manifest.model,
          styleId: manifest.styleId,
          brandPalette: manifest.brandPalette,
          brandLogoUrl: manifest.brandLogoUrl,
          captionThemeId: manifest.captionThemeId,
          aspectRatio: '16:9',
          mediaOverrides: sc.mediaOverrides,
          wordTimings: sc.wordTimings,
        }
      );

      const t = Math.min(sc.durationSec * 0.62, 1.85);
      await page.evaluate(async (timeSec) => {
        await window.__VT_SEEK(timeSec);
        await new Promise((r) => setTimeout(r, 80));
        await window.__VT_SEEK(timeSec);
      }, t);

      const outPath = path.join(QA_DIR, `s${String(sc.order).padStart(2, '0')}.jpg`);
      await page.screenshot({ path: outPath, type: 'jpeg', quality: 90 });
      shotPaths.push(outPath);
      console.log(`  [QA Cena ${String(sc.order).padStart(2, '0')}/30 · ${sc.effectId}] t=${t.toFixed(2)}s OK`);
    }

    const gridPath = path.join(QA_DIR, 'pre_render_qa_12.jpg');
    const inputs = shotPaths.flatMap((p) => ['-i', p]);
    const layout = shotPaths.map((_, idx) => `${(idx % 4) * 480}_${Math.floor(idx / 4) * 270}`).join('|');
    const filter =
      shotPaths.map((_, idx) => `[${idx}:v]scale=480:270[v${idx}]`).join(';') +
      ';' +
      shotPaths.map((_, idx) => `[v${idx}]`).join('') +
      `xstack=inputs=${shotPaths.length}:layout=${layout}:fill=black[out]`;
    execFileSync('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', filter, '-map', '[out]', '-q:v', '2', gridPath], {
      stdio: 'inherit',
    });
    console.log('[OK] Grade QA pré-render salva em:', gridPath);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('[ERRO QA]', err);
  process.exit(1);
});
