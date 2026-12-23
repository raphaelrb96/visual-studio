'use client';

import React, { useMemo } from 'react';
import type {
  LayerTransform,
  StudioTimelineClip,
  StudioTimelineProject,
} from '@/types/studio-timeline';
import { resolveClipTransformAt } from '@/lib/studio-editor/keyframe-math';
import type { StageProxyQuality } from '@/lib/studio-3d/webgl-pool';
import type { VuMeterLevels } from '@/lib/studio-audio/web-audio-engine';
import InteractiveStageOverlay, { type SafeZonePreset } from './InteractiveStageOverlay';
import StageTransportBar from './StageTransportBar';

interface UniversalStageEngineProps {
  project: StudioTimelineProject;
  currentTimeSec: number;
  isPlaying: boolean;
  playbackRate: number;
  loopEnabled: boolean;
  selectedClipId: string | null;
  aspectRatio: '9:16' | '16:9' | '1:1';
  proxyQuality: StageProxyQuality;
  safeZone: SafeZonePreset;
  getMeterLevels?: () => VuMeterLevels;
  onSelectClip: (clipId: string | null) => void;
  onChangeClipTransform: (clipId: string, next: LayerTransform) => void;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onStepFrames: (delta: number) => void;
  onChangePlaybackRate: (rate: number) => void;
  onToggleLoop: () => void;
  onToggleFullscreen?: () => void;
}

const Z_PRIORITY: Record<string, number> = {
  world: 10,
  media: 20,
  character: 30,
  object: 40,
  '3d': 45,
  effect: 50,
  text: 60,
};

