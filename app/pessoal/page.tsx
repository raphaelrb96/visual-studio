import {
  ArrowRight,
  Check,
  Gift,
  Heart,
  Share2,
  Smile,
} from 'lucide-react';
import { HardwareButton } from '@/components/landing/HardwareUI';
import { VslCinemaPlayer } from '@/components/landing/VslCinemaPlayer';
import { GoldMetallicText, HardwareShell } from '@/components/landing/HardwareShell';
import { SpotlightGlassCard } from '@/components/landing/SpotlightGlassCard';
import { MotionReveal } from '@/components/landing/MotionReveal';
import { InteractiveFaq } from '@/components/landing/InteractiveFaq';
import { PACK_PLANS, formatCentsBRL } from '@/src/config/plans';

export default function PessoalPage() {
  return (
    <HardwareShell>
      <div className="space-y-16 sm:space-y-20">
        {/* 1. SPLIT HERO FUTURISTA */}
        <section>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <MotionReveal className="lg:col-span-7 space-y-5 text-left">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-gold-400">
                <span className="w-2 h-2 rounded-full bg-gold-400 shadow-[0_0_10px_rgba(212,175,55,0.9)] animate-pulse" />
                <span>PACOTES AVULSOS // PAGAMENTO ÚNICO</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.06]">
                Um vídeo sob demanda,{' '}
                <GoldMetallicText>sem assinatura e sem compromisso</GoldMetallicText>
              </h1>

              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
                Seja uma homenagem especial com personagens para família e amigos ou um vídeo pontual para seu negócio — pagamento único, créditos que nunca expiram e entrega em alta definição.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <HardwareButton href="#pacotes-avulsos" variant="gold" className="cta-shimmer">
                  <Gift className="w-4 h-4" />
                  <span>Escolher Pacote Único</span>
                  <ArrowRight className="w-4 h-4" />
                </HardwareButton>
                <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Sem mensalidade • Créditos não expiram
                </span>
              </div>
            </MotionReveal>

            <MotionReveal delay={0.14} className="lg:col-span-5">
              <VslCinemaPlayer
                src="/videos/hero/vsl-pessoal.mp4"
                title="VSL // PACOTES AVULSOS"
                aspect="9:16"
                fallbackTag="MICRO-VSL // PACOTE ÚNICO"
                fallbackHeadline="Vídeos personalizados sob demanda sem nenhuma mensalidade."
              />
            </MotionReveal>
          </div>
        </section>

        {/* 2. PACOTES AVULSOS (FLASH, TURBO, COMBO) */}
        <MotionReveal>
          <section id="pacotes-avulsos" className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold-400">
                  PAGAMENTO ÚNICO // SEM RECORRÊNCIA
                </span>
                <h2 className="text-2xl sm:text-4xl font-bold text-white mt-1">
                  Escolha seu <GoldMetallicText>pacote avulso</GoldMetallicText>
                </h2>
              </div>
              <p className="font-mono text-[11px] text-zinc-400">
                Créditos avulsos (one-off) nunca expiram na sua conta
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {PACK_PLANS.map((plan) => (
                <SpotlightGlassCard
                  key={plan.id}
                  beam={Boolean(plan.highlighted)}
                  accent={plan.highlighted ? 'gold' : 'silver'}
                  className="p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 min-h-[22px]">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                        {plan.videosIncluded} {plan.videosIncluded === 1 ? 'VÍDEO' : 'VÍDEOS'}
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

                    <h3 className="text-xl font-bold text-white mt-2">Pacote {plan.name}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{plan.tagline}</p>

                    <div className="mt-5 pt-4 border-t border-white/10">
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`text-3xl font-mono font-black ${
                            plan.highlighted ? 'text-gold-400' : 'text-white'
                          }`}
                        >
                          {formatCentsBRL(plan.priceCents)}
                        </span>
                        <span className="text-xs font-mono text-zinc-500">único</span>
                      </div>
                      {plan.unitPriceCents && (
                        <p className="font-mono text-[11px] text-zinc-400 mt-1">
                          {formatCentsBRL(plan.unitPriceCents, true)} por vídeo
                        </p>
                      )}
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

        {/* 3. OCASIÕES */}
        <MotionReveal>
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { icon: Heart, title: 'Aniversários & Família', desc: 'Chame a pessoa pelo nome com música emocionante e mensagem exclusiva.' },
              { icon: Smile, title: 'Personagens & Temas', desc: 'Personagens animados mandando abraços, parabéns ou recados comerciais.' },
              { icon: Share2, title: 'Pronto para WhatsApp', desc: 'Baixe direto no celular em alta definição e compartilhe em segundos.' },
            ].map((item) => (
              <SpotlightGlassCard key={item.title} accent="silver" className="p-5 space-y-2.5">
                <item.icon className="w-5 h-5 text-gold-400" />
                <h3 className="text-sm font-bold text-white">{item.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{item.desc}</p>
              </SpotlightGlassCard>
            ))}
          </section>
        </MotionReveal>

        {/* 4. FAQ INTERATIVO */}
        <MotionReveal>
          <InteractiveFaq
            items={[
              {
                q: 'Vou pagar alguma mensalidade depois?',
                a: 'Nunca! Os pacotes Flash, Turbo e Combo são 100% pagamento único, sem nenhuma cobrança recorrente.',
              },
              {
                q: 'Os créditos do Combo expiram?',
                a: 'Não. Créditos avulsos (one-off) ficam salvos na sua conta sem data de validade para você usar quando quiser.',
              },
              {
                q: 'Posso usar para fins comerciais também?',
                a: 'Sim! Você pode usar seu pacote único tanto para homenagens pessoais quanto para divulgação pontual do seu negócio.',
              },
            ]}
          />
        </MotionReveal>
      </div>
    </HardwareShell>
  );
}
