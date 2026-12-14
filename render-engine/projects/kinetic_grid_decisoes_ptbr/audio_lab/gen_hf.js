const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const RH = path.join(ROOT, 'render_hyperframes');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const TOTAL = TL.total_duration_sec;
const B = Object.fromEntries(TL.beats.map(b => [b.id, b]));

// Build word-by-word lyrics timeline
let lyricsHtml = '';
let lyricsJs = '';
TL.beats.forEach((b, bi) => {
  const words = b.spoken.split(/\s+/);
  const wDur = b.speech_sec / words.length;
  const spans = words.map((w, wi) => `<span class="lw" id="lw_${bi}_${wi}">${w}</span>`).join(' ');
  lyricsHtml += `<div class="lyrics-line" id="ll_${bi}">${spans}</div>\n`;
  const tEnd = bi === TL.beats.length - 1 ? TOTAL : TL.beats[bi + 1].start_sec - 0.05;
  lyricsJs += `tl.set('#ll_${bi}', { opacity: 1 }, ${b.start_sec}).set('#ll_${bi}', { opacity: 0 }, ${tEnd.toFixed(3)});\n`;
  words.forEach((_, wi) => {
    const wt = +(b.start_sec + wi * wDur).toFixed(3);
    lyricsJs += `tl.to('#lw_${bi}_${wi}', { color: '#230D9A', scale: 1.1, duration: 0.12, ease: 'back.out(2)' }, ${wt});\n`;
  });
});

