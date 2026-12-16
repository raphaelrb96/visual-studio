// Visual Studio v4.2 — Draft Media Slot SVG Data-URI Generators
// Renders crisp, realistic studio draft placeholders in /effects catalog
// and gets cleanly replaced at runtime by real public/brand images via [data-media-slot].

function svgDataUri(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace(/\s+/g, ' ').trim())}`;
}

function draftPhotoWide(label = 'FOTO / B-ROLL', c1 = '#0F766E', c2 = '#0F172A') {
  return svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="s" cx="72%" cy="28%" r="55%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="320" height="180" fill="url(#g)"/>
  <rect width="320" height="180" fill="url(#s)"/>
  <g stroke="rgba(255,255,255,0.12)" stroke-width="1">
    <line x1="0" y1="60" x2="320" y2="60"/>
    <line x1="0" y1="120" x2="320" y2="120"/>
    <line x1="106" y1="0" x2="106" y2="180"/>
    <line x1="213" y1="0" x2="213" y2="180"/>
  </g>
  <path d="M0 154 L76 96 L142 136 L216 74 L320 144 L320 180 L0 180 Z" fill="rgba(255,255,255,0.11)"/>
  <circle cx="242" cy="48" r="20" fill="rgba(255,255,255,0.22)"/>
  <g fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2">
    <path d="M14 28 V14 H28"/>
    <path d="M292 14 H306 V28"/>
    <path d="M14 152 V166 H28"/>
    <path d="M292 166 H306 V152"/>
  </g>
  <rect x="92" y="72" width="136" height="36" rx="18" fill="rgba(2,6,23,0.72)" stroke="rgba(255,255,255,0.28)"/>
  <text x="160" y="94" fill="#F8FAFC" font-family="sans-serif" font-size="11" font-weight="800" text-anchor="middle" letter-spacing="1.4">${label}</text>
</svg>`);
}

function draftPhotoPortrait(label = 'IMAGEM 9:16', c1 = '#1D4ED8', c2 = '#020617') {
  return svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 320">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="s" cx="50%" cy="32%" r="55%">
      <stop offset="0%" stop-color="#34D399" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="240" height="320" fill="url(#g)"/>
  <rect width="240" height="320" fill="url(#s)"/>
  <g stroke="rgba(255,255,255,0.10)" stroke-width="1">
    <line x1="0" y1="106" x2="240" y2="106"/>
    <line x1="0" y1="213" x2="240" y2="213"/>
    <line x1="80" y1="0" x2="80" y2="320"/>
    <line x1="160" y1="0" x2="160" y2="320"/>
  </g>
  <circle cx="120" cy="112" r="34" fill="rgba(255,255,255,0.16)"/>
  <path d="M56 266 C56 204 82 174 120 174 C158 174 184 204 184 266 Z" fill="rgba(255,255,255,0.13)"/>
  <g fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2">
    <path d="M16 30 V16 H30"/>
    <path d="M210 16 H224 V30"/>
    <path d="M16 290 V304 H30"/>
    <path d="M210 304 H224 V290"/>
  </g>
  <rect x="48" y="144" width="144" height="34" rx="17" fill="rgba(2,6,23,0.75)" stroke="rgba(255,255,255,0.28)"/>
  <text x="120" y="165" fill="#F8FAFC" font-family="sans-serif" font-size="11" font-weight="800" text-anchor="middle" letter-spacing="1.4">${label}</text>
</svg>`);
}

function draftPhotoSquare(label = 'FOTO SLOT', c1 = '#047857', c2 = '#0F172A') {
  return svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="200" height="200" fill="url(#g)"/>
  <path d="M0 164 L54 108 L104 146 L148 92 L200 144 L200 200 L0 200 Z" fill="rgba(255,255,255,0.13)"/>
  <circle cx="144" cy="56" r="18" fill="rgba(255,255,255,0.24)"/>
  <rect x="34" y="84" width="132" height="30" rx="15" fill="rgba(2,6,23,0.72)" stroke="rgba(255,255,255,0.26)"/>
  <text x="100" y="103" fill="#F8FAFC" font-family="sans-serif" font-size="10" font-weight="800" text-anchor="middle" letter-spacing="1.2">${label}</text>
</svg>`);
}

function draftBgPhoto(c1 = '#1E293B', c2 = '#020617') {
  return svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 640">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="r1" cx="25%" cy="22%" r="48%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="r2" cx="80%" cy="76%" r="52%">
      <stop offset="0%" stop-color="#10B981" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#020617" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="360" height="640" fill="url(#g)"/>
  <rect width="360" height="640" fill="url(#r1)"/>
  <rect width="360" height="640" fill="url(#r2)"/>
  <path d="M0 470 Q90 390 180 440 T360 410 L360 640 L0 640 Z" fill="rgba(255,255,255,0.06)"/>
</svg>`);
}

function draftSticker(symbol = '✦', accent = '#38BDF8') {
  return svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
  <defs>
    <linearGradient id="sg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${accent}"/>
      <stop offset="100%" stop-color="#1D4ED8"/>
    </linearGradient>
  </defs>
  <rect x="8" y="8" width="80" height="80" rx="22" fill="url(#sg)" stroke="#FFFFFF" stroke-width="3"/>
  <text x="48" y="61" fill="#FFFFFF" font-family="sans-serif" font-size="38" font-weight="900" text-anchor="middle">${symbol}</text>
</svg>`);
}

module.exports = {
  draftPhotoWide,
  draftPhotoPortrait,
  draftPhotoSquare,
  draftBgPhoto,
  draftSticker,
};
