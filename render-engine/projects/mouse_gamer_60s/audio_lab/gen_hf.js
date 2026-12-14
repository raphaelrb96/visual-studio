// Gera render_hyperframes/index.html + shots.json a partir de narration_timeline.json
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const RH = path.join(ROOT, 'render_hyperframes');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const TOTAL = TL.total_duration_sec;
const B = Object.fromEntries(TL.beats.map((b) => [b.id, b]));
const ACC = '#E6A336';

const fit = (txt, maxW, maxFs, minFs, k = 0.7) => Math.max(minFs, Math.min(maxFs, Math.floor(maxW / (txt.length * k))));
const f2 = (n) => +n.toFixed(3);

// ---------- Templates: cada um retorna { html, js } ----------
const T = {};

T.sandwich = (i, t0, d, { word, img, w = 600, sub }) => {
  const fs_ = fit(word, 640, 128, 70);
  const sp = (c, o = '') => `<span class="${c}" ${o}>${word}</span>`;
  return {
    html: `<div class="led-bokeh"></div>
      <div class="micro-bar" id="s${i}m1" style="top:310px;right:40px;width:72px;background:#5FF0D0;"></div>
      <div class="micro-bar" id="s${i}m2" style="bottom:360px;left:46px;width:54px;background:#F5E042;"></div>
      <div class="type-stack layer-back" id="s${i}b" style="font-size:${fs_}px">${sp('outline')}${sp('solid')}${sp('outline')}</div>
      <div class="layer-subject" id="s${i}g"><img class="subj" src="assets/${img}" style="width:${w}px" alt=""></div>
      <div class="type-stack layer-front" id="s${i}f" style="font-size:${fs_}px">${sp('outline')}${sp('outline', 'style="opacity:.42"')}${sp('outline')}</div>
      ${sub ? `<div class="hud-label" style="bottom:150px">${sub}</div>` : ''}
      <div class="saber-front" id="s${i}s"></div>
      <div class="spark" id="s${i}p1" style="top:460px;left:180px"></div><div class="spark" id="s${i}p2" style="top:640px;left:510px"></div>`,
    js: `.fromTo('#s${i}b, #s${i}f',{x:-240,opacity:0},{x:0,opacity:1,duration:.34,ease:'expo.out'},${t0})
      .fromTo('#s${i}g',{scale:.78,rotation:-8,y:40},{scale:1.03,rotation:2,y:0,duration:${f2(Math.min(d, 1.4))},ease:'expo.out'},${t0})
      .fromTo('#s${i}s',{x:-780,opacity:1},{x:780,opacity:0,duration:.58,ease:'power3.inOut'},${f2(t0 + 0.06)})
      .fromTo('#s${i}p1',{x:-60,y:40,opacity:1},{x:140,y:-120,opacity:0,duration:.65},${f2(t0 + 0.1)})
      .fromTo('#s${i}p2',{x:40,y:-30,opacity:1},{x:-160,y:110,opacity:0,duration:.65},${f2(t0 + 0.12)})
      .to('#s${i}b, #s${i}f',{x:260,opacity:0,duration:.2,ease:'power3.in'},${f2(t0 + d - 0.22)})`,
  };
};

