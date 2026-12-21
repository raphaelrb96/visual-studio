#!/usr/bin/env node
/**
 * Vídeo Turbo — Produtor Cinema Motion Graphics v2.0 (4 Micro-VSLs)
 *  - Trilha sonora musical real sintetizada em DSP 48kHz Stereo (120 BPM Kick, Hi-hat, Synth Bass, Arpeggio, Pad)
 *  - SFX cinematográficos (Sub-Drop Boom, Filter-Sweep Whoosh, Tactile UI Pop, Tension Riser)
 *  - Narração Neural PT-BR via `node-edge-tts` com `saveSubtitles: true` (timestamps reais por palavra!)
 *  - Legendas Dinâmicas Palavra-por-Palavra (estilo Hormozi/Agency) sincronizadas com a voz
 *  - Motion Graphics 3D com GSAP (Câmera em movimento, Grid 3D em perspectiva, Partículas, Light-Sweep,
 *    Logo Vídeo Turbo SVG animado, Dashboards/Gráficos animados, Timeline 3D, Mockup Celular 9:16)
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { EdgeTTS } = require('node-edge-tts');

const ROOT_DIR = path.resolve(__dirname, '..');
const WORK_DIR = path.join(ROOT_DIR, '.tmp_vsl_build_v2');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'videos', 'hero');

const SAMPLE_RATE = 48000;

// ============================================================================
// 1. MOTOR DSP PURO (WAV 48kHz STEREO) — TRILHA MUSICAL + SFX DE AGÊNCIA
// ============================================================================
function writeWavStereo(filePath, leftFloat, rightFloat) {
  const numSamples = leftFloat.length;
  const buffer = Buffer.alloc(44 + numSamples * 4);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 4, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(2, 22); // Stereo
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 4, 28);
  buffer.writeUInt16LE(4, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 4, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-0.98, Math.min(0.98, leftFloat[i]));
    const r = Math.max(-0.98, Math.min(0.98, rightFloat[i]));
    buffer.writeInt16LE(Math.round(l * 32767), offset);
    buffer.writeInt16LE(Math.round(r * 32767), offset + 2);
    offset += 4;
  }
  fs.writeFileSync(filePath, buffer);
}

function generateCinemaBgm(durationSec, outPath, mood = 'corporate') {
  const totalSamples = Math.ceil(durationSec * SAMPLE_RATE);
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);

  const bpm = mood === 'personal' ? 104 : 118;
  const beatDur = 60 / bpm;
  const stepDur = beatDur / 4; // 16th note

  // Progressões harmônicas (Hz) — Am -> F -> C -> G (moderno, cinematográfico)
  const chords =
    mood === 'personal'
      ? [
          { bass: 130.81, notes: [261.63, 329.63, 392.0, 523.25] }, // C
          { bass: 98.0, notes: [246.94, 293.66, 392.0, 493.88] },   // G
          { bass: 110.0, notes: [220.0, 261.63, 329.63, 440.0] },   // Am
          { bass: 87.31, notes: [220.0, 261.63, 349.23, 440.0] },   // F
        ]
      : [
          { bass: 110.0, notes: [220.0, 261.63, 329.63, 392.0] },   // Am7
          { bass: 87.31, notes: [174.61, 220.0, 261.63, 329.63] },  // Fmaj7
          { bass: 130.81, notes: [261.63, 329.63, 392.0, 493.88] }, // Cmaj7
          { bass: 98.0, notes: [196.0, 246.94, 293.66, 392.0] },    // G6
        ];

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SAMPLE_RATE;
    const beatIdx = Math.floor(t / beatDur);
    const beatPos = (t % beatDur) / beatDur;
    const stepIdx = Math.floor(t / stepDur);
    const stepPos = (t % stepDur) / stepDur;
    const barIdx = Math.floor(beatIdx / 4);
    const chord = chords[barIdx % chords.length];

    // 1. Kick drum nos tempos 1 e 3 (ou 4-on-the-floor suave)
    let kick = 0;
    const isKickBeat = mood === 'personal' ? beatIdx % 2 === 0 : true;
    if (isKickBeat && beatPos < 0.35) {
      const kEnv = Math.exp(-beatPos * 16);
      const kFreq = 44 + 115 * Math.exp(-beatPos * 32);
      kick = Math.sin(2 * Math.PI * kFreq * (beatPos * beatDur)) * kEnv * 0.42;
    }

    // 2. Hi-hat rítmico nas colcheias
    let hat = 0;
    if (stepIdx % 2 === 1 && stepPos < 0.25) {
      const hEnv = Math.exp(-stepPos * 28);
      hat = (rand() * 2 - 1) * hEnv * 0.065;
    }

    // 3. Soft Snare / Clap nos tempos 2 e 4
    let snare = 0;
    if (beatIdx % 2 === 1 && beatPos < 0.22) {
      const sEnv = Math.exp(-beatPos * 18);
      snare = ((rand() * 2 - 1) * 0.14 + Math.sin(2 * Math.PI * 190 * t) * 0.08) * sEnv;
    }

    // 4. Synth Bass pulsante (sidechain suave com o kick)
    const sidechain = 0.35 + 0.65 * Math.min(1, beatPos * 2.5);
    const bassFreq = chord.bass * 0.5;
    const bassWave =
      Math.sin(2 * Math.PI * bassFreq * t) * 0.65 +
      Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.25;
    const bass = bassWave * sidechain * 0.26;

    // 5. Arpeggio Pluck cristalino
    const arpNote = chord.notes[stepIdx % chord.notes.length];
    const arpEnv = Math.exp(-stepPos * 9);
    const arp =
      (Math.sin(2 * Math.PI * arpNote * t) + 0.3 * Math.sin(4 * Math.PI * arpNote * t)) *
      arpEnv *
      0.09;

    // 6. Warm Stereo Pad
    let padL = 0;
    let padR = 0;
    for (let n = 0; n < chord.notes.length; n++) {
      const f = chord.notes[n];
      padL += Math.sin(2 * Math.PI * (f - 0.35) * t) * 0.045;
      padR += Math.sin(2 * Math.PI * (f + 0.35) * t) * 0.045;
    }

    // Fade in / Fade out global
    const fadeIn = Math.min(1, t / 0.8);
    const fadeOut = Math.min(1, Math.max(0, (durationSec - t) / 1.5));
    const env = fadeIn * fadeOut;

    const arpPanL = stepIdx % 2 === 0 ? 1.15 : 0.7;
    const arpPanR = stepIdx % 2 === 0 ? 0.7 : 1.15;

    L[i] = (kick + snare + hat * 0.8 + bass + arp * arpPanL + padL) * env;
    R[i] = (kick + snare + hat * 1.1 + bass + arp * arpPanR + padR) * env;
  }

  writeWavStereo(outPath, L, R);
}

function generateSfxLibrary(sfxDir) {
  fs.mkdirSync(sfxDir, { recursive: true });
  const subDrop = path.join(sfxDir, 'sub_drop.wav');
  const whoosh = path.join(sfxDir, 'whoosh.wav');
  const popClick = path.join(sfxDir, 'pop_click.wav');
  const riser = path.join(sfxDir, 'riser.wav');

  // 1. Sub-Drop Cinematic Impact (0.9s)
  {
    const n = Math.floor(0.9 * SAMPLE_RATE);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.exp(-t * 4.2);
      const freq = 36 + 90 * Math.exp(-t * 14);
      const punch = Math.sin(2 * Math.PI * freq * t) * env * 0.85;
      const crack = t < 0.03 ? (Math.sin(t * 2800) * (1 - t / 0.03)) * 0.35 : 0;
      L[i] = R[i] = punch + crack;
    }
    writeWavStereo(subDrop, L, R);
  }

  // 2. Whoosh Cinematic Sweep (0.55s)
  {
    const n = Math.floor(0.55 * SAMPLE_RATE);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    let seed = 42;
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const p = t / 0.55;
      seed = (seed * 16807) % 2147483647;
      const noise = (seed / 2147483647) * 2 - 1;
      const alpha = 0.03 + 0.25 * Math.sin(Math.PI * p);
      lp = lp + alpha * (noise - lp);
      const env = Math.sin(Math.PI * p) ** 1.4;
      L[i] = lp * env * 0.75 * (1 - 0.3 * p);
      R[i] = lp * env * 0.75 * (0.7 + 0.3 * p);
    }
    writeWavStereo(whoosh, L, R);
  }

  // 3. Tactile Pop / UI Click (0.12s)
  {
    const n = Math.floor(0.12 * SAMPLE_RATE);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const env = Math.exp(-t * 48);
      const f = 520 + 680 * Math.exp(-t * 60);
      L[i] = R[i] = Math.sin(2 * Math.PI * f * t) * env * 0.5;
    }
    writeWavStereo(popClick, L, R);
  }

  // 4. Tension Riser (1.2s)
  {
    const n = Math.floor(1.2 * SAMPLE_RATE);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      const p = t / 1.2;
      const f = 140 + 760 * (p * p);
      const env = p * p * (1 - Math.max(0, (p - 0.92) / 0.08));
      L[i] = Math.sin(2 * Math.PI * f * t) * env * 0.32;
      R[i] = Math.sin(2 * Math.PI * (f * 1.01) * t) * env * 0.32;
    }
    writeWavStereo(riser, L, R);
  }

  return { subDrop, whoosh, popClick, riser };
}

// ============================================================================
// 2. ROTEIROS & COREOGRAFIAS VISUAIS DAS 4 MICRO-VSLS
// ============================================================================
const VSL_DEFINITIONS = [
  {
    id: 'vsl-home',
    width: 1280,
    height: 720,
    aspect: '16:9',
    mood: 'corporate',
    voice: 'pt-BR-AntonioNeural',
    badge: 'VÍDEO TURBO // ESTÚDIO COMPLETO',
    scenes: [
      {
        visual: 'brand-hero',
        tag: '01 // RESULTADO IMEDIATO',
        headline: 'VÍDEOS PROFISSIONAIS EM POUCOS CLIQUES',
        sub: 'Para qualquer ocasião, com qualidade de estúdio.',
        narration:
          'Olhe bem para este vídeo que você está assistindo agora. E se você pudesse ter vídeos profissionais exatamente neste nível, de forma rápida e em poucos cliques, para qualquer ocasião?',
      },
      {
        visual: 'roi-bars',
        tag: '02 // EMPRESAS & CORPORAÇÕES',
        headline: 'ESCALA COMERCIAL SEM EQUIPE FIXA',
        sub: 'Anúncios, campanhas e conteúdo entregues no prazo.',
        narration:
          'O Vídeo Turbo atende desde empresas e corporações que precisam de vídeos prontos todo mês para vender e anunciar todos os dias...',
      },
      {
        visual: 'timeline-3d',
        tag: '03 // CRIADORES & EDITORES',
        headline: 'CONTROLE TOTAL NO ESTÚDIO ONLINE',
        sub: 'Edite modelos, fontes, efeitos e legendas em tempo real.',
        narration:
          '...até usuários criativos e editores que querem assumir o controle completo dentro do nosso estúdio interativo na nuvem.',
      },
      {
        visual: 'phone-gift',
        tag: '04 // USO PESSOAL & ENTRETENIMENTO',
        headline: 'HOMENAGENS E PERSONAGENS EM MINUTOS',
        sub: 'Pacote único pronto para emocionar no WhatsApp.',
        narration:
          'E também para quem quer criar vídeos pessoais inesquecíveis, homenagens de aniversário e personagens divertidos para família e amigos.',
      },
      {
        visual: 'cta-burst',
        tag: '05 // COMECE AGORA',
        headline: 'ESCOLHA SUA OPÇÃO AO LADO',
        sub: 'Empresarial • Estúdio Livre • Uso Pessoal',
        narration:
          'Qualidade de estúdio em minutos. Clique em um dos três botões aqui ao lado e comece agora mesmo no Vídeo Turbo.',
      },
    ],
  },
  {
    id: 'vsl-agencia',
    width: 1280,
    height: 720,
    aspect: '16:9',
    mood: 'corporate',
    voice: 'pt-BR-AntonioNeural',
    badge: 'AGÊNCIA VÍDEO TURBO // B2B RECORRENTE',
    scenes: [
      {
        visual: 'price-clash',
        tag: '01 // CUSTO OCULTO',
        headline: 'EDITOR CLT CUSTA R$ 4.500+/MÊS',
        sub: 'Fora impostos, férias e tempo perdido cobrando prazo.',
        narration:
          'Quanto custa manter um editor fixo hoje? Mais de quatro mil e quinhentos reais por mês, fora encargos e o tempo que você perde gerenciando prazos.',
      },
      {
        visual: 'schedule-grid',
        tag: '02 // TUDO PRONTO NA MÃO',
        headline: 'BRIEFING RÁPIDO. ENTREGA AGENDADA.',
        sub: 'Você escolhe as datas e recebe pronto para anunciar.',
        narration:
          'Na Agência Vídeo Turbo, você preenche suas preferências, agenda a data exata e recebe seus vídeos finalizados com roteiro, locução e identidade da sua marca.',
      },
      {
        visual: 'roi-bars',
        tag: '03 // FOCO EM CONVERSÃO',
        headline: '4.5X MAIS ECONÔMICO E PREVISÍVEL',
        sub: 'Planos recorrentes a partir de R$ 997 por mês.',
        narration:
          'Qualidade de estúdio todos os meses por uma fração do custo tradicional, sem fidelidade e com foco total em vendas.',
      },
      {
        visual: 'cta-burst',
        tag: '04 // ATIVE AGORA',
        headline: 'AGENDE SUA PRIMEIRA PRODUÇÃO',
        sub: 'Clique em Ativar Plano e comece hoje.',
        narration:
          'Pare de perder tempo tentando produzir sozinho. Clique em Ativar Plano e agende seus primeiros vídeos hoje mesmo.',
      },
    ],
  },
  {
    id: 'vsl-plataforma',
    width: 1280,
    height: 720,
    aspect: '16:9',
    mood: 'corporate',
    voice: 'pt-BR-AntonioNeural',
    badge: 'PLATAFORMA VÍDEO TURBO // SAAS',
    scenes: [
      {
        visual: 'price-clash',
        tag: '01 // STACK CONSOLIDADA',
        headline: 'CHEGA DE PAGAR 4 ASSINATURAS',
        sub: 'Editor + Voz + Legendas + Efeitos no mesmo lugar.',
        narration:
          'Chega de pagar quatro ferramentas diferentes todo mês para editar vídeo, gerar voz, legendar e procurar efeitos sonoros.',
      },
      {
        visual: 'timeline-3d',
        tag: '02 // CONTROLE EM TEMPO REAL',
        headline: 'EDITE TUDO DIRETO NO NAVEGADOR',
        sub: '33+ estilos visuais, personagens 2D/2.5D e fontes.',
        narration:
          'No Estúdio Vídeo Turbo você edita modelos, fontes, cores, personagens e animações em tempo real, com prévia instantânea na tela.',
      },
      {
        visual: 'brand-hero',
        tag: '03 // MULTI-FORMATO NATIVO',
        headline: '9:16 • 16:9 • 1:1 EM UM CLIQUE',
        sub: 'Renderização rápida em alta definição na nuvem.',
        narration:
          'Exporte em vertical para Reels e TikTok ou horizontal para YouTube, com renderização em nuvem a partir de noventa e sete reais por mês.',
      },
      {
        visual: 'cta-burst',
        tag: '04 // ACESSE O ESTÚDIO',
        headline: 'LIBERDADE TOTAL PARA CRIAR',
        sub: 'Clique em Acessar o Estúdio agora.',
        narration:
          'Assuma o controle da sua produção audiovisual. Clique em Acessar o Estúdio e crie seu primeiro vídeo agora.',
      },
    ],
  },
  {
    id: 'vsl-pessoal',
    width: 720,
    height: 1280,
    aspect: '9:16',
    mood: 'personal',
    voice: 'pt-BR-FranciscaNeural',
    badge: 'VÍDEO TURBO // USO PESSOAL',
    scenes: [
      {
        visual: 'brand-hero',
        tag: '01 // PRESENTE INESQUECÍVEL',
        headline: 'EMOCIONE QUEM VOCÊ AMA',
        sub: 'Esqueça presentes comuns que todo mundo esquece.',
        narration:
          'Sabe aquele presente comum que custa caro e logo cai no esquecimento? Que tal surpreender de um jeito que fica guardado para sempre?',
      },
      {
        visual: 'phone-gift',
        tag: '02 // PERSONALIZADO COM NOME',
        headline: 'HOMENAGENS E PERSONAGENS',
        sub: 'Aniversários, família e recados divertidos em minutos.',
        narration:
          'Imagine a reação da sua família recebendo um vídeo personalizado, chamando quem você ama pelo nome, com música emocionante ou personagens divertidos mandando parabéns.',
      },
      {
        visual: 'price-clash',
        tag: '03 // PAGAMENTO ÚNICO',
        headline: 'A PARTIR DE R$ 39 SEM MENSALIDADE',
        sub: 'Pronto para baixar e enviar no WhatsApp.',
        narration:
          'Sem mensalidade e sem complicação. É pagamento único a partir de trinta e nove reais, pronto em minutos para enviar no WhatsApp.',
      },
      {
        visual: 'cta-burst',
        tag: '04 // COMECE AGORA',
        headline: 'CRIE SUA HOMENAGEM HOJE',
        sub: 'Clique no botão e escolha seu pacote único.',
        narration:
          'Clique em Criar Minha Homenagem agora e faça o dia de alguém especial ficar inesquecível.',
      },
    ],
  },
];

function probeDuration(filePath) {
  const out = execFileSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath],
    { encoding: 'utf8' }
  ).trim();
  const n = parseFloat(out);
  return Number.isFinite(n) && n > 0.3 ? Number(n.toFixed(2)) : 4.0;
}

function parseWordTimings(subJsonPath, fallbackText, sceneStart, sceneDur) {
  try {
    if (fs.existsSync(subJsonPath)) {
      const raw = JSON.parse(fs.readFileSync(subJsonPath, 'utf8'));
      if (Array.isArray(raw) && raw.length > 0) {
        return raw.map((w) => ({
          text: String(w.part || w.text || '').trim(),
          start: sceneStart + Number(w.start || 0) / 1000,
          end: sceneStart + Number(w.end || 0) / 1000,
        })).filter((w) => w.text.length > 0);
      }
    }
  } catch {
    // fallback abaixo
  }
  const words = fallbackText.split(/\s+/).filter(Boolean);
  const per = (sceneDur - 0.35) / Math.max(1, words.length);
  return words.map((text, i) => ({
    text,
    start: sceneStart + i * per,
    end: sceneStart + (i + 1) * per,
  }));
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildVisualWidgetHtml(visualType, idx) {
  const logoSvg = `<svg viewBox="5 3 22 26" class="logo-svg"><path d="M19.8 4.2C20.2 3.7 20.9 4.0 20.8 4.7L18.4 13.5H25.2C25.8 13.5 26.2 14.2 25.8 14.7L12.6 27.9C12.1 28.4 11.4 28.0 11.6 27.3L14.2 18.3H7.2C6.6 18.3 6.2 17.6 6.6 17.1L19.8 4.2Z" fill="url(#goldGrad)"/></svg>`;

  if (visualType === 'brand-hero') {
    return `
      <div class="visual-stage" id="vis-${idx}">
        <div class="orb-ring"></div>
        <div class="logo-card">
          ${logoSvg}
          <div class="logo-label">VÍDEO TURBO</div>
          <div class="logo-sub">4K • 60FPS • STUDIO ENGINE</div>
        </div>
      </div>`;
  }
  if (visualType === 'roi-bars') {
    return `
      <div class="visual-stage" id="vis-${idx}">
        <div class="dash-card">
          <div class="dash-head"><span>CONVERSÃO &amp; RETENÇÃO</span><span class="gold-pill">+340%</span></div>
          <div class="bars-wrap">
            <div class="bar-col"><div class="bar-fill b1" id="bar-${idx}-1"></div><span>SEM 1</span></div>
            <div class="bar-col"><div class="bar-fill b2" id="bar-${idx}-2"></div><span>SEM 2</span></div>
            <div class="bar-col"><div class="bar-fill b3" id="bar-${idx}-3"></div><span>SEM 3</span></div>
            <div class="bar-col"><div class="bar-fill b4 gold-bar" id="bar-${idx}-4"></div><span>VÍDEO TURBO</span></div>
          </div>
        </div>
      </div>`;
  }
  if (visualType === 'timeline-3d') {
    return `
      <div class="visual-stage" id="vis-${idx}">
        <div class="tl-card">
          <div class="tl-head"><span>STUDIO.OS // TIMELINE</span><span class="gold-pill">TEMPO REAL</span></div>
          <div class="tl-tracks">
            <div class="tl-playhead" id="ph-${idx}"></div>
            <div class="tl-row"><span>CENA 2.5D</span><div class="tl-blk s1"></div><div class="tl-blk s2"></div></div>
            <div class="tl-row"><span>LEGENDAS</span><div class="tl-blk g1"></div><div class="tl-blk g2"></div><div class="tl-blk g1"></div></div>
            <div class="tl-row"><span>VOZ + SFX</span><div class="tl-blk s3"></div></div>
          </div>
        </div>
      </div>`;
  }
  if (visualType === 'schedule-grid') {
    return `
      <div class="visual-stage" id="vis-${idx}">
        <div class="sched-card">
          <div class="sched-row active"><span>SEG 04</span><strong>Criativo Anúncio #01</strong><em>PRONTO</em></div>
          <div class="sched-row active"><span>QUA 06</span><strong>Vídeo Institucional</strong><em>PRONTO</em></div>
          <div class="sched-row gold-row"><span>SEX 08</span><strong>Reels Oferta &amp; CTA</strong><em>ENTREGUE HD</em></div>
        </div>
      </div>`;
  }
  if (visualType === 'price-clash') {
    return `
      <div class="visual-stage" id="vis-${idx}">
        <div class="clash-wrap">
          <div class="clash-old"><span>MODELO ANTIGO</span><strong>R$ 4.500/mês</strong></div>
          <div class="clash-arrow">→</div>
          <div class="clash-new"><span>VÍDEO TURBO</span><strong>ECONOMIA 4.5X</strong></div>
        </div>
      </div>`;
  }
  if (visualType === 'phone-gift') {
    return `
      <div class="visual-stage" id="vis-${idx}">
        <div class="phone-mock">
          <div class="phone-top"><span>WHATSAPP HD</span><span>9:16</span></div>
          <div class="phone-body">
            <div class="phone-badge">HOMENAGEM ESPECIAL</div>
            <div class="phone-title">Parabéns, Maria!</div>
            <div class="phone-sub">Vídeo pronto com personagem e música</div>
          </div>
        </div>
      </div>`;
  }
  // cta-burst
  return `
    <div class="visual-stage" id="vis-${idx}">
      <div class="cta-card">
        ${logoSvg}
        <div class="cta-btn-mock">COMEÇAR AGORA →</div>
      </div>
    </div>`;
}

function buildMotionHtml(vsl, timelineScenes, totalDuration) {
  const isVertical = vsl.aspect === '9:16';

  // Agrupar palavras em blocos de 4 palavras (estilo Hormozi Viral Captions)
  const captionBlocks = [];
  for (const sc of timelineScenes) {
    const words = sc.words || [];
    for (let i = 0; i < words.length; i += 4) {
      const chunk = words.slice(i, i + 4);
      if (chunk.length === 0) continue;
      captionBlocks.push({
        start: chunk[0].start,
        end: Math.max(chunk[chunk.length - 1].end, chunk[0].start + 0.35),
        words: chunk,
      });
    }
  }

  const scenesHtml = timelineScenes
    .map((sc, idx) => `
      <div class="clip scene-clip" id="scene-${idx}" data-start="${sc.start.toFixed(2)}" data-duration="${sc.duration.toFixed(2)}" data-track-index="0">
        <div class="scene-layout" id="scene-inner-${idx}">
          <div class="copy-col">
            <div class="tag-line" id="tag-${idx}">${escapeHtml(sc.tag)}</div>
            <h1 class="headline" id="hl-${idx}">${escapeHtml(sc.headline)}</h1>
            <p class="subline" id="sub-${idx}">${escapeHtml(sc.sub)}</p>
          </div>
          <div class="visual-col">
            ${buildVisualWidgetHtml(sc.visual, idx)}
          </div>
        </div>
      </div>`)
    .join('\n');

  const captionsHtml = captionBlocks
    .map((blk, bIdx) => {
      const dur = Math.max(0.25, blk.end - blk.start);
      const wordsSpan = blk.words
        .map((w, wIdx) => `<span class="cap-w" id="cw-${bIdx}-${wIdx}">${escapeHtml(w.text)}</span>`)
        .join(' ');
      return `<div class="clip cap-block" id="cb-${bIdx}" data-start="${blk.start.toFixed(2)}" data-duration="${dur.toFixed(2)}" data-track-index="1"><div class="cap-pill" id="cp-${bIdx}">${wordsSpan}</div></div>`;
    })
    .join('\n');

  const sceneAnims = timelineScenes
    .map((sc, idx) => {
      const s = sc.start.toFixed(2);
      const d = sc.duration.toFixed(2);
      const outAt = Math.max(sc.start + 0.4, sc.start + sc.duration - 0.35).toFixed(2);
      let extra = '';
      if (sc.visual === 'roi-bars') {
        extra = `
          tl.fromTo('#bar-${idx}-1', { scaleY: 0 }, { scaleY: 1, duration: 0.55, ease: 'power3.out' }, ${(sc.start + 0.25).toFixed(2)});
          tl.fromTo('#bar-${idx}-2', { scaleY: 0 }, { scaleY: 1, duration: 0.55, ease: 'power3.out' }, ${(sc.start + 0.4).toFixed(2)});
          tl.fromTo('#bar-${idx}-3', { scaleY: 0 }, { scaleY: 1, duration: 0.55, ease: 'power3.out' }, ${(sc.start + 0.55).toFixed(2)});
          tl.fromTo('#bar-${idx}-4', { scaleY: 0 }, { scaleY: 1, duration: 0.7, ease: 'elastic.out(1, 0.7)' }, ${(sc.start + 0.7).toFixed(2)});
        `;
      } else if (sc.visual === 'timeline-3d') {
        extra = `tl.fromTo('#ph-${idx}', { x: 0 }, { x: 340, duration: ${Math.max(1, sc.duration - 0.5).toFixed(2)}, ease: 'none' }, ${(sc.start + 0.2).toFixed(2)});`;
      }
      return `
        tl.fromTo('#scene-inner-${idx}', { opacity: 0, scale: 0.94, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: 0.48, ease: 'power4.out' }, ${s});
        tl.fromTo('#hl-${idx}', { x: -34, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: 'power3.out' }, ${(sc.start + 0.08).toFixed(2)});
        tl.fromTo('#vis-${idx}', { scale: 0.88, rotateY: -12, opacity: 0 }, { scale: 1, rotateY: 0, opacity: 1, duration: 0.65, ease: 'back.out(1.4)' }, ${(sc.start + 0.14).toFixed(2)});
        tl.to('#vis-${idx}', { y: -8, scale: 1.03, duration: ${Math.max(0.8, sc.duration - 0.8).toFixed(2)}, ease: 'sine.inOut' }, ${(sc.start + 0.75).toFixed(2)});
        ${extra}
        tl.to('#scene-inner-${idx}', { opacity: 0, scale: 1.04, y: -16, duration: 0.3, ease: 'power2.in' }, ${outAt});
      `;
    })
    .join('\n');

  const captionAnims = captionBlocks
    .map((blk, bIdx) => {
      const pop = `tl.fromTo('#cp-${bIdx}', { scale: 0.88, y: 12, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.16, ease: 'back.out(1.7)' }, ${blk.start.toFixed(2)});`;
      const wordHighlights = blk.words
        .map((w, wIdx) => `tl.to('#cw-${bIdx}-${wIdx}', { color: '#f5ce6b', scale: 1.12, duration: 0.1 }, ${w.start.toFixed(2)});`)
        .join('\n');
      return pop + '\n' + wordHighlights;
    })
    .join('\n');

  const particlesHtml = Array.from({ length: 18 }, (_, p) => {
    const left = (p * 19 + 7) % 94;
    const top = (p * 23 + 11) % 88;
    const size = 3 + (p % 4) * 2;
    return `<span class="pt" id="pt-${p}" style="left:${left}%;top:${top}%;width:${size}px;height:${size}px;"></span>`;
  }).join('');

  const particleAnims = Array.from({ length: 18 }, (_, p) =>
    `tl.to('#pt-${p}', { y: -${80 + (p % 5) * 45}, opacity: ${p % 2 === 0 ? 0.85 : 0.4}, duration: ${totalDuration.toFixed(2)}, ease: 'none' }, 0);`
  ).join('\n');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(vsl.id)}</title>
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: ${vsl.width}px;
      height: ${vsl.height}px;
      overflow: hidden;
      background: #040406;
      color: #f4f4f5;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    }
    #root {
      position: relative;
      width: ${vsl.width}px;
      height: ${vsl.height}px;
      background: #040406;
      perspective: 1100px;
      overflow: hidden;
    }
    /* Perspectiva 3D Grid Floor + Spotlight Dourado */
    .bg-floor {
      position: absolute;
      left: -25%; right: -25%; bottom: -25%; height: 65%;
      background-image:
        linear-gradient(to right, rgba(212,175,55,0.14) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(212,175,55,0.14) 1px, transparent 1px);
      background-size: 54px 54px;
      transform: rotateX(64deg);
      mask-image: linear-gradient(to top, rgba(0,0,0,0.8), transparent);
      -webkit-mask-image: linear-gradient(to top, rgba(0,0,0,0.8), transparent);
      z-index: 1;
    }
    .bg-glow {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(ellipse 65% 45% at 50% 10%, rgba(229,184,75,0.22) 0%, transparent 70%),
        radial-gradient(ellipse 50% 40% at 80% 75%, rgba(212,212,216,0.08) 0%, transparent 70%);
      z-index: 2;
    }
    .light-sweep {
      position: absolute;
      top: -20%; bottom: -20%; width: 220px; left: -260px;
      background: linear-gradient(90deg, transparent, rgba(255,243,196,0.12), transparent);
      transform: skewX(-22deg);
      z-index: 4;
    }
    .pt {
      position: absolute;
      border-radius: 999px;
      background: #f3ce72;
      box-shadow: 0 0 12px rgba(243,206,114,0.85);
      opacity: 0.25;
      z-index: 3;
    }
    .top-hud {
      position: absolute;
      top: 24px; left: 40px; right: 40px;
      display: flex; align-items: center; justify-content: space-between;
      font-family: 'Consolas', monospace;
      font-size: 13px; letter-spacing: 0.2em; color: #a1a1aa;
      border-bottom: 1px solid rgba(255,255,255,0.08);
      padding-bottom: 12px;
      z-index: 25;
    }
    .rec-dot { display: inline-block; width: 9px; height: 9px; border-radius: 999px; background: #e5b84b; margin-right: 10px; box-shadow: 0 0 12px #e5b84b; }

    .scene-clip {
      position: absolute;
      inset: 0;
      padding: ${isVertical ? '100px 44px 230px' : '84px 56px 145px'};
      display: flex; align-items: center; justify-content: center;
      z-index: 10;
    }
    .scene-layout {
      width: 100%; height: 100%;
      display: flex;
      flex-direction: ${isVertical ? 'column' : 'row'};
      align-items: center;
      justify-content: space-between;
      gap: ${isVertical ? '36px' : '48px'};
      opacity: 0;
    }
    .copy-col {
      flex: 1.1;
      display: flex; flex-direction: column; gap: 16px;
      text-align: ${isVertical ? 'center' : 'left'};
    }
    .visual-col {
      flex: 0.95;
      width: 100%;
      display: flex; align-items: center; justify-content: center;
      perspective: 900px;
    }
    .tag-line {
      font-family: 'Consolas', monospace;
      font-size: ${isVertical ? '16px' : '15px'};
      letter-spacing: 0.22em;
      color: #f3ce72;
      font-weight: 700;
    }
    .headline {
      font-size: ${isVertical ? '48px' : '54px'};
      line-height: 1.04;
      font-weight: 900;
      letter-spacing: -0.025em;
      background: linear-gradient(180deg, #ffffff 0%, #fff1c2 55%, #c8962e 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .subline {
      font-size: ${isVertical ? '21px' : '21px'};
      color: #d4d4d8;
      line-height: 1.4;
      font-weight: 500;
    }

    /* Visual Widgets */
    .visual-stage {
      width: 100%;
      display: flex; align-items: center; justify-content: center;
      position: relative;
    }
    .logo-svg { width: 72px; height: 72px; filter: drop-shadow(0 0 22px rgba(229,184,75,0.65)); }
    .logo-card {
      padding: 40px 48px; border-radius: 22px;
      background: linear-gradient(160deg, #1b160c, #0b0b0e);
      border: 1.5px solid rgba(229,184,75,0.65);
      box-shadow: 0 24px 70px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.2);
      display: flex; flex-direction: column; align-items: center; gap: 14px;
    }
    .logo-label { font-size: 28px; font-weight: 900; letter-spacing: 0.08em; color: #fff; }
    .logo-sub { font-family: 'Consolas', monospace; font-size: 12px; letter-spacing: 0.2em; color: #e5b84b; }

    .dash-card, .tl-card, .sched-card {
      width: 100%; max-width: 480px;
      padding: 26px; border-radius: 18px;
      background: linear-gradient(160deg, #16161c, #0a0a0d);
      border: 1.5px solid rgba(212,175,55,0.45);
      box-shadow: 0 24px 60px rgba(0,0,0,0.8);
    }
    .dash-head, .tl-head {
      display: flex; justify-content: space-between; align-items: center;
      font-family: 'Consolas', monospace; font-size: 12px; color: #a1a1aa;
      margin-bottom: 22px;
    }
    .gold-pill {
      padding: 4px 10px; border-radius: 6px;
      background: linear-gradient(180deg, #f3ce72, #b58118);
      color: #000; font-weight: 800; font-size: 12px;
    }
    .bars-wrap {
      height: 170px; display: flex; align-items: flex-end; justify-content: space-between; gap: 18px;
    }
    .bar-col { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; gap: 8px; }
    .bar-col span { font-family: 'Consolas', monospace; font-size: 11px; color: #a1a1aa; }
    .bar-fill { width: 100%; border-radius: 8px 8px 2px 2px; transform-origin: bottom; background: linear-gradient(180deg, #71717a, #27272a); }
    .b1 { height: 34%; } .b2 { height: 52%; } .b3 { height: 68%; }
    .b4.gold-bar { height: 98%; background: linear-gradient(180deg, #fff3c4, #e5b84b, #9c6e18); box-shadow: 0 0 26px rgba(229,184,75,0.45); }

    .tl-tracks { position: relative; display: flex; flex-direction: column; gap: 14px; padding: 14px; border-radius: 10px; background: #060608; border: 1px solid #27272a; overflow: hidden; }
    .tl-playhead { position: absolute; top: 0; bottom: 0; left: 95px; width: 3px; background: #f3ce72; box-shadow: 0 0 14px #f3ce72; z-index: 5; }
    .tl-row { display: flex; align-items: center; gap: 10px; }
    .tl-row span { width: 82px; font-family: 'Consolas', monospace; font-size: 11px; color: #a1a1aa; }
    .tl-blk { height: 26px; border-radius: 6px; }
    .s1 { width: 140px; background: #3f3f46; border: 1px solid #71717a; }
    .s2 { width: 170px; background: #27272a; border: 1px solid #52525b; }
    .g1 { width: 95px; background: rgba(229,184,75,0.28); border: 1px solid #e5b84b; }
    .g2 { width: 120px; background: rgba(229,184,75,0.38); border: 1px solid #f3ce72; }
    .s3 { width: 310px; background: rgba(212,212,216,0.18); border: 1px solid #a1a1aa; }

    .sched-card { display: flex; flex-direction: column; gap: 12px; }
    .sched-row { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-radius: 10px; background: #09090c; border: 1px solid #27272a; font-size: 14px; }
    .sched-row span { font-family: 'Consolas', monospace; color: #a1a1aa; font-size: 12px; }
    .sched-row em { font-style: normal; font-family: 'Consolas', monospace; font-size: 11px; color: #e5b84b; }
    .gold-row { border-color: #e5b84b; background: rgba(229,184,75,0.12); }

    .clash-wrap { display: flex; align-items: center; gap: 18px; }
    .clash-old, .clash-new { padding: 24px 26px; border-radius: 16px; display: flex; flex-direction: column; gap: 8px; text-align: center; }
    .clash-old { background: #141418; border: 1px solid #3f3f46; }
    .clash-old span { font-family: 'Consolas', monospace; font-size: 11px; color: #71717a; }
    .clash-old strong { font-size: 26px; color: #a1a1aa; text-decoration: line-through; }
    .clash-arrow { font-size: 32px; color: #e5b84b; font-weight: 900; }
    .clash-new { background: linear-gradient(160deg, #271e0c, #0e0b06); border: 2px solid #e5b84b; box-shadow: 0 0 36px rgba(229,184,75,0.28); }
    .clash-new span { font-family: 'Consolas', monospace; font-size: 11px; color: #f3ce72; }
    .clash-new strong { font-size: 26px; color: #fff; }

    .phone-mock { width: 250px; padding: 14px; border-radius: 28px; background: linear-gradient(180deg, #272011, #09090b); border: 2px solid #e5b84b; box-shadow: 0 24px 60px rgba(0,0,0,0.85); }
    .phone-top { display: flex; justify-content: space-between; font-family: 'Consolas', monospace; font-size: 10px; color: #e5b84b; margin-bottom: 12px; }
    .phone-body { padding: 28px 16px; border-radius: 18px; background: #050507; border: 1px solid rgba(229,184,75,0.3); text-align: center; display: flex; flex-direction: column; gap: 10px; }
    .phone-badge { font-family: 'Consolas', monospace; font-size: 10px; color: #f3ce72; letter-spacing: 0.14em; }
    .phone-title { font-size: 24px; font-weight: 900; color: #fff; }
    .phone-sub { font-size: 13px; color: #a1a1aa; }

    .cta-card { display: flex; flex-direction: column; align-items: center; gap: 20px; }
    .cta-btn-mock {
      padding: 20px 38px; border-radius: 12px;
      background: linear-gradient(180deg, #f3ce72, #d49e2a, #9c6e18);
      color: #000; font-family: 'Consolas', monospace; font-size: 20px; font-weight: 900; letter-spacing: 0.12em;
      box-shadow: 0 12px 40px rgba(229,184,75,0.45);
    }

    /* Legendas Dinâmicas Palavra-por-Palavra (Hormozi Style) */
    .cap-block {
      position: absolute;
      left: 0; right: 0;
      bottom: ${isVertical ? '72px' : '34px'};
      display: flex; justify-content: center;
      z-index: 30;
    }
    .cap-pill {
      padding: ${isVertical ? '14px 26px' : '12px 28px'};
      border-radius: 12px;
      background: rgba(6,6,9,0.92);
      border: 1.5px solid rgba(229,184,75,0.55);
      box-shadow: 0 12px 36px rgba(0,0,0,0.85);
      display: flex; flex-wrap: wrap; justify-content: center; gap: 10px;
      max-width: 88%;
    }
    .cap-w {
      display: inline-block;
      font-size: ${isVertical ? '28px' : '26px'};
      font-weight: 900;
      letter-spacing: -0.01em;
      color: #ffffff;
      text-transform: uppercase;
    }

    .progress-rail { position: absolute; left: 0; right: 0; bottom: 0; height: 5px; background: #18181b; z-index: 40; }
    .progress-fill { width: 100%; height: 100%; transform-origin: left; transform: scaleX(0); background: linear-gradient(90deg, #b58118, #f3ce72, #fff5cf); }
  </style>
</head>
<body>
  <svg width="0" height="0" style="position:absolute">
    <defs>
      <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff5cf" />
        <stop offset="55%" stop-color="#e5b84b" />
        <stop offset="100%" stop-color="#9c6e18" />
      </linearGradient>
    </defs>
  </svg>

  <div id="root" data-composition-id="main" data-width="${vsl.width}" data-height="${vsl.height}" data-duration="${totalDuration.toFixed(2)}" data-fps="24">
    <div class="bg-floor" id="bg-floor"></div>
    <div class="bg-glow"></div>
    <div class="light-sweep" id="light-sweep"></div>
    ${particlesHtml}

    <div class="top-hud">
      <div><span class="rec-dot"></span>${escapeHtml(vsl.badge)}</div>
      <div>STUDIO MOTION // HD</div>
    </div>

    ${scenesHtml}
    ${captionsHtml}

    <div class="progress-rail"><div class="progress-fill" id="progress-fill"></div></div>
    <audio id="master-audio" class="clip" src="assets/master_audio.wav" data-start="0" data-duration="${totalDuration.toFixed(2)}"></audio>
  </div>

  <script>
    window.__timelines = window.__timelines || {};
    const tl = gsap.timeline({ paused: true });
    tl.to('#progress-fill', { scaleX: 1, duration: ${totalDuration.toFixed(2)}, ease: 'none' }, 0);
    tl.to('#bg-floor', { backgroundPosition: '0px 260px', duration: ${totalDuration.toFixed(2)}, ease: 'none' }, 0);
    tl.to('#light-sweep', { x: ${vsl.width + 600}, duration: 2.2, ease: 'power2.inOut' }, 0.6);
    tl.to('#light-sweep', { x: ${vsl.width + 600}, duration: 2.4, ease: 'power2.inOut' }, ${(totalDuration * 0.45).toFixed(2)});
    ${particleAnims}
    ${sceneAnims}
    ${captionAnims}
    window.__timelines['main'] = tl;
  </script>
</body>
</html>`;
}

async function buildOneVsl(vsl, sfx) {
  console.log(`\n=== [Motion Graphics v2] Produzindo ${vsl.id} (${vsl.width}x${vsl.height}) ===`);
  const projDir = path.join(WORK_DIR, vsl.id);
  const assetsDir = path.join(projDir, 'assets');
  fs.rmSync(projDir, { recursive: true, force: true });
  fs.mkdirSync(assetsDir, { recursive: true });

  const timelineScenes = [];
  let cursor = 0;

  for (let i = 0; i < vsl.scenes.length; i++) {
    const sc = vsl.scenes[i];
    const mp3Path = path.join(assetsDir, `scene_${i}.mp3`);
    console.log(`  [TTS+Subs] Cena ${i + 1}/${vsl.scenes.length} (${vsl.voice})...`);
    const tts = new EdgeTTS({
      voice: vsl.voice,
      lang: 'pt-BR',
      rate: '+8%',
      saveSubtitles: true,
    });
    await tts.ttsPromise(sc.narration, mp3Path);
    const dur = probeDuration(mp3Path);
    const sceneDuration = Number((dur + 0.4).toFixed(2));
    const words = parseWordTimings(`${mp3Path}.json`, sc.narration, cursor, sceneDuration);

    timelineScenes.push({
      ...sc,
      mp3Path,
      start: Number(cursor.toFixed(2)),
      duration: sceneDuration,
      words,
    });
    cursor += sceneDuration;
  }

  const totalDuration = Number((cursor + 0.4).toFixed(2));
  console.log(`  [Timing] Duração total: ${totalDuration}s`);

  // Trilha sonora musical real (120 BPM Groove)
  const bgmPath = path.join(assetsDir, 'bgm_music.wav');
  console.log(`  [Music] Sintetizando trilha musical (${vsl.mood})...`);
  generateCinemaBgm(totalDuration, bgmPath, vsl.mood);

  // Mixagem -14 LUFS: Narração em destaque + Trilha Musical + SFX sincronizados
  const masterAudioPath = path.join(assetsDir, 'master_audio.wav');
  const ffInputs = ['-y', '-i', bgmPath];
  const filters = ['[0:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.22[a_bgm]'];
  const mixLabels = ['[a_bgm]'];
  let idx = 1;

  for (let i = 0; i < timelineScenes.length; i++) {
    const sc = timelineScenes[i];
    const delayMs = Math.round(sc.start * 1000);
    ffInputs.push('-i', sc.mp3Path);
    filters.push(`[${idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${delayMs}|${delayMs},volume=1.15[a_n${i}]`);
    mixLabels.push(`[a_n${i}]`);
    idx++;

    // SFX na transição da cena
    const sfxFile = i === 0 ? sfx.subDrop : i === timelineScenes.length - 1 ? sfx.riser : sfx.whoosh;
    const sfxDelay = i === timelineScenes.length - 1 ? Math.max(0, delayMs - 600) : delayMs;
    ffInputs.push('-i', sfxFile);
    filters.push(`[${idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${sfxDelay}|${sfxDelay},volume=0.75[a_s${i}]`);
    mixLabels.push(`[a_s${i}]`);
    idx++;

    // Pop click no widget visual
    ffInputs.push('-i', sfx.popClick);
    filters.push(`[${idx}:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${delayMs + 220}|${delayMs + 220},volume=0.55[a_p${i}]`);
    mixLabels.push(`[a_p${i}]`);
    idx++;
  }

  filters.push(
    `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=longest:dropout_transition=0,loudnorm=I=-14:TP=-1.5:LRA=11[a_out]`
  );

  console.log(`  [Audio] Mixando trilha + narração + SFX (-14 LUFS)...`);
  execFileSync(
    'ffmpeg',
    [...ffInputs, '-filter_complex', filters.join(';'), '-map', '[a_out]', '-t', totalDuration.toFixed(2), '-ar', '48000', '-ac', '2', masterAudioPath],
    { stdio: 'ignore' }
  );

  const html = buildMotionHtml(vsl, timelineScenes, totalDuration);
  fs.writeFileSync(path.join(projDir, 'index.html'), html, 'utf8');

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const finalMp4 = path.join(OUT_DIR, `${vsl.id}.mp4`);

  console.log(`  [Render] Renderizando ${vsl.id}.mp4 via HyperFrames...`);
  const isWin = process.platform === 'win32';
  execFileSync(
    isWin ? 'cmd.exe' : 'npx',
    isWin
      ? ['/c', 'npx', 'hyperframes', 'render', projDir, '-o', finalMp4]
      : ['hyperframes', 'render', projDir, '-o', finalMp4],
    { stdio: 'inherit', cwd: ROOT_DIR }
  );

  console.log(`  [OK] Salvo em ${finalMp4}`);
}

async function main() {
  fs.mkdirSync(WORK_DIR, { recursive: true });
  const sfx = generateSfxLibrary(path.join(WORK_DIR, '_sfx'));

  for (const vsl of VSL_DEFINITIONS) {
    await buildOneVsl(vsl, sfx);
  }

  console.log('\nTodos os 4 vídeos Motion Graphics v2.0 foram gerados com sucesso!');
}

main().catch((err) => {
  console.error('Erro ao gerar Micro-VSLs v2:', err);
  process.exit(1);
});