export default function UniversalStageEngine({
  project,
  currentTimeSec,
  isPlaying,
  playbackRate,
  loopEnabled,
  selectedClipId,
  aspectRatio,
  proxyQuality,
  safeZone,
  getMeterLevels,
  onSelectClip,
  onChangeClipTransform,
  onTogglePlay,
  onSeek,
  onStepFrames,
  onChangePlaybackRate,
  onToggleLoop,
  onToggleFullscreen,
}: UniversalStageEngineProps) {
  const stageSize = useMemo(() => {
    if (aspectRatio === '16:9') return { w: 640, h: 360 };
    if (aspectRatio === '1:1') return { w: 440, h: 440 };
    return { w: 300, h: 533 };
  }, [aspectRatio]);

  const activeVisualClips = useMemo(() => {
    const visibleTrackIds = new Set(
      project.tracks.filter((t) => t.visible && t.kind !== 'audio').map((t) => t.id)
    );
    return project.clips
      .filter(
        (c) =>
          c.kind !== 'audio' &&
          visibleTrackIds.has(c.trackId) &&
          currentTimeSec >= c.startSec &&
          currentTimeSec < c.startSec + c.durationSec
      )
      .sort((a, b) => (Z_PRIORITY[a.kind] || 30) - (Z_PRIORITY[b.kind] || 30));
  }, [project.clips, project.tracks, currentTimeSec]);

  const selectedActiveClip = useMemo(
    () => activeVisualClips.find((c) => c.id === selectedClipId) || null,
    [activeVisualClips, selectedClipId]
  );

  const selectedTransform = useMemo(() => {
    if (!selectedActiveClip) return null;
    return resolveClipTransformAt(
      selectedActiveClip,
      Math.max(0, currentTimeSec - selectedActiveClip.startSec)
    );
  }, [selectedActiveClip, currentTimeSec]);

  const brandAccent = project.brandPaletteLock?.accent || '#D4AF37';
  const brandPrimary = project.brandPaletteLock?.primary || '#0A0A0D';

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#050505]">
      {/* Viewport Central com Palco Responsivo */}
      <div
        onClick={() => onSelectClip(null)}
        className="flex-1 min-h-0 flex items-center justify-center p-4 overflow-hidden relative"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0)',
          backgroundSize: '20px 20px',
        }}
      >
        <div
          style={{
            width: `${stageSize.w}px`,
            height: `${stageSize.h}px`,
            background: `radial-gradient(circle at 30% 20%, ${brandAccent}22 0%, ${brandPrimary} 72%, #050505 100%)`,
          }}
          className="relative rounded-xl border border-zinc-800 shadow-2xl overflow-hidden shrink-0"
        >
          {/* Badge sutil de Proxy */}
          {proxyQuality !== 'full' && (
            <div className="absolute top-2 right-2 z-20 px-1.5 py-0.5 rounded bg-black/70 border border-zinc-700 text-[9px] font-mono text-zinc-300 pointer-events-none">
              PROXY {proxyQuality === 'quarter' ? '1/4' : '1/2'}
            </div>
          )}

          {/* Renderização Determinística por Camada */}
          {activeVisualClips.length === 0 ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
              <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                Palco Universal 2D · 2.5D · 3D
              </span>
              <p className="text-xs text-zinc-400 mt-1">
                Arraste um ambiente, efeito, mídia ou texto para a timeline.
              </p>
            </div>
          ) : (
            activeVisualClips.map((clip) => {
              const localTime = Math.max(0, currentTimeSec - clip.startSec);
              const tr = resolveClipTransformAt(clip, localTime);
              const isSelected = clip.id === selectedClipId;

              return (
                <div
                  key={clip.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectClip(clip.id);
                  }}
                  style={{
                    left: `${50 + tr.x}%`,
                    top: `${50 + tr.y}%`,
                    opacity: tr.opacity,
                    mixBlendMode: (tr.blendMode || 'normal') as React.CSSProperties['mixBlendMode'],
                    transform: `translate(-50%, -50%) rotate(${tr.rotationDeg}deg) scale(${tr.scaleX}, ${tr.scaleY})`,
                  }}
                  className={`absolute flex items-center justify-center cursor-pointer transition-shadow ${
                    clip.kind === 'world' ? 'inset-0 !left-0 !top-0 !transform-none w-full h-full' : 'max-w-[88%]'
                  } ${isSelected ? 'z-20' : 'z-10'}`}
                >
                  {clip.kind === 'media' && clip.mediaUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={clip.mediaUrl}
                      alt={clip.label}
                      className="max-w-full max-h-full rounded-lg object-cover shadow-xl"
                    />
                  ) : clip.kind === 'text' ? (
                    <div
                      className="px-4 py-2 rounded-xl bg-black/55 backdrop-blur-sm border border-gold-500/35 text-center"
                      style={{ color: String(clip.variables?.color || '#ffffff') }}
                    >
                      <div className="text-base font-black tracking-tight leading-tight">
                        {String(clip.variables?.text || clip.label)}
                      </div>
                    </div>
                  ) : clip.kind === 'world' ? (
                    <div className="w-full h-full flex items-end justify-start p-3 bg-gradient-to-t from-black/60 via-transparent to-transparent">
                      <span className="px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-400/40 text-[9px] font-mono text-indigo-200">
                        Ambiente 2.5D · {clip.label}
                      </span>
                    </div>
                  ) : (
                    <div
                      className="px-4 py-3 rounded-2xl bg-zinc-950/80 backdrop-blur-md border text-center shadow-xl"
                      style={{ borderColor: `${brandAccent}66` }}
                    >
                      <div className="text-[9px] font-mono uppercase tracking-widest text-gold-400">
                        {clip.kind}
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
                  )}
                </div>
              );
            })
          )}

          {/* Overlay de Transform Gizmo + Safe Zones */}
          <InteractiveStageOverlay
            stageWidthPx={stageSize.w}
            stageHeightPx={stageSize.h}
            selectedLabel={selectedActiveClip?.label || null}
            transform={selectedTransform}
            safeZone={safeZone}
            onChangeTransform={
              selectedActiveClip
                ? (next) => onChangeClipTransform(selectedActiveClip.id, next)
                : undefined
            }
          />
        </div>
      </div>

      {/* Barra de Transporte + Stereo VU Meter */}
      <StageTransportBar
        currentTimeSec={currentTimeSec}
        totalDurationSec={project.totalDurationSec || 30}
        fps={project.fps || 30}
        isPlaying={isPlaying}
        playbackRate={playbackRate}
        loopEnabled={loopEnabled}
        getMeterLevels={getMeterLevels}
        onTogglePlay={onTogglePlay}
        onSeek={onSeek}
        onStepFrames={onStepFrames}
        onChangePlaybackRate={onChangePlaybackRate}
        onToggleLoop={onToggleLoop}
        onToggleFullscreen={onToggleFullscreen}
      />
    </div>
  );
}
