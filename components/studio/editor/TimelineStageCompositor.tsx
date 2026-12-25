'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  StudioTimelineClip,
  StudioTimelineProject,
} from '@/types/studio-timeline';
import { resolveClipTransformAt } from '@/lib/studio-editor/keyframe-math';
import {
  extractSceneLightContext,
  getProceduralCharacterById,
  getProceduralObjectById,
  getProceduralWorldById,
  type CharacterActionKind,
  type WorldAspectRatio,
} from '@/lib/procedural-world';
import { getVisualStyleById } from '@/lib/visual-styles';
import type { AnimatedTextLayer, CaptionThemeId } from '@/lib/animated-text';
import { resolveActiveSpeechAt, type SyncedWordTiming } from '@/lib/tts-viseme-sync';
import EffectStageFrame, {
  type EffectStageFrameHandle,
} from '@/components/effects/EffectStageFrame';
import type { VideoEffectItem } from '@/components/effects/EffectPreviewModal';
import VirtualStageCanvas from '@/components/studio/VirtualStageCanvas';
import ProceduralWorldRuntime from '@/components/studio/runtimes/ProceduralWorldRuntime';
import ProceduralCharacterRuntime from '@/components/studio/runtimes/ProceduralCharacterRuntime';
import ProceduralObjectRuntime from '@/components/studio/runtimes/ProceduralObjectRuntime';
import AnimatedTextRuntime from '@/components/studio/runtimes/AnimatedTextRuntime';

const Z_PRIORITY: Record<string, number> = {
  world: 10,
  media: 20,
  effect: 30,
  object: 40,
  character: 50,
  '3d': 55,
  text: 60,
};

function isVideoUrl(url?: string): boolean {
  if (!url) return false;
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url) || url.includes('video/mp4');
}

function SyncedVideoClip({
  src,
  localTime,
  isPlaying,
  fitMode,
  muted = false,
}: {
  src: string;
  localTime: number;
  isPlaying: boolean;
  fitMode: string;
  muted?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = muted;
    v.volume = 1;
    if (Math.abs((v.currentTime || 0) - localTime) > 0.25) {
      try {
        v.currentTime = Math.max(0, localTime);
      } catch {
        // ignore before metadata loaded
      }
    }
    if (isPlaying) {
      if (v.paused) {
        void v.play().catch(() => {
          v.addEventListener('canplay', () => void v.play().catch(() => {}), { once: true });
        });
      }
    } else {
      v.pause();
    }
  }, [localTime, isPlaying, muted]);

  return (
    <video
      ref={videoRef}
      src={src}
      muted={muted}
      playsInline
      preload="auto"
      className={`w-full h-full ${fitMode === 'contain' ? 'object-contain' : 'object-cover'}`}
    />
  );
}

