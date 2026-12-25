'use client';

import React, { useRef, useState } from 'react';

/**
 * Card Glassmórfico Futurista com:
 * - Spotlight radial seguindo o cursor do mouse em tempo real
 * - Reflexo especular superior
 * - Opção `beam` com feixe dourado giratório contínuo na borda
 */
export function SpotlightGlassCard({
  children,
  className = '',
  beam = false,
  accent = 'gold',
}: {
  children: React.ReactNode;
  className?: string;
  beam?: boolean;
  accent?: 'gold' | 'silver';
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, active: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  const handleMouseLeave = () => {
    setPos((prev) => ({ ...prev, active: false }));
  };

  const spotlightColor =
    accent === 'gold' ? 'rgba(212, 175, 55, 0.16)' : 'rgba(228, 228, 231, 0.12)';

  const innerContent = (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative h-full w-full rounded-2xl bg-[#0c0c10]/80 backdrop-blur-2xl border ${
        beam
          ? 'border-transparent'
          : accent === 'gold'
            ? 'border-gold-500/25 hover:border-gold-400/55'
            : 'border-white/10 hover:border-white/25'
      } shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_20px_50px_rgba(0,0,0,0.65)] transition-colors duration-300 overflow-hidden ${className}`}
    >
      {/* Spotlight seguindo o cursor */}
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: pos.active ? 1 : 0,
          background: `radial-gradient(360px circle at ${pos.x}px ${pos.y}px, ${spotlightColor}, transparent 65%)`,
        }}
      />

      {/* Linha especular superior */}
      <div
        className={`pointer-events-none absolute inset-x-6 top-0 h-[1px] bg-gradient-to-r from-transparent ${
          accent === 'gold' ? 'via-gold-300/60' : 'via-white/30'
        } to-transparent`}
      />

      <div className="relative z-10 h-full">{children}</div>
    </div>
  );

  if (beam) {
    return (
      <div className="border-beam-wrap rounded-2xl p-[1.5px] shadow-[0_0_40px_rgba(212,175,55,0.18)]">
        {innerContent}
      </div>
    );
  }

  return innerContent;
}
