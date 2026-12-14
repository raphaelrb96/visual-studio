const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const RH = path.join(ROOT, 'render_hyperframes');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const TOTAL = TL.total_duration_sec;

let scenesHtml = '';
let scenesJs = '';
let lyricsHtml = '';
let lyricsJs = '';
let chunkIdx = 0;

TL.beats.forEach((b, idx) => {
  const t0 = idx === 0 ? 0 : +(b.start_sec - 0.1).toFixed(3);
  const t1 = idx === TL.beats.length - 1 ? TOTAL : +(TL.beats[idx + 1].start_sec - 0.1).toFixed(3);
  const dur = +(t1 - t0).toFixed(3);
  const mode = idx % 3 === 1 ? 'mode-paper' : (idx % 3 === 2 ? 'mode-grid' : 'mode-dark');
  const isThree = b.id === 'b07_threejs';
  const img = idx % 2 === 0 ? 'mouse_alpha.png' : 'brain_alpha.png';

  scenesHtml += `
    <section id="s${idx}" class="scene ${mode}" data-start="${t0}" data-duration="${dur}">
      <div class="chap-badge">CAPÍTULO ${String(idx + 1).padStart(2, '0')} / 15</div>
      <div class="chap-title" id="t${idx}">${b.title}</div>
      <div class="chap-sub" id="u${idx}">${b.sub}</div>
      ${isThree ? '<canvas id="threeCanvas" width="420" height="420"></canvas>' : `<img src="assets/${img}" class="cutout" id="c${idx}" alt="" />`}
    </section>\n`;

  scenesJs += `
    tl.set('#s${idx}', { opacity: 1 }, ${t0})
      .fromTo('#t${idx}', { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'expo.out' }, ${t0})
      .fromTo('#u${idx}', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'expo.out' }, ${(t0 + 0.1).toFixed(3)})
      ${!isThree ? `.fromTo('#c${idx}', { scale: 0.78, rotation: -6, opacity: 0 }, { scale: 1.02, rotation: 2, opacity: 1, duration: 0.65, ease: 'back.out(1.4)' }, ${t0})` : ''}
      .set('#s${idx}', { opacity: 0 }, ${t1});\n`;

  const words = b.spoken.split(/\s+/);
  const wDur = b.speech_sec / words.length;
  for (let i = 0; i < words.length; i += 3) {
    const slice = words.slice(i, i + 3);
    const cStart = +(b.start_sec + i * wDur).toFixed(3);
    const cEnd = +(b.start_sec + (i + slice.length) * wDur + 0.08).toFixed(3);
    const spans = slice.map((w, wi) => `<span class="lw" id="lw_${chunkIdx}_${wi}">${w}</span>`).join(' ');
    lyricsHtml += `<div class="lyrics-pill" id="lp_${chunkIdx}">${spans}</div>\n`;
    lyricsJs += `tl.fromTo('#lp_${chunkIdx}', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.12 }, ${cStart}).set('#lp_${chunkIdx}', { opacity: 0 }, ${cEnd});\n`;
    slice.forEach((_, wi) => {
      lyricsJs += `tl.to('#lw_${chunkIdx}_${wi}', { color: '#E6A336', scale: 1.15, duration: 0.1 }, ${+(cStart + wi * wDur).toFixed(3)});\n`;
    });
    chunkIdx++;
  }
});

