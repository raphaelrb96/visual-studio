/**
 * studio/render_compiler.js
 * Compiles Style Pack (tokens + motion + logic) + Project Variables into
 * runnable HyperFrames (Apache 2.0), Remotion, or FFmpeg render bundles.
 */
const fs = require('fs');
const path = require('path');

function escHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function buildHyperFramesIndustrial(project, style) {
  const v = project.variables || {};
  const accent = v.accent_override || style?.tokens?.colors?.accent?.hero?.hex || '#E6A336';
  const bgDark = v.surface_dark_override || style?.tokens?.colors?.surface?.primary_dark?.hex || '#0F1415';
  const brand = escHtml(v.brand_name || 'SYNAPSE');
  const metric1 = escHtml(v.metric_primary || '1200 OPS/S');
  const flashKw = escHtml(v.flash_keyword || 'AUTONOMO');
  const floatKw = escHtml(v.float_keyword || 'SEM CODIGO');
  const metric2 = escHtml(v.metric_secondary || '99.9% SLA');
  const hero1 = escHtml(v.hero_title_line1 || 'SYNAPSE');
  const hero2 = escHtml(v.hero_title_line2 || 'ENGINE');
  const hud = escHtml(v.hud_code || '09/2026');
  const parts = Array.isArray(v.exploded_parts) && v.exploded_parts.length
    ? v.exploded_parts.slice(0, 4).map((p) => escHtml(String(p).split(/[\\/]/).pop().replace(/\.[^.]+$/, '').toUpperCase()))
    : ['CORE', 'NEURAL', 'VISION', 'RENDER'];
  const customImg = v.subject_image_data_url || '';

  const subjectMarkup = customImg
    ? `<img src="${customImg}" class="hero-img" alt="subject" />`
    : `<div class="hero-object">
         <div class="obj-cap"></div>
         <div class="obj-core"><span>${brand}</span></div>
         <div class="obj-base"></div>
       </div>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=720, height=1280" />
  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=JetBrains+Mono:wght@600&family=Montserrat:ital,wght@0,900;1,900&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
    :root { --bg: ${bgDark}; --accent: ${accent}; --paper: #ECEBE9; --ink: #201F1D; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 720px; height: 1280px; overflow: hidden; background: var(--bg); font-family: 'Montserrat', sans-serif; }
    #root { position: relative; width: 720px; height: 1280px; overflow: hidden; }
    .scene { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; opacity: 0; overflow: hidden; }
    .hud-frame { position: absolute; inset: 22px; border-radius: 28px; border: 2px solid rgba(255,255,255,0.12); pointer-events: none; z-index: 40; }
    .hud-tl { position: absolute; top: 38px; left: 42px; font-family: 'JetBrains Mono', monospace; font-size: 16px; letter-spacing: 0.16em; color: rgba(255,255,255,0.72); z-index: 41; }
    .hud-br { position: absolute; bottom: 38px; right: 42px; font-family: 'JetBrains Mono', monospace; font-size: 18px; letter-spacing: 0.2em; color: var(--accent); z-index: 41; }
    .studio-bokeh { position: absolute; top: 240px; left: 50%; transform: translateX(-50%); width: 320px; height: 20px; border-radius: 99px; background: rgba(255,255,255,0.75); filter: blur(12px); opacity: 0.55; }

    .type-stack { display: flex; flex-direction: column; align-items: center; line-height: 0.88; font-size: 102px; font-weight: 900; font-style: italic; text-transform: uppercase; text-align: center; }
    .solid { color: #FFFFFF; }
    .outline { color: transparent; -webkit-text-stroke: 2.2px rgba(255,255,255,0.8); }
    .layer-back { position: relative; z-index: 2; }
    .layer-subject { position: absolute; z-index: 5; display: grid; place-items: center; }
    .layer-front { position: absolute; z-index: 8; pointer-events: none; }

    .hero-img { max-width: 440px; max-height: 680px; object-fit: contain; filter: drop-shadow(0 30px 45px rgba(0,0,0,0.65)); }
    .hero-object { width: 220px; height: 480px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; filter: drop-shadow(0 36px 50px rgba(0,0,0,0.72)); }
    .obj-cap { width: 140px; height: 96px; border-radius: 30px 30px 14px 14px; background: linear-gradient(135deg, #d7dce0, #6f777d); border: 2px solid rgba(255,255,255,0.35); }
    .obj-core { width: 210px; height: 220px; border-radius: 32px; background: linear-gradient(155deg, var(--accent) 0%, #23282d 68%); border: 2px solid rgba(255,255,255,0.22); display: grid; place-items: center; color: #fff; font-family: 'JetBrains Mono', monospace; font-size: 18px; letter-spacing: 0.14em; }
    .obj-base { width: 170px; height: 110px; border-radius: 20px; background: linear-gradient(180deg, #1d2328, #0c0f12); border-top: 6px solid var(--accent); }

    .saber { position: absolute; width: 620px; height: 12px; border-radius: 99px; background: linear-gradient(90deg, transparent, #fff, var(--accent), transparent); box-shadow: 0 0 36px var(--accent), 0 0 70px var(--accent); transform: rotate(-32deg); z-index: 9; }
    .glitch-bar { position: absolute; left: 0; right: 0; height: 26px; background: #FFFFFF; opacity: 0; z-index: 15; }

    /* Beat 3: Invert */
    #s3 { background: #E4E5E5; }
    #s3 .hero-object { filter: invert(1) hue-rotate(180deg); }
    #s3 .flash-word { position: absolute; z-index: 12; font-size: 92px; font-weight: 900; font-style: italic; color: #0F1010; text-transform: uppercase; letter-spacing: -0.02em; }

    /* Beat 4: Brutalist Paper Collage */
    #s4 { background: var(--paper); color: var(--ink); }
    .mark-x { position: absolute; top: 90px; left: 60px; font-size: 56px; font-weight: 900; color: var(--ink); }
    .mark-stripes { position: absolute; bottom: 86px; left: 56px; font-family: 'JetBrains Mono', monospace; font-size: 28px; font-weight: 900; letter-spacing: 2px; }
    .mark-chevrons { position: absolute; bottom: 86px; right: 56px; font-family: 'JetBrains Mono', monospace; font-size: 28px; font-weight: 900; color: var(--accent); }
    .part-card { position: absolute; padding: 22px 30px; border-radius: 16px; background: #201F1D; color: #fff; font-family: 'JetBrains Mono', monospace; font-size: 22px; font-weight: 600; border-left: 8px solid var(--accent); box-shadow: 8px 14px 24px rgba(0,0,0,0.24); }

    /* Beat 5: Outro */
    #s5 { background: #020201; }
    .outro-wrap { display: flex; flex-direction: column; align-items: center; justify-content: space-between; height: 860px; width: 100%; }
    .outro-word { font-family: 'Bebas Neue', sans-serif; font-size: 196px; line-height: 0.85; color: var(--accent); letter-spacing: 0.03em; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="6" data-width="720" data-height="1280">
    <div class="hud-frame"></div>
    <div class="hud-tl">${hud}</div>
    <div class="hud-br">>>>></div>

    <!-- S1: Roto Text-Behind + Outline-In-Front Sandwich -->
    <section id="s1" class="scene clip" data-start="0" data-duration="1.5" data-track-index="0">
      <div class="studio-bokeh"></div>
      <div class="type-stack layer-back" id="s1Back">
        <span class="outline">${brand}</span>
        <span class="solid">${brand}</span>
        <span class="outline">${brand}</span>
      </div>
      <div class="layer-subject" id="s1Sub">${subjectMarkup}</div>
      <div class="type-stack layer-front" id="s1Front">
        <span class="outline">${brand}</span>
        <span class="outline" style="opacity:0.45">${brand}</span>
        <span class="outline">${brand}</span>
      </div>
      <div class="saber" id="s1Saber"></div>
    </section>

    <!-- S2: Metric Scale Slam + White Glitch Bars -->
    <section id="s2" class="scene clip" data-start="1.5" data-duration="1.1" data-track-index="0">
      <div class="studio-bokeh"></div>
      <div class="layer-subject" style="opacity:0.55;transform:scale(1.25)">${subjectMarkup}</div>
      <div class="type-stack" id="s2Metric" style="z-index:10;font-size:94px;"><span class="solid">${metric1}</span></div>
      <div class="glitch-bar" id="g1" style="top:42%"></div>
      <div class="glitch-bar" id="g2" style="top:58%;height:14px"></div>
    </section>

    <!-- S3: 4-Frame RGB Invert Impact Flash -->
    <section id="s3" class="scene clip" data-start="2.6" data-duration="0.22" data-track-index="0">
      <div class="layer-subject">${subjectMarkup}</div>
      <div class="flash-word">${flashKw}</div>
    </section>

    <!-- S4: Brutalist Paper Collage Exploded Cutout -->
    <section id="s4" class="scene clip" data-start="2.82" data-duration="1.48" data-track-index="0">
      <div class="mark-x">×</div>
      <div class="mark-stripes">////////////</div>
      <div class="mark-chevrons">>>>></div>
      <div class="type-stack" id="s4Title" style="z-index:3;font-size:74px;color:#201F1D;">
        <span>${floatKw}</span>
        <span style="font-size:44px;color:var(--accent);margin-top:12px;">${metric2}</span>
      </div>
      <div class="part-card" id="p1">${parts[0]}</div>
      <div class="part-card" id="p2">${parts[1]}</div>
      <div class="part-card" id="p3">${parts[2]}</div>
      <div class="part-card" id="p4">${parts[3]}</div>
    </section>

    <!-- S5: Outro Void + Giant Condensed Amber -->
    <section id="s5" class="scene clip" data-start="4.3" data-duration="1.7" data-track-index="0">
      <div class="outro-wrap" id="s5Wrap">
        <div class="outro-word">${hero1}</div>
        <div class="outro-word">${hero2}</div>
      </div>
      <div class="layer-subject" id="s5Sub">${subjectMarkup}</div>
    </section>
  </div>

  <script>
    const tl = gsap.timeline({ paused: true });
    // S1 (0 -> 1.5s)
    tl.set('#s1', { opacity: 1 }, 0)
      .fromTo('#s1Back, #s1Front', { x: -180, opacity: 0 }, { x: 0, opacity: 1, duration: 0.28, ease: 'expo.out' }, 0)
      .fromTo('#s1Sub', { scale: 0.82, y: 40 }, { scale: 1.0, y: 0, duration: 0.45, ease: 'expo.out' }, 0)
      .fromTo('#s1Saber', { x: -700, opacity: 1 }, { x: 700, opacity: 0, duration: 0.55, ease: 'power3.inOut' }, 0.08)
      .to('#s1Back, #s1Front', { x: 240, opacity: 0, duration: 0.18, ease: 'power2.in' }, 1.32)
      .set('#s1', { opacity: 0 }, 1.5);

    // S2 (1.5 -> 2.6s)
    tl.set('#s2', { opacity: 1 }, 1.5)
      .fromTo('#s2Metric', { scale: 0.72, opacity: 0 }, { scale: 1.18, opacity: 1, duration: 0.95, ease: 'expo.out' }, 1.5)
      .set('#g1, #g2', { opacity: 0.95 }, 2.15)
      .set('#g1, #g2', { opacity: 0 }, 2.32)
      .set('#s2', { opacity: 0 }, 2.6);

    // S3 Invert Flash (2.6 -> 2.82s)
    tl.set('#s3', { opacity: 1 }, 2.6)
      .set('#s3', { opacity: 0 }, 2.82);

    // S4 Brutalist Paper Exploded Cutout (2.82 -> 4.3s)
    tl.set('#s4', { opacity: 1 }, 2.82)
      .fromTo('#s4Title', { scale: 0.65, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(1.7)' }, 2.82)
      .fromTo('#p1', { x: 0, y: 0, scale: 0.3 }, { x: -175, y: -270, rotation: -10, scale: 1, duration: 0.45, ease: 'back.out(1.6)' }, 2.84)
      .fromTo('#p2', { x: 0, y: 0, scale: 0.3 }, { x: 175, y: -230, rotation: 8, scale: 1, duration: 0.45, ease: 'back.out(1.6)' }, 2.86)
      .fromTo('#p3', { x: 0, y: 0, scale: 0.3 }, { x: -170, y: 250, rotation: -7, scale: 1, duration: 0.45, ease: 'back.out(1.6)' }, 2.88)
      .fromTo('#p4', { x: 0, y: 0, scale: 0.3 }, { x: 165, y: 270, rotation: 11, scale: 1, duration: 0.45, ease: 'back.out(1.6)' }, 2.90)
      .set('#s4', { opacity: 0 }, 4.3);

    // S5 Outro (4.3 -> 6.0s)
    tl.set('#s5', { opacity: 1 }, 4.3)
      .fromTo('#s5Wrap', { scale: 1.35, opacity: 0 }, { scale: 1.0, opacity: 1, duration: 0.38, ease: 'expo.out' }, 4.3)
      .fromTo('#s5Sub', { scale: 0.7, y: 60 }, { scale: 0.92, y: 0, duration: 0.5, ease: 'expo.out' }, 4.35);

    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = tl;
    tl.seek(0);
  </script>
</body>
</html>`;
}

