'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { StudioTimelineClip, StudioTimelineProject } from '@/types/studio-timeline';

function resolvePlayableUrl(clip: StudioTimelineClip): string | null {
  if (clip.audioUrl) return clip.audioUrl;
  if (clip.assetId) {
    if (clip.assetId.startsWith('http://') || clip.assetId.startsWith('https://') || clip.assetId.startsWith('/api/')) {
      return clip.assetId;
    }
    return `/api/studio/effects/audio/${encodeURIComponent(clip.assetId)}`;
  }
  return null;
}

export function useAdminTimelineAudioPlayer(params: {
  project: StudioTimelineProject;
  currentTimeSec: number;
  isPlaying: boolean;
}) {
  const { project, currentTimeSec, isPlaying } = params;
  const triggeredRef = useRef<Set<string>>(new Set());
  const activeAudiosRef = useRef<HTMLAudioElement[]>([]);
  const prevTimeRef = useRef<number>(currentTimeSec);

  const stopAll = useCallback(() => {
    for (const audio of activeAudiosRef.current) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // ignore
      }
    }
    activeAudiosRef.current = [];
  }, []);

  const testSingleClip = useCallback((clip: StudioTimelineClip) => {
    const url = resolvePlayableUrl(clip);
    if (!url) return;
    try {
      const audio = new Audio(url);
      audio.volume = Math.min(1, Math.max(0, Number(clip.volume ?? 0.9)));
      activeAudiosRef.current.push(audio);
      audio.play().catch(() => {});
      const maxDur = Number(clip.maxDurationSec || clip.durationSec || 5);
      if (maxDur > 0 && maxDur < 30) {
        window.setTimeout(() => {
          try {
            audio.pause();
          } catch {
            // ignore
          }
        }, Math.round(maxDur * 1000));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      stopAll();
      triggeredRef.current.clear();
      prevTimeRef.current = currentTimeSec;
      return;
    }

    // Detect seek backwards / loop restart
    if (currentTimeSec + 0.05 < prevTimeRef.current) {
      stopAll();
      triggeredRef.current.clear();
    }

    const mutedTrackIds = new Set(
      project.tracks.filter((t) => t.muted).map((t) => t.id)
    );

    const audioClips = project.clips.filter(
      (c) => c.kind === 'audio' && !mutedTrackIds.has(c.trackId)
    );

    for (const clip of audioClips) {
      if (triggeredRef.current.has(clip.id)) continue;
      if (currentTimeSec >= clip.startSec && currentTimeSec <= clip.startSec + 0.18) {
        triggeredRef.current.add(clip.id);
        testSingleClip(clip);
      }
    }

    prevTimeRef.current = currentTimeSec;
  }, [currentTimeSec, isPlaying, project, stopAll, testSingleClip]);

  useEffect(() => {
    return () => stopAll();
  }, [stopAll]);

  return { testSingleClip, stopAll };
}
