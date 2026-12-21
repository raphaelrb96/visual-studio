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
  execFileSync('node', [path.join(PROJECT_DIR, 'run_render.js'), '--prepare-only'], { stdio: 'inherit' });
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));

  // TODAS as 23 cenas do plano vsl-home-2 (auditoria visual 100% completa antes do render!)
  const samples = manifest.scenes;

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
    for (let i = 0; i < samples.length; i++) {
      const sc = samples[i];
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

      const t = Math.min(sc.durationSec * 0.62, 2.0);
      await page.evaluate(async (timeSec) => {
        await window.__VT_SEEK(timeSec);
        await new Promise((r) => setTimeout(r, 90));
        await window.__VT_SEEK(timeSec);
      }, t);

      const outPath = path.join(QA_DIR, `all_${String(sc.order).padStart(2, '0')}.jpg`);
      await page.screenshot({ path: outPath, type: 'jpeg', quality: 90 });
      shotPaths.push(outPath);
      console.log(`  [QA ${String(sc.order).padStart(2, '0')}/23 · ${sc.effectId}] t=${t.toFixed(2)}s OK`);
    }

    const buildGrid = (paths, outFile) => {
      const cols = 4;
      const rows = Math.ceil(paths.length / cols);
      const inputs = paths.flatMap((p) => ['-i', p]);
      const layout = paths
        .map((_, idx) => `${(idx % cols) * 480}_${Math.floor(idx / cols) * 270}`)
        .join('|');
      const filter =
        paths.map((_, idx) => `[${idx}:v]scale=480:270[v${idx}]`).join(';') +
        ';' +
        paths.map((_, idx) => `[v${idx}]`).join('') +
        `xstack=inputs=${paths.length}:layout=${layout}:fill=black[out]`;
      execFileSync('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', filter, '-map', '[out]', '-q:v', '2', outFile], {
        stdio: 'inherit',
      });
      console.log('[OK] Grade QA salva em:', outFile);
    };

    buildGrid(shotPaths.slice(0, 12), path.join(QA_DIR, 'pre_render_qa_part1.jpg'));
    buildGrid(shotPaths.slice(12), path.join(QA_DIR, 'pre_render_qa_part2.jpg'));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('[ERRO QA]', err);
  process.exit(1);
});
