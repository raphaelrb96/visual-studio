const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const RH = path.join(ROOT, 'render_hyperframes');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const TOTAL = TL.total_duration_sec;

const scenes = [
  { id: 'b01_hook', mode: 'dark', img: 'case_hero_alpha.png', kpi: 'TRAVANDO?', title: 'SEU PC TÁ ESQUENTANDO?', sub: 'A CULPA PODE SER DO GABINETE' },
  { id: 'b02_problem', mode: 'light', img: 'case_interior_alpha.png', kpi: 'SEM AIRFLOW', title: 'GABINETE FECHADO', sub: 'SUFOCA A PLACA DE VÍDEO' },
  { id: 'b03_hero', mode: 'dark', img: 'case_hero_alpha.png', kpi: 'MULTILASER', title: 'GABINETE GAMER', sub: 'VIDRO TEMPERADO · ESTÚDIO' },
  { id: 'b04_mesh', mode: 'dark', img: 'case_hero_alpha.png', kpi: '3 FANS RUBI', title: 'PAINEL MESH FRONTAL', sub: 'FLUXO DE AR CONTÍNUO' },
  { id: 'b05_interior', mode: 'light', img: 'case_interior_alpha.png', kpi: 'ESPAÇO GPU', title: 'ORGANIZAÇÃO LIMPA', sub: 'FONTE ISOLADA · CABOS OCULTOS' },
  { id: 'b06_manaus', mode: 'dark', img: 'case_hero_alpha.png', kpi: 'MANAUS JÁ', title: 'ESTOQUE REAL', sub: 'ENTREGA IMEDIATA E TODO BRASIL' },
  { id: 'b07_cta', mode: 'cta', img: 'logo.png', kpi: 'INCOMTEC', title: 'PEÇA AGORA', sub: 'GABINETE GAMER MULTILASER' }
];

const beatMap = Object.fromEntries(TL.beats.map(b => [b.id, b]));
let sectionsHtml = '';
let gsapJs = '';

scenes.forEach((sc, idx) => {
  const b = beatMap[sc.id];
  const t0 = idx === 0 ? 0 : +(b.start_sec - 0.08).toFixed(3);
  const t1 = idx === scenes.length - 1 ? TOTAL : +(beatMap[scenes[idx + 1].id].start_sec - 0.08).toFixed(3);
  const dur = +(t1 - t0).toFixed(3);

  const bgClass = sc.mode === 'light' ? 'mode-light' : (sc.mode === 'cta' ? 'mode-cta' : 'mode-dark');
  const isLogo = sc.mode === 'cta';

  sectionsHtml += `
    <section id="s${idx}" class="scene ${bgClass}" data-start="${t0}" data-duration="${dur}" data-track-index="0">
      <div class="bg-grid"></div>
      <div class="hud-kpi" id="k${idx}">${sc.kpi}</div>
      <div class="subject-wrap" id="g${idx}">
        <img src="assets/${sc.img}" class="${isLogo ? 'logo-img' : 'case-img'}" alt="" />
      </div>
      <div class="caption-box" id="c${idx}">
        <div class="cap-title">${sc.title}</div>
        <div class="cap-sub">${sc.sub}</div>
      </div>
    </section>\n`;

  gsapJs += `
    tl.set('#s${idx}', { opacity: 1 }, ${t0})
      .fromTo('#k${idx}', { y: -40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'expo.out' }, ${t0})
      .fromTo('#g${idx}', { scale: ${isLogo ? 0.7 : 0.84}, y: 30, opacity: 0 }, { scale: 1.03, y: 0, opacity: 1, duration: ${Math.min(dur, 1.2).toFixed(2)}, ease: 'expo.out' }, ${t0})
      .fromTo('#c${idx}', { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.38, ease: 'expo.out' }, ${(t0 + 0.08).toFixed(3)})
      .set('#s${idx}', { opacity: 0 }, ${t1});\n`;
});

