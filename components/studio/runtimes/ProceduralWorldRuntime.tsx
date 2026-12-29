'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildPostProcessingCssFilter,
  ENVIRONMENT_PASS_META,
  normalizeEnvironmentPreset,
  renderEnvironment25dAtmosphereOverlaySvg,
  renderEnvironment2DSvg,
  resolveEnvironmentPipeline,
  type EnvironmentBlueprint,
  type WorldAspectRatio,
} from '@/lib/procedural-world/environments';
import { renderWorldSceneGraphSvg } from '@/lib/procedural-world/scene-graph-renderer';
import type { WorldSceneGraph } from '@/lib/procedural-world/scene-graph-types';
import {
  resolveStudio2DStyleProfile,
  useStyleGoogleFont,
  type BrandColorInput,
} from '@/lib/studio-2d';
import type { VisualStyleRecord } from '@/lib/visual-styles';

interface ProceduralWorldRuntimeProps {
  blueprint: EnvironmentBlueprint;
  mode: 'loop' | 'controlled';
  currentTimeSec?: number;
  durationSec?: number;
  aspectRatio?: WorldAspectRatio;
  /** Tema & Estilo Visual (27 estilos -> filtros SVG/textura/contorno 2D) */
  activeStyle?: VisualStyleRecord | null;
  /** Paleta da Marca Ativa Global (colore apenas telões, LEDs, outdoors e acentos variáveis) */
  brandPalette?: BrandColorInput | null;
  /** Em cenas compostas (SceneMasterCompositor), desative o overlay interno para evitar dupla camada sobre L5 */
  includeOverlay?: boolean;
  /** Exibe linha guia pontilhada da calibração de chão (`groundPlane.groundY`) no inspetor de /worlds */
  showFloorGuide?: boolean;
  /** Preview Progressivo 1→8 no inspetor de /worlds (1=model .. 8=post-processing; null=todas ativas conforme config) */
  previewStageLimit?: number | null;
  className?: string;
}

