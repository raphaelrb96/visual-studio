const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const RH = path.join(ROOT, 'render_hyperframes');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const TOTAL = TL.total_duration_sec;
const B = Object.fromEntries(TL.beats.map(b => [b.id, b]));
const f3 = (n) => +n.toFixed(3);

// Helper to get exact beat windows
const order = TL.beats.map(b => b.id);
const beatWin = {};
order.forEach((id, idx) => {
  const b = B[id];
  const s = idx === 0 ? 0 : f3(b.start_sec - 0.06);
  const e = idx === order.length - 1 ? TOTAL : f3(B[order[idx + 1]].start_sec - 0.06);
  beatWin[id] = { start: s, end: e, dur: f3(e - s), beat: b };
});

// 22 UNIQUE, RICH, CINEMATIC MACRO-SCENES (4.2s to 13.1s each — ZERO rapid <3s flashing, ZERO repetition!)
// Every single scene has a bespoke layout, progressive choreography synchronized to narration, and smooth transitions.
const SCENES = [
  { id: 'c01', beats: ['b01_hook1', 'b02_hook2'], act: 1, label: '01 · A OPORTUNIDADE', theme: 'dark-blue', trans: 'none' },
  { id: 'c02', beats: ['b03_hook3'], act: 1, label: '01 · ZERO RISCO', theme: 'light', trans: 'wipe-up' },
  { id: 'c03', beats: ['b04_brand'], act: 1, label: '01 · REVENDY', theme: 'dark-brand', trans: 'zoom-in' },
  { id: 'c04', beats: ['b05_scroll', 'b06_profit'], act: 2, label: '02 · A VIRADA', theme: 'dark-emerald', trans: 'slide-left' },
  { id: 'c05', beats: ['b07_step1a'], act: 2, label: '02 · PASSO 01', theme: 'dark-blue', trans: 'wipe-right' },
  { id: 'c06', beats: ['b08_step1b'], act: 2, label: '02 · CATÁLOGO', theme: 'dark-teal', trans: 'slide-up' },
  { id: 'c07', beats: ['b09_step2a'], act: 2, label: '02 · PASSO 02', theme: 'light', trans: 'iris' },
  { id: 'c08', beats: ['b10_step2b'], act: 2, label: '02 · VENDA DIRETA', theme: 'dark-emerald', trans: 'slide-left' },
  { id: 'c09', beats: ['b11_step3a'], act: 2, label: '02 · PASSO 03', theme: 'dark-blue', trans: 'wipe-right' },
  { id: 'c10', beats: ['b12_step3b'], act: 2, label: '02 · PIX NA CONTA', theme: 'dark-emerald', trans: 'zoom-in' },
  { id: 'c11', beats: ['b13_comm', 'b14_comm_val'], act: 3, label: '03 · COMISSÕES', theme: 'light', trans: 'wipe-up' },
  { id: 'c12', beats: ['b15_bonus_intro'], act: 3, label: '03 · BÔNUS DIÁRIO', theme: 'dark-gold', trans: 'slide-left' },
  { id: 'c13', beats: ['b16_bronze_prata', 'b17_ouro_diamante'], act: 3, label: '03 · METAS DO DIA', theme: 'dark-blue', trans: 'zoom-in' },
  { id: 'c14', beats: ['b18_objection'], act: 3, label: '03 · AUTONOMIA', theme: 'light', trans: 'wipe-right' },
  { id: 'c15', beats: ['b19_support'], act: 3, label: '03 · SUPORTE', theme: 'dark-teal', trans: 'slide-up' },
  { id: 'c16', beats: ['b20_scale_intro'], act: 4, label: '04 · CARREIRA', theme: 'dark-purple', trans: 'iris' },
  { id: 'c17', beats: ['b21_manager'], act: 4, label: '04 · GERENTE', theme: 'dark-purple', trans: 'zoom-in' },
  { id: 'c18', beats: ['b22_new_reg'], act: 4, label: '04 · INDICAÇÃO', theme: 'dark-indigo', trans: 'slide-left' },
  { id: 'c19', beats: ['b23_weekly_bonus'], act: 4, label: '04 · BÔNUS 7 DIAS', theme: 'light-purple', trans: 'wipe-up' },
  { id: 'c20', beats: ['b24_active_seller'], act: 4, label: '04 · VENDEDOR ATIVO', theme: 'dark-emerald', trans: 'slide-left' },
  { id: 'c21', beats: ['b25_cta1'], act: 5, label: '05 · COMECE HOJE', theme: 'dark-brand', trans: 'zoom-in' },
  { id: 'c22', beats: ['b26_cta2'], act: 5, label: '05 · ACESSO LIBERADO', theme: 'dark-brand', trans: 'fade' },
].map((sc) => {
  const start = beatWin[sc.beats[0]].start;
  const end = beatWin[sc.beats[sc.beats.length - 1]].end;
  const subStarts = sc.beats.map(id => beatWin[id].start);
  return { ...sc, start, end, dur: f3(end - start), subStarts };
});

// Clean SVG icon helpers (crisp vector at any scale, zero blurry emojis!)
const ICON = {
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="3"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  wifi: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/></svg>`,
  box: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21 8-9-5-9 5v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/></svg>`,
  truck: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="5" width="14" height="11" rx="2"/><path d="M15 9h4l3 3v4h-7V9Z"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>`,
  pix: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.4 16.6 7l-1.9 1.9L12 6.2 9.3 8.9 7.4 7 12 2.4Zm0 19.2L7.4 17l1.9-1.9 2.7 2.7 2.7-2.7 1.9 1.9-4.6 4.6ZM2.4 12 7 7.4l1.9 1.9L6.2 12l2.7 2.7L7 16.6 2.4 12Zm19.2 0L17 16.6l-1.9-1.9 2.7-2.7-2.7-2.7L17 7.4 21.6 12Z"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  star: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8-5.2-4.6 6.9-.7L12 2Z"/></svg>`,
  crown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.5 4.5L12 5l5.5 6.5L22 7l-2 11H4L2 7Z"/></svg>`,
  shield: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 4 5v6c0 5.5 3.4 9.7 8 11 4.6-1.3 8-5.5 8-11V5l-8-3Z"/><polyline points="9 12 11 14 15 10"/></svg>`,
  link: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7.54.54l2-2a5 5 0 0 0-7.07-7.07l-1.15 1.15"/><path d="M14 11a5 5 0 0 0-7.54-.54l-2 2a5 5 0 0 0 7.07 7.07l1.15-1.15"/></svg>`,
  whatsapp: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2Zm5.4 14.1c-.2.6-1.3 1.2-1.8 1.3-.5.1-1.1.1-1.8-.1-.4-.1-1-.3-1.8-.7-3.1-1.3-5.1-4.5-5.3-4.7-.1-.2-1.3-1.7-1.3-3.2 0-1.5.8-2.3 1.1-2.6.3-.3.6-.4.8-.4h.6c.2 0 .5-.1.7.5.2.6.8 2.1.9 2.2.1.2.1.4 0 .6-.1.2-.2.4-.4.6l-.4.5c-.2.2-.3.4-.1.7.2.4.9 1.5 2 2.4 1.3 1.2 2.4 1.6 2.8 1.8.3.1.6.1.8-.1.2-.3.9-1.1 1.2-1.5.3-.4.5-.3.8-.2.3.1 2 .9 2.3 1.1.3.2.6.3.7.4.1.2.1.9-.1 1.5Z"/></svg>`,
  store: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1-5h16l1 5"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8"/></svg>`,
  insta: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" stroke="none"/></svg>`,
  tag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 12 22l-9-9V4h9l8.6 8.6a1 1 0 0 1 0 .8Z"/><circle cx="7.5" cy="8.5" r="1.5" fill="currentColor"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z"/></svg>`,
  arrowDown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>`,
};

