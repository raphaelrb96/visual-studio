'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  ArrowRight,
  ArrowLeft,
  Sliders,
  Crown,
  Gift,
  Palette,
} from 'lucide-react';
import { GoldMetallicText } from './HardwareShell';
import { VslCinemaPlayer } from './VslCinemaPlayer';
import { SpotlightGlassCard } from './SpotlightGlassCard';
import { MotionReveal } from './MotionReveal';

export function InteractiveOnboarding() {
  const [step, setStep] = useState<1 | 2>(1);

  return (
    <div className="w-full max-w-6xl mx-auto">
      {/* ETAPA 1: SPLIT HERO FUTURISTA */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Coluna Esquerda: Copy + 3 Cards Glassmórficos com Spotlight */}
          <MotionReveal className="lg:col-span-6 space-y-6 text-left">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-gold-400 mb-3">
                <span className="w-2 h-2 rounded-full bg-gold-400 shadow-[0_0_10px_rgba(212,175,55,0.9)] animate-pulse" />
                <span>ESTÚDIO DE PRODUÇÃO // VÍDEO TURBO</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.06]">
                Seus vídeos prontos com{' '}
                <GoldMetallicText>qualidade de estúdio</GoldMetallicText>, em minutos.
              </h1>

              <p className="mt-4 text-xs sm:text-sm text-zinc-400 font-mono uppercase tracking-[0.16em]">
                Escolha como você quer começar:
              </p>
            </div>

            <div className="space-y-3">
              {/* Opção 1: Corporativo / Empresarial */}
              <button
                type="button"
                onClick={() => setStep(2)}
                className="group w-full text-left cursor-pointer block"
              >
                <SpotlightGlassCard accent="gold" className="p-4 transition-transform duration-300 group-hover:-translate-y-0.5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-400/35 flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(212,175,55,0.2)]">
                        <Briefcase className="w-5 h-5 text-gold-400" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-white">
                          Uso Corporativo &amp; Empresarial
                        </h2>
                        <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                          Vídeos prontos para vender, anunciar e escalar sua empresa.
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-gold-400 shrink-0 group-hover:translate-x-1 transition-transform" />
                  </div>
                </SpotlightGlassCard>
              </button>

              {/* Opção 2: Uso Criativo Livre -> /plataforma */}
              <Link href="/plataforma" className="group w-full text-left block">
                <SpotlightGlassCard accent="silver" className="p-4 transition-transform duration-300 group-hover:-translate-y-0.5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/15 flex items-center justify-center shrink-0">
                        <Palette className="w-5 h-5 text-zinc-200" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-white">
                          Uso Criativo Livre
                        </h2>
                        <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                          Crie seus próprios vídeos usando o estúdio completo na plataforma.
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-zinc-300 shrink-0 group-hover:translate-x-1 transition-transform" />
                  </div>
                </SpotlightGlassCard>
              </Link>

              {/* Opção 3: Uso Pessoal / Avulso -> /pessoal */}
              <Link href="/pessoal" className="group w-full text-left block">
                <SpotlightGlassCard accent="gold" className="p-4 transition-transform duration-300 group-hover:-translate-y-0.5">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-400/35 flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(212,175,55,0.2)]">
                        <Gift className="w-5 h-5 text-gold-400" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-white">
                          Uso Pessoal &amp; Pacote Único
                        </h2>
                        <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                          Pacote avulso sem mensalidade para homenagens, personagens ou projetos pontuais.
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-gold-400 shrink-0 group-hover:translate-x-1 transition-transform" />
                  </div>
                </SpotlightGlassCard>
              </Link>
            </div>
          </MotionReveal>

          {/* Coluna Direita: Player Holográfico da VSL */}
          <MotionReveal delay={0.14} className="lg:col-span-6">
            <VslCinemaPlayer
              src="/videos/hero/vsl-home.mp4"
              title="VSL // VÍDEO TURBO"
              aspect="16:9"
              fallbackTag="MICRO-VSL // APRESENTAÇÃO"
              fallbackHeadline="Vídeos profissionais em poucos cliques para qualquer ocasião."
            />
          </MotionReveal>
        </div>
      )}

      {/* ETAPA 2: Qualificação Corporativa com Glassmorphism + Border Beam */}
      {step === 2 && (
        <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-right-3 duration-300">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-zinc-400 hover:text-gold-400 mb-6 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>

          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-4xl font-bold text-white">
              Como você prefere receber{' '}
              <GoldMetallicText>seus vídeos</GoldMetallicText>?
            </h2>
            <p className="mt-2 font-mono text-xs uppercase tracking-[0.16em] text-zinc-400">
              Selecione o módulo corporativo ideal
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
            <Link href="/agencia" className="group block hover:-translate-y-1 transition-transform duration-300">
              <SpotlightGlassCard beam accent="gold" className="p-7 h-full flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-400">
                      AGÊNCIA // RECORRENTE
                    </span>
                    <Crown className="w-5 h-5 text-gold-400" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-3">
                    Tudo pronto na mão
                  </h3>
                  <p className="text-sm text-zinc-300 leading-relaxed">
                    Você preenche o formulário de preferência para que o vídeo saia do jeito que você deseja, agenda uma data e um prazo para receber esse vídeo e a gente te entrega ele pronto.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-gold-500/20 flex items-center justify-between font-mono text-xs uppercase tracking-wider text-gold-400 font-bold">
                  <span>Contratar agência</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </SpotlightGlassCard>
            </Link>

            <Link href="/plataforma" className="group block hover:-translate-y-1 transition-transform duration-300">
              <SpotlightGlassCard accent="silver" className="p-7 h-full flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-400">
                      PLATAFORMA // SAAS
                    </span>
                    <Sliders className="w-5 h-5 text-zinc-200" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-3">
                    Vídeos semi automáticos com IA
                  </h3>
                  <p className="text-sm text-zinc-300 leading-relaxed">
                    Acesso ao estúdio para criar vídeos com controle total nas suas mãos. Você pode editar os modelos, fontes, fazer todas as escolhas manualmente direto na nossa plataforma em tempo real e já recebe o resultado na hora.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between font-mono text-xs uppercase tracking-wider text-zinc-200 font-bold">
                  <span>Assinar assinatura da plataforma</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </SpotlightGlassCard>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
