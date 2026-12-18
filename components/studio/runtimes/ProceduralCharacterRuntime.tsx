'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  renderCharacter2DSvg,
  type CharacterActionKind,
  type CharacterBlueprint,
  type LipSyncViseme,
} from '@/lib/procedural-world/characters';
import {
  resolveDualBrandTokens,
  resolveStudio2DStyleProfile,
  useStyleGoogleFont,
  type BrandColorInput,
} from '@/lib/studio-2d';
import type { VisualStyleRecord } from '@/lib/visual-styles';

export type { LipSyncViseme };

interface ProceduralCharacterRuntimeProps {
  blueprint: CharacterBlueprint;
  action?: CharacterActionKind;
  isSpeaking?: boolean;
  /** Visema fonético real vindo do Edge TTS WordBoundary (sil/aa/ee/ih/oh/ou) */
  viseme?: LipSyncViseme;
  targetPoint?: { x: number; y: number };
  /** Tema & Estilo Visual (27 Estilos -> acabamento 2D editorial/cel-ink/paper/neon/retro) */
  activeStyle?: VisualStyleRecord | null;
  /**
   * Paleta da Marca Ativa Global (Dual-Color v9.0):
   * - Pele, cabelo, olhos e boca mantêm suas cores naturais fiéis.
   * - Roupas, gravata, capa, headset e crachá adaptam-se automaticamente à marca.
   */
  brandPalette?: BrandColorInput | null;
  /** Logomarca oficial da Marca Ativa Global (crachá / emblema no peito) */
  brandLogoUrl?: string | null;
  mode: 'loop' | 'controlled';
  currentTimeSec?: number;
  standaloneStage?: boolean;
  className?: string;
}

export default function ProceduralCharacterRuntime({
  blueprint,
  action,
  isSpeaking = false,
  viseme,
  targetPoint,
  activeStyle = null,
  brandPalette = null,
  brandLogoUrl = null,
  mode,
  currentTimeSec = 0,
  standaloneStage = false,
  className = '',
}: ProceduralCharacterRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0);

  const renderMode = blueprint.renderMode ?? '2d-vector-rig';
  const effectiveAction = action ?? blueprint.defaultAction ?? 'idle-breathe';
  const effectiveSpeaking =
    (viseme && viseme !== 'sil') || isSpeaking || effectiveAction === 'talk-gesture';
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
    if (renderMode !== 'ultrarealistic-video-avatar' || !blueprint.videoUrl) return;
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

  const svg2dMarkup = useMemo(() => {
    if (renderMode === 'ultrarealistic-photo-rig' && blueprint.mediaUrl) return '';
    if (renderMode === 'ultrarealistic-video-avatar' && blueprint.videoUrl) return '';
    return renderCharacter2DSvg(
      blueprint,
      activeTime,
      effectiveAction,
      effectiveSpeaking,
      targetPoint,
      brandPalette,
      brandLogoUrl,
      activeStyle,
      viseme
    );
  }, [
    renderMode,
    blueprint,
    activeTime,
    effectiveAction,
    effectiveSpeaking,
    targetPoint,
    brandPalette,
    brandLogoUrl,
    activeStyle,
    viseme,
  ]);

  const photoRigStyle = useMemo<React.CSSProperties>(() => {
    if (isStatic) return {};
    const breatheY = Math.sin(activeTime * 2.4) * 3;
    const talkTilt = effectiveSpeaking
      ? Math.sin(activeTime * 5.2) * 1.6
      : Math.sin(activeTime * 1.1) * 0.6;
    const talkScale = effectiveSpeaking ? 1 + Math.abs(Math.sin(activeTime * 9)) * 0.015 : 1;
    return {
      transform: `translate3d(0, ${breatheY.toFixed(1)}px, 0) rotate(${talkTilt.toFixed(2)}deg) scale(${talkScale.toFixed(3)})`,
    };
  }, [isStatic, activeTime, effectiveSpeaking]);

  const filterWrapStyle: React.CSSProperties =
    styleProfile.cssFilter && styleProfile.cssFilter !== 'none'
      ? { filter: styleProfile.cssFilter }
      : {};

  const innerContent =
    renderMode === 'ultrarealistic-video-avatar' && blueprint.videoUrl ? (
      <div
        className="w-full h-full flex items-end justify-center overflow-hidden"
        style={filterWrapStyle}
      >
        <video
          ref={videoRef}
          src={blueprint.videoUrl}
          poster={blueprint.mediaUrl}
          autoPlay={mode === 'loop'}
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
        />
      </div>
    ) : renderMode === 'ultrarealistic-photo-rig' && blueprint.mediaUrl ? (
      <div
        className="relative w-full h-full flex items-end justify-center p-2"
        style={{ ...photoRigStyle, ...filterWrapStyle }}
      >
        <img
          src={blueprint.mediaUrl}
          alt={blueprint.name}
          className="max-w-full max-h-full object-contain drop-shadow-[0_18px_32px_rgba(0,0,0,0.75)]"
        />
        {brandTokens.logoUrl && (
          <div
            className="absolute bottom-3 right-3 w-8 h-8 rounded-lg p-1 border shadow-lg flex items-center justify-center"
            style={{
              background: 'rgba(12,14,20,0.9)',
              borderColor: brandTokens.accent,
            }}
          >
            <img src={brandTokens.logoUrl} alt="Logo" className="w-full h-full object-contain" />
          </div>
        )}
      </div>
    ) : (
      <div
        className="w-full h-full flex flex-col items-center justify-center p-2"
        style={filterWrapStyle}
      >
        <div
          className="w-full h-[90%] flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
          dangerouslySetInnerHTML={{ __html: svg2dMarkup }}
        />
        {(renderMode === 'ultrarealistic-photo-rig' ||
          renderMode === 'ultrarealistic-video-avatar') && (
          <span className="px-2 py-0.5 rounded-full bg-zinc-900/90 border border-zinc-700 text-[9px] font-bold uppercase tracking-wider text-zinc-300">
            Slot Avatar Real (PNG / Vídeo)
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
        background: styleProfile.stageBackground,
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
