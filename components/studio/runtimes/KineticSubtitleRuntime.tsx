'use client';

import React from 'react';
import { WordTimestamp, VideoStyleId } from '@/types/generative-motion';
import { getVideoStyleById } from '@/lib/video-styles';

interface KineticSubtitleRuntimeProps {
  config: {
    narrationText: string;
    words: WordTimestamp[];
    activeColor: string;
    inactiveColor: string;
    fontSizePx: number;
    positionYPercent: number;
    styleMode: VideoStyleId;
  };
  currentTimeSec: number;
  zIndex: number;
  isSelected: boolean;
  onSelect: () => void;
}

/**
 * KineticSubtitleRuntime V3 — Estilo Retenção Viral (Alex Hormozi / TikTok / Reels)
 * 
 * Regras de Ouro:
 * 1. Chunking de 2 palavras por vez: ritmo dinâmico que NUNCA quebra em 3 linhas.
 * 2. ZERO container escuro monolítico gigante: o vídeo e gráficos de fundo permanecem 100% visíveis.
 * 3. Tipografia pesada com contorno preto grosso (-webkit-text-stroke) e sombra profunda:
 *    legibilidade perfeita em 1080p sobre qualquer fundo.
 * 4. Palavra ativa com pop cinético (scale 1.18) e cor neon vibrante.
 * 5. Posicionado exclusivamente na zona segura inferior (76%-79%), sem colidir com cards centrais.
 */
export default function KineticSubtitleRuntime({
  config,
  currentTimeSec,
  zIndex,
  isSelected,
  onSelect,
}: KineticSubtitleRuntimeProps) {
  const words = config.words || [];
  if (words.length === 0) return null;

  const styleDef = getVideoStyleById(config.styleMode);

  // Localiza o índice da palavra atualmente falada
  let activeIndex = words.findIndex(
    (w) => currentTimeSec >= w.startSec && currentTimeSec <= w.endSec
  );

  if (activeIndex === -1) {
    for (let i = words.length - 1; i >= 0; i--) {
      if (currentTimeSec >= words[i].startSec) {
        activeIndex = i;
        break;
      }
    }
  }
  if (activeIndex === -1) activeIndex = 0;

  // Janela cirúrgica de 2 palavras por batida: legibilidade máxima e zero quebra vertical feia
  const chunkSize = 2;
  const chunkIndex = Math.floor(activeIndex / chunkSize);
  const visibleWords = words.slice(chunkIndex * chunkSize, (chunkIndex + 1) * chunkSize);

  const activeColor = config.activeColor || '#facc15';
  const topPercent = Math.min(84, Math.max(74, config.positionYPercent || 77));
  const baseFontSize = config.fontSizePx || 54;

  const isComic = config.styleMode === 'comic-art';
  const isPixel = config.styleMode === 'pixel-art';

  return (
    <div
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      style={{
        top: `${topPercent}%`,
        zIndex,
      }}
      className={`absolute inset-x-0 -translate-y-1/2 flex items-center justify-center pointer-events-auto cursor-pointer select-none px-6 transition-all ${
        isSelected ? 'ring-2 ring-amber-400/90 rounded-2xl bg-black/40 py-2' : ''
      }`}
    >
      <div
        className={`flex items-center justify-center flex-wrap gap-y-2 max-w-[960px] text-center ${styleDef.fontClass}`}
      >
        {visibleWords.map((w, idx) => {
          const globalIdx = chunkIndex * chunkSize + idx;
          const isCurrent = globalIdx === activeIndex;
          const wordText = w.word.trim();

          // Estilo Comic Art: sticker amarelo pop com borda grossa para a palavra ativa
          if (isComic && isCurrent) {
            return (
              <span
                key={`${wordText}-${globalIdx}`}
                style={{
                  fontSize: `${baseFontSize * 1.05}px`,
                  lineHeight: 1.1,
                }}
                className="inline-block mx-3.5 px-5 py-1.5 rounded-2xl bg-amber-400 text-black font-black uppercase tracking-tight border-4 border-black shadow-[8px_8px_0px_#000] -rotate-2 scale-110 transition-transform duration-100"
              >
                {wordText}
              </span>
            );
          }

          // Estilo Pixel Art: fonte arcade com sombra dura preta e espaçamento nítido
          if (isPixel) {
            return (
              <span
                key={`${wordText}-${globalIdx}`}
                style={{
                  fontSize: `${baseFontSize}px`,
                  lineHeight: 1.15,
                  color: isCurrent ? activeColor : '#ffffff',
                  textShadow: '5px 5px 0px #000000, -2px -2px 0px #000000',
                  transform: isCurrent ? 'scale(1.15)' : 'scale(1)',
                }}
                className="inline-block mx-4 font-mono font-black tracking-wide uppercase transition-transform duration-100"
              >
                {wordText}
              </span>
            );
          }

          // Estilo Padrão Viral / Vox / Cyber / Hormozi: Tipografia de alto impacto com stroke preto
          return (
            <span
              key={`${wordText}-${globalIdx}`}
              style={{
                fontSize: `${baseFontSize}px`,
                lineHeight: 1.1,
                color: isCurrent ? activeColor : '#ffffff',
                WebkitTextStroke: isCurrent ? '10px #000000' : '8px #000000',
                paintOrder: 'stroke fill',
                textShadow: isCurrent
                  ? `0 0 32px ${activeColor}bb, 0 8px 24px rgba(0,0,0,1)`
                  : '0 8px 24px rgba(0,0,0,0.95), 0 2px 4px #000000',
                transform: isCurrent
                  ? w.emphasis
                    ? 'scale(1.2) translateY(-4px)'
                    : 'scale(1.15) translateY(-2px)'
                  : 'scale(1)',
              }}
              className="inline-block mx-3.5 font-black tracking-tight uppercase transition-all duration-100"
            >
              {wordText}
            </span>
          );
        })}
      </div>
    </div>
  );
}
