'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { StudioTimelineClip, StudioTimelineProject } from '@/types/studio-timeline';
import {
  resolveAudioClipUrl,
  WebAudioMultiBusEngine,
  type VuMeterLevels,
} from '@/lib/studio-audio/web-audio-engine';

/**
 * Hook de Áudio da Timeline v13.0 — Alimentado pelo WebAudioMultiBusEngine.
 * Suporta seek instantâneo no meio de narrações/BGM, Auto-Ducking em tempo real,
 * cache de AudioBuffer + waveformPeaks e leitura de VU Meter estéreo.
 */
export function useAdminTimelineAudioPlayer(params: {
  project: StudioTimelineProject;
  currentTimeSec: number;
  isPlaying: boolean;
  playbackRate?: number;
}) {
  const { project, currentTimeSec, isPlaying, playbackRate = 1 } = params;
  const engineRef = useRef<WebAudioMultiBusEngine | null>(null);

  const getEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = new WebAudioMultiBusEngine();
    }
    return engineRef.current;
  }, []);

  // Pré-carrega URLs de áudio do projeto para garantir waveforms e seek instantâneo
  useEffect(() => {
    const engine = getEngine();
    const urls = new Set<string>();
    for (const clip of project.clips) {
      if (clip.kind !== 'audio') continue;
      const url = resolveAudioClipUrl(clip);
      if (url) urls.add(url);
    }
    for (const url of urls) {
      void engine.preloadUrl(url);
    }
  }, [project.clips, getEngine]);

  // Sincroniza reprodução contínua, seek e auto-ducking
  useEffect(() => {
    const engine = getEngine();
    engine.sync(project, currentTimeSec, isPlaying, playbackRate);
  }, [project, currentTimeSec, isPlaying, playbackRate, getEngine]);

  // Limpeza ao desmontar
  useEffect(() => {
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const stopAll = useCallback(() => {
    engineRef.current?.stopAll();
  }, []);

  const testSingleClip = useCallback(
    (clip: StudioTimelineClip) => {
      void getEngine().auditionClip(clip);
    },
    [getEngine]
  );

  const getMeterLevels = useCallback((): VuMeterLevels => {
    if (!engineRef.current) {
      return { rmsDb: -60, peakDb: -60, normalized: 0, clipping: false };
    }
    return engineRef.current.getMeterLevels();
  }, []);

  const unlockAudio = useCallback(() => {
    getEngine().unlock();
  }, [getEngine]);

  return { testSingleClip, stopAll, getMeterLevels, unlockAudio };
}