T.metric = (i, t0, d, { text, sub, img, w = 900 }) => {
  const fs_ = fit(text, 640, 112, 54);
  return {
    html: `<div class="led-bokeh"></div>
      <div class="cross-plus" style="top:360px;left:110px">+</div><div class="cross-plus" style="bottom:360px;right:110px">+</div>
      <div class="layer-subject" id="s${i}g"><img class="subj" src="assets/${img}" style="width:${w}px;opacity:.82" alt=""></div>
      <div class="metric-hero" id="s${i}t" style="font-size:${fs_}px">${text}</div>
      ${sub ? `<div class="hud-label" style="bottom:210px;z-index:13">${sub}</div>` : ''}
      <div class="glitch-rect" id="s${i}r1" style="top:44%;left:0;width:720px;height:28px"></div>
      <div class="glitch-rect" id="s${i}r2" style="top:54%;left:120px;width:480px;height:14px"></div>
      <div class="glitch-rect" id="s${i}r3" style="top:61%;left:40px;width:360px;height:20px"></div>`,
    js: `.fromTo('#s${i}g',{x:-80,scale:1.05},{x:80,scale:1.18,duration:${f2(d)},ease:'none'},${t0})
      .fromTo('#s${i}t',{scale:.68,opacity:0},{scale:1.2,opacity:1,duration:${f2(Math.min(d, 0.95))},ease:'expo.out'},${t0})
      .set('#s${i}r1, #s${i}r2, #s${i}r3',{opacity:.95},${f2(t0 + d * 0.62)})
      .set('#s${i}r1, #s${i}r2, #s${i}r3',{opacity:0},${f2(t0 + d * 0.62 + 0.2)})`,
  };
};

T.invert = (i, t0, d, { word, img, w = 640 }) => {
  const fs_ = fit(word, 620, 100, 52);
  return {
    bg: '#E4E5E5',
    html: `<div class="layer-subject"><img class="subj inv" src="assets/${img}" style="width:${w}px" alt=""></div>
      <div class="invert-word" style="font-size:${fs_}px">${word}</div>`,
    js: `.fromTo('#s${i} .invert-word',{x:-60},{x:0,duration:${f2(d)},ease:'none'},${t0})`,
  };
};

T.collage = (i, t0, d, { title, sub, shards, img, w = 540 }) => {
  const pos = [[-175, -155, -8], [165, -135, 7], [-170, 310, -6], [170, 325, 9]];
  const tfs = fit(title, 620, 80, 46);
  return {
    bg: 'radial-gradient(circle at 30% 25%, #F4F3F0 0%, #E6E4DF 100%)',
    html: `<div class="paper-x">×</div><div class="paper-bracket"></div><div class="paper-accent-x"></div>
      <div class="paper-stripes">////////////</div><div class="paper-dots">• • • •<br>• • • •<br>• • • •</div>
      <div class="paper-title" id="s${i}ti"><strong style="font-size:${tfs}px">${title}</strong><span>${sub || ''}</span></div>
      <div class="layer-subject" id="s${i}g" style="top:330px"><img class="subj" src="assets/${img}" style="width:${w}px;filter:drop-shadow(10px 18px 20px rgba(0,0,0,.28))" alt=""></div>
      ${shards.map((s, k) => `<div class="spec-shard" id="s${i}h${k}">${s}</div>`).join('')}
      ${[0, 1, 2, 3].map((k) => `<div class="debris" id="s${i}d${k}" style="width:${[26, 18, 32, 20][k]}px;height:${[12, 18, 10, 14][k]}px"></div>`).join('')}
      <div class="red-pulse" id="s${i}rp"></div>`,
    js: `.fromTo('#s${i}ti',{scale:.6,opacity:0},{scale:1,opacity:1,duration:.35,ease:'back.out(1.7)'},${t0})
      .fromTo('#s${i}g',{scale:.72,rotation:-6},{scale:1.02,rotation:3,duration:.55,ease:'back.out(1.5)'},${t0})
      ${shards.map((s, k) => `.fromTo('#s${i}h${k}',{x:0,y:0,scale:.3},{x:${pos[k][0]},y:${pos[k][1]},rotation:${pos[k][2]},scale:1,duration:.48,ease:'back.out(1.6)'},${f2(t0 + 0.04 + k * 0.1)})`).join('\n      ')}
      ${[[-240, -320, 110], [250, -270, -95], [-260, 230, 140], [240, 210, -130]].map((p, k) => `.fromTo('#s${i}d${k}',{x:0,y:0},{x:${p[0]},y:${p[1]},rotation:${p[2]},duration:1.2,ease:'expo.out'},${f2(t0 + 0.02)})`).join('\n      ')}
      .set('#s${i}rp',{opacity:.7},${f2(t0 + Math.min(0.55, d * 0.4))}).set('#s${i}rp',{opacity:0},${f2(t0 + Math.min(0.65, d * 0.4 + 0.1))})`,
  };
};