const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=720, height=1280" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@600;800;900&family=Playfair+Display:ital,wght@0,600;1,600&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
    :root { --grid: #D9D8D8; --paper: #FCFCFC; --cobalt: #230D9A; --violet: #7D18C2; --amber: #E9A242; --ink: #141416; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 720px; height: 1280px; overflow: hidden; background: var(--paper); font-family: 'Inter', sans-serif; color: var(--ink); }
    #root { position: relative; width: 720px; height: 1280px; overflow: hidden;
      background-color: var(--paper);
      background-image: linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px);
      background-size: 40px 40px; }
    .scene { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; opacity: 0; padding: 48px; }
    .cobalt-card { background: var(--cobalt); color: #FFF; padding: 44px 56px; border-radius: 14px; font-size: 74px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em; box-shadow: 0 24px 50px rgba(35,13,154,0.28); text-align: center; }
    .serif-it { font-family: 'Playfair Display', serif; font-style: italic; font-weight: 600; }
    .sans-bold { font-weight: 900; letter-spacing: -0.03em; }
    .circle-frame { width: 380px; height: 380px; border-radius: 50%; border: 3px dashed #141416; display: flex; align-items: center; justify-content: center; margin: 24px 0; }
    .brain-img { width: 310px; height: auto; filter: drop-shadow(0 18px 28px rgba(0,0,0,0.18)); }
    .target-img { width: 380px; height: auto; filter: drop-shadow(0 22px 34px rgba(0,0,0,0.22)); margin-top: 24px; }
    .counter-num { font-size: 86px; font-weight: 900; color: var(--amber); text-shadow: 0 8px 24px rgba(233,162,66,0.3); }
    .bars-wrap { display: flex; align-items: flex-end; gap: 24px; height: 260px; margin: 24px 0; }
    .bar { width: 64px; border-radius: 8px 8px 0 0; transform-origin: bottom; }
    .tag-dashed { border: 2.5px dashed #141416; padding: 14px 36px; font-size: 36px; font-weight: 800; margin: 8px 0; background: rgba(255,255,255,0.85); }
    .lyrics-wrap { position: absolute; bottom: 84px; left: 40px; right: 40px; min-height: 90px; display: flex; align-items: center; justify-content: center; z-index: 30; }
    .lyrics-line { position: absolute; text-align: center; font-size: 28px; font-weight: 800; line-height: 1.3; color: #787373; opacity: 0; background: rgba(252,252,252,0.9); padding: 12px 20px; border-radius: 14px; box-shadow: 0 8px 24px rgba(0,0,0,0.08); }
    .lw { display: inline-block; margin: 0 3px; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="720" data-height="1280">
    <audio src="assets/narration_mix.wav" data-start="0" data-duration="${TOTAL}"></audio>

    <section id="s0" class="scene" data-start="0" data-duration="${B.b02_bridge.start_sec}">
      <div class="cobalt-card" id="s0c">Você<br/>Sabia?</div>
    </section>

    <section id="s1" class="scene" data-start="${B.b02_bridge.start_sec}" data-duration="${(B.b03_counter.start_sec - B.b02_bridge.start_sec).toFixed(3)}">
      <div style="font-size:62px;text-align:center;line-height:1.08;">
        <div class="sans-bold" style="color:var(--cobalt)">Pesquisas</div>
        <div class="serif-it">mostram que</div>
      </div>
    </section>

    <section id="s2" class="scene" data-start="${B.b03_counter.start_sec}" data-duration="${(B.b04_method.start_sec - B.b03_counter.start_sec).toFixed(3)}">
      <div class="serif-it" style="font-size:44px;">Seu cérebro toma</div>
      <div class="circle-frame"><img src="assets/brain_alpha.png" class="brain-img" alt="" /></div>
      <div class="counter-num">35.000</div>
      <div class="serif-it" style="font-size:38px;">decisões todo dia</div>
    </section>

    <section id="s3" class="scene" data-start="${B.b04_method.start_sec}" data-duration="${(B.b05_chart.start_sec - B.b04_method.start_sec).toFixed(3)}">
      <div class="serif-it" style="font-size:46px;margin-bottom:12px;">Quando você aprende</div>
      <div class="sans-bold" style="font-size:68px;color:var(--violet);text-align:center;line-height:0.95;">MÉTODO<br/>ESTRUTURADO</div>
    </section>

    <section id="s4" class="scene" data-start="${B.b05_chart.start_sec}" data-duration="${(B.b06_cta.start_sec - B.b05_chart.start_sec).toFixed(3)}">
      <div class="bars-wrap">
        <div class="bar" style="height:110px;background:#2E8B99;"></div>
        <div class="bar" style="height:170px;background:var(--cobalt);"></div>
        <div class="bar" style="height:140px;background:var(--violet);"></div>
        <div class="bar" style="height:240px;background:var(--amber);"></div>
      </div>
      <div class="tag-dashed">Mais rápido</div>
      <div class="tag-dashed">Mais preciso</div>
      <div class="tag-dashed">Mais eficaz</div>
    </section>

    <section id="s5" class="scene" data-start="${B.b06_cta.start_sec}" data-duration="${(TOTAL - B.b06_cta.start_sec).toFixed(3)}">
      <div style="font-size:48px;text-align:center;line-height:1.1;">
        <div class="serif-it">Não é sorte, é</div>
        <div class="sans-bold" style="font-size:62px;color:var(--cobalt);">HABILIDADE</div>
      </div>
      <img src="assets/target_alpha.png" class="target-img" alt="" />
    </section>

    <div class="lyrics-wrap">${lyricsHtml}</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.set('#s0',{opacity:1},0).fromTo('#s0c',{scale:0.75,opacity:0},{scale:1,opacity:1,duration:0.4,ease:'back.out(1.7)'},0).set('#s0',{opacity:0},${B.b02_bridge.start_sec});
    tl.set('#s1',{opacity:1},${B.b02_bridge.start_sec}).fromTo('#s1 > div',{x:-60,opacity:0},{x:0,opacity:1,duration:0.35,ease:'expo.out'},${B.b02_bridge.start_sec}).set('#s1',{opacity:0},${B.b03_counter.start_sec});
    tl.set('#s2',{opacity:1},${B.b03_counter.start_sec}).fromTo('#s2 .circle-frame',{scale:0.7,opacity:0},{scale:1,opacity:1,duration:0.45,ease:'back.out(1.5)'},${B.b03_counter.start_sec}).set('#s2',{opacity:0},${B.b04_method.start_sec});
    tl.set('#s3',{opacity:1},${B.b04_method.start_sec}).fromTo('#s3 > div',{y:30,opacity:0},{y:0,opacity:1,duration:0.35,stagger:0.15,ease:'expo.out'},${B.b04_method.start_sec}).set('#s3',{opacity:0},${B.b05_chart.start_sec});
    tl.set('#s4',{opacity:1},${B.b05_chart.start_sec}).fromTo('#s4 .bar',{scaleY:0},{scaleY:1,duration:0.45,stagger:0.1,ease:'expo.out'},${B.b05_chart.start_sec}).fromTo('#s4 .tag-dashed',{x:-40,opacity:0},{x:0,opacity:1,duration:0.3,stagger:0.15,ease:'back.out(1.5)'},${B.b05_chart.start_sec + 0.3}).set('#s4',{opacity:0},${B.b06_cta.start_sec});
    tl.set('#s5',{opacity:1},${B.b06_cta.start_sec}).fromTo('#s5 .target-img',{scale:0.65,opacity:0},{scale:1,opacity:1,duration:0.5,ease:'back.out(1.6)'},${B.b06_cta.start_sec});
    ${lyricsJs}
    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = tl;
    tl.seek(0);
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(RH, 'index.html'), html);
fs.writeFileSync(path.join(RH, 'hyperframes.json'), JSON.stringify({ name: 'kinetic_grid_decisoes_ptbr' }, null, 2));
fs.writeFileSync(path.join(RH, 'meta.json'), JSON.stringify({ name: '35 Mil Decisões por Dia (PT-BR)', style_id: 'kinetic-grid-editorial-explainer', width: 720, height: 1280, fps: 30 }, null, 2));
console.log('Generated index.html, total:', TOTAL);
