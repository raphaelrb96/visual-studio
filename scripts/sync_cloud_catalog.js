#!/usr/bin/env node
/**
 * Sincroniza o catálogo inicial 100% na Nuvem (Firebase Storage + Cloud Firestore):
 * 1. Sobe as 75 narrações PT-BR (.mp3) para Firebase Storage (`global/model-narrations/...`)
 *    e registra os metadados em `global_audio_assets/{assetId}`;
 * 2. Salva os 10 `video_models` no Firestore já com `narrationAudioUrl`, `narrationAssetId`,
 *    `narrationStoragePath`, `narrationTextHash`, `narrationDurationSec`, `narrationWords` e `fallbackSfxCues`;
 * 3. Salva os 7 `procedural_worlds` v11.7 (6 palcos minimalistas + 2.5D IA) no Firestore e
 *    remove os 12 documentos builtin clip-art legados;
 * 4. Sincroniza `styles`, `animated_texts`, `procedural_objects` e `procedural_characters` (limpando 3D legados)
 *    para o Aplicativo do ADM editar tudo em tempo real na nuvem.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const admin = require('firebase-admin');
const { EdgeTTS } = require('node-edge-tts');
const ts = require('../node_modules/typescript');

const ROOT = path.resolve(__dirname, '..');

// Carrega .env.local manualmente para obter credenciais Firebase Admin
const envPath = path.join(ROOT, '.env.local');
if (fs.existsSync(envPath)) {
  const envLines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of envLines) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const BUCKET_NAME =
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'videoturbobr.firebasestorage.app';

if (!admin.apps.length) {
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : undefined;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const gacPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';

  if (privateKey && clientEmail && privateKey !== 'YOUR_PRIVATE_KEY') {
    admin.initializeApp({
      credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
      storageBucket: BUCKET_NAME,
    });
  } else if (gacPath && fs.existsSync(gacPath)) {
    const sa = JSON.parse(fs.readFileSync(gacPath, 'utf8'));
    admin.initializeApp({
      credential: admin.credential.cert(sa),
      storageBucket: BUCKET_NAME,
    });
  } else {
    throw new Error('Credenciais Firebase Admin não encontradas em .env.local nem em GOOGLE_APPLICATION_CREDENTIALS.');
  }
}

const adminDb = admin.firestore();
const bucket = admin.storage().bucket(BUCKET_NAME);

const modCache = new Map();
function loadTs(relPath) {
  const abs = path.resolve(ROOT, relPath);
  if (modCache.has(abs)) return modCache.get(abs);
  const src = fs.readFileSync(abs, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} };
  modCache.set(abs, mod.exports);
  const req = (r) => {
    let base = null;
    if (r.startsWith('.')) base = path.resolve(path.dirname(abs), r);
    else if (r.startsWith('@/')) base = path.resolve(ROOT, r.slice(2));
    if (base) {
      for (const c of [base + '.ts', path.join(base, 'index.ts'), base + '.js', base]) {
        if (fs.existsSync(c) && fs.statSync(c).isFile()) {
          return c.endsWith('.ts') ? loadTs(path.relative(ROOT, c)) : require(c);
        }
      }
    }
    return require(r);
  };
  new Function('exports', 'require', 'module', out)(mod.exports, req, mod);
  modCache.set(abs, mod.exports);
  return mod.exports;
}

const VOICE_BY_MODEL = {
  'model-30s-ai-hook-sprint': 'pt-BR-AntonioNeural',
  'model-45s-ai-product-demo': 'pt-BR-FranciscaNeural',
  'model-60s-ai-video-explainer': 'pt-BR-FranciscaNeural',
  'model-60s-ai-video-storytelling': 'pt-BR-AntonioNeural',
  'model-75s-ai-arcade-tutorial': 'pt-BR-ThalitaNeural',
  'model-90s-ai-masterclass': 'pt-BR-AntonioNeural',
  'model-story-2d-ai-cartoon': 'pt-BR-ThalitaNeural',
  'model-doc-3d-ai-cinema': 'pt-BR-AntonioNeural',
  'model-shortfilm-hybrid-ai': 'pt-BR-FranciscaNeural',
  'model-kinetic-code-ai-explainer': 'pt-BR-AntonioNeural',
  'model-visual-investigation-ai': 'pt-BR-AntonioNeural',
  'model-dark-keynote-launch': 'pt-BR-FranciscaNeural',
  'model-whiteboard-explainer-ai': 'pt-BR-ThalitaNeural',
  'model-teardown-anatomy-ai': 'pt-BR-AntonioNeural',
  'model-data-story-finance-ai': 'pt-BR-FranciscaNeural',
  'model-craft-fable-woodcut': 'pt-BR-AntonioNeural',
};

const RETIRED_WORLD_IDS = [
  'world-studio-editorial',
  'world-podcast-stage',
  'world-modern-office',
  'world-night-city-parallax',
  'world-low-poly-mountains',
  'world-cartoon-forest',
  'world-cyber-grid-lab',
  'world-deep-space-nebula',
  'world-noir-rain-alley',
  'world-documentary-desert',
  'world-ultrareal-photo-25d',
  'world-ultrareal-video-bg',
];

const RETIRED_OBJECT_IDS = [
  'obj-retro-tv-3d',
  'obj-vintage-radio-3d',
  'obj-cinema-lantern-3d',
  'obj-scifi-helmet-3d',
];

const RETIRED_CHAR_IDS = [
  'char-xbot-cyber',
  'char-soldier-doc',
  'char-michelle-host',
  'char-vrm-anime-avatar',
  'char-3d-avatar-gltf',
];

function computeHash(text, voice) {
  return crypto
    .createHash('sha1')
    .update(`${voice.trim().toLowerCase()}|${text.trim()}`)
    .digest('hex')
    .slice(0, 10);
}

function stripUndefinedDeep(obj) {
  if (Array.isArray(obj)) return obj.map(stripUndefinedDeep);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) out[k] = stripUndefinedDeep(v);
    }
    return out;
  }
  return obj;
}

function probeDurationSec(mp3Path) {
  try {
    const out = execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', mp3Path],
      { encoding: 'utf8', timeout: 8000 }
    ).trim();
    const n = parseFloat(out);
    if (Number.isFinite(n) && n > 0.2) return Number(n.toFixed(3));
  } catch {}
  return 0;
}

async function synthFallback(text, voice, extractPtBrVisemes, buildFallbackSyncedWords) {
  const tmpMp3 = path.join(os.tmpdir(), `cloud_tts_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.mp3`);
  const tmpSub = `${tmpMp3}.json`;
  try {
    const tts = new EdgeTTS({ voice, lang: 'pt-BR', rate: '+4%', saveSubtitles: true, timeout: 15000 });
    await tts.ttsPromise(text, tmpMp3);
    const buffer = fs.readFileSync(tmpMp3);
    let words = [];
    if (fs.existsSync(tmpSub)) {
      const raw = JSON.parse(fs.readFileSync(tmpSub, 'utf8'));
      words = raw
        .map((item) => {
          const w = String(item.part || '').trim();
          if (!w) return null;
          const startSec = Number(((Number(item.start) || 0) / 1000).toFixed(3));
          const endSec = Math.max(startSec + 0.06, Number(((Number(item.end) || 0) / 1000).toFixed(3)));
          const visemeTrack = extractPtBrVisemes(w);
          return { word: w, startSec, endSec, viseme: visemeTrack[0] || 'aa', visemeTrack };
        })
        .filter(Boolean);
    }
    const fb = buildFallbackSyncedWords(text);
    const finalWords = words.length > 0 ? words : fb.words;
    const probed = probeDurationSec(tmpMp3);
    const lastEnd = finalWords.length > 0 ? finalWords[finalWords.length - 1].endSec : fb.durationSec;
    const durationSec = Number(Math.max(probed, lastEnd + 0.14, 1.8).toFixed(3));
    return { buffer, words: finalWords, durationSec };
  } finally {
    try { if (fs.existsSync(tmpMp3)) fs.unlinkSync(tmpMp3); } catch {}
    try { if (fs.existsSync(tmpSub)) fs.unlinkSync(tmpSub); } catch {}
  }
}

async function main() {
  const { BUILTIN_VIDEO_MODELS } = loadTs('lib/video-models.ts');
  const { BUILTIN_PROCEDURAL_WORLDS } = loadTs('lib/procedural-world/environments.ts');
  const { BUILTIN_PROCEDURAL_OBJECTS } = loadTs('lib/procedural-world/objects.ts');
  const { BUILTIN_PROCEDURAL_CHARACTERS } = loadTs('lib/procedural-world/characters.ts');
  const { BUILTIN_VISUAL_STYLES } = loadTs('lib/visual-styles.ts');
  const { BUILTIN_ANIMATED_TEXT_PRESETS } = loadTs('lib/animated-text.ts');
  const { OPUS_NATIVE_EFFECTS } = loadTs('lib/opus-native-effects.ts');
  const { extractPtBrVisemes, buildFallbackSyncedWords } = loadTs('lib/tts-viseme-sync.ts');

  // Reaproveita os 75 MP3s e timestamps já sintetizados se ainda estiverem em disco antes da remoção
  let localManifest = {};
  const manifestPath = path.join(ROOT, 'lib', 'model-narrations-manifest.ts');
  if (fs.existsSync(manifestPath)) {
    try {
      localManifest = loadTs('lib/model-narrations-manifest.ts').MODEL_NARRATIONS_MANIFEST || {};
    } catch {
      localManifest = {};
    }
  }

  const skipModels = process.argv.includes('--skip-models') || process.argv.includes('--assets-only');
  let uploadedCount = 0;
  let reusedCount = 0;

  if (!skipModels) {
    console.log('=== 1. Sincronizando Narrações PT-BR (Cloud-First por hash) + Firestore video_models ===');

    for (const model of BUILTIN_VIDEO_MODELS) {
      const voice = VOICE_BY_MODEL[model.id] || 'pt-BR-FranciscaNeural';
      const safeModelId = model.id.replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
      const existingSnap = await adminDb.collection('video_models').doc(model.id).get();
      const existingScenesByOrder = new Map();
      if (existingSnap.exists) {
        const existingData = existingSnap.data();
        for (const es of existingData?.scenes || []) {
          existingScenesByOrder.set(es.order, es);
        }
      }

      let cursor = 0;
      const cloudScenes = [];

      for (const sc of model.scenes) {
        const cleanText = String(sc.narrationText || '').trim();
        const hash = computeHash(cleanText, voice);
        const assetId = `narration_${safeModelId}_s${sc.order}_${hash}`;
        const storagePath = `global/model-narrations/${safeModelId}/s${sc.order}-${hash}.mp3`;
        const gsUrl = `gs://${BUCKET_NAME}/${storagePath}`;
        const audioUrl = `/api/studio/narrations/${encodeURIComponent(assetId)}`;

        const existingScene = existingScenesByOrder.get(sc.order);
        let words = [];
        let durationSec = 0;

        if (
          existingScene &&
          existingScene.narrationTextHash === hash &&
          existingScene.narrationAudioUrl &&
          existingScene.narrationDurationSec > 0.4 &&
          Array.isArray(existingScene.narrationWords) &&
          existingScene.narrationWords.length > 0
        ) {
          words = existingScene.narrationWords;
          durationSec = Number(existingScene.narrationDurationSec);
          reusedCount++;
        } else {
          const localEntry = localManifest?.[model.id]?.[sc.order] || localManifest?.[model.id]?.[String(sc.order)];
          const localMp3Path = path.join(ROOT, 'public', 'audio', 'model-narrations', model.id, `s${sc.order}.mp3`);
          let mp3Buf = null;

          if (fs.existsSync(localMp3Path) && fs.statSync(localMp3Path).size > 800 && localEntry) {
            mp3Buf = fs.readFileSync(localMp3Path);
            words = Array.isArray(localEntry.words) ? localEntry.words : buildFallbackSyncedWords(cleanText).words;
            durationSec = Number(localEntry.durationSec || probeDurationSec(localMp3Path) || 3.8);
          } else {
            const res = await synthFallback(cleanText, voice, extractPtBrVisemes, buildFallbackSyncedWords);
            mp3Buf = res.buffer;
            words = res.words;
            durationSec = res.durationSec;
          }

          // Upload para Firebase Storage
          await bucket.file(storagePath).save(mp3Buf, {
            contentType: 'audio/mpeg',
            resumable: false,
            metadata: {
              cacheControl: 'public, max-age=31536000, immutable',
              metadata: {
                modelId: safeModelId,
                sceneOrder: String(sc.order),
                narrationTextHash: hash,
                voice,
              },
            },
          });

          // Registro em global_audio_assets
          await adminDb.collection('global_audio_assets').doc(assetId).set(
            {
              id: assetId,
              type: 'narration',
              category: 'model-narration',
              scope: 'global',
              filename: `s${sc.order}-${hash}.mp3`,
              gs_url: gsUrl,
              storage_path: storagePath,
              modelId: safeModelId,
              sceneOrder: sc.order,
              voice,
              durationSec,
              narrationTextHash: hash,
              isActive: true,
              updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );
          uploadedCount++;
        }

        // Lei Narrativa-Primeiro: áudio real comanda duração e camadas
        const sceneDur = Number(Math.max(durationSec + 0.45, 2.8).toFixed(2));
        const startSec = Number(cursor.toFixed(2));
        cursor += sceneDur;

        const syncedTextLayers = sc.animatedTextLayers?.map((layer) => ({
          ...layer,
          timing: {
            ...layer.timing,
            startSec: Math.min(layer.timing.startSec, Math.max(0, sceneDur - 0.8)),
            endSec: Number(Math.max(1.2, sceneDur - 0.14).toFixed(2)),
          },
        }));

        cloudScenes.push(
          stripUndefinedDeep({
            ...sc,
            startSec,
            durationSec: sceneDur,
            narrationAssetId: assetId,
            narrationAudioUrl: audioUrl,
            narrationStoragePath: storagePath,
            narrationTextHash: hash,
            narrationDurationSec: durationSec,
            narrationVoice: voice,
            narrationWords: words,
            animatedTextLayers: syncedTextLayers,
          })
        );
      }

      const durs = cloudScenes.map((s) => s.durationSec);
      const totalSec = Math.round(cursor);
      const modelDoc = stripUndefinedDeep({
        ...model,
        totalDurationSec: totalSec,
        pacingLabel: `${cloudScenes.length} Cenas · Narrativa (${Math.min(...durs).toFixed(1)}s–${Math.max(...durs).toFixed(1)}s)`,
        scenes: cloudScenes,
        schemaVersion: '2.0.0',
        catalogRevision: 'v11.10',
        scope: 'global',
        isActive: true,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      await adminDb.collection('video_models').doc(model.id).set(modelDoc, { merge: false });
      console.log(`  [CLOUD MODEL] ${model.id}: ${cloudScenes.length} cenas (${totalSec}s) -> Cloud OK`);
    }
  } else {
    console.log('=== 1. Pulando video_models (--skip-models / --assets-only) ===');
  }

  console.log('\n=== 2. Sincronizando 7 Ambientes (6 Palcos Minimalistas + 2.5D IA) e limpando 12 legados ===');
  {
    const batch = adminDb.batch();
    for (const w of BUILTIN_PROCEDURAL_WORLDS) {
      batch.set(
        adminDb.collection('procedural_worlds').doc(w.id),
        stripUndefinedDeep({
          ...w,
          schemaVersion: '11.7.0',
          source: 'builtin',
          scope: 'global',
          isActive: true,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }),
        { merge: false }
      );
    }
    for (const oldId of RETIRED_WORLD_IDS) {
      batch.delete(adminDb.collection('procedural_worlds').doc(oldId));
    }
    await batch.commit();
    console.log(`  [CLOUD WORLDS] ${BUILTIN_PROCEDURAL_WORLDS.length} ambientes v11.7 salvos, ${RETIRED_WORLD_IDS.length} legados removidos.`);
  }

  console.log('\n=== 3. Sincronizando Objetos 2D, Personagens 2D, Textos Animados e 33 Estilos no Firestore ===');
  {
    const b1 = adminDb.batch();
    for (const obj of BUILTIN_PROCEDURAL_OBJECTS) {
      b1.set(
        adminDb.collection('procedural_objects').doc(obj.id),
        stripUndefinedDeep({
          ...obj,
          schemaVersion: '9.0.0',
          source: 'builtin',
          scope: 'global',
          isActive: true,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }),
        { merge: true }
      );
    }
    for (const oldId of RETIRED_OBJECT_IDS) b1.delete(adminDb.collection('procedural_objects').doc(oldId));
    for (const ch of BUILTIN_PROCEDURAL_CHARACTERS) {
      b1.set(
        adminDb.collection('procedural_characters').doc(ch.id),
        stripUndefinedDeep({
          ...ch,
          schemaVersion: '9.0.0',
          source: 'builtin',
          scope: 'global',
          isActive: true,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }),
        { merge: true }
      );
    }
    for (const oldId of RETIRED_CHAR_IDS) b1.delete(adminDb.collection('procedural_characters').doc(oldId));
    await b1.commit();

    const b2 = adminDb.batch();
    for (const txt of BUILTIN_ANIMATED_TEXT_PRESETS) {
      b2.set(
        adminDb.collection('animated_texts').doc(txt.id),
        stripUndefinedDeep({
          ...txt,
          schemaVersion: '1.0.0',
          source: 'builtin',
          scope: 'global',
          isActive: true,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }),
        { merge: true }
      );
    }
    for (const st of BUILTIN_VISUAL_STYLES) {
      b2.set(
        adminDb.collection('styles').doc(st.id),
        stripUndefinedDeep({
          ...st,
          schemaVersion: '4.0.0',
          source: 'builtin',
          scope: 'global',
          isActive: true,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }),
        { merge: true }
      );
    }
    await b2.commit();

    // Sincroniza os 14 novos Efeitos Atômicos Native Moves (v12.0) em effects/{id}
    const b3 = adminDb.batch();
    for (const fx of OPUS_NATIVE_EFFECTS) {
      b3.set(
        adminDb.collection('effects').doc(fx.id),
        stripUndefinedDeep({
          ...fx,
          schemaVersion: '3.1.0',
          source: 'builtin',
          scope: 'global',
          isActive: true,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        }),
        { merge: true }
      );
    }
    await b3.commit();
    console.log(
      `  [CLOUD CATALOG] ${BUILTIN_PROCEDURAL_OBJECTS.length} objetos, ${BUILTIN_PROCEDURAL_CHARACTERS.length} personagens, ${BUILTIN_ANIMATED_TEXT_PRESETS.length} textos, ${BUILTIN_VISUAL_STYLES.length} estilos e ${OPUS_NATIVE_EFFECTS.length} efeitos Native Moves sincronizados.`
    );
  }

  console.log(`\nCLOUD_CATALOG_SYNC_OK: ${uploadedCount} novas + ${reusedCount} reaproveitadas (0ms) no Firebase Storage + catálogo 100% na nuvem.`);
}

main().catch((err) => {
  console.error('CLOUD_CATALOG_SYNC_FAIL:', err);
  process.exit(1);
});