// Build bespoke HTML + GSAP choreography for each of the 22 unique scenes
function buildScene(sc) {
  const t0 = sc.start;
  const d = sc.dur;
  const s2 = sc.subStarts[1] || f3(t0 + d * 0.5);
  const id = sc.id;

  switch (id) {
    // =========================================================================
    // C01 (b01 + b02, 6.95s): Realistic iPhone 15 Pro Hero + Floating Glass Cards
    // =========================================================================
    case 'c01': return {
      html: `
        <div class="eyebrow-pill blue" id="c01_ey"><span class="dot-live"></span>OPORTUNIDADE DIGITAL · 2026</div>
        <h1 class="h1-display" id="c01_h1">SEU CELULAR.<br><span class="grad-em">NOVA RENDA.</span></h1>
        <div class="stage-phone-hero" id="c01_stage">
          <div class="iphone-frame" id="c01_phone">
            <div class="iphone-island"></div>
            <div class="iphone-glare" id="c01_glare"></div>
            <div class="iphone-screen">
              <div class="app-top">
                <img src="assets/ui/logo_revendy_bg.jpg" alt=""/>
                <div><b>Revendy</b><span>Saldo disponível</span></div>
              </div>
              <div class="app-balance">
                <span>LUCRO HOJE</span>
                <strong id="c01_bal">R$ 0,00</strong>
              </div>
              <div class="app-chart-svg">
                <svg viewBox="0 0 240 84" width="100%" height="84">
                  <defs>
                    <linearGradient id="cg1" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#10B981" stop-opacity="0.45"/>
                      <stop offset="100%" stop-color="#10B981" stop-opacity="0"/>
                    </linearGradient>
                  </defs>
                  <path d="M0 74 C35 68, 55 56, 85 52 C115 48, 138 30, 170 24 C198 18, 218 12, 240 6 L240 84 L0 84 Z" fill="url(#cg1)"/>
                  <path id="c01_line" d="M0 74 C35 68, 55 56, 85 52 C115 48, 138 30, 170 24 C198 18, 218 12, 240 6" fill="none" stroke="#10B981" stroke-width="4" stroke-linecap="round" stroke-dasharray="280" stroke-dashoffset="280"/>
                </svg>
              </div>
              <div class="app-mini-notif" id="c01_n1"><span class="ic-em">${ICON.pix}</span>+R$ 20,00 · Venda entregue</div>
              <div class="app-mini-notif" id="c01_n2"><span class="ic-em">${ICON.pix}</span>+R$ 50,00 · Meta Prata</div>
            </div>
          </div>
          <div class="float-chip left" id="c01_f1"><span class="ic-blue">${ICON.phone}</span><b>Celular na mão</b></div>
          <div class="float-chip right" id="c01_f2"><span class="ic-em">${ICON.wifi}</span><b>Internet ativa</b></div>
          <div class="float-chip bottom" id="c01_f3"><span class="ic-gold">${ICON.home}</span><b>Trabalhando de casa</b></div>
        </div>`,
      js: `
        .fromTo('#c01_ey',{y:-18,opacity:0},{y:0,opacity:1,duration:0.45,ease:'expo.out'},${t0})
        .fromTo('#c01_h1',{y:30,opacity:0},{y:0,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 0.08)})
        .fromTo('#c01_phone',{y:70,rotateX:18,rotateY:-14,scale:0.86,opacity:0},{y:0,rotateX:4,rotateY:4,scale:1,opacity:1,duration:1.1,ease:'expo.out'},${f3(t0 + 0.15)})
        .to('#c01_phone',{rotateY:8,y:-10,duration:${f3(d - 1.3)},ease:'sine.inOut'},${f3(t0 + 1.25)})
        .fromTo('#c01_glare',{x:-260},{x:320,duration:1.6,ease:'power2.inOut'},${f3(t0 + 0.6)})
        .to('#c01_line',{strokeDashoffset:0,duration:2.6,ease:'power2.out'},${f3(t0 + 0.9)})
        .fromTo('#c01_f1',{x:-60,opacity:0,scale:0.85},{x:0,opacity:1,scale:1,duration:0.55,ease:'back.out(1.6)'},${f3(t0 + 0.45)})
        .fromTo('#c01_f2',{x:60,opacity:0,scale:0.85},{x:0,opacity:1,scale:1,duration:0.55,ease:'back.out(1.6)'},${f3(t0 + 1.45)})
        .fromTo('#c01_f3',{y:35,opacity:0,scale:0.85},{y:0,opacity:1,scale:1,duration:0.55,ease:'back.out(1.6)'},${f3(s2 + 0.25)})
        .fromTo('#c01_n1',{y:18,opacity:0},{y:0,opacity:1,duration:0.4,ease:'expo.out'},${f3(s2 + 0.5)})
        .fromTo('#c01_n2',{y:18,opacity:0},{y:0,opacity:1,duration:0.4,ease:'expo.out'},${f3(s2 + 1.6)})
        .to({v:0},{v:340,duration:3.8,ease:'power2.out',onUpdate:function(){document.getElementById('c01_bal').textContent='R$ '+Math.round(this.targets()[0].v)+',00';}},${f3(t0 + 1.2)})`
    };

    // =========================================================================
    // C02 (b03, 4.56s): Clean Light Editorial — 3 Zeros of Freedom
    // =========================================================================
    case 'c02': return {
      html: `
        <div class="eyebrow-pill light-blue" id="c02_ey">MODELO INTELIGENTE · ZERO BARREIRAS</div>
        <h2 class="h1-editorial" id="c02_h1">Comece com <em>R$ 0</em><br>de investimento fixo</h2>
        <div class="zero-list">
          <div class="zero-card" id="c02_z1">
            <div class="zero-badge">01</div>
            <div class="zero-body"><strong>SEM ESTOQUE</strong><span>Nenhum centavo empatado em mercadoria</span></div>
            <div class="zero-tag">R$ 0</div>
          </div>
          <div class="zero-card" id="c02_z2">
            <div class="zero-badge">02</div>
            <div class="zero-body"><strong>SEM ALUGUEL</strong><span>Sem ponto comercial, contas ou burocracia</span></div>
            <div class="zero-tag">R$ 0</div>
          </div>
          <div class="zero-card" id="c02_z3">
            <div class="zero-badge em">03</div>
            <div class="zero-body"><strong>SEM CHEFE</strong><span>Liberdade total de horários e ganhos</span></div>
            <div class="zero-tag em">LIVRE</div>
          </div>
        </div>
        <div class="stamp-pill" id="c02_st"><span class="ic-em">${ICON.shield}</span>100% ONLINE · RISCO ZERO</div>`,
      js: `
        .fromTo('#c02_ey',{y:-16,opacity:0},{y:0,opacity:1,duration:0.35},${t0})
        .fromTo('#c02_h1',{y:24,opacity:0},{y:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 0.08)})
        .fromTo('#c02_z1',{x:-55,opacity:0},{x:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 0.2)})
        .fromTo('#c02_z2',{x:-55,opacity:0},{x:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 1.2)})
        .fromTo('#c02_z3',{x:-55,opacity:0},{x:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 2.15)})
        .fromTo('#c02_st',{y:22,scale:0.86,opacity:0},{y:0,scale:1,opacity:1,duration:0.45,ease:'back.out(1.7)'},${f3(t0 + 2.75)})`
    };

    // =========================================================================
    // C03 (b04, 5.53s): Epic Brand Reveal — REVENDY + Orbital Rings + Pillars
    // =========================================================================
    case 'c03': return {
      html: `
        <img class="soft-backdrop" id="c03_bg" src="assets/brolls/b03_warehouse.jpg" alt=""/>
        <div class="backdrop-grad brand"></div>
        <div class="brand-orbital-wrap">
          <svg class="orbital-svg" id="c03_orb" viewBox="0 0 360 360" width="360" height="360">
            <circle cx="180" cy="180" r="154" fill="none" stroke="rgba(56,189,248,0.48)" stroke-width="2" stroke-dasharray="10 8"/>
            <circle cx="180" cy="180" r="126" fill="none" stroke="rgba(52,211,153,0.68)" stroke-width="2.5" stroke-dasharray="220 580" stroke-linecap="round"/>
            <circle cx="180" cy="26" r="6" fill="#38BDF8"/>
            <circle cx="180" cy="334" r="5" fill="#10B981"/>
          </svg>
          <div class="brand-squircle" id="c03_logo">
            <img src="assets/ui/logo_revendy_bg.jpg" alt="REVENDY"/>
            <div class="logo-sweep" id="c03_sw"></div>
          </div>
        </div>
        <div class="brand-eyebrow" id="c03_ey">PLATAFORMA OFICIAL DE REVENDA</div>
        <div class="brand-giant" id="c03_name">REVENDY</div>
        <div class="pillar-row">
          <div class="pillar-box" id="c03_p1"><span class="ic-blue">${ICON.box}</span><div><b>Estoque Físico</b><small>Pronto pra despachar</small></div></div>
          <div class="pillar-box" id="c03_p2"><span class="ic-em">${ICON.truck}</span><div><b>Logística Própria</b><small>Entrega direto ao cliente</small></div></div>
        </div>`,
      js: `
        .fromTo('#c03_bg',{scale:1.05},{scale:1.14,duration:${d},ease:'none'},${t0})
        .fromTo('#c03_logo',{scale:0.55,opacity:0,rotate:-8},{scale:1,opacity:1,rotate:0,duration:0.7,ease:'back.out(1.6)'},${t0})
        .fromTo('#c03_orb',{scale:0.7,opacity:0,rotation:-40},{scale:1,opacity:1,rotation:95,duration:${d},ease:'none'},${t0})
        .fromTo('#c03_sw',{x:-220},{x:260,duration:1.1,ease:'power2.inOut'},${f3(t0 + 0.55)})
        .fromTo('#c03_ey',{y:14,opacity:0},{y:0,opacity:1,duration:0.4},${f3(t0 + 0.35)})
        .fromTo('#c03_name',{y:24,scale:0.88,opacity:0},{y:0,scale:1,opacity:1,duration:0.6,ease:'expo.out'},${f3(t0 + 0.45)})
        .fromTo('#c03_p1',{y:30,opacity:0},{y:0,opacity:1,duration:0.5,ease:'expo.out'},${f3(t0 + 2.0)})
        .fromTo('#c03_p2',{y:30,opacity:0},{y:0,opacity:1,duration:0.5,ease:'expo.out'},${f3(t0 + 3.0)})`
    };

    // =========================================================================
    // C04 (b05 + b06, 9.49s): 3D Flip Card — Wasting Time on Feed → Daily Profit + 3 Steps Preview
    // =========================================================================
    case 'c04': return {
      html: `
        <div class="eyebrow-pill" id="c04_ey">MESMO CELULAR · RESULTADO OPOSTO</div>
        <h2 class="h1-display md" id="c04_h1">ROLAR FEED <span class="muted">vs.</span> <span class="grad-em">LUCRAR</span></h2>
        <div class="flip-stage">
          <div class="flip-card" id="c04_card">
            <div class="flip-face front">
              <div class="feed-hdr"><span class="red-dot"></span>A MAIORIA DAS PESSOAS</div>
              <div class="feed-timer">03:42:18</div>
              <div class="feed-sub">horas perdidas rolando o feed todos os dias</div>
              <div class="feed-bars">
                <div class="fskel lg"></div>
                <div class="fskel sm"></div>
                <div class="fskel md"></div>
              </div>
              <div class="feed-result bad">Retorno financeiro: R$ 0,00</div>
            </div>
            <div class="flip-face back">
              <div class="feed-hdr good"><span class="green-dot"></span>REVENDEDORES REVENDY</div>
              <div class="profit-big">+R$ 240,00</div>
              <div class="feed-sub light">mesmo tempo no celular · lucro real todo dia</div>
              <div class="mini-steps-preview" id="c04_ms">
                <div class="msp" id="c04_s1"><b>01</b><span>Catálogo</span></div>
                <div class="msp" id="c04_s2"><b>02</b><span>Divulgação</span></div>
                <div class="msp" id="c04_s3"><b>03</b><span>Entrega Nossa</span></div>
              </div>
              <div class="feed-result good">Funciona em 3 passos simples</div>
            </div>
          </div>
        </div>`,
      js: `
        .fromTo('#c04_ey',{y:-16,opacity:0},{y:0,opacity:1,duration:0.4},${t0})
        .fromTo('#c04_h1',{y:24,opacity:0},{y:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 0.08)})
        .fromTo('#c04_card',{y:45,scale:0.9,opacity:0},{y:0,scale:1,opacity:1,duration:0.6,ease:'expo.out'},${f3(t0 + 0.15)})
        .to('#c04_card',{rotateY:180,duration:0.95,ease:'power3.inOut'},${f3(s2 - 0.1)})
        .fromTo('#c04_s1',{y:18,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(s2 + 2.2)})
        .fromTo('#c04_s2',{y:18,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(s2 + 2.85)})
        .fromTo('#c04_s3',{y:18,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(s2 + 3.5)})`
    };

    // =========================================================================
    // C05 (b07, 4.58s): STEP 01 — Real Brightened Catalog UI in Sleek Device Mockup + Animated Cursor
    // =========================================================================
    case 'c05': return {
      html: `
        <div class="step-header" id="c05_hd">
          <div class="step-num-badge">PASSO 01</div>
          <h2 class="h1-display sm">CATÁLOGO DE <span class="grad-blue">GIRO RÁPIDO</span></h2>
        </div>
        <div class="device-showcase" id="c05_dev">
          <div class="device-chrome">
            <span class="dc r"></span><span class="dc y"></span><span class="dc g"></span>
            <div class="dc-url">app.revendy.com.br / catalogo</div>
          </div>
          <div class="device-img-box">
            <img class="ui-bright" src="assets/ui/ui_catalogo.jpg" alt="Catálogo Revendy"/>
            <div class="focus-ring" id="c05_ring"></div>
            <div class="ui-cursor" id="c05_cur">
              <svg viewBox="0 0 28 28" width="32" height="32"><path d="M5 3 L23 13 L14 15 L10 24 Z" fill="#FFFFFF" stroke="#070A10" stroke-width="2"/></svg>
            </div>
          </div>
        </div>
        <div class="kpi-strip" id="c05_kpi">
          <div><b>Alta Demanda</b><span>Produtos validados</span></div>
          <div class="sep"></div>
          <div><b class="em">Giro Rápido</b><span>Fáceis de vender</span></div>
        </div>`,
      js: `
        .fromTo('#c05_hd',{y:-22,opacity:0},{y:0,opacity:1,duration:0.45,ease:'expo.out'},${t0})
        .fromTo('#c05_dev',{y:50,rotateX:10,scale:0.92,opacity:0},{y:0,rotateX:2,scale:1,opacity:1,duration:0.75,ease:'expo.out'},${f3(t0 + 0.12)})
        .fromTo('#c05_cur',{x:280,y:260,opacity:0},{x:145,y:150,opacity:1,duration:1.1,ease:'power2.inOut'},${f3(t0 + 0.9)})
        .to('#c05_cur',{x:360,y:140,duration:1.1,ease:'power2.inOut'},${f3(t0 + 2.3)})
        .fromTo('#c05_ring',{scale:0.6,opacity:0},{scale:1,opacity:1,duration:0.45,ease:'back.out(1.6)'},${f3(t0 + 1.8)})
        .fromTo('#c05_kpi',{y:24,opacity:0},{y:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 1.1)})`
    };

    // =========================================================================
    // C06 (b08, 6.42s): Viral Product Studio + "Criativos & Textos Prontos" Interactive Card
    // =========================================================================
    case 'c06': return {
      html: `
        <div class="eyebrow-pill green" id="c06_ey">PRODUTOS QUE VENDEM SOZINHOS</div>
        <h2 class="h1-display sm" id="c06_h1">VITRINE VIRAL + <span class="grad-em">KIT PRONTO</span></h2>
        <div class="studio-pedestal" id="c06_ped">
          <div class="pedestal-glow"></div>
          <img class="prod-3d-hero" id="c06_img" src="assets/products_3d_alpha.png" alt="Produtos Revendy"/>
        </div>
        <div class="tag-trio">
          <div class="t-tag" id="c06_t1">🎮 Controles Personalizados</div>
          <div class="t-tag" id="c06_t2">🔊 Caixas de Som Potentes</div>
          <div class="t-tag" id="c06_t3">🎤 Karaokê Portátil</div>
        </div>
        <div class="kit-ready-card" id="c06_kit">
          <div class="kit-left">
            <b>KIT CRIATIVO PRONTO</b>
            <span>Fotos profissionais + textos persuasivos</span>
          </div>
          <div class="kit-btn" id="c06_btn">COPIAR ✓</div>
        </div>`,
      js: `
        .fromTo('#c06_ey,#c06_h1',{y:-18,opacity:0},{y:0,opacity:1,duration:0.45,ease:'expo.out'},${t0})
        .fromTo('#c06_img',{y:45,scale:0.84,opacity:0},{y:0,scale:1,opacity:1,duration:0.85,ease:'expo.out'},${f3(t0 + 0.12)})
        .to('#c06_img',{y:-10,scale:1.03,duration:${f3(d - 1.0)},ease:'sine.inOut'},${f3(t0 + 0.97)})
        .fromTo('#c06_t1',{y:20,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(t0 + 0.45)})
        .fromTo('#c06_t2',{y:20,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(t0 + 1.45)})
        .fromTo('#c06_t3',{y:20,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(t0 + 2.45)})
        .fromTo('#c06_kit',{y:32,scale:0.92,opacity:0},{y:0,scale:1,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 3.45)})
        .to('#c06_btn',{scale:1.08,backgroundColor:'#10B981',color:'#070A10',duration:0.35,ease:'back.out(2)'},${f3(t0 + 4.45)})`
    };

    // =========================================================================
    // C07 (b09, 5.69s): STEP 02 — Light Editorial 4-Channel Hub (WhatsApp, Marketplace, OLX, Instagram)
    // =========================================================================
    case 'c07': return {
      html: `
        <div class="step-header light" id="c07_hd">
          <div class="step-num-badge light">PASSO 02</div>
          <h2 class="h1-editorial sm">Divulgue onde o cliente <em>já está</em></h2>
        </div>
        <div class="hub-grid">
          <svg class="hub-lines" viewBox="0 0 600 420" width="600" height="420">
            <line id="c07_l1" x1="300" y1="210" x2="140" y2="95" stroke="#25D366" stroke-width="3" stroke-dasharray="220" stroke-dashoffset="220"/>
            <line id="c07_l2" x1="300" y1="210" x2="460" y2="95" stroke="#1877F2" stroke-width="3" stroke-dasharray="220" stroke-dashoffset="220"/>
            <line id="c07_l3" x1="300" y1="210" x2="140" y2="325" stroke="#6E0AD6" stroke-width="3" stroke-dasharray="220" stroke-dashoffset="220"/>
            <line id="c07_l4" x1="300" y1="210" x2="460" y2="325" stroke="#E1306C" stroke-width="3" stroke-dasharray="220" stroke-dashoffset="220"/>
          </svg>
          <div class="hub-center" id="c07_ctr"><img src="assets/ui/logo_revendy_bg.jpg" alt=""/></div>
          <div class="ch-card tl" id="c07_c1"><div class="ch-ic wa">${ICON.whatsapp}</div><b>WhatsApp</b><span>Status & Grupos</span></div>
          <div class="ch-card tr" id="c07_c2"><div class="ch-ic fb">${ICON.store}</div><b>Marketplace</b><span>Alcance local</span></div>
          <div class="ch-card bl" id="c07_c3"><div class="ch-ic olx">${ICON.tag}</div><b>OLX</b><span>Busca direta</span></div>
          <div class="ch-card br" id="c07_c4"><div class="ch-ic ig">${ICON.insta}</div><b>Instagram</b><span>Reels & Stories</span></div>
        </div>
        <div class="light-note" id="c07_nt">100% gratuito · publique em minutos pelo celular</div>`,
      js: `
        .fromTo('#c07_hd',{y:-18,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c07_ctr',{scale:0.4,opacity:0},{scale:1,opacity:1,duration:0.55,ease:'back.out(1.7)'},${f3(t0 + 0.15)})
        .to('#c07_l1',{strokeDashoffset:0,duration:0.42,ease:'power2.out'},${f3(t0 + 0.75)})
        .fromTo('#c07_c1',{scale:0.7,opacity:0},{scale:1,opacity:1,duration:0.42,ease:'back.out(1.6)'},${f3(t0 + 0.85)})
        .to('#c07_l2',{strokeDashoffset:0,duration:0.42,ease:'power2.out'},${f3(t0 + 1.55)})
        .fromTo('#c07_c2',{scale:0.7,opacity:0},{scale:1,opacity:1,duration:0.42,ease:'back.out(1.6)'},${f3(t0 + 1.65)})
        .to('#c07_l3',{strokeDashoffset:0,duration:0.42,ease:'power2.out'},${f3(t0 + 2.45)})
        .fromTo('#c07_c3',{scale:0.7,opacity:0},{scale:1,opacity:1,duration:0.42,ease:'back.out(1.6)'},${f3(t0 + 2.55)})
        .to('#c07_l4',{strokeDashoffset:0,duration:0.42,ease:'power2.out'},${f3(t0 + 3.25)})
        .fromTo('#c07_c4',{scale:0.7,opacity:0},{scale:1,opacity:1,duration:0.42,ease:'back.out(1.6)'},${f3(t0 + 3.35)})
        .fromTo('#c07_nt',{y:16,opacity:0},{y:0,opacity:1,duration:0.4},${f3(t0 + 3.85)})`
    };

    // =========================================================================
    // C08 (b10, 4.24s): Realistic WhatsApp Sale + Checkout Link + Confirmed Order
    // =========================================================================
    case 'c08': return {
      html: `
        <div class="eyebrow-pill green" id="c08_ey">VENDA DIRETA PELO CELULAR</div>
        <h2 class="h1-display sm" id="c08_h1">RESPONDA E <span class="grad-em">FECHE O PEDIDO</span></h2>
        <div class="chat-mockup" id="c08_chat">
          <div class="chat-topbar">
            <div class="chat-av">MC</div>
            <div><b>Marcos · Cliente</b><span>online agora</span></div>
          </div>
          <div class="chat-body">
            <div class="bubble in" id="c08_m1">Oi! Vi a Caixa Bluetooth, ainda tem pra entrega hoje? 🔥</div>
            <div class="bubble out" id="c08_m2">Tem sim! Pode finalizar direto pelo seu link oficial 👇</div>
            <div class="link-card" id="c08_m3">
              <div class="lc-ic">${ICON.link}</div>
              <div><b>revendy.com.br/seu-link</b><span>Checkout seguro · Entrega expressa</span></div>
            </div>
            <div class="order-ok" id="c08_ok"><span class="ic-em">${ICON.check}</span><b>PEDIDO CONFIRMADO NO SISTEMA!</b></div>
          </div>
        </div>`,
      js: `
        .fromTo('#c08_ey,#c08_h1',{y:-16,opacity:0},{y:0,opacity:1,duration:0.4},${t0})
        .fromTo('#c08_chat',{y:45,scale:0.93,opacity:0},{y:0,scale:1,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 0.1)})
        .fromTo('#c08_m1',{x:-35,opacity:0},{x:0,opacity:1,duration:0.4,ease:'expo.out'},${f3(t0 + 0.45)})
        .fromTo('#c08_m2',{x:35,opacity:0},{x:0,opacity:1,duration:0.4,ease:'expo.out'},${f3(t0 + 1.25)})
        .fromTo('#c08_m3',{y:22,scale:0.92,opacity:0},{y:0,scale:1,opacity:1,duration:0.45,ease:'back.out(1.6)'},${f3(t0 + 2.1)})
        .fromTo('#c08_ok',{y:20,scale:0.86,opacity:0},{y:0,scale:1,opacity:1,duration:0.45,ease:'back.out(1.8)'},${f3(t0 + 2.95)})`
    };

    // =========================================================================
    // C09 (b11, 6.32s): STEP 03 — Animated Logistics Route Pipeline (Separação → Embalagem → Entrega)
    // =========================================================================
    case 'c09': return {
      html: `
        <div class="step-header" id="c09_hd">
          <div class="step-num-badge">PASSO 03</div>
          <h2 class="h1-display sm">LOGÍSTICA <span class="grad-blue">POR NOSSA CONTA</span></h2>
        </div>
        <div class="logistics-box">
          <div class="box-hero-mini" id="c09_box"><img src="assets/box_3d_alpha.png" alt="Caixa Revendy"/></div>
          <div class="route-track">
            <div class="route-line-bg"></div>
            <div class="route-line-fill" id="c09_fill"></div>
            <div class="route-stop" id="c09_st1">
              <div class="rs-dot">1</div>
              <div class="rs-card"><b>SEPARAÇÃO NO ESTOQUE</b><span>Nossa equipe separa o produto na hora</span></div>
            </div>
            <div class="route-stop" id="c09_st2">
              <div class="rs-dot">2</div>
              <div class="rs-card"><b>EMBALAGEM SEGURA</b><span>Preparação profissional pronta pro envio</span></div>
            </div>
            <div class="route-stop" id="c09_st3">
              <div class="rs-dot em">3</div>
              <div class="rs-card em"><b>ENTREGA NA PORTA</b><span>Chega no cliente sem você sair de casa</span></div>
            </div>
          </div>
        </div>`,
      js: `
        .fromTo('#c09_hd',{y:-18,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c09_box',{scale:0.7,y:-20,opacity:0},{scale:1,y:0,opacity:1,duration:0.65,ease:'back.out(1.6)'},${f3(t0 + 0.15)})
        .to('#c09_box',{y:-8,rotate:3,duration:${f3(d - 0.8)},ease:'sine.inOut'},${f3(t0 + 0.8)})
        .fromTo('#c09_fill',{scaleY:0},{scaleY:1,duration:3.8,ease:'power1.inOut'},${f3(t0 + 1.2)})
        .fromTo('#c09_st1',{x:-40,opacity:0},{x:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 1.2)})
        .fromTo('#c09_st2',{x:-40,opacity:0},{x:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 2.7)})
        .fromTo('#c09_st3',{x:-40,opacity:0},{x:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 4.1)})`
    };

    // =========================================================================
    // C10 (b12, 5.38s): Billing Handled + Live iOS/Pix Notification Cascade + Live Balance Counter
    // =========================================================================
    case 'c10': return {
      html: `
        <div class="eyebrow-pill green" id="c10_ey"><span class="ic-em">${ICON.shield}</span>COBRANÇA 100% POR NOSSA CONTA</div>
        <h2 class="h1-display sm" id="c10_h1">COMISSÃO LIMPA <span class="grad-em">NO PIX</span></h2>
        <div class="wallet-hero" id="c10_wal">
          <span>CARTEIRA REVENDY · LIBERADO</span>
          <strong id="c10_sum">R$ 0,00</strong>
        </div>
        <div class="pix-feed">
          <div class="ios-pix" id="c10_p1">
            <div class="pix-ic">${ICON.pix}</div>
            <div class="pix-txt"><b>Pix recebido · Revendy</b><span>Caixa Bluetooth entregue</span></div>
            <div class="pix-val">+R$ 20</div>
          </div>
          <div class="ios-pix" id="c10_p2">
            <div class="pix-ic">${ICON.pix}</div>
            <div class="pix-txt"><b>Pix recebido · Revendy</b><span>Controle PS4 entregue</span></div>
            <div class="pix-val">+R$ 20</div>
          </div>
          <div class="ios-pix" id="c10_p3">
            <div class="pix-ic">${ICON.pix}</div>
            <div class="pix-txt"><b>Pix recebido · Revendy</b><span>Karaokê Portátil entregue</span></div>
            <div class="pix-val">+R$ 20</div>
          </div>
        </div>`,
      js: `
        .fromTo('#c10_ey,#c10_h1',{y:-16,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c10_wal',{scale:0.88,opacity:0},{scale:1,opacity:1,duration:0.55,ease:'back.out(1.6)'},${f3(t0 + 0.35)})
        .fromTo('#c10_p1',{y:34,scale:0.92,opacity:0},{y:0,scale:1,opacity:1,duration:0.45,ease:'back.out(1.6)'},${f3(t0 + 1.3)})
        .fromTo('#c10_p2',{y:34,scale:0.92,opacity:0},{y:0,scale:1,opacity:1,duration:0.45,ease:'back.out(1.6)'},${f3(t0 + 2.35)})
        .fromTo('#c10_p3',{y:34,scale:0.92,opacity:0},{y:0,scale:1,opacity:1,duration:0.45,ease:'back.out(1.6)'},${f3(t0 + 3.4)})
        .to({v:0},{v:60,duration:3.0,ease:'power2.out',onUpdate:function(){document.getElementById('c10_sum').textContent='R$ '+Math.round(this.targets()[0].v)+',00';}},${f3(t0 + 1.3)})`
    };

    // =========================================================================
    // C11 (b13 + b14, 10.26s): Light Editorial — Earning #1 Commission + Bright Real Dashboard + Live Simulator
    // =========================================================================
    case 'c11': return {
      html: `
        <div class="eyebrow-pill light-blue" id="c11_ey">FORMA DE GANHO 01</div>
        <h2 class="h1-editorial sm" id="c11_h1">1. <em>Comissão</em> de Vendas</h2>
        <div class="light-device" id="c11_ui">
          <img class="ui-bright-lg" src="assets/ui/ui_painel.jpg" alt="Painel Revendy"/>
        </div>
        <div class="comm-calc" id="c11_calc">
          <div class="cc-top">
            <span>MÉDIA DE LUCRO POR VENDA ENTREGUE</span>
            <strong>R$ 20,00</strong>
          </div>
          <div class="cc-rows">
            <div class="cc-r" id="c11_r1"><span>5 vendas</span><b>R$ 100</b></div>
            <div class="cc-r" id="c11_r2"><span>10 vendas</span><b>R$ 200</b></div>
            <div class="cc-r hi" id="c11_r3"><span>20 vendas</span><b>R$ 400</b></div>
          </div>
        </div>`,
      js: `
        .fromTo('#c11_ey,#c11_h1',{y:-16,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c11_ui',{y:35,scale:0.92,opacity:0},{y:0,scale:1,opacity:1,duration:0.65,ease:'expo.out'},${f3(t0 + 0.25)})
        .fromTo('#c11_calc',{y:42,scale:0.93,opacity:0},{y:0,scale:1,opacity:1,duration:0.6,ease:'expo.out'},${f3(s2 - 0.1)})
        .fromTo('#c11_r1',{y:16,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(s2 + 1.4)})
        .fromTo('#c11_r2',{y:16,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(s2 + 2.3)})
        .fromTo('#c11_r3',{y:16,scale:0.9,opacity:0},{y:0,scale:1.03,opacity:1,duration:0.45,ease:'back.out(1.8)'},${f3(s2 + 3.2)})`
    };

    // =========================================================================
    // C12 (b15, 6.26s): Earning #2 — Central de Bônus Real UI + Gold Halo Callout
    // =========================================================================
    case 'c12': return {
      html: `
        <div class="eyebrow-pill gold" id="c12_ey">FORMA DE GANHO 02 · EXTRA</div>
        <h2 class="h1-display sm" id="c12_h1">BÔNUS <span class="grad-gold">DIÁRIO DE VENDAS</span></h2>
        <div class="device-showcase gold" id="c12_dev">
          <div class="device-chrome">
            <span class="dc r"></span><span class="dc y"></span><span class="dc g"></span>
            <div class="dc-url">Central de Bônus & Premiações</div>
          </div>
          <div class="device-img-box">
            <img class="ui-bright" src="assets/ui/ui_bonus.jpg" alt="Central de Bônus"/>
          </div>
        </div>
        <div class="gold-callout" id="c12_call">
          <div class="gc-ic">${ICON.bolt}</div>
          <div><b>DINHEIRO EXTRA NO MESMO DIA</b><span>Além da sua comissão normal por venda</span></div>
        </div>`,
      js: `
        .fromTo('#c12_ey,#c12_h1',{y:-18,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c12_dev',{y:45,rotateX:10,scale:0.9,opacity:0},{y:0,rotateX:2,scale:1,opacity:1,duration:0.75,ease:'expo.out'},${f3(t0 + 0.15)})
        .to('#c12_dev',{scale:1.03,duration:${f3(d - 1.0)},ease:'sine.inOut'},${f3(t0 + 0.9)})
        .fromTo('#c12_call',{y:28,scale:0.9,opacity:0},{y:0,scale:1,opacity:1,duration:0.55,ease:'back.out(1.7)'},${f3(t0 + 2.1)})`
    };

    // =========================================================================
    // C13 (b16 + b17, 13.06s): SHOWPIECE — Progressive 4-Tier Ladder (Bronze → Prata → Ouro → Diamante + Trophy 3D)
    // =========================================================================
    case 'c13': return {
      html: `
        <div class="eyebrow-pill blue" id="c13_ey">METAS DIÁRIAS · PRÊMIO ACUMULADO</div>
        <h2 class="h1-display sm" id="c13_h1">ESCADA DE <span class="grad-gold">PREMIAÇÃO</span></h2>
        <div class="ladder-wrap">
          <div class="tier-row bronze" id="c13_t1">
            <div class="tr-left"><span class="tr-medal">🥉</span><div><b>META BRONZE</b><small>4 vendas no dia</small></div></div>
            <div class="tr-bar"><div class="tr-fill" id="c13_f1"></div></div>
            <div class="tr-val">+R$ 20</div>
          </div>
          <div class="tier-row silver" id="c13_t2">
            <div class="tr-left"><span class="tr-medal">🥈</span><div><b>META PRATA</b><small>7 vendas no dia</small></div></div>
            <div class="tr-bar"><div class="tr-fill" id="c13_f2"></div></div>
            <div class="tr-val">+R$ 50</div>
          </div>
          <div class="tier-row gold" id="c13_t3">
            <div class="tr-left"><span class="tr-medal">🥇</span><div><b>META OURO</b><small>12 vendas no dia</small></div></div>
            <div class="tr-bar"><div class="tr-fill" id="c13_f3"></div></div>
            <div class="tr-val">+R$ 100</div>
          </div>
          <div class="tier-row diamond" id="c13_t4">
            <div class="tr-left"><span class="tr-medal">💎</span><div><b>META DIAMANTE</b><small>20 vendas no dia</small></div></div>
            <div class="tr-bar"><div class="tr-fill" id="c13_f4"></div></div>
            <div class="tr-val">+R$ 200</div>
          </div>
        </div>
        <div class="diamond-climax" id="c13_clim">
          <img src="assets/trophy_3d_alpha.png" alt="Diamante"/>
          <div><b>+R$ 200,00 NO PIX</b><span>Bateu 20 vendas no dia, prêmio liberado!</span></div>
        </div>`,
      js: `
        .fromTo('#c13_ey,#c13_h1',{y:-16,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c13_t1',{x:-55,opacity:0},{x:0,opacity:1,duration:0.5,ease:'expo.out'},${f3(t0 + 0.25)})
        .fromTo('#c13_f1',{scaleX:0},{scaleX:0.28,duration:0.8,ease:'expo.out'},${f3(t0 + 0.45)})
        .fromTo('#c13_t2',{x:-55,opacity:0},{x:0,opacity:1,duration:0.5,ease:'expo.out'},${f3(t0 + 3.2)})
        .fromTo('#c13_f2',{scaleX:0},{scaleX:0.48,duration:0.8,ease:'expo.out'},${f3(t0 + 3.4)})
        .fromTo('#c13_t3',{x:-55,opacity:0},{x:0,opacity:1,duration:0.5,ease:'expo.out'},${f3(s2 + 0.15)})
        .fromTo('#c13_f3',{scaleX:0},{scaleX:0.74,duration:0.8,ease:'expo.out'},${f3(s2 + 0.35)})
        .fromTo('#c13_t4',{x:-55,scale:0.95,opacity:0},{x:0,scale:1.03,opacity:1,duration:0.55,ease:'back.out(1.6)'},${f3(s2 + 2.55)})
        .fromTo('#c13_f4',{scaleX:0},{scaleX:1,duration:0.95,ease:'expo.out'},${f3(s2 + 2.75)})
        .fromTo('#c13_clim',{y:34,scale:0.86,opacity:0},{y:0,scale:1,opacity:1,duration:0.65,ease:'back.out(1.7)'},${f3(s2 + 3.4)})`
    };

    // =========================================================================
    // C14 (b18, 7.15s): Light Editorial — Dual Profile Convergence (Experiente + Iniciante -> Resultado)
    // =========================================================================
    case 'c14': return {
      html: `
        <div class="eyebrow-pill light-blue" id="c14_ey">JOGO DE RESULTADO E AUTONOMIA</div>
        <h2 class="h1-editorial sm" id="c14_h1">Feito para <em>todos os níveis</em></h2>
        <div class="dual-grid">
          <div class="prof-card" id="c14_p1">
            <div class="pc-icon blue">${ICON.bolt}</div>
            <b>Já anuncia online</b>
            <span>Tráfego pago ou orgânico pronto para escalar vendas</span>
          </div>
          <div class="prof-card" id="c14_p2">
            <div class="pc-icon em">${ICON.star}</div>
            <b>Primeira venda hoje</b>
            <span>Começando do zero absoluto, direto pelo celular</span>
          </div>
        </div>
        <svg class="merge-svg" viewBox="0 0 560 72" width="560" height="72">
          <path id="c14_mp" d="M135 0 C135 42, 280 28, 280 68 M425 0 C425 42, 280 28, 280 68" fill="none" stroke="#1C75BC" stroke-width="3.5" stroke-dasharray="220" stroke-dashoffset="220"/>
        </svg>
        <div class="result-banner" id="c14_res">RESULTADO REAL · AUTONOMIA TOTAL</div>`,
      js: `
        .fromTo('#c14_ey,#c14_h1',{y:-16,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c14_p1',{y:36,opacity:0},{y:0,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 2.0)})
        .fromTo('#c14_p2',{y:36,opacity:0},{y:0,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 3.6)})
        .to('#c14_mp',{strokeDashoffset:0,duration:0.8,ease:'power2.out'},${f3(t0 + 4.4)})
        .fromTo('#c14_res',{y:20,scale:0.9,opacity:0},{y:0,scale:1,opacity:1,duration:0.5,ease:'back.out(1.7)'},${f3(t0 + 4.9)})`
    };

    // =========================================================================
    // C15 (b19, 5.64s): Interactive Guided Checklist + Support Card
    // =========================================================================
    case 'c15': return {
      html: `
        <div class="eyebrow-pill green" id="c15_ey">VOCÊ NÃO CAMINHA SOZINHO</div>
        <h2 class="h1-display sm" id="c15_h1">GUIA VALIDADO + <span class="grad-em">SUPORTE</span></h2>
        <div class="checklist-card" id="c15_card">
          <div class="cl-hdr"><span>MISSÃO 1ª VENDA</span><b>4 / 4 LIBERADOS</b></div>
          <div class="cl-item" id="c15_i1"><span class="cl-chk">${ICON.check}</span><div><b>Guia passo a passo validado</b><small>Método direto ao ponto pra destravar</small></div></div>
          <div class="cl-item" id="c15_i2"><span class="cl-chk">${ICON.check}</span><div><b>Catálogo + criativos prontos</b><small>Sem precisar criar nada do zero</small></div></div>
          <div class="cl-item" id="c15_i3"><span class="cl-chk">${ICON.check}</span><div><b>Suporte humano completo</b><small>Time dedicado pra tirar dúvidas</small></div></div>
          <div class="cl-item" id="c15_i4"><span class="cl-chk">${ICON.check}</span><div><b>No seu próprio horário</b><small>100% flexível pelo celular</small></div></div>
        </div>`,
      js: `
        .fromTo('#c15_ey,#c15_h1',{y:-16,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c15_card',{y:40,opacity:0},{y:0,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 0.15)})
        .fromTo('#c15_i1',{x:-30,opacity:0},{x:0,opacity:1,duration:0.42,ease:'expo.out'},${f3(t0 + 0.55)})
        .fromTo('#c15_i2',{x:-30,opacity:0},{x:0,opacity:1,duration:0.42,ease:'expo.out'},${f3(t0 + 1.55)})
        .fromTo('#c15_i3',{x:-30,opacity:0},{x:0,opacity:1,duration:0.42,ease:'expo.out'},${f3(t0 + 2.55)})
        .fromTo('#c15_i4',{x:-30,opacity:0},{x:0,opacity:1,duration:0.42,ease:'expo.out'},${f3(t0 + 3.55)})`
    };

    // =========================================================================
    // C16 (b20, 6.05s): ACT 4 OPENING — The Second Door by Merit (Career Portal)
    // =========================================================================
    case 'c16': return {
      html: `
        <div class="eyebrow-pill purple" id="c16_ey">PLANO DE CARREIRA · ATO 04</div>
        <h2 class="h1-display sm" id="c16_h1">A SEGUNDA PORTA <span class="grad-purple">POR MÉRITO</span></h2>
        <div class="portal-ladder">
          <div class="portal-step done" id="c16_s1">
            <span class="ps-tag">NÍVEL 01</span>
            <b>REVENDEDOR DE DESTAQUE</b>
            <small>Bate metas e gera resultados consistentes</small>
          </div>
          <div class="portal-arrow" id="c16_ar">
            <svg viewBox="0 0 40 70" width="40" height="70">
              <path id="c16_ap" d="M20 65 L20 10 M8 22 L20 10 L32 22" fill="none" stroke="#A78BFA" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="90" stroke-dashoffset="90"/>
            </svg>
            <span>DESBLOQUEIO POR MÉRITO</span>
          </div>
          <div class="portal-step vip" id="c16_s2">
            <div class="vip-crown">${ICON.crown}</div>
            <span class="ps-tag gold">PORTA EXCLUSIVA</span>
            <b>ESCALA & LIDERANÇA</b>
            <small>Novos ganhos recorrentes + bônus semanais</small>
          </div>
        </div>`,
      js: `
        .fromTo('#c16_ey,#c16_h1',{y:-18,opacity:0},{y:0,opacity:1,duration:0.5},${t0})
        .fromTo('#c16_s1',{y:30,opacity:0},{y:0,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 0.45)})
        .to('#c16_ap',{strokeDashoffset:0,duration:0.75,ease:'power2.out'},${f3(t0 + 1.8)})
        .fromTo('#c16_ar span',{opacity:0},{opacity:1,duration:0.4},${f3(t0 + 2.1)})
        .fromTo('#c16_s2',{y:40,scale:0.88,opacity:0},{y:0,scale:1,opacity:1,duration:0.7,ease:'back.out(1.6)'},${f3(t0 + 2.65)})`
    };

    // =========================================================================
    // C17 (b21, 6.41s): GERENTE RECRUTADOR — Live Animated SVG Team Network Graph!
    // =========================================================================
    case 'c17': return {
      html: `
        <div class="eyebrow-pill purple" id="c17_ey">SELECIONADOS PELO RESULTADO</div>
        <h2 class="h1-display sm" id="c17_h1">GERENTE <span class="grad-purple">RECRUTADOR</span></h2>
        <div class="org-stage">
          <svg class="org-svg" viewBox="0 0 600 400" width="600" height="400">
            <defs>
              <linearGradient id="og1" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#8B5CF6"/>
                <stop offset="100%" stop-color="#10B981"/>
              </linearGradient>
            </defs>
            <g stroke="url(#og1)" stroke-width="3" fill="none" stroke-linecap="round">
              <path id="c17_e1" d="M300 130 C300 200, 110 185, 110 275" stroke-dasharray="260" stroke-dashoffset="260"/>
              <path id="c17_e2" d="M300 130 C300 200, 236 200, 236 275" stroke-dasharray="220" stroke-dashoffset="220"/>
              <path id="c17_e3" d="M300 130 C300 200, 364 200, 364 275" stroke-dasharray="220" stroke-dashoffset="220"/>
              <path id="c17_e4" d="M300 130 C300 200, 490 185, 490 275" stroke-dasharray="260" stroke-dashoffset="260"/>
            </g>
            <!-- Pulsing leader halo -->
            <circle cx="300" cy="110" r="76" fill="rgba(139,92,246,0.16)" stroke="rgba(167,139,250,0.45)" stroke-width="2" stroke-dasharray="6 6"/>
          </svg>
          <div class="org-leader" id="c17_ld">
            <span class="ld-ic">${ICON.crown}</span>
            <b>VOCÊ</b>
            <small>GERENTE</small>
          </div>
          <div class="org-member m1" id="c17_m1"><b>V1</b><span>Time</span></div>
          <div class="org-member m2" id="c17_m2"><b>V2</b><span>Time</span></div>
          <div class="org-member m3" id="c17_m3"><b>V3</b><span>Time</span></div>
          <div class="org-member m4" id="c17_m4"><b>V4</b><span>Time</span></div>
        </div>
        <div class="lead-pills">
          <div class="lp-item" id="c17_p1">01 · MONTAR</div>
          <div class="lp-item" id="c17_p2">02 · TREINAR</div>
          <div class="lp-item" id="c17_p3">03 · LIDERAR</div>
        </div>`,
      js: `
        .fromTo('#c17_ey,#c17_h1',{y:-16,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c17_ld',{scale:0.5,opacity:0},{scale:1,opacity:1,duration:0.6,ease:'back.out(1.7)'},${f3(t0 + 0.25)})
        .to('#c17_e1,#c17_e2,#c17_e3,#c17_e4',{strokeDashoffset:0,duration:0.9,stagger:0.18,ease:'power2.out'},${f3(t0 + 1.1)})
        .fromTo('#c17_m1,#c17_m2,#c17_m3,#c17_m4',{scale:0.3,opacity:0},{scale:1,opacity:1,duration:0.48,stagger:0.18,ease:'back.out(1.7)'},${f3(t0 + 1.55)})
        .fromTo('#c17_p1',{y:22,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(t0 + 3.0)})
        .fromTo('#c17_p2',{y:22,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(t0 + 3.8)})
        .fromTo('#c17_p3',{y:22,opacity:0},{y:0,opacity:1,duration:0.4,ease:'back.out(1.6)'},${f3(t0 + 4.55)})`
    };

    // =========================================================================
    // C18 (b22, 6.47s): Referral System — Novo Cadastro + Real Indicação Screen + Free Invite Pill
    // =========================================================================
    case 'c18': return {
      html: `
        <div class="eyebrow-pill purple" id="c18_ey">GANHOS DE INDICAÇÃO · 01</div>
        <h2 class="h1-display sm" id="c18_h1">NOVO <span class="grad-purple">CADASTRO</span></h2>
        <div class="device-showcase purple" id="c18_dev">
          <div class="device-chrome">
            <span class="dc r"></span><span class="dc y"></span><span class="dc g"></span>
            <div class="dc-url">Programa de Indicação de Vendedores</div>
          </div>
          <div class="device-img-box">
            <img class="ui-bright" src="assets/ui/ui_indicacao.jpg" alt="Programa de Indicação"/>
          </div>
        </div>
        <div class="invite-pill" id="c18_inv">
          <span class="ic-purp">${ICON.link}</span>
          <div><b>CONTA 100% GRÁTIS PELO SEU LINK</b><span>Conta como Novo Cadastro mesmo antes de vender</span></div>
        </div>`,
      js: `
        .fromTo('#c18_ey,#c18_h1',{y:-16,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c18_dev',{y:45,scale:0.92,opacity:0},{y:0,scale:1,opacity:1,duration:0.7,ease:'expo.out'},${f3(t0 + 0.25)})
        .fromTo('#c18_inv',{y:28,scale:0.9,opacity:0},{y:0,scale:1,opacity:1,duration:0.55,ease:'back.out(1.7)'},${f3(t0 + 2.4)})`
    };

    // =========================================================================
    // C19 (b23, 7.12s): Light Lavender Editorial — Weekly Registration Milestones (10 → 20 → 50 → 100 in 7 Days)
    // =========================================================================
    case 'c19': return {
      html: `
        <div class="eyebrow-pill light-purple" id="c19_ey">CICLO SEMANAL · 7 DIAS</div>
        <h2 class="h1-editorial sm" id="c19_h1">Prêmios extras <em>no Pix</em><br>por cadastros reais</h2>
        <div class="weekly-grid">
          <div class="wk-card" id="c19_w1"><div class="wk-num">10</div><span>CADASTROS</span><div class="wk-badge">NÍVEL 1</div></div>
          <div class="wk-card" id="c19_w2"><div class="wk-num">20</div><span>CADASTROS</span><div class="wk-badge">NÍVEL 2</div></div>
          <div class="wk-card" id="c19_w3"><div class="wk-num">50</div><span>CADASTROS</span><div class="wk-badge">NÍVEL 3</div></div>
          <div class="wk-card top" id="c19_w4"><div class="wk-num">100</div><span>CADASTROS</span><div class="wk-badge top">MÁXIMO 🔥</div></div>
        </div>
        <div class="stamp-pill purple" id="c19_st"><span class="ic-em">${ICON.pix}</span>RESGATE DIRETO NO PIX A CADA 7 DIAS</div>`,
      js: `
        .fromTo('#c19_ey,#c19_h1',{y:-16,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c19_w1',{y:30,scale:0.86,opacity:0},{y:0,scale:1,opacity:1,duration:0.45,ease:'back.out(1.6)'},${f3(t0 + 1.25)})
        .fromTo('#c19_w2',{y:30,scale:0.86,opacity:0},{y:0,scale:1,opacity:1,duration:0.45,ease:'back.out(1.6)'},${f3(t0 + 2.05)})
        .fromTo('#c19_w3',{y:30,scale:0.86,opacity:0},{y:0,scale:1,opacity:1,duration:0.45,ease:'back.out(1.6)'},${f3(t0 + 2.85)})
        .fromTo('#c19_w4',{y:30,scale:0.86,opacity:0},{y:0,scale:1.04,opacity:1,duration:0.5,ease:'back.out(1.8)'},${f3(t0 + 3.65)})
        .fromTo('#c19_st',{y:22,opacity:0},{y:0,opacity:1,duration:0.5,ease:'expo.out'},${f3(t0 + 4.7)})`
    };

    // =========================================================================
    // C20 (b24, 8.04s): VENDEDOR ATIVO — Interactive 5-Sale Progress Meter → +R$ 25 Instant Payout!
    // =========================================================================
    case 'c20': return {
      html: `
        <div class="eyebrow-pill green" id="c20_ey">GANHOS DE INDICAÇÃO · 02</div>
        <h2 class="h1-display sm" id="c20_h1">VENDEDOR <span class="grad-em">ATIVO</span></h2>
        <div class="active-card" id="c20_card">
          <div class="ac-top">
            <div class="ac-av">JP</div>
            <div><b>João Pedro · Seu Indicado</b><span>Meta de ativação: 5 vendas válidas</span></div>
          </div>
          <div class="five-dots">
            <div class="fdot" id="c20_d1">1</div>
            <div class="fdot" id="c20_d2">2</div>
            <div class="fdot" id="c20_d3">3</div>
            <div class="fdot" id="c20_d4">4</div>
            <div class="fdot" id="c20_d5">5</div>
          </div>
          <div class="ac-status" id="c20_st">COMPLETOU 5 VENDAS VÁLIDAS ✓</div>
        </div>
        <div class="instant-payout" id="c20_pay">
          <div class="ip-pix">${ICON.pix}</div>
          <div>
            <span>COMISSÃO DE INDICAÇÃO NA HORA</span>
            <strong>+R$ 25,00</strong>
          </div>
        </div>
        <div class="mini-multi" id="c20_mul">
          <span>Ana · +R$ 25</span>
          <span>Lucas · +R$ 25</span>
          <span class="hi">SEM LIMITE!</span>
        </div>`,
      js: `
        .fromTo('#c20_ey,#c20_h1',{y:-16,opacity:0},{y:0,opacity:1,duration:0.45},${t0})
        .fromTo('#c20_card',{y:36,opacity:0},{y:0,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 0.25)})
        .to('#c20_d1',{backgroundColor:'#10B981',color:'#070A10',scale:1.1,duration:0.25},${f3(t0 + 1.5)})
        .to('#c20_d2',{backgroundColor:'#10B981',color:'#070A10',scale:1.1,duration:0.25},${f3(t0 + 2.0)})
        .to('#c20_d3',{backgroundColor:'#10B981',color:'#070A10',scale:1.1,duration:0.25},${f3(t0 + 2.5)})
        .to('#c20_d4',{backgroundColor:'#10B981',color:'#070A10',scale:1.1,duration:0.25},${f3(t0 + 3.0)})
        .to('#c20_d5',{backgroundColor:'#FACC15',color:'#070A10',scale:1.16,duration:0.3,ease:'back.out(2)'},${f3(t0 + 3.5)})
        .fromTo('#c20_st',{opacity:0,y:8},{opacity:1,y:0,duration:0.35},${f3(t0 + 3.8)})
        .fromTo('#c20_pay',{y:35,scale:0.86,opacity:0},{y:0,scale:1,opacity:1,duration:0.6,ease:'back.out(1.7)'},${f3(t0 + 4.4)})
        .fromTo('#c20_mul',{y:18,opacity:0},{y:0,opacity:1,duration:0.45},${f3(t0 + 5.9)})`
    };

    // =========================================================================
    // C21 (b25, 4.48s): Emotional Peak — Start Profiting Today, Zero Stock Risk
    // =========================================================================
    case 'c21': return {
      html: `
        <div class="eyebrow-pill gold" id="c21_ey">A DECISÃO ESTÁ NAS SUAS MÃOS</div>
        <h2 class="h1-display" id="c21_h1">COMECE A LUCRAR<br><span class="grad-em">AINDA HOJE</span></h2>
        <div class="final-trio">
          <div class="ft-card" id="c21_f1"><span class="ic-gold">${ICON.bolt}</span><b>Fome de crescer</b></div>
          <div class="ft-card" id="c21_f2"><span class="ic-em">${ICON.shield}</span><b>Sem arriscar dinheiro com estoque</b></div>
          <div class="ft-card" id="c21_f3"><span class="ic-blue">${ICON.phone}</span><b>Tudo pronto no seu celular</b></div>
        </div>`,
      js: `
        .fromTo('#c21_ey',{y:-16,opacity:0},{y:0,opacity:1,duration:0.35},${t0})
        .fromTo('#c21_h1',{scale:0.9,y:24,opacity:0},{scale:1,y:0,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 0.08)})
        .fromTo('#c21_f1',{x:-40,opacity:0},{x:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 0.55)})
        .fromTo('#c21_f2',{x:40,opacity:0},{x:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 1.55)})
        .fromTo('#c21_f3',{y:28,opacity:0},{y:0,opacity:1,duration:0.45,ease:'expo.out'},${f3(t0 + 2.55)})`
    };

    // =========================================================================
    // C22 (b26, 8.57s): Grand Finale CTA — REVENDY + Unlocked Access + Glossy Animated Button
    // =========================================================================
    case 'c22': return {
      html: `
        <div class="outro-wrap">
          <div class="brand-squircle lg" id="c22_logo">
            <img src="assets/ui/logo_revendy_bg.jpg" alt="REVENDY"/>
            <div class="logo-sweep" id="c22_sw"></div>
          </div>
          <div class="brand-giant" id="c22_name">REVENDY</div>
          <div class="unlock-list" id="c22_ul">
            <div><span class="ic-em">${ICON.check}</span>Acesso ao Catálogo Oficial</div>
            <div><span class="ic-em">${ICON.check}</span>Guia Passo a Passo Inicial</div>
            <div><span class="ic-em">${ICON.check}</span>Cadastro 100% Gratuito</div>
          </div>
          <div class="cta-hero-btn" id="c22_btn">
            <div class="cta-shine" id="c22_sh"></div>
            <span>CLIQUE NO BOTÃO ABAIXO</span>
            <span class="cta-ar">${ICON.arrowDown}</span>
          </div>
          <div class="outro-sign" id="c22_sig">Te vejo do lado de dentro!</div>
        </div>`,
      js: `
        .fromTo('#c22_logo',{scale:0.6,opacity:0},{scale:1,opacity:1,duration:0.65,ease:'back.out(1.6)'},${t0})
        .fromTo('#c22_name',{y:20,opacity:0},{y:0,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 0.2)})
        .fromTo('#c22_ul',{y:22,opacity:0},{y:0,opacity:1,duration:0.55,ease:'expo.out'},${f3(t0 + 0.85)})
        .fromTo('#c22_btn',{y:28,scale:0.86,opacity:0},{y:0,scale:1,opacity:1,duration:0.6,ease:'back.out(1.7)'},${f3(t0 + 1.35)})
        .fromTo('#c22_sw',{x:-220},{x:260,duration:1.2,ease:'power2.inOut'},${f3(t0 + 1.0)})
        .fromTo('#c22_sh',{x:-320},{x:560,duration:1.3,ease:'power2.inOut'},${f3(t0 + 2.4)})
        .fromTo('#c22_sh',{x:-320},{x:560,duration:1.3,ease:'power2.inOut'},${f3(t0 + 5.2)})
        .to('#c22_btn',{scale:1.04,duration:0.5,yoyo:true,repeat:3,ease:'sine.inOut'},${f3(t0 + 2.8)})
        .fromTo('#c22_sig',{y:16,opacity:0},{y:0,opacity:1,duration:0.5},${f3(t0 + 4.9)})`
    };
  }
}

