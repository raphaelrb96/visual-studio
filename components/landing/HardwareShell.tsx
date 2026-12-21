import React from 'react';
import Link from 'next/link';
import { BrandLogoIcon } from '@/components/BrandLogoIcon';

/**
 * Efeito metálico dourado escovado para palavras de destaque nas headlines
 */
export function GoldMetallicText({ children }: { children: React.ReactNode }) {
  return (
    <span className="bg-gradient-to-b from-[#fff6d6] via-[#e6b94c] to-[#9c6e18] bg-clip-text text-transparent drop-shadow-[0_2px_14px_rgba(212,175,55,0.22)]">
      {children}
    </span>
  );
}

/**
 * Shell Full-Screen Industrial Hardware Tech:
 * - Background blueprint + spotlight metálico em toda a tela
 * - Cabeçalho unificado: ícone oficial Vídeo Turbo + nome Vídeo Turbo + botão Entrar
 * - Rodapé minimalista sofisticado
 */
export function HardwareShell({
  children,
  centerContent = false,
}: {
  children: React.ReactNode;
  centerContent?: boolean;
}) {
  return (
    <div className="min-h-screen bg-[#040406] text-zinc-100 selection:bg-gold-500 selection:text-black relative overflow-x-hidden flex flex-col">
      {/* 1. Background Full-Screen Industrial Blueprint + Profundidade Metálica */}
      <div className="fixed inset-0 pointer-events-none z-0">
        {/* Overhead subtle studio sheen */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 45% at 50% 0%, rgba(212,175,55,0.085) 0%, rgba(255,255,255,0.02) 42%, transparent 75%)',
          }}
        />
        {/* Primary technical blueprint grid */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.032) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.032) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
        {/* Secondary micro dot-matrix */}
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage: 'radial-gradient(rgba(161,161,170,0.45) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        {/* Subtle bottom metallic horizon vignette */}
        <div
          className="absolute inset-x-0 bottom-0 h-72"
          style={{
            background:
              'linear-gradient(to top, rgba(4,4,6,0.95) 0%, rgba(4,4,6,0.4) 55%, transparent 100%)',
          }}
        />
      </div>

      {/* Trilhos estruturais laterais (estética de chassi industrial full-page) */}
      <div className="pointer-events-none fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-6xl border-x border-zinc-800/45 z-0 hidden lg:block">
        <span className="absolute top-28 -left-[3px] w-[5px] h-8 bg-gold-500/70 rounded-full" />
        <span className="absolute top-28 -right-[3px] w-[5px] h-8 bg-gold-500/70 rounded-full" />
        <span className="absolute bottom-28 -left-[2px] w-[3px] h-6 bg-zinc-600/70 rounded-full" />
        <span className="absolute bottom-28 -right-[2px] w-[3px] h-6 bg-zinc-600/70 rounded-full" />
      </div>

      {/* 2. Cabeçalho Unificado Sofisticado (Apenas Ícone Oficial + Vídeo Turbo + Entrar) */}
      <header className="sticky top-0 z-50 backdrop-blur-2xl bg-[#040406]/85 border-b border-zinc-800/80">
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between">
          {/* Hairline metallic top accent */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-gold-500/40 to-transparent" />

          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-gradient-to-b from-zinc-800 via-zinc-900 to-black border border-zinc-700/90 group-hover:border-gold-500/70 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_14px_rgba(0,0,0,0.6)] transition-all">
              <BrandLogoIcon className="w-5 h-5 text-gold-400 group-hover:scale-105 transition-transform" />
            </div>
            <span className="text-lg sm:text-xl font-bold tracking-tight text-white">
              Vídeo Turbo
            </span>
          </Link>

          <Link
            href="/login"
            className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-lg bg-gradient-to-b from-zinc-800 via-zinc-900 to-[#0a0a0c] hover:from-zinc-700 hover:to-zinc-900 border border-zinc-700/90 hover:border-gold-500/60 text-xs font-mono uppercase tracking-[0.16em] font-bold text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-all"
          >
            Entrar
          </Link>
        </div>
      </header>

      {/* 3. Conteúdo Principal */}
      <main
        className={`relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 ${
          centerContent ? 'flex items-center justify-center py-12 sm:py-16' : 'py-12 sm:py-20'
        }`}
      >
        {children}
      </main>

      {/* 4. Rodapé Minimalista Sofisticado */}
      <footer className="relative z-10 border-t border-zinc-800/80 bg-[#030305]/90 backdrop-blur-xl">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-zinc-600/50 to-transparent" />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-2.5">
            <BrandLogoIcon className="w-3.5 h-3.5 text-gold-400/90" />
            <span className="font-semibold text-zinc-300 tracking-tight">Vídeo Turbo</span>
            <span className="text-zinc-700">•</span>
            <span className="font-mono text-[11px]">&copy; {new Date().getFullYear()}</span>
          </div>

          <div className="flex items-center gap-6 font-mono text-[11px] uppercase tracking-wider">
            <Link href="/about" className="hover:text-gold-300 transition-colors">Sobre</Link>
            <Link href="/terms" className="hover:text-gold-300 transition-colors">Termos</Link>
            <Link href="/privacy" className="hover:text-gold-300 transition-colors">Privacidade</Link>
            <Link href="/contact" className="hover:text-gold-300 transition-colors">Suporte</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
