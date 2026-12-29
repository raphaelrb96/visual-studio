'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  renderObject2DSvg,
  type ProceduralObjectBlueprint,
} from '@/lib/procedural-world/objects';
import { renderObjectCompositeSvg } from '@/lib/procedural-world/scene-graph-renderer';
import type { ObjectCompositeSpec } from '@/lib/procedural-world/scene-graph-types';
import type { SceneLightContext } from '@/lib/procedural-world/environment-pipeline';
import {
  hexToRgba,
  resolveStudio2DStyleProfile,
  sanitizeSvgId,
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
  /** Paleta da Marca Ativa Global (Dual-Color: materiais fiéis preservados + telas/faixas/botões da marca, sem logo automática) */
  brandPalette?: BrandColorInput | null;
  /** Contexto de luz/sombra extraído do ambiente ativo (v11.10 cartoon-world-director) */
  sceneLight?: SceneLightContext | null;
  className?: string;
}

export default function ProceduralObjectRuntime({
  blueprint,
  mode,
  currentTimeSec = 0,
  standaloneStage = false,
  activeStyle,
  brandPalette,
  sceneLight = null,
  className = '',
}: ProceduralObjectRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0);

  const renderMode = blueprint.renderMode ?? '2d-vector';
  const isStatic = blueprint.motionBehavior === 'static';

  const styleProfile = useMemo(() => resolveStudio2DStyleProfile(activeStyle), [activeStyle]);
  useStyleGoogleFont(activeStyle);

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

    const speed = Math.max(0.25, Math.min(2.5, blueprint.propConfig?.motionSpeed ?? 1.0));
    const amp = Math.max(0.25, Math.min(2.0, blueprint.propConfig?.motionAmplitude ?? 1.0));
    const mt = activeTime * speed;

    switch (blueprint.motionPreset ?? 'float') {
      case 'bounce-pop': {
        const y = -Math.abs(Math.sin(mt * 3.0)) * 10 * amp;
        const s = scale * (1 + Math.sin(mt * 6.0) * 0.02 * amp);
        return { transform: `translate3d(0, ${y.toFixed(1)}px, 0) scale(${s.toFixed(3)})` };
      }
      case 'pendulum': {
        const rot = Math.sin(mt * 2.0) * 7.5 * amp;
        return { transform: `rotate(${rot.toFixed(1)}deg) scale(${scale})` };
      }
      case 'orbit-pulse': {
        const ps = scale * (1 + Math.sin(mt * 3.0) * 0.05 * amp);
        return { transform: `scale(${ps.toFixed(3)})` };
      }
      case 'spin-3d': {
        const tilt = Math.sin(mt * 1.4) * 9 * amp;
        const y = Math.sin(mt * 2.1) * 6 * amp;
        return {
          transform: `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${tilt.toFixed(1)}deg) scale(${scale})`,
        };
      }
      case 'float': {
        const y = Math.sin(mt * 2.3) * 7 * amp;
        const rot = Math.sin(mt * 1.1) * 2.6 * amp;
        return {
          transform: `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale})`,
        };
      }
      case 'none':
      default:
        return { transform: `scale(${scale})` };
    }
  }, [blueprint.scale, blueprint.motionPreset, blueprint.propConfig, isStatic, activeTime]);

  const svgMarkup = useMemo(() => {
    if (renderMode === 'ultrarealistic-cutout' && blueprint.mediaUrl) return '';
    const compositeSpec = (blueprint as unknown as { compositeSpec?: ObjectCompositeSpec }).compositeSpec;
    if (compositeSpec && Array.isArray(compositeSpec.parts) && compositeSpec.parts.length > 0) {
      return renderObjectCompositeSvg(compositeSpec, activeTime, brandPalette);
    }
    const customSvg =
      blueprint.customSvgMarkup || (blueprint as unknown as { svgMarkup?: string }).svgMarkup;
    if (typeof customSvg === 'string' && customSvg.includes('<svg')) {
      return customSvg;
    }
    return renderObject2DSvg(
      blueprint,
      activeTime,
      brandPalette,
      null,
      activeStyle,
      false,
      sceneLight
    );
  }, [renderMode, blueprint, activeTime, brandPalette, activeStyle, standaloneStage, sceneLight]);

  const stageBackdropSvg = useMemo(() => {
    if (!standaloneStage || !styleProfile.isStyled) return '';
    const bgUid = sanitizeSvgId(`objbg-${blueprint.id}-${styleProfile.styleId}`);
    const defs = styleProfile.buildSvgDefs(bgUid, brandPalette?.accent || styleProfile.styleAccent, activeTime);
    const backdrop = styleProfile.buildStageBackdropMarkup(bgUid, 240, 240, activeTime);
    return `<svg viewBox="0 0 240 240" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${backdrop}</svg>`;
  }, [standaloneStage, styleProfile, blueprint.id, brandPalette?.accent, activeTime]);

  const cssFilterStyle =
    styleProfile.cssFilter && styleProfile.cssFilter !== 'none'
      ? { filter: styleProfile.cssFilter }
      : undefined;

  const shadowDepth = Math.max(0, Math.min(1.5, blueprint.propConfig?.shadowDepth ?? 1.0));
  const dropShadowStyle =
    !standaloneStage && shadowDepth > 0.05
      ? {
          filter: `drop-shadow(${Math.round((sceneLight?.shadowOffsetX ?? 0) * 0.55)}px ${Math.round(14 * shadowDepth)}px ${Math.round(24 * shadowDepth)}px ${hexToRgba(sceneLight?.shadowColor || '#241726', Math.min(0.85, 0.58 * shadowDepth))})`,
        }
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
            style={dropShadowStyle}
            className="max-w-full max-h-full object-contain"
          />
        </div>
      </div>
    ) : (
      <div
        className="w-full h-full flex flex-col items-center justify-center p-3"
        style={{ ...motionStyle, ...cssFilterStyle }}
      >
        <div
          style={dropShadowStyle}
          className="w-[84%] h-[84%] flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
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

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        backgroundColor: '#0D0E12',
        backgroundImage:
          'linear-gradient(45deg, rgba(255,255,255,0.03) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.03) 75%), linear-gradient(45deg, rgba(255,255,255,0.03) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.03) 75%)',
        backgroundSize: '20px 20px',
        backgroundPosition: '0 0, 10px 10px',
        fontFamily: styleProfile.fontDisplay,
      }}
    >
      <div className="relative z-10 w-full h-full">{innerContent}</div>
    </div>
  );
}