// Assemble scenes HTML + smooth overlapping cinematic transitions (0.42s cross-motion, ZERO abrupt flashes!)
let scenesHtml = '';
let scenesJs = '';
const TR = 0.42;

SCENES.forEach((sc, idx) => {
  const built = buildScene(sc);
  const isLight = sc.theme.startsWith('light');
  scenesHtml += `    <section id="${sc.id}" class="scene theme-${sc.theme}" data-start="${sc.start}" data-duration="${sc.dur}">
      <div class="scene-inner" id="${sc.id}_in">
        ${built.html}
      </div>
    </section>\n`;

  // Smooth cinematic entrance per scene type
  let enterFrom = `{opacity:0,scale:0.97}`;
  let enterTo = `{opacity:1,scale:1,duration:${TR},ease:'power2.out'}`;
  if (sc.trans === 'wipe-up') {
    enterFrom = `{opacity:1,clipPath:'inset(100% 0% 0% 0%)'}`;
    enterTo = `{opacity:1,clipPath:'inset(0% 0% 0% 0%)',duration:0.52,ease:'expo.out'}`;
  } else if (sc.trans === 'wipe-right') {
    enterFrom = `{opacity:1,clipPath:'inset(0% 100% 0% 0%)'}`;
    enterTo = `{opacity:1,clipPath:'inset(0% 0% 0% 0%)',duration:0.52,ease:'expo.out'}`;
  } else if (sc.trans === 'iris') {
    enterFrom = `{opacity:1,clipPath:'circle(0% at 50% 45%)'}`;
    enterTo = `{opacity:1,clipPath:'circle(110% at 50% 45%)',duration:0.62,ease:'expo.out'}`;
  } else if (sc.trans === 'slide-left') {
    enterFrom = `{opacity:0,x:80}`;
    enterTo = `{opacity:1,x:0,duration:0.48,ease:'expo.out'}`;
  } else if (sc.trans === 'slide-up') {
    enterFrom = `{opacity:0,y:65}`;
    enterTo = `{opacity:1,y:0,duration:0.48,ease:'expo.out'}`;
  } else if (sc.trans === 'zoom-in') {
    enterFrom = `{opacity:0,scale:1.08}`;
    enterTo = `{opacity:1,scale:1,duration:0.5,ease:'expo.out'}`;
  }

  const zVal = 10 + idx;
  if (idx === 0) {
    scenesJs += `    tl.set('#${sc.id}',{opacity:1,zIndex:${zVal}},0)\n`;
  } else {
    scenesJs += `    tl.set('#${sc.id}',{zIndex:${zVal}},${f3(sc.start - 0.02)})\n`;
    scenesJs += `    tl.fromTo('#${sc.id}',${enterFrom},${enterTo},${sc.start})\n`;
  }

  // Update top HUD chapter pill + dark/light HUD polarity cleanly
  scenesJs += `    tl.call(()=>{ const el=document.getElementById('hudAct'); if(el) el.textContent='${sc.label}'; document.getElementById('topHud').className='top-hud ${isLight ? 'hud-light' : 'hud-dark'}'; }, null, ${sc.start});\n`;

  // Scene internal choreography
  scenesJs += `    tl${built.js};\n`;

  // Hide outgoing scene right after next scene finishes covering it (smooth overlap, zero blank frames!)
  if (idx < SCENES.length - 1) {
    scenesJs += `    tl.set('#${sc.id}',{opacity:0},${f3(sc.end + 0.55)});\n`;
  }
});

