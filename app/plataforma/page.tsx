import {
  ArrowRight,
  Check,
  Palette,
  Sliders,
  Volume2,
  Zap,
} from 'lucide-react';
import { HardwareButton } from '@/components/landing/HardwareUI';
import { VslCinemaPlayer } from '@/components/landing/VslCinemaPlayer';
import { GoldMetallicText, HardwareShell } from '@/components/landing/HardwareShell';
import { SpotlightGlassCard } from '@/components/landing/SpotlightGlassCard';
import { AnimatedCounter, MotionReveal } from '@/components/landing/MotionReveal';
import { InteractiveFaq } from '@/components/landing/InteractiveFaq';
import { SAAS_PLANS, formatCentsBRL } from '@/src/config/plans';

export default function PlataformaPage() {
  return (
    <HardwareShell>
      <div className="space-y-16 sm:space-y-20">
        {/* 1. SPLIT HERO FUTURISTA */}
        <section>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <MotionReveal className="lg:col-span-6 space-y-5 text-left">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-300">
                <span className="w-2 h-2 rounded-full bg-gold-400 shadow-[0_0_10px_rgba(212,175,55,0.9)] animate-pulse" />
                <span>PLATAFORMA VÍDEO TURBO // ASSINATURA SAAS</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.06]">
                Controle total para criar vídeos{' '}
                <GoldMetallicText>em tempo real</GoldMetallicText>
              </h1>

              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
                Edite modelos, fontes, personagens, efeitos e legendas manualmente direto no navegador — com renderização em nuvem a partir de{' '}
                <strong className="text-zinc-100">{formatCentsBRL(SAAS_PLANS[0].priceCents)}/mês</strong>.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <HardwareButton href="#planos-saas" variant="gold" className="cta-shimmer">
                  <span>Ver Planos do Estúdio</span>
                  <ArrowRight className="w-4 h-4" />
                </HardwareButton>
                <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  100% Online • Sem instalar nada
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10">
                <div>
                  <p className="text-xl sm:text-2xl font-mono font-black text-gold-400">
                    <AnimatedCounter target={33} suffix="+" />
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Estilos visuais
                  </p>
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-mono font-black text-white">
                    <AnimatedCounter target={1080} suffix="p" />
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Render em nuvem
                  </p>
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-mono font-black text-gold-400">
                    API
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    No plano Diamante
                  </p>
                </div>
              </div>
            </MotionReveal>

            <MotionReveal delay={0.14} className="lg:col-span-6">
              <VslCinemaPlayer
                src="/videos/hero/vsl-plataforma.mp4"
                title="VSL // ESTÚDIO VÍDEO TURBO"
                aspect="16:9"
                fallbackTag="MICRO-VSL // PLATAFORMA"
                fallbackHeadline="Controle total para criar vídeos em tempo real no navegador."
              />
            </MotionReveal>
          </div>
        </section>

        {/* 2. PLANOS SAAS (PRATA, OURO, DIAMANTE) */}
        <MotionReveal>
          <section id="planos-saas" className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold-400">
                  ASSINATURA SAAS // AUTOATENDIMENTO
                </span>
                <h2 className="text-2xl sm:text-4xl font-bold text-white mt-1">
                  Planos para criar <GoldMetallicText>sem limites</GoldMetallicText>
                </h2>
              </div>
              <p className="font-mono text-[11px] text-zinc-400">
                Substitua 4 ferramentas caras (R$ 600+/mês) por 1 estúdio
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {SAAS_PLANS.map((plan) => (
                <SpotlightGlassCard
                  key={plan.id}
                  beam={Boolean(plan.highlighted)}
                  accent={plan.highlighted ? 'gold' : 'silver'}
                  className="p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 min-h-[22px]">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                        SAAS // {plan.name.toUpperCase()}
                      </span>
                      {plan.badge && (
                        <span
                          className={`font-mono text-[9px] uppercase font-bold px-2.5 py-0.5 rounded-md ${
                            plan.highlighted
                              ? 'bg-gold-500 text-black'
                              : 'bg-white/10 text-gold-300 border border-gold-500/35'
                          }`}
                        >
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <h3 className="text-xl font-bold text-white mt-2">{plan.name}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{plan.tagline}</p>

                    <div className="mt-5 pt-4 border-t border-white/10 flex items-baseline gap-1">
                      <span
                        className={`text-3xl font-mono font-black ${
                          plan.highlighted ? 'text-gold-400' : 'text-white'
                        }`}
                      >
                        {formatCentsBRL(plan.priceCents)}
                      </span>
                      <span className="text-xs font-mono text-zinc-500">/mês</span>
                    </div>

                    <ul className="mt-5 space-y-2.5 text-xs sm:text-sm text-zinc-300">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-gold-400 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-7 pt-4 border-t border-white/10">
                    <HardwareButton
                      href={plan.registerQuery}
                      variant={plan.highlighted ? 'gold' : 'silver'}
                      className={`w-full !py-3 !text-xs ${plan.highlighted ? 'cta-shimmer' : ''}`}
                    >
                      {plan.ctaLabel}
                    </HardwareButton>
                  </div>
                </SpotlightGlassCard>
              ))}
            </div>
          </section>
        </MotionReveal>

        {/* 3. BENTO GLASS DE RECURSOS */}
        <MotionReveal>
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SpotlightGlassCard accent="gold" className="md:col-span-2 p-6 space-y-2.5">
              <Sliders className="w-5 h-5 text-gold-400" />
              <h3 className="text-lg font-bold text-white">Edição Granular em Tempo Real</h3>
              <p className="text-sm text-zinc-400 max-w-xl leading-relaxed">
                Ajuste textos, fontes, paletas, cenas, personagens e animações com prévia imediata no navegador — sem precisar instalar nenhum software pesado.
              </p>
            </SpotlightGlassCard>

            <SpotlightGlassCard accent="silver" className="p-6 space-y-2.5">
              <Volume2 className="w-5 h-5 text-zinc-200" />
              <h3 className="text-lg font-bold text-white">Voz Neural &amp; SFX</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Narração em português sincronizada automaticamente com legendas dinâmicas e trilha.
              </p>
            </SpotlightGlassCard>

            <SpotlightGlassCard accent="silver" className="p-6 space-y-2.5">
              <Palette className="w-5 h-5 text-zinc-200" />
              <h3 className="text-lg font-bold text-white">33+ Estilos &amp; Elenco</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Biblioteca pronta para adaptar a qualquer nicho ou marca em poucos cliques.
              </p>
            </SpotlightGlassCard>

            <SpotlightGlassCard accent="gold" className="md:col-span-2 p-6 space-y-2.5">
              <Zap className="w-5 h-5 text-gold-400" />
              <h3 className="text-lg font-bold text-white">Multi-Formato Nativo + API Externa</h3>
              <p className="text-sm text-zinc-300 max-w-xl leading-relaxed">
                Exporte em 9:16 (Reels/TikTok), 16:9 (YouTube) ou 1:1 com renderização prioritária em nuvem — e automatize via API Key + Webhooks no plano Diamante.
              </p>
            </SpotlightGlassCard>
          </section>
        </MotionReveal>

        {/* 4. FAQ INTERATIVO */}
        <MotionReveal>
          <InteractiveFaq
            items={[
              {
                q: 'Preciso instalar algum software no computador?',
                a: 'Não. Todo o estúdio roda direto no navegador e a renderização pesada acontece nos nossos servidores em nuvem.',
              },
              {
                q: 'Qual a diferença do plano Diamante?',
                a: 'O Diamante entrega máxima prioridade na fila de render, acesso à API externa com API Key, webhooks de saída em tempo real e maior concorrência de jobs.',
              },
              {
                q: 'Posso fazer upgrade ou cancelar quando quiser?',
                a: 'Sim. A assinatura é mensal, sem fidelidade, com upgrade instantâneo dentro do painel.',
              },
            ]}
          />
        </MotionReveal>
      </div>
    </HardwareShell>
  );
}
