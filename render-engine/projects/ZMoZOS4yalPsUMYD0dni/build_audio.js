#!/usr/bin/env node
/**
 * Passo 1–3: Áudio Narration-First (-14 LUFS) para ZMoZOS4yalPsUMYD0dni
 * Plano: Tdn0Rnq0EmprsATmthMU (Micro-VSL Principal — Vídeo Turbo · one-bit-dither · 9:16 · 16 cenas)
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { EdgeTTS } = require('node-edge-tts');
const admin = require('firebase-admin');

const ROOT = path.resolve(__dirname, '..', '..', '..');
const JOB_ID = 'ZMoZOS4yalPsUMYD0dni';
const UID = 'kNpdVBbIFINV1NxPQvXYHt6pA7A2';
const BRAND_ID = 'video-turbo';
const JOB_TOKEN = 'vt_mxwvqluo_h1d0gyt6';
const BASE_URL = 'http://localhost:3000';

const PROJECT_DIR = path.join(ROOT, 'render-engine', 'projects', JOB_ID);
const AUDIO_DIR = path.join(PROJECT_DIR, 'audio_lab');
const HF_ASSETS_DIR = path.join(PROJECT_DIR, 'hf_project', 'assets');
fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(HF_ASSETS_DIR, { recursive: true });

const gac = process.env.GOOGLE_APPLICATION_CREDENTIALS || 'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';
if (!admin.apps.length) {
  admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(fs.readFileSync(gac, 'utf8'))),
    storageBucket: 'videoturbobr.firebasestorage.app',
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
  return parseFloat(out) || 3.5;
}

const SFX_ROOT = path.join(ROOT, 'render-engine', 'assets', 'sfx_pack', 'motion-graphics', 'skills', 'sound-effects', 'sfx');

function pickLocalSfx(category, preferredPrefix) {
  const dir = path.join(SFX_ROOT, category);
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => /\.(ogg|wav|mp3)$/i.test(f));
  const hit = files.find((f) => f.toLowerCase().includes(preferredPrefix.toLowerCase())) || files[0];
  return hit ? path.join(dir, hit) : null;
}

const SCENES = [
  {
    sceneIndex: 1, id: 'scene_01', act: 'Hook', effectId: 'cover-star', transitionIn: 'cut',
    headline: 'QUANTAS VENDAS VOCÊ PERDEU?',
    spoken: 'Quantas vendas você já perdeu esta semana por não ter vídeos profissionais no ar?',
    caption: 'Quantas vendas você perdeu esta semana sem vídeos no ar?',
    padAfter: 0.35,
    sfxSpec: [
      { category: 'impact', match: 'impactsoft', cloudId: 'assets_audio_sfx_impact_mixkit_1143_cinematic_whoosh_impact_ogg', offset: 0.08, vol: 0.42 },
      { category: 'whoosh', match: 'whoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg', offset: 1.1, vol: 0.36 },
    ],
  },
  {
    sceneIndex: 2, id: 'scene_02', act: 'Tensão', effectId: 'huge-strike', transitionIn: 'whip-up',
    headline: 'HORAS EDITANDO · CAIXA PESADO',
    spoken: 'Gravar dá trabalho, editar leva horas e contratar equipe fixa pesa no caixa todo mês.',
    caption: 'Gravar dá trabalho, editar leva horas e equipe fixa pesa no caixa.',
    padAfter: 0.35,
    sfxSpec: [
      { category: 'whoosh', match: 'swoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1491_arrow_whoosh_ogg', offset: 0.05, vol: 0.36 },
      { category: 'impact', match: 'impactsoft', cloudId: 'assets_audio_sfx_impact_mixkit_1143_cinematic_whoosh_impact_ogg', offset: 2.2, vol: 0.42 },
    ],
  },
  {
    sceneIndex: 3, id: 'scene_03', act: 'Tensão', effectId: 'phone-fan', transitionIn: 'whip-left',
    headline: 'QUEM APARECE DOMINA O FEED',
    spoken: 'Enquanto isso, quem aparece com consistência e estética de estúdio domina a atenção do feed.',
    caption: 'Quem aparece com estética de estúdio domina a atenção do feed.',
    padAfter: 0.35,
    sfxSpec: [
      { category: 'whoosh', match: 'whoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg', offset: 0.05, vol: 0.36 },
      { category: 'pop', match: 'pop', cloudId: 'assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg', offset: 1.4, vol: 0.36 },
    ],
  },
  {
    sceneIndex: 4, id: 'scene_04', act: 'Virada', effectId: 'orbit', transitionIn: 'zoom-through',
    headline: 'NASCEU O VÍDEO TURBO',
    spoken: 'Foi para virar esse jogo que nasceu o Vídeo Turbo: um ecossistema completo que transforma sua ideia em vídeo pronto em poucos cliques, para qualquer ocasião.',
    caption: 'O Vídeo Turbo transforma sua ideia em vídeo pronto em poucos cliques.',
    padAfter: 0.40,
    sfxSpec: [
      { category: 'whoosh', match: 'swoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1491_arrow_whoosh_ogg', offset: 0.05, vol: 0.38 },
      { category: 'ding', match: 'confirmation', cloudId: 'assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg', offset: 2.1, vol: 0.40 },
    ],
  },
  {
    sceneIndex: 5, id: 'scene_05', act: '3 Caminhos', effectId: 'lineup', transitionIn: 'diagonal-wipe',
    headline: '3 CAMINHOS SOB MEDIDA',
    spoken: 'E o melhor: você escolhe exatamente como quer produzir, em três caminhos feitos sob medida.',
    caption: 'Você escolhe como produzir em 3 caminhos feitos sob medida.',
    padAfter: 0.35,
    sfxSpec: [
      { category: 'pop', match: 'pop', cloudId: 'assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg', offset: 0.5, vol: 0.36 },
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg', offset: 1.8, vol: 0.36 },
      { category: 'pop', match: 'pluck', cloudId: 'assets_audio_sfx_notification_mixkit_2354_message_pop_alert_ogg', offset: 2.9, vol: 0.36 },
    ],
  },
  {
    sceneIndex: 6, id: 'scene_06', act: 'Pilar 1 · Empresas', effectId: 'spotlight', transitionIn: 'match-cut-iris',
    headline: '01 · AGÊNCIA B2B MENSAL',
    spoken: 'Se você é empresário e não tem tempo a perder, a Agência Vídeo Turbo cuida de tudo em recorrência mensal.',
    caption: 'Para empresários sem tempo: a Agência Vídeo Turbo cuida de tudo.',
    padAfter: 0.35,
    sfxSpec: [
      { category: 'whoosh', match: 'whoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg', offset: 0.05, vol: 0.36 },
      { category: 'impact', match: 'impactsoft', cloudId: 'assets_audio_sfx_impact_mixkit_1143_cinematic_whoosh_impact_ogg', offset: 1.6, vol: 0.38 },
    ],
  },
  {
    sceneIndex: 7, id: 'scene_07', act: 'Pilar 1 · Fluxo B2B', effectId: 'ig-06-checklist', transitionIn: 'paper-peel',
    headline: 'ENTREGA NA DATA EXATA',
    spoken: 'Você preenche suas preferências uma única vez, agenda as datas exatas e recebe vídeos prontos com roteiro persuasivo, locução neural e a identidade da sua marca...',
    caption: 'Briefing rápido, agenda exata e vídeos prontos na sua identidade.',
    padAfter: 0.30,
    sfxSpec: [
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg', offset: 0.9, vol: 0.35 },
      { category: 'pop', match: 'pop', cloudId: 'assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg', offset: 2.5, vol: 0.36 },
      { category: 'ding', match: 'soft', cloudId: 'assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg', offset: 4.3, vol: 0.38 },
    ],
  },
  {
    sceneIndex: 8, id: 'scene_08', act: 'Pilar 1 · Economia', effectId: 'spreadsheet-formula-race', transitionIn: 'whip-right',
    headline: 'SEM PAGAR R$ 4.500 EM CLT',
    spoken: '...sem pagar quatro mil e quinhentos reais em editor fixo.',
    caption: 'Sem pagar R$ 4.500/mês em editor fixo CLT — a partir de R$ 997/mês.',
    padAfter: 0.45,
    sfxSpec: [
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_audio_sfx_typing_mixkit_1386_keyboard_typing_ogg', offset: 0.35, vol: 0.34 },
      { category: 'ding', match: 'confirmation', cloudId: 'assets_audio_sfx_money_mixkit_2841_coin_win_bling_ogg', offset: 1.9, vol: 0.40 },
    ],
  },
  {
    sceneIndex: 9, id: 'scene_09', act: 'Pilar 2 · Estúdio SaaS', effectId: 'ig-02-ui-world', transitionIn: 'glitch-slice',
    headline: '02 · ESTÚDIO NO NAVEGADOR',
    spoken: 'Agora, se você é criador, social media ou editor e quer controle total, o Estúdio Online coloca mais de trinta e três estilos visuais,',
    caption: 'Para criadores e editores: Estúdio Online com 33+ estilos visuais.',
    padAfter: 0.30,
    sfxSpec: [
      { category: 'whoosh', match: 'swoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1491_arrow_whoosh_ogg', offset: 0.05, vol: 0.36 },
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg', offset: 1.8, vol: 0.35 },
      { category: 'pop', match: 'pop', cloudId: 'assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg', offset: 3.5, vol: 0.36 },
    ],
  },
  {
    sceneIndex: 10, id: 'scene_10', act: 'Pilar 2 · Recursos', effectId: 'keynote-bento-snap', transitionIn: 'panel-split',
    headline: 'PERSONAGENS, LEGENDAS E 3 FORMATOS',
    spoken: 'personagens animados, legendas dinâmicas e exportação em nove por dezesseis, dezesseis por nove e quadrado direto no navegador,',
    caption: 'Personagens 2D, legendas dinâmicas e exportação 9:16, 16:9 e 1:1.',
    padAfter: 0.30,
    sfxSpec: [
      { category: 'pop', match: 'pop', cloudId: 'assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg', offset: 0.7, vol: 0.35 },
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg', offset: 2.4, vol: 0.35 },
      { category: 'ding', match: 'soft', cloudId: 'assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg', offset: 4.1, vol: 0.38 },
    ],
  },
  {
    sceneIndex: 11, id: 'scene_11', act: 'Pilar 2 · 4 em 1', effectId: 'ig-14-number-cards-flip', transitionIn: 'whip-up',
    headline: 'SUBSTITUA 4 ASSINATURAS',
    spoken: 'substituindo quatro assinaturas caras por um único painel.',
    caption: 'Substitua 4 assinaturas caras por um único estúdio a partir de R$ 97/mês.',
    padAfter: 0.45,
    sfxSpec: [
      { category: 'whoosh', match: 'whoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg', offset: 0.05, vol: 0.36 },
      { category: 'ding', match: 'confirmation', cloudId: 'assets_audio_sfx_money_mixkit_2841_coin_win_bling_ogg', offset: 2.0, vol: 0.40 },
    ],
  },
  {
    sceneIndex: 12, id: 'scene_12', act: 'Pilar 3 · Uso Pessoal', effectId: 'stage-2d-character-story', transitionIn: 'ink-bloom',
    headline: '03 · USO PESSOAL & HOMENAGENS',
    spoken: 'E para momentos especiais da família e dos amigos, no Uso Pessoal você cria homenagens emocionantes e vídeos com personagens chamando pelo nome,',
    caption: 'Uso Pessoal: homenagens e personagens chamando pelo nome.',
    padAfter: 0.30,
    sfxSpec: [
      { category: 'whoosh', match: 'swoosh', cloudId: 'assets_audio_sfx_paper_mixkit_1104_page_turn_ogg', offset: 0.08, vol: 0.36 },
      { category: 'pop', match: 'pluck', cloudId: 'assets_audio_sfx_notification_mixkit_2354_message_pop_alert_ogg', offset: 2.4, vol: 0.36 },
    ],
  },
  {
    sceneIndex: 13, id: 'scene_13', act: 'Pilar 3 · WhatsApp', effectId: 'chat-bubble-dialogue', transitionIn: 'pull-back-morph',
    headline: 'PAGAMENTO ÚNICO · WHATSAPP',
    spoken: 'em pagamento único, prontos em minutos para enviar no WhatsApp.',
    caption: 'Pagamento único a partir de R$ 39, pronto em minutos no WhatsApp.',
    padAfter: 0.45,
    sfxSpec: [
      { category: 'pop', match: 'pop', cloudId: 'assets_audio_sfx_notification_mixkit_2354_message_pop_alert_ogg', offset: 0.65, vol: 0.38 },
      { category: 'ding', match: 'soft', cloudId: 'assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg', offset: 2.1, vol: 0.40 },
    ],
  },
  {
    sceneIndex: 14, id: 'scene_14', act: 'Clímax · Native Move', effectId: 'ig-09-chart-grow', transitionIn: 'track-matte-zoom',
    headline: 'VELOCIDADE + RETORNO REAL',
    spoken: 'Mais velocidade, padrão de agência e retorno real em cada publicação.',
    caption: 'Mais velocidade, padrão de agência e retorno real em cada vídeo.',
    padAfter: 0.50,
    sfxSpec: [
      { category: 'impact', match: 'impactsoft', cloudId: 'assets_audio_sfx_impact_mixkit_1143_cinematic_whoosh_impact_ogg', offset: 0.2, vol: 0.42 },
      { category: 'ding', match: 'glass', cloudId: 'assets_audio_sfx_money_mixkit_2841_coin_win_bling_ogg', offset: 2.2, vol: 0.42 },
    ],
  },
  {
    sceneIndex: 15, id: 'scene_15', act: 'Prova Social Viva', effectId: 'live-notification-stack', transitionIn: 'evidence-flash',
    headline: 'SEU VÍDEO EM MINUTOS',
    spoken: 'Clique em um dos três botões ao lado,',
    caption: 'Clique em um dos três botões ao lado agora mesmo.',
    padAfter: 0.35,
    sfxSpec: [
      { category: 'pop', match: 'pop', cloudId: 'assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg', offset: 0.35, vol: 0.36 },
      { category: 'pop', match: 'pluck', cloudId: 'assets_audio_sfx_notification_mixkit_2354_message_pop_alert_ogg', offset: 1.05, vol: 0.36 },
      { category: 'ding', match: 'soft', cloudId: 'assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg', offset: 1.75, vol: 0.38 },
    ],
  },
  {
    sceneIndex: 16, id: 'scene_16', act: 'CTA Final · Cartela', effectId: 'ig-15-follow-cta-pill', transitionIn: 'blur-dissolve',
    headline: 'ESCOLHA SEU CAMINHO',
    spoken: 'escolha o seu caminho no Vídeo Turbo e comece sua primeira produção agora.',
    caption: 'Escolha o seu caminho no Vídeo Turbo e comece agora.',
    padAfter: 1.25,
    sfxSpec: [
      { category: 'whoosh', match: 'whoosh', cloudId: 'assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg', offset: 0.05, vol: 0.36 },
      { category: 'click', match: 'kenney-interface-click', cloudId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_kenney-interface-click-001_ogg', offset: 1.65, vol: 0.44 },
      { category: 'ding', match: 'confirmation', cloudId: 'assets_audio_sfx_notification_mixkit_933_bell_notification_ogg', offset: 2.05, vol: 0.42 },
    ],
  },
];

async function main() {
  console.log('=== PASSO 1–3: NARRATION-FIRST AUDIO LAB (16 CENAS · one-bit-dither · 9:16) ===');
  await reportTelemetry({
    status: 'tts_audio',
    progress: 14,
    step: 'Passo 2: Sintetizando 16 cenas PT-BR (pt-BR-AntonioNeural · Narration-First)',
    level: 'INFO',
    message: 'Iniciando síntese neural das 16 cenas do plano Tdn0Rnq0EmprsATmthMU.',
  });

  // Baixar logo oficial da marca para usar na cartela final
  const logoDest = path.join(HF_ASSETS_DIR, 'video-turbo-logo.svg');
  if (!fs.existsSync(logoDest)) {
    try {
      const logoRes = await fetch('https://firebasestorage.googleapis.com/v0/b/videoturbobr.firebasestorage.app/o/global%2Fbrand-assets%2Fvideo-turbo-logo.svg?alt=media&token=ad791443-fe5b-46c8-b166-8d260d42e9c0');
      if (logoRes.ok) {
        fs.writeFileSync(logoDest, Buffer.from(await logoRes.arrayBuffer()));
        console.log('  [LOGO] Baixada para:', logoDest);
      }
    } catch (e) {
      console.warn('  [LOGO] Aviso:', e.message);
    }
  }

  const timeline = [];
  let cursor = 0.25;

  for (const sc of SCENES) {
    const rawMp3 = path.join(AUDIO_DIR, `raw_${sc.sceneIndex}.mp3`);
    const cleanWav = path.join(AUDIO_DIR, `voice_${sc.sceneIndex}.wav`);

    const tts = new EdgeTTS({
      voice: 'pt-BR-AntonioNeural',
      lang: 'pt-BR',
      outputFormat: 'audio-24khz-96kbitrate-mono-mp3',
      rate: '+6%',
      timeout: 25000,
    });
    await tts.ttsPromise(sc.spoken, rawMp3);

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
    const minDur = sc.sceneIndex === 15 ? 2.6 : 3.2;
    const durationSec = Math.max(minDur, Math.ceil((speechSec + sc.padAfter) * 10) / 10);
    const startSec = Number(cursor.toFixed(2));
    const endSec = Number((cursor + durationSec).toFixed(2));
    console.log(`  [Cena ${String(sc.sceneIndex).padStart(2, '0')}] start=${startSec}s speech=${speechSec.toFixed(2)}s dur=${durationSec}s end=${endSec}s (${sc.effectId})`);

    timeline.push({
      ...sc,
      startSec,
      speechSec: Number(speechSec.toFixed(2)),
      durationSec,
      endSec,
      voiceFile: cleanWav,
    });
    cursor = endSec;
  }

  const totalDurationSec = Number((cursor + 0.35).toFixed(2));
  console.log(`\nTotal duration (Narration-First, 16 cenas): ${totalDurationSec}s`);

  await reportTelemetry({
    status: 'sound_search',
    progress: 30,
    step: 'Passo 3: Baixando trilha BGM da nuvem e mixando SFX (-14 LUFS)',
    level: 'INFO',
    message: 'Carregando trilha corporate-uplifting (732_pop_track_06_corporate.mp3) do Firebase Storage.',
  });

  const bgmPath = path.join(AUDIO_DIR, 'bgm_cloud.mp3');
  if (!fs.existsSync(bgmPath)) {
    await admin
      .storage()
      .bucket('videoturbobr.firebasestorage.app')
      .file('global/assets/audio/music/corporate-uplifting/732_pop_track_06_corporate.mp3')
      .download({ destination: bgmPath });
    console.log('  [BGM] Baixada do Firebase Storage:', bgmPath);
  }

  // Voice Bus
  const voiceInputs = [];
  const voiceFilters = [];
  timeline.forEach((b, idx) => {
    voiceInputs.push('-i', b.voiceFile);
    const delayMs = Math.round((b.startSec + 0.10) * 1000);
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

  // SFX Bus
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
  sfxFilters.push(`${sLabels}amix=inputs=${sfxEntries.length}:normalize=0:duration=first,volume=0.50[sbus]`);

  execFileSync(
    'ffmpeg',
    ['-y', '-v', 'error', ...sfxInputs, '-filter_complex', sfxFilters.join(';'), '-map', '[sbus]', '-ar', '48000', '-ac', '2', '-t', String(totalDurationSec), sfxBusWav],
    { stdio: 'inherit' }
  );

  // Master -14 LUFS (BGM loop safe if track shorter than totalDurationSec)
  const masterWav = path.join(HF_ASSETS_DIR, 'narration_mix.wav');
  const fadeOutStart = Math.max(1, totalDurationSec - 2.4).toFixed(2);
  const masterFilter = [
    `[0:a]asplit=2[voice_main][voice_sc]`,
    `[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=start=0:duration=${totalDurationSec},asetpts=PTS-STARTPTS,highpass=f=90,lowpass=f=13500,equalizer=f=250:width_type=q:width=1.2:g=-2.0,equalizer=f=1200:width_type=q:width=1.4:g=-2.4,equalizer=f=2600:width_type=q:width=1.4:g=-4.0,loudnorm=I=-28:TP=-3:LRA=11,afade=t=in:st=0:d=1.2,afade=t=out:st=${fadeOutStart}:d=2.4[bgm_eq]`,
    `[bgm_eq][voice_sc]sidechaincompress=threshold=0.018:ratio=4.2:attack=22:release=320:knee=4[bgm_ducked]`,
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

  const timelineData = {
    jobId: JOB_ID,
    planId: 'Tdn0Rnq0EmprsATmthMU',
    title: 'Micro-VSL Principal — Vídeo Turbo (Landing Raiz)',
    styleId: 'one-bit-dither',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
    fps: 30,
    totalDurationSec,
    bgmAssetId: 'assets_audio_music_corporate-uplifting_732_pop_track_06_corporate_mp3',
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
