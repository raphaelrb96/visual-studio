const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const RH = path.join(ROOT, 'render_hyperframes');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const TOTAL = TL.total_duration_sec;
const B = Object.fromEntries(TL.beats.map(b => [b.id, b]));

// Chunked 2-4 word immersive lyrics in Safe Zone (bottom: 260px)
let lyricsHtml = '';
let lyricsJs = '';
let chunkIdx = 0;

TL.beats.forEach((b) => {
  const words = b.spoken.split(/\s+/);
  const wDur = b.speech_sec / words.length;
  for (let i = 0; i < words.length; i += 3) {
    const slice = words.slice(i, i + 3);
    const cStart = +(b.start_sec + i * wDur).toFixed(3);
    const cEnd = +(b.start_sec + (i + slice.length) * wDur + 0.08).toFixed(3);
    const spans = slice.map((w, wi) => `<span class="lw" id="lw_${chunkIdx}_${wi}">${w}</span>`).join(' ');
    lyricsHtml += `<div class="lyrics-pill" id="lp_${chunkIdx}">${spans}</div>\n`;
    lyricsJs += `tl.fromTo('#lp_${chunkIdx}', { y: 18, scale: 0.92, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.14, ease: 'back.out(1.8)' }, ${cStart}).set('#lp_${chunkIdx}', { opacity: 0 }, ${cEnd});\n`;
    slice.forEach((_, wi) => {
      const wt = +(cStart + wi * wDur).toFixed(3);
      lyricsJs += `tl.to('#lw_${chunkIdx}_${wi}', { color: '#E9A242', scale: 1.16, duration: 0.10, ease: 'back.out(2)' }, ${wt});\n`;
    });
    chunkIdx++;
  }
});

