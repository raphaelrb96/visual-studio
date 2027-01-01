'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  sanitizeEffectCssToBrandTokens,
  sanitizeEffectHtmlToBrandTokens,
} from '@/lib/studio-2d/brand-color-sanitizer';

export interface EffectStageFrameHandle {
  seek: (timeSec: number) => void;
}

export interface StageSkinStyle {
  id: string;
  googleFontsUrl?: string;
  cssSkinOverride?: string;
}

export interface StageBrandPalette {
  primary?: string;
  accent?: string;
  secondary?: string;
  highlight?: string;
}

function contrastOnHex(hex?: string): string {
  if (!hex || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex.trim())) return '#FFFFFF';
  let h = hex.trim().slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.58 ? '#09090B' : '#FAFAFA';
}

function hexToRgba(hex: string | undefined, alpha: number, fallback: string): string {
  if (!hex) return fallback;
  const clean = hex.trim().replace('#', '');
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(clean)) return fallback;
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface EffectStageFrameProps {
  effectId: string;
  name: string;
  durationSec: number;
  htmlTemplate?: string;
  cssTemplate?: string;
  gsapTimeline?: string;
  activeStyle?: StageSkinStyle | null;
  brandPalette?: StageBrandPalette | null;
  /** Prioriza paleta da marca + tons neutros com texto sempre na cor oposta de contraste (usado em Modelos de Vídeo) */
  brandPriorityMode?: boolean;
  /** Reserva faixa segura inferior para legenda nunca sobrepor elementos do efeito */
  reserveCaptionFooter?: boolean;
  /** Reserva margem direita (px no palco lógico) para personagem 2D ancorado à direita em 16:9 */
  contentReserveRightPx?: number;
  /** Reserva margem esquerda (px no palco lógico) para personagem/objeto ancorado à esquerda em 16:9 */
  contentReserveLeftPx?: number;
  /** Deixa slots de imagem/foto em branco neutro (wireframe de template) quando sem mediaOverrides */
  blankMediaSlots?: boolean;
  /** Formato lógico do palco (adapta 360x640, 640x360 ou 480x480) */
  aspectRatio?: '9:16' | '16:9' | '1:1';
  mediaOverrides?: Record<string, string> | null;
  mediaCodeOverrides?: Record<
    string,
    { kind: 'code_image' | 'code_animation'; html: string; css?: string; gsapJs?: string }
  > | null;
  mode: 'loop' | 'controlled';
  /** Tempo em segundos do frame representativo (thumbnail) quando em modo 'controlled' antes de qualquer seek */
  posterTimeSec?: number;
  /** Monta o iframe sob demanda ao entrar no viewport (padrão: true quando onReady não é passado) */
  lazy?: boolean;
  playKey?: number;
  onReady?: (info: { timelineDuration: number }) => void;
  className?: string;
}

