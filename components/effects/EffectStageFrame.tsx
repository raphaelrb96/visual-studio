'use client';

import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';

export interface EffectStageFrameHandle {
  seek: (timeSec: number) => void;
}

interface EffectStageFrameProps {
  effectId: string;
  name: string;
  durationSec: number;
  htmlTemplate?: string;
  cssTemplate?: string;
  gsapTimeline?: string;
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
        '<div style="padding:28px;border-radius:20px;border:1.5px solid rgba(56,189,248,0.45);background:#0E1629;text-align:center;width:296px;"><div style="font-size:11px;color:#38BDF8;font-weight:800;letter-spacing:0.16em;">PREVIEW</div><div style="font-size:24px;font-weight:900;margin-top:8px;">Efeito Visual</div></div>';
      const safeGsap =
        gsapTimeline ||
        "tl.from('#fx-root > *',{opacity:0,y:24,scale:0.94,duration:0.45,ease:'back.out(1.5)'},0.08);";
      const isControlled = mode === 'controlled';

      return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800;900&family=JetBrains+Mono:wght@600;800&display=swap" rel="stylesheet">
<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
<style>
*,*::before,*::after{box-sizing:border-box;}
html,body{margin:0;padding:0;width:100%;height:100%;background:#070B14;color:#F8FAFC;font-family:'Plus Jakarta Sans',system-ui,-apple-system,sans-serif;overflow:hidden;-webkit-font-smoothing:antialiased;}
#fx-viewport{position:relative;width:100%;height:100%;overflow:hidden;}
#fx-root{position:absolute;top:50%;left:50%;width:360px;height:640px;transform-origin:center center;display:flex;align-items:center;justify-content:center;overflow:hidden;}
${cssTemplate || ''}
</style>
</head>
<body>
<div id="fx-viewport"><div id="fx-root">${safeHtml}</div></div>
<script>
(function(){
  var root = document.getElementById('fx-root');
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
    var tl = gsap.timeline(isControlled ? { paused: true } : { repeat: -1, repeatDelay: 0.55 });
    var palette = { primary:'#1C75BC', accent:'#3B82F6', highlight:'#38BDF8', pixAccent:'#10B981', gold:'#FBBF24' };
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
    }, [effectId, durationSec, htmlTemplate, cssTemplate, gsapTimeline, mode]);

    return (
      <div
        ref={containerRef}
        className={`relative w-full h-full bg-[#070B14] overflow-hidden select-none ${className}`}
      >
        {inView ? (
          <iframe
            ref={iframeRef}
            key={`${effectId}_${mode}_${playKey}`}
            title={name}
            sandbox="allow-scripts"
            className={`w-full h-full border-0 ${mode === 'loop' ? 'pointer-events-none' : ''}`}
            srcDoc={srcDoc}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[#070B14] text-[10px] font-mono text-zinc-600">
            9:16
          </div>
        )}
      </div>
    );
  }
);

export default EffectStageFrame;