function buildHyperFramesSpatial(project, style) {
  const v = project.variables || {};
  const wallMid = v.wall_mid_override || style?.tokens?.colors?.surface?.wall_mid?.hex || '#A9A196';
  const glow = v.glow_override || style?.tokens?.colors?.accent?.volumetric_glow_core?.hex || '#F9E4B8';
  const brand = escHtml(v.app_brand || 'ATELIER');
  const feed1 = escHtml(v.feed_item_1 || 'Capsule 04');
  const centerTitle = escHtml(v.center_showcase_title || 'Silk Trench');
  const detailLabel = escHtml(v.detail_card_label || 'Minimal Edition');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=720, height=1280" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
    :root { --wall-mid: ${wallMid}; --glow: ${glow}; --ink: #4B4337; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 720px; height: 1280px; overflow: hidden; font-family: 'Inter', sans-serif;
      background: linear-gradient(135deg, #888379 0%, var(--wall-mid) 48%, #F8F4EE 100%); }
    #root { position: relative; width: 720px; height: 1280px; perspective: 1300px; display: grid; place-items: center; }
    .gobo { position: absolute; inset: 0; background: repeating-linear-gradient(128deg, rgba(255,255,255,0.22) 0 110px, rgba(0,0,0,0.08) 110px 210px); mix-blend-mode: soft-light; }
    .floor-shadow { position: absolute; bottom: 185px; width: 320px; height: 42px; border-radius: 50%; background: rgba(107,96,82,0.34); filter: blur(22px); }
    .phone { width: 360px; height: 740px; border-radius: 44px; background: #F8F4EE; border: 11px solid #DFD8CF;
      box-shadow: 0 60px 90px rgba(75,67,55,0.28); transform-style: preserve-3d; position: relative; padding: 36px 24px; }
    .halo { position: absolute; width: 260px; height: 260px; border-radius: 50%; background: var(--glow); filter: blur(48px); top: 38%; left: 14%; opacity: 0.85; }
    .header { font-weight: 700; color: var(--ink); font-size: 24px; letter-spacing: 0.16em; position: relative; z-index: 2; }
    .hero-card { margin-top: 130px; position: relative; z-index: 3; background: rgba(255,255,255,0.78); backdrop-filter: blur(12px);
      border-radius: 22px; padding: 34px 24px; text-align: center; box-shadow: 0 24px 48px rgba(75,67,55,0.12); }
    .breakout { position: absolute; right: -68px; top: 94px; padding: 22px 28px; border-radius: 22px; background: #FFFDF9;
      box-shadow: 0 28px 50px rgba(75,67,55,0.24); transform: translateZ(90px); font-weight: 700; color: var(--ink); font-size: 20px; }
    .sat-left { position: absolute; left: -66px; bottom: 120px; width: 116px; height: 116px; border-radius: 20px;
      background: rgba(248,244,238,0.85); border: 2px solid rgba(255,255,255,0.8); filter: blur(2px);
      box-shadow: 0 20px 36px rgba(75,67,55,0.2); transform: translateZ(50px); display: grid; place-items: center; color: var(--ink); font-weight: 600; font-size: 16px; }
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="5.2" data-width="720" data-height="1280">
    <div class="gobo"></div>
    <div class="floor-shadow"></div>
    <div class="phone clip" id="phone" data-start="0" data-duration="5.2" data-track-index="0">
      <div class="halo"></div>
      <div class="header">${brand}</div>
      <div class="hero-card">
        <div style="font-size:14px;opacity:.62;text-transform:uppercase;letter-spacing:.14em;color:#6B6052;">${feed1}</div>
        <div style="font-size:36px;font-weight:700;margin-top:12px;color:#4B4337;">${centerTitle}</div>
      </div>
      <div class="breakout" id="breakout">${detailLabel}</div>
      <div class="sat-left" id="sat">3D UI</div>
    </div>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo('#phone', { rotateY: 28, y: 10 }, { rotateY: -24, y: -10, duration: 5.2, ease: 'sine.inOut' }, 0)
      .fromTo('#breakout', { y: 12 }, { y: -12, duration: 5.2, ease: 'sine.inOut' }, 0)
      .fromTo('#sat', { y: -10 }, { y: 14, duration: 5.2, ease: 'sine.inOut' }, 0);
    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = tl;
    tl.seek(0);
  </script>
</body>
</html>`;
}

function compileHyperFramesProject(projectDir, project, style) {
  const outDir = path.join(projectDir, 'render_hyperframes');
  fs.mkdirSync(outDir, { recursive: true });
  const isSpatial = style.id === 'spatial-3d-editorial-ui';
  const html = isSpatial ? buildHyperFramesSpatial(project, style) : buildHyperFramesIndustrial(project, style);

  fs.writeFileSync(path.join(outDir, 'index.html'), html);
  fs.writeFileSync(
    path.join(outDir, 'hyperframes.json'),
    JSON.stringify({ $schema: 'https://hyperframes.heygen.com/schema/hyperframes.json', media: { autoProxy: true } }, null, 2)
  );
  fs.writeFileSync(
    path.join(outDir, 'meta.json'),
    JSON.stringify({ id: project.project_id, name: project.project_name || project.project_id, createdAt: new Date().toISOString() }, null, 2)
  );
  return { outDir, indexHtml: path.join(outDir, 'index.html') };
}

module.exports = { compileHyperFramesProject };