// SMART NATURAL SUBTITLES (Clean phrase chunks of 5-7 words — easy to read, ZERO broken 3-word jitter!)
const GOLD_W = new Set(['SEM','ESTOQUE','R$','200','200,00','25','25,00','20','20,00','100','50','BÔNUS','GERENTE','RECRUTADOR','DIAMANTE','HOJE','CLIQUE']);
const EM_W = new Set(['PIX','REVENDY','LUCRO','LUCRAM','COMISSÃO','GRÁTIS','ENTREGA','CELULAR','PRONTOS','ATIVO','CATÁLOGO']);
const cleanKey = (w) => w.replace(/[^A-ZÀ-Ü0-9$]/gi, '').toUpperCase();

let subHtml = '';
let subJs = '';
let subIdx = 0;

TL.beats.forEach((b) => {
  const cleanText = (b.spoken || b.caption)
    .replace(/Ó-Éle-Xis/gi, 'OLX')
    .replace(/Revêndi/gi, 'Revendy');
  const words = cleanText.split(/\s+/).filter(Boolean);
  // Split into natural readable chunks of ~6 words (or 2 balanced chunks if <= 14 words)
  const chunks = [];
  const target = words.length <= 8 ? words.length : Math.ceil(words.length / Math.ceil(words.length / 6.5));
  for (let i = 0; i < words.length; i += target) {
    chunks.push(words.slice(i, i + target));
  }
  // Prevent tiny 1-2 word orphan chunk at end
  if (chunks.length >= 2 && chunks[chunks.length - 1].length <= 2) {
    const orphan = chunks.pop();
    chunks[chunks.length - 1].push(...orphan);
  }

  const totalW = words.length;
  let wCursor = 0;
  const wDur = b.speech_sec / Math.max(1, totalW);

  chunks.forEach((slice, ci) => {
    const cStart = f3(b.start_sec + wCursor * wDur);
    const cEnd = f3(ci === chunks.length - 1 ? b.end_sec : b.start_sec + (wCursor + slice.length) * wDur);
    const spans = slice.map((w, wi) => `<span class="sw" id="sw_${subIdx}_${wi}">${w}</span>`).join(' ');
    subHtml += `      <div class="sub-box" id="sb_${subIdx}">${spans}</div>\n`;
    subJs += `    tl.fromTo('#sb_${subIdx}',{y:10,opacity:0},{y:0,opacity:1,duration:0.16,ease:'power2.out'},${cStart}).to('#sb_${subIdx}',{opacity:0,duration:0.12},${f3(Math.max(cStart + 0.2, cEnd - 0.08))});\n`;

    slice.forEach((w, wi) => {
      const wt = f3(cStart + wi * wDur);
      const ck = cleanKey(w);
      const col = GOLD_W.has(ck) ? '#FACC15' : (EM_W.has(ck) ? '#34D399' : '#FFFFFF');
      subJs += `    tl.to('#sw_${subIdx}_${wi}',{color:'${col}',opacity:1,duration:0.08},${wt});\n`;
    });

    wCursor += slice.length;
    subIdx++;
  });
});

