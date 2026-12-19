/**
 * Visual Studio v12.0 — Princípios de Animação 2D de Estúdio
 * (Curvas Bézier Contínuas, Follow-Through, Física de Mola, Interpolação Monotônica & Random Determinístico)
 */

export function clampVal(x: number, a = 0, b = 1): number {
  return Math.max(a, Math.min(b, x));
}

export function lerpVal(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Normaliza `t` para `[0, 1]` dentro do segmento `[a, b]` */
export function seg(t: number, a: number, b: number): number {
  if (b <= a) return t >= b ? 1 : 0;
  return clampVal((t - a) / (b - a));
}

/** Envelope suave `0 -> 1 -> 0` sobre `[a, b]` com fade-in `fi` e fade-out `fo` */
export function env(t: number, a: number, b: number, fi = 0.3, fo = 0.3): number {
  return Math.min(seg(t, a, a + fi), 1 - seg(t, b - fo, b));
}

export function smoothstep(t: number): number {
  const c = clampVal(t);
  return c * c * (3 - 2 * c);
}

export function easeInOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutBack(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/**
 * Física de mola amortecida determinística (`0 -> 1` com 1–2 rebotes controlados).
 * Inspirada em `lemo-opuscar/core/lib.js`.
 */
export function springEase(t: number, stiffness = 7, damping = 0.35): number {
  const x = Math.max(0, t);
  const z = Math.max(0.05, Math.min(0.99, damping));
  return 1 - Math.exp(-z * stiffness * x) * Math.cos(stiffness * Math.sqrt(1 - z * z) * x * 1.6);
}

/** PRNG determinístico com seed fixa (Mulberry32) — garante frames idênticos em qualquer ordem */
export function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return function next() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash determinístico contínuo [0, 1) a partir de um número */
export function deterministicHash(n: number): number {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Ruído suave 1D determinístico (value noise) para line boil, vento, flicker e câmera orgânica */
export function vnoise(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerpVal(deterministicHash(i), deterministicHash(i + 1), u);
}

/**
 * Interpolação cúbica monotônica (Fritsch–Carlson):
 * percorre keyframes `[[t0, y0], [t1, y1], ...]` com curva orgânica SEM overshoot artificial.
 */
export function monotone(keys: Array<[number, number]>): (t: number) => number {
  const n = keys.length;
  if (n === 0) return () => 0;
  if (n === 1) return () => keys[0][1];
  const xs = keys.map((k) => k[0]);
  const ys = keys.map((k) => k[1]);
  const d: number[] = [];
  const m = new Array<number>(n).fill(0);
  for (let i = 0; i < n - 1; i++) {
    const dx = xs[i + 1] - xs[i];
    d.push(dx !== 0 ? (ys[i + 1] - ys[i]) / dx : 0);
  }
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  }
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const k = 3 / Math.sqrt(s);
      m[i] = k * a * d[i];
      m[i + 1] = k * b * d[i];
    }
  }
  return (t: number) => {
    if (t <= xs[0]) return ys[0];
    if (t >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (i < n - 2 && t > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i] || 1;
    const u = (t - xs[i]) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * ys[i] +
      (u3 - 2 * u2 + u) * h * m[i] +
      (-2 * u3 + 3 * u2) * ys[i + 1] +
      (u3 - u2) * h * m[i + 1]
    );
  };
}

/** Keyframes multi-dimensionais com interpolação monotônica: `[[t, [x, y, scale]], ...] -> t => [x, y, scale]` */
export function keyframeTrack(keys: Array<[number, number[]]>): (t: number) => number[] {
  if (keys.length === 0) return () => [];
  const dim = keys[0][1].length;
  const fns: Array<(t: number) => number> = [];
  for (let j = 0; j < dim; j++) {
    fns.push(monotone(keys.map((k) => [k[0], k[1][j]])));
  }
  return (t: number) => fns.map((f) => f(t));
}

/**
 * Movimento secundário com atraso orgânico (follow-through) para cabelo, gravata, capa e acessórios.
 */
export function followThroughWave(t: number, freq: number, amp: number, lagSec = 0.11): number {
  return Math.sin((t - lagSec) * freq) * amp;
}

/**
 * Gera um membro 2D orgânico e contínuo em curva Bézier (ombro -> cotovelo -> pulso)
 * evitando o visual "robótico/quebrado" de retângulos separados girando nas juntas.
 */
