/**
 * Sincroniza a coleção `ai_models` no Firestore deixando ativos (isActive: true)
 * EXCLUSIVAMENTE os modelos reais instalados e funcionando na infraestrutura.
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

// Carrega .env.local
const envPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

if (!admin.apps.length) {
  const saRaw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (saRaw) {
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(saRaw)) });
  } else {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
      }),
    });
  }
}

const db = admin.firestore();

const REAL_ACTIVE_MODELS = [
  {
    id: 'qwen2.5-7b-instruct',
    modelId: 'qwen2.5-7b-instruct',
    displayName: 'Qwen 2.5 7B Instruct',
    badge: 'Padrão GPU',
    provider: 'self_hosted_oss',
    category: 'text',
    isActive: true,
  },
  {
    id: 'edge-tts',
    modelId: 'edge-tts',
    displayName: 'Edge TTS Neural (PT-BR)',
    badge: 'Estúdio · Grátis',
    provider: 'self_hosted_oss',
    category: 'audio',
    isActive: true,
  },
  {
    id: 'xtts-v2',
    modelId: 'xtts-v2',
    displayName: 'Coqui XTTS-v2 (GPU)',
    badge: 'Clonagem + PT-BR',
    provider: 'self_hosted_oss',
    category: 'audio',
    isActive: true,
  },
  {
    id: 'flux-1-schnell',
    modelId: 'flux-1-schnell',
    displayName: 'FLUX.1 Schnell (Apache 2.0)',
    badge: 'Padrão GPU · Alta Qualidade',
    provider: 'self_hosted_oss',
    category: 'image',
    isActive: true,
  },
  {
    id: 'sdxl-turbo',
    modelId: 'sdxl-turbo',
    displayName: 'SDXL-Turbo (FP16)',
    badge: 'GPU · ~2s',
    provider: 'self_hosted_oss',
    category: 'image',
    isActive: true,
  },
  {
    id: 'wan-2.1-t2v-1.3b',
    modelId: 'wan-2.1-t2v-1.3b',
    displayName: 'Wan 2.1 T2V (1.3B · Apache 2.0)',
    badge: 'Padrão GPU',
    provider: 'self_hosted_oss',
    category: 'video',
    isActive: true,
  },
  {
    id: 'gemma-4-26b-a4b-it',
    modelId: 'gemma-4-26b-a4b-it',
    displayName: 'Gemma 4 26B A4B MoE (Padrão · Grátis)',
    badge: 'Padrão Gemini · Free Tier',
    provider: 'gemini_byok',
    category: 'text',
    isActive: true,
  },
  {
    id: 'gemma-4-31b-it',
    modelId: 'gemma-4-31b-it',
    displayName: 'Gemma 4 31B Dense (Grátis)',
    badge: 'Gemini API · Free Tier',
    provider: 'gemini_byok',
    category: 'text',
    isActive: true,
  },
  {
    id: 'gemini-helium',
    modelId: 'gemini-helium',
    displayName: 'Gemini Helium (~530 t/s)',
    badge: 'Sua Chave · Rápido',
    provider: 'gemini_byok',
    category: 'text',
    isActive: true,
  },
  {
    id: 'gemini-3.5-flash-lite',
    modelId: 'gemini-3.5-flash-lite',
    displayName: 'Gemini 3.5 Flash-Lite (~350 t/s)',
    badge: 'Sua Chave · Econômico',
    provider: 'gemini_byok',
    category: 'text',
    isActive: true,
  },
  {
    id: 'gemini-4-neon',
    modelId: 'gemini-4-neon',
    displayName: 'Gemini 4 Neon (~160 t/s)',
    badge: 'Sua Chave · Fronteira',
    provider: 'gemini_byok',
    category: 'text',
    isActive: true,
  },
];

async function main() {
  const realIds = new Set(REAL_ACTIVE_MODELS.map((m) => m.id));
  const snap = await db.collection('ai_models').get();
  const batch = db.batch();
  let disabledCount = 0;

  for (const doc of snap.docs) {
    if (!realIds.has(doc.id)) {
      batch.set(doc.ref, { isActive: false, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      disabledCount++;
    }
  }

  for (const m of REAL_ACTIVE_MODELS) {
    const ref = db.collection('ai_models').doc(m.id);
    batch.set(ref, { ...m, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
  }

  await batch.commit();
  console.log(`Sincronizado! ${REAL_ACTIVE_MODELS.length} modelos reais ativos; ${disabledCount} modelos de fachada desativados.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
