'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  GenerativeMotionProject,
  GenerativeTimelineClip,
  getVirtualCanvasSize,
} from '@/types/generative-motion';
import { getVideoStyleById } from '@/lib/video-styles';
import DynamicThreeRuntime from './runtimes/DynamicThreeRuntime';
import DynamicCanvas2DRuntime from './runtimes/DynamicCanvas2DRuntime';
import DynamicSvgDomRuntime from './runtimes/DynamicSvgDomRuntime';
import KineticSubtitleRuntime from './runtimes/KineticSubtitleRuntime';

interface GenerativeViewportPlayerProps {
  project: GenerativeMotionProject;
  currentTimeSec: number;
  isPlaying: boolean;
  selectedClipId: string | null;
  showSafeZones: boolean;
  viewportZoom: 'fit' | number;
  onSelectClip: (clipId: string | null) => void;
  stageRef: React.RefObject<HTMLDivElement>;
}

/**
 * GenerativeViewportPlayer V2 — Virtual Canvas 1080p Real!
 * Renderiza o vídeo internamente em 1080x1920 (ou 1920x1080 / 1080x1080) e aplica
 * transform: scale(fitRatio) automático via ResizeObserver.
 * Resultado: ZERO cortes de texto, ZERO sobreposição entre HUD e legendas!
 */