const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=720, height=1280" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@700;800;900&family=Playfair+Display:ital,wght@0,600;1,600&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
    :root { --paper: #FCFCFC; --cobalt: #230D9A; --violet: #7D18C2; --amber: #E9A242; --ink: #141416; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 720px; height: 1280px; overflow: hidden; background: var(--paper); font-family: 'Inter', sans-serif; color: var(--ink); }
    #root { position: relative; width: 720px; height: 1280px; overflow: hidden; background: var(--paper); }
    .broll-grid { position: absolute; inset: -80px; background-image: linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,0,0,0.06) 1px, transparent 1px); background-size: 40px 40px; z-index: 1; }
    .broll-orb { position: absolute; border-radius: 50%; filter: blur(60px); opacity: 0.16; z-index: 2; }
    .scene { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; opacity: 0; padding: 48px 48px 220px; z-index: 6; }
    .cobalt-card { background: var(--cobalt); color: #FFF; padding: 44px 56px; border-radius: 16px; font-size: 74px; font-weight: 900; line-height: 0.96; letter-spacing: -0.03em; box-shadow: 0 24px 50px rgba(35,13,154,0.28); text-align: center; }
    .serif-it { font-family: 'Playfair Display', serif; font-style: italic; font-weight: 600; }
    .sans-bold { font-weight: 900; letter-spacing: -0.03em; }
    .circle-frame { width: 350px; height: 350px; border-radius: 50%; border: 3px dashed #141416; display: flex; align-items: center; justify-content: center; margin: 18px 0; }
    .brain-img { width: 290px; height: auto; filter: drop-shadow(0 18px 28px rgba(0,0,0,0.18)); }
    .target-img { width: 340px; height: auto; filter: drop-shadow(0 22px 34px rgba(0,0,0,0.22)); margin-top: 20px; }
    .counter-num { font-size: 82px; font-weight: 900; color: var(--amber); text-shadow: 0 8px 24px rgba(233,162,66,0.3); }
    .bars-wrap { display: flex; align-items: flex-end; gap: 24px; height: 220px; margin: 18px 0; }
    .bar { width: 64px; border-radius: 8px 8px 0 0; transform-origin: bottom; }
    .tag-dashed { border: 2.5px dashed #141416; padding: 12px 32px; font-size: 32px; font-weight: 800; margin: 6px 0; background: rgba(255,255,255,0.9); }

    /* Immersive Safe-Zone Lyrics (bottom: 260px, clear of Reels/TikTok/Shorts UI) */
    .lyrics-wrap { position: absolute; bottom: 260px; left: 48px; right: 48px; height: 80px; display: flex; align-items: center; justify-content: center; z-index: 35; pointer-events: none; }
    .lyrics-pill { position: absolute; text-align: center; font-size: 32px; font-weight: 900; text-transform: uppercase; letter-spacing: -0.01em; color: #FFFFFF; background: rgba(20,20,22,0.92); padding: 14px 26px; border-radius: 16px; border: 2px solid rgba(233,162,66,0.45); box-shadow: 0 14px 34px rgba(0,0,0,0.28); opacity: 0; white-space: nowrap; }
    .lw { display: inline-block; margin: 0 4px; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="720" data-height="1280">
    <div class="broll-grid" id="bgGrid"></div>
    <div class="broll-orb" style="width:420px;height:420px;background:var(--cobalt);top:-80px;left:-100px;"></div>
    <div class="broll-orb" style="width:380px;height:380px;background:var(--amber);bottom:200px;right:-100px;"></div>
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
      <div class="serif-it" style="font-size:42px;">Seu cérebro toma</div>
      <div class="circle-frame" id="s2c"><img src="assets/brain_alpha.png" class="brain-img" alt="" /></div>
      <div class="counter-num">35.000</div>
      <div class="serif-it" style="font-size:36px;">decisões todo dia</div>
    </section>

    <section id="s3" class="scene" data-start="${B.b04_method.start_sec}" data-duration="${(B.b05_chart.start_sec - B.b04_method.start_sec).toFixed(3)}">
      <div class="serif-it" style="font-size:44px;margin-bottom:12px;">Quando você aprende</div>
      <div class="sans-bold" style="font-size:66px;color:var(--violet);text-align:center;line-height:0.95;">MÉTODO<br/>ESTRUTURADO</div>
    </section>

    <section id="s4" class="scene" data-start="${B.b05_chart.start_sec}" data-duration="${(B.b06_cta.start_sec - B.b05_chart.start_sec).toFixed(3)}">
      <div class="bars-wrap">
        <div class="bar" style="height:100px;background:#2E8B99;"></div>
        <div class="bar" style="height:160px;background:var(--cobalt);"></div>
        <div class="bar" style="height:130px;background:var(--violet);"></div>
        <div class="bar" style="height:210px;background:var(--amber);"></div>
      </div>
      <div class="tag-dashed">Mais rápido</div>
      <div class="tag-dashed">Mais preciso</div>
      <div class="tag-dashed">Mais eficaz</div>
    </section>

    <section id="s5" class="scene" data-start="${B.b06_cta.start_sec}" data-duration="${(TOTAL - B.b06_cta.start_sec).toFixed(3)}">
      <div style="font-size:46px;text-align:center;line-height:1.1;">
        <div class="serif-it">Não é sorte, é</div>
        <div class="sans-bold" style="font-size:60px;color:var(--cobalt);">HABILIDADE</div>
      </div>
      <img src="assets/target_alpha.png" class="target-img" id="s5t" alt="" />
    </section>

    <div class="lyrics-wrap">${lyricsHtml}</div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.to('#bgGrid', { x: 40, y: 40, duration: ${TOTAL}, ease: 'none' }, 0);
    tl.set('#s0',{opacity:1},0).fromTo('#s0c',{scale:0.7,opacity:0},{scale:1,opacity:1,duration:0.38,ease:'back.out(1.7)'},0).set('#s0',{opacity:0},${B.b02_bridge.start_sec});
    tl.set('#s1',{opacity:1},${B.b02_bridge.start_sec}).fromTo('#s1 > div',{x:-80,opacity:0},{x:0,opacity:1,duration:0.32,ease:'expo.out'},${B.b02_bridge.start_sec}).set('#s1',{opacity:0},${B.b03_counter.start_sec});
    tl.set('#s2',{opacity:1},${B.b03_counter.start_sec}).fromTo('#s2c',{scale:0.7,rotation:-8,opacity:0},{scale:1,rotation:0,opacity:1,duration:0.45,ease:'back.out(1.5)'},${B.b03_counter.start_sec}).set('#s2',{opacity:0},${B.b04_method.start_sec});
    tl.set('#s3',{opacity:1},${B.b04_method.start_sec}).fromTo('#s3 > div',{y:35,opacity:0},{y:0,opacity:1,duration:0.35,stagger:0.15,ease:'expo.out'},${B.b04_method.start_sec}).set('#s3',{opacity:0},${B.b05_chart.start_sec});
    tl.set('#s4',{opacity:1},${B.b05_chart.start_sec}).fromTo('#s4 .bar',{scaleY:0},{scaleY:1,duration:0.4,stagger:0.08,ease:'expo.out'},${B.b05_chart.start_sec}).fromTo('#s4 .tag-dashed',{x:-40,opacity:0},{x:0,opacity:1,duration:0.28,stagger:0.12,ease:'back.out(1.5)'},${B.b05_chart.start_sec + 0.25}).set('#s4',{opacity:0},${B.b06_cta.start_sec});
    tl.set('#s5',{opacity:1},${B.b06_cta.start_sec}).fromTo('#s5t',{scale:0.65,rotation:-6,opacity:0},{scale:1,rotation:0,opacity:1,duration:0.48,ease:'back.out(1.6)'},${B.b06_cta.start_sec});
    ${lyricsJs}
    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = tl;
    tl.seek(0);
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(RH, 'index.html'), html);
console.log('Generated upgraded index.html, chunks:', chunkIdx);
