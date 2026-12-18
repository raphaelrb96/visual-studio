'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  renderObject2DSvg,
  type ProceduralObjectBlueprint,
} from '@/lib/procedural-world/objects';
import {
  resolveDualBrandTokens,
  resolveStudio2DStyleProfile,
  useStyleGoogleFont,
  type BrandColorInput,
} from '@/lib/studio-2d';
import type { VisualStyleRecord } from '@/lib/visual-styles';

interface ProceduralObjectRuntimeProps {
  blueprint: ProceduralObjectBlueprint;
  mode: 'loop' | 'controlled';
  currentTimeSec?: number;
  standaloneStage?: boolean;
  /** Tema & Estilo Visual opcional (27 estilos -> Editorial / Cel-Ink / Tactile Paper / Neon / Retro Pixel) */
  activeStyle?: VisualStyleRecord | null;
  /** Paleta da Marca Ativa Global (Dual-Color: materiais fiéis preservados + telas/faixas/botões da marca) */
  brandPalette?: BrandColorInput | null;
  /** Logomarca oficial da Marca Ativa Global (exibida em notebooks, celulares, troféus e cartões) */
  brandLogoUrl?: string | null;
  className?: string;
}

export default function ProceduralObjectRuntime({
  blueprint,
  mode,
  currentTimeSec = 0,
  standaloneStage = false,
  activeStyle,
  brandPalette,
  brandLogoUrl,
  className = '',
}: ProceduralObjectRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0);

  const renderMode = blueprint.renderMode ?? '2d-vector';
  const isStatic = blueprint.motionBehavior === 'static';

  const styleProfile = useMemo(() => resolveStudio2DStyleProfile(activeStyle), [activeStyle]);
  useStyleGoogleFont(activeStyle);
  const brandTokens = useMemo(
    () =>
      resolveDualBrandTokens(
        brandPalette,
        blueprint.primaryColor,
        blueprint.accentColor,
        brandLogoUrl
      ),
    [brandPalette, blueprint.primaryColor, blueprint.accentColor, brandLogoUrl]
  );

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
      { rootMargin: '120px 0px' }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [mode]);

  useEffect(() => {
    if (mode !== 'loop' || !inView || isStatic) return;
    let rafId = 0;
    let startTs = 0;
    let lastTick = 0;
    const tick = (now: number) => {
      if (!startTs) startTs = now;
      // 30fps suave nos cards de catálogo (0 sobrecarga de CPU/GPU)
      if (now - lastTick >= 32) {
        lastTick = now;
        setLoopTime((now - startTs) / 1000);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, inView, isStatic]);

  const activeTime = isStatic
    ? 0
    : styleProfile.quantizeTime(mode === 'controlled' ? currentTimeSec : loopTime);

  const motionStyle = useMemo<React.CSSProperties>(() => {
    const scale = blueprint.scale ?? 1;
    if (isStatic) return { transform: `scale(${scale})` };

    switch (blueprint.motionPreset ?? 'float') {
      case 'bounce-pop': {
        const y = -Math.abs(Math.sin(activeTime * 3.0)) * 10;
        const s = scale * (1 + Math.sin(activeTime * 6.0) * 0.02);
        return { transform: `translate3d(0, ${y.toFixed(1)}px, 0) scale(${s.toFixed(3)})` };
      }
      case 'pendulum': {
        const rot = Math.sin(activeTime * 2.0) * 7.5;
        return { transform: `rotate(${rot.toFixed(1)}deg) scale(${scale})` };
      }
      case 'orbit-pulse': {
        const ps = scale * (1 + Math.sin(activeTime * 3.0) * 0.05);
        return { transform: `scale(${ps.toFixed(3)})` };
      }
      case 'spin-3d': {
        const tilt = Math.sin(activeTime * 1.4) * 9;
        const y = Math.sin(activeTime * 2.1) * 6;
        return {
          transform: `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg) scale(${scale})`,
        };
      }
      case 'float': {
        const y = Math.sin(activeTime * 2.3) * 7;
        const rot = Math.sin(activeTime * 1.1) * 2.6;
        return {
          transform: `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale})`,
        };
      }
      case 'none':
      default:
        return { transform: `scale(${scale})` };
    }
  }, [blueprint.scale, blueprint.motionPreset, isStatic, activeTime]);

  const svgMarkup = useMemo(() => {
    if (renderMode === 'ultrarealistic-cutout' && blueprint.mediaUrl) return '';
    return renderObject2DSvg(blueprint, activeTime, brandPalette, brandLogoUrl, activeStyle);
  }, [renderMode, blueprint, activeTime, brandPalette, brandLogoUrl, activeStyle]);

  const cssFilterStyle =
    styleProfile.cssFilter && styleProfile.cssFilter !== 'none'
      ? { filter: styleProfile.cssFilter }
      : undefined;

  const innerContent =
    renderMode === 'ultrarealistic-cutout' && blueprint.mediaUrl ? (
      <div
        className="w-full h-full flex items-center justify-center p-4"
        style={{ ...motionStyle, ...cssFilterStyle }}
      >
        <div className="relative max-w-[85%] max-h-[85%] flex items-center justify-center">
          <img
            src={blueprint.mediaUrl}
            alt={blueprint.name || blueprint.label}
            className="max-w-full max-h-full object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.72)]"
          />
          {brandTokens.logoUrl && (
            <div
              className="absolute -bottom-2 -right-2 w-8 h-8 rounded-lg p-1 shadow-lg border flex items-center justify-center"
              style={{
                background: 'rgba(12,14,20,0.9)',
                borderColor: brandTokens.accent,
              }}
            >
              <img src={brandTokens.logoUrl} alt="Logo" className="w-full h-full object-contain" />
            </div>
          )}
        </div>
      </div>
    ) : (
      <div
        className="w-full h-full flex flex-col items-center justify-center p-3"
        style={{ ...motionStyle, ...cssFilterStyle }}
      >
        <div
          className="w-[82%] h-[82%] flex items-center justify-center drop-shadow-[0_14px_24px_rgba(0,0,0,0.6)] [&>svg]:w-full [&>svg]:h-full"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
        {renderMode === 'ultrarealistic-cutout' && !blueprint.mediaUrl && (
          <span className="mt-1 px-2 py-0.5 rounded-full bg-zinc-900/90 border border-zinc-700 text-[9px] font-bold uppercase tracking-wider text-zinc-300">
            Slot Cutout PNG Real
          </span>
        )}
      </div>
    );

  if (!standaloneStage) {
    return (
      <div ref={containerRef} className={`relative w-full h-full ${className}`}>
        {innerContent}
      </div>
    );
  }

  const stageBg = styleProfile.stageBackground;

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        background: stageBg,
        fontFamily: styleProfile.fontDisplay,
      }}
    >
      {!styleProfile.isStyled && (
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(212, 212, 216, 0.35) 1px, transparent 0)',
            backgroundSize: '20px 20px',
          }}
        />
      )}
      <div className="relative z-10 w-full h-full">{innerContent}</div>
    </div>
  );
}
