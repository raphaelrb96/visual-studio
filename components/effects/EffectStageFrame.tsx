'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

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
  return lum > 0.62 ? '#090D16' : '#FFFFFF';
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
  mediaOverrides?: Record<string, string> | null;
  mode: 'loop' | 'controlled';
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
      mediaOverrides,
      mode,
      playKey = 0,
      onReady,
      className = '',
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const [inView, setInView] = useState(mode === 'controlled');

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
      if (mode === 'controlled') {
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
            setInView(entry.isIntersecting);
          }
        },
        { rootMargin: '220px 0px' }
      );
      obs.observe(node);
      return () => obs.disconnect();
    }, [mode]);

    // Listen for FX_READY handshake in controlled mode
    useEffect(() => {
      if (mode !== 'controlled' || !onReady) return;
      const handler = (ev: MessageEvent) => {
        const d = ev.data;
        if (d && d.type === 'FX_READY' && d.effectId === effectId) {
          onReady({ timelineDuration: Number(d.timelineDuration || durationSec) });
        }
      };
      window.addEventListener('message', handler);
      return () => window.removeEventListener('message', handler);
    }, [mode, effectId, durationSec, onReady]);

    const srcDoc = useMemo(() => {
      const safeHtml =
        htmlTemplate ||
        '<div style="padding:28px;border-radius:20px;border:1.5px solid rgba(212,212,216,0.35);background:#18181B;text-align:center;width:296px;"><div style="font-size:11px;color:#D4D4D8;font-weight:800;letter-spacing:0.16em;">PREVIEW</div><div style="font-size:24px;font-weight:900;margin-top:8px;color:#FAFAFA;">Efeito Visual</div></div>';
      const safeGsap =
        gsapTimeline ||
        "tl.from('#fx-root > *',{opacity:0,y:24,scale:0.94,duration:0.45,ease:'back.out(1.5)'},0.08);";
      const isControlled = mode === 'controlled';

      const styleFontLink = activeStyle?.googleFontsUrl
        ? `<link href="${activeStyle.googleFontsUrl}" rel="stylesheet">`
        : '';
      const styleSkinCss = activeStyle?.cssSkinOverride || '';

      const brandOverrideCss =
        brandPalette && (brandPalette.primary || brandPalette.accent)
          ? `:root{${brandPalette.primary ? `--st-primary:${brandPalette.primary};--st-on-primary:${contrastOnHex(brandPalette.primary)};` : ''}${brandPalette.accent ? `--st-accent:${brandPalette.accent};` : ''}${brandPalette.secondary ? `--st-secondary:${brandPalette.secondary};` : ''}}`
          : '';

      const mediaMapJson = JSON.stringify(mediaOverrides || {});

      return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800;900&family=JetBrains+Mono:wght@600;800&display=swap" rel="stylesheet">
${styleFontLink}
<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
<style>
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
#fx-viewport{position:relative;width:100%;height:100%;overflow:hidden;}
#fx-root{position:absolute;top:50%;left:50%;width:360px;height:640px;transform-origin:center center;display:flex;align-items:center;justify-content:center;overflow:hidden;}
/* Universal v4.2 Zero-Deformation Semantic Primitives */
.fx-stage{position:relative;width:360px;height:640px;background:var(--st-bg);color:var(--st-text);display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;padding:22px;}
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
${cssTemplate || ''}
${styleSkinCss}
${brandOverrideCss}
</style>
</head>
<body>
<div id="fx-viewport"><div id="fx-root">${safeHtml}</div></div>
<script>
(function(){
  var root = document.getElementById('fx-root');
  var MEDIA_MAP = ${mediaMapJson};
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
        if (tag && tag.getAttribute('data-draft-only') === '1') tag.style.display = 'none';
      }
    });
  }
  function fit(){
    if(!root) return;
    var s = Math.min(window.innerWidth / 360, window.innerHeight / 640);
    root.style.transform = 'translate(-50%, -50%) scale(' + s + ')';
  }
  window.addEventListener('resize', fit);
  fit();

  function boot(){
    if(typeof gsap === 'undefined'){ setTimeout(boot, 25); return; }
    fit();
    var isControlled = ${isControlled ? 'true' : 'false'};
    var dur = ${Number(durationSec) || 5};
    var tl = gsap.timeline(isControlled ? { paused: true } : { repeat: -1, repeatDelay: 0.30 });
    var palette = {
      primary: ${JSON.stringify(brandPalette?.primary || '#D4D4D8')},
      accent: ${JSON.stringify(brandPalette?.accent || '#E4E4E7')},
      highlight: ${JSON.stringify(brandPalette?.highlight || brandPalette?.accent || '#FAFAFA')},
      pixAccent: '#A1A1AA',
      gold: '#D4D4D8'
    };
    try {
      var fn = new Function('tl','el','t0','dur','palette','gsap', ${JSON.stringify(safeGsap)});
      fn(tl, root, 0, dur, palette, gsap);
      if (tl.totalDuration() < dur) {
        tl.to({}, { duration: Math.max(0.01, dur - tl.totalDuration()) });
      }
    } catch(e) {
      console.error('[EffectStageFrame]', e);
    }

    if (isControlled) {
      tl.time(0, true);
      window.addEventListener('message', function(ev){
        var d = ev.data;
        if (d && d.type === 'FX_SEEK') {
          var t = Math.max(0, Math.min(dur, Number(d.time) || 0));
          tl.time(t, false);
        }
      });
      var notify = function(){
        fit();
        window.parent.postMessage({ type: 'FX_READY', effectId: ${JSON.stringify(effectId)}, timelineDuration: tl.totalDuration() }, '*');
      };
      if (document.fonts && document.fonts.ready) {
        var sent = false;
        var timer = setTimeout(function(){ if(!sent){ sent = true; notify(); } }, 220);
        document.fonts.ready.then(function(){ if(!sent){ sent = true; clearTimeout(timer); notify(); } });
      } else {
        notify();
      }
    }
  }
  boot();
})();
</script>
</body>
</html>`;
    }, [effectId, durationSec, htmlTemplate, cssTemplate, gsapTimeline, activeStyle, brandPalette, mediaOverrides, mode]);

    return (
      <div
        ref={containerRef}
        className={`relative w-full h-full bg-[#09090B] overflow-hidden select-none ${className}`}
      >
        {inView ? (
          <iframe
            ref={iframeRef}
            key={`${effectId}_${activeStyle?.id || 'base'}_${mode}_${playKey}`}
            title={name}
            sandbox="allow-scripts"
            className={`w-full h-full border-0 ${mode === 'loop' ? 'pointer-events-none' : ''}`}
            srcDoc={srcDoc}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#09090B] text-[10px] font-mono text-zinc-600">
            9:16
          </div>
        )}
      </div>
    );
  }
);

export default EffectStageFrame;