const EffectStageFrame = forwardRef<EffectStageFrameHandle, EffectStageFrameProps>(
  function EffectStageFrame(
    {
      effectId,
      name,
      durationSec,
      htmlTemplate,
      cssTemplate,
      gsapTimeline,
      activeStyle,
      brandPalette,
      brandPriorityMode = false,
      reserveCaptionFooter = false,
      contentReserveRightPx = 0,
      contentReserveLeftPx = 0,
      blankMediaSlots = false,
      aspectRatio = '9:16',
      mediaOverrides,
      mediaCodeOverrides,
      mode,
      posterTimeSec,
      lazy,
      playKey = 0,
      onReady,
      className = '',
    },
    ref
  ) {
    const shouldLazy = lazy ?? !onReady;
    const containerRef = useRef<HTMLDivElement | null>(null);
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const [inView, setInView] = useState(!shouldLazy);

    // Refs para valores dinâmicos que atualizam o iframe ao vivo via postMessage (sem recriar o iframe)
    const activeStyleRef = useRef(activeStyle);
    activeStyleRef.current = activeStyle;
    const modeRef = useRef(mode);
    modeRef.current = mode;
    const posterTimeRef = useRef(posterTimeSec);
    posterTimeRef.current = posterTimeSec;

    const postStyleToIframe = (styleObj: StageSkinStyle | null | undefined) => {
      iframeRef.current?.contentWindow?.postMessage(
        {
          type: 'FX_SET_STYLE',
          effectId,
          cssSkinOverride: styleObj?.cssSkinOverride || '',
          googleFontsUrl: styleObj?.googleFontsUrl || '',
        },
        '*'
      );
    };

    const postModeToIframe = (nextMode: 'loop' | 'controlled', nextPosterTime?: number) => {
      iframeRef.current?.contentWindow?.postMessage(
        {
          type: 'FX_SET_MODE',
          effectId,
          mode: nextMode,
          posterTimeSec: typeof nextPosterTime === 'number' && Number.isFinite(nextPosterTime) ? nextPosterTime : 0,
        },
        '*'
      );
    };

    useImperativeHandle(ref, () => ({
      seek(timeSec: number) {
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'FX_SEEK', effectId, time: timeSec },
          '*'
        );
      },
    }));

    // Lazy-mount grid previews only when near/inside viewport
    useEffect(() => {
      if (!shouldLazy) {
        setInView(true);
        return;
      }
      const node = containerRef.current;
      if (!node || typeof IntersectionObserver === 'undefined') {
        setInView(true);
        return;
      }
      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              setInView(true);
            } else {
              setInView(false);
            }
          }
        },
        { rootMargin: '240px 0px' }
      );
      obs.observe(node);
      return () => obs.disconnect();
    }, [shouldLazy]);

    // Sincroniza estilo em tempo real sem desmontar o iframe (evita tela em branco ao trocar Tema & Estilo)
    useEffect(() => {
      if (!inView) return;
      postStyleToIframe(activeStyle);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [inView, effectId, activeStyle?.id, activeStyle?.cssSkinOverride, activeStyle?.googleFontsUrl]);

    // Sincroniza modo (thumbnail pausada ↔ autoplay no hover) em tempo real sem recarregar o iframe
    useEffect(() => {
      if (!inView) return;
      postModeToIframe(mode, posterTimeSec);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [inView, effectId, mode]);

    // Listen for FX_READY handshake (re-sincroniza estilo/modo atuais e notifica modal/timeline)
    useEffect(() => {
      if (!inView) return;
      const handler = (ev: MessageEvent) => {
        if (iframeRef.current && ev.source !== iframeRef.current.contentWindow) return;
        const d = ev.data;
        if (d && d.type === 'FX_READY' && d.effectId === effectId) {
          postStyleToIframe(activeStyleRef.current);
          postModeToIframe(modeRef.current, posterTimeRef.current);
          if (onReady) {
            onReady({ timelineDuration: Number(d.timelineDuration || durationSec) });
          }
        }
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [inView, effectId, durationSec, onReady]);

    const srcDoc = useMemo(() => {
      const safeHtml =
        htmlTemplate ||
        '<div style="padding:28px;border-radius:20px;border:1.5px solid rgba(212,212,216,0.35);background:#18181B;text-align:center;width:296px;"><div style="font-size:11px;color:#D4D4D8;font-weight:800;letter-spacing:0.16em;">PREVIEW</div><div style="font-size:24px;font-weight:900;margin-top:8px;color:#FAFAFA;">Efeito Visual</div></div>';
      const safeGsap =
        gsapTimeline ||
        "tl.from('#fx-root > *',{opacity:0,y:24,scale:0.94,duration:0.45,ease:'back.out(1.5)'},0.08);";
      const initialStyle = activeStyleRef.current;
      const isControlled = modeRef.current === 'controlled';
      const initialPosterT = posterTimeRef.current;

      // Palco 100% RESPONSIVO real por formato (v11.8):
      // 9:16 = 360×640 | 16:9 = 640×360 (reorganiza cards e grids na horizontal, fundo full-bleed!) | 1:1 = 480×480
      const stageBaseW = aspectRatio === '16:9' ? 640 : aspectRatio === '1:1' ? 480 : 360;
      const stageBaseH = aspectRatio === '16:9' ? 360 : aspectRatio === '1:1' ? 480 : 640;
      const isLandscape = aspectRatio === '16:9';
      const isSquare = aspectRatio === '1:1';

      const styleFontLink = initialStyle?.googleFontsUrl
        ? `<link id="fx-style-font" href="${initialStyle.googleFontsUrl}" rel="stylesheet" media="print" onload="this.media='all'">`
        : '<link id="fx-style-font" rel="stylesheet" media="print" onload="this.media=\'all\'">';
      const styleSkinCss = initialStyle?.cssSkinOverride || '';

      const primaryHex = brandPalette?.primary || '#E4E4E7';
      const accentHex = brandPalette?.accent || brandPalette?.primary || '#FAFAFA';
      const onPrimaryHex = contrastOnHex(primaryHex);
      const onAccentHex = contrastOnHex(accentHex);

      // Em modelos (brandPriorityMode), a paleta da marca tem prioridade absoluta + tons neutros limpos
      // e texto sempre na cor oposta de contraste, preservando tipografia, bordas e geometria do estilo.
      const brandOverrideCss = brandPriorityMode
        ? `:root{
            --st-bg:radial-gradient(circle at 50% 24%, ${hexToRgba(primaryHex, 0.28, 'rgba(228,228,231,0.16)')} 0%, #09090B 76%) !important;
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
          }`
        : brandPalette && (brandPalette.primary || brandPalette.accent)
          ? `:root{${brandPalette.primary ? `--st-primary:${brandPalette.primary};--st-on-primary:${contrastOnHex(brandPalette.primary)};` : ''}${brandPalette.accent ? `--st-accent:${brandPalette.accent};` : ''}${brandPalette.secondary ? `--st-secondary:${brandPalette.secondary};` : ''}}`
          : '';

      const safeBottomPx = reserveCaptionFooter
        ? isLandscape
          ? 60
          : isSquare
            ? 74
            : 118
        : 12;
      const safeRightPx = isLandscape ? Math.max(16, Math.min(220, Math.round(contentReserveRightPx))) : 14;
      const safeLeftPx = isLandscape ? Math.max(16, Math.min(220, Math.round(contentReserveLeftPx))) : 14;

      const captionFooterGuardCss =
        reserveCaptionFooter && !isLandscape
          ? `.fx-stage{padding-bottom:${safeBottomPx}px !important;justify-content:center !important;} .fx-stage > .fx-card, .fx-stage > .fx-card-alt{max-height:calc(100% - 12px);}`
          : '';

      // Quando em modo template limpo (blankMediaSlots), oculta apenas a foto de fundo (.fx-bg-media)
      // para o gradiente neutro da marca brilhar, preservando os placeholders escuros limpos de cada efeito!
      const blankSlotsCss = blankMediaSlots
        ? `.fx-bg-media{opacity:0 !important;} .fx-media-box{background:linear-gradient(145deg,#18181B 0%,#101014 100%) !important;border-color:${hexToRgba(primaryHex, 0.36, 'rgba(212,212,216,0.28)')} !important;}`
        : '';

      const aspectFillCss = isLandscape
        ? `
          html,body,#fx-viewport,#fx-root{width:${stageBaseW}px !important;height:${stageBaseH}px !important;margin:0 !important;padding:0 !important;background:var(--st-bg) !important;}
          .fx-stage{
            position:relative !important;
            width:${stageBaseW}px !important;
            height:${stageBaseH}px !important;
            min-width:100% !important;
            min-height:100% !important;
            padding:0 !important;
            background:var(--st-bg) !important;
            overflow:hidden !important;
          }
          .fx-fit-zone{
            position:absolute !important;
            left:${safeLeftPx}px !important;
            right:${safeRightPx}px !important;
            top:10px !important;
            bottom:${safeBottomPx}px !important;
            z-index:3 !important;
            display:flex !important;
            align-items:center !important;
            justify-content:center !important;
            overflow:visible !important;
          }
          .fx-fit-inner{
            position:relative !important;
            display:flex !important;
            flex-direction:column !important;
            align-items:center !important;
            justify-content:center !important;
            gap:10px !important;
            transform-origin:center center !important;
          }
          .fx-fit-inner.fx-landscape-row{
            flex-direction:row !important;
            flex-wrap:nowrap !important;
            align-items:center !important;
            justify-content:center !important;
            gap:16px !important;
          }
          .fx-bg-media,.fx-scrim,.fx-focal-glow,.ig13-full{position:absolute !important;width:100% !important;height:100% !important;inset:0 !important;}
        `
        : isSquare
          ? `
            html,body,#fx-viewport,#fx-root{width:${stageBaseW}px !important;height:${stageBaseH}px !important;margin:0 !important;padding:0 !important;background:var(--st-bg) !important;}
            .fx-stage{position:relative !important;width:100% !important;height:100% !important;padding:0 !important;background:var(--st-bg) !important;overflow:hidden !important;}
            .fx-fit-zone{position:absolute !important;inset:14px 16px ${safeBottomPx}px 16px !important;z-index:3 !important;display:flex !important;align-items:center !important;justify-content:center !important;}
            .fx-fit-inner{position:relative !important;display:flex !important;flex-direction:column !important;align-items:center !important;justify-content:center !important;gap:10px !important;transform-origin:center center !important;}
            .fx-bg-media,.fx-scrim,.fx-focal-glow,.ig13-full{position:absolute !important;width:100% !important;height:100% !important;inset:0 !important;}
          `
          : `
            html,body,#fx-viewport,#fx-root{margin:0 !important;padding:0 !important;}
            .fx-stage{width:100% !important;height:100% !important;padding:14px !important;}
          `;

      const mediaMapJson = JSON.stringify(mediaOverrides || {});
      const slotCodeMapJson = JSON.stringify(mediaCodeOverrides || {});

      return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style id="fx-base-css">
:root{
  --st-bg:radial-gradient(circle at 50% 35%, #27272A 0%, #09090B 78%);
  --st-surface:rgba(24, 24, 27, 0.94);
  --st-surface-text:#FAFAFA;
  --st-surface-alt:rgba(39, 39, 42, 0.90);
  --st-primary:#D4D4D8;
  --st-on-primary:#09090B;
  --st-secondary:#52525B;
  --st-accent:#E4E4E7;
  --st-text:#FAFAFA;
  --st-muted:#A1A1AA;
  --st-border:rgba(212, 212, 216, 0.32);
  --st-border-w:1.5px;
  --st-border-style:solid;
  --st-radius:20px;
  --st-shadow:0 22px 44px rgba(0, 0, 0, 0.58);
  --st-font-display:'Plus Jakarta Sans',system-ui,sans-serif;
  --st-font-body:'Plus Jakarta Sans',system-ui,sans-serif;
  --st-letter-spacing:-0.02em;
  --st-text-shadow:0 4px 16px rgba(0,0,0,0.45);
}
*,*::before,*::after{box-sizing:border-box;}
html,body{margin:0;padding:0;width:100%;height:100%;background:#09090B;color:var(--st-text);font-family:var(--st-font-body);overflow:hidden;-webkit-font-smoothing:antialiased;}
#fx-viewport{position:relative;width:100%;height:100%;overflow:hidden;margin:0;padding:0;}
#fx-root{position:absolute;top:50%;left:50%;width:${stageBaseW}px;height:${stageBaseH}px;transform:translate(-50%,-50%);transform-origin:center center;display:flex;align-items:center;justify-content:center;overflow:hidden;}
/* Universal v11.8 Responsive Full-Bleed & Zero-Deformation Primitives */
.fx-stage{position:relative;width:100%;height:100%;background:var(--st-bg);color:var(--st-text);display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;padding:14px;}
.fx-stage,.fx-card,.fx-card-alt,.fx-title,.fx-pill,.fx-cta,.fx-muted{max-width:100%;overflow-wrap:anywhere;word-break:break-word;}
.fx-bg-media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.24;pointer-events:none;z-index:0;filter:saturate(0.9) contrast(1.04);}
.fx-scrim{position:absolute;inset:0;background:radial-gradient(circle at 50% 42%, transparent 12%, rgba(9,9,11,0.68) 100%);pointer-events:none;z-index:1;}
.fx-card{position:relative;z-index:3;background:var(--st-surface);color:var(--st-surface-text);border:var(--st-border-w) var(--st-border-style) var(--st-border);border-radius:var(--st-radius);box-shadow:var(--st-shadow);overflow:hidden;}
.fx-card-alt{position:relative;z-index:3;background:var(--st-surface-alt);color:var(--st-surface-text);border:1px var(--st-border-style) var(--st-border);border-radius:max(6px,calc(var(--st-radius) - 6px));}
.fx-media-box{position:relative;width:100%;overflow:hidden;border-radius:max(6px,calc(var(--st-radius) - 4px));border:1.5px solid var(--st-border);background:linear-gradient(135deg,#3F3F46 0%,#18181B 100%);flex-shrink:0;}
.fx-media-img{width:100%;height:100%;object-fit:cover;display:block;}
.fx-media-tag{position:absolute;top:8px;left:8px;z-index:4;padding:3px 8px;border-radius:999px;background:rgba(9,9,11,0.82);border:1px solid rgba(255,255,255,0.22);color:#FAFAFA;font-size:8px;font-weight:900;letter-spacing:0.12em;text-transform:uppercase;backdrop-filter:blur(6px);}
.fx-sticker{display:block;object-fit:contain;filter:drop-shadow(0 10px 18px rgba(0,0,0,0.45));}
.fx-pill,.fx-cta{display:inline-flex;align-items:center;justify-content:center;gap:6px;background:var(--st-primary);color:var(--st-on-primary);border:1.5px solid var(--st-border);border-radius:999px;font-family:var(--st-font-display);font-weight:900;}
.fx-title{font-family:var(--st-font-display);color:var(--st-text);letter-spacing:var(--st-letter-spacing);text-shadow:var(--st-text-shadow);}
.fx-muted{color:var(--st-muted);}
.fx-bar{background:linear-gradient(180deg,var(--st-accent),var(--st-primary));}
.fx-mask-line{overflow:hidden;display:inline-block;vertical-align:bottom;}
.fx-focal-glow{position:absolute;inset:-18%;background:radial-gradient(circle at 50% 48%, ${hexToRgba(primaryHex, 0.22, 'rgba(255,255,255,0.12)')} 0%, transparent 62%);pointer-events:none;z-index:1;mix-blend-mode:screen;}
${sanitizeEffectCssToBrandTokens(cssTemplate)}
</style>
<style id="fx-style-skin">
${styleSkinCss}
</style>
<style id="fx-overrides-css">
${brandOverrideCss}
${captionFooterGuardCss}
${blankSlotsCss}
${aspectFillCss}
</style>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800;900&family=JetBrains+Mono:wght@600;800&display=swap" rel="stylesheet" media="print" onload="this.media='all'">
${styleFontLink}
<script defer src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
</head>
<body data-aspect="${aspectRatio}">
<svg width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true">
  <defs>
    <filter id="fx-blur-v" x="-15%" y="-25%" width="130%" height="150%"><feGaussianBlur in="SourceGraphic" stdDeviation="0 8"/></filter>
    <filter id="fx-blur-h" x="-25%" y="-15%" width="150%" height="130%"><feGaussianBlur in="SourceGraphic" stdDeviation="10 0"/></filter>
    <filter id="fx-blur-r" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceGraphic" stdDeviation="4.5"/></filter>
  </defs>
</svg>
<div id="fx-viewport"><div id="fx-root" data-responsive-stage="v11.8" data-aspect="${aspectRatio}">${sanitizeEffectHtmlToBrandTokens(safeHtml)}</div></div>
<script>
(function(){
  var root = document.getElementById('fx-root');
  var ASPECT = ${JSON.stringify(aspectRatio)};
  var MEDIA_MAP = ${mediaMapJson};
  var SLOT_CODE_MAP = ${slotCodeMapJson};
  var MOUNTED_CODE_SLOTS = [];
  if (root && MEDIA_MAP && typeof MEDIA_MAP === 'object') {
    var imgs = root.querySelectorAll('img[data-media-slot]');
    imgs.forEach(function(img){
      var slot = img.getAttribute('data-media-slot');
      var fallbackSrc = img.getAttribute('src') || '';
      var chosen = MEDIA_MAP[slot] || (slot !== 'bg' && slot !== 'sticker' ? MEDIA_MAP.hero : null);
      if (chosen) {
        img.onerror = function(){ if (fallbackSrc && img.src !== fallbackSrc) img.src = fallbackSrc; };
        img.src = chosen;
        var tag = img.parentElement && img.parentElement.querySelector('.fx-media-tag');
        if (tag) tag.style.display = 'none';
      }
    });
  }
  if (root && SLOT_CODE_MAP && typeof SLOT_CODE_MAP === 'object') {
    var codeImgs = root.querySelectorAll('img[data-media-slot]');
    codeImgs.forEach(function(img){
      var slot = img.getAttribute('data-media-slot');
      var entry = SLOT_CODE_MAP[slot] || (slot !== 'bg' && slot !== 'sticker' ? SLOT_CODE_MAP.hero : null);
      if (!entry || !entry.html) return;
      var cs = window.getComputedStyle(img);
      var host = document.createElement('div');
      host.className = (img.className ? img.className + ' ' : '') + 'vt-code-slot-host';
      if (img.id) host.id = img.id;
      host.setAttribute('data-media-slot', slot);
      host.setAttribute('data-code-kind', entry.kind || 'code_image');
      if (img.getAttribute('style')) host.setAttribute('style', img.getAttribute('style'));
      if (cs.position === 'absolute' || cs.position === 'fixed') {
        host.style.position = cs.position;
        host.style.inset = '0';
      } else if (!host.style.position) {
        host.style.position = 'relative';
      }
      host.style.width = '100%';
      host.style.height = '100%';
      host.style.overflow = 'hidden';
      host.style.display = 'block';
      host.style.background = '#070911';
      if (cs.borderRadius && cs.borderRadius !== '0px') host.style.borderRadius = cs.borderRadius;
      if (cs.zIndex && cs.zIndex !== 'auto') host.style.zIndex = cs.zIndex;
      if (entry.css) {
        var st = document.createElement('style');
        st.textContent = entry.css;
        host.appendChild(st);
      }
      var inner = document.createElement('div');
      inner.style.width = '100%';
      inner.style.height = '100%';
      inner.innerHTML = entry.html;
      host.appendChild(inner);
      if (img.parentNode) {
        img.parentNode.replaceChild(host, img);
        MOUNTED_CODE_SLOTS.push({ el: host, gsapJs: entry.gsapJs || '' });
      }
      var tag = host.parentElement && host.parentElement.querySelector('.fx-media-tag');
      if (tag) tag.style.display = 'none';
    });
  }

  // Motor Responsivo Matemático v12.1: mantém fundo 100% full-bleed e enquadra TODOS os efeitos
  // (inclusive cards verticais 360×640, órbitas e mockups com position:absolute) dentro da zona segura
  // sem NENHUM corte horizontal ou vertical em 16:9 e 1:1.
  var fitZoneEl = null;
  var fitInnerEl = null;

  function ensureFitWrapper(){
    if (!root || (ASPECT !== '16:9' && ASPECT !== '1:1')) return;
    if (fitInnerEl) return;
    var stage = root.querySelector('.fx-stage') || root.firstElementChild;
    if (!stage) return;

    var fgNodes = [];
    Array.prototype.slice.call(stage.children).forEach(function(ch){
      if (!ch || ch.tagName === 'STYLE' || ch.tagName === 'SCRIPT') return;
      if (
        ch.classList.contains('fx-bg-media') ||
        ch.classList.contains('fx-scrim') ||
        ch.classList.contains('fx-focal-glow') ||
        ch.classList.contains('ig13-full') ||
        ch.classList.contains('fx-fit-zone')
      ) return;
      fgNodes.push(ch);
    });
    if (!fgNodes.length) return;

    fitZoneEl = document.createElement('div');
    fitZoneEl.className = 'fx-fit-zone';
    fitInnerEl = document.createElement('div');
    fitInnerEl.className = 'fx-fit-inner';
    // Largura de referência confortável para os efeitos (evita esmagar grids/cards desenhados p/ 320-360px)
    fitInnerEl.style.minWidth = '336px';

    fgNodes.forEach(function(ch){
      fitInnerEl.appendChild(ch);
    });
    fitZoneEl.appendChild(fitInnerEl);
    stage.appendChild(fitZoneEl);
  }

  function applyResponsiveReflow(){
    if (!root || (ASPECT !== '16:9' && ASPECT !== '1:1')) return;
    ensureFitWrapper();
    if (!fitZoneEl || !fitInnerEl) return;

    // Em 16:9, quando há 2+ blocos diretos de primeiro plano sem posicionamento absoluto,
    // organiza em linha horizontal (.fx-landscape-row) para aproveitar a largura widescreen sem faixas vazias.
    if (ASPECT === '16:9') {
      var flowChildren = 0;
      for (var k = 0; k < fitInnerEl.children.length; k++) {
        var cPos = window.getComputedStyle(fitInnerEl.children[k]).position;
        if (cPos !== 'absolute' && cPos !== 'fixed') flowChildren++;
      }
      if (flowChildren >= 2 && flowChildren <= 3 && fitInnerEl.scrollHeight > availH * 1.15) {
        fitInnerEl.classList.add('fx-landscape-row');
      } else {
        fitInnerEl.classList.remove('fx-landscape-row');
      }
    }

    // Mede em escala 1:1 sem distorção
    fitInnerEl.style.transform = 'scale(1)';
    var availW = Math.max(160, fitZoneEl.clientWidth - 8);
    var availH = Math.max(140, fitZoneEl.clientHeight - 6);

    // Calcula bounding box real união de todos os filhos (inclui elementos com position:absolute ou overflows)
    var innerRect = fitInnerEl.getBoundingClientRect();
    var rootScale = 1;
    try {
      var st = window.getComputedStyle(root).transform;
      if (st && st.indexOf('matrix(') === 0) {
        var parsed = parseFloat(st.slice(7));
        if (isFinite(parsed) && parsed > 0.1) rootScale = parsed;
      }
    } catch(e){}

    var minL = innerRect.left;
    var maxR = innerRect.right;
    var minT = innerRect.top;
    var maxB = innerRect.bottom;

    var descendants = fitInnerEl.querySelectorAll('*');
    for (var i = 0; i < descendants.length; i++) {
      var d = descendants[i];
      if (!d || d.tagName === 'STYLE' || d.tagName === 'SCRIPT') continue;
      var r = d.getBoundingClientRect();
      if (r.width < 1 && r.height < 1) continue;
      if (r.left < minL) minL = r.left;
      if (r.right > maxR) maxR = r.right;
      if (r.top < minT) minT = r.top;
      if (r.bottom > maxB) maxB = r.bottom;
    }

    var contentW = Math.max(fitInnerEl.scrollWidth, fitInnerEl.offsetWidth, (maxR - minL) / rootScale);
    var contentH = Math.max(fitInnerEl.scrollHeight, fitInnerEl.offsetHeight, (maxB - minT) / rootScale);

    if (contentW > 10 && contentH > 10) {
      var maxScale = ASPECT === '16:9' ? 1.12 : 1.06;
      var fitScale = Math.min(maxScale, availW / contentW, availH / contentH);
      fitScale = Math.max(0.42, Math.min(maxScale, fitScale));
      fitInnerEl.style.transform = 'scale(' + fitScale.toFixed(4) + ')';
    }
  }

  function fit(){
    if(!root) return;
    var s = Math.min(window.innerWidth / ${stageBaseW}, window.innerHeight / ${stageBaseH});
    root.style.transform = 'translate(-50%, -50%) scale(' + s + ')';
  }
  window.addEventListener('resize', function(){ fit(); applyResponsiveReflow(); });
  fit();
  applyResponsiveReflow();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function(){ applyResponsiveReflow(); }).catch(function(){});
  }

  var tl = null;
  var dur = ${Number(durationSec) || 5};
  var currentMode = ${isControlled ? "'controlled'" : "'loop'"};
  var currentPosterT = ${typeof initialPosterT === 'number' && Number.isFinite(initialPosterT) ? `Math.max(0, Math.min(${Number(durationSec) || 5}, ${initialPosterT}))` : '0'};
  var pendingSeek = null;

  function applyLiveStyle(cssText, fontUrl){
    var skinEl = document.getElementById('fx-style-skin');
    if (skinEl) skinEl.textContent = cssText || '';
    var fontEl = document.getElementById('fx-style-font');
    if (fontEl) {
      if (fontUrl) {
        if (fontEl.getAttribute('href') !== fontUrl) {
          fontEl.setAttribute('media', 'print');
          fontEl.setAttribute('href', fontUrl);
        }
      } else {
        fontEl.removeAttribute('href');
      }
    }
    fit();
    applyResponsiveReflow();
  }

  function applyLiveMode(nextMode, nextPosterT){
    currentMode = nextMode === 'loop' ? 'loop' : 'controlled';
    if (typeof nextPosterT === 'number' && isFinite(nextPosterT)) {
      currentPosterT = Math.max(0, Math.min(dur, nextPosterT));
    }
    if (!tl) return;
    if (currentMode === 'loop') {
      tl.repeat(-1);
      tl.repeatDelay(0.30);
      tl.play(0);
    } else {
      tl.repeat(0);
      tl.pause();
      tl.time(currentPosterT, true);
    }
  }

  window.addEventListener('message', function(ev){
    var d = ev.data;
    if (!d || typeof d !== 'object') return;
    if (d.effectId && d.effectId !== ${JSON.stringify(effectId)}) return;
    if (d.type === 'FX_SET_STYLE') {
      applyLiveStyle(d.cssSkinOverride || '', d.googleFontsUrl || '');
      return;
    }
    if (d.type === 'FX_SET_MODE') {
      applyLiveMode(d.mode, d.posterTimeSec);
      return;
    }
    if (d.type === 'FX_SEEK') {
      var t = Math.max(0, Math.min(dur, Number(d.time) || 0));
      if (tl) {
        tl.pause();
        tl.time(t, false);
      } else {
        pendingSeek = t;
      }
    }
  });

  function boot(){
    if(typeof gsap === 'undefined'){ setTimeout(boot, 25); return; }
    fit();
    tl = gsap.timeline({ paused: true });
    var palette = {
      primary: ${JSON.stringify(brandPalette?.primary || '#D4D4D8')},
      accent: ${JSON.stringify(brandPalette?.accent || '#E4E4E7')},
      highlight: ${JSON.stringify(brandPalette?.highlight || brandPalette?.accent || '#FAFAFA')},
      pixAccent: '#A1A1AA',
      gold: '#D4D4D8'
    };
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
    var autoFitText = function(){
      if (!root) return;
      var maxStageTextW = Math.max(240, (root.clientWidth || 360) - 28);
      var targets = root.querySelectorAll('h1,h2,h3,.fx-title,.ig10-center strong,.b20-word,.b23-led strong,.s2d-bubble,.b29-btn b,.op-rad-hud strong');
      targets.forEach(function(el){
        if (!el || el.classList.contains('b21-giant')) return;
        el.style.maxWidth = '100%';
        el.style.overflowWrap = 'break-word';
        var parentBox = el.parentElement;
        var limitW = Math.min(maxStageTextW, (parentBox && parentBox.clientWidth > 40 ? parentBox.clientWidth - 16 : maxStageTextW));
        var fs = parseFloat(window.getComputedStyle(el).fontSize || '18');
        var guard = 0;
        while (guard < 12 && fs > 11 && (el.scrollWidth > limitW + 2 || el.getBoundingClientRect().width > maxStageTextW)) {
          fs = Math.max(11, Math.floor(fs * 0.9));
          el.style.fontSize = fs + 'px';
          el.style.lineHeight = '1.15';
          guard += 1;
        }
      });
    };
    autoFitText();

    try {
      var fn = new Function('tl','el','t0','dur','palette','gsap', ${JSON.stringify(safeGsap)});
      fn(tl, root, 0, dur, palette, gsap);
      MOUNTED_CODE_SLOTS.forEach(function(item){
        if (!item.gsapJs) return;
        try {
          var slotTl = gsap.timeline();
          var slotFn = new Function('tl','el','dur','gsap', item.gsapJs);
          slotFn(slotTl, item.el, dur, gsap);
          tl.add(slotTl, 0);
        } catch (slotErr) {
          console.error('[EffectStageFrame:codeSlot]', slotErr);
        }
      });
      if (tl.totalDuration() < dur) {
        tl.to({}, { duration: Math.max(0.01, dur - tl.totalDuration()) });
      }
    } catch(e) {
      console.error('[EffectStageFrame]', e);
    }

    if (pendingSeek !== null) {
      tl.pause();
      tl.time(pendingSeek, false);
      pendingSeek = null;
    } else {
      applyLiveMode(currentMode, currentPosterT);
    }

    var notify = function(){
      fit();
      applyResponsiveReflow();
      window.parent.postMessage({ type: 'FX_READY', effectId: ${JSON.stringify(effectId)}, timelineDuration: tl.totalDuration() }, '*');
    };
    notify();
  }
  boot();
})();
</script>
</body>
</html>`;
    }, [effectId, durationSec, htmlTemplate, cssTemplate, gsapTimeline, brandPalette, brandPriorityMode, reserveCaptionFooter, contentReserveRightPx, contentReserveLeftPx, blankMediaSlots, aspectRatio, mediaOverrides, mediaCodeOverrides]);

    return (
      <div
        ref={containerRef}
        className={`relative w-full h-full bg-[#09090B] overflow-hidden select-none ${className}`}
      >
        {inView ? (
          <iframe
            ref={iframeRef}
            key={`${effectId}_${aspectRatio}_${brandPriorityMode ? 'bp' : 'std'}_${playKey}`}
            title={name}
            sandbox="allow-scripts"
            onLoad={() => {
              postStyleToIframe(activeStyleRef.current);
              postModeToIframe(modeRef.current, posterTimeRef.current);
            }}
            className="w-full h-full border-0 pointer-events-none"
            srcDoc={srcDoc}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#09090B] text-[10px] font-mono text-zinc-600">
            {aspectRatio}
          </div>
        )}
      </div>
    );
  }
);

export default EffectStageFrame;