const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=720, height=1280" />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@700&family=Montserrat:ital,wght@0,900;1,900&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
    :root { --ruby: #C8102E; --ruby-glow: #E01138; --dark: #0E0F0C; --slate: #262522; --light: #F4F2ED; --ink: #141413; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 720px; height: 1280px; overflow: hidden; background: var(--dark); font-family: 'Montserrat', sans-serif; }
    #root { position: relative; width: 720px; height: 1280px; overflow: hidden; }
    .cinema-matte { position: absolute; inset: 18px; border-radius: 28px; border: 2px solid rgba(255,255,255,0.12); pointer-events: none; z-index: 40; }
    .hud-tl { position: absolute; top: 38px; left: 42px; font-family: 'JetBrains Mono', monospace; font-size: 14px; letter-spacing: 0.16em; color: rgba(255,255,255,0.75); z-index: 42; mix-blend-mode: difference; }
    .hud-br { position: absolute; bottom: 38px; right: 42px; font-family: 'JetBrains Mono', monospace; font-size: 16px; letter-spacing: 0.2em; color: var(--ruby-glow); z-index: 42; }

    .scene { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; opacity: 0; overflow: hidden; }
    .mode-dark { background: radial-gradient(circle at 50% 42%, var(--slate) 0%, var(--dark) 72%); color: #F8F9F9; }
    .mode-light { background: radial-gradient(circle at 50% 35%, #FFFFFF 0%, #E5E1D8 100%); color: var(--ink); }
    .mode-cta { background: radial-gradient(circle at 50% 45%, #3A0710 0%, #0A0506 75%); color: #FFFFFF; }

    .bg-grid { position: absolute; inset: 0; background-image: radial-gradient(rgba(200,16,46,0.14) 1.5px, transparent 1.5px); background-size: 28px 28px; opacity: 0.5; z-index: 1; }
    .hud-kpi { position: relative; z-index: 8; padding: 10px 22px; border-radius: 999px; background: var(--ruby); color: #FFF; font-family: 'JetBrains Mono', monospace; font-size: 20px; font-weight: 700; letter-spacing: 0.14em; margin-bottom: 24px; box-shadow: 0 10px 30px rgba(200,16,46,0.4); }
    .subject-wrap { position: relative; z-index: 6; display: flex; align-items: center; justify-content: center; width: 620px; height: 560px; }
    .case-img { width: 540px; height: auto; object-fit: contain; filter: drop-shadow(0 28px 44px rgba(0,0,0,0.65)); }
    .logo-img { width: 320px; height: 320px; object-fit: contain; border-radius: 36px; box-shadow: 0 24px 60px rgba(200,16,46,0.55); }

    .caption-box { position: relative; z-index: 10; text-align: center; padding: 0 44px; margin-top: 24px; }
    .cap-title { font-size: 54px; font-weight: 900; font-style: italic; text-transform: uppercase; line-height: 0.96; letter-spacing: -0.02em; }
    .cap-sub { font-family: 'JetBrains Mono', monospace; font-size: 19px; font-weight: 700; letter-spacing: 0.12em; margin-top: 12px; color: var(--ruby-glow); }
    .mode-light .cap-sub { color: var(--ruby); }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="720" data-height="1280">
    <div class="cinema-matte"></div>
    <div class="hud-tl">INCOMTEC · MANAUS</div>
    <div class="hud-br">&gt;&gt;&gt;</div>
    <audio src="assets/narration_mix.wav" data-start="0" data-duration="${TOTAL}"></audio>
${sectionsHtml}
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${gsapJs}
    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = tl;
    tl.seek(0);
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(RH, 'index.html'), html);
fs.writeFileSync(path.join(RH, 'hyperframes.json'), JSON.stringify({ name: 'gabinete_gamer_multilaser' }, null, 2));
fs.writeFileSync(path.join(RH, 'meta.json'), JSON.stringify({ name: 'Gabinete Gamer Multilaser — Incomtec', style_id: 'tactical-amber-roto-showcase', width: 720, height: 1280, fps: 25 }, null, 2));
console.log('Generated index.html, total:', TOTAL);
