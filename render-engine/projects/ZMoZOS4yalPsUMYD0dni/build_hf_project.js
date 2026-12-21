#!/usr/bin/env node
/**
 * Gerador Determinístico HyperFrames 1-Bit Dither (16 Cenas · 9:16 · 1080x1920 @ 30fps)
 * Lê narration_timeline.json (Narration-First) e gera hf_project/index.html com sincronia exata.
 */
const fs = require('fs');
const path = require('path');

const PROJECT_DIR = __dirname;
const TIMELINE_PATH = path.join(PROJECT_DIR, 'narration_timeline.json');
const OUT_HTML = path.join(PROJECT_DIR, 'hf_project', 'index.html');

const tl = JSON.parse(fs.readFileSync(TIMELINE_PATH, 'utf8'));
const T = tl.totalDurationSec;
const scenes = tl.scenes;

function esc(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Quebra legendas longas em frases naturais (5–7 palavras) sincronizadas proporcionalmente à duração da fala
function buildCaptionsHtml() {
  const blocks = [];
  scenes.forEach((sc, idx) => {
    const words = sc.caption.split(/\s+/);
    const speakStart = Number((sc.startSec + 0.08).toFixed(2));
    const speakDur = Math.max(1.8, sc.speechSec || sc.durationSec - 0.3);
    if (words.length <= 10) {
      blocks.push(
        `<div id="cap_${idx + 1}" class="caption-dock clip" data-start="${speakStart}" data-duration="${Number((sc.durationSec - 0.15).toFixed(2))}" data-track-index="8"><div class="caption-pill">${esc(sc.caption)}</div></div>`
      );
    } else {
      const mid = Math.ceil(words.length / 2);
      const p1 = words.slice(0, mid).join(' ');
      const p2 = words.slice(mid).join(' ');
      const d1 = Number((speakDur * 0.5).toFixed(2));
      const d2 = Number((sc.durationSec - d1 - 0.15).toFixed(2));
      const s2 = Number((speakStart + d1).toFixed(2));
      blocks.push(
        `<div id="cap_${idx + 1}a" class="caption-dock clip" data-start="${speakStart}" data-duration="${d1}" data-track-index="8"><div class="caption-pill">${esc(p1)}</div></div>`
      );
      blocks.push(
        `<div id="cap_${idx + 1}b" class="caption-dock clip" data-start="${s2}" data-duration="${Math.max(1.2, d2)}" data-track-index="8"><div class="caption-pill">${esc(p2)}</div></div>`
      );
    }
  });
  return blocks.join('\n    ');
}

// Helper timing with 0.42s transition overlap
function timingAttrs(i) {
  const sc = scenes[i];
  const overlap = i === 0 ? 0 : 0.40;
  const start = Number(Math.max(0, sc.startSec - overlap).toFixed(2));
  const nextStart = i < scenes.length - 1 ? scenes[i + 1].startSec : T;
  const end = i < scenes.length - 1 ? Number((nextStart + 0.15).toFixed(2)) : T;
  const dur = Number((end - start).toFixed(2));
  return { start, dur, exactStart: sc.startSec, exactDur: sc.durationSec, track: i % 2 };
}

const ts = scenes.map((_, i) => timingAttrs(i));

const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=1080, height=1920" />
  <title>Micro-VSL Principal — Vídeo Turbo (1-Bit Dither)</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@600;700;800;900&family=JetBrains+Mono:wght@500;700;800&family=Space+Grotesk:wght@700&display=swap" rel="stylesheet" />
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
    :root {
      --ink-dark: #100C18;
      --card-dark: #191326;
      --paper: #F4F0E6;
      --plum: #241726;
      --violet: #5B5173;
      --gold: #D4AF37;
      --gold-hi: #F5DC84;
      --gold-dk: #8C6A12;
      --crimson: #E04438;
      --mint: #3ED187;
      --white: #FFFFFF;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 1080px; height: 1920px; overflow: hidden;
      background: var(--ink-dark);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      color: var(--white);
      -webkit-font-smoothing: antialiased;
    }
    #root { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: var(--ink-dark); }
    .scene { position: absolute; inset: 0; width: 1080px; height: 1920px; overflow: hidden; }
    .stage { position: relative; width: 1080px; height: 1920px; overflow: hidden; }

    /* 1-Bit Dither Halftone Surfaces (Cult Retro Stipple + Gold Accent) */
    .dither-dark {
      background-color: var(--ink-dark);
      background-image:
        radial-gradient(rgba(212, 175, 55, 0.14) 1.5px, transparent 1.5px),
        radial-gradient(rgba(91, 81, 115, 0.16) 1.5px, transparent 1.5px);
      background-size: 16px 16px;
      background-position: 0 0, 8px 8px;
    }
    .dither-light {
      background-color: var(--paper);
      background-image:
        radial-gradient(rgba(36, 23, 38, 0.12) 1.5px, transparent 1.5px),
        radial-gradient(rgba(91, 81, 115, 0.08) 1.5px, transparent 1.5px);
      background-size: 14px 14px;
      background-position: 0 0, 7px 7px;
      color: var(--plum);
    }

    .dither-glow {
      position: absolute; width: 820px; height: 820px; border-radius: 50%;
      background: radial-gradient(circle, rgba(212,175,55,0.22) 0%, rgba(91,81,115,0.08) 45%, transparent 72%);
      pointer-events: none;
    }

    /* Adaptive 1-Bit Top HUD */
    .hud {
      position: absolute; top: 52px; left: 52px; right: 52px; height: 64px;
      padding: 0 24px; display: flex; align-items: center; justify-content: space-between;
      font-family: 'JetBrains Mono', monospace; font-size: 18px; font-weight: 800;
      letter-spacing: 0.1em; text-transform: uppercase; z-index: 50;
    }
    .hud-d {
      background: #140F20; color: var(--gold-hi);
      border: 3px solid var(--gold); box-shadow: 6px 6px 0 var(--violet);
    }
    .hud-l {
      background: #FFFFFF; color: var(--plum);
      border: 3.5px solid var(--plum); box-shadow: 6px 6px 0 var(--violet);
    }

    /* Safe-Zone Bottom Captions (WCAG AAA) */
    .caption-dock {
      position: absolute; left: 52px; right: 52px; bottom: 112px;
      display: flex; justify-content: center; z-index: 95; pointer-events: none;
    }
    .caption-pill {
      padding: 18px 32px; background: #100C18;
      border: 3.5px solid var(--gold); box-shadow: 8px 8px 0 var(--violet);
      color: #FFFFFF; font-size: 34px; font-weight: 800; line-height: 1.24;
      text-align: center; max-width: 950px;
    }

    /* Common 1-Bit Dither Retro Blocks */
    .body-wrap {
      position: absolute; inset: 152px 52px 276px 52px;
      display: flex; flex-direction: column; justify-content: space-between;
    }
    .disp { font-family: 'Space Grotesk', 'Inter', sans-serif; font-weight: 700; letter-spacing: -0.03em; line-height: 1.0; }
    .mono { font-family: 'JetBrains Mono', monospace; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; }

    .tag-gold {
      display: inline-block; padding: 10px 20px; align-self: flex-start;
      background: var(--gold); color: var(--plum); border: 3px solid var(--plum);
      box-shadow: 5px 5px 0 var(--violet); font-size: 18px;
    }
    .tag-plum {
      display: inline-block; padding: 10px 20px; align-self: flex-start;
      background: var(--plum); color: var(--gold-hi); border: 3px solid var(--gold);
      box-shadow: 5px 5px 0 var(--violet); font-size: 18px;
    }

    .box-d {
      background: var(--card-dark); border: 3.5px solid var(--gold);
      box-shadow: 10px 10px 0 var(--violet); padding: 34px; position: relative;
    }
    .box-l {
      background: #FFFFFF; border: 4px solid var(--plum);
      box-shadow: 10px 10px 0 var(--violet); padding: 34px; color: var(--plum); position: relative;
    }
    .box-gold {
      background: linear-gradient(155deg, #F7E192 0%, #D4AF37 60%, #B38A1C 100%);
      border: 4px solid var(--plum); box-shadow: 12px 12px 0 var(--violet);
      padding: 38px; color: var(--plum); position: relative;
    }

    .h-big { font-size: 82px; margin-top: 18px; }
    .h-med { font-size: 68px; margin-top: 16px; }

    /* Scene specific visual elements */
    .strike-slash {
      position: absolute; left: -30px; right: -30px; top: 48%; height: 18px;
      background: var(--crimson); border: 3px solid var(--plum); transform-origin: left center;
    }
    .stamp-retro {
      position: absolute; top: 50%; left: 50%; margin-left: -300px; margin-top: -50px;
      width: 600px; height: 100px; background: var(--plum); color: var(--gold-hi);
      border: 5px solid var(--gold); box-shadow: 8px 8px 0 var(--crimson);
      display: flex; align-items: center; justify-content: center; font-size: 34px;
    }

    .fan-stage {
      position: relative; height: 820px; display: flex; align-items: center; justify-content: center;
    }
    .fan-phone {
      position: absolute; width: 340px; height: 610px;
      background: #140F20; border: 5px solid var(--gold); box-shadow: 12px 14px 0 var(--violet);
      padding: 24px; display: flex; flex-direction: column; justify-content: space-between;
    }

    .orbit-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; margin-top: 26px; }
    .orbit-node {
      background: #1C152B; border: 3px solid var(--gold); box-shadow: 7px 7px 0 var(--violet);
      padding: 28px 24px; text-align: center;
    }

    .path-stack { display: flex; flex-direction: column; gap: 26px; flex: 1; justify-content: center; }
    .path-row {
      display: flex; align-items: center; gap: 26px;
      background: #FFFFFF; border: 4px solid var(--plum); box-shadow: 9px 9px 0 var(--violet);
      padding: 32px; color: var(--plum);
    }
    .path-num {
      width: 84px; height: 84px; background: var(--plum); color: var(--gold-hi);
      display: flex; align-items: center; justify-content: center;
      font-family: 'Space Grotesk', sans-serif; font-size: 40px; font-weight: 700; flex-shrink: 0;
    }

    .chk-stack { display: flex; flex-direction: column; gap: 24px; }
    .chk-row {
      display: flex; align-items: center; gap: 24px; padding: 30px;
      background: #FFFFFF; border: 4px solid var(--plum); box-shadow: 9px 9px 0 var(--violet);
    }
    .chk-box {
      width: 66px; height: 66px; background: var(--gold); border: 3.5px solid var(--plum);
      display: flex; align-items: center; justify-content: center;
      font-size: 36px; font-weight: 900; color: var(--plum); flex-shrink: 0;
    }

    .bento-2x2 { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; flex: 1; align-content: center; }
    .bento-cell {
      background: #FFFFFF; border: 4px solid var(--plum); box-shadow: 8px 8px 0 var(--violet);
      padding: 32px 26px; display: flex; flex-direction: column; justify-content: space-between; min-height: 290px;
    }

    .chat-list { display: flex; flex-direction: column; gap: 24px; margin-top: 24px; }
    .bubble-in {
      align-self: flex-start; max-width: 82%; padding: 28px 32px;
      background: #1C152B; border: 3.5px solid var(--gold); box-shadow: 8px 8px 0 var(--violet);
      font-size: 30px; line-height: 1.3; color: #FFFFFF;
    }
    .bubble-out {
      align-self: flex-end; max-width: 84%; padding: 28px 32px;
      background: var(--gold); border: 4px solid var(--plum); box-shadow: 8px 8px 0 var(--violet);
      font-size: 30px; font-weight: 800; line-height: 1.3; color: var(--plum);
    }

    .bar-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 22px; height: 340px; padding-top: 24px; }
    .bar-col {
      flex: 1; background: var(--gold); border: 3.5px solid var(--plum);
      box-shadow: 6px 6px 0 var(--violet); transform-origin: bottom center;
    }

    .toast-stack { display: flex; flex-direction: column; gap: 26px; flex: 1; justify-content: center; }
    .toast-item {
      background: #FFFFFF; border: 4px solid var(--plum); box-shadow: 9px 9px 0 var(--violet);
      padding: 30px 32px; display: flex; align-items: center; justify-content: space-between; color: var(--plum);
    }

    .cta-pill-dither {
      display: inline-flex; align-items: center; gap: 22px;
      padding: 34px 58px; background: var(--gold); color: var(--plum);
      border: 4.5px solid var(--white); box-shadow: 12px 12px 0 var(--violet);
      font-family: 'Space Grotesk', sans-serif; font-size: 40px; font-weight: 700;
    }
    .cta-cursor {
      position: absolute; right: -26px; bottom: -46px; width: 74px; height: 74px;
      filter: drop-shadow(0 10px 18px rgba(0,0,0,0.65));
    }
    .cta-ring {
      position: absolute; inset: -16px; border: 5px solid var(--gold-hi); opacity: 0; pointer-events: none;
    }
    .accent-flash-word {
      position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
      font-family: 'Space Grotesk', sans-serif; font-size: 210px; font-weight: 700;
      color: var(--gold-hi); letter-spacing: -0.04em; pointer-events: none; z-index: 60;
      opacity: 0;
    }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${T}" data-width="1080" data-height="1920" data-fps="30">

    <!-- MASTER AUDIO (-14 LUFS: PT-BR Neural Voice + Sidechain BGM + Tactile SFX) -->
    <audio id="master-audio" class="clip" src="assets/narration_mix.wav" data-start="0" data-duration="${T}" data-track-index="10"></audio>

    <!-- S01: COVER-STAR (Dark Dither) -->
    <section id="s1" class="scene clip" data-start="${ts[0].start}" data-duration="${ts[0].dur}" data-track-index="${ts[0].track}" style="z-index: 10;">
      <div class="stage dither-dark" id="st1">
        <div class="dither-glow" style="top: -160px; right: -160px;"></div>
        <div class="hud hud-d"><span>VÍDEO TURBO · 01/16</span><span>1-BIT DITHER</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-gold" id="s1Tag">VÍDEO TURBO · 2026</div>
            <h1 class="disp h-big" id="s1H1" style="color: #FFFFFF;">QUANTAS VENDAS VOCÊ <span style="color: var(--gold-hi);">PERDEU</span> ESTA SEMANA?</h1>
          </div>
          <div class="box-d" id="s1Card" style="display: flex; align-items: center; justify-content: space-between; gap: 28px;">
            <div>
              <div class="mono" style="font-size: 18px; color: var(--gold-hi);">ALERTA COMERCIAL</div>
              <div class="disp" style="font-size: 46px; margin-top: 12px;">Sem vídeos profissionais no ar</div>
              <div style="font-size: 24px; color: #D4CBE3; margin-top: 12px;">Seu cliente decide em segundos por quem aparece melhor.</div>
            </div>
            <svg width="170" height="170" viewBox="0 0 170 170" fill="none" style="flex-shrink: 0;">
              <rect x="14" y="48" width="142" height="104" fill="#F4F0E6" stroke="#D4AF37" stroke-width="6"/>
              <path d="M14 48L150 20L156 48H14Z" fill="#D4AF37" stroke="#241726" stroke-width="5"/>
              <polygon points="72,78 114,100 72,122" fill="#241726"/>
            </svg>
          </div>
          <div class="box-gold" id="s1Foot" style="padding: 24px 30px; text-align: center;">
            <div class="mono" style="font-size: 22px;">VÍDEOS PROFISSIONAIS EM POUCOS CLIQUES</div>
          </div>
        </div>
      </div>
    </section>

    <!-- S02: HUGE-STRIKE (Light Dither) -->
    <section id="s2" class="scene clip" data-start="${ts[1].start}" data-duration="${ts[1].dur}" data-track-index="${ts[1].track}" style="z-index: 12;">
      <div class="stage dither-light" id="st2">
        <div class="hud hud-l"><span>PROBLEMA · 02/16</span><span>MODELO ANTIGO</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-plum">PRODUÇÃO TRADICIONAL</div>
            <h2 class="disp h-med" style="color: var(--plum);">Horas editando.<br/>Caixa pesado.</h2>
          </div>
          <div class="box-l" id="s2Box" data-layout-allow-occlusion style="display: flex; flex-direction: column; gap: 22px;">
            <div data-layout-allow-occlusion style="padding: 24px; border: 3px solid var(--plum); background: #F4F0E6; font-size: 32px; font-weight: 800;">01 · Gravação travada e demorada</div>
            <div data-layout-allow-occlusion style="padding: 24px; border: 3px solid var(--plum); background: #F4F0E6; font-size: 32px; font-weight: 800;">02 · Horas perdidas na edição manual</div>
            <div data-layout-allow-occlusion style="padding: 24px; border: 3px solid var(--plum); background: #F4F0E6; font-size: 32px; font-weight: 800;">03 · Equipe fixa pesando R$ 4.500+/mês</div>
            <div class="strike-slash" id="s2Slash" data-layout-ignore></div>
            <div class="mono stamp-retro" id="s2Stamp" data-layout-allow-occlusion>MÉTODO SUPERADO</div>
          </div>
          <div class="mono" style="font-size: 22px; color: var(--violet); text-align: center;">EXISTE UM JEITO MUITO MAIS RÁPIDO</div>
        </div>
      </div>
    </section>

    <!-- S03: PHONE-FAN (Dark Dither) -->
    <section id="s3" class="scene clip" data-start="${ts[2].start}" data-duration="${ts[2].dur}" data-track-index="${ts[2].track}" style="z-index: 14;">
      <div class="stage dither-dark" id="st3">
        <div class="hud hud-d"><span>ATENÇÃO NO FEED · 03/16</span><span>CONSISTÊNCIA</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-gold">DOMÍNIO DE ATENÇÃO</div>
            <h2 class="disp h-med" style="color: #FFFFFF;">Quem aparece com <span style="color: var(--gold-hi);">estética de estúdio</span> domina.</h2>
          </div>
          <div class="fan-stage">
            <div class="fan-phone" id="fanL" style="z-index: 2;">
              <div class="mono" style="font-size: 16px; color: var(--gold-hi);">REELS 9:16</div>
              <div class="disp" style="font-size: 40px;">Alcance orgânico todo dia</div>
              <div style="height: 180px; border: 3px solid var(--gold); background: rgba(212,175,55,0.2);"></div>
            </div>
            <div class="fan-phone" id="fanR" style="z-index: 2;">
              <div class="mono" style="font-size: 16px; color: var(--gold-hi);">ANÚNCIOS</div>
              <div class="disp" style="font-size: 40px;">Cliques e vendas em escala</div>
              <div style="height: 180px; border: 3px solid var(--gold); background: rgba(91,81,115,0.35);"></div>
            </div>
            <div class="fan-phone" id="fanC" style="z-index: 5; background: var(--gold); color: var(--plum); border-color: #FFFFFF;">
              <div class="mono" style="font-size: 16px;">SHORTS · TIKTOK</div>
              <div class="disp" style="font-size: 44px; color: var(--plum);">Retenção máxima</div>
              <div style="height: 190px; border: 4px solid var(--plum); background: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 56px; font-weight: 900;">▶</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- S04: ORBIT (Dark Blueprint Dither) -->
    <section id="s4" class="scene clip" data-start="${ts[3].start}" data-duration="${ts[3].dur}" data-track-index="${ts[3].track}" style="z-index: 16;">
      <div class="stage dither-dark" id="st4">
        <div class="dither-glow" style="top: 320px; left: 130px;"></div>
        <div class="hud hud-d"><span>A VIRADA · 04/16</span><span>ECOSSISTEMA</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-gold">ECOSSISTEMA COMPLETO</div>
            <h2 class="disp h-big" style="color: #FFFFFF;">Nasceu o <span style="color: var(--gold-hi);">Vídeo Turbo</span>.</h2>
          </div>
          <div class="box-gold" id="s4Core" style="text-align: center; padding: 36px;">
            <div class="mono" style="font-size: 18px;">1 IDEIA → VÍDEO PRONTO</div>
            <div class="disp" style="font-size: 62px; margin-top: 8px;">EM POUCOS CLIQUES</div>
          </div>
          <div class="orbit-grid">
            <div class="orbit-node" id="orb1"><div class="mono" style="color: var(--gold-hi); font-size: 16px;">01</div><div class="disp" style="font-size: 36px; margin-top: 8px;">Roteiro IA</div></div>
            <div class="orbit-node" id="orb2"><div class="mono" style="color: var(--gold-hi); font-size: 16px;">02</div><div class="disp" style="font-size: 36px; margin-top: 8px;">Voz Neural</div></div>
            <div class="orbit-node" id="orb3"><div class="mono" style="color: var(--gold-hi); font-size: 16px;">03</div><div class="disp" style="font-size: 36px; margin-top: 8px;">Motion 2D</div></div>
            <div class="orbit-node" id="orb4"><div class="mono" style="color: var(--gold-hi); font-size: 16px;">04</div><div class="disp" style="font-size: 36px; margin-top: 8px;">Mix -14 LUFS</div></div>
          </div>
        </div>
      </div>
    </section>

    <!-- S05: LINEUP 3 CAMINHOS (Light Dither) -->
    <section id="s5" class="scene clip" data-start="${ts[4].start}" data-duration="${ts[4].dur}" data-track-index="${ts[4].track}" style="z-index: 18;">
      <div class="stage dither-light" id="st5">
        <div class="hud hud-l"><span>3 CAMINHOS · 05/16</span><span>SOB MEDIDA</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-plum">QUALQUER OCASIÃO</div>
            <h2 class="disp h-med" style="color: var(--plum);">Escolha como quer produzir:</h2>
          </div>
          <div class="path-stack">
            <div class="path-row" id="pCol1"><div class="path-num">01</div><div><div class="disp" style="font-size: 40px;">Empresas · Agência B2B</div><div style="font-size: 24px; color: var(--violet); margin-top: 6px;">Recorrência mensal pronta na mão.</div></div></div>
            <div class="path-row" id="pCol2"><div class="path-num">02</div><div><div class="disp" style="font-size: 40px;">Criadores · Estúdio Livre</div><div style="font-size: 24px; color: var(--violet); margin-top: 6px;">Controle total no navegador (33+ estilos).</div></div></div>
            <div class="path-row" id="pCol3"><div class="path-num">03</div><div><div class="disp" style="font-size: 40px;">Uso Pessoal · Homenagens</div><div style="font-size: 24px; color: var(--violet); margin-top: 6px;">Pagamento único, pronto no WhatsApp.</div></div></div>
          </div>
        </div>
      </div>
    </section>

    <!-- S06: SPOTLIGHT EMPRESAS B2B (Dark Dither) -->
    <section id="s6" class="scene clip" data-start="${ts[5].start}" data-duration="${ts[5].dur}" data-track-index="${ts[5].track}" style="z-index: 20;">
      <div class="stage dither-dark" id="st6">
        <div class="dither-glow" style="top: 120px; left: 130px;"></div>
        <div class="hud hud-d"><span>CAMINHO 01 · 06/16</span><span>EMPRESAS B2B</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-gold">PILAR 01 · SEM TEMPO A PERDER</div>
            <h2 class="disp h-big" style="color: #FFFFFF;">Agência <span style="color: var(--gold-hi);">Vídeo Turbo</span></h2>
          </div>
          <div class="box-d" id="s6Spot" style="display: flex; align-items: center; gap: 32px;">
            <svg width="210" height="230" viewBox="0 0 210 230" fill="none" style="flex-shrink: 0;">
              <ellipse cx="105" cy="216" rx="64" ry="10" fill="#5B5173" fill-opacity="0.45"/>
              <path d="M52 210C56 164 74 148 105 148C136 148 154 164 158 210H52Z" fill="#D4AF37" stroke="#241726" stroke-width="5"/>
              <polygon points="105,150 86,150 98,196 105,184 112,196 124,150" fill="#F4F0E6" stroke="#241726" stroke-width="4"/>
              <rect x="74" y="56" width="62" height="76" rx="30" fill="#F7CEB0" stroke="#241726" stroke-width="5"/>
              <path d="M72 86C78 60 94 48 114 50C130 52 138 66 138 86C124 72 106 70 86 76Z" fill="#241726"/>
              <circle cx="94" cy="96" r="4.5" fill="#241726"/><circle cx="118" cy="96" r="4.5" fill="#241726"/>
              <path d="M96 114C102 120 110 120 116 114" stroke="#241726" stroke-width="4" stroke-linecap="round"/>
            </svg>
            <div>
              <div class="disp" style="font-size: 44px; color: var(--gold-hi);">Recorrência Mensal</div>
              <div style="font-size: 26px; color: #E2DAF0; margin-top: 14px; line-height: 1.35;">Sua equipe dedicada cuidando de cada vídeo comercial para vender todos os dias.</div>
            </div>
          </div>
          <div class="mono" style="text-align: center; font-size: 22px; color: var(--gold-hi);">FEITO PARA EMPRESÁRIOS &amp; MARCAS</div>
        </div>
      </div>
    </section>

    <!-- S07: IG-06-CHECKLIST FLUXO B2B (Light Dither) -->
    <section id="s7" class="scene clip" data-start="${ts[6].start}" data-duration="${ts[6].dur}" data-track-index="${ts[6].track}" style="z-index: 22;">
      <div class="stage dither-light" id="st7">
        <div class="hud hud-l"><span>FLUXO B2B · 07/16</span><span>ENTREGA AGENDADA</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-plum">3 PASSOS SEM ATRITO</div>
            <h2 class="disp h-med" style="color: var(--plum);">Entrega pronta na data exata.</h2>
          </div>
          <div class="chk-stack">
            <div class="chk-row" id="c7a"><div class="chk-box">✓</div><div><div class="disp" style="font-size: 36px;">Briefing Único</div><div style="font-size: 22px; color: var(--violet); margin-top: 6px;">Preferências e paleta da marca travadas.</div></div></div>
            <div class="chk-row" id="c7b"><div class="chk-box">✓</div><div><div class="disp" style="font-size: 36px;">Agenda Fixa</div><div style="font-size: 22px; color: var(--violet); margin-top: 6px;">Datas exatas de entrega todo mês.</div></div></div>
            <div class="chk-row" id="c7c"><div class="chk-box">✓</div><div><div class="disp" style="font-size: 36px;">Roteiro + Voz + Marca</div><div style="font-size: 22px; color: var(--violet); margin-top: 6px;">Vídeos prontos para publicar e converter.</div></div></div>
          </div>
          <div style="height: 20px; border: 3.5px solid var(--plum); background: #FFFFFF;">
            <div id="c7Bar" style="height: 100%; width: 100%; background: var(--gold); transform-origin: left center;"></div>
          </div>
        </div>
      </div>
    </section>

    <!-- S08: SPREADSHEET ECONOMIA B2B (Dark Dither) -->
    <section id="s8" class="scene clip" data-start="${ts[7].start}" data-duration="${ts[7].dur}" data-track-index="${ts[7].track}" style="z-index: 24;">
      <div class="stage dither-dark" id="st8">
        <div class="hud hud-d"><span>ECONOMIA REAL · 08/16</span><span>ROI B2B</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-gold">COMPARATIVO DE CUSTO</div>
            <h2 class="disp h-med" style="color: #FFFFFF;">Sem pagar <span style="color: #FF8E85;">R$ 4.500</span> em editor fixo.</h2>
          </div>
          <div class="box-d" id="s8Table" style="display: flex; flex-direction: column; gap: 24px;">
            <div style="display: flex; justify-content: space-between; padding: 24px; border: 3px solid rgba(255,142,133,0.6); font-size: 30px;">
              <span>Editor CLT + Encargos</span>
              <strong class="mono" style="color: #FF8E85; text-decoration: line-through;">R$ 4.500+/mês</strong>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 28px; background: var(--gold); color: var(--plum); border: 4px solid #FFFFFF; font-size: 34px; font-weight: 900;">
              <span>Agência Vídeo Turbo</span>
              <strong class="mono">R$ 997/mês</strong>
            </div>
          </div>
          <div class="box-gold" id="s8Save" style="text-align: center;">
            <div class="disp" style="font-size: 56px;">ECONOMIA DE ATÉ 78%</div>
            <div class="mono" style="font-size: 20px; margin-top: 8px;">SEM FIDELIDADE · QUALIDADE DE ESTÚDIO</div>
          </div>
        </div>
      </div>
    </section>

    <!-- S09: IG-02-UI-WORLD ESTÚDIO ONLINE (Dark Dither) -->
    <section id="s9" class="scene clip" data-start="${ts[8].start}" data-duration="${ts[8].dur}" data-track-index="${ts[8].track}" style="z-index: 26;">
      <div class="stage dither-dark" id="st9">
        <div class="hud hud-d"><span>CAMINHO 02 · 09/16</span><span>ESTÚDIO SAAS</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-gold">PILAR 02 · CONTROLE TOTAL</div>
            <h2 class="disp h-med" style="color: #FFFFFF;">Estúdio Online com <span style="color: var(--gold-hi);">33+ estilos</span>.</h2>
          </div>
          <div class="box-l" id="s9Ui" style="padding: 28px;">
            <div class="mono" style="font-size: 16px; padding-bottom: 16px; border-bottom: 3px solid var(--plum); display: flex; justify-content: space-between;">
              <span>APP.VIDEOTURBO.COM.BR/STUDIO</span><span>LIVE</span>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 24px;">
              <div style="padding: 22px; background: var(--plum); color: var(--gold-hi); font-size: 24px; font-weight: 800;">● 1-Bit Dither</div>
              <div style="padding: 22px; border: 3px solid var(--plum); font-size: 24px; font-weight: 800;">● Swiss Editorial</div>
              <div style="padding: 22px; border: 3px solid var(--plum); font-size: 24px; font-weight: 800;">● Pixar 3D &amp; Toon</div>
              <div style="padding: 22px; border: 3px solid var(--plum); font-size: 24px; font-weight: 800;">● Art Déco Gold</div>
              <div style="padding: 22px; border: 3px solid var(--plum); font-size: 24px; font-weight: 800;">● Anime HD 2D</div>
              <div style="padding: 22px; border: 3px solid var(--plum); font-size: 24px; font-weight: 800;">● Blueprint CAD</div>
            </div>
          </div>
          <div class="mono" style="text-align: center; font-size: 22px; color: var(--gold-hi);">PARA CRIADORES, SOCIAL MEDIAS E EDITORES</div>
        </div>
      </div>
    </section>

    <!-- S10: KEYNOTE BENTO SNAP RECURSOS (Light Dither) -->
    <section id="s10" class="scene clip" data-start="${ts[9].start}" data-duration="${ts[9].dur}" data-track-index="${ts[9].track}" style="z-index: 28;">
      <div class="stage dither-light" id="st10">
        <div class="hud hud-l"><span>ESTÚDIO SAAS · 10/16</span><span>TUDO NO NAVEGADOR</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-plum">PAINEL COMPLETO</div>
            <h2 class="disp h-med" style="color: var(--plum);">Direto no navegador.</h2>
          </div>
          <div class="bento-2x2">
            <div class="bento-cell" id="b10a"><div class="mono" style="color: var(--violet); font-size: 16px;">01</div><div class="disp" style="font-size: 38px;">Personagens 2D</div><div style="font-size: 22px; color: var(--violet);">Animação viva nos 33 estilos.</div></div>
            <div class="bento-cell" id="b10b" style="background: var(--gold);"><div class="mono" style="font-size: 16px;">02</div><div class="disp" style="font-size: 38px;">Legendas Karaoke</div><div style="font-size: 22px;">Sincronia exata com a voz.</div></div>
            <div class="bento-cell" id="b10c" style="background: var(--plum); color: #FFFFFF;"><div class="mono" style="color: var(--gold-hi); font-size: 16px;">03</div><div class="disp" style="font-size: 38px; color: var(--gold-hi);">9:16 · 16:9 · 1:1</div><div style="font-size: 22px; color: #DFD7EE;">Reflow real sem faixas vazias.</div></div>
            <div class="bento-cell" id="b10d"><div class="mono" style="color: var(--violet); font-size: 16px;">04</div><div class="disp" style="font-size: 38px;">Render Nuvem</div><div style="font-size: 22px; color: var(--violet);">Sem travar seu computador.</div></div>
          </div>
        </div>
      </div>
    </section>

    <!-- S11: IG-14-NUMBER-CARDS-FLIP 4 EM 1 (Dark Dither) -->
    <section id="s11" class="scene clip" data-start="${ts[10].start}" data-duration="${ts[10].dur}" data-track-index="${ts[10].track}" style="z-index: 30;">
      <div class="stage dither-dark" id="st11">
        <div class="hud hud-d"><span>CONSOLIDAÇÃO · 11/16</span><span>4 EM 1</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-gold">ADEUS 4 ASSINATURAS</div>
            <h2 class="disp h-med" style="color: #FFFFFF;">4 ferramentas caras em <span style="color: var(--gold-hi);">1 painel</span>.</h2>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 22px;">
            <div class="box-d" id="f11a" style="text-align: center;"><div class="mono" style="color: var(--gold-hi);">01</div><div class="disp" style="font-size: 36px; margin-top: 8px;">Editor Vídeo</div></div>
            <div class="box-d" id="f11b" style="text-align: center;"><div class="mono" style="color: var(--gold-hi);">02</div><div class="disp" style="font-size: 36px; margin-top: 8px;">Voz Neural</div></div>
            <div class="box-d" id="f11c" style="text-align: center;"><div class="mono" style="color: var(--gold-hi);">03</div><div class="disp" style="font-size: 36px; margin-top: 8px;">Legendas IA</div></div>
            <div class="box-d" id="f11d" style="text-align: center;"><div class="mono" style="color: var(--gold-hi);">04</div><div class="disp" style="font-size: 36px; margin-top: 8px;">Banco FX</div></div>
          </div>
          <div class="box-gold" id="f11Price" style="text-align: center;">
            <div class="mono" style="font-size: 20px;">PLANO ESTÚDIO · A PARTIR DE</div>
            <div class="disp" style="font-size: 96px; margin-top: 6px;">R$ 97/mês</div>
          </div>
        </div>
      </div>
    </section>

    <!-- S12: STAGE-2D-CHARACTER-STORY USO PESSOAL (Light Dither) -->
    <section id="s12" class="scene clip" data-start="${ts[11].start}" data-duration="${ts[11].dur}" data-track-index="${ts[11].track}" style="z-index: 32;">
      <div class="stage dither-light" id="st12">
        <div class="hud hud-l"><span>CAMINHO 03 · 12/16</span><span>USO PESSOAL</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-plum">PILAR 03 · FAMÍLIA &amp; AMIGOS</div>
            <h2 class="disp h-med" style="color: var(--plum);">Homenagens chamando pelo nome.</h2>
          </div>
          <div class="box-l" id="s12Stage" style="display: flex; flex-direction: column; align-items: center; gap: 24px; padding: 40px;">
            <div class="mono" style="padding: 10px 24px; background: var(--gold); border: 3px solid var(--plum); font-size: 22px;">★ PARABÉNS, MARIANA! ★</div>
            <!-- 2D Mascots SVG (Cat + Fox preserving natural colors + plum ink #241726) -->
            <svg width="620" height="340" viewBox="0 0 620 340" fill="none">
              <ellipse cx="190" cy="306" rx="95" ry="16" fill="#5B5173" fill-opacity="0.32"/>
              <ellipse cx="430" cy="306" rx="95" ry="16" fill="#5B5173" fill-opacity="0.32"/>
              <!-- Cat Mascot -->
              <g id="catChar">
                <polygon points="122,92 146,38 176,84" fill="#E88A3E" stroke="#241726" stroke-width="5"/>
                <polygon points="258,92 234,38 204,84" fill="#E88A3E" stroke="#241726" stroke-width="5"/>
                <rect x="122" y="76" width="136" height="122" rx="58" fill="#E88A3E" stroke="#241726" stroke-width="5"/>
                <rect x="136" y="196" width="108" height="104" rx="44" fill="#52525B" stroke="#241726" stroke-width="5"/>
                <rect x="136" y="192" width="108" height="22" rx="10" fill="#D4AF37" stroke="#241726" stroke-width="4"/>
                <circle cx="164" cy="132" r="8" fill="#241726"/><circle cx="216" cy="132" r="8" fill="#241726"/>
                <polygon points="184,148 196,148 190,158" fill="#241726"/>
                <path d="M174 168C182 178 198 178 206 168" stroke="#241726" stroke-width="5" stroke-linecap="round"/>
              </g>
              <!-- Fox Mascot -->
              <g id="foxChar">
                <polygon points="362,92 384,32 414,82" fill="#E66F2C" stroke="#241726" stroke-width="5"/>
                <polygon points="498,92 476,32 446,82" fill="#E66F2C" stroke="#241726" stroke-width="5"/>
                <rect x="362" y="76" width="136" height="122" rx="58" fill="#E66F2C" stroke="#241726" stroke-width="5"/>
                <path d="M366 146C386 130 474 130 494 146C488 182 462 198 430 198C398 198 372 182 366 146Z" fill="#FFF7EA" stroke="#241726" stroke-width="4"/>
                <rect x="376" y="196" width="108" height="104" rx="44" fill="#E66F2C" stroke="#241726" stroke-width="5"/>
                <rect x="372" y="192" width="116" height="26" rx="10" fill="#D4AF37" stroke="#241726" stroke-width="4"/>
                <circle cx="404" cy="130" r="8" fill="#241726"/><circle cx="456" cy="130" r="8" fill="#241726"/>
                <circle cx="430" cy="154" r="7" fill="#241726"/>
                <path d="M416 172C424 180 436 180 444 172" stroke="#241726" stroke-width="5" stroke-linecap="round"/>
              </g>
            </svg>
            <div style="font-size: 28px; font-weight: 700; text-align: center; color: var(--plum);">Aniversários, datas especiais e surpresas emocionantes.</div>
          </div>
        </div>
      </div>
    </section>

    <!-- S13: CHAT-BUBBLE-DIALOGUE WHATSAPP (Dark Dither) -->
    <section id="s13" class="scene clip" data-start="${ts[12].start}" data-duration="${ts[12].dur}" data-track-index="${ts[12].track}" style="z-index: 34;">
      <div class="stage dither-dark" id="st13">
        <div class="hud hud-d"><span>ENVIO RÁPIDO · 13/16</span><span>WHATSAPP</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-gold">PAGAMENTO ÚNICO · SEM MENSALIDADE</div>
            <h2 class="disp h-med" style="color: #FFFFFF;">Pronto em minutos no <span style="color: var(--mint);">WhatsApp</span>.</h2>
          </div>
          <div class="chat-list">
            <div class="bubble-out" id="ch1">🎁 Vídeo de Homenagem · Pronto em Full HD ▶</div>
            <div class="bubble-in" id="ch2">Nossa!! Os personagens chamaram ela pelo nome, todo mundo chorou de emoção! 😍</div>
          </div>
          <div class="box-gold" id="chPrice" style="text-align: center;">
            <div class="mono" style="font-size: 20px;">USO PESSOAL · PAGAMENTO ÚNICO</div>
            <div class="disp" style="font-size: 88px; margin-top: 6px;">A PARTIR DE R$ 39</div>
          </div>
        </div>
      </div>
    </section>

    <!-- S14: IG-09-CHART-GROW CLÍMAX + TRACK MATTE WORD (Dark Gold Dither) -->
    <section id="s14" class="scene clip" data-start="${ts[13].start}" data-duration="${ts[13].dur}" data-track-index="${ts[13].track}" style="z-index: 36;">
      <div class="stage dither-dark" id="st14">
        <div class="dither-glow" style="top: 240px; left: 130px;"></div>
        <div class="accent-flash-word" id="escalaWord" data-layout-ignore>ESCALA</div>
        <div class="hud hud-d"><span>RESULTADO · 14/16</span><span>CLÍMAX ROI</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-gold">PADRÃO DE AGÊNCIA</div>
            <h2 class="disp h-big" style="color: #FFFFFF;">Retorno real em <span style="color: var(--gold-hi);">cada vídeo</span>.</h2>
          </div>
          <div class="box-d" id="s14Chart">
            <div style="display: flex; justify-content: space-between; align-items: baseline;">
              <div class="mono" style="font-size: 20px; color: var(--gold-hi);">RETENÇÃO &amp; CONVERSÃO</div>
              <div class="disp" style="font-size: 56px; color: var(--mint);">+312%</div>
            </div>
            <div class="bar-row">
              <div class="bar-col" id="bar1" style="height: 28%; background: #5B5173;"></div>
              <div class="bar-col" id="bar2" style="height: 44%; background: #7D6FA0;"></div>
              <div class="bar-col" id="bar3" style="height: 62%; background: #B38A1C;"></div>
              <div class="bar-col" id="bar4" style="height: 82%; background: #D4AF37;"></div>
              <div class="bar-col" id="bar5" style="height: 100%; background: #F5DC84;"></div>
            </div>
          </div>
          <div class="mono" style="text-align: center; font-size: 22px; color: var(--gold-hi);">EMPRESAS · ESTÚDIO · USO PESSOAL</div>
        </div>
      </div>
    </section>

    <!-- S15: LIVE-NOTIFICATION-STACK (Light Dither) -->
    <section id="s15" class="scene clip" data-start="${ts[14].start}" data-duration="${ts[14].dur}" data-track-index="${ts[14].track}" style="z-index: 38;">
      <div class="stage dither-light" id="st15">
        <div class="hud hud-l"><span>PRONTO AGORA · 15/16</span><span>AO VIVO</span></div>
        <div class="body-wrap">
          <div>
            <div class="mono tag-plum">PRODUÇÃO ATIVA</div>
            <h2 class="disp h-med" style="color: var(--plum);">Seu próximo vídeo em minutos.</h2>
          </div>
          <div class="toast-stack">
            <div class="toast-item" id="t15a"><div><div class="mono" style="font-size: 16px; color: var(--violet);">AGÊNCIA B2B</div><div class="disp" style="font-size: 34px; margin-top: 4px;">Campanha mensal entregue</div></div><span class="tag-gold" style="align-self: center;">OK</span></div>
            <div class="toast-item" id="t15b"><div><div class="mono" style="font-size: 16px; color: var(--violet);">ESTÚDIO SAAS</div><div class="disp" style="font-size: 34px; margin-top: 4px;">Exportação 9:16 concluída</div></div><span class="tag-gold" style="align-self: center;">OK</span></div>
            <div class="toast-item" id="t15c"><div><div class="mono" style="font-size: 16px; color: var(--violet);">USO PESSOAL</div><div class="disp" style="font-size: 34px; margin-top: 4px;">Homenagem pronta no WhatsApp</div></div><span class="tag-gold" style="align-self: center;">OK</span></div>
          </div>
        </div>
      </div>
    </section>

    <!-- S16: IG-15-FOLLOW-CTA-PILL + OFFICIAL LOGO END CARD (Dark Gold Dither) -->
    <section id="s16" class="scene clip" data-start="${ts[15].start}" data-duration="${ts[15].dur}" data-track-index="${ts[15].track}" style="z-index: 40;">
      <div class="stage dither-dark" id="st16">
        <div class="dither-glow" style="top: 440px; left: 130px;"></div>
        <div class="hud hud-d"><span>VÍDEO TURBO · 16/16</span><span>COMECE AGORA</span></div>
        <div class="body-wrap" style="align-items: center; justify-content: center; text-align: center; gap: 38px;">
          <img id="s16Logo" src="assets/video-turbo-logo.svg" alt="Vídeo Turbo" style="height: 112px; width: auto; object-fit: contain;" />
          <h2 class="disp" id="s16H2" style="font-size: 96px; color: #FFFFFF;">ESCOLHA SEU<br/><span style="color: var(--gold-hi);">CAMINHO</span></h2>
          <div style="display: flex; gap: 16px; justify-content: center; flex-wrap: wrap;" id="s16Pills">
            <span class="mono tag-plum">01 EMPRESAS</span>
            <span class="mono tag-plum">02 ESTÚDIO</span>
            <span class="mono tag-plum">03 PESSOAL</span>
          </div>
          <div style="position: relative; display: inline-flex; margin-top: 14px;" id="ctaWrap">
            <div class="cta-ring" id="ctaRing"></div>
            <div class="cta-pill-dither" id="ctaPill">COMECE AGORA →</div>
            <svg class="cta-cursor" id="ctaCursor" viewBox="0 0 64 64" fill="none">
              <path d="M12 8L52 28L33 34L26 54L12 8Z" fill="#FFFFFF" stroke="#241726" stroke-width="5" stroke-linejoin="round"/>
            </svg>
          </div>
          <div class="mono" style="font-size: 20px; color: #D4CBE3;">CLIQUE EM UM DOS 3 BOTÕES AO LADO</div>
        </div>
      </div>
    </section>

    <!-- SYNCED NATURAL CAPTIONS (NARRATION-FIRST) -->
    ${buildCaptionsHtml()}

  </div>

  <script>
    (function () {
      const tl = gsap.timeline({ paused: true });

      // S01 Cover Star
      tl.from('#s1Tag', { y: -24, opacity: 0, duration: 0.4, ease: 'expo.out' }, ${ts[0].exactStart})
        .from('#s1H1', { y: 46, opacity: 0, duration: 0.58, ease: 'expo.out' }, ${ts[0].exactStart + 0.12})
        .from('#s1Card', { y: 54, opacity: 0, scale: 0.94, duration: 0.6, ease: 'back.out(1.4)' }, ${ts[0].exactStart + 0.45})
        .from('#s1Foot', { y: 36, opacity: 0, duration: 0.5, ease: 'expo.out' }, ${ts[0].exactStart + 0.95});

      // S02 Whip-Up + Huge Strike
      tl.fromTo('#st2', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.44, ease: 'power4.inOut' }, ${ts[1].start})
        .from('#s2Box', { y: 50, opacity: 0, duration: 0.55, ease: 'expo.out' }, ${ts[1].exactStart + 0.15})
        .fromTo('#s2Slash', { scaleX: 0, rotation: -8 }, { scaleX: 1, rotation: -8, duration: 0.42, ease: 'power4.inOut' }, ${ts[1].exactStart + 2.0})
        .fromTo('#s2Stamp', { scale: 1.9, opacity: 0, rotation: -12 }, { scale: 1, opacity: 1, rotation: -5, duration: 0.4, ease: 'back.out(1.7)' }, ${ts[1].exactStart + 2.25});

      // S03 Whip-Left + Phone Fan
      tl.fromTo('#st3', { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.42, ease: 'power4.inOut' }, ${ts[2].start})
        .from('#fanC', { y: 90, opacity: 0, scale: 0.85, duration: 0.58, ease: 'back.out(1.5)' }, ${ts[2].exactStart + 0.15})
        .fromTo('#fanL', { x: 0, rotation: 0, opacity: 0 }, { x: -250, rotation: -12, opacity: 1, duration: 0.65, ease: 'back.out(1.4)' }, ${ts[2].exactStart + 0.55})
        .fromTo('#fanR', { x: 0, rotation: 0, opacity: 0 }, { x: 250, rotation: 12, opacity: 1, duration: 0.65, ease: 'back.out(1.4)' }, ${ts[2].exactStart + 0.65});

      // S04 Zoom-Through + Orbit
      tl.fromTo('#st4', { clipPath: 'inset(20% 20% 20% 20%)', scale: 1.12 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 0.48, ease: 'power4.inOut' }, ${ts[3].start})
        .from('#s4Core', { scale: 0.82, opacity: 0, duration: 0.58, ease: 'back.out(1.5)' }, ${ts[3].exactStart + 0.2})
        .from(['#orb1', '#orb2', '#orb3', '#orb4'], { y: 48, opacity: 0, scale: 0.9, duration: 0.48, stagger: 0.22, ease: 'back.out(1.4)' }, ${ts[3].exactStart + 0.75});

      // S05 Diagonal Wipe + Lineup
      tl.fromTo('#st5', { clipPath: 'polygon(100% 0%, 100% 0%, 100% 100%, 100% 100%)' }, { clipPath: 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)', duration: 0.48, ease: 'power4.inOut' }, ${ts[4].start})
        .from(['#pCol1', '#pCol2', '#pCol3'], { x: -64, opacity: 0, duration: 0.52, stagger: 0.35, ease: 'back.out(1.35)' }, ${ts[4].exactStart + 0.25});

      // S06 Match-Cut Iris + Spotlight
      tl.fromTo('#st6', { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(130% at 50% 50%)', duration: 0.52, ease: 'power4.inOut' }, ${ts[5].start})
        .from('#s6Spot', { y: 58, opacity: 0, scale: 0.92, duration: 0.62, ease: 'back.out(1.4)' }, ${ts[5].exactStart + 0.25});

      // S07 Paper Peel + Checklist
      tl.fromTo('#st7', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.56, ease: 'power4.inOut' }, ${ts[6].start})
        .from(['#c7a', '#c7b', '#c7c'], { x: -54, opacity: 0, duration: 0.48, stagger: 0.55, ease: 'back.out(1.4)' }, ${ts[6].exactStart + 0.2})
        .fromTo('#c7Bar', { scaleX: 0.08 }, { scaleX: 1, duration: 4.0, ease: 'sine.inOut' }, ${ts[6].exactStart + 0.4});

      // S08 Whip-Right + Spreadsheet
      tl.fromTo('#st8', { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.44, ease: 'power4.inOut' }, ${ts[7].start})
        .from('#s8Table', { y: 48, opacity: 0, duration: 0.52, ease: 'expo.out' }, ${ts[7].exactStart + 0.15})
        .from('#s8Save', { scale: 0.84, opacity: 0, duration: 0.55, ease: 'back.out(1.6)' }, ${ts[7].exactStart + 1.15});

      // S09 Glitch Slice + UI World
      tl.fromTo('#st9', { clipPath: 'inset(50% 0% 50% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.40, ease: 'power4.inOut' }, ${ts[8].start})
        .from('#s9Ui', { y: 60, opacity: 0, scale: 0.94, duration: 0.60, ease: 'back.out(1.35)' }, ${ts[8].exactStart + 0.2});

      // S10 Panel Split + Bento Snap
      tl.fromTo('#st10', { clipPath: 'inset(0% 50% 0% 50%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.48, ease: 'power4.inOut' }, ${ts[9].start})
        .from(['#b10a', '#b10b', '#b10c', '#b10d'], { y: 44, opacity: 0, scale: 0.9, duration: 0.48, stagger: 0.28, ease: 'back.out(1.45)' }, ${ts[9].exactStart + 0.2});

      // S11 Whip-Up + 4 Cards Flip
      tl.fromTo('#st11', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.44, ease: 'power4.inOut' }, ${ts[10].start})
        .from(['#f11a', '#f11b', '#f11c', '#f11d'], { rotationY: -35, opacity: 0, y: 36, duration: 0.5, stagger: 0.16, ease: 'back.out(1.4)' }, ${ts[10].exactStart + 0.15})
        .from('#f11Price', { scale: 0.84, opacity: 0, duration: 0.56, ease: 'back.out(1.6)' }, ${ts[10].exactStart + 1.15});

      // S12 Ink Bloom + 2D Mascots Story
      tl.fromTo('#st12', { clipPath: 'circle(0% at 50% 65%)' }, { clipPath: 'circle(135% at 50% 65%)', duration: 0.56, ease: 'power4.inOut' }, ${ts[11].start})
        .from('#s12Stage', { y: 50, opacity: 0, duration: 0.58, ease: 'expo.out' }, ${ts[11].exactStart + 0.2})
        .to('#catChar', { y: -12, duration: 1.4, ease: 'sine.inOut' }, ${ts[11].exactStart + 1.0})
        .to('#foxChar', { y: -12, duration: 1.4, ease: 'sine.inOut' }, ${ts[11].exactStart + 1.5});

      // S13 Pull-Back Morph + Chat Bubble
      tl.fromTo('#st13', { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.52, ease: 'power4.inOut' }, ${ts[12].start})
        .from('#ch1', { x: 80, opacity: 0, duration: 0.5, ease: 'back.out(1.4)' }, ${ts[12].exactStart + 0.2})
        .from('#ch2', { x: -80, opacity: 0, duration: 0.5, ease: 'back.out(1.4)' }, ${ts[12].exactStart + 0.9})
        .from('#chPrice', { y: 48, opacity: 0, scale: 0.9, duration: 0.55, ease: 'back.out(1.5)' }, ${ts[12].exactStart + 1.55});

      // S14 Track-Matte Zoom ("ESCALA" Native Move) + Chart Grow
      tl.fromTo('#st14', { clipPath: 'circle(0% at 50% 50%)' }, { clipPath: 'circle(135% at 50% 50%)', duration: 0.58, ease: 'power4.inOut' }, ${ts[13].start})
        .fromTo('#escalaWord', { scale: 0.5, opacity: 0.95 }, { scale: 2.8, opacity: 0, duration: 0.65, ease: 'expo.out' }, ${ts[13].start + 0.08})
        .from('#s14Chart', { y: 52, opacity: 0, duration: 0.55, ease: 'expo.out' }, ${ts[13].exactStart + 0.25})
        .from(['#bar1', '#bar2', '#bar3', '#bar4', '#bar5'], { scaleY: 0, duration: 0.65, stagger: 0.14, ease: 'back.out(1.4)' }, ${ts[13].exactStart + 0.55});

      // S15 Evidence Flash + Live Notifications
      tl.fromTo('#st15', { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.36, ease: 'power4.inOut' }, ${ts[14].start})
        .from(['#t15a', '#t15b', '#t15c'], { y: 42, opacity: 0, scale: 0.92, duration: 0.42, stagger: 0.25, ease: 'back.out(1.5)' }, ${ts[14].exactStart + 0.12});

      // S16 Blur Dissolve + CTA Finale with Official Logo
      tl.fromTo('#st16', { opacity: 0, scale: 1.05 }, { opacity: 1, scale: 1, duration: 0.50, ease: 'power3.out' }, ${ts[15].start})
        .from('#s16Logo', { y: -30, opacity: 0, duration: 0.55, ease: 'expo.out' }, ${ts[15].exactStart + 0.15})
        .from('#s16H2', { y: 46, opacity: 0, duration: 0.58, ease: 'expo.out' }, ${ts[15].exactStart + 0.28})
        .from('#s16Pills', { y: 26, opacity: 0, duration: 0.48, ease: 'expo.out' }, ${ts[15].exactStart + 0.55})
        .from('#ctaPill', { scale: 0.82, opacity: 0, duration: 0.55, ease: 'back.out(1.6)' }, ${ts[15].exactStart + 0.72})
        .fromTo('#ctaCursor', { x: 150, y: 130, opacity: 0 }, { x: -16, y: -12, opacity: 1, duration: 0.65, ease: 'expo.out' }, ${ts[15].exactStart + 1.05})
        .to('#ctaPill', { scale: 0.94, duration: 0.14, ease: 'power2.in' }, ${ts[15].exactStart + 1.72})
        .to('#ctaPill', { scale: 1.05, duration: 0.28, ease: 'back.out(2.0)' }, ${ts[15].exactStart + 1.88})
        .to('#ctaPill', { scale: 1.0, duration: 0.35, ease: 'sine.out' }, ${ts[15].exactStart + 2.20})
        .fromTo('#ctaRing', { scale: 0.96, opacity: 0.95 }, { scale: 1.24, opacity: 0, duration: 0.72, ease: 'expo.out' }, ${ts[15].exactStart + 1.88});

      window.__timelines = window.__timelines || {};
      window.__timelines['main'] = tl;
    })();
  </script>
</body>
</html>
`;

fs.writeFileSync(OUT_HTML, html, 'utf8');
console.log('[OK] HyperFrames 16-scene 1-Bit Dither HTML gerado:', OUT_HTML, `(duration=${T}s)`);
