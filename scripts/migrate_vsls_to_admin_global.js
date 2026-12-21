#!/usr/bin/env node
/**
 * Corrige o escopo dos 4 planos/jobs Micro-VSL:
 * 1. Lê os 4 documentos em `video_models/vsl-*` e DELETA-OS de `video_models`
 * 2. Garante a marca oficial `video-turbo` sob o Super ADM (`kNpdVBbIFINV1NxPQvXYHt6pA7A2` / super@admin.com)
 * 3. Grava corretamente em:
 *    - `users/kNpdVBbIFINV1NxPQvXYHt6pA7A2/brands/video-turbo/plans/vsl-*`
 *    - `users/kNpdVBbIFINV1NxPQvXYHt6pA7A2/brands/video-turbo/jobs/vsl-*`
 *    - `render_jobs/vsl-*` (com uid do Super ADM)
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

const ROOT = path.resolve(__dirname, '..');
const envPath = path.join(ROOT, '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const idx = line.indexOf('=');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const gacPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';

if (!admin.apps.length) {
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : undefined;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (privateKey && clientEmail && privateKey !== 'YOUR_PRIVATE_KEY') {
    admin.initializeApp({
      credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
    });
  } else {
    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(fs.readFileSync(gacPath, 'utf8'))),
    });
  }
}

const db = admin.firestore();
const SUPER_ADMIN_UID = 'kNpdVBbIFINV1NxPQvXYHt6pA7A2';
const BRAND_ID = 'video-turbo';
const IDS = ['vsl-home', 'vsl-agencia', 'vsl-plataforma', 'vsl-pessoal'];

async function main() {
  const nowIso = new Date().toISOString();

  // 1. Garante marca oficial Vídeo Turbo sob o Super ADM
  const brandRef = db.collection('users').doc(SUPER_ADMIN_UID).collection('brands').doc(BRAND_ID);
  await brandRef.set(
    {
      id: BRAND_ID,
      name: 'Vídeo Turbo',
      segment: 'SaaS & Agência de Produção de Vídeos',
      accentColor: '#D4AF37',
      defaultVoice: 'pt-BR-AntonioNeural',
      communication: {
        tone: 'Sofisticado, persuasivo e direto',
        channels: 'Landing Page, Reels, YouTube, Meta Ads',
        defaultCta: 'Comece agora no Vídeo Turbo',
      },
      essentialAssets: [],
      updatedAt: nowIso,
    },
    { merge: true }
  );
  console.log(`[OK] Marca oficial garantida: users/${SUPER_ADMIN_UID}/brands/${BRAND_ID}`);

  for (const id of IDS) {
    const modelRef = db.collection('video_models').doc(id);
    const snap = await modelRef.get();
    if (!snap.exists) {
      console.warn(`[AVISO] video_models/${id} não encontrado.`);
      continue;
    }

    const data = snap.data() || {};
    const { scope, category, previewTopic, isActive, ownerRole, name, ...cleanPlan } = data;
    const scenes = Array.isArray(cleanPlan.scenes) ? cleanPlan.scenes : [];

    // 2. Grava em plans do Super ADM
    await brandRef.collection('plans').doc(id).set(
      {
        ...cleanPlan,
        id,
        uid: SUPER_ADMIN_UID,
        userId: SUPER_ADMIN_UID,
        brandId: BRAND_ID,
        status: 'ready',
        updatedAt: nowIso,
      },
      { merge: true }
    );

    // 3. Grava em jobs do Super ADM e render_jobs
    const jobPayload = {
      id,
      planId: id,
      uid: SUPER_ADMIN_UID,
      userId: SUPER_ADMIN_UID,
      brandId: BRAND_ID,
      brandName: 'Vídeo Turbo',
      title: cleanPlan.title || id,
      styleId: cleanPlan.styleId || 'cinematic-3d',
      aspectRatio: cleanPlan.aspectRatio || '16:9',
      durationSec: cleanPlan.durationSec || 45,
      scenesCount: scenes.length,
      status: 'queued',
      source: 'superadmin_vsl_workflow',
      outputPublicPath: `/videos/hero/${id}.mp4`,
      createdAt: cleanPlan.createdAt || nowIso,
      updatedAt: nowIso,
    };

    await brandRef.collection('jobs').doc(id).set(jobPayload, { merge: true });
    await db.collection('render_jobs').doc(id).set(jobPayload, { merge: true });

    // 4. Deleta de video_models
    await modelRef.delete();
    console.log(`[MOVIDO -> SUPER ADM] plans/${id}, jobs/${id}, render_jobs/${id} | REMOVIDO de video_models/${id}`);
  }

  console.log('\nConcluído! Todos os 4 planos e jobs estão exclusivamente sob o Super ADM (super@admin.com).');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