function SyncedEffectClip({
  clip,
  effectItem,
  localTime,
  aspectRatio,
  activeStyle,
  brandPalette,
}: {
  clip: StudioTimelineClip;
  effectItem: VideoEffectItem | null;
  localTime: number;
  aspectRatio: WorldAspectRatio;
  activeStyle: ReturnType<typeof getVisualStyleById> | null;
  brandPalette: { primary?: string; accent?: string } | null;
}) {
  const frameRef = useRef<EffectStageFrameHandle | null>(null);

  useEffect(() => {
    frameRef.current?.seek(localTime);
  }, [localTime]);

  if (!effectItem) {
    return (
      <div
        className="px-4 py-3 rounded-2xl bg-zinc-950/85 backdrop-blur-md border text-center shadow-xl"
        style={{ borderColor: `${brandPalette?.accent || '#D4AF37'}66` }}
      >
        <div className="text-[9px] font-mono uppercase tracking-widest text-gold-400">
          {clip.effectId || clip.kind}
        </div>
        <div className="text-sm font-black text-white mt-0.5">
          {String(clip.variables?.headline || clip.label)}
        </div>
        {clip.variables?.subtitle && (
          <div className="text-[11px] text-zinc-300 mt-0.5">
            {String(clip.variables.subtitle)}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full h-full pointer-events-none">
      <EffectStageFrame
        ref={frameRef}
        effectId={effectItem.id}
        name={effectItem.name}
        durationSec={Math.max(1, clip.durationSec)}
        htmlTemplate={effectItem.htmlTemplate}
        cssTemplate={effectItem.cssTemplate}
        gsapTimeline={effectItem.gsapTimeline}
        activeStyle={activeStyle}
        brandPalette={brandPalette}
        aspectRatio={aspectRatio}
        mode="controlled"
        posterTimeSec={localTime}
        lazy={false}
      />
    </div>
  );
}

export interface TimelineStageCompositorProps {
  project: StudioTimelineProject;
  currentTimeSec: number;
  isPlaying: boolean;
  aspectRatio: WorldAspectRatio;
  selectedClipId?: string | null;
  onSelectClip?: (clipId: string | null) => void;
  overlay?: React.ReactNode;
  className?: string;
}

/**
 * TimelineStageCompositor (v14.0 — Fase 3)
 * Motor visual real compartilhado entre o SuperVideoEditor e o /stage-render (100% WYSIWYG).
 * Renderiza ambientes 2D/2.5D, efeitos GSAP com seek, personagens com lip-sync + luz de cena,
 * objetos 2D, textos animados (14 temas + karaoke) e mídia (imagem/vídeo sincronizado).
 */
export default function TimelineStageCompositor({
  project,
  currentTimeSec,
  isPlaying,
  aspectRatio,
  selectedClipId = null,
  onSelectClip,
  overlay,
  className = '',
}: TimelineStageCompositorProps) {
  const [effectsMap, setEffectsMap] = useState<Map<string, VideoEffectItem>>(new Map());

  useEffect(() => {
    let cancelled = false;
    fetch('/api/studio/effects')
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const list: VideoEffectItem[] = Array.isArray(data?.effects) ? data.effects : [];
        setEffectsMap(new Map(list.map((e) => [e.id, e])));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const activeStyle = useMemo(
    () => (project.styleId ? getVisualStyleById(project.styleId) || null : null),
    [project.styleId]
  );

  const brandPalette = useMemo(
    () =>
      project.brandPaletteLock?.enabled
        ? {
            primary: project.brandPaletteLock.primary,
            accent: project.brandPaletteLock.accent,
          }
        : null,
    [project.brandPaletteLock]
  );

  const activeVisualClips = useMemo(() => {
    const visibleTracks = project.tracks.filter((t) => t.visible && t.kind !== 'audio');
    const visibleTrackIds = new Set(visibleTracks.map((t) => t.id));
    const trackOrderById = new Map(
      visibleTracks.map((t, idx) => [t.id, typeof t.order === 'number' ? t.order : idx])
    );
    return project.clips
      .filter(
        (c) =>
          c.kind !== 'audio' &&
          visibleTrackIds.has(c.trackId) &&
          currentTimeSec >= c.startSec &&
          currentTimeSec < c.startSec + c.durationSec
      )
      .sort((a, b) => {
        const zDiff = (Z_PRIORITY[a.kind] || 30) - (Z_PRIORITY[b.kind] || 30);
        if (zDiff !== 0) return zDiff;
        // Camadas de mesma família empilham conforme a ordem da trilha (infinitas sobreposições determinísticas)
        const orderA = trackOrderById.get(a.trackId) ?? 0;
        const orderB = trackOrderById.get(b.trackId) ?? 0;
        return orderB - orderA;
      });
  }, [project.clips, project.tracks, currentTimeSec]);

  // Propaga a luz/sombra do ambiente ativo (editorSceneLight) para personagens e objetos 2D
  const activeWorldClip = activeVisualClips.find((c) => c.kind === 'world') || null;
  const activeWorldBlueprint = useMemo(() => {
    const wid = activeWorldClip?.worldId || String(activeWorldClip?.variables?.worldId || '');
    return wid ? getProceduralWorldById(wid) || null : null;
  }, [activeWorldClip]);

  const editorSceneLight = useMemo(
    () =>
      extractSceneLightContext(
        activeWorldBlueprint,
        brandPalette?.primary,
        brandPalette?.accent
      ),
    [activeWorldBlueprint, brandPalette?.primary, brandPalette?.accent]
  );

  const wordTimings = useMemo<SyncedWordTiming[]>(
    () =>
      (project.narrationWords || []).map((w) => ({
        word: w.word,
        startSec: w.startSec,
        endSec: w.endSec,
        viseme: 'aa',
      })),
    [project.narrationWords]
  );

  const speechAtNow = useMemo(
    () => (wordTimings.length > 0 ? resolveActiveSpeechAt(wordTimings, currentTimeSec) : null),
    [wordTimings, currentTimeSec]
  );

  const brandAccent = brandPalette?.accent || '#D4AF37';
  const brandPrimary = brandPalette?.primary || '#0A0A0D';

  return (
    <VirtualStageCanvas aspectRatio={aspectRatio} className={className}>
      <div
        onClick={() => onSelectClip?.(null)}
        style={{
          background: `radial-gradient(circle at 30% 20%, ${brandAccent}22 0%, ${brandPrimary} 72%, #050505 100%)`,
        }}
        className="relative w-full h-full overflow-hidden"
      >
        {activeVisualClips.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
            <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
              Palco Universal 2D · 2.5D · Vídeo
            </span>
            <p className="text-xs text-zinc-400 mt-1">
              Arraste um ambiente, efeito, mídia, personagem ou texto para a timeline.
            </p>
          </div>
        ) : (
          activeVisualClips.map((clip) => {
            const localTime = Math.max(0, currentTimeSec - clip.startSec);
            const tr = resolveClipTransformAt(clip, localTime);
            const isSelected = clip.id === selectedClipId;

            // Envelope suave de entrada (inTransition) e saída (outTransition)
            let transitionOpacity = 1;
            if (clip.inTransition && clip.inTransition.durationSec > 0 && localTime < clip.inTransition.durationSec) {
              transitionOpacity *= Math.max(0, Math.min(1, localTime / clip.inTransition.durationSec));
            }
            const remaining = clip.durationSec - localTime;
            if (clip.outTransition && clip.outTransition.durationSec > 0 && remaining < clip.outTransition.durationSec) {
              transitionOpacity *= Math.max(0, Math.min(1, remaining / clip.outTransition.durationSec));
            }

            const finalOpacity = Math.max(0, Math.min(1, tr.opacity * transitionOpacity));
            const isFullStageKind =
              clip.kind === 'world' ||
              clip.kind === 'effect' ||
              clip.kind === 'text' ||
              clip.kind === 'media';

            return (
              <div
                key={clip.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectClip?.(clip.id);
                }}
                style={{
                  left: isFullStageKind ? '0%' : `${50 + tr.x}%`,
                  top: isFullStageKind ? '0%' : `${50 + tr.y}%`,
                  opacity: finalOpacity,
                  mixBlendMode: (tr.blendMode || 'normal') as React.CSSProperties['mixBlendMode'],
                  transform: isFullStageKind
                    ? `translate(${tr.x}%, ${tr.y}%) rotate(${tr.rotationDeg}deg) scale(${tr.scaleX}, ${tr.scaleY})`
                    : `translate(-50%, -50%) rotate(${tr.rotationDeg}deg) scale(${tr.scaleX}, ${tr.scaleY})`,
                  zIndex: (Z_PRIORITY[clip.kind] || 30) + (isSelected ? 5 : 0),
                }}
                className={`absolute flex items-center justify-center cursor-pointer ${
                  isFullStageKind ? 'inset-0 w-full h-full' : 'max-w-[92%] max-h-[92%]'
                }`}
              >
                {clip.kind === 'world' && (() => {
                  const wid = clip.worldId || String(clip.variables?.worldId || '');
                  const bp = wid ? getProceduralWorldById(wid) : null;
                  if (!bp) return null;
                  return (
                    <ProceduralWorldRuntime
                      blueprint={bp}
                      activeStyle={activeStyle}
                      brandPalette={brandPalette}
                      includeOverlay={false}
                      mode="controlled"
                      currentTimeSec={localTime}
                      durationSec={Math.max(1, clip.durationSec)}
                      aspectRatio={aspectRatio}
                    />
                  );
                })()}

                {clip.kind === 'effect' && (
                  <SyncedEffectClip
                    clip={clip}
                    effectItem={clip.effectId ? effectsMap.get(clip.effectId) || null : null}
                    localTime={localTime}
                    aspectRatio={aspectRatio}
                    activeStyle={activeStyle}
                    brandPalette={brandPalette}
                  />
                )}

                {clip.kind === 'media' && (() => {
                  const url = clip.mediaUrl || String(clip.variables?.mediaUrl || '');
                  const fitMode = String(clip.variables?.fitMode || 'cover');
                  if (!url) return null;
                  if (isVideoUrl(url)) {
                    const track = project.tracks.find((t) => t.id === clip.trackId);
                    return (
                      <SyncedVideoClip
                        src={url}
                        localTime={localTime}
                        isPlaying={isPlaying}
                        fitMode={fitMode}
                        muted={Boolean(track?.muted)}
                      />
                    );
                  }
                  return (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={url}
                      alt={clip.label}
                      className={`max-w-full max-h-full rounded-lg shadow-xl ${
                        fitMode === 'contain' ? 'object-contain' : 'object-cover'
                      }`}
                    />
                  );
                })()}

                {clip.kind === 'character' && (() => {
                  const cid = clip.characterId || String(clip.variables?.characterId || '');
                  const bp = cid ? getProceduralCharacterById(cid) : null;
                  if (!bp) return null;
                  return (
                    <div className="w-[220px] h-[280px] pointer-events-none">
                      <ProceduralCharacterRuntime
                        blueprint={bp}
                        action={(String(clip.variables?.action || 'talk-gesture') as CharacterActionKind)}
                        isSpeaking={Boolean(clip.variables?.isSpeaking ?? speechAtNow?.isSpeaking ?? true)}
                        viseme={speechAtNow?.viseme}
                        activeStyle={activeStyle}
                        brandPalette={brandPalette}
                        sceneLight={editorSceneLight}
                        mode="controlled"
                        currentTimeSec={localTime}
                      />
                    </div>
                  );
                })()}

                {clip.kind === 'object' && (() => {
                  const pid = clip.propId || String(clip.variables?.propId || '');
                  const bp = pid ? getProceduralObjectById(pid) : null;
                  if (!bp) return null;
                  return (
                    <div className="w-[160px] h-[160px] pointer-events-none">
                      <ProceduralObjectRuntime
                        blueprint={bp}
                        activeStyle={activeStyle}
                        brandPalette={brandPalette}
                        sceneLight={editorSceneLight}
                        mode="controlled"
                        currentTimeSec={localTime}
                      />
                    </div>
                  );
                })()}

                {clip.kind === 'text' && (() => {
                  const textLayer: AnimatedTextLayer = {
                    id: clip.id,
                    kind: (String(clip.variables?.textKind || 'caption') as AnimatedTextLayer['kind']),
                    text: String(clip.variables?.text || clip.label),
                    themeId: (String(clip.variables?.themeId || project.captionThemeId || 'hormozi-pop') as CaptionThemeId),
                    fontSizePx: Number(clip.variables?.fontSize || 16),
                    position: {
                      anchor: 'bottom',
                      yPct: Number(clip.variables?.positionY ?? 82),
                      maxWidthPx: aspectRatio === '16:9' ? 560 : 320,
                      align: 'center',
                    },
                    timing: {
                      startSec: 0,
                      endSec: Math.max(0.2, clip.durationSec),
                    },
                    animation: {
                      enterFx: (String(clip.variables?.enterFx || 'pop-spring') as AnimatedTextLayer['animation']['enterFx']),
                      emphasisFx: (String(clip.variables?.emphasisFx || 'word-pop') as AnimatedTextLayer['animation']['emphasisFx']),
                      exitFx: (String(clip.variables?.exitFx || 'fade-out') as AnimatedTextLayer['animation']['exitFx']),
                    },
                    sync: {
                      mode: (String(clip.variables?.syncMode || 'speech-word') as AnimatedTextLayer['sync']['mode']),
                    },
                  };

                  return (
                    <div className="w-full h-full pointer-events-none">
                      <AnimatedTextRuntime
                        layer={textLayer}
                        mode="controlled"
                        currentTimeSec={localTime}
                        wordTimings={wordTimings}
                        brandPalette={brandPalette}
                        activeStyle={activeStyle}
                        standaloneStage={false}
                      />
                    </div>
                  );
                })()}
              </div>
            );
          })
        )}

        {overlay}
      </div>
    </VirtualStageCanvas>
  );
}
