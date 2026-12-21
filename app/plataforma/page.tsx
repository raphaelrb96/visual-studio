import {
  ArrowRight,
  Check,
  Palette,
  Sliders,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  HardwareButton,
  HardwareChassisCard,
  HardwareFrame,
} from '@/components/landing/HardwareUI';
import { VslCinemaPlayer } from '@/components/landing/VslCinemaPlayer';
import { GoldMetallicText, HardwareShell } from '@/components/landing/HardwareShell';

export default function PlataformaPage() {
  return (
    <HardwareShell>
      <div className="space-y-20">
        {/* 1. SPLIT HERO (ESQUERDA: COPY + BOTÃO | DIREITA: SUPER TIMELINE ANIMADA) */}
        <HardwareFrame accent="silver" className="px-6 py-10 sm:px-10 sm:py-14 shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 space-y-6 text-left">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-300">
                PLATAFORMA VÍDEO TURBO // ASSINATURA SAAS
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.08]">
                Controle total para criar vídeos{' '}
                <GoldMetallicText>em tempo real</GoldMetallicText>
              </h1>

              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
                Edite modelos, fontes, personagens, efeitos e legendas manualmente direto no navegador — com renderização imediata na nuvem.
              </p>

              <div className="pt-2">
                <HardwareButton href="/register?intent=creative&mode=saas" variant="gold">
                  <span>Acessar o Estúdio</span>
                  <ArrowRight className="w-4 h-4" />
                </HardwareButton>
              </div>
            </div>

            <div className="lg:col-span-6">
              <VslCinemaPlayer
                src="/videos/hero/vsl-plataforma.mp4"
                title="VSL // ESTÚDIO VÍDEO TURBO"
                aspect="16:9"
                fallbackTag="MICRO-VSL // PLATAFORMA"
                fallbackHeadline="Controle total para criar vídeos em tempo real no navegador."
              />
            </div>
          </div>
        </HardwareFrame>

        {/* 2. ANCORAGEM DE FERRAMENTAS COM CHASSIS */}
        <section className="space-y-8 pt-6 border-t border-zinc-800/70">
          <div className="text-center">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-zinc-500">
              STACK CONSOLIDADA
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-white mt-2">
              Substitua 4 ferramentas caras por{' '}
              <GoldMetallicText>um único estúdio</GoldMetallicText>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <HardwareChassisCard variant="silver">
              <div className="space-y-3">
                <span className="font-mono text-xs uppercase tracking-wider text-zinc-400">
                  Softwares Separados
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-mono font-black text-white">R$ 600+</span>
                  <span className="font-mono text-sm text-zinc-400">/mês</span>
                </div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-500 pt-2 border-t border-zinc-800">
                  EDITOR + VOZ + BANCO DE ÁUDIO + LEGENDAS
                </p>
              </div>
            </HardwareChassisCard>

            <HardwareChassisCard variant="gold">
              <div className="space-y-3">
                <span className="font-mono text-xs uppercase tracking-wider text-gold-300">
                  Estúdio Vídeo Turbo
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl sm:text-4xl font-mono font-black text-gold-400">R$ 97</span>
                  <span className="font-mono text-sm text-gold-300/80">/mês</span>
                </div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-gold-400/90 pt-2 border-t border-gold-500/20">
                  TUDO INTEGRADO // RENDER EM NUVEM
                </p>
              </div>
            </HardwareChassisCard>
          </div>
        </section>

        {/* 3. BENTO MODULAR DE RECURSOS */}
        <section className="pt-6 border-t border-zinc-800/70 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 p-6 rounded-xl bg-[#0a0a0d]/90 border border-zinc-800/90 space-y-2 backdrop-blur-sm">
            <Sliders className="w-5 h-5 text-gold-400" />
            <h3 className="text-lg font-bold text-white">Edição Granular em Tempo Real</h3>
            <p className="text-sm text-zinc-400">
              Ajuste textos, fontes, paletas, cenas e animações com prévia imediata sem precisar instalar nada.
            </p>
          </div>
          <div className="p-6 rounded-xl bg-[#0a0a0d]/90 border border-zinc-800/90 space-y-2 backdrop-blur-sm">
            <Volume2 className="w-5 h-5 text-zinc-300" />
            <h3 className="text-lg font-bold text-white">Voz Neural &amp; SFX</h3>
            <p className="text-sm text-zinc-400">Narração em português sincronizada com legendas e trilha.</p>
          </div>
          <div className="p-6 rounded-xl bg-[#0a0a0d]/90 border border-zinc-800/90 space-y-2 backdrop-blur-sm">
            <Palette className="w-5 h-5 text-zinc-300" />
            <h3 className="text-lg font-bold text-white">33+ Estilos &amp; Personagens</h3>
            <p className="text-sm text-zinc-400">Biblioteca pronta para adaptar a qualquer nicho ou marca.</p>
          </div>
          <div className="md:col-span-2 p-6 rounded-xl bg-[#0a0a0d]/90 border border-gold-500/35 space-y-2 backdrop-blur-sm">
            <Zap className="w-5 h-5 text-gold-400" />
            <h3 className="text-lg font-bold text-white">Exportação Multi-Formato Nativa</h3>
            <p className="text-sm text-zinc-300">
              Renderize em 9:16 (Reels/TikTok), 16:9 (YouTube) ou 1:1 com reenquadramento automático.
            </p>
          </div>
        </section>

        {/* 4. PLANOS DE ASSINATURA */}
        <section className="space-y-8 pt-6 border-t border-zinc-800/70">
          <div className="text-center">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold-400">
              ASSINATURA DA PLATAFORMA
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-white mt-2">
              Planos para criar <GoldMetallicText>sem limites</GoldMetallicText>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <HardwareChassisCard variant="silver">
              <div className="flex flex-col justify-between h-full">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">ASSINATURA 01</span>
                  <h3 className="text-xl font-bold text-white mt-1">Criador Pro</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-mono font-black text-white">R$ 97</span>
                    <span className="text-xs font-mono text-zinc-400">/mês</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm text-zinc-300">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Acesso completo ao Estúdio</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Até 15 exportações HD/mês</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Sem marca d’água</li>
                  </ul>
                </div>
                <div className="mt-8">
                  <HardwareButton href="/register?intent=creative&mode=saas&plan=pro" variant="silver" className="w-full">
                    Assinar Criador Pro
                  </HardwareButton>
                </div>
              </div>
            </HardwareChassisCard>

            <HardwareChassisCard variant="gold">
              <div className="flex flex-col justify-between h-full">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-widest text-gold-400">ASSINATURA 02 // ILIMITADO</span>
                  <h3 className="text-xl font-bold text-white mt-1">Estúdio Ilimitado</h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-4xl font-mono font-black text-gold-400">R$ 197</span>
                    <span className="text-xs font-mono text-gold-300/80">/mês</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-sm text-zinc-200">
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Exportações ilimitadas Full HD</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Múltiplas marcas e paletas</li>
                    <li className="flex items-center gap-2"><Check className="w-4 h-4 text-gold-400" /> Renderização prioritária</li>
                  </ul>
                </div>
                <div className="mt-8">
                  <HardwareButton href="/register?intent=creative&mode=saas&plan=unlimited" variant="gold" className="w-full">
                    Assinar Ilimitado
                  </HardwareButton>
                </div>
              </div>
            </HardwareChassisCard>
          </div>
        </section>

        {/* 5. FAQ */}
        <section className="pt-6 border-t border-zinc-800/70 grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { q: 'Preciso instalar algum software?', a: 'Não. Tudo roda direto no navegador com renderização em nuvem.' },
            { q: 'Posso atender clientes com o estúdio?', a: 'Sim! O plano Ilimitado permite gerenciar múltiplas marcas.' },
            { q: 'Tem fidelidade?', a: 'Nenhuma. Cancele sua assinatura quando quiser.' },
            { q: 'Funciona em qualquer computador?', a: 'Sim, todo o processamento pesado acontece nos nossos servidores.' },
          ].map((faq) => (
            <div key={faq.q} className="p-5 rounded-xl bg-[#0a0a0d]/90 border border-zinc-800/90 backdrop-blur-sm">
              <h3 className="text-sm sm:text-base font-bold text-white">{faq.q}</h3>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1.5">{faq.a}</p>
            </div>
          ))}
        </section>
      </div>
    </HardwareShell>
  );
}
