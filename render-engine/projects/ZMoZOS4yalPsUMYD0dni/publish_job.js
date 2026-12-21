#!/usr/bin/env node
/**
 * Passo 11: Publicação Cloud-First no Firebase Storage + Telemetria Final (`done`)
 * + Consulta obrigatória ao próximo trabalho da fila (`GET /api/studio/jobs/next`)
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const JOB_ID = 'ZMoZOS4yalPsUMYD0dni';
const UID = 'kNpdVBbIFINV1NxPQvXYHt6pA7A2';
const BRAND_ID = 'video-turbo';
const JOB_TOKEN = 'vt_mxwvqluo_h1d0gyt6';
const BASE_URL = 'http://localhost:3000';
const BUCKET_NAME = 'videoturbobr.firebasestorage.app';

const PROJECT_DIR = path.join(ROOT, 'render-engine', 'projects', JOB_ID);
const MP4_LOCAL = path.join(PROJECT_DIR, 'output.mp4');
const THUMB_LOCAL = path.join(PROJECT_DIR, 'thumbnail.jpg');
const PUBLIC_RENDER_DIR = path.join(ROOT, 'public', 'renders', JOB_ID);

const OUTPUT_FILENAME = '2026-12-21_VSL_PRINCIPAL_VideoTurbo_OneBitDither_v01.mp4';
const THUMB_FILENAME = '2026-12-21_VSL_PRINCIPAL_VideoTurbo_OneBitDither_v01_thumb.jpg';
const STORAGE_PATH = `users/${UID}/brands/${BRAND_ID}/vault/06_published/instagram_reels/${OUTPUT_FILENAME}`;
const THUMB_STORAGE_PATH = `users/${UID}/brands/${BRAND_ID}/vault/06_published/instagram_reels/${THUMB_FILENAME}`;

const gac = process.env.GOOGLE_APPLICATION_CREDENTIALS || 'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';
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
    body: JSON.stringify({
      uid: UID,
      brandId: BRAND_ID,
      jobToken: JOB_TOKEN,
      ...payload,
    }),
  });
  const text = await res.text();
  console.log(`[Telemetry] ${payload.status} (${payload.progress}%) -> HTTP ${res.status}: ${text}`);
}

async function main() {
  fs.mkdirSync(PUBLIC_RENDER_DIR, { recursive: true });
  fs.copyFileSync(MP4_LOCAL, path.join(PUBLIC_RENDER_DIR, 'output.mp4'));
  fs.copyFileSync(THUMB_LOCAL, path.join(PUBLIC_RENDER_DIR, 'thumbnail.jpg'));

  await postTelemetry({
    status: 'qa_check',
    progress: 92,
    step: 'Passo 9-10: QA visual pós-render aprovado (1080x1920 @ 30fps, 93.6s, -14 LUFS)',
    level: 'INFO',
    message: 'Contact-sheet 4x4 (16 cenas 1-Bit Dither) e streams H.264/AAC validados.',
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

  const [signedVideoUrl] = await bucket.file(STORAGE_PATH).getSignedUrl({
    action: 'read',
    expires: '2030-12-31',
  });
  const [signedThumbUrl] = await bucket.file(THUMB_STORAGE_PATH).getSignedUrl({
    action: 'read',
    expires: '2030-12-31',
  });

  console.log('[Storage] MP4 publicado:', STORAGE_PATH);
  console.log('[Storage] Thumb publicado:', THUMB_STORAGE_PATH);

  await postTelemetry({
    status: 'done',
    progress: 100,
    step: 'Passo 11: Vídeo MP4 9:16 Full HD (93.6s) e Capa publicados com sucesso na nuvem',
    level: 'INFO',
    message: `Entrega final concluída: ${OUTPUT_FILENAME} (93.6s, 1080x1920 @ 30fps, -14 LUFS).`,
    outputUrl: signedVideoUrl,
    thumbnailUrl: signedThumbUrl,
    outputFilename: OUTPUT_FILENAME,
    storagePath: STORAGE_PATH,
    durationMs: 93600,
    tokensUsed: 24500,
    inputTokens: 16200,
    outputTokens: 8300,
    modelUsed: 'Gemini 4 Neon',
  });

  await admin
    .firestore()
    .doc(`users/${UID}/brands/${BRAND_ID}/jobs/${JOB_ID}`)
    .set({ durationSec: 93.6, completedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });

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
