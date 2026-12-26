import {
  ArrowRight,
  Calendar,
  Crown,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { HardwareButton } from '@/components/landing/HardwareUI';
import { VslCinemaPlayer } from '@/components/landing/VslCinemaPlayer';
import { GoldMetallicText, HardwareShell } from '@/components/landing/HardwareShell';
import { SpotlightGlassCard } from '@/components/landing/SpotlightGlassCard';
import { AnimatedCounter, MotionReveal } from '@/components/landing/MotionReveal';
import { InteractiveFaq } from '@/components/landing/InteractiveFaq';
import { AgencyScaleSelector } from '@/components/landing/AgencyScaleSelector';
import { AGENCY_PLANS, formatCentsBRL } from '@/src/config/plans';

export default function AgenciaPage() {
  return (
    <HardwareShell>
      <div className="space-y-16 sm:space-y-20">
        {/* 1. SPLIT HERO FUTURISTA */}
        <section>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <MotionReveal className="lg:col-span-6 space-y-5 text-left">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-gold-400">
                <span className="w-2 h-2 rounded-full bg-gold-400 shadow-[0_0_10px_rgba(212,175,55,0.9)] animate-pulse" />
                <span>Agência cinematográfica</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.06]">
                Vídeos profissionais para sua empresa aumentar{' '}
                <GoldMetallicText>retenção, engajamento e vendas</GoldMetallicText>
              </h1>

              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
                Você preenche suas preferências, agenda as datas de entrega e recebe seus vídeos finalizados com qualidade de estúdio — a partir de{' '}
                <strong className="text-zinc-100">{formatCentsBRL(AGENCY_PLANS[0].priceCents)}/mês</strong>.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <HardwareButton href="#planos-agencia" variant="gold" className="cta-shimmer">
                  <span>Simular Minha Escala</span>
                  <ArrowRight className="w-4 h-4" />
                </HardwareButton>
                <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Sem fidelidade • Prazo agendado
                </span>
              </div>

              {/* Métricas animadas */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10">
                <div>
                  <p className="text-xl sm:text-2xl font-mono font-black text-gold-400">
                    <AnimatedCounter target={120} suffix="+" />
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Vídeos/mês no Ultra
                  </p>
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-mono font-black text-white">
                    R$ 66,67
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Menor custo/vídeo
                  </p>
                </div>
                <div>
                  <p className="text-xl sm:text-2xl font-mono font-black text-gold-400">
                    <AnimatedCounter target={100} suffix="%" />
                  </p>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Entrega agendada
                  </p>
                </div>
              </div>
            </MotionReveal>

            <MotionReveal delay={0.14} className="lg:col-span-6">
              <VslCinemaPlayer
                src="/videos/hero/vsl-agencia.mp4"
                title="VSL // AGÊNCIA VÍDEO TURBO"
                aspect="16:9"
                fallbackTag="MICRO-VSL // AGÊNCIA"
                fallbackHeadline="Vídeos prontos todo mês para sua empresa vender todos os dias."
              />
            </MotionReveal>
          </div>
        </section>

        {/* 2. SIMULADOR INTERATIVO + 5 PLANOS DE AGÊNCIA */}
        <MotionReveal>
          <section id="planos-agencia" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold-400">
                  PLANOS DE RECORRÊNCIA // OPERAÇÃO DE VOLUME
                </span>
                <h2 className="text-2xl sm:text-4xl font-bold text-white mt-1">
                  Escolha sua <GoldMetallicText>escala mensal</GoldMetallicText>
                </h2>
              </div>
              <p className="font-mono text-[11px] text-zinc-400">
                Produção mensal contínua • Sem fidelidade
              </p>
            </div>

            <AgencyScaleSelector />
          </section>
        </MotionReveal>

        {/* 3. BENEFÍCIOS EM GLASS SPOTLIGHT */}
        <MotionReveal>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { icon: Calendar, code: '01', title: 'Entrega Agendada', desc: 'Defina as datas do mês e receba no prazo combinado.' },
              { icon: TrendingUp, code: '02', title: 'Foco em Conversão', desc: 'Roteiros e ritmo feitos para vender em anúncios.' },
              { icon: Crown, code: '03', title: 'Identidade da Marca', desc: 'Cores, fontes e posicionamento exclusivos.' },
              { icon: ShieldCheck, code: '04', title: 'Zero Burocracia', desc: 'Sem vínculo CLT; ajuste ou cancele quando quiser.' },
            ].map((b) => (
              <SpotlightGlassCard key={b.code} accent="silver" className="p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] text-gold-400">MOD_{b.code}</span>
                  <b.icon className="w-4 h-4 text-zinc-200" />
                </div>
                <h3 className="text-sm font-bold text-white">{b.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{b.desc}</p>
              </SpotlightGlassCard>
            ))}
          </section>
        </MotionReveal>

        {/* 4. FAQ INTERATIVO */}
        <MotionReveal>
          <InteractiveFaq
            items={[
              {
                q: 'Como envio as preferências do meu vídeo?',
                a: 'Logo após ativar o plano, você preenche um formulário rápido com objetivo, referências e agenda as datas exatas de entrega do mês.',
              },
              {
                q: 'Como funciona a entrega dos vídeos todo mês?',
                a: 'Você recebe a quantidade de vídeos do seu plano conforme as datas que agendar no mês. Caso precise de vídeos extras pontuais, pode contratar pacotes avulsos a qualquer momento.',
              },
              {
                q: 'Existe multa de cancelamento?',
                a: 'Não. A recorrência é mensal, sem fidelidade engessada, e você pode fazer upgrade ou cancelar quando quiser.',
              },
            ]}
          />
        </MotionReveal>
      </div>
    </HardwareShell>
  );
}