export default function GenerativeViewportPlayer({
  project,
  currentTimeSec,
  isPlaying,
  selectedClipId,
  showSafeZones,
  viewportZoom,
  onSelectClip,
  stageRef,
}: GenerativeViewportPlayerProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const [fitScale, setFitScale] = useState(0.32);

  const { width: virtualWidth, height: virtualHeight } = getVirtualCanvasSize(
    project.aspectRatio
  );
  const styleDef = getVideoStyleById(project.styleId);

  // Mede o container disponível e calcula o scale perfeito
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateScale = () => {
      const availW = Math.max(200, el.clientWidth - 48);
      const availH = Math.max(200, el.clientHeight - 40);
      const scaleX = availW / virtualWidth;
      const scaleY = availH / virtualHeight;
      const bestFit = Math.min(scaleX, scaleY);
      setFitScale(Number(bestFit.toFixed(4)));
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [virtualWidth, virtualHeight]);

  const appliedScale = viewportZoom === 'fit' ? fitScale : viewportZoom;

  // Trilhas visíveis ordenadas por `order` (pista superior na timeline = maior zIndex!)
  const trackMap = new Map(project.tracks.map((t) => [t.id, t]));
  const totalTracks = project.tracks.length;

  const activeClips = project.clips
    .filter((clip) => {
      const tr = trackMap.get(clip.trackId);
      if (!tr || !tr.visible || tr.muted) return false;
      return (
        currentTimeSec >= clip.startSec &&
        currentTimeSec <= clip.startSec + clip.durationSec
      );
    })
    .map((clip) => {
      const tr = trackMap.get(clip.trackId)!;
      // Pistas no topo (menor order) ficam por cima das inferiores
      const dynamicZ = (totalTracks - tr.order + 1) * 10 + (clip.zIndex % 10);
      return { ...clip, computedZ: dynamicZ };
    })
    .sort((a, b) => a.computedZ - b.computedZ);

  // Sincronia de vídeos B-Roll
  useEffect(() => {
    activeClips.forEach((clip) => {
      if (clip.kind === 'broll-backdrop') {
        const vid = videoRefs.current[clip.id];
        if (vid) {
          const localTime = Math.max(0, currentTimeSec - clip.startSec);
          if (Math.abs(vid.currentTime - (localTime % (vid.duration || 10))) > 0.45) {
            try {
              vid.currentTime = localTime % (vid.duration || 10);
            } catch {
              // Ignora enquanto carrega
            }
          }
          if (isPlaying && vid.paused) {
            vid.play().catch(() => {});
          } else if (!isPlaying && !vid.paused) {
            vid.pause();
          }
        }
      }
    });
  }, [activeClips, currentTimeSec, isPlaying]);

  return (
    <div
      ref={wrapperRef}
      onClick={() => onSelectClip(null)}
      className="relative flex-1 flex items-center justify-center bg-[#050505] overflow-hidden select-none"
    >
      {/* Grade técnica sutil de fundo */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(212, 175, 55, 0.25) 1px, transparent 0)',
          backgroundSize: '26px 26px',
        }}
      />

      {/* Wrapper com tamanho visual exato escalado */}
      <div
        style={{
          width: `${virtualWidth * appliedScale}px`,
          height: `${virtualHeight * appliedScale}px`,
        }}
        className="relative shrink-0 shadow-[0_30px_90px_rgba(0,0,0,0.9)] rounded-2xl overflow-hidden ring-1 ring-white/15"
      >
        {/* Palco Virtual Canvas 1080p Real */}
        <div
          ref={stageRef}
          style={{
            width: `${virtualWidth}px`,
            height: `${virtualHeight}px`,
            transform: `scale(${appliedScale})`,
            transformOrigin: 'top left',
            background: styleDef.backgroundCss,
            filter: styleDef.stageFilterCss,
          }}
          className="relative overflow-hidden"
        >
          {/* Clipes Ativos da Timeline */}
          {activeClips.map((clip: GenerativeTimelineClip & { computedZ: number }) => {
            const localTimeSec = Math.max(0, currentTimeSec - clip.startSec);
            const isSelected = selectedClipId === clip.id;
            const zIndex = clip.computedZ;

            if (clip.kind === 'broll-backdrop' && clip.codePayload.mediaConfig) {
              const media = clip.codePayload.mediaConfig;
              const progress = Math.min(1, localTimeSec / Math.max(0.1, clip.durationSec));
              const scale =
                media.cameraMotion === 'zoom-in'
                  ? 1 + progress * 0.14
                  : media.cameraMotion === 'zoom-out'
                  ? 1.14 - progress * 0.14
                  : 1.06;
              const translateX =
                media.cameraMotion === 'pan-right'
                  ? -3 + progress * 6
                  : media.cameraMotion === 'pan-left'
                  ? 3 - progress * 6
                  : 0;

              return (
                <div
                  key={clip.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectClip(clip.id);
                  }}
                  style={{ zIndex, opacity: clip.opacity }}
                  className="absolute inset-0 w-full h-full overflow-hidden"
                >
                  {media.imageUrl && (
                    <img
                      src={media.imageUrl}
                      alt={clip.name}
                      crossOrigin="anonymous"
                      style={{
                        transform: `scale(${scale}) translate3d(${translateX}%, 0, 0)`,
                      }}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                  {media.videoUrl && (
                    <video
                      ref={(el) => {
                        videoRefs.current[clip.id] = el;
                      }}
                      src={media.videoUrl}
                      poster={media.imageUrl}
                      muted
                      playsInline
                      loop
                      crossOrigin="anonymous"
                      style={{
                        transform: `scale(${scale}) translate3d(${translateX}%, 0, 0)`,
                      }}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                  <div
                    style={{
                      background: media.colorGrade || styleDef.backgroundCss,
                      opacity: media.overlayOpacity ?? 0.72,
                    }}
                    className="absolute inset-0 pointer-events-none"
                  />
                </div>
              );
            }

            if (clip.kind === 'threejs-3d' && clip.codePayload.threeConfig) {
              return (
                <div
                  key={clip.id}
                  style={{ zIndex }}
                  className="absolute inset-0 pointer-events-none"
                >
                  <DynamicThreeRuntime
                    config={clip.codePayload.threeConfig}
                    localTimeSec={localTimeSec}
                    durationSec={clip.durationSec}
                    opacity={clip.opacity}
                    virtualWidth={virtualWidth}
                    virtualHeight={virtualHeight}
                  />
                </div>
              );
            }

            if (clip.kind === 'canvas-2d' && clip.codePayload.canvasConfig) {
              return (
                <div
                  key={clip.id}
                  style={{ zIndex }}
                  className="absolute inset-0 pointer-events-none"
                >
                  <DynamicCanvas2DRuntime
                    config={clip.codePayload.canvasConfig}
                    localTimeSec={localTimeSec}
                    durationSec={clip.durationSec}
                    opacity={clip.opacity}
                    virtualWidth={virtualWidth}
                    virtualHeight={virtualHeight}
                  />
                </div>
              );
            }

            if (clip.kind === 'svg-vector' || clip.kind === 'tailwind-dom') {
              return (
                <DynamicSvgDomRuntime
                  key={clip.id}
                  clip={{ ...clip, zIndex }}
                  localTimeSec={localTimeSec}
                  isSelected={isSelected}
                  onSelect={() => onSelectClip(clip.id)}
                />
              );
            }

            if (clip.kind === 'kinetic-subtitle' && clip.codePayload.subtitleConfig) {
              return (
                <KineticSubtitleRuntime
                  key={clip.id}
                  config={clip.codePayload.subtitleConfig}
                  currentTimeSec={currentTimeSec}
                  zIndex={zIndex}
                  isSelected={isSelected}
                  onSelect={() => onSelectClip(clip.id)}
                />
              );
            }

            return null;
          })}

          {/* Overlay Estético Dedicado por Estilo (Blueprint Grid, VHS Scanlines, Halftone, etc.) */}
          {styleDef.overlayPattern === 'blueprint-grid' && (
            <div
              className="absolute inset-0 pointer-events-none z-[900] opacity-25"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)',
                backgroundSize: '60px 60px',
              }}
            />
          )}
          {styleDef.overlayPattern === 'vhs-scanlines' && (
            <div
              className="absolute inset-0 pointer-events-none z-[900] opacity-20"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(0deg, rgba(0,0,0,0.6) 0px, rgba(0,0,0,0.6) 3px, transparent 3px, transparent 7px)',
              }}
            />
          )}
          {styleDef.overlayPattern === 'pixel-grid' && (
            <div
              className="absolute inset-0 pointer-events-none z-[900] opacity-15"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(0,0,0,0.6) 2px, transparent 2px), linear-gradient(to bottom, rgba(0,0,0,0.6) 2px, transparent 2px)',
                backgroundSize: '16px 16px',
              }}
            />
          )}
          {styleDef.overlayPattern === 'comic-halftone' && (
            <div
              className="absolute inset-0 pointer-events-none z-[900] opacity-15"
              style={{
                backgroundImage: 'radial-gradient(#000 3px, transparent 3px)',
                backgroundSize: '20px 20px',
              }}
            />
          )}
          {styleDef.overlayPattern === 'tilt-shift' && (
            <div
              className="absolute inset-0 pointer-events-none z-[900]"
              style={{
                backdropFilter: 'none',
                background:
                  'linear-gradient(180deg, rgba(0,0,0,0.45) 0%, transparent 18%, transparent 82%, rgba(0,0,0,0.55) 100%)',
              }}
            />
          )}
          {styleDef.overlayPattern === 'crimson-relief' && (
            <div
              className="absolute inset-0 pointer-events-none z-[900]"
              style={{
                boxShadow: 'inset 0 0 180px rgba(220, 38, 38, 0.35)',
              }}
            />
          )}

          {/* Guias de Safe Zones (Reels / Shorts / TikTok) */}
          {showSafeZones && (
            <div className="absolute inset-0 pointer-events-none z-[950] border-4 border-dashed border-gold-400/50">
              <div className="absolute top-0 inset-x-0 h-[14%] bg-zinc-500/10 border-b-2 border-dashed border-zinc-400/60 flex items-end justify-center pb-3">
                <span className="text-[22px] font-mono font-bold text-zinc-300 bg-black/70 px-4 py-1 rounded">
                  ZONA SUPERIOR PROTEGIDA (14%)
                </span>
              </div>
              <div className="absolute bottom-0 inset-x-0 h-[14%] bg-zinc-500/10 border-t-2 border-dashed border-zinc-400/60 flex items-start justify-center pt-3">
                <span className="text-[22px] font-mono font-bold text-zinc-300 bg-black/70 px-4 py-1 rounded">
                  MARGEM TIKTOK / REELS (14%)
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
