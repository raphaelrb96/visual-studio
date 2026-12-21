#!/usr/bin/env node
/**
 * Passo 1–3: Áudio Narration-First (-14 LUFS) para QS4c6RFbiYQ2IFp9UrdN (vsl-plataforma)
 * - Sintetiza as 5 falas oficiais do plano vsl-plataforma (pt-BR-AntonioNeural)
 * - Trima silêncios e mede duração exata via ffprobe (Narration-First)
 * - Baixa BGM corporativa leve da nuvem (Firebase Storage)
 * - Aplica cadeia de voz, Vocal-Pocket EQ + sidechain ducking na BGM e SFX táteis CC0
 * - Gera narration_mix.wav (-14 LUFS) + narration_timeline.json + reporta telemetria
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { EdgeTTS } = require('node-edge-tts');
const admin = require('firebase-admin');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const JOB_ID = 'QS4c6RFbiYQ2IFp9UrdN';
const UID = 'kNpdVBbIFINV1NxPQvXYHt6pA7A2';
const BRAND_ID = 'video-turbo';
const JOB_TOKEN = 'vt_mxwqohpz_7lkd2hh6';
const BASE_URL = 'http://localhost:3000';

const PROJECT_DIR = path.join(ROOT, 'render-engine', 'projects', JOB_ID);
const AUDIO_DIR = path.join(PROJECT_DIR, 'audio_lab');
const HF_ASSETS_DIR = path.join(PROJECT_DIR, 'hf_project', 'assets');
fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(HF_ASSETS_DIR, { recursive: true });

// Firebase Admin para baixar BGM da nuvem
const gac = process.env.GOOGLE_APPLICATION_CREDENTIALS || 'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(fs.readFileSync(gac, 'utf8'))),
    storageBucket: 'videoturbobr.firebasestorage.app',
  });
}

async function reportTelemetry(payload) {
  const url = `${BASE_URL}/api/studio/jobs/${JOB_ID}/telemetry`;
  const body = {
    uid: UID,
    brandId: BRAND_ID,
    jobToken: JOB_TOKEN,
    ...payload,
  };
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-job-token': JOB_TOKEN },
      body: JSON.stringify(body),
    });
    const txt = await res.text();
    console.log(`[Telemetry] ${payload.status} (${payload.progress}%) -> HTTP ${res.status}: ${txt.slice(0, 110)}`);
  } catch (err) {
    console.warn(`[Telemetry] Fallback Firestore (${payload.status}): ${err.message}`);
    const db = admin.firestore();
    await db.doc(`users/${UID}/brands/${BRAND_ID}/jobs/${JOB_ID}`).set(
      {
        status: payload.status,
        progress: payload.progress,
        currentStep: payload.step || payload.message || payload.status,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }
}

function probeDuration(filePath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' }
  ).trim();
  return parseFloat(out) || 4.0;
}

const SFX_ROOT = path.join(ROOT, 'render-engine', 'assets', 'sfx_pack', 'motion-graphics', 'skills', 'sound-effects', 'sfx');

function pickLocalSfx(category, preferredPrefix) {
  const dir = path.join(SFX_ROOT, category);
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => /\.(ogg|wav|mp3)$/i.test(f));
  const hit = files.find((f) => f.toLowerCase().includes(preferredPrefix.toLowerCase())) || files[0];
  return hit ? path.join(dir, hit) : null;
}

// 5 cenas curadas do plano oficial `vsl-plataforma` (16:9 · swiss-editorial)
const BEATS = [
  {
    sceneIndex: 1,
    id: 'scene-1-stack',
    effectId: 'ig-14-number-cards-flip',
    worldId: 'world-blueprint-grid',
    characterIds: ['char-creative-designer'],
    spoken: 'Chega de pagar quatro assinaturas diferentes todo mês para editar vídeo, gerar voz, legendar e procurar efeitos.',
    displayCaption: 'Chega de pagar 4 assinaturas diferentes todo mês para editar vídeo, gerar voz, legendar e procurar efeitos.',
    padAfter: 0.55,
    sfxSpec: [
      { category: 'whoosh', match: 'whoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg', offset: 0.12, vol: 0.42 },
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg', offset: 1.45, vol: 0.36 },
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg', offset: 2.65, vol: 0.36 },
      { category: 'impact', match: 'impactsoft', cloudId: 'assets_audio_sfx_impact_mixkit_1143_cinematic_whoosh_impact_ogg', offset: 4.10, vol: 0.45 },
    ],
  },
  {
    sceneIndex: 2,
    id: 'scene-2-bento',
    effectId: 'keynote-bento-snap',
    worldId: 'world-blueprint-grid',
    characterIds: ['char-creative-designer'],
    spoken: 'No Estúdio Vídeo Turbo você edita modelos, fontes, personagens e cenários em tempo real direto no navegador.',
    displayCaption: 'No Estúdio Vídeo Turbo você edita modelos, fontes, personagens e cenários em tempo real direto no navegador.',
    padAfter: 0.55,
    sfxSpec: [
      { category: 'whoosh', match: 'swoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1491_arrow_whoosh_ogg', offset: 0.05, vol: 0.40 },
      { category: 'pop', match: 'pop', cloudId: 'assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg', offset: 1.15, vol: 0.38 },
      { category: 'pop', match: 'pluck', cloudId: 'assets_audio_sfx_notification_mixkit_2354_message_pop_alert_ogg', offset: 2.55, vol: 0.34 },
      { category: 'ding', match: 'soft', cloudId: 'assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg', offset: 4.40, vol: 0.36 },
    ],
  },
  {
    sceneIndex: 3,
    id: 'scene-3-formats',
    effectId: 'glass-widgets',
    worldId: 'world-infinity-cyclorama',
    characterIds: ['char-creative-designer'],
    spoken: 'São mais de trinta e três estilos visuais e exportação imediata em nove por dezesseis, dezesseis por nove ou quadrado.',
    displayCaption: 'São mais de 33 estilos visuais e exportação imediata em 9:16, 16:9 ou 1:1.',
    padAfter: 0.50,
    sfxSpec: [
      { category: 'whoosh', match: 'whoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg', offset: 0.05, vol: 0.38 },
      { category: 'pop', match: 'pop', cloudId: 'assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg', offset: 1.60, vol: 0.36 },
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg', offset: 3.40, vol: 0.36 },
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg', offset: 4.65, vol: 0.36 },
    ],
  },
  {
    sceneIndex: 4,
    id: 'scene-4-price',
    effectId: 'ig-03-frame-break',
    worldId: 'world-minimal-dark-studio',
    characterIds: ['char-creative-designer'],
    spoken: 'Tudo renderizado na nuvem a partir de noventa e sete reais por mês.',
    displayCaption: 'Tudo renderizado na nuvem a partir de R$ 97/mês.',
    padAfter: 0.65,
    sfxSpec: [
      { category: 'whoosh', match: 'swoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1491_arrow_whoosh_ogg', offset: 0.05, vol: 0.40 },
      { category: 'ding', match: 'confirmation', cloudId: 'assets_audio_sfx_money_mixkit_2841_coin_win_bling_ogg', offset: 1.95, vol: 0.44 },
    ],
  },
  {
    sceneIndex: 5,
    id: 'scene-5-cta',
    effectId: 'ig-15-follow-cta-pill',
    worldId: 'world-minimal-dark-studio',
    characterIds: ['char-creative-designer'],
    spoken: 'Clique em Acessar o Estúdio e crie seu primeiro vídeo agora.',
    displayCaption: 'Clique em Acessar o Estúdio e crie seu primeiro vídeo agora.',
    padAfter: 1.15,
    sfxSpec: [
      { category: 'whoosh', match: 'whoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg', offset: 0.05, vol: 0.36 },
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg', offset: 1.40, vol: 0.44 },
      { category: 'ding', match: 'glass', cloudId: 'assets_audio_sfx_notification_mixkit_933_bell_notification_ogg', offset: 1.75, vol: 0.42 },
    ],
  },
];

async function main() {
  console.log('=== PASSO 1–3: NARRATION-FIRST AUDIO LAB ===');
  await reportTelemetry({
    status: 'tts_audio',
    progress: 15,
    step: 'Passo 2: Sintetizando voz neural PT-BR (Narration-First)',
    level: 'INFO',
    message: 'Sintetizando 5 cenas oficiais do plano vsl-plataforma (pt-BR-AntonioNeural).',
  });

  // 1. Sintetiza e limpa cada beat de voz
  const timeline = [];
  let cursor = 0.25; // leve respiro inicial de 0.25s

  for (const beat of BEATS) {
    const rawMp3 = path.join(AUDIO_DIR, `raw_${beat.sceneIndex}.mp3`);
    const cleanWav = path.join(AUDIO_DIR, `voice_${beat.sceneIndex}.wav`);

    const tts = new EdgeTTS({
      voice: 'pt-BR-AntonioNeural',
      lang: 'pt-BR',
      outputFormat: 'audio-24khz-96kbitrate-mono-mp3',
      rate: '+6%',
      timeout: 20000,
    });
    await tts.ttsPromise(beat.spoken, rawMp3);

    // Trim silences + 48kHz stereo + broadcast voice chain
    execFileSync(
      'ffmpeg',
      [
        '-y', '-v', 'error',
        '-i', rawMp3,
        '-af',
        'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.08:start_threshold=-45dB,areverse,highpass=f=85,equalizer=f=220:width_type=q:width=1.2:g=1.6,equalizer=f=3100:width_type=q:width=1.4:g=2.6,equalizer=f=7200:width_type=q:width=2.0:g=-1.5,acompressor=threshold=-18dB:ratio=3.2:attack=10:release=140,aresample=48000',
        '-ac', '2',
        cleanWav,
      ],
      { stdio: 'inherit' }
    );

    const speechSec = probeDuration(cleanWav);
    const sceneDuration = Math.max(4.4, Math.ceil((speechSec + beat.padAfter) * 10) / 10);
    const startSec = Number(cursor.toFixed(2));
    const endSec = Number((cursor + sceneDuration).toFixed(2));

    console.log(`  [Beat ${beat.sceneIndex}] start=${startSec}s speech=${speechSec.toFixed(2)}s sceneDur=${sceneDuration}s end=${endSec}s`);

    timeline.push({
      sceneIndex: beat.sceneIndex,
      id: beat.id,
      effectId: beat.effectId,
      worldId: beat.worldId,
      characterIds: beat.characterIds,
      startSec,
      speechSec: Number(speechSec.toFixed(2)),
      durationSec: sceneDuration,
      endSec,
      spoken: beat.spoken,
      displayCaption: beat.displayCaption,
      voiceFile: cleanWav,
      sfxSpec: beat.sfxSpec,
    });

    cursor = endSec;
  }

  const totalDurationSec = Number((cursor + 0.35).toFixed(2));
  console.log(`\nTotal duration (Narration-First): ${totalDurationSec}s`);

  // 2. Baixar BGM leve corporativa da nuvem
  await reportTelemetry({
    status: 'sound_search',
    progress: 28,
    step: 'Passo 3: Baixando trilha sonora BGM da nuvem e mixando SFX',
    level: 'INFO',
    message: 'Carregando trilha corporate-uplifting (634_your_breath_positive.mp3) do Firebase Storage.',
  });

  const bgmPath = path.join(AUDIO_DIR, 'bgm_cloud.mp3');
  if (!fs.existsSync(bgmPath)) {
    await admin
      .storage()
      .bucket('videoturbobr.firebasestorage.app')
      .file('global/assets/audio/music/corporate-uplifting/634_your_breath_positive.mp3')
      .download({ destination: bgmPath });
    console.log('  [BGM] Baixada do Firebase Storage:', bgmPath);
  }

  // 3. Montar voice_bus.wav posicionando cada fala no timestamp exato (startSec + 0.15s)
  const voiceInputs = [];
  const voiceFilters = [];
  timeline.forEach((b, idx) => {
    voiceInputs.push('-i', b.voiceFile);
    const delayMs = Math.round((b.startSec + 0.12) * 1000);
    voiceFilters.push(`[${idx}:a]adelay=${delayMs}|${delayMs},apad=whole_dur=${totalDurationSec}[v${idx}]`);
  });
  const vMixLabels = timeline.map((_, i) => `[v${i}]`).join('');
  voiceFilters.push(`${vMixLabels}amix=inputs=${timeline.length}:normalize=0:duration=first,loudnorm=I=-15:TP=-1.5:LRA=9[vbus]`);

  const voiceBusWav = path.join(AUDIO_DIR, 'voice_bus.wav');
  execFileSync(
    'ffmpeg',
    ['-y', '-v', 'error', ...voiceInputs, '-filter_complex', voiceFilters.join(';'), '-map', '[vbus]', '-ar', '48000', '-ac', '2', '-t', String(totalDurationSec), voiceBusWav],
    { stdio: 'inherit' }
  );

  // 4. Montar sfx_bus.wav com SFX CC0 táteis e educados
  const sfxEntries = [];
  for (const b of timeline) {
    for (const s of b.sfxSpec) {
      const localFile = pickLocalSfx(s.category, s.match);
      if (localFile) {
        const absTime = Number((b.startSec + s.offset).toFixed(3));
        if (absTime < totalDurationSec - 0.2) {
          sfxEntries.push({ file: localFile, absTime, vol: s.vol, cloudId: s.cloudId });
        }
      }
    }
  }

  const sfxBusWav = path.join(AUDIO_DIR, 'sfx_bus.wav');
  if (sfxEntries.length > 0) {
    const sfxInputs = [];
    const sfxFilters = [];
    sfxEntries.forEach((e, idx) => {
      sfxInputs.push('-i', e.file);
      const delayMs = Math.round(e.absTime * 1000);
      sfxFilters.push(
        `[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=110,lowpass=f=9000,volume=${e.vol},adelay=${delayMs}|${delayMs},apad=whole_dur=${totalDurationSec}[s${idx}]`
      );
    });
    const sLabels = sfxEntries.map((_, i) => `[s${i}]`).join('');
    sfxFilters.push(`${sLabels}amix=inputs=${sfxEntries.length}:normalize=0:duration=first,volume=0.52[sbus]`);

    execFileSync(
      'ffmpeg',
      ['-y', '-v', 'error', ...sfxInputs, '-filter_complex', sfxFilters.join(';'), '-map', '[sbus]', '-ar', '48000', '-ac', '2', '-t', String(totalDurationSec), sfxBusWav],
      { stdio: 'inherit' }
    );
  }

  // 5. Mix Master (-14 LUFS): Voice Bus + Sidechain-Ducked Vocal-Pocket BGM + Tactile SFX Bus
  const masterWav = path.join(HF_ASSETS_DIR, 'narration_mix.wav');
  const fadeOutStart = Math.max(1, totalDurationSec - 2.2).toFixed(2);
  const masterFilter = [
    `[0:a]asplit=2[voice_main][voice_sc]`,
    `[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=start=4:duration=${totalDurationSec},asetpts=PTS-STARTPTS,highpass=f=90,lowpass=f=13500,equalizer=f=250:width_type=q:width=1.2:g=-2.0,equalizer=f=1200:width_type=q:width=1.4:g=-2.4,equalizer=f=2600:width_type=q:width=1.4:g=-4.0,loudnorm=I=-28:TP=-3:LRA=11,afade=t=in:st=0:d=1.2,afade=t=out:st=${fadeOutStart}:d=2.2[bgm_eq]`,
    `[bgm_eq][voice_sc]sidechaincompress=threshold=0.018:ratio=4.2:attack=22:release=320:knee=4[bgm_ducked]`,
    `[voice_main][bgm_ducked][2:a]amix=inputs=3:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=9[master]`,
  ].join(';');

  execFileSync(
    'ffmpeg',
    [
      '-y', '-v', 'error',
      '-i', voiceBusWav,
      '-i', bgmPath,
      '-i', sfxBusWav,
      '-filter_complex', masterFilter,
      '-map', '[master]',
      '-ar', '48000',
      '-ac', '2',
      '-t', String(totalDurationSec),
      masterWav,
    ],
    { stdio: 'inherit' }
  );

  // Salva timeline exata
  const timelineData = {
    jobId: JOB_ID,
    title: 'Micro-VSL Plataforma SaaS — Estúdio Vídeo Turbo',
    styleId: 'swiss-editorial',
    aspectRatio: '16:9',
    width: 1920,
    height: 1080,
    fps: 30,
    totalDurationSec,
    bgmAssetId: 'assets_audio_music_corporate-uplifting_634_your_breath_positive_mp3',
    scenes: timeline.map(({ voiceFile, sfxSpec, ...rest }) => ({
      ...rest,
      sfxCues: sfxSpec.map((s) => ({ sfxAssetId: s.cloudId, offsetSec: s.offset, vol: s.vol })),
    })),
  };

  fs.writeFileSync(path.join(PROJECT_DIR, 'narration_timeline.json'), JSON.stringify(timelineData, null, 2));
  console.log('[OK] Master audio salvo em:', masterWav);
  console.log('[OK] Timeline salva em:', path.join(PROJECT_DIR, 'narration_timeline.json'));
}

main().catch((err) => {
  console.error('[ERRO AUDIO]', err);
  process.exit(1);
});
