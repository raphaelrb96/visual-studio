import Link from 'next/link';
import { ArrowRight, Film } from 'lucide-react';
import { InteractiveOnboarding } from '@/components/landing/InteractiveOnboarding';

export default function Home() {
  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 selection:bg-gold-500 selection:text-black relative overflow-hidden font-sans flex flex-col">
      {/* Background ambient lighting */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#27272a10_1px,transparent_1px),linear-gradient(to_bottom,#27272a10_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_70%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[520px] bg-gradient-to-b from-zinc-700/15 via-zinc-800/10 to-transparent blur-[140px] pointer-events-none" />

      {/* Navbar Superior */}
      <header className="sticky top-0 z-50 backdrop-blur-2xl bg-[#050505]/85 border-b border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-gold-600 via-gold-300 to-gold-500 p-[1.5px] shadow-lg shadow-gold-500/25 group-hover:scale-105 transition-transform duration-300">
              <div className="w-full h-full bg-[#0a0a0a] rounded-2xl flex items-center justify-center">
                <Film className="w-5 h-5 text-gold-400" />
              </div>
            </div>
            <div>
              <span className="text-lg sm:text-xl font-black tracking-tight text-white block">VideoTurbo</span>
              <span className="text-[10px] text-gold-400 font-bold uppercase tracking-wider block -mt-0.5">Estúdio Criativo de Vídeos</span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-semibold text-zinc-300 hover:text-white px-3 sm:px-4 py-2 transition-colors"
            >
              Entrar
            </Link>
            <Link
              href="/register"
              className="group relative inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 sm:py-3 rounded-xl bg-gradient-to-r from-gold-600 via-gold-500 to-gold-500 hover:from-gold-500 hover:to-gold-400 text-black font-bold text-xs sm:text-sm shadow-xl shadow-gold-600/30 transition-all hover:scale-[1.02] active:scale-[0.98]"
            >
              <span>Começar Grátis</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Quiz Interativo Centralizado */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-12 sm:py-16 relative z-10">
        <InteractiveOnboarding />
      </main>

      {/* Footer Minimalista */}
      <footer className="border-t border-white/5 py-6 px-4 sm:px-6 lg:px-8 bg-[#030303] relative z-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <div className="flex items-center gap-2">
            <span className="text-zinc-300 font-bold">Visual Studio SaaS</span>
            <span>&copy; {new Date().getFullYear()} Todos os direitos reservados.</span>
          </div>

          <div className="flex items-center gap-6">
            <Link href="/about" className="hover:text-zinc-300 transition-colors">Sobre</Link>
            <Link href="/terms" className="hover:text-zinc-300 transition-colors">Termos</Link>
            <Link href="/privacy" className="hover:text-zinc-300 transition-colors">Privacidade</Link>
            <Link href="/contact" className="hover:text-zinc-300 transition-colors">Suporte</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
