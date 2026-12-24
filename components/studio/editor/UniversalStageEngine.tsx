'use client';

import React, { useMemo } from 'react';
import type {
  LayerTransform,
  StudioTimelineProject,
} from '@/types/studio-timeline';
import { resolveClipTransformAt } from '@/lib/studio-editor/keyframe-math';
import type { StageProxyQuality } from '@/lib/studio-3d/webgl-pool';
import type { VuMeterLevels } from '@/lib/studio-audio/web-audio-engine';
import { getVirtualStageDimensions } from '@/components/studio/VirtualStageCanvas';
import InteractiveStageOverlay, { type SafeZonePreset } from './InteractiveStageOverlay';
import StageTransportBar from './StageTransportBar';
import TimelineStageCompositor from './TimelineStageCompositor';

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
  const virtualDims = useMemo(() => getVirtualStageDimensions(aspectRatio), [aspectRatio]);

  const selectedActiveClip = useMemo(() => {
    if (!selectedClipId) return null;
    const c = project.clips.find((clip) => clip.id === selectedClipId);
    if (!c || c.kind === 'audio') return null;
    if (currentTimeSec < c.startSec || currentTimeSec >= c.startSec + c.durationSec) return null;
    return c;
  }, [project.clips, selectedClipId, currentTimeSec]);

  const selectedTransform = useMemo(() => {
    if (!selectedActiveClip) return null;
    return resolveClipTransformAt(
      selectedActiveClip,
      Math.max(0, currentTimeSec - selectedActiveClip.startSec)
    );
  }, [selectedActiveClip, currentTimeSec]);

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#050505]">
      {/* Viewport Central com Palco Virtual Responsivo (nunca corta em 9:16, 16:9 ou 1:1) */}
      <div
        onClick={() => onSelectClip(null)}
        className="flex-1 min-h-0 flex items-center justify-center p-3 overflow-hidden relative"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0)',
          backgroundSize: '20px 20px',
        }}
      >
        <div className="relative w-full h-full max-w-full max-h-full rounded-xl border border-zinc-800/90 shadow-2xl overflow-hidden bg-[#09090B]">
          {proxyQuality !== 'full' && (
            <div className="absolute top-2 right-2 z-40 px-1.5 py-0.5 rounded bg-black/70 border border-zinc-700 text-[9px] font-mono text-zinc-300 pointer-events-none">
              PROXY {proxyQuality === 'quarter' ? '1/4' : '1/2'}
            </div>
          )}

          <TimelineStageCompositor
            project={project}
            currentTimeSec={currentTimeSec}
            isPlaying={isPlaying}
            aspectRatio={aspectRatio}
            selectedClipId={selectedClipId}
            onSelectClip={onSelectClip}
            overlay={
              <InteractiveStageOverlay
                stageWidthPx={virtualDims.width}
                stageHeightPx={virtualDims.height}
                selectedLabel={selectedActiveClip?.label || null}
                transform={selectedTransform}
                safeZone={safeZone}
                onChangeTransform={
                  selectedActiveClip
                    ? (next) => onChangeClipTransform(selectedActiveClip.id, next)
                    : undefined
                }
              />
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