T.ghost = (i, t0, d, { img, word, w = 600 }) => ({
  html: `<div class="led-bokeh"></div>
    <div class="layer-subject" id="s${i}w">
      <img class="subj ghost" id="s${i}g2" src="assets/${img}" style="width:${w}px" alt="">
      <img class="subj ghost" id="s${i}g1" src="assets/${img}" style="width:${w}px" alt="">
      <img class="subj" id="s${i}m" src="assets/${img}" style="width:${w}px" alt="">
    </div>
    ${word ? `<div class="big-outline" style="font-size:${fit(word, 640, 150, 80)}px">${word}</div>` : ''}`,
  js: `.fromTo('#s${i}m',{rotation:-12,scale:.9},{rotation:8,scale:1.08,duration:${f2(d)},ease:'power2.inOut'},${t0})
    .fromTo('#s${i}g1',{x:-65,rotation:-18,opacity:.5},{x:18,rotation:2,opacity:.25,duration:${f2(d)}},${t0})
    .fromTo('#s${i}g2',{x:-130,rotation:-24,opacity:.32},{x:-18,rotation:-4,opacity:.14,duration:${f2(d)}},${t0})
    .set('#s${i}m',{filter:'hue-rotate(175deg) saturate(2.2) drop-shadow(0 30px 44px rgba(0,0,0,.75))'},${f2(t0 + d * 0.3)})
    .set('#s${i}m',{filter:'drop-shadow(0 36px 48px rgba(0,0,0,.78))'},${f2(t0 + d * 0.3 + 0.1)})
    .set('#s${i}m',{filter:'hue-rotate(205deg) saturate(2.4) drop-shadow(0 30px 44px rgba(0,0,0,.75))'},${f2(t0 + d * 0.62)})
    .set('#s${i}m',{filter:'drop-shadow(0 36px 48px rgba(0,0,0,.78))'},${f2(t0 + d * 0.62 + 0.1)})`,
});

T.levit = (i, t0, d, { word, img, w = 600 }) => {
  const fs_ = fit(word, 640, 120, 64);
  return {
    html: `<div class="led-bokeh"></div>
      <div class="floor-shadow" id="s${i}sh"></div>
      <div class="levit-word" id="s${i}t" style="font-size:${fs_}px">${word}</div>
      <div class="layer-subject" id="s${i}g" style="top:300px"><img class="subj" src="assets/${img}" style="width:${w}px" alt=""></div>`,
    js: `.fromTo('#s${i}t',{x:-300,opacity:0},{x:0,opacity:1,duration:.34,ease:'expo.out'},${t0})
      .fromTo('#s${i}g',{y:120,scale:.8,rotation:-6},{y:-30,scale:1,rotation:3,duration:${f2(Math.min(d, 0.9))},ease:'expo.out'},${t0})
      .to('#s${i}g',{y:-8,duration:${f2(Math.max(0.2, d - 0.9))},ease:'sine.inOut'},${f2(t0 + 0.9)})
      .fromTo('#s${i}sh',{scaleX:.5,opacity:.2},{scaleX:1,opacity:.6,duration:.8,ease:'expo.out'},${t0})`,
  };
};

T.stat = (i, t0, d, { big, label, img, w = 520 }) => {
  const fs_ = fit(big, 650, 200, 90, 0.62);
  return {
    html: `<div class="led-bokeh"></div>
      <div class="stat-stack" style="font-size:${fs_}px"><span class="stat-echo" id="s${i}e">${big}</span><span class="stat-solid" id="s${i}t">${big}</span></div>
      <div class="layer-subject" id="s${i}g" style="top:360px"><img class="subj" src="assets/${img}" style="width:${w}px" alt=""></div>
      <div class="hud-label amber" style="bottom:170px;font-size:30px">${label}</div>`,
    js: `.fromTo('#s${i}t',{scale:.6,opacity:0},{scale:1,opacity:1,duration:.5,ease:'back.out(2.2)'},${t0})
      .fromTo('#s${i}e',{scale:.6,opacity:0},{scale:1.28,opacity:.5,duration:.7,ease:'expo.out'},${t0})
      .fromTo('#s${i}g',{scale:.7,rotation:-10,y:60},{scale:1,rotation:4,y:0,duration:${f2(Math.min(d, 1.1))},ease:'expo.out'},${f2(t0 + 0.05)})`,
  };
};

