'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildEnvironment3DScene,
  getWorldViewBox,
  renderEnvironment2DSvg,
  renderParticlesSvgLayer,
  type EnvironmentBlueprint,
  type WorldAspectRatio,
} from '@/lib/procedural-world/environments';
import {
  applyStyleProfileToObject3D,
  resolveThreeStyleProfile,
} from '@/lib/procedural-world/pbr-engine';
import { getSharedWebGLPool } from '@/lib/procedural-world/shared-webgl-pool';
import type { VisualStyleRecord } from '@/lib/visual-styles';

interface ProceduralWorldRuntimeProps {
  blueprint: EnvironmentBlueprint;
  mode: 'loop' | 'controlled';
  currentTimeSec?: number;
  durationSec?: number;
  aspectRatio?: WorldAspectRatio;
  /** Tema & Estilo Visual opcional (27 estilos) — altera shader/acabamento SEM alterar as cores naturais do mundo */
  activeStyle?: VisualStyleRecord | null;
  className?: string;
}

export default function ProceduralWorldRuntime({
  blueprint,
  mode,
  currentTimeSec = 0,
  durationSec = 8,
  aspectRatio = '9:16',
  activeStyle,
  className = '',
}: ProceduralWorldRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0);

  const sceneBundleRef = useRef<ReturnType<typeof buildEnvironment3DScene> | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 320, h: 320 });

  const renderMode =
    blueprint.renderMode ?? (blueprint.mode === '3d' ? '3d-procedural' : '2d-parallax');
  const isThree =
    renderMode === '3d-procedural' ||
    (renderMode === 'fictional-stylized' && blueprint.mode === '3d');
  const isStatic = blueprint.motionBehavior === 'static';

  const styleProfile = useMemo(() => resolveThreeStyleProfile(activeStyle), [activeStyle]);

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
      if (now - lastTick >= 32) {
        lastTick = now;
        setLoopTime((now - startTs) / 1000);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, inView, isStatic]);

  const activeTime = isStatic ? 0 : mode === 'controlled' ? currentTimeSec : loopTime;

  const paintNow = () => {
    const canvas = canvas2dRef.current;
    const bundle = sceneBundleRef.current;
    if (!canvas || !bundle) return;
    const { w, h } = sizeRef.current;
    getSharedWebGLPool().renderToCanvas2D(bundle.scene, bundle.camera, canvas, {
      width: w,
      height: h,
      exposure: styleProfile.exposure,
      pixelRatioCap: styleProfile.pixelRatioCap,
      transparentBg: false,
      clearColor: blueprint.bgColor || '#09090B',
    });
  };

  // Setup Cena 3D usando Pool Único WebGL v8.0 + HDRI 360° em Cache Persistente
  useEffect(() => {
    if (!isThree || !inView) return;
    const canvas = canvas2dRef.current;
    const host = containerRef.current;
    if (!canvas || !host) return;

    const pool = getSharedWebGLPool();
    const width = Math.max(160, host.clientWidth || 320);
    const height = Math.max(160, host.clientHeight || 320);
    sizeRef.current = { w: width, h: height };

    const bundle = buildEnvironment3DScene(blueprint, aspectRatio);
    bundle.camera.aspect = width / height;
    bundle.camera.updateProjectionMatrix();
    applyStyleProfileToObject3D(bundle.worldGroup, styleProfile);
    sceneBundleRef.current = bundle;

    const detachEnv = pool.attachSharedEnvironment(bundle.scene, {
      hdriUrl: blueprint.hdriUrl,
      asBackground: Boolean(blueprint.hdriUrl),
      backgroundBlurriness: blueprint.hdriBackgroundBlur ?? 0.07,
      backgroundIntensity: 0.85,
      environmentIntensity: 1.05,
      onLoaded: () => paintNow(),
    });

    bundle.updateAt(0, durationSec);
    paintNow();

    const onResize = () => {
      if (!host || !sceneBundleRef.current) return;
      const w = Math.max(140, host.clientWidth || 320);
      const h = Math.max(140, host.clientHeight || 320);
      sizeRef.current = { w, h };
      sceneBundleRef.current.camera.aspect = w / h;
      sceneBundleRef.current.camera.updateProjectionMatrix();
      paintNow();
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(host);

    return () => {
      ro?.disconnect();
      detachEnv();
      sceneBundleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isThree,
    inView,
    aspectRatio,
    durationSec,
    blueprint.id,
    blueprint.preset,
    blueprint.mode,
    blueprint.renderMode,
    blueprint.bgColor,
    blueprint.fogColor,
    blueprint.fogDensity,
    blueprint.cameraMove,
    blueprint.particleKind,
    blueprint.motionBehavior,
    blueprint.hdriUrl,
    blueprint.hdriBackgroundBlur,
    blueprint.pbrGroundPreset,
    styleProfile,
  ]);

  useEffect(() => {
    if (!isThree || !inView) return;
    const bundle = sceneBundleRef.current;
    if (!bundle) return;
    bundle.updateAt(activeTime, durationSec);
    paintNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isThree, inView, activeTime, durationSec, styleProfile]);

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

  const svg2dMarkup = useMemo(() => {
    if (isThree) return '';
    if (renderMode === 'ultrarealistic-photo-2.5d' && blueprint.mediaUrl) return '';
    if (renderMode === 'ultrarealistic-video-bg' && blueprint.videoUrl) return '';
    return renderEnvironment2DSvg(blueprint, activeTime, aspectRatio);
  }, [isThree, renderMode, blueprint, activeTime, aspectRatio]);

  const overlayParticlesMarkup = useMemo(() => {
    if (
      (renderMode !== 'ultrarealistic-photo-2.5d' || !blueprint.mediaUrl) &&
      (renderMode !== 'ultrarealistic-video-bg' || !blueprint.videoUrl)
    ) {
      return '';
    }
    const { w, h } = getWorldViewBox(aspectRatio);
    const inner = renderParticlesSvgLayer(
      blueprint.particleKind,
      activeTime,
      w,
      h,
      blueprint.accentColor ?? '#E4E4E7'
    );
    if (!inner) return '';
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  }, [
    renderMode,
    blueprint.mediaUrl,
    blueprint.videoUrl,
    blueprint.particleKind,
    blueprint.accentColor,
    aspectRatio,
    activeTime,
  ]);

  const styleFilter =
    styleProfile.cssFilter && styleProfile.cssFilter !== 'none'
      ? { filter: styleProfile.cssFilter }
      : undefined;

  return (
    <div
      ref={containerRef}
      style={styleFilter}
      className={`relative w-full h-full overflow-hidden bg-[#09090B] select-none ${className}`}
    >
      {isThree ? (
        <canvas ref={canvas2dRef} className="w-full h-full block" />
      ) : renderMode === 'ultrarealistic-video-bg' && blueprint.videoUrl ? (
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
          {overlayParticlesMarkup && (
            <div
              className="absolute inset-0 pointer-events-none"
              dangerouslySetInnerHTML={{ __html: overlayParticlesMarkup }}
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
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/55 pointer-events-none" />
          {overlayParticlesMarkup && (
            <div
              className="absolute inset-0 pointer-events-none"
              dangerouslySetInnerHTML={{ __html: overlayParticlesMarkup }}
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
            <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-zinc-950/85 border border-zinc-700 text-[9px] font-bold uppercase tracking-wider text-zinc-300">
              {renderMode === 'ultrarealistic-video-bg'
                ? 'Slot Vídeo Real / B-Roll'
                : 'Slot Foto Ultra-Realista 2.5D'}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
