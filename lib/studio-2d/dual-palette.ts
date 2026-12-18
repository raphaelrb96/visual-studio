/**
 * Visual Studio v9.0 — Sistema Híbrido de Cores 2D (Cor Fiel Imutável + Atributos da Marca + Logomarca)
 *
 * Todo Cenário 2D, Objeto 2D e Personagem 2D separa explicitamente:
 * 1) CORES FIÉIS (fixed): pele, cabelo, olhos, céu, vegetação, madeira, alumínio, vidro — NUNCA mudam com a marca.
 * 2) ATRIBUTOS DA MARCA (brand): roupas/acessórios, telões/outdoors/LEDs do cenário, telas/faixas/botões dos objetos —
 *    adaptam-se automaticamente à Marca Ativa Global (com fallback prata/cinza neutro quando sem marca).
 * 3) SLOT DE LOGOMARCA (logoUrl): exibe a logomarca oficial em telões, tampas de notebook, crachás e troféus.
 */

export interface BrandColorInput {
  primary?: string;
  accent?: string;
  secondary?: string;
  surface?: string;
  text?: string;
}

export interface DualChannelBrandTokens {
  primary: string;
  primaryLight: string;
  primaryDark: string;
  accent: string;
  accentLight: string;
  accentDark: string;
  secondary: string;
  onPrimary: string;
  onAccent: string;
  isBrandActive: boolean;
  logoUrl: string | null;
}

const NEUTRAL_BRAND_FALLBACK = {
  primary: '#71717A',
  accent: '#E4E4E7',
  secondary: '#3F3F46',
};

function normalizeHex(hex: string | undefined, fallback: string): string {
  const raw = (hex || '').trim();
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(raw)) {
    const h = raw.slice(1);
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHex(hex, '#71717A').slice(1);
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Escurece (pct < 0) ou clareia (pct > 0) uma cor hexadecimal preservando nitidez editorial.
 */
export function shadeHex(hex: string, pct: number): string {
  const { r, g, b } = hexToRgb(hex);
  const delta = Math.round(2.55 * pct);
  return rgbToHex(r + delta, g + delta, b + delta);
}

/**
 * Mistura duas cores hexadecimais (ratio 0 = hexA, 1 = hexB).
 */
export function mixHex(hexA: string, hexB: string, ratio = 0.5): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const t = Math.max(0, Math.min(1, ratio));
  return rgbToHex(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t);
}

export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

/**
 * Contraste WCAG automático para textos/ícones sobre uma cor da marca.
 */
export function contrastOnHex(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? '#09090B' : '#FAFAFA';
}

export function sanitizeSvgId(raw: string): string {
  return (raw || 's2d').replace(/[^a-zA-Z0-9]/g, '').slice(0, 14) || 's2d';
}

/**
 * Resolve o Canal 2 (Atributos Adaptáveis à Marca) a partir da Marca Ativa Global
 * com fallback neutro prata/cinza (zero azul e zero dourado quando sem marca).
 */
export function resolveDualBrandTokens(
  brandPalette?: BrandColorInput | null,
  fallbackPrimary?: string,
  fallbackAccent?: string,
  logoUrl?: string | null
): DualChannelBrandTokens {
  const isBrandActive = Boolean(brandPalette && (brandPalette.primary || brandPalette.accent));
  const primary = normalizeHex(
    brandPalette?.primary || fallbackPrimary,
    NEUTRAL_BRAND_FALLBACK.primary
  );
  const accent = normalizeHex(
    brandPalette?.accent || fallbackAccent || brandPalette?.primary,
    NEUTRAL_BRAND_FALLBACK.accent
  );
  const secondary = normalizeHex(
    brandPalette?.secondary || shadeHex(primary, -22),
    NEUTRAL_BRAND_FALLBACK.secondary
  );

  return {
    primary,
    primaryLight: shadeHex(primary, 18),
    primaryDark: shadeHex(primary, -22),
    accent,
    accentLight: shadeHex(accent, 18),
    accentDark: shadeHex(accent, -20),
    secondary,
    onPrimary: contrastOnHex(primary),
    onAccent: contrastOnHex(accent),
    isBrandActive,
    logoUrl: logoUrl && /^https?:\/\//i.test(logoUrl.trim()) ? logoUrl.trim() : null,
  };
}
