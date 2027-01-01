/**
 * Sincroniza a URL do Servidor Dell Ubuntu (Cloudflare Tunnel) + Preset Híbrido
 * diretamente em `platform_config/global_settings` no Firestore (com auditoria no Data Ledger
 * e invalidação de `platform_config/ai_engine_cache_state`).
 *
 * Uso:
 *   node scripts/sync_dell_ubuntu_settings.js https://sua-url.trycloudflare.com [hybrid_ubuntu_gpu|ubuntu_selfhosted]
 */

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = process.cwd();
const admin = require(path.join(ROOT, 'node_modules', 'firebase-admin'));

const rawTunnelUrl = String(process.argv[2] || '').trim().replace(/\/$/, '');
const presetArg = String(process.argv[3] || 'ubuntu_selfhosted').trim();
const activePreset =
  presetArg === 'ubuntu_selfhosted' ||
  presetArg === 'cloud_run_gpu' ||
  presetArg === 'hybrid_ubuntu_gpu'
    ? presetArg
    : 'ubuntu_selfhosted';

if (!rawTunnelUrl || !/^https:\/\/.+/i.test(rawTunnelUrl)) {
  console.error('Uso: node scripts/sync_dell_ubuntu_settings.js https://sua-url.trycloudflare.com [preset]');
  process.exit(1);
}

const ossLlmBaseUrl = rawTunnelUrl.endsWith('/v1') ? rawTunnelUrl : `${rawTunnelUrl}/v1`;
const rootTunnelUrl = ossLlmBaseUrl.replace(/\/v1$/i, '');

function loadEnvLocal() {
  const out = {};
  const envPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return out;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[trimmed.slice(0, eq).trim()] = val;
  }
  return out;
}

const env = loadEnvLocal();

admin.initializeApp({
  credential: admin.credential.cert({
    projectId: env.FIREBASE_PROJECT_ID,
    clientEmail: env.FIREBASE_CLIENT_EMAIL,
    privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  }),
});

const db = admin.firestore();

