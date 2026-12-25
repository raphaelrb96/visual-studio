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
    <div className={`relative ${aspect === '9:16' ? 'max-w-[310px] mx-auto' : 'w-full'}`}>
      {/* Halo luminoso dourado atrás do player */}
      <div
        className="pointer-events-none absolute -inset-4 rounded-3xl blur-2xl opacity-55"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(212,175,55,0.28) 0%, rgba(255,255,255,0.06) 50%, transparent 75%)',
        }}
      />

      {/* Moldura Glassmórfica com Border Beam */}
      <div className="border-beam-wrap rounded-2xl p-[1.5px] shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
        <div className="relative rounded-2xl bg-[#09090d]/90 backdrop-blur-2xl p-3">
          {/* Barra superior holográfica */}
          <div className="flex items-center justify-between px-1 pb-2.5 font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-400">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gold-400 shadow-[0_0_10px_rgba(212,175,55,0.9)] animate-pulse" />
              <span className="text-zinc-200">{title}</span>
            </span>

            {/* Equalizador animado quando som ativo */}
            <div className="flex items-center gap-2">
              {!muted && playing && (
                <div className="flex items-end gap-[2px] h-3">
                  {[0, 120, 240, 80].map((d, i) => (
                    <span
                      key={i}
                      className="w-[2.5px] h-full rounded-full bg-gold-400 origin-bottom"
                      style={{
                        animation: `eqPulse 0.65s ease-in-out ${d}ms infinite`,
                      }}
                    />
                  ))}
                </div>
              )}
              <span className="text-gold-400 font-bold">HD // SFX</span>
            </div>
          </div>

          {/* Viewport do Vídeo */}
          <div
            className={`relative rounded-xl bg-[#040406] border border-white/10 overflow-hidden ${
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
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#171208] via-[#09090d] to-[#040406]">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-400 mb-2">
                  {fallbackTag}
                </span>
                <p className="text-sm sm:text-base font-bold text-white max-w-xs leading-snug">
                  {fallbackHeadline}
                </p>
              </div>
            )}

            {/* Gradiente inferior sutil para legibilidade dos controles */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

            {/* Controles Glassmórficos */}
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 z-20">
              <button
                type="button"
                onClick={togglePlay}
                className="px-3 py-1.5 rounded-lg bg-black/65 hover:bg-black/85 backdrop-blur-xl border border-white/15 text-zinc-100 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer transition-all"
              >
                {playing ? (
                  <Pause className="w-3.5 h-3.5 text-gold-400" />
                ) : (
                  <Play className="w-3.5 h-3.5 text-gold-400" />
                )}
                <span>{playing ? 'Pausar' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={toggleMute}
                className="cta-shimmer px-3.5 py-1.5 rounded-lg bg-gradient-to-b from-[#f0c75e] via-[#d4af37] to-[#a9811d] text-black font-mono text-[10px] uppercase tracking-wider font-extrabold flex items-center gap-1.5 cursor-pointer shadow-[0_4px_20px_rgba(212,175,55,0.45)] transition-all hover:brightness-110"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{muted ? 'Ativar Som' : 'Som Ativo'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
