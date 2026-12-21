#!/usr/bin/env node
const path = require('path');
const { execFileSync } = require('child_process');

const PROJECT_DIR = __dirname;
const ROOT = path.resolve(PROJECT_DIR, '..', '..', '..');
const MANIFEST_PATH = path.join(PROJECT_DIR, 'render_manifest.json');
const OUT_MP4 = path.join(PROJECT_DIR, 'output.mp4');
const THUMB_JPG = path.join(PROJECT_DIR, 'thumbnail.jpg');
const QA_SHEET = path.join(PROJECT_DIR, 'qa_sheet_final.jpg');

async function main() {
  try {
    const res = await fetch('http://localhost:3000/api/studio/jobs/uihumIwS9oPfqNFlDY68/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-job-token': 'vt_mxxg2p91_4yvez0sx' },
      body: JSON.stringify({
        uid: 'kNpdVBbIFINV1NxPQvXYHt6pA7A2',
        brandId: 'video-turbo',
        jobToken: 'vt_mxxg2p91_4yvez0sx',
        status: 'rendering',
        workflowStepNumber: 8,
        progress: 65,
        currentStep: 'Passo 8: Renderizando 30 cenas reais 16:9 (pixar-3d · char-cartoon-creator) via /stage-render',
        log: { level: 'INFO', step: 'Passo 8', message: 'Iniciando render determinístico Full HD 1920x1080 @ 24fps.' },
      }),
    });
    console.log('[Telemetry] rendering ->', res.status, await res.text());
  } catch (e) {
    console.warn('[Telemetry] Aviso:', e.message);
  }

  execFileSync(
    'node',
    [
      path.join(ROOT, 'render-engine', 'v8_deterministic_renderer.js'),
      '--manifest', MANIFEST_PATH,
      '--out', OUT_MP4,
      '--appUrl', 'http://localhost:3000',
      '--fps', '24',
    ],
    { stdio: 'inherit' }
  );

  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', OUT_MP4, '-ss', '00:00:05.0', '-vframes', '1', '-q:v', '2', THUMB_JPG], { stdio: 'inherit' });
  execFileSync(
    'ffmpeg',
    [
      '-y', '-v', 'error',
      '-i', OUT_MP4,
      '-vf', "fps=1/5.5,scale=480:-1,drawtext=text='%{pts\\:hms}':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.7,tile=4x4",
      '-frames:v', '1',
      QA_SHEET,
    ],
    { stdio: 'inherit' }
  );
  const info = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_name,width,height,r_frame_rate', '-of', 'default=noprint_wrappers=1', OUT_MP4],
    { encoding: 'utf8' }
  );
  console.log('\n=== FFPROBE OUTPUT ===\n' + info);
}

main().catch((err) => {
  console.error('[ERRO RENDER]', err);
  process.exit(1);
});