(async () => {
  // 1. Valida ao vivo /health e /v1/models antes de gravar no Firestore
  const secret = env.WORKER_SHARED_SECRET || '';
  const healthRes = await fetch(`${rootTunnelUrl}/health`, {
    signal: AbortSignal.timeout(12_000),
  });
  if (!healthRes.ok) {
    throw new Error(`Endpoint /health respondeu HTTP ${healthRes.status}. Abortando gravação.`);
  }
  const healthJson = await healthRes.json();

  const modelsRes = await fetch(`${rootTunnelUrl}/v1/models`, {
    headers: secret ? { Authorization: `Bearer ${secret}` } : {},
    signal: AbortSignal.timeout(12_000),
  });
  if (!modelsRes.ok) {
    throw new Error(
      `Autenticação em /v1/models falhou (HTTP ${modelsRes.status}). Sincronize WORKER_SHARED_SECRET antes.`
    );
  }

  // 2. Carrega configurações atuais e aplica merge limpo (preserva economia/créditos e URLs Cloud Run de mídia/render)
  const docRef = db.doc('platform_config/global_settings');
  const prevSnap = await docRef.get();
  const prev = prevSnap.exists ? prevSnap.data() || {} : {};

  const envMediaUrl = String(env.AI_MEDIA_WORKER_URL || env.AI_GPU_WORKER_URL || '').replace(/\/$/, '');
  const envRenderUrl = String(env.RENDER_WORKER_URL || '').replace(/\/$/, '');
  const envStudioUrl = String(env.STUDIO_APP_URL || 'http://localhost:3000').replace(/\/$/, '');

  const nextSettings = {
    usdToBrlRate: Number(prev.usdToBrlRate ?? 5.85),
    brlVarianceMargin: Number(prev.brlVarianceMargin ?? 0.3),
    defaultSignupCredits: Number(prev.defaultSignupCredits ?? 50),
    maxBrandsPerFreeUser: Number(prev.maxBrandsPerFreeUser ?? 1),
    defaultGeminiModel: String(prev.defaultGeminiModel || 'gemma-4-26b-a4b-it'),
    defaultTtsVoice: String(prev.defaultTtsVoice || 'pt-BR-AntonioNeural'),
    renderTimeoutSec: Number(prev.renderTimeoutSec ?? 180),
    studioAppUrl: String(prev.studioAppUrl || envStudioUrl),
    disabledModelIds: Array.isArray(prev.disabledModelIds) ? prev.disabledModelIds : [],
    aiRouting: {
      text: { defaultModelId: 'qwen3:8b', fallbackModelId: 'qwen2.5-coder:7b' },
      code: { defaultModelId: 'qwen2.5-coder:7b', fallbackModelId: 'qwen3:8b' },
      image:
        activePreset === 'ubuntu_selfhosted'
          ? { defaultModelId: 'sd-turbo', fallbackModelId: 'dreamshaper-8-lcm' }
          : { defaultModelId: 'dreamshaper-xl-v2-turbo', fallbackModelId: 'sdxl-turbo' },
      video:
        activePreset === 'ubuntu_selfhosted'
          ? { defaultModelId: 'kenburns-25d', fallbackModelId: 'wan-2.1-1.3b' }
          : { defaultModelId: 'wan-2.1-1.3b', fallbackModelId: 'wan-2.2-5b' },
      transcription: {
        defaultModelId: 'faster-whisper-small',
        fallbackModelId: 'faster-whisper-large-v3-turbo',
      },
      live_realtime: { defaultModelId: 'local-live-gemma4', fallbackModelId: 'local-live-qwen3' },
      lipsync: { defaultModelId: 'wav2lip-local', fallbackModelId: 'latentsync-1.6' },
      faceswap: { defaultModelId: 'inswapper-128-gfpgan', fallbackModelId: 'facefusion-3' },
      tts: { defaultModelId: 'edge-tts', fallbackModelId: 'piper-ptbr-faber' },
    },
    infraEndpoints: {
      activePreset,
      ossLlmBaseUrl,
      mediaWorkerUrl:
        activePreset === 'ubuntu_selfhosted'
          ? `${rootTunnelUrl}/media`
          : String(prev.infraEndpoints?.mediaWorkerUrl || envMediaUrl),
      renderWorkerUrl:
        activePreset === 'ubuntu_selfhosted'
          ? `${rootTunnelUrl}/render`
          : String(prev.infraEndpoints?.renderWorkerUrl || envRenderUrl),
      studioAppUrl: String(prev.infraEndpoints?.studioAppUrl || prev.studioAppUrl || envStudioUrl),
      localAudioWorkerUrl:
        activePreset === 'ubuntu_selfhosted'
          ? `${rootTunnelUrl}/media`
          : String(prev.infraEndpoints?.localAudioWorkerUrl || ''),
    },
  };

  await docRef.set(
    {
      ...nextSettings,
      updatedByAdminUid: 'cli_sync_dell_ubuntu',
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  // 3. Atualiza revisão de cache do motor de IA
  const revHash = crypto
    .createHash('sha1')
    .update(`${Date.now()}|${ossLlmBaseUrl}|qwen3:8b`)
    .digest('hex')
    .slice(0, 12);
  await db.doc('platform_config/ai_engine_cache_state').set(
    {
      cacheRevision: revHash,
      updatedAtIso: new Date().toISOString(),
      reason: 'dell_ubuntu_endpoint_synced',
    },
    { merge: true }
  );

  console.log('SYNC_DELL_SETTINGS_OK:', JSON.stringify({
    preset: activePreset,
    ossLlmBaseUrl,
    textDefaultModel: nextSettings.aiRouting.text.defaultModelId,
    codeDefaultModel: nextSettings.aiRouting.code.defaultModelId,
    mediaWorkerUrl: nextSettings.infraEndpoints.mediaWorkerUrl,
    renderWorkerUrl: nextSettings.infraEndpoints.renderWorkerUrl,
    dellHostname: healthJson.hostname,
    dellInstalledModels: healthJson.installedModels,
    cacheRevision: revHash,
  }, null, 2));
  process.exit(0);
})().catch((err) => {
  console.error('SYNC_DELL_SETTINGS_FAIL:', err.message || err);
  process.exit(1);
});
