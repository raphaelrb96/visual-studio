/**
 * Visual Studio v9.0 — Princípios de Animação 2D de Estúdio (Curvas Bézier Contínuas, Follow-Through & Slots de Logo)
 */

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
