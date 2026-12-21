'use client';

import React, { useRef, useState } from 'react';
import { Volume2, VolumeX, Play, Pause } from 'lucide-react';

export function VslCinemaPlayer({
  src,
  title = 'VSL // VÍDEO TURBO',
  aspect = '16:9',
  fallbackTag = 'MICRO-VSL // PRÉVIA',
  fallbackHeadline = 'Vídeos profissionais em poucos cliques para qualquer ocasião.',
}: {
  src: string;
  title?: string;
  aspect?: '16:9' | '9:16';
  fallbackTag?: string;
  fallbackHeadline?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [hasError, setHasError] = useState(false);

  const toggleMute = () => {
    if (!videoRef.current) return;
    const next = !muted;
    videoRef.current.muted = next;
    setMuted(next);
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play();
      setPlaying(true);
    } else {
      videoRef.current.pause();
      setPlaying(false);
    }
  };

  return (
    <div
      className={`rounded-xl bg-[#0b0b0e] border border-zinc-700/80 p-3 shadow-[0_20px_50px_rgba(0,0,0,0.8)] ${
        aspect === '9:16' ? 'max-w-[300px] mx-auto' : 'w-full'
      }`}
    >
      {/* Barra superior do monitor */}
      <div className="flex items-center justify-between px-1 pb-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-400">
        <span className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-gold-400 animate-pulse" />
          <span>{title}</span>
        </span>
        <span className="text-gold-400 font-bold">HD // SFX</span>
      </div>

      {/* Viewport do Vídeo */}
      <div
        className={`relative rounded-lg bg-[#050507] border border-zinc-800 overflow-hidden ${
          aspect === '9:16' ? 'aspect-[9/16]' : 'aspect-video'
        }`}
      >
        {!hasError ? (
          <video
            ref={videoRef}
            src={src}
            autoPlay
            loop
            muted={muted}
            playsInline
            onError={() => setHasError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#14110a] via-[#09090b] to-[#050507]">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-400 mb-2">
              {fallbackTag}
            </span>
            <p className="text-sm sm:text-base font-bold text-white max-w-xs leading-snug">
              {fallbackHeadline}
            </p>
          </div>
        )}

        {/* Controles flutuantes */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 z-20">
          <button
            type="button"
            onClick={togglePlay}
            className="px-2.5 py-1.5 rounded-md bg-black/80 hover:bg-black border border-zinc-700 text-zinc-200 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-colors"
          >
            {playing ? <Pause className="w-3.5 h-3.5 text-gold-400" /> : <Play className="w-3.5 h-3.5 text-gold-400" />}
            <span>{playing ? 'Pausar' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            className="px-3 py-1.5 rounded-md bg-gold-500 hover:bg-gold-400 text-black font-mono text-[10px] uppercase tracking-wider font-extrabold flex items-center gap-1.5 cursor-pointer shadow-lg transition-colors"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span>{muted ? 'Ativar Som' : 'Som Ativo'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