T.exploded = (i, t0, d, { title, labels }) => {
  const parts = [['part_shell.png', 187], ['part_wheel.png', 103], ['part_pcb.png', 131], ['part_battery.png', 89], ['part_bottom.png', 180]];
  const gap = 46; const total = parts.reduce((a, p) => a + p[1], 0) + gap * 4; let y = Math.round((1280 - total) / 2) + 40; const ys = [];
  parts.forEach((p) => { ys.push(y); y += p[1] + gap; });
  const cy = 640;
  return {
    html: `<div class="led-bokeh"></div>
      <div class="ex-title" id="s${i}ti">${title}</div>
      ${parts.map((p, k) => `<img class="ex-part" id="s${i}x${k}" src="assets/${p[0]}" style="top:${ys[k]}px;height:${p[1]}px;left:60px" alt="">
        <div class="ex-label" id="s${i}l${k}" style="top:${ys[k] + p[1] / 2 - 14}px">${labels[k]}</div>`).join('')}`,
    js: `.fromTo('#s${i}ti',{x:-200,opacity:0},{x:0,opacity:1,duration:.34,ease:'expo.out'},${t0})
      ${parts.map((p, k) => `.fromTo('#s${i}x${k}',{y:${cy - ys[k] - p[1] / 2},scale:.9,opacity:0},{y:0,scale:1,opacity:1,duration:.55,ease:'back.out(1.5)'},${f2(t0 + 0.08 + k * 0.12)})
      .fromTo('#s${i}l${k}',{x:40,opacity:0},{x:0,opacity:1,duration:.3,ease:'power3.out'},${f2(t0 + 0.4 + k * 0.12)})`).join('\n      ')}`,
  };
};

T.checklist = (i, t0, d, { title, items, img }) => {
  const step = (d - 0.5) / items.length;
  return {
    bg: 'radial-gradient(circle at 30% 25%, #F4F3F0 0%, #E6E4DF 100%)',
    html: `<div class="paper-x">×</div><div class="paper-bracket"></div><div class="paper-stripes">////////////</div>
      <div class="paper-title" id="s${i}ti" style="top:130px"><strong style="font-size:${fit(title, 620, 96, 50)}px">${title}</strong></div>
      ${items.map((s, k) => `<div class="check-row" id="s${i}c${k}" style="top:${360 + k * 150}px"><span class="check-box">✓</span><span>${s}</span></div>`).join('')}
      <img class="subj" src="assets/${img}" style="position:absolute;width:260px;right:50px;bottom:92px;filter:drop-shadow(8px 14px 16px rgba(0,0,0,.28));z-index:9" alt="">`,
    js: `.fromTo('#s${i}ti',{scale:.6,opacity:0},{scale:1,opacity:1,duration:.35,ease:'back.out(1.7)'},${t0})
      ${items.map((s, k) => `.fromTo('#s${i}c${k}',{x:-420,opacity:0},{x:0,opacity:1,duration:.38,ease:'back.out(1.5)'},${f2(t0 + 0.35 + k * step)})`).join('\n      ')}`,
  };
};

