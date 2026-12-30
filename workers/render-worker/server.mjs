import http from 'node:http';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 8080);
const SHARED_SECRET = process.env.WORKER_SHARED_SECRET || '';
const STARTED_AT = Date.now();
const SERVICE_NAME = process.env.K_SERVICE || 'render-worker';
const REVISION_NAME = process.env.K_REVISION || 'local';
let activeJobs = 0;
let cachedFfmpegVersion = 'unknown';
let cachedGsapSource = '';
let playwrightAvailable = false;

async function initRuntimeCapabilities() {
  try {
    const { stdout } = await execFileAsync('ffmpeg', ['-version'], { timeout: 4000 });
    cachedFfmpegVersion = (stdout || '').split('\n')[0]?.trim() || 'ffmpeg';
  } catch {
    // ignore
  }
  const gsapCandidates = [
    path.join(process.cwd(), 'node_modules/gsap/dist/gsap.min.js'),
    '/app/node_modules/gsap/dist/gsap.min.js',
  ];
  for (const cand of gsapCandidates) {
    try {
      const src = await fs.readFile(cand, 'utf8');
      if (src.length > 1000) {
        cachedGsapSource = src;
        break;
      }
    } catch {
      // try next
    }
  }
  try {
    await import('playwright-core');
    playwrightAvailable = true;
  } catch {
    playwrightAvailable = false;
  }
}

function logRenderEvent(action, status, extra = {}) {
  try {
    const jobId = extra.jobId ? ` jobId=${extra.jobId}` : '';
    const dur = extra.durationSec !== undefined ? ` em ${extra.durationSec}s` : '';
    const size = extra.sizeBytes !== undefined ? ` · ${Math.round(extra.sizeBytes / 1024)}KB` : '';
    const errPart = extra.error ? ` · ${String(extra.error).slice(0, 220)}` : '';
    const record = {
      severity: status === 'error' ? 'ERROR' : 'INFO',
      event: 'render_worker_job',
      worker: 'render-worker',
      service: SERVICE_NAME,
      revision: REVISION_NAME,
      action,
      status,
      activeJobs,
      message: `[render-worker · ${action}] ${status}${jobId}${dur}${size}${errPart}`,
      timestamp: new Date().toISOString(),
      ...extra,
    };
    console.log(JSON.stringify(record));
  } catch {
    // never crash worker on logging
  }
}

function isPrivateIp(ip) {
  const clean = String(ip || '').trim().toLowerCase();
  if (!clean) return true;
  if (clean.startsWith('::ffff:')) {
    const mapped = clean.slice(7);
    if (net.isIPv4(mapped)) return isPrivateIp(mapped);
    const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateIp(ipv4);
    }
  }
  if (net.isIPv4(clean)) {
    const p = clean.split('.').map(Number);
    if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    if (p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true;
    if (p[0] === 169 && p[1] === 254) return true;
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    return (
      clean === '::' ||
      clean === '::1' ||
      clean.startsWith('fe8') ||
      clean.startsWith('fe9') ||
      clean.startsWith('fea') ||
      clean.startsWith('feb') ||
      clean.startsWith('fc') ||
      clean.startsWith('fd') ||
      clean.startsWith('ff')
    );
  }
  return true;
}

function makeHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function assertSafePublicUrl(rawUrl, fieldName = 'url') {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw makeHttpError(400, `URL inválida em ${fieldName}`);
  }
  if (parsed.username || parsed.password) {
    throw makeHttpError(400, `Credenciais não permitidas em ${fieldName}`);
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const allowLocal =
    process.env.ALLOW_LOCAL_SIGNED_URL === 'true' && (host === 'localhost' || host === '127.0.0.1');
  if (parsed.protocol !== 'https:' && !(allowLocal && parsed.protocol === 'http:')) {
    throw makeHttpError(400, `Protocolo não permitido em ${fieldName} (use HTTPS)`);
  }
  if (!allowLocal) {
    if (
      host === 'localhost' ||
      host === 'metadata.google.internal' ||
      host === '169.254.169.254' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      throw makeHttpError(400, `Host interno bloqueado em ${fieldName}`);
    }
    if (net.isIP(host)) {
      if (isPrivateIp(host)) throw makeHttpError(400, `IP privado bloqueado em ${fieldName}`);
      return parsed.toString();
    }
    const recs = await dns.lookup(host, { all: true }).catch(() => []);
    if (!recs || recs.length === 0) throw makeHttpError(400, `Host sem DNS em ${fieldName}`);
    for (const r of recs) {
      if (isPrivateIp(r.address)) throw makeHttpError(400, `IP privado bloqueado em ${fieldName}`);
    }
  }
  return parsed.toString();
}

async function readJsonBody(req, maxBytes = 12 * 1024 * 1024) {
  let totalBytes = 0;
  let raw = '';
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > maxBytes) {
      throw makeHttpError(413, 'Payload JSON excede o limite permitido.');
    }
    raw += chunk;
  }
  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw makeHttpError(400, 'JSON deve ser um objeto.');
    }
    return parsed;
  } catch (err) {
    if (err && err.statusCode) throw err;
    throw makeHttpError(400, 'JSON inválido no corpo da requisição.');
  }
}

function checkWorkerAuth(req, res) {
  if (!SHARED_SECRET) {
    if (process.env.ALLOW_INSECURE_DEV_AUTH === 'true') return true;
    res.writeHead(503);
    res.end(JSON.stringify({ error: 'WORKER_SHARED_SECRET not configured' }));
    return false;
  }
  const provided = String(req.headers['x-worker-secret'] || '');
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(SHARED_SECRET).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    res.writeHead(401);
    res.end(JSON.stringify({ error: 'Unauthorized' }));
    return false;
  }
  return true;
}

