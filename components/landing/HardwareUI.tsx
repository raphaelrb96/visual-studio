'use client';

import React from 'react';
import Link from 'next/link';

/**
 * Moldura Industrial com Grid Blueprint + Cantoneiras em L (Dourado & Prata)
 */
export function HardwareFrame({
  children,
  accent = 'gold',
  className = '',
}: {
  children: React.ReactNode;
  accent?: 'gold' | 'silver';
  className?: string;
}) {
  const isGold = accent === 'gold';
  return (
    <div
      className={`relative rounded-2xl bg-[#07070a]/95 border border-zinc-800/90 overflow-hidden ${className}`}
    >
      {/* Ambient studio sheen strictly in Gold / Silver */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: isGold
            ? 'radial-gradient(ellipse 70% 50% at 50% 0%, rgba(212,175,55,0.12) 0%, transparent 70%)'
            : 'radial-gradient(ellipse 70% 50% at 50% 0%, rgba(212,212,216,0.09) 0%, transparent 70%)',
        }}
      />
      {/* Blueprint Technical Grid */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.032) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.032) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Corner L-Brackets */}
      <span className="pointer-events-none absolute top-4 left-4 w-5 h-5 border-t-2 border-l-2 border-zinc-600/80" />
      <span
        className={`pointer-events-none absolute top-4 right-4 w-5 h-5 border-t-2 border-r-2 ${
          isGold ? 'border-gold-500/80' : 'border-zinc-300/75'
        }`}
      />
      <span
        className={`pointer-events-none absolute bottom-4 left-4 w-5 h-5 border-b-2 border-l-2 ${
          isGold ? 'border-gold-500/80' : 'border-zinc-300/75'
        }`}
      />
      <span className="pointer-events-none absolute bottom-4 right-4 w-5 h-5 border-b-2 border-r-2 border-zinc-600/80" />

      {/* Side Hardware Tick Bars */}
      <span
        className={`pointer-events-none hidden sm:block absolute left-3 top-1/2 -translate-y-1/2 w-[3px] h-12 rounded-full ${
          isGold ? 'bg-gold-500/85' : 'bg-zinc-400/75'
        }`}
      />
      <span
        className={`pointer-events-none hidden sm:block absolute right-3 top-1/2 -translate-y-1/2 w-[3px] h-12 rounded-full ${
          isGold ? 'bg-gold-500/85' : 'bg-zinc-400/75'
        }`}
      />

      <div className="relative z-10">{children}</div>
    </div>
  );
}

/**
 * Chassi Industrial Chanfrado com Recortes Mecânicos e Rebites (Apenas Prata ou Dourado)
 */
export function HardwareChassisCard({
  variant = 'silver',
  children,
  className = '',
}: {
  variant?: 'silver' | 'gold';
  children: React.ReactNode;
  className?: string;
}) {
  const isGold = variant === 'gold';

  return (
    <div
      className={`relative p-[1.5px] transition-all duration-200 ${className}`}
      style={{
        clipPath:
          'polygon(14px 0%, calc(35% - 6px) 0%, 35% 5px, 65% 5px, calc(65% + 6px) 0%, calc(100% - 14px) 0%, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, calc(65% + 6px) 100%, 65% calc(100% - 5px), 35% calc(100% - 5px), calc(35% - 6px) 100%, 14px 100%, 0% calc(100% - 14px), 0% 14px)',
        background: isGold
          ? 'linear-gradient(145deg, #f3ce72 0%, #c8962e 45%, #7c5914 100%)'
          : 'linear-gradient(145deg, #a1a1aa 0%, #52525b 45%, #27272a 100%)',
      }}
    >
      <div
        className="relative h-full w-full p-6 sm:p-7"
        style={{
          clipPath:
            'polygon(13px 0%, calc(35% - 5px) 0%, 35% 5px, 65% 5px, calc(65% + 5px) 0%, calc(100% - 13px) 0%, 100% 13px, 100% calc(100% - 13px), calc(100% - 13px) 100%, calc(65% + 5px) 100%, 65% calc(100% - 5px), 35% calc(100% - 5px), calc(35% - 5px) 100%, 13px 100%, 0% calc(100% - 13px), 0% 13px)',
          background: isGold
            ? 'linear-gradient(160deg, #271e0c 0%, #141008 45%, #0c0a07 100%)'
            : 'linear-gradient(160deg, #232428 0%, #151619 50%, #0d0e11 100%)',
        }}
      >
        <span className={`pointer-events-none absolute top-3 left-3 w-1.5 h-1.5 rounded-full ${isGold ? 'bg-gold-400/75' : 'bg-zinc-400/60'}`} />
        <span className={`pointer-events-none absolute top-3 right-3 w-1.5 h-1.5 rounded-full ${isGold ? 'bg-gold-400/75' : 'bg-zinc-400/60'}`} />
        <span className={`pointer-events-none absolute bottom-3 left-3 w-1.5 h-1.5 rounded-full ${isGold ? 'bg-gold-400/75' : 'bg-zinc-400/60'}`} />
        <span className={`pointer-events-none absolute bottom-3 right-3 w-1.5 h-1.5 rounded-full ${isGold ? 'bg-gold-400/75' : 'bg-zinc-400/60'}`} />
        {children}
      </div>
    </div>
  );
}

/**
 * Botão Tátil Industrial (Dourado Metálico ou Prata Escovado)
 */
export function HardwareButton({
  href,
  children,
  variant = 'gold',
  className = '',
}: {
  href: string;
  children: React.ReactNode;
  variant?: 'gold' | 'silver';
  className?: string;
}) {
  const isGold = variant === 'gold';
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-md font-mono text-xs sm:text-sm uppercase tracking-[0.14em] font-extrabold transition-all active:translate-y-[1px] ${
        isGold
          ? 'bg-gradient-to-b from-[#e5b84b] via-[#d49e2a] to-[#b58118] text-black border border-[#f5d47a]/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_22px_rgba(212,158,42,0.3)] hover:brightness-110'
          : 'bg-gradient-to-b from-zinc-200 via-zinc-300 to-zinc-400 text-black border border-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_6px_16px_rgba(0,0,0,0.4)] hover:brightness-105'
      } ${className}`}
    >
      {children}
    </Link>
  );
}