T.outro = (i, t0, d, { l1, l2, img, cta }) => ({
  bg: '#020201',
  html: `<div class="outro-wrap" id="s${i}w">
      <div style="text-align:center"><div class="outro-word">${l1}</div><div class="outro-echo">${l1}</div></div>
      <div style="text-align:center"><div class="outro-word">${l2}</div></div>
    </div>
    <div class="layer-subject" id="s${i}g"><img class="subj" src="assets/${img}" style="width:560px" alt=""></div>
    <div class="outro-cta">${cta}</div><div class="chev">&gt;&gt;&gt;</div>`,
  js: `.fromTo('#s${i}w',{scale:1.38,opacity:0},{scale:1,opacity:1,duration:.42,ease:'expo.out'},${t0})
    .fromTo('#s${i}g',{scale:.72,y:70,rotation:-5},{scale:1.04,y:0,rotation:2,duration:1.2,ease:'expo.out'},${f2(t0 + 0.02)})`,
});

// ---------- Plano de cenas por beat ----------
// frações somam 1.0 dentro da janela do beat
const PLAN = {
  b01_hook: [[0.6, 'sandwich', { word: 'MOUSE', img: 'hero_t.png', w: 560 }], [0.1, 'invert', { word: 'PERDEU?', img: 'top_t.png', w: 460 }], [0.3, 'metric', { text: 'SÉRIO', sub: 'GUIA RÁPIDO', img: 'hero_t.png', w: 820 }]],
  b02_not_aim: [[1, 'levit', { word: 'A MIRA?', img: 'side_t.png', w: 640 }]],
  b03_sensor: [[0.34, 'metric', { text: 'SENSOR', sub: 'LEITURA DE MOVIMENTO', img: 'sensor_t.png', w: 760 }], [0.3, 'ghost', { img: 'top_t.png', word: 'ÓPTICO', w: 420 }], [0.36, 'sandwich', { word: 'SEM TRAVAR', img: 'hero_t.png', w: 540 }]],
  b04_dpi: [[0.52, 'stat', { big: '800–1600', label: 'DPI NA PRÁTICA', img: 'top_t.png', w: 400 }], [0.1, 'invert', { word: '20.000 DPI?', img: 'hero_t.png', w: 560 }], [0.38, 'levit', { word: 'PRÁTICA', img: 'side_t.png', w: 620 }]],
  b05_polling: [[0.5, 'stat', { big: '1000 Hz', label: 'TAXA DE RESPOSTA', img: 'hero_t.png', w: 480 }], [0.5, 'metric', { text: '1 ms', sub: 'A CADA ATUALIZAÇÃO', img: 'sensor_t.png', w: 760 }]],
  b06_weight: [[0.62, 'collage', { title: '< 60 g', sub: 'MOUSE LEVE', shards: ['ULTRALEVE', 'MENOS CANSAÇO', 'PARTIDA LONGA', 'PUNHO LIVRE'], img: 'hero_t.png', w: 500 }], [0.38, 'levit', { word: 'LEVE', img: 'side_t.png', w: 640 }]],
  b07_shape: [[0.4, 'sandwich', { word: 'PEGADA', img: 'top_t.png', w: 420 }], [0.6, 'collage', { title: 'PALM · CLAW', sub: 'FINGERTIP', shards: ['PALM', 'CLAW', 'FINGERTIP', 'PULSO OK'], img: 'side_t.png', w: 560 }]],
  b08_wireless: [[0.36, 'levit', { word: 'SEM FIO', img: 'side_t.png', w: 640 }], [0.08, 'invert', { word: 'LATÊNCIA', img: 'hero_t.png', w: 560 }], [0.26, 'ghost', { img: 'hero_t.png', word: 'RÁPIDO', w: 560 }], [0.3, 'metric', { text: 'BATERIA', sub: 'FIQUE DE OLHO', img: 'part_battery_t.png', w: 760 }]],
  b09_switch: [[0.66, 'exploded', { title: 'SWITCHES', labels: ['CARCAÇA', 'SCROLL', 'SWITCH + PCB', 'BATERIA', 'BASE'] }], [0.1, 'invert', { word: 'DUPLO CLIQUE?', img: 'top_t.png', w: 460 }], [0.24, 'metric', { text: 'CLIQUE FIRME', sub: '', img: 'sensor_t.png', w: 720 }]],
  b10_recap: [[1, 'checklist', { title: 'CHECKLIST', items: ['SENSOR BOM', '1000 Hz', 'PESO LEVE', 'FORMATO CERTO'], img: 'hero_t.png' }]],
  b11_cta: [[0.34, 'sandwich', { word: 'SALVA', img: 'side_t.png', w: 620 }], [0.66, 'outro', { l1: 'ESCOLHA', l2: 'CERTO', img: 'hero_t.png', cta: 'SALVE ESSE VÍDEO' }]],
};

