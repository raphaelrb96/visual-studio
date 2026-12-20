'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Zap,
  Sliders,
  Crown,
  Gift,
  Smile,
  Clock,
  ShieldCheck,
  Wand2,
  Palette,
} from 'lucide-react';

type UsageType = 'corporate' | 'creative' | 'personal' | null;
type CorporateMode = 'dfy' | 'auto' | 'granular' | null;
type PersonalMode = 'celebration' | 'fun' | null;

export function InteractiveOnboarding() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [usageType, setUsageType] = useState<UsageType>(null);
  const [corporateMode, setCorporateMode] = useState<CorporateMode>(null);
  const [personalMode, setPersonalMode] = useState<PersonalMode>(null);

  const handleSelectUsage = (type: UsageType) => {
    setUsageType(type);
    setCorporateMode(null);
    setPersonalMode(null);
    if (type === 'creative') {
      setStep(3);
    } else {
      setStep(2);
    }
  };

  const handleSelectCorporateMode = (mode: CorporateMode) => {
    setCorporateMode(mode);
    setStep(3);
  };

  const handleSelectPersonalMode = (mode: PersonalMode) => {
    setPersonalMode(mode);
    setStep(3);
  };

  const handleBack = () => {
    if (step === 3 && usageType === 'creative') {
      setStep(1);
    } else if (step === 3) {
      setStep(2);
    } else if (step === 2) {
      setStep(1);
    }
  };

  const getRegisterHref = () => {
    if (usageType === 'corporate') {
      return `/register?intent=corporate&mode=${corporateMode || 'dfy'}`;
    }
    if (usageType === 'creative') {
      return `/register?intent=creative&mode=studio`;
    }
    return `/register?intent=personal&mode=${personalMode || 'celebration'}`;
  };

  return (
    <div className="w-full max-w-5xl mx-auto">
      {/* Barra de Progresso */}
      <div className="flex items-center justify-center gap-3 mb-8">
        {[1, 2, 3].map((item) => (
          <div key={item} className="flex items-center gap-2">
            <div
              className={`h-2 rounded-full transition-all duration-300 ${
                step === item
                  ? 'w-10 bg-gradient-to-r from-gold-500 to-gold-300 shadow-sm shadow-gold-500/50'
                  : step > item
                  ? 'w-6 bg-gold-500/60'
                  : 'w-6 bg-zinc-800'
              }`}
            />
          </div>
        ))}
        <span className="text-xs font-semibold text-zinc-400 ml-2">
          Etapa {step} de 3
        </span>
      </div>

      {/* ETAPA 1: Headline + Gancho Curto + 3 Botões */}
      {step === 1 && (
        <div className="text-center animate-in fade-in slide-in-from-bottom-3 duration-300">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-gradient-to-r from-gold-500/15 via-gold-400/10 to-gold-500/15 border border-gold-500/30 text-gold-300 text-xs sm:text-sm font-semibold mb-6 backdrop-blur-md">
            <Sparkles className="w-4 h-4 text-gold-400" />
            <span>Resultado Imediato • Qualidade de Estúdio</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.12] max-w-4xl mx-auto">
            Seus vídeos prontos com{' '}
            <span className="bg-gradient-to-r from-gold-400 via-gold-200 to-gold-400 bg-clip-text text-transparent">
              qualidade de estúdio
            </span>
            , em minutos.
          </h1>

          <p className="mt-4 text-base sm:text-xl text-zinc-300 max-w-xl mx-auto font-medium">
            Escolha como você quer começar:
          </p>

          <div className="mt-9 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 text-left">
            {/* Botão 1: Corporativo / Empresarial */}
            <button
              type="button"
              onClick={() => handleSelectUsage('corporate')}
              className="group relative p-6 sm:p-7 rounded-3xl bg-zinc-900/80 hover:bg-zinc-900 border border-zinc-800 hover:border-gold-500/60 transition-all duration-200 hover:-translate-y-1 shadow-xl hover:shadow-gold-500/10 text-left cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                  <Briefcase className="w-6 h-6 text-gold-400" />
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-white mb-2 flex items-center justify-between gap-2">
                  <span>Uso Corporativo &amp; Empresarial</span>
                  <ArrowRight className="w-5 h-5 text-gold-400 opacity-70 group-hover:opacity-100 group-hover:translate-x-1 transition-all shrink-0" />
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Quero contratar para minha empresa — vídeos prontos para vender, anunciar e escalar minha marca.
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-gold-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Solução para Empresas</span>
              </div>
            </button>

            {/* Botão 2: Uso Criativo Livre */}
            <button
              type="button"
              onClick={() => handleSelectUsage('creative')}
              className="group relative p-6 sm:p-7 rounded-3xl bg-zinc-900/80 hover:bg-zinc-900 border border-zinc-800 hover:border-sky-500/60 transition-all duration-200 hover:-translate-y-1 shadow-xl hover:shadow-sky-500/10 text-left cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                  <Palette className="w-6 h-6 text-sky-400" />
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-white mb-2 flex items-center justify-between gap-2">
                  <span>Uso Criativo Livre</span>
                  <ArrowRight className="w-5 h-5 text-sky-400 opacity-70 group-hover:opacity-100 group-hover:translate-x-1 transition-all shrink-0" />
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Quero criar meus próprios vídeos usando a plataforma e o estúdio completo com total liberdade.
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-sky-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Acesso ao Estúdio</span>
              </div>
            </button>

            {/* Botão 3: Uso Pessoal */}
            <button
              type="button"
              onClick={() => handleSelectUsage('personal')}
              className="group relative p-6 sm:p-7 rounded-3xl bg-zinc-900/80 hover:bg-zinc-900 border border-zinc-800 hover:border-emerald-500/60 transition-all duration-200 hover:-translate-y-1 shadow-xl hover:shadow-emerald-500/10 text-left cursor-pointer flex flex-col justify-between"
            >
              <div>
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                  <Gift className="w-6 h-6 text-emerald-400" />
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-white mb-2 flex items-center justify-between gap-2">
                  <span>Uso Pessoal</span>
                  <ArrowRight className="w-5 h-5 text-emerald-400 opacity-70 group-hover:opacity-100 group-hover:translate-x-1 transition-all shrink-0" />
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Quero um pacote de vídeos prontos para família, amigos, aniversário, personagens mandando homenagens, etc.
                </p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Pronto para Compartilhar</span>
              </div>
            </button>
          </div>
        </div>
      )}

      {/* ETAPA 2: Qualificação de Perfil */}
      {step === 2 && usageType === 'corporate' && (
        <div className="animate-in fade-in slide-in-from-right-4 duration-300">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white mb-6 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>

          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-4xl font-black text-white">
              Como você prefere receber seus vídeos?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-zinc-400">
              Escolha o formato ideal para a sua empresa.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
            <button
              type="button"
              onClick={() => handleSelectCorporateMode('dfy')}
              className="group p-6 rounded-3xl bg-gradient-to-b from-gold-500/10 to-zinc-900/90 border border-gold-500/40 hover:border-gold-400 transition-all hover:-translate-y-1 text-left cursor-pointer"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="w-11 h-11 rounded-2xl bg-gold-500/20 flex items-center justify-center">
                  <Crown className="w-5 h-5 text-gold-400" />
                </div>
                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-gold-500 text-black">
                  Mais Procurado
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-white mb-2">
                Tudo Pronto na Mão
              </h3>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Você envia a ideia ou o link do seu produto e recebe os vídeos finalizados, prontos para postar e anunciar.
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleSelectCorporateMode('auto')}
              className="group p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 hover:border-gold-500/60 transition-all hover:-translate-y-1 text-left cursor-pointer"
            >
              <div className="w-11 h-11 rounded-2xl bg-zinc-800 flex items-center justify-center mb-4">
                <Zap className="w-5 h-5 text-gold-400" />
              </div>
              <h3 className="text-lg font-extrabold text-white mb-2">
                Piloto Automático
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                Escolha um modelo pronto, insira sua mensagem e gere vídeos profissionais em poucos cliques.
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleSelectCorporateMode('granular')}
              className="group p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 hover:border-gold-500/60 transition-all hover:-translate-y-1 text-left cursor-pointer"
            >
              <div className="w-11 h-11 rounded-2xl bg-zinc-800 flex items-center justify-center mb-4">
                <Sliders className="w-5 h-5 text-gold-400" />
              </div>
              <h3 className="text-lg font-extrabold text-white mb-2">
                Controle Total (Pro)
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
                Acesso completo para personalizar cenas, efeitos, personagens, legendas e múltiplas marcas.
              </p>
            </button>
          </div>
        </div>
      )}

      {step === 2 && usageType === 'personal' && (
        <div className="animate-in fade-in slide-in-from-right-4 duration-300">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white mb-6 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>

          <div className="text-center mb-8">
            <h2 className="text-2xl sm:text-4xl font-black text-white">
              Qual pacote de vídeo você procura?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-zinc-400">
              Escolha a opção ideal para surpreender quem você gosta.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 text-left max-w-3xl mx-auto">
            <button
              type="button"
              onClick={() => handleSelectPersonalMode('celebration')}
              className="group p-6 sm:p-8 rounded-3xl bg-zinc-900/80 border border-zinc-800 hover:border-emerald-500/60 transition-all hover:-translate-y-1 text-left cursor-pointer"
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 flex items-center justify-center mb-4">
                <Gift className="w-6 h-6 text-emerald-400" />
              </div>
              <h3 className="text-xl font-extrabold text-white mb-2">
                Homenagens &amp; Datas Especiais
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Personagens mandando parabéns, vídeos de aniversário, datas comemorativas e surpresas emocionantes para família e amigos.
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleSelectPersonalMode('fun')}
              className="group p-6 sm:p-8 rounded-3xl bg-zinc-900/80 border border-zinc-800 hover:border-emerald-500/60 transition-all hover:-translate-y-1 text-left cursor-pointer"
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 flex items-center justify-center mb-4">
                <Smile className="w-6 h-6 text-emerald-400" />
              </div>
              <h3 className="text-xl font-extrabold text-white mb-2">
                Vídeos Divertidos &amp; Entretenimento
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Pacotes criativos e divertidos com personagens e mensagens personalizadas para compartilhar no WhatsApp.
              </p>
            </button>
          </div>
        </div>
      )}

      {/* ETAPA 3: Oferta Personalizada & Conversão */}
      {step === 3 && (
        <div className="animate-in fade-in zoom-in-95 duration-300 max-w-2xl mx-auto">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-white mb-6 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Alterar escolha
          </button>

          <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-b from-zinc-900 to-[#0a0a0a] border border-gold-500/40 shadow-2xl shadow-gold-500/10 text-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-gold-500/15 border border-gold-500/30 text-gold-300 text-xs font-bold mb-5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Solução Ideal Selecionada</span>
            </div>

            {usageType === 'corporate' && corporateMode === 'dfy' && (
              <>
                <h2 className="text-2xl sm:text-4xl font-black text-white leading-tight">
                  Seu Estúdio Dedicado:{' '}
                  <span className="text-gold-400">Vídeos Prontos na Mão</span>
                </h2>
                <p className="mt-4 text-sm sm:text-base text-zinc-300 leading-relaxed">
                  Receba vídeos profissionais prontos para rodar anúncios e atrair clientes todos os dias, com entrega rápida e qualidade de estúdio.
                </p>
              </>
            )}

            {usageType === 'corporate' && corporateMode !== 'dfy' && (
              <>
                <h2 className="text-2xl sm:text-4xl font-black text-white leading-tight">
                  Seu Estúdio{' '}
                  <span className="text-gold-400">
                    {corporateMode === 'auto' ? 'Piloto Automático' : 'Controle Total Pro'}
                  </span>{' '}
                  está pronto!
                </h2>
                <p className="mt-4 text-sm sm:text-base text-zinc-300 leading-relaxed">
                  Gere vídeos com qualidade de estúdio, voz em português, legendas dinâmicas e modelos prontos para escalar seus resultados.
                </p>
              </>
            )}

            {usageType === 'creative' && (
              <>
                <h2 className="text-2xl sm:text-4xl font-black text-white leading-tight">
                  Estúdio Completo:{' '}
                  <span className="text-sky-400">Liberdade Total para Criar</span>
                </h2>
                <p className="mt-4 text-sm sm:text-base text-zinc-300 leading-relaxed">
                  Acesse a plataforma completa com personagens, cenários, efeitos, textos animados e renderização em alta definição para dar vida às suas ideias.
                </p>
              </>
            )}

            {usageType === 'personal' && (
              <>
                <h2 className="text-2xl sm:text-4xl font-black text-white leading-tight">
                  Seu pacote especial pronto em{' '}
                  <span className="text-emerald-400">menos de 2 minutos</span>
                </h2>
                <p className="mt-4 text-sm sm:text-base text-zinc-300 leading-relaxed">
                  Escolha o tema, informe o nome e a mensagem. Receba o vídeo completo com voz, música e personagens pronto para enviar no WhatsApp.
                </p>
              </>
            )}

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                href={getRegisterHref()}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-gold-600 via-gold-500 to-gold-500 hover:from-gold-500 hover:to-gold-400 text-black font-extrabold text-base flex items-center justify-center gap-2.5 shadow-xl shadow-gold-600/30 transition-all hover:scale-[1.02]"
              >
                <Wand2 className="w-5 h-5" />
                <span>
                  {usageType === 'corporate' && corporateMode === 'dfy'
                    ? 'Solicitar Meu Primeiro Vídeo Pronto'
                    : 'Começar Agora Grátis'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-400">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-gold-400" />
                Pronto em minutos
              </span>
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-gold-400" />
                Sem cartão para testar
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
