/**
 * Seed oficial do VideoTurbo via Firebase Admin SDK.
 * Popula coleções globais da plataforma + coleções privadas do usuário.
 * Uso: node scripts/seed-firestore.js <UID>
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

// Carrega .env.local manualmente (sem depender de dotenv)
function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const targetUid = process.argv[2] || '6f8sMGzZvjQZ9dS85r3n8xp04St2';

if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    }),
  });
}

const db = admin.firestore();
const auth = admin.auth();

async function seedGlobalStyles() {
  const registryPath = path.join(process.cwd(), 'render-engine', 'styles', 'registry.json');
  if (!fs.existsSync(registryPath)) {
    console.warn('registry.json não encontrado.');
    return 0;
  }
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  const styles = registry.styles || [];

  const batch = db.batch();
  for (const st of styles) {
    const styleDir = path.join(process.cwd(), 'render-engine', st.path);
    let tokens = null;
    let variablesSchema = null;
    try {
      const tPath = path.join(styleDir, 'tokens.json');
      if (fs.existsSync(tPath)) tokens = JSON.parse(fs.readFileSync(tPath, 'utf8'));
    } catch {}
    try {
      const vPath = path.join(styleDir, 'variables.schema.json');
      if (fs.existsSync(vPath)) variablesSchema = JSON.parse(fs.readFileSync(vPath, 'utf8'));
    } catch {}

    const ref = db.collection('styles').doc(st.id);
    batch.set(
      ref,
      {
        ...st,
        tokens,
        variablesSchema,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }

  batch.set(
    db.collection('platform_config').doc('default'),
    {
      brandName: 'VideoTurbo',
      version: '1.0.0',
      registryVersion: registry.version || '2.2',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  await batch.commit();
  return styles.length;
}

async function seedUserScope(uid) {
  let userRecord = null;
  try {
    userRecord = await auth.getUser(uid);
  } catch (err) {
    console.warn(`Aviso: usuário ${uid} não encontrado no Firebase Auth (${err.message}).`);
  }

  // 1. Perfil do usuário
  await db
    .collection('users')
    .doc(uid)
    .set(
      {
        uid,
        email: userRecord?.email || '',
        displayName: userRecord?.displayName || 'Criador VideoTurbo',
        photoURL: userRecord?.photoURL || '',
        role: 'owner',
        plan: 'pro',
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  // 2. Preferências padrão do usuário
  await db
    .collection('user_preferences')
    .doc(uid)
    .set(
      {
        userId: uid,
        defaultFormat: '9:16',
        defaultDurationSec: 30,
        defaultPacing: 'Dinâmico',
        defaultVoice: 'Masculina firme (Antonio)',
        defaultBrandId: 'revendy',
        autoSubtitles: true,
        autoEndCard: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  // 3. Marcas do usuário (brands)
  const starterBrands = [
    {
      id: `${uid}_revendy`,
      brandKey: 'revendy',
      userId: uid,
      name: 'REVENDY',
      dirPath: 'brands/revendy',
      accentColor: '#1C75BC',
      segment: 'Social Commerce • Revenda Digital • Logística Própria',
      ttsPronunciation: 'Revendy = Revêndi',
      defaultVoice: 'pt-BR-ThalitaMultilingualNeural',
      defaultFormat: '9:16',
      defaultFps: 24,
    },
    {
      id: `${uid}_incomtec`,
      brandKey: 'incomtec',
      userId: uid,
      name: 'INCOMTEC',
      dirPath: 'brands/incomtec',
      accentColor: '#DC2626',
      segment: 'Tecnologia • Hardware & Informática • Entrega Expressa',
      ttsPronunciation: 'Incomtec = In-com-tec; TI = T.I.; SSD = S.S.D.; RTX = R-T-X',
      defaultVoice: 'pt-BR-AntonioNeural',
      defaultFormat: '9:16',
      defaultFps: 25,
    },
    {
      id: `${uid}_amanews`,
      brandKey: 'amanews',
      userId: uid,
      name: 'AMANEWS',
      dirPath: 'brands/amanews',
      accentColor: '#E11D48',
      segment: 'Jornalismo Digital • Notícias & Atualidades',
      ttsPronunciation: 'AmaNews = Ama-Nius',
      defaultVoice: 'pt-BR-FranciscaNeural',
      defaultFormat: '9:16',
      defaultFps: 25,
    },
  ];

  const batch = db.batch();
  for (const b of starterBrands) {
    batch.set(
      db.collection('brands').doc(b.id),
      {
        ...b,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }

  // 4. Prompts iniciais salvos do usuário (prompt_projects)
  const sampleProjects = [
    {
      id: `${uid}_proj_incomtec_30min`,
      userId: uid,
      title: 'Incomtec — Entrega Expressa em 30 Minutos',
      styleId: 'editorial-kinetic-cream-noir',
      styleName: 'Editorial Kinetic Cream & Noir Explainer',
      brandId: 'incomtec',
      mode: 'manual',
      durationSec: 30,
      selectedPresets: ['backdrop-word', 'tape-label', 'locked-on'],
      promptText:
        '/motion-style-replicator /video-script-architect /humanizer-copy\n# PEDIDO DE VÍDEO — Editorial Kinetic Cream & Noir Explainer\nMarca: INCOMTEC (Manaus - AM). Destaque entrega em até 30 minutos e estoque físico real.',
    },
    {
      id: `${uid}_proj_revendy_renda`,
      userId: uid,
      title: 'Revendy — Renda pelo Celular Sem Estoque',
      styleId: 'spatial-3d-editorial-ui',
      styleName: 'Spatial 3D Floating Editorial UI',
      brandId: 'revendy',
      mode: 'manual',
      durationSec: 45,
      selectedPresets: ['phone-fan', 'glass-widgets', 'tap'],
      promptText:
        '/motion-style-replicator /roto-cutout-compositor /video-script-architect\n# PEDIDO DE VÍDEO — Spatial 3D Floating Editorial UI\nMarca: REVENDY. Mostre os 3 passos (Catálogo, Divulgação no WhatsApp, Logística Própria com Pix).',
    },
  ];

  for (const p of sampleProjects) {
    batch.set(
      db.collection('prompt_projects').doc(p.id),
      {
        ...p,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }

  await batch.commit();
  return { email: userRecord?.email || '(sem email)', brands: starterBrands.length, projects: sampleProjects.length };
}

(async () => {
  try {
    console.log('Iniciando seed do VideoTurbo no Firestore...');
    const stylesCount = await seedGlobalStyles();
    const userRes = await seedUserScope(targetUid);
    console.log(`Concluído! Estilos globais: ${stylesCount} | Usuário: ${targetUid} (${userRes.email}) | Marcas: ${userRes.brands} | Prompts: ${userRes.projects}`);
    process.exit(0);
  } catch (err) {
    console.error('Erro no seed:', err);
    process.exit(1);
  }
})();