async function sendTelemetry(callbackUrl, payload) {
  if (!callbackUrl) return;
  try {
    const safeUrl = await assertSafePublicUrl(callbackUrl, 'telemetryCallbackUrl');
    await fetch(safeUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn('[render-worker] telemetry callback failed:', err?.message || err);
  }
}

function hexToRgba(hex, alpha, fallback) {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function contrastOnHex(hex) {
  const clean = String(hex || '').trim().replace(/^#/, '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return '#09090B';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.56 ? '#09090B' : '#FAFAFA';
}

function sanitizeLegacyColorsToTokens(str) {
  return String(str || '')
    .replace(/#(?:f97316|fb923c|ea580c)/gi, 'var(--st-primary)')
    .replace(/#(?:fbbf24|f59e0b)/gi, 'var(--st-accent)');
}

/**
 * Compila o documento HTML+CSS+GSAP fiel ao `EffectStageFrame.tsx` + legenda sincronizada
 * para captura determinística quadro a quadro via Playwright Chromium.
 */
function buildDeterministicSceneHtml({
  scene,
  aspectRatio,
  durationSec,
  styleCssSkinOverride,
  styleGoogleFontsUrl,
  brandPalette,
  captionThemeId,
  localMediaMap,
  gsapUrl,
}) {
  const stageBaseW = aspectRatio === '16:9' ? 640 : aspectRatio === '1:1' ? 480 : 360;
  const stageBaseH = aspectRatio === '16:9' ? 360 : aspectRatio === '1:1' ? 480 : 640;
  const isLandscape = aspectRatio === '16:9';
  const isSquare = aspectRatio === '1:1';
  const primaryHex = brandPalette?.primary || '#F5B800';
  const accentHex = brandPalette?.accent || brandPalette?.primary || '#FAFAFA';
  const onPrimaryHex = contrastOnHex(primaryHex);
  const onAccentHex = contrastOnHex(accentHex);

  const safeHtml =
    scene.htmlInjected ||
    `<div class="fx-stage"><div class="fx-card" style="padding:24px;text-align:center;width:86%;"><div class="fx-title" style="font-size:24px;font-weight:900;">${String(scene.headline || scene.title || 'Cena').replace(/</g, '&lt;')}</div></div></div>`;
  const safeCss = sanitizeLegacyColorsToTokens(scene.cssTemplate || '');
  const safeGsap =
    scene.gsapTimeline ||
    "tl.from('#fx-root > *',{opacity:0,y:20,scale:0.95,duration:0.45,ease:'back.out(1.4)'},0.06);";

  const brandOverrideCss = `:root{
    --st-bg:radial-gradient(circle at 50% 24%, ${hexToRgba(primaryHex, 0.28, 'rgba(245,184,0,0.18)')} 0%, #09090B 76%) !important;
    --st-surface:rgba(16, 16, 20, 0.94) !important;
    --st-surface-alt:rgba(28, 28, 34, 0.92) !important;
    --st-surface-text:#FAFAFA !important;
    --st-text:#FAFAFA !important;
    --st-muted:#D4D4D8 !important;
    --st-primary:${primaryHex} !important;
    --st-on-primary:${onPrimaryHex} !important;
    --st-accent:${accentHex} !important;
    --st-on-accent:${onAccentHex} !important;
    --st-secondary:#27272A !important;
    --st-border:${hexToRgba(primaryHex, 0.48, 'rgba(212,212,216,0.34)')} !important;
  }`;

  const isVertical = !isLandscape && !isSquare;
  // Geometria 100% nativa do EffectStageFrame (360x640 em 9:16):
  // NUNCA envolve filhos em wrapper interno (que distorce position:absolute de anéis, feixes e palavras gigantes).
  // Aplica apenas padding-bottom para subir suavemente o conteúdo acima da legenda, mantendo simetria e forma exata.
  const captionBottomPx = isVertical ? 132 : isSquare ? 40 : 16;
  const stageBottomPaddingPx = isVertical ? 168 : isSquare ? 84 : 78;
  const safeLeftPx = 14;
  const captionRightPx = 14;

  const safeZoneCss = '';
  const captionGuardCss = `.fx-stage{padding:14px 14px ${stageBottomPaddingPx}px 14px !important;justify-content:center !important;}`;

  const fontLink = styleGoogleFontsUrl
    ? `<link href="${styleGoogleFontsUrl}" rel="stylesheet">`
    : '';
  const narrationWords = String(scene.narrationText || scene.caption || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
:root{
  --st-bg:radial-gradient(circle at 50% 35%, #27272A 0%, #09090B 78%);
  --st-surface:rgba(24, 24, 27, 0.94);
  --st-surface-text:#FAFAFA;
  --st-surface-alt:rgba(39, 39, 42, 0.90);
  --st-primary:${primaryHex};
  --st-on-primary:${onPrimaryHex};
  --st-secondary:#52525B;
  --st-accent:${accentHex};
  --st-text:#FAFAFA;
  --st-muted:#A1A1AA;
  --st-border:rgba(212, 212, 216, 0.32);
  --st-border-w:1.5px;
  --st-border-style:solid;
  --st-radius:20px;
  --st-shadow:0 22px 44px rgba(0, 0, 0, 0.58);
  --st-font-display:'Plus Jakarta Sans','Liberation Sans','DejaVu Sans',system-ui,sans-serif;
  --st-font-body:'Plus Jakarta Sans','Liberation Sans','DejaVu Sans',system-ui,sans-serif;
  --st-letter-spacing:-0.02em;
  --st-text-shadow:0 4px 16px rgba(0,0,0,0.45);
}
*,*::before,*::after{box-sizing:border-box;}
html,body{margin:0;padding:0;width:${stageBaseW}px;height:${stageBaseH}px;background:#09090B;color:var(--st-text);font-family:var(--st-font-body);overflow:hidden;-webkit-font-smoothing:antialiased;}
#fx-viewport{position:relative;width:${stageBaseW}px;height:${stageBaseH}px;overflow:hidden;}
#fx-root{position:absolute;inset:0;width:${stageBaseW}px;height:${stageBaseH}px;display:flex;align-items:center;justify-content:center;overflow:hidden;}
.fx-stage{position:relative;width:100%;height:100%;background:var(--st-bg);color:var(--st-text);display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;padding:14px;}
.fx-stage,.fx-card,.fx-card-alt,.fx-title,.fx-pill,.fx-cta,.fx-muted{max-width:100%;overflow-wrap:anywhere;word-break:break-word;}
.fx-bg-media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.28;pointer-events:none;z-index:0;filter:saturate(0.95) contrast(1.06);}
.fx-scrim{position:absolute;inset:0;background:radial-gradient(circle at 50% 42%, transparent 10%, rgba(9,9,11,0.70) 100%);pointer-events:none;z-index:1;}
.fx-card{position:relative;z-index:3;background:var(--st-surface);color:var(--st-surface-text);border:var(--st-border-w) var(--st-border-style) var(--st-border);border-radius:var(--st-radius);box-shadow:var(--st-shadow);overflow:hidden;}
.fx-card-alt{position:relative;z-index:3;background:var(--st-surface-alt);color:var(--st-surface-text);border:1px var(--st-border-style) var(--st-border);border-radius:max(6px,calc(var(--st-radius) - 6px));}
.fx-media-box{position:relative;width:100%;overflow:hidden;border-radius:max(6px,calc(var(--st-radius) - 4px));border:1.5px solid var(--st-border);background:linear-gradient(135deg,#27272A 0%,#121216 100%);flex-shrink:0;}
.fx-media-img{width:100%;height:100%;object-fit:cover;display:block;}
.fx-media-tag{display:none !important;}
.fx-sticker{display:block;object-fit:contain;filter:drop-shadow(0 10px 18px rgba(0,0,0,0.45));}
.fx-pill,.fx-cta{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--st-primary);color:var(--st-on-primary);border:1.5px solid var(--st-border);border-radius:999px;font-family:var(--st-font-display);font-weight:900;}
.fx-title{font-family:var(--st-font-display);color:var(--st-text);letter-spacing:var(--st-letter-spacing);text-shadow:var(--st-text-shadow);}
.fx-muted{color:var(--st-muted);}
.fx-bar{background:linear-gradient(180deg,var(--st-accent),var(--st-primary));}
.fx-mask-line{overflow:hidden;display:inline-block;vertical-align:bottom;}
.fx-focal-glow{position:absolute;inset:-18%;background:radial-gradient(circle at 50% 48%, ${hexToRgba(primaryHex, 0.22, 'rgba(255,255,255,0.12)')} 0%, transparent 62%);pointer-events:none;z-index:1;mix-blend-mode:screen;}
${safeCss}
</style>
<style id="fx-style-skin">${styleCssSkinOverride || ''}</style>
<style id="fx-overrides-css">${brandOverrideCss}\n${captionGuardCss}\n${safeZoneCss}</style>
<style id="vt-caption-css">
#vt-caption-layer{
  position:fixed;
  left:${safeLeftPx}px;
  right:${captionRightPx}px;
  bottom:${captionBottomPx}px;
  z-index:9999;
  display:flex;
  justify-content:center;
  pointer-events:none;
}
.vt-cap-pill{
  display:inline-flex;
  flex-wrap:wrap;
  justify-content:center;
  gap:4px 5px;
  max-width:100%;
  padding:${isLandscape ? '6px 14px' : '7px 12px'};
  border-radius:14px;
  background:rgba(9,9,11,0.84);
  border:1px solid ${hexToRgba(primaryHex, 0.42, 'rgba(255,255,255,0.20)')};
  box-shadow:0 10px 26px rgba(0,0,0,0.65);
  font-family:var(--st-font-display);
  font-size:${isLandscape ? '15px' : '13.5px'};
  font-weight:900;
  line-height:1.24;
  text-transform:${captionThemeId === 'hormozi-pop' ? 'uppercase' : 'none'};
  letter-spacing:-0.01em;
}
.vt-cap-word{color:#E4E4E7;transition:none;}
.vt-cap-word.active{color:${primaryHex};transform:scale(1.06);text-shadow:0 2px 10px ${hexToRgba(primaryHex, 0.45, 'rgba(245,184,0,0.45)')};}
.vt-cap-word.spoken{color:#FAFAFA;}
</style>
${fontLink}
<script src="${gsapUrl}"></script>
</head>
<body data-aspect="${aspectRatio}">
<svg width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true">
  <defs>
    <filter id="fx-blur-v" x="-15%" y="-25%" width="130%" height="150%"><feGaussianBlur in="SourceGraphic" stdDeviation="0 8"/></filter>
    <filter id="fx-blur-h" x="-25%" y="-15%" width="150%" height="130%"><feGaussianBlur in="SourceGraphic" stdDeviation="10 0"/></filter>
    <filter id="fx-blur-r" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceGraphic" stdDeviation="4.5"/></filter>
  </defs>
</svg>
<div id="fx-viewport"><div id="fx-root" data-aspect="${aspectRatio}">${sanitizeLegacyColorsToTokens(safeHtml)}</div></div>
<div id="vt-caption-layer"></div>
<script>
(function(){
  var root = document.getElementById('fx-root');
  var capLayer = document.getElementById('vt-caption-layer');
  var dur = ${Number(durationSec.toFixed(3))};
  var MEDIA_MAP = ${JSON.stringify(localMediaMap || {})};
  var WORDS = ${JSON.stringify(narrationWords)};
  var CHUNK_SIZE = 4;

  if (root && MEDIA_MAP && typeof MEDIA_MAP === 'object') {
    var imgs = root.querySelectorAll('img[data-media-slot]');
    imgs.forEach(function(img){
      var slot = img.getAttribute('data-media-slot');
      var chosen = MEDIA_MAP[slot] || (slot !== 'bg' && slot !== 'sticker' ? MEDIA_MAP.hero : MEDIA_MAP.bg) || MEDIA_MAP.hero || MEDIA_MAP.bg;
      if (chosen) {
        img.removeAttribute('loading');
        img.src = chosen;
      }
    });
  }

  function renderCaptionAt(t) {
    if (!capLayer || !WORDS.length) return;
    var progress = Math.max(0, Math.min(0.9999, t / Math.max(0.1, dur)));
    var activeIdx = Math.floor(progress * WORDS.length);
    var chunkStart = Math.floor(activeIdx / CHUNK_SIZE) * CHUNK_SIZE;
    var chunkEnd = Math.min(WORDS.length, chunkStart + CHUNK_SIZE);
    var html = '<div class="vt-cap-pill">';
    for (var i = chunkStart; i < chunkEnd; i++) {
      var cls = i === activeIdx ? 'vt-cap-word active' : (i < activeIdx ? 'vt-cap-word spoken' : 'vt-cap-word');
      var safeW = String(WORDS[i]).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      html += '<span class="' + cls + '">' + safeW + '</span>';
    }
    html += '</div>';
    capLayer.innerHTML = html;
  }

  window.VS_MOTION = {
    whipSwap: function(tlObj, outSel, inSel, at, dir) {
      var axis = dir === 'left' || dir === 'right' ? 'x' : 'y';
      var dist = dir === 'left' ? -38 : dir === 'right' ? 38 : -34;
      var oProps = { opacity: 0, duration: 0.28, ease: 'power3.in' }; oProps[axis] = dist;
      var iFrom = { opacity: 0, scale: 0.96 }; iFrom[axis] = -dist;
      var iTo = { opacity: 1, scale: 1, duration: 0.38, ease: 'expo.out' }; iTo[axis] = 0;
      if (outSel) tlObj.to(outSel, oProps, at);
      if (inSel) tlObj.fromTo(inSel, iFrom, iTo, at + 0.10);
    },
    pullBack: function(tlObj, sel, at, durSec) {
      tlObj.fromTo(sel, { scale: 1.24, opacity: 0 }, { scale: 1, opacity: 1, duration: durSec || 0.65, ease: 'expo.out' }, at || 0);
    },
    maskReveal: function(tlObj, sel, at, durSec) {
      tlObj.fromTo(sel, { yPercent: 105, opacity: 0 }, { yPercent: 0, opacity: 1, duration: durSec || 0.45, ease: 'expo.out' }, at || 0);
    },
    glitchSwap: function(tlObj, outSel, inSel, at) {
      if (outSel) {
        tlObj.to(outSel, { x: -8, skewX: 6, duration: 0.06, ease: 'steps(2)' }, at);
        tlObj.to(outSel, { x: 8, opacity: 0, duration: 0.08, ease: 'steps(2)' }, at + 0.06);
      }
      if (inSel) {
        tlObj.fromTo(inSel, { x: 10, opacity: 0 }, { x: 0, opacity: 1, duration: 0.22, ease: 'expo.out' }, at + 0.12);
      }
    },
    parallaxDrift: function(tlObj, bgSel, fgSel, durSec) {
      if (bgSel) tlObj.to(bgSel, { scale: 1.07, y: -6, duration: durSec || dur, ease: 'none' }, 0);
      if (fgSel) tlObj.to(fgSel, { y: -4, duration: durSec || dur, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0.2);
    },
    spring: function(t, k, z) {
      var x = Math.max(0, t || 0), st = k || 7, dp = z || 0.35;
      return 1 - Math.exp(-dp * st * x) * Math.cos(st * Math.sqrt(1 - dp * dp) * x * 1.6);
    },
    mulberry: function(seed) {
      var s = (seed || 1) | 0;
      return function() {
        s = (s + 0x6D2B79F5) | 0;
        var t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    env: function(t, a, b, fi, fo) {
      var c = function(v){ return Math.max(0, Math.min(1, v)); };
      return Math.min(c((t - a) / (fi || 0.3)), 1 - c((t - (b - (fo || 0.3))) / (fo || 0.3)));
    }
  };

  var tl = null;
  if (typeof gsap !== 'undefined') {
    tl = gsap.timeline({ paused: true });
    var palette = {
      primary: ${JSON.stringify(primaryHex)},
      accent: ${JSON.stringify(accentHex)},
      highlight: ${JSON.stringify(accentHex)},
      pixAccent: '#A1A1AA',
      gold: ${JSON.stringify(primaryHex)}
    };
    try {
      var fn = new Function('tl','el','t0','dur','palette','gsap', ${JSON.stringify(safeGsap)});
      fn(tl, root, 0, dur, palette, gsap);
      if (tl.totalDuration() < dur) {
        tl.to({}, { duration: Math.max(0.01, dur - tl.totalDuration()) });
      }
    } catch (e) {
      console.error('[VT_STAGE_GSAP]', e);
    }
  }

  window.__VT_SEEK = function(t) {
    var clamped = Math.max(0, Math.min(dur, Number(t) || 0));
    if (tl) {
      tl.pause();
      tl.time(clamped, false);
    }
    renderCaptionAt(clamped);
  };

  window.__VT_SEEK(0);
  window.__VT_STAGE_BOOTED = true;
})();
</script>
</body>
</html>`;
}

/**
 * Renderiza todas as cenas do Modelo Temporário via Playwright Chromium (efeitos HTML/CSS/GSAP reais + legendas)
 * enviando os frames JPEG via pipe direto para o FFmpeg.
 */
async function renderScenesWithPlaywright({
  scenesList,
  aspectRatio,
  targetTotalDur,
  fps,
  renderScale,
  styleCssSkinOverride,
  styleGoogleFontsUrl,
  brandPalette,
  captionThemeId,
  tmpDir,
  mergedVideoPath,
  outThumb,
}) {
  const { chromium } = await import('playwright-core');
  const stageBaseW = aspectRatio === '16:9' ? 640 : aspectRatio === '1:1' ? 480 : 360;
  const stageBaseH = aspectRatio === '16:9' ? 360 : aspectRatio === '1:1' ? 480 : 640;
  const scale = Math.max(1, Math.min(3, Number(renderScale) || 2));

  // 1. Pré-baixa todas as URLs únicas de mídia em paralelo para o tmpDir local
  const mediaDir = path.join(tmpDir, 'media');
  await fs.mkdir(mediaDir, { recursive: true });
  const uniqueUrls = new Set();
  for (const sc of scenesList) {
    if (sc?.bgUrl && sc.bgUrl.startsWith('http')) uniqueUrls.add(sc.bgUrl);
    if (sc?.heroUrl && sc.heroUrl.startsWith('http')) uniqueUrls.add(sc.heroUrl);
    if (sc?.mediaOverrides && typeof sc.mediaOverrides === 'object') {
      for (const u of Object.values(sc.mediaOverrides)) {
        if (typeof u === 'string' && u.startsWith('http')) uniqueUrls.add(u);
      }
    }
  }

  const urlToLocalFile = new Map();
  let mediaCounter = 0;
  await Promise.all(
    Array.from(uniqueUrls).map(async (rawUrl) => {
      try {
        const safeUrl = await assertSafePublicUrl(rawUrl, 'sceneMediaUrl');
        const res = await fetch(safeUrl, { signal: AbortSignal.timeout(25_000) });
        if (!res.ok) return;
        const ct = String(res.headers.get('content-type') || '').toLowerCase();
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.byteLength < 128) return;
        const ext = ct.includes('png')
          ? 'png'
          : ct.includes('webp')
            ? 'webp'
            : ct.includes('svg')
              ? 'svg'
              : 'jpg';
        const fname = `m_${++mediaCounter}.${ext}`;
        await fs.writeFile(path.join(mediaDir, fname), buf);
        urlToLocalFile.set(rawUrl, { fname, ct: ct || 'image/jpeg' });
      } catch {
        // ignora mídia inacessível
      }
    })
  );

  // 2. Mini servidor HTTP local em 127.0.0.1 para GSAP + mídias (zero CORS, < 3ms de latência)
  const assetServer = http.createServer(async (aReq, aRes) => {
    try {
      const urlPath = (aReq.url || '/').split('?')[0];
      if (urlPath === '/gsap.min.js') {
        aRes.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8' });
        aRes.end(cachedGsapSource || '');
        return;
      }
      if (urlPath.startsWith('/media/')) {
        const fname = path.basename(urlPath.slice('/media/'.length));
        const full = path.join(mediaDir, fname);
        const data = await fs.readFile(full);
        const ext = path.extname(fname).toLowerCase();
        const mime =
          ext === '.png'
            ? 'image/png'
            : ext === '.webp'
              ? 'image/webp'
              : ext === '.svg'
                ? 'image/svg+xml'
                : 'image/jpeg';
        aRes.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'public, max-age=3600' });
        aRes.end(data);
        return;
      }
      aRes.writeHead(404);
      aRes.end('Not found');
    } catch {
      aRes.writeHead(404);
      aRes.end('Not found');
    }
  });

  await new Promise((resolve) => assetServer.listen(0, '127.0.0.1', resolve));
  const assetAddr = assetServer.address();
  const assetBaseUrl = `http://127.0.0.1:${assetAddr.port}`;
  const gsapUrl = cachedGsapSource
    ? `${assetBaseUrl}/gsap.min.js`
    : 'https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js';

  // 3. Inicia processo FFmpeg recebendo stream contínuo de frames JPEG via stdin
  const ffmpegProc = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(fps),
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-crf', '20',
    '-pix_fmt', 'yuv420p',
    '-an',
    mergedVideoPath,
  ]);
  let ffmpegErr = '';
  ffmpegProc.stderr.on('data', (chunk) => {
    ffmpegErr += chunk.toString('utf8').slice(-400);
  });
  const ffmpegDone = new Promise((resolve, reject) => {
    ffmpegProc.on('error', reject);
    ffmpegProc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg image2pipe falhou (code=${code}): ${ffmpegErr.slice(-300)}`));
    });
  });

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--font-render-hinting=none',
    ],
  });

  let totalFrames = 0;
  let thumbCaptured = false;
  const sceneTimings = [];

  try {
    const context = await browser.newContext({
      viewport: { width: stageBaseW, height: stageBaseH },
      deviceScaleFactor: scale,
    });
    const page = await context.newPage();

    const rawSum = scenesList.reduce((acc, s) => acc + Math.max(1, Number(s?.durationSec || 0)), 0);
    const durScale = rawSum > 0 ? targetTotalDur / rawSum : 1;
    let cursorSec = 0;

    for (let i = 0; i < scenesList.length; i++) {
      const sc = scenesList[i] || {};
      const segDur = Math.max(
        1.2,
        Number((Math.max(1, Number(sc.durationSec || targetTotalDur / scenesList.length)) * durScale).toFixed(2))
      );
      const segFrames = Math.max(fps, Math.round(segDur * fps));
      sceneTimings.push({ startSec: cursorSec, durationSec: segDur, durScale });
      cursorSec += segFrames / fps;

      const localMediaMap = {};
      const rawMap = {
        ...(sc.mediaOverrides || {}),
        ...(sc.bgUrl ? { bg: sc.bgUrl } : {}),
        ...(sc.heroUrl ? { hero: sc.heroUrl } : {}),
      };
      for (const [slotKey, origUrl] of Object.entries(rawMap)) {
        const entry = urlToLocalFile.get(origUrl);
        if (entry) {
          localMediaMap[slotKey] = `${assetBaseUrl}/media/${entry.fname}`;
        }
      }

      const sceneHtml = buildDeterministicSceneHtml({
        scene: sc,
        aspectRatio,
        durationSec: segDur,
        styleCssSkinOverride,
        styleGoogleFontsUrl,
        brandPalette,
        captionThemeId,
        localMediaMap,
        gsapUrl,
      });

      await page.setContent(sceneHtml, { waitUntil: 'domcontentloaded', timeout: 25_000 });
      await page
        .waitForFunction(() => window.__VT_STAGE_BOOTED === true, { timeout: 10_000 })
        .catch(() => {});
      // Aguarda todas as imagens locais e fontes carregarem antes do primeiro frame
      await page.evaluate(async () => {
        try {
          if (document.fonts && document.fonts.ready) {
            await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);
          }
        } catch {
          // ignore
        }
        const imgs = Array.from(document.querySelectorAll('img'));
        await Promise.all(
          imgs.map(
            (img) =>
              img.complete
                ? Promise.resolve()
                : new Promise((resolve) => {
                    const timer = setTimeout(resolve, 2500);
                    img.addEventListener('load', () => { clearTimeout(timer); resolve(); }, { once: true });
                    img.addEventListener('error', () => { clearTimeout(timer); resolve(); }, { once: true });
                  })
          )
        );
      });

      const thumbTargetFrame = Math.floor(segFrames * 0.45);
      for (let f = 0; f < segFrames; f++) {
        const t = Number((f / fps).toFixed(4));
        await page.evaluate((timeVal) => {
          if (typeof window.__VT_SEEK === 'function') window.__VT_SEEK(timeVal);
        }, t);
        const frameBuf = await page.screenshot({ type: 'jpeg', quality: 90 });
        if (i === 0 && !thumbCaptured && f === thumbTargetFrame) {
          await fs.writeFile(outThumb, frameBuf);
          thumbCaptured = true;
        }
        if (!ffmpegProc.stdin.write(frameBuf)) {
          await once(ffmpegProc.stdin, 'drain');
        }
        totalFrames += 1;
      }
    }

    ffmpegProc.stdin.end();
    await ffmpegDone;
    await context.close();
  } catch (err) {
    try {
      ffmpegProc.kill('SIGKILL');
    } catch {
      // ignore
    }
    throw err;
  } finally {
    await browser.close().catch(() => {});
    assetServer.close();
  }

  return { totalFrames, thumbCaptured, sceneTimings };
}

async function runRenderPipeline(payload) {
  const {
    uid,
    brandId,
    jobId,
    jobToken,
    title = 'VideoTurbo',
    aspectRatio = '9:16',
    telemetryCallbackUrl,
  } = payload;

  const t0 = Date.now();
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), `vt-render-${jobId || 'job'}-`));
  const outMp4 = path.join(tmpDir, 'final.mp4');
  const outThumb = path.join(tmpDir, 'thumb.jpg');
  const size = aspectRatio === '16:9' ? '1280x720' : aspectRatio === '1:1' ? '1080x1080' : '720x1280';

  activeJobs += 1;
  logRenderEvent('render_async', 'started', { jobId: jobId || null, aspectRatio, size });
  try {
    await sendTelemetry(telemetryCallbackUrl, {
      uid,
      brandId,
      jobToken,
      status: 'rendering',
      progress: 75,
      currentStep: `Passo 8 · Renderizando blocos (${size} @ 24fps)`,
    });

    await execFileAsync('ffmpeg', [
      '-y',
      '-f', 'lavfi',
      '-i', `color=c=#050505:s=${size}:d=4:r=24`,
      '-f', 'lavfi',
      '-i', 'anullsrc=r=44100:cl=stereo',
      '-shortest',
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '128k',
      outMp4,
    ]);

    await execFileAsync('ffmpeg', ['-y', '-i', outMp4, '-vframes', '1', outThumb]);

    const stat = await fs.stat(outMp4);
    const durationSec = Number(((Date.now() - t0) / 1000).toFixed(2));
    logRenderEvent('render_async', 'completed', {
      jobId: jobId || null,
      aspectRatio,
      sizeBytes: stat.size,
      durationSec,
    });
    await sendTelemetry(telemetryCallbackUrl, {
      uid,
      brandId,
      jobToken,
      status: 'mixing',
      progress: 92,
      currentStep: `Passo 11 · Mixagem concluída (${Math.round(stat.size / 1024)} KB) · ${title}`,
      durationMs: Date.now() - t0,
    });
  } catch (err) {
    logRenderEvent('render_async', 'error', {
      jobId: jobId || null,
      aspectRatio,
      durationSec: Number(((Date.now() - t0) / 1000).toFixed(2)),
      error: err?.message || 'falha desconhecida',
    });
    await sendTelemetry(telemetryCallbackUrl, {
      uid,
      brandId,
      jobToken,
      status: 'failed',
      progress: 0,
      currentStep: `Erro no render-worker: ${err?.message || 'falha desconhecida'}`,
    });
  } finally {
    activeJobs = Math.max(0, activeJobs - 1);
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  try {
    if (req.method === 'GET' && req.url === '/health') {
      const mem = process.memoryUsage();
      res.writeHead(200);
      res.end(
        JSON.stringify({
          ok: true,
          worker: 'render-worker',
          type: 'cpu-only',
          runtime: process.version,
          playwrightAvailable,
          hasLocalGsap: Boolean(cachedGsapSource),
          rssMb: Math.round(mem.rss / 1024 / 1024),
          heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
          heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
          osFreeMemMb: Math.round(os.freemem() / 1024 / 1024),
          osTotalMemMb: Math.round(os.totalmem() / 1024 / 1024),
          cpuCount: os.cpus().length,
          loadAvg: os.loadavg().map((n) => Number(n.toFixed(2))),
          uptimeSec: Math.round((Date.now() - STARTED_AT) / 1000),
          activeJobs,
          service: SERVICE_NAME,
          revision: REVISION_NAME,
          ffmpegVersion: cachedFfmpegVersion,
          checkedAt: new Date().toISOString(),
        })
      );
      return;
    }

    if (req.method === 'POST' && req.url === '/render/sync') {
      if (!checkWorkerAuth(req, res)) return;
      const payload = await readJsonBody(req, 12 * 1024 * 1024);
      const {
        jobId = `job_${Date.now()}`,
        aspectRatio = '9:16',
        narrationAudioUrl = '',
        bgmAudioUrl = '',
        bgmVolume = 0.16,
        durationSec = 10,
        fps: requestedFps = 24,
        renderScale = 2,
        styleCssSkinOverride = '',
        styleGoogleFontsUrl = '',
        captionThemeId = 'hormozi-pop',
        brandPalette = { primary: '#F5B800', accent: '#FAFAFA' },
        sfxEvents = [],
        scenes = [],
        uploadSignedUrl = '',
        thumbUploadSignedUrl = '',
      } = payload;

      const safeAudioUrl = narrationAudioUrl
        ? await assertSafePublicUrl(narrationAudioUrl, 'narrationAudioUrl')
        : '';
      const safeBgmUrl = bgmAudioUrl ? await assertSafePublicUrl(bgmAudioUrl, 'bgmAudioUrl') : '';
      const safeVideoPut = uploadSignedUrl
        ? await assertSafePublicUrl(uploadSignedUrl, 'uploadSignedUrl')
        : '';
      const safeThumbPut = thumbUploadSignedUrl
        ? await assertSafePublicUrl(thumbUploadSignedUrl, 'thumbUploadSignedUrl')
        : '';

      const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), `vt-sync-${jobId}-`));
      const outMp4 = path.join(tmpDir, 'final.mp4');
      const outThumb = path.join(tmpDir, 'thumb.jpg');
      const mergedVideoPath = path.join(tmpDir, 'visual_track.mp4');
      const audioPath = path.join(tmpDir, 'narration.audio');
      const bgmPath = path.join(tmpDir, 'bgm.audio');
      const [width, height] =
        aspectRatio === '16:9' ? [1280, 720] : aspectRatio === '1:1' ? [960, 960] : [720, 1280];
      const size = `${width}x${height}`;
      const fps = Math.max(15, Math.min(30, Number(requestedFps) || 24));

      const syncT0 = Date.now();
      activeJobs += 1;
      const scenesList = Array.isArray(scenes) ? scenes : [];
      const hasEffectTemplates = scenesList.some(
        (s) => typeof s?.htmlInjected === 'string' && s.htmlInjected.trim().length > 20
      );

      logRenderEvent('render_sync', 'started', {
        jobId,
        aspectRatio,
        size,
        fps,
        sceneCount: scenesList.length,
        hasEffectTemplates,
        playwrightAvailable,
        hasAudioUrl: Boolean(safeAudioUrl),
        hasBgmUrl: Boolean(safeBgmUrl),
      });

      try {
        let hasAudio = false;
        let actualAudioDur = 0;
        if (safeAudioUrl) {
          const audioRes = await fetch(safeAudioUrl, { signal: AbortSignal.timeout(30_000) });
          if (audioRes.ok) {
            const buf = Buffer.from(await audioRes.arrayBuffer());
            await fs.writeFile(audioPath, buf);
            hasAudio = buf.byteLength > 256;
            if (hasAudio) {
              try {
                const { stdout } = await execFileAsync('ffprobe', [
                  '-v', 'error',
                  '-show_entries', 'format=duration',
                  '-of', 'default=noprint_wrappers=1:nokey=1',
                  audioPath,
                ]);
                const parsedDur = parseFloat(String(stdout || '').trim());
                if (Number.isFinite(parsedDur) && parsedDur > 0.5) {
                  actualAudioDur = parsedDur;
                }
              } catch {
                // mantém durationSec
              }
            }
          }
        }

        let hasBgm = false;
        if (safeBgmUrl) {
          try {
            const bgmRes = await fetch(safeBgmUrl, { signal: AbortSignal.timeout(25_000) });
            if (bgmRes.ok) {
              const buf = Buffer.from(await bgmRes.arrayBuffer());
              await fs.writeFile(bgmPath, buf);
              hasBgm = buf.byteLength > 256;
            }
          } catch {
            // BGM opcional
          }
        }

        const targetTotalDur = Math.max(
          3,
          Math.min(240, actualAudioDur > 0 ? actualAudioDur : Number(durationSec) || 10)
        );

        let hasVisualTrack = false;
        let thumbCaptured = false;
        let renderMode = 'ffmpeg-fallback';
        let totalFrames = 0;
        let sceneTimings = [];

        // 1. Caminho principal: Renderização FIEL do Modelo Temporário via Playwright Chromium + GSAP + Legendas
        if (playwrightAvailable && scenesList.length > 0 && hasEffectTemplates) {
          const pwRes = await renderScenesWithPlaywright({
            scenesList,
            aspectRatio,
            targetTotalDur,
            fps,
            renderScale,
            styleCssSkinOverride,
            styleGoogleFontsUrl,
            brandPalette,
            captionThemeId,
            tmpDir,
            mergedVideoPath,
            outThumb,
          });
          hasVisualTrack = true;
          thumbCaptured = pwRes.thumbCaptured;
          totalFrames = pwRes.totalFrames;
          sceneTimings = pwRes.sceneTimings || [];
          renderMode = 'playwright-temporary-model';
        } else if (scenesList.length > 0) {
          // Fallback apenas quando o chamador legado não enviar htmlTemplate do efeito
          await execFileAsync('ffmpeg', [
            '-y',
            '-f', 'lavfi',
            '-i', `color=c=#09090b:s=${size}:d=${targetTotalDur}:r=${fps}`,
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-pix_fmt', 'yuv420p',
            '-an',
            mergedVideoPath,
          ]);
          hasVisualTrack = true;
        }

        // 1B. Pré-baixa todos os arquivos SFX únicos para mixagem sincronizada ao milissegundo
        const sfxList = Array.isArray(sfxEvents) ? sfxEvents.slice(0, 48) : [];
        const sfxDir = path.join(tmpDir, 'sfx');
        await fs.mkdir(sfxDir, { recursive: true });
        const sfxUrlToPath = new Map();
        const uniqueSfxUrls = Array.from(
          new Set(sfxList.map((e) => (typeof e?.url === 'string' && e.url.startsWith('http') ? e.url : '')).filter(Boolean))
        );
        let sfxFileIdx = 0;
        await Promise.all(
          uniqueSfxUrls.map(async (rawSfxUrl) => {
            try {
              const safeSfx = await assertSafePublicUrl(rawSfxUrl, 'sfxEventUrl');
              const sRes = await fetch(safeSfx, { signal: AbortSignal.timeout(20_000) });
              if (!sRes.ok) return;
              const sBuf = Buffer.from(await sRes.arrayBuffer());
              if (sBuf.byteLength < 128) return;
              const ext = /\.ogg(\?|$)/i.test(safeSfx) ? 'ogg' : /\.wav(\?|$)/i.test(safeSfx) ? 'wav' : 'mp3';
              const sPath = path.join(sfxDir, `sfx_${++sfxFileIdx}.${ext}`);
              await fs.writeFile(sPath, sBuf);
              sfxUrlToPath.set(rawSfxUrl, sPath);
            } catch {
              // ignora SFX com falha de download
            }
          })
        );

        const resolvedSfxCues = [];
        for (const ev of sfxList) {
          const localPath = ev?.url ? sfxUrlToPath.get(ev.url) : null;
          if (!localPath) continue;
          const scIdx = Math.max(0, Number(ev.sceneIndex || 0));
          const timing = sceneTimings[scIdx];
          const baseStart = timing ? timing.startSec : scIdx * (targetTotalDur / Math.max(1, scenesList.length));
          const scaleFactor = timing ? timing.durScale : 1;
          const startMs = Math.max(0, Math.round((baseStart + Math.max(0, Number(ev.offsetInSceneSec || 0)) * scaleFactor) * 1000));
          const vol = Math.max(0.12, Math.min(0.65, Number(ev.volume ?? 0.36)));
          resolvedSfxCues.push({ localPath, startMs, vol });
        }
        const sfxAppliedCount = resolvedSfxCues.length;

        // 2. Mixagem final de vídeo + áudio (Narração + BGM + SFX sincronizados · -14 LUFS)
        if (hasVisualTrack && (hasAudio || hasBgm || sfxAppliedCount > 0)) {
          const ffArgs = ['-y', '-i', mergedVideoPath];
          const filterParts = [];
          const mixLabels = [];
          let nextInputIdx = 1;

          if (hasAudio) {
            ffArgs.push('-i', audioPath);
            filterParts.push(
              `[${nextInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=1.0[narr]`
            );
            mixLabels.push('[narr]');
            nextInputIdx += 1;
          } else {
            ffArgs.push('-f', 'lavfi', '-i', `anullsrc=r=44100:cl=stereo:d=${targetTotalDur}`);
            filterParts.push(
              `[${nextInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo[base_sil]`
            );
            mixLabels.push('[base_sil]');
            nextInputIdx += 1;
          }

          if (hasBgm) {
            const clampedBgmVol = Math.max(0.04, Math.min(0.4, Number(bgmVolume) || 0.16));
            ffArgs.push('-stream_loop', '-1', '-i', bgmPath);
            filterParts.push(
              `[${nextInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=${clampedBgmVol}[bgm]`
            );
            mixLabels.push('[bgm]');
            nextInputIdx += 1;
          }

          for (let s = 0; s < resolvedSfxCues.length; s++) {
            const cue = resolvedSfxCues[s];
            ffArgs.push('-i', cue.localPath);
            const lbl = `[sfx${s}]`;
            filterParts.push(
              `[${nextInputIdx}:a]aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,volume=${cue.vol},adelay=${cue.startMs}|${cue.startMs}${lbl}`
            );
            mixLabels.push(lbl);
            nextInputIdx += 1;
          }

          if (mixLabels.length === 1) {
            filterParts.push(`${mixLabels[0]}loudnorm=I=-14:TP=-1.5:LRA=11[aout]`);
          } else {
            filterParts.push(
              `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:normalize=0:dropout_transition=0,alimiter=limit=0.95,loudnorm=I=-14:TP=-1.5:LRA=11[aout]`
            );
          }

          ffArgs.push(
            '-filter_complex', filterParts.join(';'),
            '-map', '0:v:0',
            '-map', '[aout]',
            '-shortest',
            '-c:v', 'copy',
            '-c:a', 'aac',
            '-b:a', '160k',
            '-movflags', '+faststart',
            outMp4
          );
          await execFileAsync('ffmpeg', ffArgs);
        } else if (hasVisualTrack) {
          await execFileAsync('ffmpeg', [
            '-y',
            '-i', mergedVideoPath,
            '-f', 'lavfi',
            '-i', 'anullsrc=r=44100:cl=stereo',
            '-map', '0:v:0',
            '-map', '1:a:0',
            '-shortest',
            '-c:v', 'copy',
            '-c:a', 'aac',
            '-b:a', '128k',
            '-movflags', '+faststart',
            outMp4,
          ]);
        } else {
          await execFileAsync('ffmpeg', [
            '-y',
            '-f', 'lavfi',
            '-i', `color=c=#09090b:s=${size}:d=${targetTotalDur}:r=${fps}`,
            '-f', 'lavfi',
            '-i', 'anullsrc=r=44100:cl=stereo',
            '-shortest',
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-pix_fmt', 'yuv420p',
            '-c:a', 'aac',
            '-b:a', '128k',
            '-movflags', '+faststart',
            outMp4,
          ]);
        }

        if (!thumbCaptured) {
          await execFileAsync('ffmpeg', ['-y', '-ss', '0.6', '-i', outMp4, '-vframes', '1', outThumb]).catch(
            () => execFileAsync('ffmpeg', ['-y', '-i', outMp4, '-vframes', '1', outThumb])
          );
        }

        const [mp4Buf, thumbBuf] = await Promise.all([fs.readFile(outMp4), fs.readFile(outThumb)]);

        if (safeVideoPut) {
          const putRes = await fetch(safeVideoPut, {
            method: 'PUT',
            headers: { 'Content-Type': 'video/mp4' },
            body: mp4Buf,
            signal: AbortSignal.timeout(60_000),
          });
          if (!putRes.ok) {
            throw new Error(`Falha ao enviar MP4 via Signed URL: HTTP ${putRes.status}`);
          }
          if (safeThumbPut) {
            await fetch(safeThumbPut, {
              method: 'PUT',
              headers: { 'Content-Type': 'image/jpeg' },
              body: thumbBuf,
              signal: AbortSignal.timeout(30_000),
            }).catch(() => {});
          }
          logRenderEvent('render_sync', 'completed', {
            jobId,
            renderMode,
            hasAudio,
            hasBgm,
            totalFrames,
            sceneCount: scenesList.length,
            sizeBytes: mp4Buf.byteLength,
            uploadedDirect: true,
            durationSec: Number(((Date.now() - syncT0) / 1000).toFixed(2)),
          });
          res.writeHead(200);
          res.end(
            JSON.stringify({
              ok: true,
              worker: 'render-worker',
              jobId,
              renderMode,
              hasAudio,
              hasBgm,
              totalFrames,
              sizeBytes: mp4Buf.byteLength,
              uploadedDirect: true,
            })
          );
          return;
        }

        logRenderEvent('render_sync', 'completed', {
          jobId,
          renderMode,
          hasAudio,
          hasBgm,
          sfxAppliedCount,
          totalFrames,
          sceneCount: scenesList.length,
          sizeBytes: mp4Buf.byteLength,
          uploadedDirect: false,
          durationSec: Number(((Date.now() - syncT0) / 1000).toFixed(2)),
        });
        res.writeHead(200);
        res.end(
          JSON.stringify({
            ok: true,
            worker: 'render-worker',
            jobId,
            renderMode,
            hasAudio,
            hasBgm,
            sfxAppliedCount,
            totalFrames,
            sizeBytes: mp4Buf.byteLength,
            videoDataUrl: `data:video/mp4;base64,${mp4Buf.toString('base64')}`,
            thumbDataUrl: `data:image/jpeg;base64,${thumbBuf.toString('base64')}`,
          })
        );
      } catch (err) {
        logRenderEvent('render_sync', 'error', {
          jobId,
          durationSec: Number(((Date.now() - syncT0) / 1000).toFixed(2)),
          error: err?.message || 'Erro ao renderizar MP4.',
        });
        res.writeHead(500);
        res.end(JSON.stringify({ ok: false, error: err?.message || 'Erro ao renderizar MP4.' }));
      } finally {
        activeJobs = Math.max(0, activeJobs - 1);
        await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
      }
      return;
    }

    if (req.method === 'POST' && req.url === '/render') {
      if (!checkWorkerAuth(req, res)) return;
      const payload = await readJsonBody(req);
      if (payload.telemetryCallbackUrl) {
        await assertSafePublicUrl(payload.telemetryCallbackUrl, 'telemetryCallbackUrl');
      }

      logRenderEvent('render_async', 'accepted', {
        jobId: payload.jobId || null,
        aspectRatio: payload.aspectRatio || '9:16',
      });

      runRenderPipeline(payload).catch((err) =>
        logRenderEvent('render_async', 'error', {
          jobId: payload.jobId || null,
          error: err?.message || String(err),
        })
      );

      res.writeHead(202);
      res.end(
        JSON.stringify({
          accepted: true,
          worker: 'render-worker',
          jobId: payload.jobId || null,
          stage: 'rendering',
        })
      );
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: 'Not found' }));
  } catch (err) {
    const code = Number(err?.statusCode) || 500;
    if (req.url !== '/health' && code >= 400) {
      logRenderEvent('http_request', 'error', {
        method: req.method,
        path: req.url,
        statusCode: code,
        error: err?.message || 'Internal worker error',
      });
    }
    if (!res.headersSent) {
      res.writeHead(code);
    }
    res.end(JSON.stringify({ ok: false, error: err?.message || 'Internal worker error' }));
  }
});

initRuntimeCapabilities().finally(() => {
  server.listen(PORT, () => {
    logRenderEvent('startup', 'ready', {
      port: PORT,
      ffmpegVersion: cachedFfmpegVersion,
      playwrightAvailable,
      hasLocalGsap: Boolean(cachedGsapSource),
    });
  });
});
