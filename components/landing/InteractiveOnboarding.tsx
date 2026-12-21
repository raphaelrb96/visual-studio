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
import { HardwareFrame, HardwareChassisCard } from './HardwareUI';
import { GoldMetallicText } from './HardwareShell';
import { VslCinemaPlayer } from './VslCinemaPlayer';

export function InteractiveOnboarding() {
  const [step, setStep] = useState<1 | 2>(1);

  return (
    <HardwareFrame className="w-full max-w-6xl mx-auto p-6 sm:p-10 shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
      {/* ETAPA 1: SPLIT HERO (ESQUERDA: COPY + 3 BOTÕES COMPACTOS | DIREITA: MICRO-VSL) */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center animate-in fade-in slide-in-from-bottom-2 duration-300">
          {/* Coluna Esquerda: Headline + 3 Botões Compactos */}
          <div className="lg:col-span-6 space-y-6 text-left">
            <div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.08]">
                Seus vídeos prontos com{' '}
                <GoldMetallicText>qualidade de estúdio</GoldMetallicText>, em minutos.
              </h1>

              <p className="mt-3 text-xs sm:text-sm text-zinc-400 font-mono uppercase tracking-[0.16em]">
                Escolha como você quer começar:
              </p>
            </div>

            <div className="space-y-3">
              {/* Botão 1: Corporativo / Empresarial */}
              <button
                type="button"
                onClick={() => setStep(2)}
                className="group w-full p-4 rounded-xl bg-[#0d0d10] hover:bg-[#141418] border border-gold-500/45 hover:border-gold-400 transition-all text-left cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0 mt-0.5">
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
              </button>

              {/* Botão 2: Uso Criativo Livre -> /plataforma */}
              <Link
                href="/plataforma"
                className="group w-full p-4 rounded-xl bg-[#0d0d10] hover:bg-[#141418] border border-zinc-800 hover:border-zinc-500 transition-all text-left flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-zinc-800/80 border border-zinc-700 flex items-center justify-center shrink-0 mt-0.5">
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
              </Link>

              {/* Botão 3: Uso Pessoal -> /pessoal */}
              <Link
                href="/pessoal"
                className="group w-full p-4 rounded-xl bg-[#0d0d10] hover:bg-[#141418] border border-gold-500/45 hover:border-gold-400 transition-all text-left flex items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0 mt-0.5">
                    <Gift className="w-5 h-5 text-gold-400" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white">
                      Uso Pessoal
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                      Pacote único para família, amigos, aniversário e personagens.
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-gold-400 shrink-0 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>

          {/* Coluna Direita: Micro-VSL Exclusiva */}
          <div className="lg:col-span-6">
            <VslCinemaPlayer
              src="/videos/hero/vsl-home.mp4"
              title="VSL // VÍDEO TURBO"
              aspect="16:9"
              fallbackTag="MICRO-VSL // APRESENTAÇÃO"
              fallbackHeadline="Vídeos profissionais em poucos cliques para qualquer ocasião."
            />
          </div>
        </div>
      )}

      {/* ETAPA 2: Qualificação Corporativa */}
      {step === 2 && (
        <div className="animate-in fade-in slide-in-from-right-3 duration-300 max-w-4xl mx-auto">
          <button
            type="button"
            onClick={() => setStep(1)}
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-zinc-400 hover:text-gold-400 mb-6 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>

          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-4xl font-bold text-white">
              Como você prefere receber{' '}
              <GoldMetallicText>seus vídeos</GoldMetallicText>?
            </h2>
            <p className="mt-2 font-mono text-xs uppercase tracking-[0.16em] text-zinc-400">
              Selecione o módulo corporativo
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-left">
            <Link
              href="/agencia"
              className="group hover:-translate-y-1 transition-transform block"
            >
              <HardwareChassisCard variant="gold" className="h-full">
                <div className="flex flex-col justify-between h-full">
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
                </div>
              </HardwareChassisCard>
            </Link>

            <Link
              href="/plataforma"
              className="group hover:-translate-y-1 transition-transform block"
            >
              <HardwareChassisCard variant="silver" className="h-full">
                <div className="flex flex-col justify-between h-full">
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
                  <div className="mt-6 pt-4 border-t border-zinc-700/60 flex items-center justify-between font-mono text-xs uppercase tracking-wider text-zinc-200 font-bold">
                    <span>Assinar assinatura da plataforma</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </HardwareChassisCard>
            </Link>
          </div>
        </div>
      )}
    </HardwareFrame>
  );
}
