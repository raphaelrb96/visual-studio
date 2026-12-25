import React from 'react';
import Link from 'next/link';
import { BrandLogoIcon } from '@/components/BrandLogoIcon';
import { FuturisticBackdrop } from './FuturisticBackdrop';

/**
 * Texto metálico dourado com brilho fluido animado (shimmer sweep)
 */
export function GoldMetallicText({ children }: { children: React.ReactNode }) {
  return <span className="metallic-shimmer-text">{children}</span>;
}

/**
 * Shell Full-Screen Futurista (Obsidian Glass + Liquid Gold + Cyber Silver):
 * - Background vivo com partículas 60fps + orbes aurorais (`FuturisticBackdrop`)
 * - Cabeçalho glassmórfico unificado: ícone oficial Vídeo Turbo + Vídeo Turbo + Entrar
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
      {/* 1. Background Vivo Futurista 60fps */}
      <FuturisticBackdrop />

      {/* 2. Cabeçalho Glassmórfico Unificado */}
      <header className="sticky top-0 z-50 backdrop-blur-2xl bg-[#040406]/70 border-b border-white/[0.08]">
        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-gold-400/50 to-transparent" />

          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-b from-white/10 via-zinc-900 to-black border border-white/15 group-hover:border-gold-400/70 flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_0_24px_rgba(212,175,55,0.18)] transition-all duration-300">
              <BrandLogoIcon className="w-5 h-5 text-gold-400 group-hover:scale-110 transition-transform duration-300" />
            </div>
            <span className="text-lg sm:text-xl font-bold tracking-tight text-white">
              Vídeo Turbo
            </span>
          </Link>

          <Link
            href="/login"
            className="px-4 py-2 sm:px-5 sm:py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] backdrop-blur-xl border border-white/15 hover:border-gold-400/60 text-xs font-mono uppercase tracking-[0.16em] font-bold text-zinc-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] transition-all duration-300"
          >
            Entrar
          </Link>
        </div>
      </header>

      {/* 3. Conteúdo Principal */}
      <main
        className={`relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 ${
          centerContent ? 'flex items-center justify-center py-8 sm:py-12' : 'py-8 sm:py-12'
        }`}
      >
        {children}
      </main>

      {/* 4. Rodapé Minimalista Glassmórfico */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-[#040406]/80 backdrop-blur-2xl">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-gold-400/35 to-transparent" />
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
