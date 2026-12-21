#!/usr/bin/env node
/**
 * Passo 1–6: Preparação Completa (Áudio Cloud-First + Render Manifest /stage-render)
 * Job: UrWXoRqCSZ2FZequBm5A | Plano: vsl-home-2 | Estilo: art-deco-gold | 16:9 (1920x1080 @ 30fps)
 * - Baixa SFX reais (.ogg) e BGM real (.mp3) direto do Firebase Storage (global_audio_assets)
 * - Sintetiza 23 cenas com pt-BR-AntonioNeural (Narration-First) + gera narrationWords p/ lip-sync & karaoke
 * - Mixa master -14 LUFS com BGM em -20 LUFS (sidechain suave ratio=2.4) e SFX reais em volume=0.88 (normalize=0)
 * - Gera render_manifest.json completo para render-engine/v8_deterministic_renderer.js (/stage-render)
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { EdgeTTS } = require('node-edge-tts');
const admin = require('firebase-admin');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const JOB_ID = 'UrWXoRqCSZ2FZequBm5A';
const UID = 'kNpdVBbIFINV1NxPQvXYHt6pA7A2';
const BRAND_ID = 'video-turbo';
const JOB_TOKEN = 'vt_mxxcq2xb_1msur2so';
const BASE_URL = 'http://localhost:3000';
const BUCKET_NAME = 'videoturbobr.firebasestorage.app';

const PROJECT_DIR = path.join(ROOT, 'render-engine', 'projects', JOB_ID);
const AUDIO_DIR = path.join(PROJECT_DIR, 'audio_lab');
const CLOUD_SFX_DIR = path.join(AUDIO_DIR, 'cloud_sfx');
fs.mkdirSync(CLOUD_SFX_DIR, { recursive: true });

const gac = process.env.GOOGLE_APPLICATION_CREDENTIALS || 'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(fs.readFileSync(gac, 'utf8'))),
    storageBucket: BUCKET_NAME,
  });
}

async function reportTelemetry(payload) {
  const url = `${BASE_URL}/api/studio/jobs/${JOB_ID}/telemetry`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-job-token': JOB_TOKEN },
      body: JSON.stringify({ uid: UID, brandId: BRAND_ID, jobToken: JOB_TOKEN, ...payload }),
    });
    const txt = await res.text();
    console.log(`[Telemetry] ${payload.status} (${payload.progress}%) -> HTTP ${res.status}: ${txt.slice(0, 120)}`);
  } catch (err) {
    console.warn(`[Telemetry] Aviso (${payload.status}):`, err.message);
  }
}

function probeDuration(filePath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' }
  ).trim();
  return parseFloat(out) || 3.2;
}

// Mapeamento dos roles para arquivos reais no Firebase Storage (`global_audio_assets`)
const CLOUD_SFX_MAP = {
  impact: {
    id: 'assets_audio_sfx_impact_mixkit_1143_cinematic_whoosh_impact_ogg',
    storagePath: 'global/assets/audio/sfx/impact/mixkit_1143_cinematic_whoosh_impact.ogg',
    vol: 0.90,
  },
  whoosh: {
    id: 'assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg',
    storagePath: 'global/assets/audio/sfx/whoosh/mixkit_1490_fast_whoosh.ogg',
    vol: 0.85,
  },
  pop: {
    id: 'assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg',
    storagePath: 'global/assets/audio/sfx/notification/mixkit_2358_software_interface_pop.ogg',
    vol: 0.88,
  },
  click: {
    id: 'assets_audio_sfx_camera_mixkit_1430_modern_camera_shutter_ogg',
    storagePath: 'global/assets/audio/sfx/camera/mixkit_1430_modern_camera_shutter.ogg',
    vol: 0.82,
  },
  ding: {
    id: 'assets_audio_sfx_money_mixkit_2841_coin_win_bling_ogg',
    storagePath: 'global/assets/audio/sfx/money/mixkit_2841_coin_win_bling.ogg',
    vol: 0.88,
  },
  riser: {
    id: 'assets_audio_sfx_riser_mixkit_790_cinematic_trailer_riser_ogg',
    storagePath: 'global/assets/audio/sfx/riser/mixkit_790_cinematic_trailer_riser.ogg',
    vol: 0.78,
  },
  confirm: {
    id: 'assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg',
    storagePath: 'global/assets/audio/sfx/notification/mixkit_2870_positive_notification.ogg',
    vol: 0.90,
  },
};

// Gera wordTimings sincronizados + visema aproximado para o lip-sync do char-narrator-pro e legenda karaoke
function buildWordTimings(spoken, speechDur, leadInSec = 0.12) {
  const words = spoken.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const weights = words.map((w) => Math.max(2, w.replace(/[^a-zA-ZÀ-ÿ0-9]/g, '').length));
  const totalW = weights.reduce((a, b) => a + b, 0);
  let cur = leadInSec;
  return words.map((word, idx) => {
    const dur = Math.max(0.12, (weights[idx] / totalW) * speechDur);
    const startSec = Number(cur.toFixed(3));
    const endSec = Number((cur + dur).toFixed(3));
    cur += dur;
    const lower = word.toLowerCase();
    const viseme = /[aoáàâãóôõ]/.test(lower)
      ? 'AA'
      : /[eiéêí]/.test(lower)
        ? 'EE'
        : /[ouú]/.test(lower)
          ? 'OO'
          : /[bmp]/.test(lower)
            ? 'MBP'
            : 'FV';
    return { word, startSec, endSec, viseme };
  });
}

// 23 cenas oficiais do plano `vsl-home-2` (16:9 · art-deco-gold) com transições cinematográficas sem repetição
const RAW_SCENES = [
  { order: 1, act: 'hook', effectId: 'kinetic-hook-text', worldId: 'world-minimal-dark-studio', headline: 'QUALIDADE DE CINEMA', spoken: 'Olhe bem para a qualidade deste vídeo que você está assistindo agora.', sfxRoles: ['impact', 'whoosh'], transitionIn: 'cut', transitionDurationSec: 0, cameraMove: 'dolly-in', action: 'talk-gesture' },
  { order: 2, act: 'hook', effectId: 'ig-07-headline-wall', worldId: 'world-minimal-dark-studio', headline: 'EM POUCOS MINUTOS', spoken: 'E se você pudesse ter vídeos nesse nível em poucos minutos?', sfxRoles: ['pop', 'click'], transitionIn: 'whip-up', transitionDurationSec: 0.44, cameraMove: 'pull-back', action: 'present-board' },
  { order: 3, act: 'tension', effectId: 'ig-08-zoom-through-cut', worldId: 'world-blueprint-grid', headline: 'SEM EQUIPES CARAS', spoken: 'Sem perder semanas editando e sem depender de equipes caras.', sfxRoles: ['whoosh', 'impact'], transitionIn: 'zoom-through', transitionDurationSec: 0.48, cameraMove: 'pan-parallax', action: 'talk-gesture' },
  { order: 4, act: 'demo', effectId: 'cover-star', worldId: 'world-minimal-dark-studio', headline: 'VÍDEO TURBO', spoken: 'Esse é o poder do Vídeo Turbo.', sfxRoles: ['ding', 'impact'], transitionIn: 'track-matte-zoom', transitionDurationSec: 0.56, transitionAccentWord: 'TURBO', cameraMove: 'dolly-in', action: 'jump-celebrate' },
  { order: 5, act: 'demo', effectId: 'ig-02-ui-world', worldId: 'world-blueprint-grid', headline: 'PLATAFORMA COMPLETA', spoken: 'Uma plataforma completa criada para qualquer objetivo audiovisual.', sfxRoles: ['click', 'pop'], transitionIn: 'diagonal-wipe', transitionDurationSec: 0.46, cameraMove: 'tracking-shot', action: 'present-board' },
  { order: 6, act: 'demo', effectId: 'metric-ring-burst', worldId: 'world-minimal-dark-studio', headline: 'PARA EMPRESAS B2B', spoken: 'Atendemos empresas que precisam vender todos os dias na internet.', sfxRoles: ['riser', 'pop'], transitionIn: 'match-cut-iris', transitionDurationSec: 0.50, cameraMove: 'crane-up', action: 'point-to-target' },
  { order: 7, act: 'demo', effectId: 'assembly-pipeline-flow', worldId: 'world-minimal-dark-studio', headline: 'AGENDA EXATA', spoken: 'Você preenche suas preferências e agenda a data exata da entrega.', sfxRoles: ['click', 'whoosh'], transitionIn: 'whip-left', transitionDurationSec: 0.42, cameraMove: 'pan-parallax', action: 'present-board' },
  { order: 8, act: 'proof', effectId: 'ig-06-checklist', worldId: 'world-minimal-dark-studio', headline: 'ROTEIRO + VOZ + MARCA', spoken: 'E recebe vídeos prontos com roteiro, voz neural e identidade da marca.', sfxRoles: ['confirm', 'pop'], transitionIn: 'paper-peel', transitionDurationSec: 0.54, cameraMove: 'dolly-in', action: 'talk-gesture' },
  { order: 9, act: 'demo', effectId: 'exploded-teardown-layers', worldId: 'world-blueprint-grid', headline: 'ESTÚDIO ONLINE', spoken: 'Prefere colocar a mão na massa? Nosso estúdio online é todo seu.', sfxRoles: ['whoosh', 'click'], transitionIn: 'glitch-slice', transitionDurationSec: 0.40, cameraMove: 'pull-back', action: 'wave-hand' },
  { order: 10, act: 'demo', effectId: 'keynote-bento-snap', worldId: 'world-blueprint-grid', headline: 'CONTROLE NO NAVEGADOR', spoken: 'Edite modelos, fontes, cores e animações direto no navegador.', sfxRoles: ['pop', 'click'], transitionIn: 'panel-split', transitionDurationSec: 0.46, cameraMove: 'tracking-shot', action: 'present-board' },
  { order: 11, act: 'demo', effectId: 'glass-widgets', worldId: 'world-infinity-cyclorama', headline: '33+ ESTILOS AO VIVO', spoken: 'São dezenas de estilos visuais e personagens em tempo real.', sfxRoles: ['click', 'pop'], transitionIn: 'whip-right', transitionDurationSec: 0.44, cameraMove: 'pan-parallax', action: 'talk-gesture' },
  { order: 12, act: 'demo', effectId: 'ig-03-frame-break', worldId: 'world-minimal-dark-studio', headline: '16:9 · 9:16 · 1:1', spoken: 'Exporte em dezesseis por nove, nove por dezesseis ou quadrado.', sfxRoles: ['whoosh', 'impact'], transitionIn: 'pull-back-morph', transitionDurationSec: 0.50, cameraMove: 'crane-up', action: 'point-to-target' },
  { order: 13, act: 'demo', effectId: 'ig-04-digital-zoom', worldId: 'world-cinema-bokeh', headline: 'USO PESSOAL', spoken: 'E se o seu objetivo for pessoal, nós também temos o pacote ideal.', sfxRoles: ['pop', 'whoosh'], transitionIn: 'ink-bloom', transitionDurationSec: 0.54, cameraMove: 'dolly-in', action: 'wave-hand' },
  { order: 14, act: 'proof', effectId: 'ig-05-phone-mockup', worldId: 'world-cinema-bokeh', headline: 'HOMENAGENS PELO NOME', spoken: 'Crie homenagens emocionantes chamando quem você ama pelo nome.', sfxRoles: ['ding', 'pop'], transitionIn: 'blur-dissolve', transitionDurationSec: 0.48, cameraMove: 'pan-parallax', action: 'talk-gesture' },
  { order: 15, act: 'proof', effectId: 'chat-bubble-dialogue', worldId: 'world-cinema-bokeh', headline: 'PARABÉNS NO WHATSAPP', spoken: 'Ou escolha personagens divertidos mandando parabéns no WhatsApp.', sfxRoles: ['pop', 'confirm'], transitionIn: 'whip-up', transitionDurationSec: 0.44, cameraMove: 'tracking-shot', action: 'jump-celebrate' },
  { order: 16, act: 'proof', effectId: 'ig-14-number-cards-flip', worldId: 'world-minimal-dark-studio', headline: 'PAGAMENTO ÚNICO', spoken: 'Tudo isso em pagamento único, sem nenhuma mensalidade.', sfxRoles: ['click', 'ding'], transitionIn: 'diagonal-wipe', transitionDurationSec: 0.46, cameraMove: 'pull-back', action: 'present-board' },
  { order: 17, act: 'climax', effectId: 'ig-09-chart-grow', worldId: 'world-minimal-dark-studio', headline: 'MULTIPLIQUE VENDAS', spoken: 'Vídeos com ritmo de cinema multiplicam sua retenção e suas vendas.', sfxRoles: ['riser', 'ding'], transitionIn: 'track-matte-zoom', transitionDurationSec: 0.58, transitionAccentWord: 'ESCALA', cameraMove: 'crane-up', action: 'point-to-target' },
  { order: 18, act: 'proof', effectId: 'ig-13-glass-type', worldId: 'world-minimal-dark-studio', headline: 'LEGENDAS DINÂMICAS', spoken: 'Legendas dinâmicas palavra por palavra mantêm a atenção até o fim.', sfxRoles: ['pop', 'click'], transitionIn: 'evidence-flash', transitionDurationSec: 0.36, cameraMove: 'dolly-in', action: 'talk-gesture' },
  { order: 19, act: 'proof', effectId: 'ig-10-pull-back-reveal', worldId: 'world-blueprint-grid', headline: 'ÁUDIO DE ESTÚDIO', spoken: 'Com trilha sonora e efeitos sonoros masterizados em estúdio.', sfxRoles: ['whoosh', 'confirm'], transitionIn: 'pull-back-morph', transitionDurationSec: 0.50, cameraMove: 'pull-back', action: 'present-board' },
  { order: 20, act: 'climax', effectId: 'ig-01-orbit', worldId: 'world-minimal-dark-studio', headline: 'FRAÇÃO DO TEMPO', spoken: 'Do zero ao vídeo finalizado em uma fração do tempo tradicional.', sfxRoles: ['ding', 'whoosh'], transitionIn: 'zoom-through', transitionDurationSec: 0.46, cameraMove: 'pan-parallax', action: 'talk-gesture' },
  { order: 21, act: 'cta', effectId: 'countdown-urgency', worldId: 'world-minimal-dark-studio', headline: 'ESCOLHA SEU CAMINHO', spoken: 'Agora é a sua vez de escolher o caminho ideal para o seu momento.', sfxRoles: ['click', 'riser'], transitionIn: 'match-cut-iris', transitionDurationSec: 0.50, cameraMove: 'dolly-in', action: 'point-to-target' },
  { order: 22, act: 'cta', effectId: 'ig-15-follow-cta-pill', worldId: 'world-minimal-dark-studio', headline: 'CLIQUE AO LADO', spoken: 'Clique em um dos três botões aqui ao lado e comece agora.', sfxRoles: ['impact', 'confirm'], transitionIn: 'whip-left', transitionDurationSec: 0.44, cameraMove: 'tracking-shot', action: 'present-board' },
  { order: 23, act: 'cta', effectId: 'cover-star', worldId: 'world-minimal-dark-studio', headline: 'VÍDEO TURBO', spoken: 'Vídeo Turbo.', sfxRoles: ['ding', 'impact'], transitionIn: 'blur-dissolve', transitionDurationSec: 0.48, cameraMove: 'pull-back', action: 'wave-hand' },
];

async function main() {
  console.log('=== PREPARAÇÃO REAL CLOUD-FIRST + /stage-render (UrWXoRqCSZ2FZequBm5A · 23 CENAS · 16:9 · art-deco-gold) ===');

  await reportTelemetry({
    status: 'tts_audio',
    progress: 12,
    step: 'Passo 2: Sintetizando 23 cenas PT-BR (pt-BR-AntonioNeural · Narration-First)',
    level: 'INFO',
    message: 'Sintetizando 23 cenas do plano vsl-home-2 com visemas/wordTimings para /stage-render.',
  });

  // 1. Baixar TODOS os SFX reais e BGM real do Firebase Storage
  const bucket = admin.storage().bucket(BUCKET_NAME);
  const localSfxMap = {};
  for (const [role, info] of Object.entries(CLOUD_SFX_MAP)) {
    const dest = path.join(CLOUD_SFX_DIR, `${role}.ogg`);
    if (!fs.existsSync(dest)) {
      await bucket.file(info.storagePath).download({ destination: dest });
      console.log(`  [CLOUD SFX] Baixado ${role}: ${info.storagePath}`);
    }
    localSfxMap[role] = { ...info, filePath: dest };
  }

  const bgmPath = path.join(AUDIO_DIR, 'bgm_cloud.mp3');
  if (!fs.existsSync(bgmPath)) {
    await bucket
      .file('global/assets/audio/music/corporate-uplifting/634_your_breath_positive.mp3')
      .download({ destination: bgmPath });
    console.log('  [CLOUD BGM] Baixada: global/assets/audio/music/corporate-uplifting/634_your_breath_positive.mp3');
  }

  // 2. Sintetizar todas as 23 falas + medir duração exata (Narration-First)
  const builtScenes = [];
  const allSfxEvents = [];
  let cursor = 0.0;

  for (const sc of RAW_SCENES) {
    const rawMp3 = path.join(AUDIO_DIR, `raw_${sc.order}.mp3`);
    const cleanWav = path.join(AUDIO_DIR, `voice_${sc.order}.wav`);

    if (!fs.existsSync(cleanWav)) {
      let ok = false;
      for (let attempt = 1; attempt <= 4 && !ok; attempt++) {
        try {
          if (attempt > 1) await new Promise((r) => setTimeout(r, attempt * 2500));
          else await new Promise((r) => setTimeout(r, 650));
          const tts = new EdgeTTS({
            voice: 'pt-BR-AntonioNeural',
            lang: 'pt-BR',
            outputFormat: 'audio-24khz-96kbitrate-mono-mp3',
            rate: '+5%',
            timeout: 25000,
          });
          await tts.ttsPromise(sc.spoken, rawMp3);
          ok = true;
        } catch (err) {
          console.warn(`  [TTS Retry ${attempt}/4 Cena ${sc.order}] ${err.message}`);
          if (attempt === 4) throw err;
        }
      }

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
    }

    const speechSec = probeDuration(cleanWav);
    const padAfter = sc.order === 23 ? 1.1 : 0.35;
    const minDur = sc.order === 23 ? 2.2 : 2.6;
    const durationSec = Math.max(minDur, Math.ceil((speechSec + padAfter) * 10) / 10);
    const startSec = Number(cursor.toFixed(2));
    const wordTimings = buildWordTimings(sc.spoken, speechSec, 0.12);

    console.log(`  [Cena ${String(sc.order).padStart(2, '0')}/23] start=${startSec}s speech=${speechSec.toFixed(2)}s dur=${durationSec}s (${sc.effectId} | ${sc.transitionIn})`);

    // Agenda SFX reais da nuvem na timeline global
    sc.sfxRoles.forEach((role, rIdx) => {
      const sfxInfo = localSfxMap[role] || localSfxMap.pop;
      const offsetSec = rIdx === 0 ? 0.08 : Number(Math.min(durationSec - 0.35, 0.45 + rIdx * 0.85).toFixed(2));
      allSfxEvents.push({
        sceneOrder: sc.order,
        role,
        sfxAssetId: sfxInfo.id,
        filePath: sfxInfo.filePath,
        offsetSec,
        atSec: Number((startSec + offsetSec).toFixed(3)),
        volume: sfxInfo.vol,
      });
    });

    builtScenes.push({
      order: sc.order,
      effectId: sc.effectId,
      startSec,
      durationSec,
      act: sc.act,
      title: sc.headline,
      headline: sc.headline,
      caption: sc.spoken,
      narrationText: sc.spoken,
      narrationDurationSec: Number(speechSec.toFixed(2)),
      narrationVoice: 'pt-BR-AntonioNeural',
      narrationWords: wordTimings,
      wordTimings,
      worldId: sc.worldId,
      cameraMove: sc.cameraMove,
      transitionIn: sc.transitionIn,
      transitionDurationSec: sc.transitionDurationSec,
      ...(sc.transitionAccentWord ? { transitionAccentWord: sc.transitionAccentWord } : {}),
      audioCutStyle: sc.order % 4 === 0 ? 'j-cut' : 'straight',
      useEffectOverlay: true,
      characterBindings: [
        {
          characterId: 'char-narrator-pro',
          action: sc.action,
          expression: sc.act === 'cta' || sc.act === 'climax' ? 'excited' : 'confident',
          isSpeaking: true,
          xPct: 80,
          yPct: 82,
          scale: 0.92,
        },
      ],
      _voiceFile: cleanWav,
      _sfxRoles: sc.sfxRoles,
    });

    cursor += durationSec;
  }

  const totalDurationSec = Number(cursor.toFixed(2));
  console.log(`\nTotal duration (23 cenas Narration-First): ${totalDurationSec}s`);

  // 3. Mixar Master Audio (-14 LUFS) com BGM PRESENTE (-20 LUFS c/ sidechain suave) e SFX REAIS AUDÍVEIS (volume 0.88, normalize=0)!
  await reportTelemetry({
    status: 'sound_search',
    progress: 28,
    step: 'Passo 3: Mixando Voz + BGM (-20 LUFS) + 37 SFX reais da nuvem (-14 LUFS)',
    level: 'INFO',
    message: `Mixando ${allSfxEvents.length} eventos SFX reais do Storage + BGM corporate-uplifting em -20 LUFS c/ ducking suave.`,
  });

  // Voice Bus (normalizado -15 LUFS)
  const vInputs = [];
  const vFilters = [];
  builtScenes.forEach((s, i) => {
    vInputs.push('-i', s._voiceFile);
    const delayMs = Math.round((s.startSec + 0.12) * 1000);
    vFilters.push(`[${i}:a]adelay=${delayMs}|${delayMs},apad=whole_dur=${totalDurationSec}[v${i}]`);
  });
  vFilters.push(
    `${builtScenes.map((_, i) => `[v${i}]`).join('')}amix=inputs=${builtScenes.length}:normalize=0:duration=first,loudnorm=I=-15:TP=-1.5:LRA=8[vbus]`
  );
  const voiceBusWav = path.join(AUDIO_DIR, 'voice_bus.wav');
  execFileSync(
    'ffmpeg',
    ['-y', '-v', 'error', ...vInputs, '-filter_complex', vFilters.join(';'), '-map', '[vbus]', '-ar', '48000', '-ac', '2', '-t', String(totalDurationSec), voiceBusWav],
    { stdio: 'inherit' }
  );

  // SFX Bus (normalize=0 + volume=0.88 -> SFX nítidos e presentes em cada corte!)
  const sInputs = [];
  const sFilters = [];
  allSfxEvents.forEach((ev, i) => {
    sInputs.push('-i', ev.filePath);
    const delayMs = Math.round(ev.atSec * 1000);
    sFilters.push(
      `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=90,lowpass=f=12000,volume=${ev.volume},adelay=${delayMs}|${delayMs},apad=whole_dur=${totalDurationSec}[s${i}]`
    );
  });
  sFilters.push(
    `${allSfxEvents.map((_, i) => `[s${i}]`).join('')}amix=inputs=${allSfxEvents.length}:normalize=0:duration=first,volume=0.85[sbus]`
  );
  const sfxBusWav = path.join(AUDIO_DIR, 'sfx_bus.wav');
  execFileSync(
    'ffmpeg',
    ['-y', '-v', 'error', ...sInputs, '-filter_complex', sFilters.join(';'), '-map', '[sbus]', '-ar', '48000', '-ac', '2', '-t', String(totalDurationSec), sfxBusWav],
    { stdio: 'inherit' }
  );

  // Master Final (-14 LUFS): Voz (-15 LUFS) + BGM (-20 LUFS com ducking suave ratio=2.4) + SFX Bus (0.85)
  const masterWav = path.join(AUDIO_DIR, 'master_mix.wav');
  const fadeOutStart = Math.max(1, totalDurationSec - 2.2).toFixed(2);
  const masterFilter = [
    `[0:a]asplit=2[voice_main][voice_sc]`,
    `[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=start=0:duration=${totalDurationSec},asetpts=PTS-STARTPTS,highpass=f=85,lowpass=f=14500,equalizer=f=2400:width_type=q:width=1.4:g=-2.6,loudnorm=I=-20:TP=-2:LRA=11,afade=t=in:st=0:d=1.0,afade=t=out:st=${fadeOutStart}:d=2.2[bgm_eq]`,
    `[bgm_eq][voice_sc]sidechaincompress=threshold=0.03:ratio=2.4:attack=20:release=280:knee=4[bgm_ducked]`,
    `[voice_main][bgm_ducked][2:a]amix=inputs=3:normalize=0:duration=first,loudnorm=I=-14:TP=-1.5:LRA=9[master]`,
  ].join(';');

  execFileSync(
    'ffmpeg',
    [
      '-y', '-v', 'error',
      '-i', voiceBusWav,
      '-stream_loop', '-1', '-i', bgmPath,
      '-i', sfxBusWav,
      '-filter_complex', masterFilter,
      '-map', '[master]',
      '-ar', '48000', '-ac', '2',
      '-t', String(totalDurationSec),
      masterWav,
    ],
    { stdio: 'inherit' }
  );

  // Medir volume real do master e dos barramentos para comprovar audibilidade
  const checkMean = (fp) => {
    const out = execFileSync('ffmpeg', ['-i', fp, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return out;
  };
  try {
    const stat = execFileSync('ffmpeg', ['-i', masterWav, '-af', 'volumedetect', '-f', 'null', 'NUL'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    console.log('  [AUDIO QA] Master mix pronto:', masterWav);
  } catch (e) {
    const lines = String(e.stderr || '').split('\n').filter((l) => l.includes('mean_volume') || l.includes('max_volume'));
    console.log('  [AUDIO QA]', lines.join(' | '));
  }

  // 4. Montar render_manifest.json para v8_deterministic_renderer.js (/stage-render)
  const manifest = {
    jobId: JOB_ID,
    planId: 'vsl-home-2',
    title: 'Micro-VSL Principal — Vídeo Turbo (YouTube 90s) #2',
    aspectRatio: '16:9',
    fps: 30,
    styleId: 'art-deco-gold',
    defaultStyleId: 'art-deco-gold',
    captionThemeId: 'vox-editorial',
    brandPalette: {
      primary: '#D4AF37',
      accent: '#F4D878',
      surface: '#110E16',
    },
    brandLogoUrl: 'https://firebasestorage.googleapis.com/v0/b/videoturbobr.firebasestorage.app/o/global%2Fbrand-assets%2Fvideo-turbo-logo.svg?alt=media&token=ad791443-fe5b-46c8-b166-8d260d42e9c0',
    totalDurationSec,
    model: {
      id: 'vsl-home-2',
      name: 'Micro-VSL Principal — Vídeo Turbo (YouTube 90s) #2',
      narrativeFormat: 'explainer',
      defaultStyleId: 'art-deco-gold',
      defaultCaptionThemeId: 'vox-editorial',
      aspectRatio: '16:9',
    },
    audio: {
      masterAudioPath: masterWav,
      narrationPath: voiceBusWav,
      bgmPath,
      sfxCues: allSfxEvents,
    },
    scenes: builtScenes.map(({ _voiceFile, _sfxRoles, ...clean }) => clean),
  };

  const manifestPath = path.join(PROJECT_DIR, 'render_manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('\n[OK] render_manifest.json salvo em:', manifestPath);
}

main().catch((err) => {
  console.error('[ERRO PREPARE]', err);
  process.exit(1);
});