export function buildContinuousLimbSvg(opts: {
  sx: number;
  sy: number;
  upperLen: number;
  lowerLen: number;
  upperDeg: number;
  lowerDeg: number;
  strokeWidth: number;
  upperColor: string;
  lowerColor: string;
  cuffColor?: string;
  outlineColor?: string;
  outlineWidth?: number;
}): { markup: string; elbowX: number; elbowY: number; endX: number; endY: number } {
  const rad1 = ((opts.upperDeg + 90) * Math.PI) / 180;
  const rad2 = ((opts.upperDeg + opts.lowerDeg + 90) * Math.PI) / 180;

  const ex = opts.sx + Math.cos(rad1) * opts.upperLen;
  const ey = opts.sy + Math.sin(rad1) * opts.upperLen;
  const hx = ex + Math.cos(rad2) * opts.lowerLen;
  const hy = ey + Math.sin(rad2) * opts.lowerLen;

  // Ponto de controle suave no cotovelo/joelho
  const mid1X = (opts.sx + ex) * 0.5;
  const mid1Y = (opts.sy + ey) * 0.5;
  const mid2X = (ex + hx) * 0.5;
  const mid2Y = (ey + hy) * 0.5;

  const fullPath = `M ${opts.sx.toFixed(1)} ${opts.sy.toFixed(1)} L ${mid1X.toFixed(1)} ${mid1Y.toFixed(1)} Q ${ex.toFixed(1)} ${ey.toFixed(1)} ${mid2X.toFixed(1)} ${mid2Y.toFixed(1)} L ${hx.toFixed(1)} ${hy.toFixed(1)}`;
  const lowerPath = `M ${ex.toFixed(1)} ${ey.toFixed(1)} L ${hx.toFixed(1)} ${hy.toFixed(1)}`;

  const ow = opts.outlineWidth ?? 0;
  const outlineSvg =
    ow > 0.2
      ? `<path d="${fullPath}" fill="none" stroke="${opts.outlineColor || '#14151B'}" stroke-width="${(opts.strokeWidth + ow * 2).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`
      : '';

  const cuffSvg = opts.cuffColor
    ? `<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${(opts.strokeWidth * 0.44).toFixed(1)}" fill="${opts.cuffColor}"/>`
    : '';

  const markup = `
    ${outlineSvg}
    <path d="${fullPath}" fill="none" stroke="${opts.upperColor}" stroke-width="${opts.strokeWidth.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${lowerPath}" fill="none" stroke="${opts.lowerColor}" stroke-width="${(opts.strokeWidth * 0.88).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>
    ${cuffSvg}
  `;

  return { markup, elbowX: ex, elbowY: ey, endX: hx, endY: hy };
}

/**
 * Renderiza o slot oficial da Logomarca (`[data-brand-logo]`) dentro de qualquer SVG 2D
 * (telão de estúdio, outdoor da cidade, tampa de notebook, crachá do apresentador, selo do troféu).
 */
export function renderBrandLogoSlotSvg(opts: {
  uid: string;
  logoUrl?: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  rx?: number;
  bgColor?: string;
  borderColor?: string;
  accentColor: string;
  onAccent?: string;
  fallbackText?: string;
}): string {
  const rx = opts.rx ?? 6;
  const clipId = `${opts.uid}-logo-clip-${Math.round(opts.x)}-${Math.round(opts.y)}`;
  const bg = opts.bgColor ?? 'rgba(12,14,20,0.88)';

  if (opts.logoUrl) {
    const safeHref = opts.logoUrl
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;');
    return `
      <g data-brand-logo="true">
        <defs>
          <clipPath id="${clipId}">
            <rect x="${opts.x}" y="${opts.y}" width="${opts.width}" height="${opts.height}" rx="${rx}"/>
          </clipPath>
        </defs>
        <rect x="${opts.x}" y="${opts.y}" width="${opts.width}" height="${opts.height}" rx="${rx}" fill="${bg}"/>
        <image href="${safeHref}" x="${opts.x}" y="${opts.y}" width="${opts.width}" height="${opts.height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>
        ${opts.borderColor ? `<rect x="${opts.x}" y="${opts.y}" width="${opts.width}" height="${opts.height}" rx="${rx}" fill="none" stroke="${opts.borderColor}" stroke-width="1.2"/>` : ''}
      </g>
    `;
  }

  const label = (opts.fallbackText || 'STUDIO').slice(0, 8).toUpperCase();
  const fontSize = Math.max(5.5, Math.min(opts.height * 0.36, (opts.width / Math.max(3, label.length)) * 1.15));
  return `
    <g data-brand-logo="fallback">
      <rect x="${opts.x}" y="${opts.y}" width="${opts.width}" height="${opts.height}" rx="${rx}" fill="${bg}" ${opts.borderColor ? `stroke="${opts.borderColor}" stroke-width="1.1"` : ''}/>
      <circle cx="${(opts.x + opts.height * 0.42).toFixed(1)}" cy="${(opts.y + opts.height * 0.5).toFixed(1)}" r="${Math.max(2, opts.height * 0.16).toFixed(1)}" fill="${opts.accentColor}"/>
      <text x="${(opts.x + opts.width * 0.56).toFixed(1)}" y="${(opts.y + opts.height * 0.5 + fontSize * 0.34).toFixed(1)}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-weight="800" font-size="${fontSize.toFixed(1)}" fill="${opts.onAccent || '#FAFAFA'}" letter-spacing="0.8">${label}</text>
    </g>
  `;
}
