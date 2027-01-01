/**
 * Finalizador Cinematográfico da Marca (End-Card / Outro Finisher)
 *
 * Evita que o vídeo corte abruptamente na última sílaba da narração.
 * Adiciona 3.5s naturais ao final exibindo Logomarca (ou Monograma), Nome da Marca,
 * Tagline opcional e CTA final na paleta da marca — com animação GSAP suave e
 * sem sobrepor legendas faladas (BGM continua e faz fade-out natural).
 */

export const DEFAULT_END_CARD_DURATION_SEC = 3.5;

export interface BrandEndCardInput {
  order: number;
  startSec: number;
  durationSec?: number;
  brandName: string;
  brandLogoUrl?: string | null;
  brandPrimary?: string;
  brandAccent?: string;
  brandBg?: string;
  ctaText?: string | null;
  tagline?: string | null;
  aspectRatio?: string;
}

export interface BuiltBrandEndCardScene {
  order: number;
  title: string;
  headline: string;
  caption: string;
  narrationText: string;
  wordTimings: Array<{ word: string; startSec: number; endSec: number }>;
  startSec: number;
  durationSec: number;
  act: 'cta';
  effectId: string;
  isEndCard: true;
  htmlInjected: string;
  cssTemplate: string;
  gsapTimeline: string;
  bgUrl: string;
  heroUrl: string;
  primaryKind: string;
  mediaOverrides: Record<string, string>;
  mediaCodeOverrides: Record<string, never>;
  variablesOverride: Record<string, string>;
  colorContrast: undefined;
  sfxCues: Array<{
    offsetSec: number;
    sfxRole: string;
    sfxAssetId?: string;
    label?: string;
    vol?: number;
    maxDurationSec?: number;
  }>;
}

function escHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHex(val?: string, fallback = '#D4AF37'): string {
  const s = String(val || '').trim();
  return /^#[0-9a-f]{6}$/i.test(s) ? s : fallback;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function buildMonogram(brandName: string): string {
  const words = String(brandName || 'VT')
    .replace(/[^a-zA-ZÀ-ÿ0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (words[0] || 'VT').slice(0, 2).toUpperCase();
}

export function buildBrandEndCardScene(args: BrandEndCardInput): BuiltBrandEndCardScene {
  const durationSec = Number(Math.max(2.5, Math.min(6, args.durationSec ?? DEFAULT_END_CARD_DURATION_SEC)).toFixed(2));
  const brandName = String(args.brandName || 'Video Turbo').trim() || 'Video Turbo';
  const primary = sanitizeHex(args.brandPrimary, '#D4AF37');
  const accent = sanitizeHex(args.brandAccent, '#F5D67B');
  const bg = sanitizeHex(args.brandBg, '#07070A');
  const logoUrl =
    typeof args.brandLogoUrl === 'string' && args.brandLogoUrl.trim().startsWith('http')
      ? args.brandLogoUrl.trim()
      : '';
  const ctaText = String(args.ctaText || '').trim() || 'Comece agora';
  const tagline = String(args.tagline || '').trim();
  const isHorizontal = args.aspectRatio === '16:9';
  const monogram = buildMonogram(brandName);

  const logoBlockHtml = logoUrl
    ? `<div class="vtec-logo-box"><img class="vtec-logo-img" data-media-slot="logo" src="${escHtml(logoUrl)}" alt="${escHtml(brandName)}"/></div>`
    : `<div class="vtec-logo-box vtec-monogram-box"><span class="vtec-monogram">${escHtml(monogram)}</span></div>`;

  const taglineHtml =
    tagline && tagline.toLowerCase() !== ctaText.toLowerCase() && tagline.toLowerCase() !== brandName.toLowerCase()
      ? `<p class="vtec-tagline">${escHtml(tagline.slice(0, 72))}</p>`
      : '';

  const htmlInjected = [
    `<div class="fx-stage vtec-stage ${isHorizontal ? 'vtec-wide' : 'vtec-vert'}">`,
    `  <div class="vtec-bg-glow"></div>`,
    `  <div class="vtec-ring vtec-ring-outer"></div>`,
    `  <div class="vtec-ring vtec-ring-inner"></div>`,
    `  <div class="vtec-card">`,
    `    <div class="vtec-logo-wrap">${logoBlockHtml}</div>`,
    `    <div class="vtec-brand-kicker">APRESENTAÇÃO OFICIAL</div>`,
    `    <h1 class="vtec-brand-name">${escHtml(brandName.slice(0, 32))}</h1>`,
    `    ${taglineHtml}`,
    `    <div class="vtec-divider"></div>`,
    `    <div class="vtec-cta-pill">`,
    `      <span class="vtec-cta-dot"></span>`,
    `      <span class="vtec-cta-label">${escHtml(ctaText.slice(0, 36))}</span>`,
    `    </div>`,
    `  </div>`,
    `</div>`,
  ].join('');

  const cssTemplate = `
.vtec-stage{
  position:relative;width:100%;height:100%;overflow:hidden;
  display:flex;align-items:center;justify-content:center;
  background:radial-gradient(circle at 50% 38%, ${hexToRgba(primary, 0.20)} 0%, ${bg} 66%, #030305 100%);
  font-family:'Plus Jakarta Sans','Inter',system-ui,-apple-system,sans-serif;
  color:#FAFAFA;
  padding:${isHorizontal ? '20px 40px' : '24px 26px 88px'};
  box-sizing:border-box;
}
.vtec-bg-glow{
  position:absolute;width:${isHorizontal ? '360px' : '290px'};height:${isHorizontal ? '360px' : '290px'};
  border-radius:999px;
  background:radial-gradient(circle, ${hexToRgba(primary, 0.34)} 0%, ${hexToRgba(accent, 0.10)} 50%, rgba(0,0,0,0) 74%);
  filter:blur(18px);pointer-events:none;z-index:1;
}
.vtec-ring{
  position:absolute;border-radius:999px;pointer-events:none;z-index:1;
}
.vtec-ring-outer{
  width:${isHorizontal ? '290px' : '278px'};height:${isHorizontal ? '290px' : '278px'};
  border:1.2px dashed ${hexToRgba(primary, 0.32)};
}
.vtec-ring-inner{
  width:${isHorizontal ? '220px' : '212px'};height:${isHorizontal ? '212px' : '212px'};
  border:1px solid ${hexToRgba(accent, 0.18)};
}
.vtec-card{
  position:relative;z-index:3;width:100%;max-width:${isHorizontal ? '460px' : '304px'};
  display:flex;flex-direction:column;align-items:center;text-align:center;gap:${isHorizontal ? '10px' : '12px'};
}
.vtec-logo-wrap{
  position:relative;display:flex;align-items:center;justify-content:center;margin-bottom:4px;
}
.vtec-logo-box{
  width:${isHorizontal ? '86px' : '102px'};height:${isHorizontal ? '86px' : '102px'};
  border-radius:26px;padding:12px;box-sizing:border-box;
  display:flex;align-items:center;justify-content:center;
  background:linear-gradient(145deg, rgba(24,24,30,0.94), rgba(10,10,14,0.96));
  border:1.6px solid ${hexToRgba(primary, 0.65)};
  box-shadow:0 14px 36px rgba(0,0,0,0.55), 0 0 28px ${hexToRgba(primary, 0.25)};
}
.vtec-logo-img{
  width:100%;height:100%;object-fit:contain;display:block;border-radius:14px;
}
.vtec-monogram{
  font-size:${isHorizontal ? '34px' : '40px'};font-weight:900;letter-spacing:-0.04em;
  background:linear-gradient(135deg, ${primary}, ${accent});
  -webkit-background-clip:text;background-clip:text;color:transparent;
}
.vtec-brand-kicker{
  font-size:9px;font-weight:800;letter-spacing:0.22em;text-transform:uppercase;
  color:${hexToRgba(accent, 0.88)};
}
.vtec-brand-name{
  margin:0;font-size:${isHorizontal ? '28px' : '26px'};font-weight:900;line-height:1.08;
  letter-spacing:-0.02em;color:#FAFAFA;text-shadow:0 4px 18px rgba(0,0,0,0.55);
}
.vtec-tagline{
  margin:0;font-size:12px;font-weight:500;line-height:1.35;color:#D4D4D8;max-width:265px;
}
.vtec-divider{
  width:52px;height:2px;border-radius:999px;
  background:linear-gradient(90deg, rgba(0,0,0,0), ${primary}, rgba(0,0,0,0));
  margin:2px 0;
}
.vtec-cta-pill{
  display:inline-flex;align-items:center;justify-content:center;gap:8px;
  padding:11px 22px;border-radius:999px;
  background:linear-gradient(135deg, ${primary}, ${accent});
  color:#07070A;font-size:13px;font-weight:900;letter-spacing:0.01em;
  box-shadow:0 10px 26px ${hexToRgba(primary, 0.35)};
  max-width:100%;box-sizing:border-box;
}
.vtec-cta-dot{
  width:7px;height:7px;border-radius:999px;background:#07070A;flex-shrink:0;
}
.vtec-cta-label{
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
}
`.trim();

  const gsapTimeline = `
var d = Math.max(2.0, Number(dur) || ${durationSec});
tl.fromTo('.vtec-bg-glow', { scale: 0.65, opacity: 0 }, { scale: 1.08, opacity: 1, duration: 0.85, ease: 'power2.out' }, 0);
tl.to('.vtec-ring-outer', { rotation: 36, duration: d, ease: 'none' }, 0);
tl.to('.vtec-ring-inner', { rotation: -24, duration: d, ease: 'none' }, 0);
tl.fromTo('.vtec-logo-wrap', { opacity: 0, scale: 0.58, y: 18 }, { opacity: 1, scale: 1, y: 0, duration: 0.55, ease: 'back.out(1.6)' }, 0.08);
tl.fromTo('.vtec-brand-kicker', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.36, ease: 'power3.out' }, 0.32);
tl.fromTo('.vtec-brand-name', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.44, ease: 'expo.out' }, 0.42);
if (el.querySelector('.vtec-tagline')) {
  tl.fromTo('.vtec-tagline', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.38, ease: 'power2.out' }, 0.56);
}
tl.fromTo('.vtec-divider', { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.42, ease: 'expo.out' }, 0.62);
tl.fromTo('.vtec-cta-pill', { opacity: 0, y: 16, scale: 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.48, ease: 'back.out(1.5)' }, 0.72);
tl.to('.vtec-cta-pill', { scale: 1.045, duration: 0.65, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 1.45);
tl.to('.vtec-bg-glow', { opacity: 0.72, scale: 1.16, duration: Math.max(0.8, d - 1.0), ease: 'sine.inOut' }, 0.95);
`.trim();

  return {
    order: args.order,
    title: `Encerramento · ${brandName}`,
    headline: brandName,
    caption: '',
    narrationText: '',
    wordTimings: [],
    startSec: Number(args.startSec.toFixed(2)),
    durationSec,
    act: 'cta',
    effectId: 'brand-end-card',
    isEndCard: true,
    htmlInjected,
    cssTemplate,
    gsapTimeline,
    bgUrl: '',
    heroUrl: logoUrl,
    primaryKind: 'image',
    mediaOverrides: logoUrl ? { logo: logoUrl } : {},
    mediaCodeOverrides: {},
    variablesOverride: { headline: brandName, ctaLabel: ctaText },
    colorContrast: undefined,
    sfxCues: [
      {
        offsetSec: 0.12,
        sfxRole: 'chime',
        label: 'Encerramento suave da marca',
        vol: 0.22,
        maxDurationSec: 1.8,
      },
    ],
  };
}