export default function ProceduralWorldRuntime({
  blueprint,
  mode,
  currentTimeSec = 0,
  durationSec = 8,
  aspectRatio = '9:16',
  activeStyle = null,
  brandPalette = null,
  includeOverlay = true,
  showFloorGuide = false,
  previewStageLimit = null,
  className = '',
}: ProceduralWorldRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0);

  const renderMode = blueprint.renderMode ?? '2d-parallax';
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
        for (const entry of entries) setInView(entry.isIntersecting);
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

  useEffect(() => {
    if (renderMode !== 'ultrarealistic-video-bg' || !blueprint.videoUrl) return;
    const vid = videoRef.current;
    if (!vid) return;
    if (mode === 'controlled') {
      const target = activeTime % (vid.duration || 10);
      if (Math.abs(vid.currentTime - target) > 0.25) {
        try {
          vid.currentTime = target;
        } catch {
          // ignore
        }
      }
    }
  }, [renderMode, blueprint.videoUrl, mode, activeTime]);

  const kenBurnsStyle = useMemo<React.CSSProperties>(() => {
    if (isStatic || blueprint.cameraMove === 'static') {
      return { transform: 'scale(1.04)' };
    }
    const p = (activeTime % Math.max(1, durationSec)) / Math.max(1, durationSec);
    const wave = Math.sin(p * Math.PI * 2) * 0.5 + 0.5;
    switch (blueprint.cameraMove ?? 'dolly-in') {
      case 'dolly-out':
        return { transform: `scale(${(1.16 - wave * 0.12).toFixed(4)})` };
      case 'tracking-shot':
      case 'pan-parallax':
        return { transform: `scale(1.14) translate3d(${(-4 + wave * 8).toFixed(2)}%, 0, 0)` };
      case 'crane-up':
        return { transform: `scale(1.14) translate3d(0, ${(4 - wave * 8).toFixed(2)}%, 0)` };
      case 'dolly-in':
      default:
        return { transform: `scale(${(1.04 + wave * 0.14).toFixed(4)})` };
    }
  }, [isStatic, blueprint.cameraMove, activeTime, durationSec]);

  const resolvedPipeline = useMemo(
    () =>
      resolveEnvironmentPipeline(
        blueprint,
        normalizeEnvironmentPreset(blueprint.preset),
        previewStageLimit
      ),
    [blueprint, previewStageLimit]
  );

  const svg2dMarkup = useMemo(() => {
    if (renderMode === 'ultrarealistic-photo-2.5d' && blueprint.mediaUrl) return '';
    if (renderMode === 'ultrarealistic-video-bg' && blueprint.videoUrl) return '';
    const sceneGraph = (blueprint as unknown as { sceneGraph?: WorldSceneGraph }).sceneGraph;
    if (sceneGraph && Array.isArray(sceneGraph.parallaxLayers) && sceneGraph.parallaxLayers.length > 0) {
      return renderWorldSceneGraphSvg(sceneGraph, activeTime, aspectRatio, brandPalette);
    }
    const customSvg = (blueprint as unknown as { customSvgMarkup?: string; svgMarkup?: string })
      .customSvgMarkup || (blueprint as unknown as { svgMarkup?: string }).svgMarkup;
    if (typeof customSvg === 'string' && customSvg.includes('<svg')) {
      return customSvg;
    }
    return renderEnvironment2DSvg(
      blueprint,
      activeTime,
      aspectRatio,
      brandPalette,
      null,
      activeStyle,
      includeOverlay,
      previewStageLimit
    );
  }, [
    renderMode,
    blueprint,
    activeTime,
    aspectRatio,
    brandPalette,
    activeStyle,
    includeOverlay,
    previewStageLimit,
  ]);

  const atmosphere25d = useMemo(() => {
    if (
      (renderMode !== 'ultrarealistic-photo-2.5d' || !blueprint.mediaUrl) &&
      (renderMode !== 'ultrarealistic-video-bg' || !blueprint.videoUrl)
    ) {
      return { svg: '', cssFilter: 'none' };
    }
    return renderEnvironment25dAtmosphereOverlaySvg(
      blueprint,
      activeTime,
      aspectRatio,
      brandPalette,
      activeStyle,
      previewStageLimit
    );
  }, [
    renderMode,
    blueprint,
    activeTime,
    aspectRatio,
    brandPalette,
    activeStyle,
    previewStageLimit,
  ]);

  // Combina filtro de Pós-Processamento (Pass 8) + cssFilter do estilo em mídias 2.5D (sem duplo filtro no 2D vetorial)
  const isMediaBg =
    (renderMode === 'ultrarealistic-video-bg' && Boolean(blueprint.videoUrl)) ||
    (renderMode === 'ultrarealistic-photo-2.5d' && Boolean(blueprint.mediaUrl));
  const postCssFilter = useMemo(
    () => buildPostProcessingCssFilter(resolvedPipeline.postProcessing),
    [resolvedPipeline.postProcessing]
  );
  const styleFilter = useMemo<React.CSSProperties | undefined>(() => {
    const parts: string[] = [];
    if (isMediaBg && styleProfile.cssFilter && styleProfile.cssFilter !== 'none') {
      parts.push(styleProfile.cssFilter);
    }
    if (postCssFilter && postCssFilter !== 'none') {
      parts.push(postCssFilter);
    }
    if (isMediaBg && !resolvedPipeline.baseColour.enabled) {
      parts.push('grayscale(1) contrast(0.85)');
    }
    return parts.length > 0 ? { filter: parts.join(' ') } : undefined;
  }, [isMediaBg, styleProfile.cssFilter, postCssFilter, resolvedPipeline.baseColour.enabled]);

  const calibratedGroundY = Math.max(
    55,
    Math.min(88, blueprint.groundPlane?.groundY ?? blueprint.sceneConfig?.horizonPct ?? 78)
  );
  const contactShadowAlpha = Math.max(0, Math.min(1, blueprint.groundPlane?.contactShadowOpacity ?? 0.55));

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden bg-[#09090B] select-none ${className}`}
    >
      <div style={styleFilter} className="relative w-full h-full">
      {renderMode === 'ultrarealistic-video-bg' && blueprint.videoUrl ? (
        <>
          <video
            ref={videoRef}
            src={blueprint.videoUrl}
            poster={blueprint.mediaUrl}
            autoPlay={mode === 'loop'}
            loop
            muted
            playsInline
            style={kenBurnsStyle}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/55 pointer-events-none" />
          {atmosphere25d.svg && (
            <div
              className="absolute inset-0 pointer-events-none"
              dangerouslySetInnerHTML={{ __html: atmosphere25d.svg }}
            />
          )}
        </>
      ) : renderMode === 'ultrarealistic-photo-2.5d' && blueprint.mediaUrl ? (
        <>
          <img
            src={blueprint.mediaUrl}
            alt={blueprint.name || blueprint.preset}
            style={kenBurnsStyle}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/50 pointer-events-none" />
          {atmosphere25d.svg && (
            <div
              className="absolute inset-0 pointer-events-none"
              dangerouslySetInnerHTML={{ __html: atmosphere25d.svg }}
            />
          )}
        </>
      ) : (
        <div className="relative w-full h-full">
          <div
            className="w-full h-full [&>svg]:w-full [&>svg]:h-full"
            dangerouslySetInnerHTML={{ __html: svg2dMarkup }}
          />
          {(renderMode === 'ultrarealistic-photo-2.5d' ||
            renderMode === 'ultrarealistic-video-bg') && (
            <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-zinc-950/85 border border-zinc-700 text-[9px] font-bold uppercase tracking-wider text-zinc-200">
              {renderMode === 'ultrarealistic-video-bg'
                ? 'Slot Vídeo B-Roll · Chão Calibrável'
                : 'Cenário 2.5D · Gerar com IA ou Enviar Foto'}
            </div>
          )}
        </div>
      )}
      </div>

      {/* HUD opcional do Preview Progressivo 1→8 (visível apenas no inspetor de /worlds quando ativo) */}
      {typeof previewStageLimit === 'number' && previewStageLimit >= 1 && previewStageLimit <= 8 && (
        <div
          data-pipeline-stage-hud={String(previewStageLimit)}
          className="absolute top-2.5 left-2.5 right-2.5 flex flex-wrap gap-1 pointer-events-none z-30"
        >
          {ENVIRONMENT_PASS_META.map((pass) => {
            const isCurrent = pass.step === previewStageLimit;
            const isIncluded = pass.step <= previewStageLimit;
            return (
              <span
                key={pass.id}
                className={`px-2 py-0.5 rounded-full text-[9px] font-black tracking-tight border shadow-sm ${
                  isCurrent
                    ? 'bg-gold-400 text-zinc-950 border-gold-300'
                    : isIncluded
                      ? 'bg-white/90 text-zinc-900 border-white/80'
                      : 'bg-zinc-950/75 text-zinc-500 border-zinc-800'
                }`}
              >
                {pass.badge}
              </span>
            );
          })}
        </div>
      )}

      {/* Guia visual de calibração do plano do chão (visível apenas no inspetor de /worlds) */}
      {showFloorGuide && (
        <div
          data-floor-calibration-guide="true"
          className="absolute inset-x-0 pointer-events-none z-30"
          style={{ top: `${calibratedGroundY}%` }}
        >
          <div className="w-full border-t border-dashed border-gold-400/90 relative">
            <span className="absolute right-2 -top-5 px-2 py-0.5 rounded bg-black/85 border border-gold-400/60 text-[9px] font-mono font-bold text-gold-300">
              CHÃO · {Math.round(calibratedGroundY)}%
            </span>
            <div
              className="mx-auto -mt-1.5 rounded-full"
              style={{
                width: '34%',
                height: '10px',
                background: `radial-gradient(ellipse at center, rgba(0,0,0,${contactShadowAlpha.toFixed(2)}) 0%, rgba(250,204,21,0.35) 55%, transparent 80%)`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
