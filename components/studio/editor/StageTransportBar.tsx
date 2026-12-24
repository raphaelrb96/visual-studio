'use client';

import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Repeat,
  SkipBack,
} from 'lucide-react';
import { formatSmpteTimecode } from '@/lib/studio-editor/clock-store';
import type { VuMeterLevels } from '@/lib/studio-audio/web-audio-engine';

interface StageTransportBarProps {
  currentTimeSec: number;
  totalDurationSec: number;
  fps?: number;
  isPlaying: boolean;
  playbackRate: number;
  loopEnabled: boolean;
  getMeterLevels?: () => VuMeterLevels;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onStepFrames: (delta: number) => void;
  onChangePlaybackRate: (rate: number) => void;
  onToggleLoop: () => void;
  onToggleFullscreen?: () => void;
}

export default function StageTransportBar({
  currentTimeSec,
  totalDurationSec,
  fps = 30,
  isPlaying,
  playbackRate,
  loopEnabled,
  getMeterLevels,
  onTogglePlay,
  onSeek,
  onStepFrames,
  onChangePlaybackRate,
  onToggleLoop,
  onToggleFullscreen,
}: StageTransportBarProps) {
  const [vu, setVu] = useState<VuMeterLevels>({
    rmsDb: -60,
    peakDb: -60,
    normalized: 0,
    clipping: false,
  });

  useEffect(() => {
    if (!isPlaying || !getMeterLevels) {
      setVu({ rmsDb: -60, peakDb: -60, normalized: 0, clipping: false });
      return;
    }
    let rafId = 0;
    const tick = () => {
      setVu(getMeterLevels());
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, getMeterLevels]);

  const vuPct = Math.round(vu.normalized * 100);

  return (
    <div className="h-11 px-4 border-t border-zinc-800/90 bg-[#08080b] flex items-center justify-between gap-3 shrink-0">
      {/* Esquerda: Timecode SMPTE (largura fixa tabular-nums — zero tremor) */}
      <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums shrink-0">
        <span className="inline-block w-[78px] text-center font-bold text-gold-300">
          {formatSmpteTimecode(currentTimeSec, fps)}
        </span>
        <span className="text-zinc-600">/</span>
        <span className="inline-block w-[78px] text-center text-zinc-400">
          {formatSmpteTimecode(totalDurationSec, fps)}
        </span>
      </div>

      {/* Centro: Controles de Transporte */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onSeek(0)}
          title="Início"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
        >
          <SkipBack className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onStepFrames(-1)}
          title="Voltar 1 frame (←)"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          title="Play / Pause (Espaço)"
          className="w-8 h-8 rounded-full bg-gold-500 hover:bg-gold-400 text-black flex items-center justify-center shadow shadow-gold-500/25 transition"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>
        <button
          type="button"
          onClick={() => onStepFrames(1)}
          title="Avançar 1 frame (→)"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onToggleLoop}
          title="Loop"
          className={`p-1.5 rounded-lg transition ${
            loopEnabled ? 'text-gold-400 bg-gold-500/15' : 'text-zinc-500 hover:text-zinc-200'
          }`}
        >
          <Repeat className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Direita: Velocidade + Stereo VU Meter + Fullscreen */}
      <div className="flex items-center gap-2.5">
        <select
          aria-label="Velocidade de reprodução"
          value={playbackRate}
          onChange={(e) => onChangePlaybackRate(Number(e.target.value))}
          className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-300 focus:outline-none focus:border-gold-500/50"
        >
          <option value={0.5}>0.5x</option>
          <option value={1}>1.0x</option>
          <option value={1.5}>1.5x</option>
          <option value={2}>2.0x</option>
        </select>

        {/* VU Meter em Tempo Real */}
        <div className="hidden sm:flex items-center gap-1.5" title={`Master: ${vu.rmsDb} dB`}>
          <span className="text-[9px] font-mono text-zinc-500">VU</span>
          <div className="w-20 h-2 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div
              style={{ width: `${vuPct}%` }}
              className={`h-full transition-[width] duration-75 ${
                vu.clipping
                  ? 'bg-red-500'
                  : vuPct > 75
                    ? 'bg-gold-400'
                    : 'bg-emerald-400'
              }`}
            />
          </div>
        </div>

        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Tela Cheia"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
