#!/usr/bin/env node
/**
 * 1. Gera o arquivo oficial da logomarca Vídeo Turbo (SVG vetorial de alta definição)
 * 2. Faz upload para o Firebase Storage (`global/brand-assets/video-turbo-logo.svg`)
 * 3. Atualiza a marca principal do Super ADM (`users/kNpdVBbIFINV1NxPQvXYHt6pA7A2/brands/video-turbo`) com `logoUrl`
 * 4. Refaz os 4 planejamentos (`vsl-*`) em formato vertical 9:16 com a logomarca oficial vinculada e 100% marca "Vídeo Turbo".
 */
const crypto = require('crypto');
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

const BUCKET_NAME =
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'videoturbobr.firebasestorage.app';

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
      storageBucket: BUCKET_NAME,
    });
  } else {
    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(fs.readFileSync(gacPath, 'utf8'))),
      storageBucket: BUCKET_NAME,
    });
  }
}

const db = admin.firestore();
const bucket = admin.storage().bucket(BUCKET_NAME);
const SUPER_ADMIN_UID = 'kNpdVBbIFINV1NxPQvXYHt6pA7A2';
const BRAND_ID = 'video-turbo';

const OFFICIAL_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#141418"/>
      <stop offset="100%" stop-color="#050507"/>
    </linearGradient>
    <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFF5CF"/>
      <stop offset="50%" stop-color="#E5B84B"/>
      <stop offset="100%" stop-color="#9C6E18"/>
    </linearGradient>
    <mask id="boltCut">
      <rect width="512" height="512" fill="white"/>
      <path d="M235 219L302 256L235 293V219Z" fill="black"/>
    </mask>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bgGrad)" stroke="#D4AF37" stroke-width="10"/>
  <g transform="translate(80, 64) scale(11.5)">
    <path d="M19.8 4.2C20.2 3.7 20.9 4.0 20.8 4.7L18.4 13.5H25.2C25.8 13.5 26.2 14.2 25.8 14.7L12.6 27.9C12.1 28.4 11.4 28.0 11.6 27.3L14.2 18.3H7.2C6.6 18.3 6.2 17.6 6.6 17.1L19.8 4.2Z" fill="url(#goldGrad)"/>
    <path d="M14.7 13.7L18.9 16.0L14.7 18.3V13.7Z" fill="#050507"/>
  </g>
</svg>`;

async function uploadOfficialLogo() {
  const storagePath = 'global/brand-assets/video-turbo-logo.svg';
  const token = crypto.randomUUID();
  const file = bucket.file(storagePath);

  await file.save(Buffer.from(OFFICIAL_LOGO_SVG, 'utf8'), {
    metadata: {
      contentType: 'image/svg+xml',
      metadata: {
        firebaseStorageDownloadTokens: token,
      },
    },
  });

  const logoUrl = `https://firebasestorage.googleapis.com/v0/b/${BUCKET_NAME}/o/${encodeURIComponent(storagePath)}?alt=media&token=${token}`;
  console.log('[STORAGE OK] Logo oficial enviada:', logoUrl);
  return { logoUrl, storagePath };
}

async function main() {
  const nowIso = new Date().toISOString();
  const { logoUrl, storagePath } = await uploadOfficialLogo();

  // 1. Atualiza a marca oficial Vídeo Turbo do Super ADM com a logomarca
  const brandRef = db.collection('users').doc(SUPER_ADMIN_UID).collection('brands').doc(BRAND_ID);
  await brandRef.set(
    {
      id: BRAND_ID,
      name: 'Vídeo Turbo',
      segment: 'SaaS & Agência de Produção de Vídeos',
      accentColor: '#D4AF37',
      logoUrl,
      logoStoragePath: storagePath,
      defaultVoice: 'pt-BR-AntonioNeural',
      communication: {
        tone: 'Sofisticado, persuasivo e direto',
        channels: 'Landing Page, Reels, YouTube, Meta Ads',
        defaultCta: 'Comece agora no Vídeo Turbo',
      },
      essentialAssets: [
        {
          id: 'video-turbo-official-logo',
          name: 'Logomarca Oficial Vídeo Turbo',
          type: 'logo',
          url: logoUrl,
          storagePath,
        },
      ],
      updatedAt: nowIso,
    },
    { merge: true }
  );
  console.log(`[BRAND OK] users/${SUPER_ADMIN_UID}/brands/${BRAND_ID} atualizada com logoUrl.`);

  // 2. Refaz os 4 planejamentos em 9:16 com a logomarca oficial vinculada
  const plansCol = brandRef.collection('plans');
  const existingIds = ['vsl-home', 'vsl-agencia', 'vsl-plataforma', 'vsl-pessoal'];

  for (const id of existingIds) {
    const snap = await plansCol.doc(id).get();
    if (!snap.exists) continue;
    const data = snap.data() || {};
    await plansCol.doc(id).set(
      {
        ...data,
        aspectRatio: '9:16',
        brandName: 'Vídeo Turbo',
        logoUrl,
        logoPath: logoUrl,
        production_config: {
          ...(data.production_config || {}),
          aspect_ratio: '9:16',
          brand_logo_url: logoUrl,
        },
        updatedAt: nowIso,
      },
      { merge: true }
    );
    console.log(`[PLAN OK] plans/${id} atualizado (9:16 + logoUrl Vídeo Turbo)`);
  }

  console.log('\nTudo atualizado: Logomarca oficial no Storage + Marca Vídeo Turbo + 4 Planejamentos 9:16!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
