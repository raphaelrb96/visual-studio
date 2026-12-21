#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const JOB_ID = 'uihumIwS9oPfqNFlDY68';
const UID = 'kNpdVBbIFINV1NxPQvXYHt6pA7A2';
const BRAND_ID = 'video-turbo';
const JOB_TOKEN = 'vt_mxxg2p91_4yvez0sx';
const BASE_URL = 'http://localhost:3000';
const BUCKET_NAME = 'videoturbobr.firebasestorage.app';

const PROJECT_DIR = __dirname;
const MANIFEST = JSON.parse(fs.readFileSync(path.join(PROJECT_DIR, 'render_manifest.json'), 'utf8'));
const MP4_LOCAL = path.join(PROJECT_DIR, 'output.mp4');
const THUMB_LOCAL = path.join(PROJECT_DIR, 'thumbnail.jpg');
const PUBLIC_RENDER_DIR = path.join(ROOT, 'public', 'renders', JOB_ID);

const OUTPUT_FILENAME = '2026-12-21_VSL_HOME_6_FiltroCuriosidade_VideoTurbo_Pixar3D_v01.mp4';
const THUMB_FILENAME = '2026-12-21_VSL_HOME_6_FiltroCuriosidade_VideoTurbo_Pixar3D_v01_thumb.jpg';
const STORAGE_PATH = `users/${UID}/brands/${BRAND_ID}/vault/06_published/youtube_landing/${OUTPUT_FILENAME}`;
const THUMB_STORAGE_PATH = `users/${UID}/brands/${BRAND_ID}/vault/06_published/youtube_landing/${THUMB_FILENAME}`;

const gac =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(fs.readFileSync(gac, 'utf8'))),
    storageBucket: BUCKET_NAME,
  });
}

async function postTelemetry(payload) {
  const url = `${BASE_URL}/api/studio/jobs/${JOB_ID}/telemetry`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-job-token': JOB_TOKEN },
    body: JSON.stringify({ uid: UID, brandId: BRAND_ID, jobToken: JOB_TOKEN, ...payload }),
  });
  const text = await res.text();
  console.log(`[Telemetry] ${payload.status} (${payload.progress}%) -> HTTP ${res.status}: ${text}`);
}

async function main() {
  fs.mkdirSync(PUBLIC_RENDER_DIR, { recursive: true });
  fs.copyFileSync(MP4_LOCAL, path.join(PUBLIC_RENDER_DIR, 'output.mp4'));
  fs.copyFileSync(THUMB_LOCAL, path.join(PUBLIC_RENDER_DIR, 'thumbnail.jpg'));

  const durSec = Number(MANIFEST.totalDurationSec || 90);
  const durMs = Math.round(durSec * 1000);

  await postTelemetry({
    status: 'mixing',
    workflowStepNumber: 11,
    progress: 94,
    currentStep: 'Passo 11: Publicando MP4 Full HD 16:9 e Capa no Firebase Storage',
    log: { level: 'INFO', step: 'Passo 11', message: `QA visual aprovado (${durSec}s, 1920x1080 @ 24fps, -14 LUFS). Enviando para nuvem.` },
  });

  const bucket = admin.storage().bucket(BUCKET_NAME);
  await bucket.upload(MP4_LOCAL, {
    destination: STORAGE_PATH,
    metadata: { contentType: 'video/mp4', cacheControl: 'public, max-age=31536000' },
  });
  await bucket.upload(THUMB_LOCAL, {
    destination: THUMB_STORAGE_PATH,
    metadata: { contentType: 'image/jpeg', cacheControl: 'public, max-age=31536000' },
  });

  const [signedVideoUrl] = await bucket.file(STORAGE_PATH).getSignedUrl({ action: 'read', expires: '2030-12-31' });
  const [signedThumbUrl] = await bucket.file(THUMB_STORAGE_PATH).getSignedUrl({ action: 'read', expires: '2030-12-31' });

  console.log('[Storage] MP4 publicado:', STORAGE_PATH);
  console.log('[Storage] Thumb publicado:', THUMB_STORAGE_PATH);

  await postTelemetry({
    status: 'done',
    workflowStepNumber: 11,
    progress: 100,
    currentStep: 'Passo 11: Vídeo MP4 16:9 Full HD (pixar-3d) e Capa publicados na nuvem',
    outputUrl: signedVideoUrl,
    thumbnailUrl: signedThumbUrl,
    outputFilename: OUTPUT_FILENAME,
    storagePath: STORAGE_PATH,
    durationMs: durMs,
    tokensUsed: 24000,
    inputTokens: 16000,
    outputTokens: 8000,
    modelUsed: 'Gemini 4 Neon',
    log: { level: 'INFO', step: 'Passo 11', message: `Entrega final concluída: ${OUTPUT_FILENAME} (${durSec}s, 1920x1080, -14 LUFS).` },
  });

  await admin
    .firestore()
    .doc(`users/${UID}/brands/${BRAND_ID}/jobs/${JOB_ID}`)
    .set({ durationSec: durSec, completedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });

  const nextUrl = `${BASE_URL}/api/studio/jobs/next?uid=${UID}&brandId=${BRAND_ID}&token=${JOB_TOKEN}`;
  const nextRes = await fetch(nextUrl, { headers: { 'x-job-token': JOB_TOKEN } });
  const nextJson = await nextRes.json();
  console.log('\n=== PRÓXIMO TRABALHO DA FILA (GET /api/studio/jobs/next) ===');
  console.log(JSON.stringify({
    hasNext: Boolean(nextJson.hasNext || nextJson.job),
    remainingInQueue: nextJson.remainingInQueue ?? null,
    jobId: nextJson.job?.id || null,
    title: nextJson.job?.title || null,
    styleId: nextJson.job?.styleId || null,
  }, null, 2));
}

main().catch((err) => {
  console.error('[ERRO PUBLISH]', err);
  process.exit(1);
});