const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=720, height=1280" />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@700&family=Montserrat:ital,wght@0,900;1,900&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script>
  <style>
    :root { --accent: #E6A336; --dark: #0F1415; --paper: #ECEBE9; --grid: #FCFCFC; --ink: #141416; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 720px; height: 1280px; overflow: hidden; background: var(--dark); font-family: 'Montserrat', sans-serif; }
    #root { position: relative; width: 720px; height: 1280px; overflow: hidden; }
    .bg-grid { position: absolute; inset: -80px; background-image: linear-gradient(to right, rgba(230,163,54,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(230,163,54,0.08) 1px, transparent 1px); background-size: 40px 40px; z-index: 2; pointer-events: none; }
    .cinema-matte { position: absolute; inset: 18px; border-radius: 28px; border: 2px solid rgba(255,255,255,0.12); pointer-events: none; z-index: 40; }
    .scene { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: flex-start; padding: 110px 44px 260px; opacity: 0; z-index: 6; text-align: center; }
    .mode-dark { background: radial-gradient(circle at 50% 42%, #1D2527 0%, #0F1415 72%); color: #F8F9F9; }
    .mode-paper { background: radial-gradient(circle at 30% 25%, #F4F3F0 0%, #E6E4DF 100%); color: var(--ink); }
    .mode-grid { background: #FCFCFC; color: var(--ink); }
    .chap-badge { font-family: 'JetBrains Mono', monospace; font-size: 16px; letter-spacing: 0.16em; padding: 8px 18px; border-radius: 999px; background: var(--accent); color: #141416; font-weight: 700; margin-bottom: 24px; }
    .chap-title { font-size: 62px; font-weight: 900; font-style: italic; text-transform: uppercase; line-height: 0.94; letter-spacing: -0.02em; }
    .chap-sub { font-family: 'JetBrains Mono', monospace; font-size: 18px; letter-spacing: 0.14em; margin-top: 12px; color: var(--accent); }
    .mode-paper .chap-sub, .mode-grid .chap-sub { color: #230D9A; }
    .cutout { width: 380px; height: auto; margin-top: 48px; filter: drop-shadow(0 28px 44px rgba(0,0,0,0.45)); }
    #threeCanvas { margin-top: 36px; }
    .lyrics-wrap { position: absolute; bottom: 250px; left: 40px; right: 40px; height: 80px; display: flex; align-items: center; justify-content: center; z-index: 35; pointer-events: none; }
    .lyrics-pill { position: absolute; text-align: center; font-size: 28px; font-weight: 900; text-transform: uppercase; color: #FFF; background: rgba(20,20,22,0.92); padding: 12px 24px; border-radius: 14px; border: 2px solid rgba(230,163,54,0.45); opacity: 0; white-space: nowrap; }
    .lw { display: inline-block; margin: 0 4px; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="720" data-height="1280">
    <div class="bg-grid" id="bgGrid"></div>
    <div class="cinema-matte"></div>
    <audio src="assets/narration_mix.wav" data-start="0" data-duration="${TOTAL}"></audio>
${scenesHtml}
    <div class="lyrics-wrap">${lyricsHtml}</div>
  </div>
  <script>
    // Three.js 3D TorusKnot
    const canvas = document.getElementById('threeCanvas');
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    const scene3 = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    cam.position.z = 4.2;
    const mesh = new THREE.Mesh(new THREE.TorusKnotGeometry(1.0, 0.32, 100, 16), new THREE.MeshStandardMaterial({ color: 0xE6A336, wireframe: true }));
    scene3.add(mesh);
    const light = new THREE.DirectionalLight(0xffffff, 2); light.position.set(2, 3, 4); scene3.add(light);

    const tl = gsap.timeline({ paused: true, onUpdate: () => {
      const t = tl.time();
      mesh.rotation.x = t * 0.8;
      mesh.rotation.y = t * 1.1;
      renderer.render(scene3, cam);
    }});
    tl.to('#bgGrid', { x: 40, y: 40, duration: ${TOTAL}, ease: 'none' }, 0);
${scenesJs}
${lyricsJs}
    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = tl;
    tl.seek(0);
  </script>
</body>
</html>`;

fs.writeFileSync(path.join(RH, 'index.html'), html);
fs.writeFileSync(path.join(RH, 'hyperframes.json'), JSON.stringify({ name: 'motion_studio_masterclass_250s' }, null, 2));
fs.writeFileSync(path.join(RH, 'meta.json'), JSON.stringify({ name: 'Motion Studio Masterclass (250s)', style_id: 'industrial-kinetic-collage', width: 720, height: 1280, fps: 24 }, null, 2));
console.log('Generated index.html, total:', TOTAL, 'chunks:', chunkIdx);
