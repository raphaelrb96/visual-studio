#!/usr/bin/env node
/**
 * Preparação Cloud-First + Narration-First para ckhLG70zVaajKGAcbkDU (vsl-home-7)
 * 30 cenas · 16:9 (1920x1080) · estilo: pixar-3d · personagem: char-cartoon-creator
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { EdgeTTS } = require('node-edge-tts');
const admin = require('firebase-admin');

const JOB_ID = 'ckhLG70zVaajKGAcbkDU';
const PLAN_ID = 'vsl-home-7';
const UID = 'kNpdVBbIFINV1NxPQvXYHt6pA7A2';
const BRAND_ID = 'video-turbo';
const JOB_TOKEN = 'vt_mxxhx5or_mjrvu814';
const BASE_URL = 'http://localhost:3000';
const BUCKET_NAME = 'videoturbobr.firebasestorage.app';

const PROJECT_DIR = __dirname;
const AUDIO_DIR = path.join(PROJECT_DIR, 'audio_lab');
const CLOUD_SFX_DIR = path.join(AUDIO_DIR, 'cloud_sfx');
fs.mkdirSync(CLOUD_SFX_DIR, { recursive: true });

const gac =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';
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
  return parseFloat(out) || 2.8;
}

const CLOUD_SFX_MAP = {
  impact: { id: 'assets_audio_sfx_impact_mixkit_1143_cinematic_whoosh_impact_ogg', storagePath: 'global/assets/audio/sfx/impact/mixkit_1143_cinematic_whoosh_impact.ogg', vol: 0.90 },
  whoosh: { id: 'assets_audio_sfx_whoosh_mixkit_1490_fast_whoosh_ogg', storagePath: 'global/assets/audio/sfx/whoosh/mixkit_1490_fast_whoosh.ogg', vol: 0.85 },
  pop: { id: 'assets_audio_sfx_notification_mixkit_2358_software_interface_pop_ogg', storagePath: 'global/assets/audio/sfx/notification/mixkit_2358_software_interface_pop.ogg', vol: 0.88 },
  click: { id: 'assets_audio_sfx_camera_mixkit_1430_modern_camera_shutter_ogg', storagePath: 'global/assets/audio/sfx/camera/mixkit_1430_modern_camera_shutter.ogg', vol: 0.82 },
  ding: { id: 'assets_audio_sfx_money_mixkit_2841_coin_win_bling_ogg', storagePath: 'global/assets/audio/sfx/money/mixkit_2841_coin_win_bling.ogg', vol: 0.88 },
  riser: { id: 'assets_audio_sfx_riser_mixkit_790_cinematic_trailer_riser_ogg', storagePath: 'global/assets/audio/sfx/riser/mixkit_790_cinematic_trailer_riser.ogg', vol: 0.78 },
  confirm: { id: 'assets_audio_sfx_notification_mixkit_2870_positive_notification_ogg', storagePath: 'global/assets/audio/sfx/notification/mixkit_2870_positive_notification.ogg', vol: 0.90 },
};

function buildWordTimings(spoken, speechDur, leadInSec = 0.10) {
  const cleanSpoken = spoken.replace(/\.{3}/g, ' ').trim();
  const words = cleanSpoken.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const weights = words.map((w) => Math.max(2, w.replace(/[^a-zA-ZÀ-ÿ0-9]/g, '').length));
  const totalW = weights.reduce((a, b) => a + b, 0);
  let cur = leadInSec;
  return words.map((word, idx) => {
    const dur = Math.max(0.11, (weights[idx] / totalW) * speechDur);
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

function pixarVisualSvg(motif = 'play') {
  const motifs = {
    play: `
      <circle cx="320" cy="180" r="98" fill="url(#orb)" stroke="#F4D878" stroke-width="3"/>
      <circle cx="320" cy="180" r="74" fill="none" stroke="#FFF4C2" stroke-width="2" stroke-dasharray="10 6" opacity="0.7"/>
      <polygon points="300,144 362,180 300,216" fill="url(#gold)" stroke="#241726" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="290" cy="120" rx="44" ry="18" fill="#FFFFFF" opacity="0.22" transform="rotate(-18 290 120)"/>`,
    cinema: `
      <rect x="136" y="76" width="368" height="208" rx="28" fill="url(#card3d)" stroke="#F4D878" stroke-width="3"/>
      <circle cx="320" cy="180" r="62" fill="url(#orb)" stroke="#FFF4C2" stroke-width="3"/>
      <polygon points="306,154 352,180 306,206" fill="#241726"/>
      <circle cx="176" cy="112" r="9" fill="#FF7B54"/><circle cx="204" cy="112" r="9" fill="#F4D878"/><circle cx="232" cy="112" r="9" fill="#4ADE80"/>`,
    dashboard: `
      <rect x="98" y="54" width="444" height="252" rx="24" fill="url(#card3d)" stroke="#D4AF37" stroke-width="2.5"/>
      <rect x="122" y="102" width="186" height="118" rx="16" fill="url(#orb)" stroke="#F4D878" stroke-width="2"/>
      <polygon points="200,144 238,161 200,178" fill="#241726"/>
      <rect x="326" y="102" width="192" height="52" rx="14" fill="#2B2140" stroke="#7C6BA8" stroke-width="2"/>
      <rect x="326" y="168" width="192" height="52" rx="14" fill="#2B2140" stroke="#7C6BA8" stroke-width="2"/>
      <rect x="122" y="236" width="396" height="44" rx="14" fill="#1F1730" stroke="#5B5173" stroke-width="2"/>
      <rect x="136" y="248" width="150" height="20" rx="8" fill="url(#gold)"/>
      <rect x="298" y="248" width="110" height="20" rx="8" fill="#60A5FA" opacity="0.85"/>`,
    growth: `
      <rect x="140" y="216" width="60" height="72" rx="14" fill="url(#barBlue)" stroke="#241726" stroke-width="2.5"/>
      <rect x="224" y="172" width="60" height="116" rx="14" fill="url(#barBlue)" stroke="#241726" stroke-width="2.5"/>
      <rect x="308" y="126" width="60" height="162" rx="14" fill="url(#gold)" stroke="#241726" stroke-width="2.5"/>
      <rect x="392" y="74" width="60" height="214" rx="14" fill="url(#gold)" stroke="#FFF4C2" stroke-width="3"/>
      <polyline points="170,198 254,152 338,106 422,54" fill="none" stroke="#FFF4C2" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="422" cy="54" r="11" fill="#FFF4C2" stroke="#241726" stroke-width="2.5"/>`,
    threePaths: `
      <rect x="82" y="88" width="140" height="184" rx="22" fill="url(#card3d)" stroke="#60A5FA" stroke-width="3"/>
      <rect x="250" y="64" width="140" height="208" rx="22" fill="url(#orb)" stroke="#FFF4C2" stroke-width="3.5"/>
      <rect x="418" y="88" width="140" height="184" rx="22" fill="url(#card3d)" stroke="#F472B6" stroke-width="3"/>
      <circle cx="152" cy="176" r="28" fill="#60A5FA" opacity="0.85"/>
      <polygon points="308,144 348,168 308,192" fill="#241726"/>
      <circle cx="488" cy="176" r="28" fill="#F472B6" opacity="0.85"/>`,
    spark: `
      <circle cx="320" cy="180" r="112" fill="url(#orb)" opacity="0.9"/>
      <path d="M320 68 L344 156 L432 180 L344 204 L320 292 L296 204 L208 180 L296 156 Z" fill="url(#gold)" stroke="#241726" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="176" cy="96" r="10" fill="#60A5FA"/><circle cx="470" cy="108" r="12" fill="#F4D878"/><circle cx="456" cy="264" r="9" fill="#F472B6"/>`,
    gift: `
      <circle cx="320" cy="180" r="110" fill="url(#orb)" opacity="0.88"/>
      <rect x="232" y="136" width="176" height="122" rx="22" fill="url(#card3d)" stroke="#F4D878" stroke-width="3"/>
      <rect x="308" y="136" width="24" height="122" fill="url(#gold)"/>
      <rect x="232" y="184" width="176" height="22" fill="url(#gold)"/>
      <path d="M320 136 C280 90, 238 112, 272 136 M320 136 C360 90, 402 112, 368 136" fill="none" stroke="#FFF4C2" stroke-width="6" stroke-linecap="round"/>`,
  };

  const body = motifs[motif] || motifs.play;
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">',
    '<defs>',
    '<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2A2044"/><stop offset="55%" stop-color="#1B1530"/><stop offset="100%" stop-color="#110D20"/></linearGradient>',
    '<radialGradient id="gl" cx="48%" cy="42%" r="58%"><stop offset="0%" stop-color="#F4D878" stop-opacity="0.34"/><stop offset="100%" stop-color="#110D20" stop-opacity="0"/></radialGradient>',
    '<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFF2B8"/><stop offset="52%" stop-color="#D4AF37"/><stop offset="100%" stop-color="#A17B16"/></linearGradient>',
    '<linearGradient id="barBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#93C5FD"/><stop offset="100%" stop-color="#3B82F6"/></linearGradient>',
    '<linearGradient id="card3d" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#342854"/><stop offset="100%" stop-color="#1D1633"/></linearGradient>',
    '<radialGradient id="orb" cx="38%" cy="32%" r="68%"><stop offset="0%" stop-color="#FFF2B8" stop-opacity="0.95"/><stop offset="48%" stop-color="#D4AF37" stop-opacity="0.72"/><stop offset="100%" stop-color="#5B5173" stop-opacity="0.88"/></radialGradient>',
    '</defs>',
    '<rect width="640" height="360" fill="url(#bg)"/>',
    '<rect width="640" height="360" fill="url(#gl)"/>',
    body,
    '</svg>',
  ].join('');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const TRANSITIONS = [
  'cut', 'whip-up', 'diagonal-wipe', 'zoom-through', 'whip-left', 'match-cut-iris',
  'track-matte-zoom', 'paper-peel', 'whip-right', 'pull-back-morph', 'glitch-slice',
  'panel-split', 'ink-bloom', 'blur-dissolve', 'whip-up', 'evidence-flash',
  'diagonal-wipe', 'whip-left', 'zoom-through', 'match-cut-iris', 'pull-back-morph',
  'whip-right', 'paper-peel', 'glitch-slice', 'panel-split', 'track-matte-zoom',
  'whip-up', 'diagonal-wipe', 'whip-left', 'blur-dissolve',
];

const CAMERAS = ['dolly-in', 'pull-back', 'pan-parallax', 'tracking-shot', 'crane-up'];
const ACTIONS = ['talk-gesture', 'present-board', 'point-to-target', 'jump-celebrate', 'wave-hand'];

// 30 cenas do plano vsl-home-7 (Pixar 3D · 16:9) — Sequência variada (64 efeitos) + Personagem opcional (~30% das cenas)
const RAW_SCENES = [
  { order: 1, act: 'hook', useChar: true, effectId: 'text-flash-manifesto', worldId: 'world-infinity-cyclorama', spoken: 'Olhe bem para a qualidade deste vídeo que você está vendo agora.', motif: 'cinema', vars: { badge: 'VÍDEO TURBO · 16:9', headline: 'OLHE ESTE VÍDEO', subtitle: 'Repare no ritmo, na luz e na precisão visual' } },
  { order: 2, act: 'hook', useChar: false, effectId: 'spotlight', worldId: 'world-cinema-bokeh', spoken: 'É exatamente esse nível de atenção que separa quem passa despercebido...', motif: 'play', vars: { badge: '★ PADRÃO VÍDEO TURBO', headline: 'ATENÇÃO IMEDIATA', subtitle: 'O que separa quem aparece de quem é ignorado' } },
  { order: 3, act: 'hook', useChar: false, effectId: 'backdrop-word', worldId: 'world-editorial-paper', spoken: '...de quem faz as pessoas pararem o dedo na tela na hora.', motif: 'spark', vars: { badge: 'PARE O SCROLL', headline: 'DEDO NA TELA', subtitle: 'Retenção real logo nos primeiros segundos' } },
  { order: 4, act: 'hook', useChar: true, effectId: 'huge-strike', worldId: 'world-infinity-cyclorama', spoken: 'Ter vídeos com padrão de estúdio não precisa mais ser caro nem demorado.', motif: 'play', vars: { badge: 'PADRÃO DE ESTÚDIO', headline: 'RÁPIDO E ACESSÍVEL', subtitle: 'Sem equipes caras e sem semanas esperando' } },
  { order: 5, act: 'hook', useChar: false, effectId: 'six-channel-radar-hub', worldId: 'world-editorial-paper', spoken: 'No Vídeo Turbo, tudo foi pensado para o que você realmente precisa.', motif: 'dashboard', vars: { badge: 'VÍDEO TURBO', headline: 'FEITO P/ VOCÊ', cards: ['EMPRESAS', 'CRIADORES', 'USO ÚNICO', '16:9', '9:16', '1:1'] } },
  { order: 6, act: 'hook', useChar: false, effectId: 'locked-on', worldId: 'world-infinity-cyclorama', spoken: 'Independentemente do tamanho do seu projeto.', motif: 'threePaths', vars: { badge: 'PARA TODO PROJETO', headline: 'QUALQUER TAMANHO', subtitle: 'Do primeiro vídeo à produção diária' } },
  { order: 7, act: 'path1', useChar: false, effectId: 'dataviz-axis-break', worldId: 'world-infinity-cyclorama', spoken: 'Se você quer vídeo todo dia para aumentar suas vendas...', motif: 'growth', vars: { badge: 'CAMINHO 01 · VENDAS', metric: '+VENDAS', metricLabel: 'Vídeo Todo Dia', headline: 'VÍDEO TODO DIA' } },
  { order: 8, act: 'path1', useChar: false, effectId: 'transit-route-network', worldId: 'world-editorial-paper', spoken: '...sem ter que parar a sua rotina para produzir nada...', motif: 'dashboard', vars: { badge: 'ROTINA LIVRE', headline: 'SEM PARAR NADA', items: ['Briefing Único', 'Roteiro + Voz', 'Edição Estúdio', 'Entrega Pronta'] } },
  { order: 9, act: 'path1', useChar: true, effectId: 'todo', worldId: 'world-infinity-cyclorama', spoken: '...nós temos um serviço com pacote especialmente para você.', motif: 'cinema', vars: { badge: 'PACOTE DEDICADO', headline: 'SERVIÇO SOB MEDIDA', items: ['Pacote recorrente', 'Sua identidade visual', 'Pronto para postar'] } },
  { order: 10, act: 'path1', useChar: false, effectId: 'live-notification-stack', worldId: 'world-cinema-bokeh', spoken: 'Feito para empresas que querem vender todos os dias.', motif: 'growth', vars: { badge: 'PARA EMPRESAS', headline: 'VENDER TODO DIA', subtitle: 'Resultados constantes no ar' } },
  { order: 11, act: 'path2', useChar: false, effectId: 'xray-scan-curtain', worldId: 'world-editorial-paper', spoken: 'Se você quer criar seus próprios vídeos...', motif: 'dashboard', vars: { badge: 'CAMINHO 02 · CRIAR', headline: 'SEU ESTÚDIO', subtitle: 'Controle total por baixo do capô' } },
  { order: 12, act: 'path2', useChar: false, effectId: 'place-in-grid', worldId: 'world-infinity-cyclorama', spoken: '...com sua própria assinatura e do seu próprio jeito...', motif: 'dashboard', vars: { badge: 'SUA ASSINATURA', headline: 'DO SEU JEITO', items: ['ESTILO', 'CORES', 'ROTEIRO', 'RITMO'] } },
  { order: 13, act: 'path2', useChar: true, effectId: 'phone-fan', worldId: 'world-editorial-paper', spoken: '...a qualquer hora, com total liberdade de criação...', motif: 'spark', vars: { badge: '24H NO NAVEGADOR', headline: 'TOTAL LIBERDADE', subtitle: 'Crie quando quiser, no seu próprio tempo' } },
  { order: 14, act: 'path2', useChar: false, effectId: 'swipe', worldId: 'world-cinema-bokeh', spoken: '...nós temos a solução ideal para você também.', motif: 'cinema', vars: { badge: 'SOLUÇÃO IDEAL', headline: 'ESTÚDIO ONLINE', subtitle: 'Tudo pronto para criar sem limites' } },
  { order: 15, act: 'path3', useChar: false, effectId: 'split-headline', worldId: 'world-cinema-bokeh', spoken: 'Ou se você quer só um único vídeo...', motif: 'gift', vars: { badge: 'CAMINHO 03 · ÚNICO', headline: 'UM ÚNICO VÍDEO', subtitle: 'Direto ao ponto e pronto em minutos' } },
  { order: 16, act: 'path3', useChar: false, effectId: 'ig-05-phone-mockup', worldId: 'world-infinity-cyclorama', spoken: '...para qualquer finalidade, pessoal ou comercial...', motif: 'gift', vars: { badge: 'PESSOAL OU COMERCIAL', metric: 'QUALQUER USO', metricLabel: 'PRONTO EM MINUTOS', headline: 'QUALQUER USO', messages: ['Pessoal, comercial ou presente especial!'] } },
  { order: 17, act: 'path3', useChar: false, effectId: 'lineup', worldId: 'world-editorial-paper', spoken: '...mas quer apenas um único vídeo, sem compromisso...', motif: 'threePaths', vars: { badge: 'SEM COMPROMISSO', headline: 'PAGAMENTO ÚNICO', ctaLabel: 'ZERO MENSALIDADE' } },
  { order: 18, act: 'path3', useChar: true, effectId: 'chat-bubble-dialogue', worldId: 'world-cinema-bokeh', spoken: '...nós também conseguimos te atender.', motif: 'gift', vars: { badge: 'ATENDIMENTO ÁGIL', headline: 'TE ATENDEMOS', messages: ['Quero apenas um vídeo incrível!', 'Perfeito! Entregamos pronto para você ✓'] } },
  { order: 19, act: 'desire', useChar: false, effectId: 'manga-panel-burst', worldId: 'world-infinity-cyclorama', spoken: 'Imagine colocar um vídeo com essa qualidade no ar ainda hoje.', motif: 'cinema', vars: { badge: 'NO AR HOJE', headline: 'NO AR AINDA HOJE', subtitle: 'Impacto imediato no seu feed' } },
  { order: 20, act: 'desire', useChar: false, effectId: 'ig-13-glass-type', worldId: 'world-editorial-paper', spoken: 'Passando autoridade imediata desde o primeiro segundo.', motif: 'spark', vars: { badge: 'AUTORIDADE IMEDIATA', headline: 'AUTORIDADE REAL', subtitle: 'Desde o primeiro segundo na tela' } },
  { order: 21, act: 'desire', useChar: false, effectId: 'orbit', worldId: 'world-cinema-bokeh', spoken: 'Com a estética, o ritmo e o acabamento que o seu público respeita.', motif: 'play', vars: { badge: 'ACABAMENTO PRO', headline: 'RITMO & ESTÉTICA', cards: ['ESTÉTICA', 'RITMO', 'VÍDEO TURBO', 'ÁUDIO PRO'] } },
  { order: 22, act: 'desire', useChar: true, effectId: 'radar-sweep-telemetry', worldId: 'world-infinity-cyclorama', spoken: 'Sem dor de cabeça, sem atrasos e sem complicação.', motif: 'dashboard', vars: { badge: 'ZERO COMPLICAÇÃO', headline: 'SEM DOR DE CABEÇA', subtitle: 'Precisão e velocidade no seu estilo' } },
  { order: 23, act: 'desire', useChar: false, effectId: 'daily-30min-routine-dial', worldId: 'world-editorial-paper', spoken: 'O próximo passo leva menos de um minuto.', motif: 'spark', vars: { badge: 'MENOS DE 1 MIN', metric: '< 1 min', metricLabel: 'PARA COMEÇAR', headline: 'MENOS DE 1 MINUTO', subtitle: 'Escolha agora e comece imediatamente' } },
  { order: 24, act: 'desire', useChar: false, effectId: 'spreadsheet-formula-race', worldId: 'world-infinity-cyclorama', spoken: 'E já coloca você na frente da sua concorrência.', motif: 'growth', vars: { badge: 'VANTAGEM REAL', headline: 'NA FRENTE DE TODOS', subtitle: 'Mais presença, menos custo' } },
  { order: 25, act: 'desire', useChar: false, effectId: 'three-col-sync-clock', worldId: 'world-cinema-bokeh', spoken: 'Tudo começa com uma escolha simples.', motif: 'threePaths', vars: { badge: 'ESCOLHA SIMPLES', headline: 'COMECE AGORA', subtitle: '3 caminhos prontos para você' } },
  { order: 26, act: 'desire', useChar: false, effectId: 'countdown-urgency', worldId: 'world-infinity-cyclorama', spoken: 'Qual desses três caminhos é o seu agora?', motif: 'threePaths', vars: { badge: 'SEU MOMENTO', metric: '03 : CAMINHOS', headline: 'QUAL É O SEU?', ctaLabel: 'ESCOLHA AGORA' } },
  { order: 27, act: 'cta', useChar: true, effectId: 'tap', worldId: 'world-editorial-paper', spoken: 'Olhe para os botões aqui ao lado.', motif: 'threePaths', vars: { badge: 'BOTÕES AO LADO', headline: 'OLHE AO LADO', subtitle: 'Os 3 caminhos estão esperando você' } },
  { order: 28, act: 'cta', useChar: false, effectId: 'ig-15-follow-cta-pill', worldId: 'world-infinity-cyclorama', spoken: 'Escolha a opção ideal para o seu momento.', motif: 'play', vars: { badge: 'VÍDEO TURBO', handle: '@videoturbo', headline: 'ESCOLHA SUA OPÇÃO', subtitle: 'Clique no botão ideal para o seu momento', ctaLabel: 'Escolher Agora' } },
  { order: 29, act: 'cta', useChar: true, effectId: 'ig-03-frame-break', worldId: 'world-cinema-bokeh', spoken: 'Clique agora e veja como é fácil começar.', motif: 'spark', vars: { badge: 'CLIQUE AGORA', headline: 'FÁCIL COMEÇAR', subtitle: 'Clique no botão e dê o próximo passo' } },
  { order: 30, act: 'cta', useChar: true, effectId: 'cover-star', worldId: 'world-infinity-cyclorama', spoken: 'Vídeo Turbo.', motif: 'play', vars: { badge: '★ VÍDEO TURBO', headline: 'VÍDEO TURBO', subtitle: 'Sua produtora audiovisual inteligente' } },
];

async function main() {
  console.log('=== PREPARAÇÃO CLOUD-FIRST (ckhLG70zVaajKGAcbkDU · 30 CENAS · 16:9 · pixar-3d) ===');

  await reportTelemetry({
    status: 'tts_audio',
    workflowStepNumber: 2,
    progress: 12,
    currentStep: 'Passo 2: Sintetizando 30 cenas PT-BR (pt-BR-AntonioNeural · Narration-First)',
    log: { level: 'INFO', step: 'Passo 2', message: 'Iniciando síntese Narration-First das 30 cenas do plano vsl-home-7.' },
  });

  const bucket = admin.storage().bucket(BUCKET_NAME);
  const localSfxMap = {};
  for (const [role, info] of Object.entries(CLOUD_SFX_MAP)) {
    const dest = path.join(CLOUD_SFX_DIR, `${role}.ogg`);
    if (!fs.existsSync(dest)) {
      await bucket.file(info.storagePath).download({ destination: dest });
    }
    localSfxMap[role] = { ...info, filePath: dest };
  }

  const bgmPath = path.join(AUDIO_DIR, 'bgm_cloud.mp3');
  if (!fs.existsSync(bgmPath)) {
    await bucket
      .file('global/assets/audio/music/corporate-uplifting/634_your_breath_positive.mp3')
      .download({ destination: bgmPath });
    console.log('  [CLOUD BGM] Baixada: 634_your_breath_positive.mp3');
  }

  // Carrega sfxCues nativos de cada efeito em /api/studio/effects para sincronia exata com a animação GSAP
  let effectsCatalogMap = new Map();
  try {
    const fxRes = await fetch(`${BASE_URL}/api/studio/effects`);
    const fxJson = await fxRes.json();
    if (Array.isArray(fxJson?.effects)) {
      effectsCatalogMap = new Map(fxJson.effects.map((e) => [e.id, e]));
    }
    console.log(`  [CATALOG] ${effectsCatalogMap.size} efeitos carregados para sincronia nativa de SFX.`);
  } catch (e) {
    console.warn('  [CATALOG] Aviso ao buscar efeitos:', e.message);
  }

  const builtScenes = [];
  const allSfxEvents = [];
  let cursor = 0.0;

  for (let idx = 0; idx < RAW_SCENES.length; idx++) {
    const sc = RAW_SCENES[idx];
    const rawMp3 = path.join(AUDIO_DIR, `raw_${sc.order}.mp3`);
    const cleanWav = path.join(AUDIO_DIR, `voice_${sc.order}.wav`);

    if (!fs.existsSync(cleanWav)) {
      let ok = false;
      const ttsText = sc.spoken.replace(/^\.{3}\s*/, '').replace(/\s*\.{3}$/, '.');
      for (let attempt = 1; attempt <= 4 && !ok; attempt++) {
        try {
          await new Promise((r) => setTimeout(r, attempt > 1 ? attempt * 2500 : 550));
          const tts = new EdgeTTS({
            voice: 'pt-BR-AntonioNeural',
            lang: 'pt-BR',
            outputFormat: 'audio-24khz-96kbitrate-mono-mp3',
            rate: '+6%',
            timeout: 25000,
          });
          await tts.ttsPromise(ttsText, rawMp3);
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
          'silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.06:start_threshold=-45dB,areverse,highpass=f=85,equalizer=f=220:width_type=q:width=1.2:g=1.6,equalizer=f=3100:width_type=q:width=1.4:g=2.6,equalizer=f=7200:width_type=q:width=2.0:g=-1.5,acompressor=threshold=-18dB:ratio=3.2:attack=10:release=140,aresample=48000',
          '-ac', '2',
          cleanWav,
        ],
        { stdio: 'inherit' }
      );
    }

    const speechSec = probeDuration(cleanWav);
    const padAfter = sc.order === 30 ? 0.9 : 0.25;
    const minDur = sc.order === 30 ? 2.2 : 2.2;
    const durationSec = Math.max(minDur, Math.ceil((speechSec + padAfter) * 10) / 10);
    const startSec = Number(cursor.toFixed(2));
    const wordTimings = buildWordTimings(sc.spoken, speechSec, 0.10);

    console.log(`  [Cena ${String(sc.order).padStart(2, '0')}/30] start=${startSec}s speech=${speechSec.toFixed(2)}s dur=${durationSec}s (${sc.effectId})`);

    // Sincronia exata com os sfxCues nativos do efeito (escalados proporcionalmente à duração da fala)
    const fxMeta = effectsCatalogMap.get(sc.effectId);
    const fxDur = Math.max(1.5, Number(fxMeta?.durationSec || 4.0));
    const nativeCues = Array.isArray(fxMeta?.audio?.sfxCues) ? fxMeta.audio.sfxCues : [];
    const roleFromCue = (cue) => {
      const id = String(cue?.sfxAssetId || '').toLowerCase();
      if (id.includes('impact')) return 'impact';
      if (id.includes('whoosh') || id.includes('swipe')) return 'whoosh';
      if (id.includes('camera') || id.includes('click') || id.includes('typing')) return 'click';
      if (id.includes('money') || id.includes('coin') || id.includes('bell')) return 'ding';
      if (id.includes('riser')) return 'riser';
      if (id.includes('positive')) return 'confirm';
      return 'pop';
    };

    if (nativeCues.length > 0) {
      nativeCues.forEach((cue) => {
        const role = roleFromCue(cue);
        const sfxInfo = localSfxMap[role] || localSfxMap.pop;
        const scaledOffset = Number(
          Math.min(durationSec - 0.25, Math.max(0.05, (Number(cue.offsetSec || 0.1) * durationSec) / fxDur)).toFixed(3)
        );
        allSfxEvents.push({
          sceneOrder: sc.order,
          role,
          sfxAssetId: sfxInfo.id,
          filePath: sfxInfo.filePath,
          offsetSec: scaledOffset,
          atSec: Number((startSec + scaledOffset).toFixed(3)),
          volume: Number(cue.volume || sfxInfo.vol),
        });
      });
    } else {
      const sfxInfo = localSfxMap.whoosh;
      allSfxEvents.push({
        sceneOrder: sc.order,
        role: 'whoosh',
        sfxAssetId: sfxInfo.id,
        filePath: sfxInfo.filePath,
        offsetSec: 0.08,
        atSec: Number((startSec + 0.08).toFixed(3)),
        volume: sfxInfo.vol,
      });
    }

    const art = pixarVisualSvg(sc.motif);
    const tr = TRANSITIONS[idx] || 'whip-up';
    builtScenes.push({
      order: sc.order,
      effectId: sc.effectId,
      startSec,
      durationSec,
      act: sc.act,
      title: sc.vars.headline,
      headline: sc.vars.headline,
      caption: sc.spoken.replace(/^\.{3}\s*/, ''),
      narrationText: sc.spoken.replace(/^\.{3}\s*/, ''),
      narrationDurationSec: Number(speechSec.toFixed(2)),
      narrationVoice: 'pt-BR-AntonioNeural',
      narrationWords: wordTimings,
      wordTimings,
      worldId: sc.worldId,
      cameraMove: CAMERAS[idx % CAMERAS.length],
      transitionIn: tr,
      transitionDurationSec: tr === 'cut' ? 0 : tr === 'track-matte-zoom' ? 0.56 : 0.44,
      ...(tr === 'track-matte-zoom' ? { transitionAccentWord: sc.order === 7 ? 'VENDAS' : 'ESCOLHA' } : {}),
      audioCutStyle: sc.order % 5 === 0 ? 'j-cut' : 'straight',
      useEffectOverlay: true,
      variablesOverride: {
        brandName: 'Vídeo Turbo',
        handle: '@videoturbo',
        ...sc.vars,
      },
      characterBindings: sc.useChar
        ? [
            {
              characterId: 'char-cartoon-creator',
              action: ACTIONS[idx % ACTIONS.length],
              expression: sc.act === 'cta' || sc.act === 'hook' ? 'excited' : 'confident',
              isSpeaking: true,
              xPct: 86,
              yPct: 82,
              scale: 0.84,
            },
          ]
        : [],
      mediaOverrides: {
        hero: art,
        card1: art,
        card2: art,
        card3: art,
        img1: art,
        img2: art,
        img3: art,
        preview: art,
        avatar: art,
      },
      _voiceFile: cleanWav,
    });

    cursor += durationSec;
  }

  const totalDurationSec = Number(cursor.toFixed(2));
  console.log(`\nTotal duration (30 cenas Narration-First): ${totalDurationSec}s`);

  await reportTelemetry({
    status: 'temporary_model',
    workflowStepNumber: 3,
    progress: 30,
    currentStep: 'Passo 3: Mixando Voz + BGM (-20 LUFS) + SFX reais da nuvem (-14 LUFS)',
    log: { level: 'INFO', step: 'Passo 3', message: `Mixando 30 vozes + ${allSfxEvents.length} SFX reais + BGM corporate-uplifting.` },
  });

  const vInputs = [];
  const vFilters = [];
  builtScenes.forEach((s, i) => {
    vInputs.push('-i', s._voiceFile);
    const delayMs = Math.round((s.startSec + 0.10) * 1000);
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

  const masterWav = path.join(AUDIO_DIR, 'master_mix.wav');
  const fadeOutStart = Math.max(1, totalDurationSec - 2.0).toFixed(2);
  const masterFilter = [
    `[0:a]asplit=2[voice_main][voice_sc]`,
    `[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=start=0:duration=${totalDurationSec},asetpts=PTS-STARTPTS,highpass=f=85,lowpass=f=14500,equalizer=f=2400:width_type=q:width=1.4:g=-2.6,loudnorm=I=-20:TP=-2:LRA=11,afade=t=in:st=0:d=0.8,afade=t=out:st=${fadeOutStart}:d=2.0[bgm_eq]`,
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

  const manifest = {
    jobId: JOB_ID,
    planId: PLAN_ID,
    title: 'Micro-VSL Principal — Vídeo Turbo (90s • 30 Cenas 3s • VSL-HOME-7)',
    aspectRatio: '16:9',
    fps: 24,
    styleId: 'pixar-3d',
    defaultStyleId: 'pixar-3d',
    captionThemeId: 'hormozi-pop',
    brandPalette: {
      primary: '#D4AF37',
      accent: '#F4D878',
      surface: '#1A1429',
    },
    brandLogoUrl: 'https://firebasestorage.googleapis.com/v0/b/videoturbobr.firebasestorage.app/o/global%2Fbrand-assets%2Fvideo-turbo-logo.svg?alt=media&token=ad791443-fe5b-46c8-b166-8d260d42e9c0',
    totalDurationSec,
    model: {
      id: PLAN_ID,
      name: 'Micro-VSL Principal — Vídeo Turbo (90s • 30 Cenas 3s • VSL-HOME-7)',
      narrativeFormat: 'explainer',
      defaultStyleId: 'pixar-3d',
      defaultCaptionThemeId: 'hormozi-pop',
      aspectRatio: '16:9',
    },
    audio: {
      masterAudioPath: masterWav,
      narrationPath: voiceBusWav,
      bgmPath,
      sfxCues: allSfxEvents,
    },
    scenes: builtScenes.map(({ _voiceFile, ...clean }) => clean),
  };

  const manifestPath = path.join(PROJECT_DIR, 'render_manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log('[OK] render_manifest.json salvo em:', manifestPath);
}

main().catch((err) => {
  console.error('[ERRO PREPARE]', err);
  process.exit(1);
});