const order = TL.beats.map((b) => b.id);
const shots = [];
order.forEach((id, bi) => {
  const b = B[id];
  const w0 = bi === 0 ? 0 : f2(b.start_sec - 0.08);
  const w1 = bi === order.length - 1 ? TOTAL : f2(B[order[bi + 1]].start_sec - 0.08);
  const plan = PLAN[id];
  const win = w1 - w0;
  let acc = w0;
  plan.forEach(([frac, type, args], k) => {
    let dur = k === plan.length - 1 ? w1 - acc : win * frac;
    if (type === 'invert') dur = Math.max(dur, 0.22);
    shots.push({ beat: id, type, args, start: f2(acc), dur: f2(Math.min(dur, w1 - acc)) });
    acc += dur;
  });
});
// normaliza: cada shot termina onde o próximo começa
for (let k = 0; k < shots.length; k++) {
  const next = shots[k + 1];
  shots[k].dur = f2((next ? next.start : TOTAL) - shots[k].start);
}

let sections = ''; let js = ''; let sfx = [];
shots.forEach((s, i) => {
  const out = T[s.type](i, s.start, s.dur, s.args);
  const bg = out.bg ? `style="background:${out.bg}"` : '';
  sections += `    <!-- ${s.beat} :: ${s.type} ${s.start}s +${s.dur}s -->\n    <section id="s${i}" class="scene clip ${s.type}" ${bg} data-start="${s.start}" data-duration="${s.dur}" data-track-index="0">\n      ${out.html}\n    </section>\n\n`;
  js += `    tl.set('#s${i}',{opacity:1},${s.start})\n      ${out.js}\n      .set('#s${i}',{opacity:0},${f2(s.start + s.dur)});\n\n`;
  sfx.push({ i, type: s.type, start: s.start, dur: s.dur, beat: s.beat });
});

const css = fs.readFileSync(path.join(__dirname, 'hf_style.css'), 'utf8');
const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=720, height=1280" />
  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=JetBrains+Mono:wght@600;700&family=Montserrat:ital,wght@0,900;1,900&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <style>
${css}
  </style>
</head>
<body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="720" data-height="1280">
    <div class="cinema-matte"></div>
    <svg class="film-dust" viewBox="0 0 720 1280">
      <path d="M56 110 Q86 84 114 128" stroke="rgba(255,255,255,0.4)" fill="none" stroke-width="1.6"/>
      <path d="M620 1080 Q650 1125 604 1168" stroke="rgba(255,255,255,0.35)" fill="none" stroke-width="1.5"/>
      <circle cx="94" cy="960" r="2.4" fill="rgba(255,255,255,0.45)"/><circle cx="644" cy="240" r="2" fill="rgba(255,255,255,0.4)"/>
    </svg>
    <div class="hud-tl">MG/2026</div>
    <div class="hud-tr">GUIA MOUSE GAMER</div>
    <div class="hud-br">&gt;&gt;&gt;</div>
    <audio src="assets/narration_mix.wav" data-start="0" data-duration="${TOTAL}"></audio>

${sections}  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
${js}    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = tl;
    tl.seek(0);
  </script>
</body>
</html>`;
fs.writeFileSync(path.join(RH, 'index.html'), html);
fs.writeFileSync(path.join(__dirname, 'shots.json'), JSON.stringify(sfx, null, 2));
fs.writeFileSync(path.join(RH, 'hyperframes.json'), JSON.stringify({ name: 'mouse_gamer_60s' }, null, 2));
console.log(shots.length + ' shots; total ' + TOTAL);
