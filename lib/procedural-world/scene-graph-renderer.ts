/**
 * Compilador Visual Determinístico v2 — Vídeo Turbo v13.0
 *
 * Converte JSONs declarativos enriquecidos (`WorldSceneGraph`, `CharacterModularSpec`, `ObjectCompositeSpec`)
 * em SVG vetorial animado de alta precisão (60fps determinístico por `timeSec`), herdando a paleta
 * real da marca ativa e os filtros do estilo visual selecionado — SEM depender de SVG cru alucinado.
 */

import { hexToRgba, sanitizeSvgId, shadeHex, type BrandColorInput } from '@/lib/studio-2d';
import type {
  CharacterModularSpec,
  ObjectCompositePart,
  ObjectCompositeSpec,
  WorldLayerShape,
  WorldSceneGraph,
} from './scene-graph-types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(v) ? v : min));
}

function safeHex(raw: string | undefined, fallback: string): string {
  const s = String(raw || '').trim();
  if (/^#[0-9a-f]{3,8}$/i.test(s)) return s;
  return fallback;
}

// ============================================================================
// 1. COMPILADOR DE AMBIENTE MULTI-CAMADA (PARALLAX SCENE-GRAPH)
// ============================================================================

function renderWorldShapeSvg(
  shape: WorldLayerShape,
  w: number,
  h: number,
  uid: string,
  idx: number,
  accentColor: string,
  timeSec: number
): { defs: string; body: string } {
  const sx = (clamp(shape.x, -20, 120) / 100) * w;
  const sy = (clamp(shape.y, -20, 120) / 100) * h;
  const sw = Math.max(4, (clamp(shape.w, 1, 120) / 100) * w);
  const sh = Math.max(4, (clamp(shape.h, 1, 120) / 100) * h);
  const op = clamp(shape.opacity ?? 0.92, 0.05, 1);
  const rot = Number.isFinite(shape.rotation) ? Number(shape.rotation) : 0;
  const role = shape.materialRole || 'surface';
  const baseFill =
    role === 'accent' || role === 'emissive'
      ? safeHex(shape.fill, accentColor)
      : safeHex(shape.fill, '#181822');
  const gradTo = shape.gradientTo ? safeHex(shape.gradientTo, shadeHex(baseFill, -24)) : shadeHex(baseFill, -28);
  const stroke = shape.stroke ? safeHex(shape.stroke, shadeHex(baseFill, 22)) : 'none';
  const gradId = `${uid}_sg_${idx}`;
  const glowFilter =
    role === 'emissive' || (shape.glow && shape.glow > 0.15)
      ? ` filter="url(#${uid}_glow)"`
      : '';
  const tf = rot !== 0 ? ` transform="rotate(${rot.toFixed(1)} ${(sx + sw / 2).toFixed(1)} ${(sy + sh / 2).toFixed(1)})"` : '';

  const defs = `<linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${baseFill}"/><stop offset="100%" stop-color="${gradTo}"/></linearGradient>`;
  let inner = '';

  switch (shape.kind) {
    case 'skyline': {
      const cols = Math.max(4, Math.min(10, Math.round(sw / 36)));
      const colW = sw / cols;
      const parts: string[] = [];
      for (let i = 0; i < cols; i++) {
        const factor = 0.52 + ((Math.sin(i * 2.37 + idx) + 1) * 0.24);
        const bh = sh * factor;
        const bx = sx + i * colW + 2;
        const by = sy + sh - bh;
        parts.push(`<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${(colW - 4).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="url(#${gradId})" stroke="${stroke}" stroke-width="0.8"/>`);
        // Janelas luminosas sutis
        const winRows = Math.max(2, Math.floor(bh / 22));
        for (let r = 0; r < winRows; r++) {
          if ((i + r) % 2 === 0) {
            parts.push(`<rect x="${(bx + 5).toFixed(1)}" y="${(by + 8 + r * 18).toFixed(1)}" width="${Math.max(4, colW - 14).toFixed(1)}" height="5" rx="1" fill="${hexToRgba(accentColor, 0.32)}"/>`);
          }
        }
      }
      inner = parts.join('');
      break;
    }
    case 'arch': {
      const r = sw / 2;
      inner = `<path d="M${sx.toFixed(1)},${(sy + sh).toFixed(1)} L${sx.toFixed(1)},${(sy + r).toFixed(1)} A${r.toFixed(1)},${r.toFixed(1)} 0 0,1 ${(sx + sw).toFixed(1)},${(sy + r).toFixed(1)} L${(sx + sw).toFixed(1)},${(sy + sh).toFixed(1)} Z" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1.5"/>`;
      break;
    }
    case 'column': {
      inner = `
        <rect x="${(sx - 4).toFixed(1)}" y="${sy.toFixed(1)}" width="${(sw + 8).toFixed(1)}" height="10" rx="2" fill="${shadeHex(baseFill, 14)}"/>
        <rect x="${sx.toFixed(1)}" y="${(sy + 8).toFixed(1)}" width="${sw.toFixed(1)}" height="${Math.max(10, sh - 16).toFixed(1)}" fill="url(#${gradId})" stroke="${stroke}" stroke-width="1"/>
        <rect x="${(sx - 5).toFixed(1)}" y="${(sy + sh - 10).toFixed(1)}" width="${(sw + 10).toFixed(1)}" height="10" rx="2" fill="${shadeHex(baseFill, -12)}"/>
      `;
      break;
    }
    case 'window-grid': {
      const panesX = 3;
      const panesY = 4;
      const pw = (sw - 16) / panesX;
      const ph = (sh - 18) / panesY;
      const panes: string[] = [
        `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" rx="6" fill="${shadeHex(baseFill, -24)}" stroke="${stroke !== 'none' ? stroke : hexToRgba(accentColor, 0.35)}" stroke-width="1.5"/>`,
      ];
      for (let gx = 0; gx < panesX; gx++) {
        for (let gy = 0; gy < panesY; gy++) {
          panes.push(`<rect x="${(sx + 6 + gx * (pw + 2)).toFixed(1)}" y="${(sy + 6 + gy * (ph + 2)).toFixed(1)}" width="${(pw - 2).toFixed(1)}" height="${(ph - 2).toFixed(1)}" rx="2" fill="${hexToRgba(baseFill, 0.55)}"/>`);
        }
      }
      inner = panes.join('');
      break;
    }
    case 'mountain-ridge': {
      inner = `<polygon points="${sx.toFixed(1)},${(sy + sh).toFixed(1)} ${(sx + sw * 0.25).toFixed(1)},${(sy + sh * 0.22).toFixed(1)} ${(sx + sw * 0.48).toFixed(1)},${(sy + sh * 0.54).toFixed(1)} ${(sx + sw * 0.72).toFixed(1)},${sy.toFixed(1)} ${(sx + sw).toFixed(1)},${(sy + sh).toFixed(1)}" fill="url(#${gradId})"/>`;
      break;
    }
    case 'hills': {
      inner = `<path d="M${sx.toFixed(1)},${(sy + sh).toFixed(1)} Q${(sx + sw * 0.28).toFixed(1)},${sy.toFixed(1)} ${(sx + sw * 0.55).toFixed(1)},${(sy + sh * 0.45).toFixed(1)} T${(sx + sw).toFixed(1)},${(sy + sh).toFixed(1)} Z" fill="url(#${gradId})"/>`;
      break;
    }
    case 'trees': {
      const count = Math.max(2, Math.min(6, Math.round(sw / 45)));
      const step = sw / count;
      const trees: string[] = [];
      for (let i = 0; i < count; i++) {
        const cx = sx + step * (i + 0.5);
        const cy = sy + sh * 0.42;
        const r = Math.min(step * 0.44, sh * 0.36);
        trees.push(`<rect x="${(cx - 4).toFixed(1)}" y="${(cy + r * 0.6).toFixed(1)}" width="8" height="${(sh * 0.5).toFixed(1)}" fill="${shadeHex(baseFill, -38)}"/>`);
        trees.push(`<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="url(#${gradId})"/>`);
      }
      inner = trees.join('');
      break;
    }
    case 'studio-desk': {
      inner = `
        <rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="${Math.max(10, sh * 0.24).toFixed(1)}" rx="5" fill="${shadeHex(baseFill, 14)}" stroke="${hexToRgba(accentColor, 0.45)}" stroke-width="1.2"/>
        <rect x="${(sx + sw * 0.08).toFixed(1)}" y="${(sy + sh * 0.24).toFixed(1)}" width="${(sw * 0.84).toFixed(1)}" height="${(sh * 0.76).toFixed(1)}" rx="3" fill="url(#${gradId})"/>
        <rect x="${(sx + sw * 0.14).toFixed(1)}" y="${(sy + sh * 0.36).toFixed(1)}" width="${(sw * 0.72).toFixed(1)}" height="3" rx="1.5" fill="${hexToRgba(accentColor, 0.75)}"/>
      `;
      break;
    }
    case 'monitor-wall': {
      inner = `
        <rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" rx="10" fill="${shadeHex(baseFill, -30)}" stroke="${hexToRgba(accentColor, 0.6)}" stroke-width="2"/>
        <rect x="${(sx + 8).toFixed(1)}" y="${(sy + 8).toFixed(1)}" width="${Math.max(8, sw - 16).toFixed(1)}" height="${Math.max(8, sh - 16).toFixed(1)}" rx="6" fill="url(#${gradId})"/>
        <rect x="${(sx + 18).toFixed(1)}" y="${(sy + sh * 0.32).toFixed(1)}" width="${(sw * 0.46).toFixed(1)}" height="6" rx="3" fill="${hexToRgba(accentColor, 0.75)}"/>
        <rect x="${(sx + 18).toFixed(1)}" y="${(sy + sh * 0.5).toFixed(1)}" width="${(sw * 0.62).toFixed(1)}" height="4" rx="2" fill="${hexToRgba('#FFFFFF', 0.28)}"/>
      `;
      break;
    }
    case 'led-strip': {
      const pulse = 0.78 + Math.sin(timeSec * 2.2 + idx) * 0.2;
      inner = `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="${Math.max(3, sh).toFixed(1)}" rx="${(Math.min(sw, sh) / 2).toFixed(1)}" fill="${baseFill}" opacity="${(op * pulse).toFixed(2)}"/>`;
      break;
    }
    case 'curtain': {
      const folds = Math.max(3, Math.round(sw / 22));
      const fw = sw / folds;
      const parts: string[] = [];
      for (let i = 0; i < folds; i++) {
        parts.push(`<rect x="${(sx + i * fw).toFixed(1)}" y="${sy.toFixed(1)}" width="${(fw - 1).toFixed(1)}" height="${sh.toFixed(1)}" fill="${i % 2 === 0 ? baseFill : shadeHex(baseFill, -14)}"/>`);
      }
      inner = parts.join('');
      break;
    }
    case 'bookshelf': {
      const shelves = 4;
      const shelfH = sh / shelves;
      const parts: string[] = [
        `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" rx="4" fill="${shadeHex(baseFill, -22)}" stroke="${stroke}" stroke-width="1"/>`,
      ];
      for (let r = 0; r < shelves; r++) {
        const ry = sy + r * shelfH + shelfH - 4;
        parts.push(`<rect x="${(sx + 3).toFixed(1)}" y="${ry.toFixed(1)}" width="${(sw - 6).toFixed(1)}" height="4" fill="${shadeHex(baseFill, 12)}"/>`);
        for (let b = 0; b < 5; b++) {
          const bw = (sw - 18) / 5;
          const bh = shelfH * (0.55 + ((r + b) % 3) * 0.12);
          parts.push(`<rect x="${(sx + 6 + b * (bw + 1.5)).toFixed(1)}" y="${(ry - bh).toFixed(1)}" width="${Math.max(3, bw - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="1" fill="${(r + b) % 4 === 0 ? accentColor : shadeHex(baseFill, (b - 2) * 8)}"/>`);
        }
      }
      inner = parts.join('');
      break;
    }
    case 'clouds': {
      const cx = sx + sw * 0.5;
      const cy = sy + sh * 0.55;
      inner = `
        <ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(sw * 0.45).toFixed(1)}" ry="${(sh * 0.35).toFixed(1)}" fill="${baseFill}"/>
        <circle cx="${(cx - sw * 0.2).toFixed(1)}" cy="${(cy - sh * 0.12).toFixed(1)}" r="${(sh * 0.34).toFixed(1)}" fill="${baseFill}"/>
        <circle cx="${(cx + sw * 0.18).toFixed(1)}" cy="${(cy - sh * 0.08).toFixed(1)}" r="${(sh * 0.28).toFixed(1)}" fill="${baseFill}"/>
      `;
      break;
    }
    case 'beam':
    case 'spotlight': {
      inner = `<polygon points="${(sx + sw * 0.38).toFixed(1)},${sy.toFixed(1)} ${(sx + sw * 0.62).toFixed(1)},${sy.toFixed(1)} ${(sx + sw).toFixed(1)},${(sy + sh).toFixed(1)} ${sx.toFixed(1)},${(sy + sh).toFixed(1)}" fill="url(#${gradId})"/>`;
      break;
    }
    case 'ring': {
      const r = Math.min(sw, sh) / 2;
      inner = `<circle cx="${(sx + sw / 2).toFixed(1)}" cy="${(sy + sh / 2).toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${baseFill}" stroke-width="${Math.max(2, r * 0.09).toFixed(1)}"/>`;
      break;
    }
    case 'orb': {
      const r = Math.min(sw, sh) / 2;
      inner = `<circle cx="${(sx + sw / 2).toFixed(1)}" cy="${(sy + sh / 2).toFixed(1)}" r="${r.toFixed(1)}" fill="url(#${gradId})"/>`;
      break;
    }
    case 'panel':
    default: {
      inner = `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" rx="8" fill="url(#${gradId})" stroke="${stroke !== 'none' ? stroke : hexToRgba(accentColor, 0.22)}" stroke-width="1.2"/>`;
      break;
    }
  }

  return {
    defs,
    body: `<g opacity="${op.toFixed(2)}"${glowFilter}${tf}>${inner}</g>`,
  };
}

export function renderWorldSceneGraphSvg(
  graph: WorldSceneGraph,
  timeSec: number,
  aspectRatio: '9:16' | '16:9' | '1:1' = '9:16',
  brandPalette?: BrandColorInput | null
): string {
  const w = aspectRatio === '16:9' ? 640 : aspectRatio === '1:1' ? 480 : 360;
  const h = aspectRatio === '16:9' ? 360 : aspectRatio === '1:1' ? 480 : 640;
  const uid = sanitizeSvgId(`wsg_${aspectRatio}`);

  const accent = safeHex(brandPalette?.accent || brandPalette?.primary || graph.lighting?.keyColor, '#D4AF37');
  const skyTop = safeHex(graph.sky?.topColor, '#07070B');
  const skyMid = safeHex(graph.sky?.midColor, shadeHex(skyTop, 10));
  const skyBot = safeHex(graph.sky?.bottomColor, '#141420');
  const keyColor = safeHex(graph.lighting?.keyColor, accent);
  const rimColor = safeHex(graph.lighting?.rimColor, '#60A5FA');
  const groundY = (clamp(graph.groundPlane?.groundY ?? 78, 56, 88) / 100) * h;
  const floorColor = safeHex(graph.groundPlane?.floorColor, '#0C0C12');
  const reflectivity = clamp(graph.groundPlane?.reflectivity ?? 0.35, 0, 1);

  const defsParts: string[] = [
    `<linearGradient id="${uid}_sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${skyTop}"/>
      <stop offset="55%" stop-color="${skyMid}"/>
      <stop offset="100%" stop-color="${skyBot}"/>
    </linearGradient>`,
    `<linearGradient id="${uid}_floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${shadeHex(floorColor, 14)}"/>
      <stop offset="100%" stop-color="${shadeHex(floorColor, -18)}"/>
    </linearGradient>`,
    `<filter id="${uid}_glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="5" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>`,
    `<radialGradient id="${uid}_vig" cx="50%" cy="46%" r="72%">
      <stop offset="45%" stop-color="rgba(0,0,0,0)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,${clamp(graph.atmosphere?.vignetteStrength ?? 0.45, 0, 0.85).toFixed(2)})"/>
    </radialGradient>`,
  ];

  // Radial Glow no céu
  const glowCfg = graph.sky?.radialGlow;
  let glowMarkup = '';
  if (glowCfg) {
    const gx = clamp(glowCfg.x ?? 50, 0, 100);
    const gy = clamp(glowCfg.y ?? 35, 0, 100);
    const gr = clamp(glowCfg.radius ?? 45, 10, 90);
    const gColor = safeHex(glowCfg.color, keyColor);
    const gInt = clamp(glowCfg.intensity ?? 0.45, 0.05, 1);
    defsParts.push(`<radialGradient id="${uid}_rg" cx="${gx}%" cy="${gy}%" r="${gr}%">
      <stop offset="0%" stop-color="${hexToRgba(gColor, gInt)}"/>
      <stop offset="100%" stop-color="${hexToRgba(gColor, 0)}"/>
    </radialGradient>`);
    glowMarkup = `<rect x="0" y="0" width="${w}" height="${h}" fill="url(#${uid}_rg)"/>`;
  }

  // Camadas Parallax ordenadas por profundidade (menor depth = fundo)
  const layers = Array.isArray(graph.parallaxLayers)
    ? [...graph.parallaxLayers].sort((a, b) => (a.depth ?? 0.5) - (b.depth ?? 0.5))
    : [];

  let shapeCounter = 0;
  const layerMarkups = layers.map((layer, lIdx) => {
    const depth = clamp(layer.depth ?? 0.5, 0.05, 1);
    const dx = Math.sin(timeSec * 0.45) * depth * 12;
    const blur = clamp(layer.blurPx ?? (depth < 0.35 ? 2 : 0), 0, 8);
    let blurAttr = '';
    if (blur > 0.2) {
      const fId = `${uid}_lb_${lIdx}`;
      defsParts.push(`<filter id="${fId}"><feGaussianBlur stdDeviation="${blur.toFixed(1)}"/></filter>`);
      blurAttr = ` filter="url(#${fId})"`;
    }
    const shapesHtml = (Array.isArray(layer.shapes) ? layer.shapes : [])
      .slice(0, 16)
      .map((sh) => {
        const res = renderWorldShapeSvg(sh, w, h, uid, shapeCounter++, accent, timeSec);
        defsParts.push(res.defs);
        return res.body;
      })
      .join('');
    return `<g opacity="${clamp(layer.opacity ?? 1, 0.1, 1).toFixed(2)}" transform="translate(${dx.toFixed(2)}, 0)"${blurAttr}>${shapesHtml}</g>`;
  });

  // Grade de perspectiva opcional no chão
  let gridMarkup = '';
  if (graph.groundPlane?.perspectiveGrid || graph.groundPlane?.surfaceTexture === 'blueprint-grid') {
    const lines: string[] = [];
    const vpX = w / 2;
    for (let i = -5; i <= 5; i++) {
      lines.push(`<line x1="${(vpX + i * 24).toFixed(1)}" y1="${groundY.toFixed(1)}" x2="${(vpX + i * 110).toFixed(1)}" y2="${h}" stroke="${hexToRgba(accent, 0.22)}" stroke-width="1"/>`);
    }
    for (let r = 1; r <= 5; r++) {
      const ry = groundY + ((h - groundY) * (r * r)) / 25;
      lines.push(`<line x1="0" y1="${ry.toFixed(1)}" x2="${w}" y2="${ry.toFixed(1)}" stroke="${hexToRgba(accent, 0.18)}" stroke-width="1"/>`);
    }
    gridMarkup = `<g>${lines.join('')}</g>`;
  }

  // Feixes volumétricos de luz (god-rays)
  let beamsMarkup = '';
  if (graph.lighting?.volumetricBeams) {
    const dir = graph.lighting.direction || 'top-left';
    const x1 = dir === 'top-right' ? w * 0.82 : dir === 'top-center' ? w * 0.5 : w * 0.18;
    beamsMarkup = `<g opacity="0.22" filter="url(#${uid}_glow)">
      <polygon points="${(x1 - 24).toFixed(1)},0 ${(x1 + 24).toFixed(1)},0 ${(w * 0.85).toFixed(1)},${groundY.toFixed(1)} ${(w * 0.15).toFixed(1)},${groundY.toFixed(1)}" fill="${keyColor}"/>
    </g>`;
  }

  // Clima / Partículas (dust, bokeh, rain, sparks, stars, fireflies)
  const weather = graph.atmosphere?.weather || 'dust';
  let weatherMarkup = '';
  if (weather !== 'none') {
    const items: string[] = [];
    const count = weather === 'rain' ? 28 : 18;
    for (let i = 0; i < count; i++) {
      const seed = i * 97.3;
      const px = ((seed * 13.7 + (weather === 'rain' ? -timeSec * 40 : Math.sin(timeSec + i) * 14)) % w + w) % w;
      const py = ((seed * 7.1 + timeSec * (weather === 'rain' ? 220 : 18)) % h + h) % h;
      if (weather === 'rain') {
        items.push(`<line x1="${px.toFixed(1)}" y1="${py.toFixed(1)}" x2="${(px - 4).toFixed(1)}" y2="${(py + 16).toFixed(1)}" stroke="${hexToRgba(rimColor, 0.45)}" stroke-width="1.2"/>`);
      } else if (weather === 'bokeh') {
        const r = 6 + (i % 5) * 4;
        items.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r}" fill="${hexToRgba(i % 2 === 0 ? keyColor : rimColor, 0.18)}"/>`);
      } else {
        const r = weather === 'sparks' ? 2.2 : 1.8;
        items.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r}" fill="${hexToRgba(keyColor, 0.55)}"/>`);
      }
    }
    weatherMarkup = `<g>${items.join('')}</g>`;
  }

  // Neblina de horizonte
  const fogDensity = clamp(graph.atmosphere?.fogDensity ?? 0.25, 0, 0.85);
  const fogColor = safeHex(graph.atmosphere?.fogColor, keyColor);
  const fogMarkup =
    fogDensity > 0.02
      ? `<rect x="0" y="${(groundY - h * 0.18).toFixed(1)}" width="${w}" height="${(h * 0.26).toFixed(1)}" fill="${hexToRgba(fogColor, fogDensity * 0.35)}" filter="url(#${uid}_glow)"/>`
      : '';

  // Reflexo sutil no chão
  const floorReflect =
    reflectivity > 0.05
      ? `<ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(groundY + (h - groundY) * 0.35).toFixed(1)}" rx="${(w * 0.38).toFixed(1)}" ry="${((h - groundY) * 0.25).toFixed(1)}" fill="${hexToRgba(keyColor, reflectivity * 0.22)}" filter="url(#${uid}_glow)"/>`
      : '';

  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>${defsParts.join('')}</defs>
    <rect x="0" y="0" width="${w}" height="${h}" fill="url(#${uid}_sky)"/>
    ${glowMarkup}
    ${layerMarkups.join('')}
    ${beamsMarkup}
    ${fogMarkup}
    <rect x="0" y="${groundY.toFixed(1)}" width="${w}" height="${(h - groundY).toFixed(1)}" fill="url(#${uid}_floor)"/>
    <line x1="0" y1="${groundY.toFixed(1)}" x2="${w}" y2="${groundY.toFixed(1)}" stroke="${hexToRgba(keyColor, 0.45)}" stroke-width="1.5"/>
    ${floorReflect}
    ${gridMarkup}
    ${weatherMarkup}
    <rect x="0" y="0" width="${w}" height="${h}" fill="url(#${uid}_vig)"/>
  </svg>`;
}

// ============================================================================
// 2. COMPILADOR DE PERSONAGEM MODULAR EM CAMADAS
// ============================================================================

export function renderCharacterModularSvg(
  spec: CharacterModularSpec,
  timeSec: number,
  isSpeaking = false,
  brandPalette?: BrandColorInput | null
): string {
  const uid = sanitizeSvgId('char_mod');
  const headScale = clamp(spec.proportions?.headScale ?? 1.0, 0.78, 1.35);
  const shoulderW = clamp(spec.proportions?.shoulderWidth ?? 1.0, 0.8, 1.3);
  const eyeScale = clamp(spec.proportions?.eyeScale ?? 1.0, 0.75, 1.45);
  const outlineW = clamp(spec.proportions?.outlineWeight ?? 1.4, 0.6, 3.0);

  const skin = safeHex(spec.anatomy?.skinTone, '#E8B89A');
  const hair = safeHex(spec.anatomy?.hairColor, '#261C1A');
  const eyeColor = safeHex(spec.anatomy?.eyeColor, '#1E293B');
  const topColor = safeHex(spec.outfit?.topColor, brandPalette?.primary || '#18181B');
  const accentColor = safeHex(spec.outfit?.accentColor, brandPalette?.accent || '#D4AF37');
  const bottomColor = safeHex(spec.outfit?.bottomColor, '#111116');
  const ink = shadeHex(topColor, -42);

  const breathY = Math.sin(timeSec * 2.6) * 2.5;
  const headBob = Math.sin(timeSec * 2.6 - 0.5) * 2.2;
  const blink = Math.sin(timeSec * 1.1) > 0.96 ? 0.14 : 1;
  const mouthOpen = isSpeaking ? 4 + Math.abs(Math.sin(timeSec * 12)) * 6 : 2;

  const isBust = spec.framing === 'editorial-bust';
  const torsoTop = 148 + breathY;
  const torsoW = 84 * shoulderW;
  const torsoH = isBust ? 130 : 94;

  // Cabelo
  let hairSvg = '';
  const hs = spec.anatomy?.hairStyle || 'short-fade';
  if (hs === 'wavy' || hs === 'bob') {
    hairSvg = `<path d="M76,94 C72,56 168,56 164,94 L168,${hs === 'wavy' ? 148 : 126} C152,138 148,118 148,100 C138,76 102,76 92,100 C92,118 88,138 72,${hs === 'wavy' ? 148 : 126} Z" fill="${hair}" stroke="${ink}" stroke-width="${outlineW}"/>`;
  } else if (hs === 'bun') {
    hairSvg = `<circle cx="120" cy="48" r="18" fill="${hair}" stroke="${ink}" stroke-width="${outlineW}"/><path d="M80,92 C80,58 160,58 160,92 C146,78 94,78 80,92 Z" fill="${hair}"/>`;
  } else if (hs === 'spiky') {
    hairSvg = `<polygon points="80,92 88,58 106,70 120,46 136,68 154,54 160,92 142,80 98,80" fill="${hair}" stroke="${ink}" stroke-width="${outlineW}"/>`;
  } else if (hs === 'robot-dome') {
    hairSvg = `<path d="M78,94 C78,52 162,52 162,94 Z" fill="${shadeHex(topColor, 18)}" stroke="${accentColor}" stroke-width="2"/><circle cx="120" cy="52" r="5" fill="${accentColor}"/>`;
  } else if (hs === 'animal-ears') {
    hairSvg = `<polygon points="84,82 74,42 106,66" fill="${hair}" stroke="${ink}" stroke-width="${outlineW}"/><polygon points="156,82 166,42 134,66" fill="${hair}" stroke="${ink}" stroke-width="${outlineW}"/>`;
  } else {
    hairSvg = `<path d="M80,94 C80,58 160,58 160,94 C146,76 94,76 80,94 Z" fill="${hair}" stroke="${ink}" stroke-width="${outlineW}"/>`;
  }

  // Olhos
  const es = spec.anatomy?.eyeStyle || 'expressive';
  let eyesSvg = '';
  if (es === 'visor') {
    eyesSvg = `<rect x="88" y="92" width="64" height="18" rx="9" fill="${accentColor}" opacity="0.92" stroke="${ink}" stroke-width="1.5"/>`;
  } else if (es === 'glasses' || spec.outfit?.accessory === 'glasses') {
    eyesSvg = `
      <ellipse cx="104" cy="100" rx="${(5.2 * eyeScale).toFixed(1)}" ry="${(5.8 * eyeScale * blink).toFixed(1)}" fill="${eyeColor}"/>
      <ellipse cx="136" cy="100" rx="${(5.2 * eyeScale).toFixed(1)}" ry="${(5.8 * eyeScale * blink).toFixed(1)}" fill="${eyeColor}"/>
      <rect x="91" y="91" width="26" height="18" rx="5" fill="none" stroke="${accentColor}" stroke-width="2.2"/>
      <rect x="123" y="91" width="26" height="18" rx="5" fill="none" stroke="${accentColor}" stroke-width="2.2"/>
      <line x1="117" y1="100" x2="123" y2="100" stroke="${accentColor}" stroke-width="2"/>
    `;
  } else {
    eyesSvg = `
      <ellipse cx="104" cy="100" rx="${(5.4 * eyeScale).toFixed(1)}" ry="${(6.2 * eyeScale * blink).toFixed(1)}" fill="${eyeColor}"/>
      <ellipse cx="136" cy="100" rx="${(5.4 * eyeScale).toFixed(1)}" ry="${(6.2 * eyeScale * blink).toFixed(1)}" fill="${eyeColor}"/>
      <circle cx="102" cy="98" r="1.8" fill="#FFFFFF"/>
      <circle cx="134" cy="98" r="1.8" fill="#FFFFFF"/>
    `;
  }

  // Boca por expressão
  const expr = spec.anatomy?.expression || 'confident';
  const mouthSvg =
    expr === 'surprised'
      ? `<ellipse cx="120" cy="122" rx="6" ry="${Math.max(5, mouthOpen).toFixed(1)}" fill="#3B1A22"/>`
      : expr === 'focused'
        ? `<line x1="110" y1="122" x2="130" y2="122" stroke="#3B1A22" stroke-width="2.6" stroke-linecap="round"/>`
        : `<path d="M108,119 Q120,${(126 + mouthOpen).toFixed(1)} 132,119" fill="${isSpeaking ? '#3B1A22' : 'none'}" stroke="#3B1A22" stroke-width="2.6" stroke-linecap="round"/>`;

  // Acessório
  let accSvg = '';
  if (spec.outfit?.accessory === 'tie') {
    accSvg = `<polygon points="116,${(torsoTop + 8).toFixed(1)} 124,${(torsoTop + 8).toFixed(1)} 127,${(torsoTop + 56).toFixed(1)} 120,${(torsoTop + 66).toFixed(1)} 113,${(torsoTop + 56).toFixed(1)}" fill="${accentColor}"/>`;
  } else if (spec.outfit?.accessory === 'headset') {
    accSvg = `<path d="M78,96 C78,56 162,56 162,96" fill="none" stroke="${accentColor}" stroke-width="4"/><rect x="72" y="92" width="10" height="20" rx="4" fill="${accentColor}"/><rect x="158" y="92" width="10" height="20" rx="4" fill="${accentColor}"/>`;
  } else if (spec.outfit?.accessory === 'badge') {
    accSvg = `<rect x="${(120 + torsoW * 0.16).toFixed(1)}" y="${(torsoTop + 26).toFixed(1)}" width="16" height="11" rx="3" fill="${accentColor}"/>`;
  }

  // Pernas (quando full-body-rig)
  const legsSvg = isBust
    ? ''
    : `
      <rect x="96" y="${(torsoTop + torsoH - 4).toFixed(1)}" width="18" height="62" rx="9" fill="${bottomColor}" stroke="${ink}" stroke-width="${outlineW}"/>
      <rect x="126" y="${(torsoTop + torsoH - 4).toFixed(1)}" width="18" height="62" rx="9" fill="${bottomColor}" stroke="${ink}" stroke-width="${outlineW}"/>
    `;

  const armWave = Math.sin(timeSec * 3.2) * 8;

  return `<svg viewBox="0 0 240 320" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="${uid}_top" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${shadeHex(topColor, 14)}"/>
        <stop offset="100%" stop-color="${shadeHex(topColor, -14)}"/>
      </linearGradient>
    </defs>
    ${legsSvg}
    <!-- Braços articulados -->
    <g transform="rotate(${(-10 + armWave).toFixed(1)} ${(120 - torsoW / 2).toFixed(1)} ${(torsoTop + 16).toFixed(1)})">
      <rect x="${(120 - torsoW / 2 - 16).toFixed(1)}" y="${(torsoTop + 10).toFixed(1)}" width="18" height="68" rx="9" fill="url(#${uid}_top)" stroke="${ink}" stroke-width="${outlineW}"/>
      <circle cx="${(120 - torsoW / 2 - 7).toFixed(1)}" cy="${(torsoTop + 80).toFixed(1)}" r="8" fill="${skin}"/>
    </g>
    <g transform="rotate(${(10 - armWave * 0.7).toFixed(1)} ${(120 + torsoW / 2).toFixed(1)} ${(torsoTop + 16).toFixed(1)})">
      <rect x="${(120 + torsoW / 2 - 2).toFixed(1)}" y="${(torsoTop + 10).toFixed(1)}" width="18" height="68" rx="9" fill="url(#${uid}_top)" stroke="${ink}" stroke-width="${outlineW}"/>
      <circle cx="${(120 + torsoW / 2 + 7).toFixed(1)}" cy="${(torsoTop + 80).toFixed(1)}" r="8" fill="${skin}"/>
    </g>
    <!-- Torso / Roupa -->
    <rect x="${(120 - torsoW / 2).toFixed(1)}" y="${torsoTop.toFixed(1)}" width="${torsoW.toFixed(1)}" height="${torsoH}" rx="22" fill="url(#${uid}_top)" stroke="${ink}" stroke-width="${outlineW}"/>
    <path d="M104,${torsoTop.toFixed(1)} L120,${(torsoTop + 26).toFixed(1)} L136,${torsoTop.toFixed(1)}" fill="none" stroke="${accentColor}" stroke-width="2.5"/>
    ${accSvg}
    <!-- Pescoço + Cabeça -->
    <rect x="110" y="${(132 + breathY * 0.5).toFixed(1)}" width="20" height="22" rx="8" fill="${shadeHex(skin, -10)}"/>
    <g transform="translate(120, ${(100 + headBob).toFixed(1)}) scale(${headScale.toFixed(3)}) translate(-120, -100)">
      <ellipse cx="120" cy="100" rx="${spec.anatomy?.faceShape === 'round' ? 40 : 36}" ry="${spec.anatomy?.faceShape === 'angular' ? 44 : 41}" fill="${skin}" stroke="${ink}" stroke-width="${outlineW}"/>
      ${hairSvg}
      ${eyesSvg}
      ${mouthSvg}
    </g>
  </svg>`;
}

// ============================================================================
// 3. COMPILADOR DE OBJETO COMPOSTO POR PRIMITIVAS DECLARATIVAS
// ============================================================================

function renderCompositePartSvg(
  part: ObjectCompositePart,
  uid: string,
  idx: number,
  accentColor: string,
  timeSec: number
): { defs: string; body: string } {
  const x = clamp(part.x, -40, 280);
  const y = clamp(part.y, -40, 280);
  const w = clamp(part.w, 4, 240);
  const h = clamp(part.h, 4, 240);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const op = clamp(part.opacity ?? 1, 0.08, 1);
  const fill = part.material === 'brand-accent' ? safeHex(part.fill, accentColor) : safeHex(part.fill, '#27273A');
  const gradTo = part.gradientTo ? safeHex(part.gradientTo, shadeHex(fill, -22)) : shadeHex(fill, -20);
  const stroke = part.stroke ? safeHex(part.stroke, shadeHex(fill, 24)) : 'none';
  const sw = clamp(part.strokeWidth ?? (stroke === 'none' ? 0 : 1.6), 0, 8);
  const gradId = `${uid}_pg_${idx}`;
  const defs = `<linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${fill}"/><stop offset="100%" stop-color="${gradTo}"/></linearGradient>`;

  let animTf = '';
  const rotBase = Number.isFinite(part.rotation) ? Number(part.rotation) : 0;
  if (part.animation === 'spin') {
    animTf = `rotate(${(rotBase + timeSec * 45).toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`;
  } else if (part.animation === 'float') {
    animTf = `translate(0 ${(Math.sin(timeSec * 2.8 + idx) * 4).toFixed(1)}) rotate(${rotBase.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`;
  } else if (part.animation === 'pulse') {
    const s = 1 + Math.sin(timeSec * 3.6 + idx) * 0.05;
    animTf = `translate(${cx.toFixed(1)} ${cy.toFixed(1)}) scale(${s.toFixed(3)}) translate(${(-cx).toFixed(1)} ${(-cy).toFixed(1)})`;
  } else if (rotBase !== 0) {
    animTf = `rotate(${rotBase.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})`;
  }

  const extraFilter =
    part.material === 'emissive'
      ? ` filter="url(#${uid}_glow)"`
      : part.shadow
        ? ` filter="url(#${uid}_sh)"`
        : '';

  let geom = '';
  switch (part.shape) {
    case 'circle':
      geom = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(Math.min(w, h) / 2).toFixed(1)}" fill="url(#${gradId})" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
    case 'ellipse':
      geom = `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${(w / 2).toFixed(1)}" ry="${(h / 2).toFixed(1)}" fill="url(#${gradId})" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
    case 'capsule':
      geom = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(Math.min(w, h) / 2).toFixed(1)}" fill="url(#${gradId})" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
    case 'ring':
      geom = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(Math.min(w, h) / 2 - 4).toFixed(1)}" fill="none" stroke="${fill}" stroke-width="${Math.max(3, sw || 6)}"/>`;
      break;
    case 'lens':
      geom = `
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(Math.min(w, h) / 2).toFixed(1)}" fill="url(#${gradId})" stroke="${stroke !== 'none' ? stroke : accentColor}" stroke-width="${Math.max(2, sw)}"/>
        <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(Math.min(w, h) * 0.32).toFixed(1)}" fill="${shadeHex(fill, -42)}"/>
        <circle cx="${(cx - Math.min(w, h) * 0.14).toFixed(1)}" cy="${(cy - Math.min(w, h) * 0.14).toFixed(1)}" r="${(Math.min(w, h) * 0.09).toFixed(1)}" fill="rgba(255,255,255,0.65)"/>
      `;
      break;
    case 'bar-chart': {
      const bars = 4;
      const bw = (w - 14) / bars;
      const heights = [0.42, 0.68, 0.56, 0.94];
      geom = heights
        .map((hf, bi) => {
          const bh = h * hf;
          return `<rect x="${(x + 4 + bi * (bw + 3)).toFixed(1)}" y="${(y + h - bh).toFixed(1)}" width="${Math.max(4, bw - 2).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${bi === 3 ? accentColor : `url(#${gradId})`}"/>`;
        })
        .join('');
      break;
    }
    case 'line-wave': {
      geom = `<path d="M${x.toFixed(1)},${(y + h * 0.7).toFixed(1)} Q${(x + w * 0.25).toFixed(1)},${(y + h * 0.1).toFixed(1)} ${(x + w * 0.5).toFixed(1)},${(y + h * 0.5).toFixed(1)} T${(x + w).toFixed(1)},${(y + h * 0.25).toFixed(1)}" fill="none" stroke="${fill}" stroke-width="${Math.max(3, sw)}" stroke-linecap="round"/>`;
      break;
    }
    case 'screen-frame':
      geom = `
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(part.rx ?? 12).toFixed(1)}" fill="${shadeHex(fill, -26)}" stroke="${stroke !== 'none' ? stroke : accentColor}" stroke-width="${Math.max(2, sw)}"/>
        <rect x="${(x + 7).toFixed(1)}" y="${(y + 7).toFixed(1)}" width="${Math.max(8, w - 14).toFixed(1)}" height="${Math.max(8, h - 14).toFixed(1)}" rx="7" fill="url(#${gradId})"/>
      `;
      break;
    case 'star': {
      const rOut = Math.min(w, h) / 2;
      const rIn = rOut * 0.45;
      const pts: string[] = [];
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const r = i % 2 === 0 ? rOut : rIn;
        pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
      }
      geom = `<polygon points="${pts.join(' ')}" fill="url(#${gradId})" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
    }
    case 'polygon': {
      const r = Math.min(w, h) / 2;
      const pts: string[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
      }
      geom = `<polygon points="${pts.join(' ')}" fill="url(#${gradId})" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
    }
    case 'badge':
    case 'rounded-rect':
    default:
      geom = `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${(part.rx ?? 10).toFixed(1)}" fill="url(#${gradId})" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
  }

  return {
    defs,
    body: `<g opacity="${op.toFixed(2)}"${animTf ? ` transform="${animTf}"` : ''}${extraFilter}>${geom}</g>`,
  };
}

export function renderObjectCompositeSvg(
  spec: ObjectCompositeSpec,
  timeSec: number,
  brandPalette?: BrandColorInput | null
): string {
  const uid = sanitizeSvgId('obj_comp');
  const accent = safeHex(spec.glowColor || brandPalette?.accent || brandPalette?.primary, '#D4AF37');
  const parts = Array.isArray(spec.parts)
    ? [...spec.parts].sort((a, b) => (a.z ?? 0) - (b.z ?? 0)).slice(0, 20)
    : [];

  const defsParts: string[] = [
    `<filter id="${uid}_glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
    `<filter id="${uid}_sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000000" flood-opacity="0.45"/></filter>`,
  ];

  const bodies = parts.map((p, i) => {
    const res = renderCompositePartSvg(p, uid, i, accent, timeSec);
    defsParts.push(res.defs);
    return res.body;
  });

  return `<svg viewBox="0 0 240 240" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
    <defs>${defsParts.join('')}</defs>
    ${bodies.join('')}
  </svg>`;
}