// Deterministic canvas act color schedule
const actTimes = {
  a2: beatWin['b05_scroll'].start,
  a3: beatWin['b13_comm'].start,
  a4: beatWin['b20_scale_intro'].start,
  a5: beatWin['b25_cta1'].start,
};

const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=720, height=1280" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800;900&family=JetBrains+Mono:wght@600;700;800&family=Plus+Jakarta+Sans:ital,wght@0,700;0,800;1,800&family=Playfair+Display:ital,wght@0,600;1,700&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
    :root {
      --bg-dark: #070B14;
      --bg-card: rgba(16, 24, 42, 0.78);
      --blue: #2563EB;
      --eblue: #38BDF8;
      --em: #10B981;
      --em-l: #34D399;
      --purple: #8B5CF6;
      --gold: #FACC15;
      --ink: #0F172A;
      --muted: #64748B;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 720px; height: 1280px; overflow: hidden; background: var(--bg-dark); font-family: 'Plus Jakarta Sans', 'Inter', sans-serif; -webkit-font-smoothing: antialiased; }
    #root { position: relative; width: 720px; height: 1280px; overflow: hidden; background: var(--bg-dark); }

    /* Global Deterministic Ambient Canvas (Particles + Subtle Volumetric Beams) */
    #fxCanvas { position: absolute; inset: 0; width: 720px; height: 1280px; z-index: 60; pointer-events: none; mix-blend-mode: screen; opacity: 0.72; }

    /* Persistent Sleek Top HUD */
    .top-hud { position: absolute; top: 34px; left: 36px; right: 36px; display: flex; align-items: center; justify-content: space-between; z-index: 80; transition: color 0.25s; }
    .hud-brand { display: flex; align-items: center; gap: 10px; padding: 7px 15px 7px 8px; border-radius: 999px; backdrop-filter: blur(12px); }
    .hud-dark .hud-brand { background: rgba(10,16,30,0.72); border: 1px solid rgba(255,255,255,0.14); color: #F8FAFC; }
    .hud-light .hud-brand { background: rgba(255,255,255,0.88); border: 1px solid rgba(15,23,42,0.12); color: #0F172A; box-shadow: 0 6px 20px rgba(15,23,42,0.08); }
    .hud-brand img { width: 26px; height: 26px; border-radius: 8px; }
    .hud-brand .sep-dot { width: 4px; height: 4px; border-radius: 50%; background: var(--em); }
    .hud-brand span { font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 700; letter-spacing: 0.1em; }
    .prog-wrap { width: 168px; height: 6px; border-radius: 99px; overflow: hidden; }
    .hud-dark .prog-wrap { background: rgba(255,255,255,0.16); }
    .hud-light .prog-wrap { background: rgba(15,23,42,0.14); }
    .prog-fill { width: 100%; height: 100%; background: linear-gradient(90deg, #38BDF8, #10B981, #8B5CF6); transform-origin: left; transform: scaleX(0); }

    /* Scene Containers & Themes */
    .scene { position: absolute; inset: 0; opacity: 0; overflow: hidden; }
    .scene-inner { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 106px 40px 236px; text-align: center; gap: 20px; }

    .theme-dark-blue { background: radial-gradient(circle at 20% 15%, #162B52 0%, #070B14 60%), radial-gradient(circle at 85% 80%, rgba(16,185,129,0.18) 0%, transparent 50%); color: #F8FAFC; }
    .theme-dark-brand { background: radial-gradient(circle at 50% 34%, #174178 0%, #070B14 68%); color: #F8FAFC; }
    .theme-dark-emerald { background: radial-gradient(circle at 50% 22%, #0B3A32 0%, #060C12 66%); color: #F8FAFC; }
    .theme-dark-teal { background: radial-gradient(circle at 80% 18%, #0E3A4D 0%, #070B14 65%); color: #F8FAFC; }
    .theme-dark-gold { background: radial-gradient(circle at 50% 22%, #3D2B0B 0%, #080A10 66%); color: #F8FAFC; }
    .theme-dark-purple { background: radial-gradient(circle at 50% 25%, #2D1859 0%, #070A12 68%); color: #F8FAFC; }
    .theme-dark-indigo { background: radial-gradient(circle at 30% 20%, #1E1E54 0%, #070A12 68%); color: #F8FAFC; }
    .theme-light { background: #F5F7FB; background-image: linear-gradient(to right, rgba(15,23,42,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.045) 1px, transparent 1px); background-size: 36px 36px; color: var(--ink); }
    .theme-light-purple { background: #F6F4FF; background-image: radial-gradient(circle at 80% 15%, rgba(139,92,246,0.12) 0%, transparent 45%), linear-gradient(to right, rgba(99,102,241,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(99,102,241,0.05) 1px, transparent 1px); background-size: auto, 36px 36px, 36px 36px; color: var(--ink); }

    /* Shared Typography & Eyebrow Pills */
    .eyebrow-pill { display: inline-flex; align-items: center; gap: 9px; padding: 9px 18px; border-radius: 999px; font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 700; letter-spacing: 0.12em; background: rgba(255,255,255,0.09); border: 1px solid rgba(255,255,255,0.18); color: #E2E8F0; }
    .eyebrow-pill svg { width: 15px; height: 15px; }
    .eyebrow-pill.blue { background: rgba(56,189,248,0.15); border-color: rgba(56,189,248,0.45); color: #7DD3FC; }
    .eyebrow-pill.green { background: rgba(16,185,129,0.16); border-color: rgba(16,185,129,0.48); color: #6EE7B7; }
    .eyebrow-pill.gold { background: rgba(250,204,21,0.16); border-color: rgba(250,204,21,0.5); color: #FDE047; }
    .eyebrow-pill.purple { background: rgba(139,92,246,0.18); border-color: rgba(167,139,250,0.5); color: #DDD6FE; }
    .eyebrow-pill.light-blue { background: rgba(37,99,235,0.1); border-color: rgba(37,99,235,0.28); color: #1D4ED8; }
    .eyebrow-pill.light-purple { background: rgba(124,58,237,0.1); border-color: rgba(124,58,237,0.28); color: #6D28D9; }
    .dot-live { width: 8px; height: 8px; border-radius: 50%; background: var(--em); box-shadow: 0 0 10px var(--em); }

    .h1-display { font-size: 56px; font-weight: 800; line-height: 1.02; letter-spacing: -0.03em; color: #FFFFFF; }
    .h1-display.md { font-size: 46px; }
    .h1-display.sm { font-size: 44px; }
    .h1-display .muted { color: #64748B; font-weight: 700; font-size: 32px; }
    .grad-em { background: linear-gradient(90deg, #34D399, #38BDF8); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .grad-blue { background: linear-gradient(90deg, #60A5FA, #38BDF8); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .grad-gold { background: linear-gradient(90deg, #FDE047, #F59E0B); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .grad-purple { background: linear-gradient(90deg, #C4B5FD, #38BDF8); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }

    .h1-editorial { font-size: 50px; font-weight: 800; line-height: 1.08; letter-spacing: -0.03em; color: #0F172A; }
    .h1-editorial.sm { font-size: 44px; }
    .h1-editorial em { font-family: 'Playfair Display', serif; font-style: italic; font-weight: 700; color: #2563EB; }

    .ic-blue, .ic-em, .ic-gold, .ic-purp { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .ic-blue svg { width: 22px; height: 22px; color: #38BDF8; }
    .ic-em svg { width: 22px; height: 22px; color: #34D399; }
    .ic-gold svg { width: 22px; height: 22px; color: #FACC15; }
    .ic-purp svg { width: 22px; height: 22px; color: #C4B5FD; }

    /* C01: Realistic iPhone Hero */
    .stage-phone-hero { position: relative; width: 620px; height: 560px; display: flex; align-items: center; justify-content: center; perspective: 1200px; margin-top: 8px; }
    .iphone-frame { position: relative; width: 312px; height: 540px; border-radius: 48px; padding: 12px; background: linear-gradient(145deg, #334155, #0F172A 45%, #1E293B); box-shadow: 0 38px 90px rgba(0,0,0,0.75), inset 0 0 0 2px rgba(255,255,255,0.22); overflow: hidden; }
    .iphone-island { position: absolute; top: 22px; left: 50%; transform: translateX(-50%); width: 88px; height: 22px; border-radius: 99px; background: #020617; z-index: 6; }
    .iphone-glare { position: absolute; top: -40px; width: 120px; height: 640px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.16), transparent); transform: skewX(-18deg); z-index: 8; pointer-events: none; }
    .iphone-screen { width: 100%; height: 100%; border-radius: 38px; background: linear-gradient(180deg, #0D172A 0%, #070B14 100%); padding: 54px 18px 18px; display: flex; flex-direction: column; gap: 14px; text-align: left; }
    .app-top { display: flex; align-items: center; gap: 10px; }
    .app-top img { width: 38px; height: 38px; border-radius: 10px; }
    .app-top b { display: block; font-size: 16px; color: #FFFFFF; }
    .app-top span { font-size: 12px; color: #94A3B8; }
    .app-balance { padding: 16px; border-radius: 18px; background: linear-gradient(135deg, rgba(16,185,129,0.2), rgba(56,189,248,0.12)); border: 1px solid rgba(52,211,153,0.35); }
    .app-balance span { display: block; font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #6EE7B7; letter-spacing: 0.1em; }
    .app-balance strong { font-size: 34px; font-weight: 800; color: #FFFFFF; letter-spacing: -0.02em; }
    .app-chart-svg { padding: 8px 4px; border-radius: 14px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.07); }
    .app-mini-notif { display: flex; align-items: center; gap: 8px; padding: 11px 12px; border-radius: 13px; background: rgba(16,185,129,0.14); border: 1px solid rgba(16,185,129,0.35); font-size: 13px; font-weight: 700; color: #ECFDF5; }
    .app-mini-notif svg { width: 16px; height: 16px; }
    .float-chip { position: absolute; display: flex; align-items: center; gap: 10px; padding: 13px 18px; border-radius: 16px; background: rgba(15,23,42,0.88); border: 1.5px solid rgba(255,255,255,0.18); backdrop-filter: blur(12px); box-shadow: 0 20px 44px rgba(0,0,0,0.55); font-size: 16px; color: #FFFFFF; z-index: 12; }
    .float-chip.left { left: 4px; top: 105px; }
    .float-chip.right { right: 4px; top: 235px; }
    .float-chip.bottom { left: 50%; margin-left: -130px; bottom: -14px; width: 260px; justify-content: center; border-color: rgba(250,204,21,0.45); }

    /* C02: Light Editorial Zero Cards */
    .zero-list { width: 100%; display: flex; flex-direction: column; gap: 16px; margin-top: 8px; }
    .zero-card { display: flex; align-items: center; gap: 16px; padding: 20px 22px; border-radius: 22px; background: #FFFFFF; border: 1.5px solid rgba(15,23,42,0.08); box-shadow: 0 14px 34px rgba(15,23,42,0.06); text-align: left; }
    .zero-badge { width: 48px; height: 48px; border-radius: 14px; background: #EFF6FF; color: #2563EB; font-family: 'JetBrains Mono', monospace; font-size: 18px; font-weight: 800; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .zero-badge.em { background: #ECFDF5; color: #059669; }
    .zero-body { flex: 1; }
    .zero-body strong { display: block; font-size: 22px; font-weight: 800; color: #0F172A; }
    .zero-body span { font-size: 15px; color: #475569; font-weight: 600; }
    .zero-tag { padding: 8px 14px; border-radius: 10px; background: #FEF2F2; color: #DC2626; font-family: 'JetBrains Mono', monospace; font-size: 15px; font-weight: 800; }
    .zero-tag.em { background: #ECFDF5; color: #059669; }
    .stamp-pill { display: inline-flex; align-items: center; gap: 10px; padding: 14px 24px; border-radius: 999px; background: #0F172A; color: #FFFFFF; font-family: 'JetBrains Mono', monospace; font-size: 15px; font-weight: 800; letter-spacing: 0.08em; box-shadow: 0 16px 36px rgba(15,23,42,0.22); margin-top: 8px; }
    .stamp-pill.purple { background: #4C1D95; }

    /* C03: Brand Orbital Stage */
    .soft-backdrop { position: absolute; inset: 0; width: 720px; height: 1280px; object-fit: cover; opacity: 0.22; z-index: 0; }
    .backdrop-grad.brand { position: absolute; inset: 0; background: radial-gradient(circle at 50% 40%, rgba(23,65,120,0.68) 0%, rgba(7,11,20,0.96) 72%); z-index: 1; }
    .brand-orbital-wrap { position: relative; width: 320px; height: 320px; display: flex; align-items: center; justify-content: center; z-index: 4; }
    .orbital-svg { position: absolute; inset: -20px; }
    .brand-squircle { position: relative; width: 204px; height: 204px; border-radius: 48px; overflow: hidden; box-shadow: 0 28px 80px rgba(37,99,235,0.65), 0 0 0 3px rgba(255,255,255,0.24); z-index: 5; }
    .brand-squircle.lg { width: 186px; height: 186px; border-radius: 44px; }
    .brand-squircle img { width: 100%; height: 100%; object-fit: cover; }
    .logo-sweep { position: absolute; top: -20px; width: 85px; height: 260px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.52), transparent); transform: skewX(-22deg); }
    .brand-eyebrow { position: relative; z-index: 4; font-family: 'JetBrains Mono', monospace; font-size: 14px; font-weight: 700; letter-spacing: 0.18em; color: #7DD3FC; }
    .brand-giant { position: relative; z-index: 4; font-size: 82px; font-weight: 800; font-style: italic; line-height: 0.92; letter-spacing: -0.02em; color: #FFFFFF; text-shadow: 0 14px 44px rgba(37,99,235,0.65); }
    .pillar-row { position: relative; z-index: 4; display: flex; gap: 14px; width: 100%; margin-top: 10px; }
    .pillar-box { flex: 1; display: flex; align-items: center; gap: 12px; padding: 16px 16px; border-radius: 18px; background: rgba(15,23,42,0.78); border: 1px solid rgba(255,255,255,0.16); text-align: left; }
    .pillar-box b { display: block; font-size: 17px; color: #FFFFFF; }
    .pillar-box small { font-size: 13px; color: #94A3B8; }

    /* C04: 3D Flip Card */
    .flip-stage { width: 580px; height: 500px; perspective: 1400px; margin-top: 10px; }
    .flip-card { position: relative; width: 100%; height: 100%; transform-style: preserve-3d; }
    .flip-face { position: absolute; inset: 0; backface-visibility: hidden; border-radius: 30px; padding: 34px 30px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; }
    .flip-face.front { background: linear-gradient(160deg, #1E293B, #0F172A); border: 1.5px solid rgba(248,113,113,0.35); box-shadow: 0 30px 70px rgba(0,0,0,0.55); }
    .flip-face.back { transform: rotateY(180deg); background: linear-gradient(160deg, #064E3B, #0B192C); border: 2px solid rgba(52,211,153,0.55); box-shadow: 0 30px 80px rgba(16,185,129,0.28); }
    .feed-hdr { display: flex; align-items: center; gap: 10px; font-family: 'JetBrains Mono', monospace; font-size: 14px; font-weight: 700; letter-spacing: 0.12em; color: #FCA5A5; }
    .feed-hdr.good { color: #6EE7B7; }
    .red-dot { width: 10px; height: 10px; border-radius: 50%; background: #EF4444; }
    .green-dot { width: 10px; height: 10px; border-radius: 50%; background: #10B981; box-shadow: 0 0 12px #10B981; }
    .feed-timer { font-family: 'JetBrains Mono', monospace; font-size: 64px; font-weight: 800; color: #CBD5E1; letter-spacing: 0.04em; }
    .profit-big { font-size: 72px; font-weight: 800; color: #34D399; letter-spacing: -0.03em; text-shadow: 0 0 36px rgba(52,211,153,0.4); }
    .feed-sub { font-size: 19px; color: #94A3B8; font-weight: 600; max-width: 440px; }
    .feed-sub.light { color: #D1FAE5; }
    .feed-bars { width: 100%; display: flex; flex-direction: column; gap: 10px; }
    .fskel { height: 16px; border-radius: 8px; background: rgba(255,255,255,0.08); }
    .fskel.lg { width: 88%; } .fskel.md { width: 64%; } .fskel.sm { width: 42%; }
    .mini-steps-preview { display: flex; gap: 12px; width: 100%; }
    .msp { flex: 1; padding: 14px 10px; border-radius: 16px; background: rgba(255,255,255,0.1); border: 1px solid rgba(52,211,153,0.4); }
    .msp b { display: block; font-family: 'JetBrains Mono', monospace; font-size: 20px; color: #FACC15; }
    .msp span { font-size: 14px; font-weight: 700; color: #FFFFFF; }
    .feed-result { width: 100%; padding: 14px; border-radius: 14px; font-size: 18px; font-weight: 800; }
    .feed-result.bad { background: rgba(239,68,68,0.16); color: #FCA5A5; }
    .feed-result.good { background: rgba(16,185,129,0.22); color: #A7F3D0; }

    /* C05, C12, C18: Sleek Brightened UI Device Showcase */
    .step-header { display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .step-num-badge { padding: 8px 20px; border-radius: 999px; background: linear-gradient(90deg, #2563EB, #38BDF8); color: #FFFFFF; font-family: 'JetBrains Mono', monospace; font-size: 15px; font-weight: 800; letter-spacing: 0.14em; }
    .step-num-badge.light { background: #1D4ED8; }
    .device-showcase { width: 620px; border-radius: 22px; overflow: hidden; background: #0E1525; border: 2px solid rgba(56,189,248,0.45); box-shadow: 0 32px 76px rgba(0,0,0,0.7), 0 0 42px rgba(56,189,248,0.18); }
    .device-showcase.gold { border-color: rgba(250,204,21,0.52); box-shadow: 0 32px 76px rgba(0,0,0,0.7), 0 0 44px rgba(250,204,21,0.18); }
    .device-showcase.purple { border-color: rgba(167,139,250,0.55); box-shadow: 0 32px 76px rgba(0,0,0,0.7), 0 0 44px rgba(139,92,246,0.22); }
    .device-chrome { display: flex; align-items: center; gap: 7px; padding: 11px 16px; background: #162036; border-bottom: 1px solid rgba(255,255,255,0.08); }
    .dc { width: 10px; height: 10px; border-radius: 50%; }
    .dc.r { background: #EF4444; } .dc.y { background: #F59E0B; } .dc.g { background: #10B981; }
    .dc-url { margin-left: 10px; font-family: 'JetBrains Mono', monospace; font-size: 13px; color: #94A3B8; }
    .device-img-box { position: relative; overflow: hidden; background: #0B101B; }
    .ui-bright { width: 100%; height: auto; display: block; filter: brightness(1.22) contrast(1.08); }
    .ui-bright-lg { width: 100%; height: auto; display: block; filter: brightness(1.26) contrast(1.1); }
    .focus-ring { position: absolute; top: 96px; left: 22px; width: 186px; height: 220px; border-radius: 14px; border: 3px solid #34D399; box-shadow: 0 0 26px rgba(52,211,153,0.65); pointer-events: none; }
    .ui-cursor { position: absolute; top: 0; left: 0; z-index: 6; filter: drop-shadow(0 6px 10px rgba(0,0,0,0.65)); }
    .kpi-strip { width: 620px; display: flex; align-items: center; justify-content: space-around; padding: 18px 24px; border-radius: 18px; background: rgba(15,23,42,0.82); border: 1px solid rgba(255,255,255,0.14); }
    .kpi-strip b { display: block; font-size: 21px; color: #FFFFFF; }
    .kpi-strip b.em { color: #34D399; }
    .kpi-strip span { font-size: 14px; color: #94A3B8; }
    .kpi-strip .sep { width: 1px; height: 40px; background: rgba(255,255,255,0.14); }

    /* C06: Product Studio + Kit Pronto */
    .studio-pedestal { position: relative; width: 420px; height: 320px; display: flex; align-items: center; justify-content: center; }
    .pedestal-glow { position: absolute; width: 320px; height: 320px; border-radius: 50%; background: radial-gradient(circle, rgba(56,189,248,0.34), rgba(16,185,129,0.12) 55%, transparent 72%); }
    .prod-3d-hero { position: relative; z-index: 3; width: 360px; height: auto; filter: drop-shadow(0 28px 44px rgba(0,0,0,0.68)); }
    .tag-trio { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; max-width: 620px; }
    .t-tag { padding: 11px 18px; border-radius: 12px; background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.18); font-size: 16px; font-weight: 700; color: #F1F5F9; }
    .kit-ready-card { width: 610px; display: flex; align-items: center; justify-content: space-between; padding: 20px 24px; border-radius: 20px; background: linear-gradient(135deg, rgba(16,185,129,0.18), rgba(15,23,42,0.88)); border: 1.5px solid rgba(52,211,153,0.48); text-align: left; }
    .kit-left b { display: block; font-size: 20px; color: #FFFFFF; }
    .kit-left span { font-size: 15px; color: #A7F3D0; }
    .kit-btn { padding: 12px 22px; border-radius: 12px; background: rgba(255,255,255,0.14); color: #FFFFFF; font-family: 'JetBrains Mono', monospace; font-size: 15px; font-weight: 800; }

    /* C07: Light 4-Channel Hub */
    .hub-grid { position: relative; width: 600px; height: 420px; margin-top: 4px; }
    .hub-lines { position: absolute; inset: 0; z-index: 1; }
    .hub-center { position: absolute; top: 50%; left: 50%; margin: -48px 0 0 -48px; width: 96px; height: 96px; border-radius: 26px; overflow: hidden; box-shadow: 0 18px 44px rgba(37,99,235,0.35), 0 0 0 6px #FFFFFF; z-index: 4; }
    .hub-center img { width: 100%; height: 100%; object-fit: cover; }
    .ch-card { position: absolute; width: 224px; padding: 18px; border-radius: 22px; background: #FFFFFF; border: 1.5px solid rgba(15,23,42,0.08); box-shadow: 0 16px 36px rgba(15,23,42,0.08); display: flex; flex-direction: column; align-items: center; gap: 6px; z-index: 5; }
    .ch-card.tl { top: 18px; left: 16px; }
    .ch-card.tr { top: 18px; right: 16px; }
    .ch-card.bl { bottom: 18px; left: 16px; }
    .ch-card.br { bottom: 18px; right: 16px; }
    .ch-ic { width: 46px; height: 46px; border-radius: 14px; display: flex; align-items: center; justify-content: center; color: #FFFFFF; }
    .ch-ic svg { width: 24px; height: 24px; }
    .ch-ic.wa { background: #25D366; }
    .ch-ic.fb { background: #1877F2; }
    .ch-ic.olx { background: #6E0AD6; }
    .ch-ic.ig { background: linear-gradient(135deg, #F58529, #DD2A7B, #8134AF); }
    .ch-card b { font-size: 20px; color: #0F172A; }
    .ch-card span { font-size: 14px; color: #64748B; font-weight: 600; }
    .light-note { font-family: 'JetBrains Mono', monospace; font-size: 14px; font-weight: 700; color: #1D4ED8; background: rgba(37,99,235,0.09); padding: 10px 20px; border-radius: 999px; }

    /* C08: Realistic WhatsApp Chat Mockup */
    .chat-mockup { width: 600px; border-radius: 28px; overflow: hidden; background: #0B141A; border: 1.5px solid rgba(52,211,153,0.35); box-shadow: 0 32px 76px rgba(0,0,0,0.68); text-align: left; }
    .chat-topbar { display: flex; align-items: center; gap: 14px; padding: 18px 22px; background: #1F2C34; border-bottom: 1px solid rgba(255,255,255,0.08); }
    .chat-av { width: 46px; height: 46px; border-radius: 50%; background: linear-gradient(135deg, #10B981, #3B82F6); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 17px; color: #FFFFFF; }
    .chat-topbar b { display: block; font-size: 19px; color: #FFFFFF; }
    .chat-topbar span { font-size: 13px; color: #34D399; font-weight: 600; }
    .chat-body { padding: 24px 22px 26px; display: flex; flex-direction: column; gap: 14px; }
    .bubble { max-width: 84%; padding: 15px 19px; border-radius: 18px; font-size: 19px; line-height: 1.35; font-weight: 600; }
    .bubble.in { align-self: flex-start; background: #202C33; color: #F1F5F9; border-bottom-left-radius: 4px; }
    .bubble.out { align-self: flex-end; background: #005C4B; color: #ECFDF5; border-bottom-right-radius: 4px; }
    .link-card { align-self: flex-end; width: 88%; display: flex; align-items: center; gap: 14px; padding: 15px 18px; border-radius: 16px; background: rgba(56,189,248,0.16); border: 1.5px solid rgba(56,189,248,0.5); }
    .lc-ic { width: 42px; height: 42px; border-radius: 12px; background: #2563EB; display: flex; align-items: center; justify-content: center; color: #FFFFFF; flex-shrink: 0; }
    .lc-ic svg { width: 22px; height: 22px; }
    .link-card b { display: block; font-family: 'JetBrains Mono', monospace; font-size: 16px; color: #FFFFFF; }
    .link-card span { font-size: 13px; color: #BAE6FD; }
    .order-ok { margin-top: 6px; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 16px; border-radius: 14px; background: rgba(16,185,129,0.2); border: 1.5px solid #10B981; color: #6EE7B7; font-size: 17px; }

    /* C09: Logistics Route Pipeline */
    .logistics-box { width: 610px; display: flex; flex-direction: column; align-items: center; gap: 20px; }
    .box-hero-mini img { width: 175px; height: auto; filter: drop-shadow(0 20px 34px rgba(0,0,0,0.6)); }
    .route-track { position: relative; width: 100%; display: flex; flex-direction: column; gap: 16px; padding-left: 16px; }
    .route-line-bg { position: absolute; left: 38px; top: 28px; bottom: 28px; width: 4px; background: rgba(255,255,255,0.14); border-radius: 99px; }
    .route-line-fill { position: absolute; left: 38px; top: 28px; bottom: 28px; width: 4px; background: linear-gradient(180deg, #38BDF8, #10B981); border-radius: 99px; transform-origin: top; }
    .route-stop { position: relative; z-index: 3; display: flex; align-items: center; gap: 18px; }
    .rs-dot { width: 46px; height: 46px; border-radius: 50%; background: #1D4ED8; border: 3px solid #38BDF8; color: #FFFFFF; font-family: 'JetBrains Mono', monospace; font-size: 18px; font-weight: 800; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .rs-dot.em { background: #059669; border-color: #34D399; box-shadow: 0 0 22px rgba(52,211,153,0.55); }
    .rs-card { flex: 1; padding: 18px 22px; border-radius: 18px; background: rgba(15,23,42,0.82); border: 1px solid rgba(255,255,255,0.14); text-align: left; }
    .rs-card.em { background: rgba(6,78,59,0.52); border-color: rgba(52,211,153,0.45); }
    .rs-card b { display: block; font-size: 20px; color: #FFFFFF; }
    .rs-card span { font-size: 15px; color: #CBD5E1; }

    /* C10: Wallet Hero + iOS Pix Cascade */
    .wallet-hero { width: 600px; padding: 26px 28px; border-radius: 26px; background: linear-gradient(135deg, rgba(16,185,129,0.24), rgba(15,23,42,0.9)); border: 1.5px solid rgba(52,211,153,0.5); box-shadow: 0 24px 60px rgba(0,0,0,0.55); }
    .wallet-hero span { display: block; font-family: 'JetBrains Mono', monospace; font-size: 13px; letter-spacing: 0.14em; color: #6EE7B7; margin-bottom: 6px; }
    .wallet-hero strong { font-size: 62px; font-weight: 800; color: #FFFFFF; letter-spacing: -0.03em; }
    .pix-feed { width: 600px; display: flex; flex-direction: column; gap: 14px; }
    .ios-pix { display: flex; align-items: center; gap: 16px; padding: 18px 22px; border-radius: 20px; background: rgba(15,23,42,0.88); border: 1.5px solid rgba(52,211,153,0.38); text-align: left; }
    .pix-ic { width: 46px; height: 46px; border-radius: 14px; background: rgba(16,185,129,0.2); color: #34D399; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .pix-ic svg { width: 26px; height: 26px; }
    .pix-txt { flex: 1; }
    .pix-txt b { display: block; font-size: 19px; color: #FFFFFF; }
    .pix-txt span { font-size: 15px; color: #94A3B8; }
    .pix-val { font-family: 'JetBrains Mono', monospace; font-size: 24px; font-weight: 800; color: #34D399; }

    /* C11: Light Device + Commission Simulator */
    .light-device { width: 610px; border-radius: 20px; overflow: hidden; border: 2px solid rgba(15,23,42,0.12); box-shadow: 0 22px 54px rgba(15,23,42,0.14); background: #0B101B; }
    .comm-calc { width: 610px; padding: 24px; border-radius: 24px; background: #FFFFFF; border: 1.5px solid rgba(37,99,235,0.22); box-shadow: 0 20px 50px rgba(15,23,42,0.08); }
    .cc-top span { display: block; font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 700; color: #2563EB; letter-spacing: 0.1em; }
    .cc-top strong { display: block; font-size: 56px; font-weight: 800; color: #0F172A; letter-spacing: -0.03em; margin: 4px 0 14px; }
    .cc-rows { display: flex; gap: 12px; }
    .cc-r { flex: 1; padding: 14px 10px; border-radius: 16px; background: #F1F5F9; }
    .cc-r.hi { background: #ECFDF5; border: 1.5px solid #10B981; }
    .cc-r span { display: block; font-size: 14px; font-weight: 700; color: #475569; }
    .cc-r b { font-size: 24px; font-weight: 800; color: #0F172A; }
    .cc-r.hi b { color: #059669; }

    /* C12: Gold Callout */
    .gold-callout { width: 620px; display: flex; align-items: center; gap: 16px; padding: 20px 24px; border-radius: 20px; background: linear-gradient(135deg, rgba(250,204,21,0.18), rgba(15,23,42,0.9)); border: 1.5px solid rgba(250,204,21,0.52); text-align: left; }
    .gc-ic { width: 48px; height: 48px; border-radius: 14px; background: rgba(250,204,21,0.22); color: #FACC15; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .gc-ic svg { width: 26px; height: 26px; }
    .gold-callout b { display: block; font-size: 20px; color: #FEF08A; }
    .gold-callout span { font-size: 15px; color: #E2E8F0; }

    /* C13: Progressive 4-Tier Bonus Ladder */
    .ladder-wrap { width: 620px; display: flex; flex-direction: column; gap: 14px; }
    .tier-row { display: flex; align-items: center; gap: 14px; padding: 16px 20px; border-radius: 18px; background: rgba(15,23,42,0.84); border: 1.5px solid rgba(255,255,255,0.12); text-align: left; }
    .tier-row.bronze { border-color: rgba(217,119,6,0.45); }
    .tier-row.silver { border-color: rgba(148,163,184,0.5); }
    .tier-row.gold { border-color: rgba(250,204,21,0.55); }
    .tier-row.diamond { background: linear-gradient(135deg, rgba(37,99,235,0.34), rgba(16,185,129,0.2)); border: 2px solid #38BDF8; box-shadow: 0 14px 40px rgba(56,189,248,0.28); }
    .tr-left { display: flex; align-items: center; gap: 12px; width: 220px; flex-shrink: 0; }
    .tr-medal { font-size: 30px; }
    .tr-left b { display: block; font-size: 17px; color: #FFFFFF; }
    .tr-left small { font-size: 13px; color: #94A3B8; }
    .tr-bar { flex: 1; height: 12px; border-radius: 99px; background: rgba(255,255,255,0.1); overflow: hidden; }
    .tr-fill { width: 100%; height: 100%; border-radius: 99px; transform-origin: left; }
    .bronze .tr-fill { background: linear-gradient(90deg, #B45309, #F59E0B); }
    .silver .tr-fill { background: linear-gradient(90deg, #64748B, #E2E8F0); }
    .gold .tr-fill { background: linear-gradient(90deg, #D97706, #FDE047); }
    .diamond .tr-fill { background: linear-gradient(90deg, #38BDF8, #34D399); }
    .tr-val { width: 108px; text-align: right; font-family: 'JetBrains Mono', monospace; font-size: 22px; font-weight: 800; color: #FFFFFF; flex-shrink: 0; }
    .diamond .tr-val { color: #34D399; font-size: 24px; }
    .diamond-climax { width: 620px; display: flex; align-items: center; gap: 18px; padding: 16px 24px; border-radius: 22px; background: linear-gradient(135deg, rgba(56,189,248,0.22), rgba(16,185,129,0.22)); border: 2px solid rgba(52,211,153,0.6); text-align: left; margin-top: 4px; }
    .diamond-climax img { width: 92px; height: auto; filter: drop-shadow(0 12px 22px rgba(0,0,0,0.45)); }
    .diamond-climax b { display: block; font-size: 28px; font-weight: 800; color: #FFFFFF; }
    .diamond-climax span { font-size: 16px; color: #D1FAE5; font-weight: 600; }

    /* C14: Dual Profile Convergence */
    .dual-grid { width: 100%; display: flex; gap: 18px; margin-top: 8px; }
    .prof-card { flex: 1; padding: 26px 20px; border-radius: 24px; background: #FFFFFF; border: 1.5px solid rgba(15,23,42,0.08); box-shadow: 0 18px 40px rgba(15,23,42,0.07); display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .pc-icon { width: 54px; height: 54px; border-radius: 16px; display: flex; align-items: center; justify-content: center; color: #FFFFFF; }
    .pc-icon svg { width: 28px; height: 28px; }
    .pc-icon.blue { background: linear-gradient(135deg, #2563EB, #38BDF8); }
    .pc-icon.em { background: linear-gradient(135deg, #059669, #34D399); }
    .prof-card b { font-size: 22px; color: #0F172A; }
    .prof-card span { font-size: 15px; color: #475569; line-height: 1.38; font-weight: 600; }
    .merge-svg { margin: -6px 0; }
    .result-banner { width: 100%; padding: 20px; border-radius: 20px; background: linear-gradient(90deg, #1D4ED8, #059669); color: #FFFFFF; font-family: 'JetBrains Mono', monospace; font-size: 20px; font-weight: 800; letter-spacing: 0.08em; box-shadow: 0 18px 42px rgba(37,99,235,0.28); }

    /* C15: Interactive Guided Checklist */
    .checklist-card { width: 610px; padding: 24px; border-radius: 26px; background: rgba(15,23,42,0.86); border: 1.5px solid rgba(52,211,153,0.4); box-shadow: 0 28px 66px rgba(0,0,0,0.6); display: flex; flex-direction: column; gap: 14px; text-align: left; }
    .cl-hdr { display: flex; justify-content: space-between; align-items: center; padding-bottom: 14px; border-bottom: 1px solid rgba(255,255,255,0.1); font-family: 'JetBrains Mono', monospace; font-size: 14px; color: #94A3B8; }
    .cl-hdr b { color: #34D399; }
    .cl-item { display: flex; align-items: center; gap: 16px; padding: 14px 16px; border-radius: 16px; background: rgba(255,255,255,0.05); }
    .cl-chk { width: 38px; height: 38px; border-radius: 12px; background: rgba(16,185,129,0.22); border: 1.5px solid #10B981; color: #34D399; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .cl-chk svg { width: 20px; height: 20px; }
    .cl-item b { display: block; font-size: 19px; color: #FFFFFF; }
    .cl-item small { font-size: 14px; color: #94A3B8; }

    /* C16: Career Portal */
    .portal-ladder { width: 590px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .portal-step { width: 100%; padding: 24px 26px; border-radius: 24px; background: rgba(15,23,42,0.82); border: 1.5px solid rgba(255,255,255,0.16); }
    .portal-step.vip { background: linear-gradient(145deg, rgba(139,92,246,0.34), rgba(15,23,42,0.92)); border: 2px solid #A78BFA; box-shadow: 0 24px 64px rgba(139,92,246,0.35); }
    .vip-crown { width: 52px; height: 52px; border-radius: 16px; background: rgba(250,204,21,0.2); color: #FACC15; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 8px; }
    .vip-crown svg { width: 28px; height: 28px; }
    .ps-tag { display: inline-block; font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 700; letter-spacing: 0.14em; color: #94A3B8; margin-bottom: 6px; }
    .ps-tag.gold { color: #FDE047; }
    .portal-step b { display: block; font-size: 26px; color: #FFFFFF; }
    .portal-step small { display: block; font-size: 16px; color: #CBD5E1; margin-top: 4px; }
    .portal-arrow { display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .portal-arrow span { font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 800; color: #C4B5FD; letter-spacing: 0.12em; }

    /* C17: Animated Team Network Organogram */
    .org-stage { position: relative; width: 600px; height: 390px; }
    .org-svg { position: absolute; inset: 0; }
    .org-leader { position: absolute; top: 44px; left: 50%; margin-left: -68px; width: 136px; height: 136px; border-radius: 34px; background: linear-gradient(145deg, #7C3AED, #2563EB); border: 2.5px solid #DDD6FE; box-shadow: 0 22px 54px rgba(124,58,237,0.55); display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 5; }
    .ld-ic svg { width: 30px; height: 30px; color: #FDE047; }
    .org-leader b { font-size: 22px; color: #FFFFFF; line-height: 1.1; }
    .org-leader small { font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #DDD6FE; letter-spacing: 0.1em; }
    .org-member { position: absolute; bottom: 26px; width: 102px; height: 102px; border-radius: 26px; background: rgba(15,23,42,0.92); border: 2px solid #34D399; box-shadow: 0 14px 32px rgba(16,185,129,0.28); display: flex; flex-direction: column; align-items: center; justify-content: center; z-index: 5; }
    .org-member b { font-size: 24px; color: #34D399; }
    .org-member span { font-size: 13px; color: #CBD5E1; font-weight: 700; }
    .org-member.m1 { left: 59px; } .org-member.m2 { left: 185px; } .org-member.m3 { left: 313px; } .org-member.m4 { left: 439px; }
    .lead-pills { display: flex; gap: 12px; }
    .lp-item { padding: 13px 22px; border-radius: 14px; background: rgba(139,92,246,0.2); border: 1.5px solid rgba(167,139,250,0.5); font-family: 'JetBrains Mono', monospace; font-size: 16px; font-weight: 800; color: #EDE9FE; }

    /* C18: Invite Pill */
    .invite-pill { width: 620px; display: flex; align-items: center; gap: 16px; padding: 20px 24px; border-radius: 20px; background: rgba(139,92,246,0.18); border: 1.5px solid rgba(167,139,250,0.5); text-align: left; }
    .invite-pill b { display: block; font-size: 19px; color: #FFFFFF; }
    .invite-pill span { font-size: 15px; color: #DDD6FE; }

    /* C19: Weekly Bonus 2x2 Grid */
    .weekly-grid { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 6px; }
    .wk-card { padding: 24px 18px; border-radius: 24px; background: #FFFFFF; border: 1.5px solid rgba(124,58,237,0.16); box-shadow: 0 16px 36px rgba(109,40,217,0.08); display: flex; flex-direction: column; align-items: center; gap: 4px; }
    .wk-card.top { background: linear-gradient(145deg, #5B21B6, #2563EB); border-color: #7C3AED; color: #FFFFFF; box-shadow: 0 22px 46px rgba(91,33,182,0.3); }
    .wk-num { font-size: 56px; font-weight: 800; line-height: 1; color: #4C1D95; }
    .wk-card.top .wk-num { color: #FDE047; }
    .wk-card span { font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 800; letter-spacing: 0.1em; color: #64748B; }
    .wk-card.top span { color: #E0E7FF; }
    .wk-badge { margin-top: 8px; padding: 6px 14px; border-radius: 999px; background: #EDE9FE; color: #5B21B6; font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 800; }
    .wk-badge.top { background: rgba(255,255,255,0.2); color: #FFFFFF; }

    /* C20: Vendedor Ativo 5-Sale Meter */
    .active-card { width: 610px; padding: 24px 26px; border-radius: 24px; background: rgba(15,23,42,0.88); border: 1.5px solid rgba(52,211,153,0.4); display: flex; flex-direction: column; gap: 18px; text-align: left; }
    .ac-top { display: flex; align-items: center; gap: 14px; }
    .ac-av { width: 52px; height: 52px; border-radius: 16px; background: linear-gradient(135deg, #8B5CF6, #3B82F6); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 19px; color: #FFFFFF; }
    .ac-top b { display: block; font-size: 20px; color: #FFFFFF; }
    .ac-top span { font-size: 14px; color: #94A3B8; }
    .five-dots { display: flex; justify-content: space-between; gap: 12px; }
    .fdot { flex: 1; height: 64px; border-radius: 16px; background: rgba(255,255,255,0.08); border: 1.5px solid rgba(255,255,255,0.18); display: flex; align-items: center; justify-content: center; font-family: 'JetBrains Mono', monospace; font-size: 24px; font-weight: 800; color: #94A3B8; }
    .ac-status { font-family: 'JetBrains Mono', monospace; font-size: 15px; font-weight: 800; color: #34D399; text-align: center; }
    .instant-payout { width: 610px; display: flex; align-items: center; justify-content: center; gap: 20px; padding: 24px 28px; border-radius: 24px; background: linear-gradient(135deg, rgba(16,185,129,0.28), rgba(56,189,248,0.18)); border: 2px solid #34D399; box-shadow: 0 24px 60px rgba(16,185,129,0.3); text-align: left; }
    .ip-pix { width: 64px; height: 64px; border-radius: 18px; background: #10B981; color: #070A10; display: flex; align-items: center; justify-content: center; }
    .ip-pix svg { width: 38px; height: 38px; }
    .instant-payout span { display: block; font-family: 'JetBrains Mono', monospace; font-size: 13px; color: #A7F3D0; letter-spacing: 0.1em; }
    .instant-payout strong { font-size: 54px; font-weight: 800; color: #FFFFFF; line-height: 1; }
    .mini-multi { display: flex; gap: 10px; }
    .mini-multi span { padding: 10px 18px; border-radius: 999px; background: rgba(255,255,255,0.09); font-family: 'JetBrains Mono', monospace; font-size: 14px; font-weight: 700; color: #E2E8F0; }
    .mini-multi span.hi { background: rgba(250,204,21,0.2); color: #FDE047; border: 1px solid rgba(250,204,21,0.45); }

    /* C21: Final Trio */
    .final-trio { width: 600px; display: flex; flex-direction: column; gap: 16px; margin-top: 12px; }
    .ft-card { display: flex; align-items: center; gap: 16px; padding: 22px 26px; border-radius: 22px; background: rgba(15,23,42,0.82); border: 1.5px solid rgba(255,255,255,0.16); text-align: left; }
    .ft-card b { font-size: 23px; color: #FFFFFF; }

    /* C22: Grand Finale Outro */
    .outro-wrap { display: flex; flex-direction: column; align-items: center; gap: 18px; }
    .unlock-list { width: 520px; display: flex; flex-direction: column; gap: 10px; padding: 18px 24px; border-radius: 20px; background: rgba(15,23,42,0.72); border: 1px solid rgba(255,255,255,0.14); text-align: left; }
    .unlock-list div { display: flex; align-items: center; gap: 12px; font-size: 19px; font-weight: 700; color: #F1F5F9; }
    .cta-hero-btn { position: relative; overflow: hidden; display: inline-flex; align-items: center; gap: 14px; padding: 22px 38px; border-radius: 20px; background: linear-gradient(90deg, #10B981, #059669); color: #05120E; font-size: 24px; font-weight: 900; letter-spacing: 0.02em; box-shadow: 0 22px 54px rgba(16,185,129,0.55); margin-top: 6px; }
    .cta-ar svg { width: 24px; height: 24px; }
    .cta-shine { position: absolute; top: -20px; width: 90px; height: 120px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent); transform: skewX(-22deg); }
    .outro-sign { font-family: 'JetBrains Mono', monospace; font-size: 18px; font-weight: 700; color: #7DD3FC; letter-spacing: 0.06em; margin-top: 4px; }

    /* Clean, Readable Cinema Subtitles (Bottom Safe Zone — natural phrases, zero jitter!) */
    .sub-wrap { position: absolute; bottom: 84px; left: 36px; right: 36px; height: 112px; display: flex; align-items: center; justify-content: center; z-index: 85; pointer-events: none; }
    .sub-box { position: absolute; max-width: 644px; padding: 14px 26px; border-radius: 18px; background: rgba(7,11,20,0.92); border: 1.5px solid rgba(255,255,255,0.2); box-shadow: 0 16px 40px rgba(0,0,0,0.52); text-align: center; line-height: 1.35; letter-spacing: 0.01em; word-spacing: 2px; opacity: 0; }
    .sw { font-family: 'Inter', sans-serif; font-size: 25px; font-weight: 800; color: #CBD5E1; opacity: 0.88; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="720" data-height="1280">
    <canvas id="fxCanvas" width="720" height="1280"></canvas>
    <div id="topHud" class="top-hud hud-dark">
      <div class="hud-brand">
        <img src="assets/ui/logo_revendy_bg.jpg" alt=""/>
        <span>REVENDY</span>
        <span class="sep-dot"></span>
        <span id="hudAct">01 · A OPORTUNIDADE</span>
      </div>
      <div class="prog-wrap"><div class="prog-fill" id="progFill"></div></div>
    </div>

    <audio id="master-audio" src="assets/narration_mix.wav" data-start="0" data-duration="${TOTAL}"></audio>

${scenesHtml}
    <div class="sub-wrap">
${subHtml}    </div>
  </div>
  <script>
    // Deterministic seeded ambient bokeh + light-streak renderer (pure function of tl.time())
    const canvas = document.getElementById('fxCanvas');
    const ctx = canvas.getContext('2d');
    const PARTICLES = Array.from({ length: 34 }, (_, i) => {
      const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      const r1 = s - Math.floor(s);
      const s2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
      const r2 = s2 - Math.floor(s2);
      const s3 = Math.sin(i * 419.2 + 91.1) * 43758.5453;
      const r3 = s3 - Math.floor(s3);
      return { x: r1 * 720, y: r2 * 1280, r: 1.8 + r3 * 4.5, sp: 14 + r2 * 26, ph: r1 * 6.283 };
    });

    function drawAmbient(t) {
      ctx.clearRect(0, 0, 720, 1280);
      // Act-aware palette tint
      let rgb = '56, 189, 248';
      if (t >= ${actTimes.a5}) rgb = '52, 211, 153';
      else if (t >= ${actTimes.a4}) rgb = '167, 139, 250';
      else if (t >= ${actTimes.a3}) rgb = '250, 204, 21';
      else if (t >= ${actTimes.a2}) rgb = '52, 211, 153';

      // Subtle floating bokeh dust
      for (let i = 0; i < PARTICLES.length; i++) {
        const p = PARTICLES[i];
        const py = ((p.y - t * p.sp) % 1320 + 1320) % 1320 - 20;
        const px = p.x + Math.sin(t * 0.7 + p.ph) * 18;
        const alpha = 0.14 + 0.14 * Math.sin(t * 1.4 + p.ph);
        const g = ctx.createRadialGradient(px, py, 0, px, py, p.r * 3.2);
        g.addColorStop(0, 'rgba(' + rgb + ',' + alpha.toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + rgb + ',0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, p.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const tl = gsap.timeline({
      paused: true,
      onUpdate: () => drawAmbient(tl.time())
    });

    tl.to('#progFill', { scaleX: 1, duration: ${TOTAL}, ease: 'none' }, 0);
${scenesJs}
${subJs}
    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = tl;
    tl.seek(0);
    drawAmbient(0);
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(RH, 'index.html'), html);
fs.writeFileSync(path.join(RH, 'hyperframes.json'), JSON.stringify({ name: 'revendy_vsl_pro' }, null, 2));
fs.writeFileSync(path.join(RH, 'meta.json'), JSON.stringify({ name: 'Revendy VSL V2 — Cinema Edition', style_id: 'revendy-cinema-v2', width: 720, height: 1280, fps: 24 }, null, 2));
console.log(`Generated Revendy VSL V2 Cinema Edition: ${SCENES.length} unique macro-scenes (min=${Math.min(...SCENES.map(s=>s.dur))}s, avg=${(TOTAL/SCENES.length).toFixed(2)}s, max=${Math.max(...SCENES.map(s=>s.dur))}s), ${subIdx} natural subtitle phrases, total=${TOTAL}s`);
