/**
 * Brand Color Sanitizer — Zero Cores Fixas em Efeitos Visuais
 *
 * Converte automaticamente qualquer cor cromática fixa (#hex, rgb(), rgba())
 * dentro de `cssTemplate` ou `htmlTemplate` para as variáveis dinâmicas da marca
 * (`var(--st-primary)` e `var(--st-accent)`), preservando tons neutros (preto,
 * cinzas/zinc e branco) e canais alpha (`color-mix`).
 */

function rgbToSaturation(r: number, g: number, b: number): { s: number; l: number; h: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { s: 0, l, h: 0 };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { s, l, h: (h / 6) * 360 };
}

function parseHexToRgb(hex: string): [number, number, number, number] | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b, 1];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [r, g, b, 1];
  }
  if (clean.length === 8) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const a = parseInt(clean.slice(6, 8), 16) / 255;
    return [r, g, b, a];
  }
  return null;
}

function mapChromaticToBrandToken(r: number, g: number, b: number, a: number): string | null {
  const { s, l, h } = rgbToSaturation(r, g, b);
  // Preserva neutros (pretos, cinzas/zinc, brancos) e fundos quase pretos
  if (s <= 0.16 || l <= 0.09 || l >= 0.96) return null;
  // Usa --st-accent para matizes frios/secundários e --st-primary para o restante,
  // mantendo hierarquia de duas cores 100% derivada da marca
  const token = h >= 170 && h <= 300 ? 'var(--st-accent, var(--st-primary))' : 'var(--st-primary)';
  if (a < 0.99) {
    const pct = Math.max(4, Math.min(99, Math.round(a * 100)));
    return `color-mix(in srgb, ${token} ${pct}%, transparent)`;
  }
  return token;
}

/**
 * Substitui cores cromáticas hardcoded em CSS (`#hex`, `rgb()`, `rgba()`)
 * por tokens dinâmicos da marca (`var(--st-primary)` / `var(--st-accent)`).
 */
export function sanitizeEffectCssToBrandTokens(rawCss?: string | null): string {
  if (!rawCss) return '';
  let css = rawCss;

  // 1. rgba(r, g, b, a) e rgb(r, g, b)
  css = css.replace(
    /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*([0-9.]+))?\s*\)/gi,
    (full, rs: string, gs: string, bs: string, as?: string) => {
      const r = Number(rs);
      const g = Number(gs);
      const b = Number(bs);
      const a = as !== undefined ? Number(as) : 1;
      if (![r, g, b, a].every(Number.isFinite)) return full;
      return mapChromaticToBrandToken(r, g, b, a) || full;
    }
  );

  // 2. #rrggbb, #rrggbbaa, #rgb (apenas fora de var(--..., #fallback) ou em valores CSS diretos)
  css = css.replace(/(^|[:\s,(])#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-fA-F])/g, (full, prefix: string, hex: string) => {
    const rgb = parseHexToRgb(hex);
    if (!rgb) return full;
    const mapped = mapChromaticToBrandToken(rgb[0], rgb[1], rgb[2], rgb[3]);
    return mapped ? `${prefix}${mapped}` : full;
  });

  return css;
}

/**
 * Substitui cores cromáticas hardcoded em atributos inline (`style="..."`, `fill="..."`, `stroke="..."`)
 * de templates HTML/SVG dos efeitos para respeitar 100% a paleta da marca.
 */
export function sanitizeEffectHtmlToBrandTokens(rawHtml?: string | null): string {
  if (!rawHtml) return '';
  let html = rawHtml;

  // Inline style="..."
  html = html.replace(/style="([^"]*)"/gi, (_m, styleContent: string) => {
    return `style="${sanitizeEffectCssToBrandTokens(styleContent)}"`;
  });

  // Atributos SVG fill="#..." e stroke="#..."
  html = html.replace(
    /(fill|stroke|stop-color)="#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})"/gi,
    (full, attr: string, hex: string) => {
      const rgb = parseHexToRgb(hex);
      if (!rgb) return full;
      const mapped = mapChromaticToBrandToken(rgb[0], rgb[1], rgb[2], rgb[3]);
      return mapped ? `${attr}="${mapped}"` : full;
    }
  );

  return html;
}
