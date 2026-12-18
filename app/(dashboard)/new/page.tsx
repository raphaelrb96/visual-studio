'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Clapperboard,
  Palette,
  Sparkles,
} from 'lucide-react';

interface CreationOption {
  title: string;
  description: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  featured?: boolean;
  eta: string;
}

const CREATION_OPTIONS: CreationOption[] = [
  {
    title: 'Criar e personalizar marca',
    description:
      'Configure o Brand Kit completo da sua marca com paleta de cores oficial (Brand Lock), tipografia, tom de voz, pronúncia TTS e gerencie suas mídias favoritas e mídias essenciais obrigatórias, que são injetadas automaticamente em todos os vídeos.',
    href: '/brands',
    icon: Building2,
    eta: '2 min',
  },
  {
    title: 'Planejar vídeo',
    description:
      'Inicie o fluxo obrigatório de planejamento: defina o briefing e a ideia central, configure a duração total e a velocidade das cenas, vincule a marca com suas mídias essenciais e anexos específicos, escolha estilo ou efeitos e gere o prompt enriquecido ou acione a execução via IA.',
    href: '/create',
    icon: Clapperboard,
    badge: 'Fluxo Principal',
    featured: true,
    eta: '3–5 min',
  },
  {
    title: 'Editor de Vídeo Manual',
    description:
      'Abra o editor NLE imersivo pós-planejamento com infinitas camadas, variáveis por elemento, biblioteca de mídia da conta, container de IA e logs de trabalho.',
    href: '/video-editor',
    icon: Sparkles,
    badge: 'NLE Pro',
    eta: 'Avançado',
  },
  {
    title: 'Configurar modelo visual',
    description:
      'Combine Temas & Estilos (Design System v4.0) com sequências ordenadas de Efeitos Visuais atômicos 360×640, slots criativos polimórficos e efeitos sonoros sincronizados para montar modelos reutilizáveis e escalar suas produções.',
    href: '/templates',
    icon: Palette,
    eta: '3 min',
  },
  {
    title: 'Guia de Instruções da Plataforma',
    description:
      'Novo por aqui? Aprenda em linguagem super simples como funcionam Marcas, Efeitos Visuais, Textos Animados, 27 Estilos, Modelos de Vídeo, IA e Editor de Vídeo com um testador interativo ao vivo.',
    href: '/guide',
    icon: BookOpen,
    badge: 'Aprenda Aqui',
    eta: '5 min',
  },
];

export default function OnboardingCreatePage() {
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#050505] text-zinc-100 px-6 py-10 sm:py-14">
      <div className="max-w-5xl mx-auto space-y-10">
        {/* Top Back Action */}
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-400 hover:text-zinc-100 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar para Dashboard</span>
          </Link>
          <span className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">
            Passo 1 de 2 • Escolha o fluxo
          </span>
        </div>

        {/* Onboarding Header */}
        <div className="text-center max-w-2xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0a0a0a] border border-gold-500/30 text-gold-400 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Central de Criação • VideoTurbo</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
            O que você deseja{' '}
            <span className="bg-gradient-to-r from-gold-400 via-gold-200 to-gold-500 bg-clip-text text-transparent">
              criar agora?
            </span>
          </h1>

          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            Selecione um ponto de partida abaixo. Você pode usar a marca selecionada na barra superior
            para pré-carregar identidade visual, voz e mídias automaticamente.
          </p>
        </div>

        {/* Onboarding Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {CREATION_OPTIONS.map((option) => {
            const Icon = option.icon;
            return (
              <Link
                key={option.title}
                href={option.href}
                className={`group relative rounded-2xl p-6 transition-all duration-200 flex flex-col justify-between gap-5 ${
                  option.featured
                    ? 'bg-[#0a0a0a] border border-gold-500/50 hover:border-gold-400 shadow-xl shadow-gold-500/5'
                    : 'bg-[#0a0a0a] border border-zinc-800 hover:border-gold-500/40 hover:bg-[#111111]'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-colors ${
                        option.featured
                          ? 'bg-gradient-to-br from-gold-500 to-gold-600 border-gold-400 text-black'
                          : 'bg-zinc-900 border-zinc-800 text-gold-400 group-hover:border-gold-500/40'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>

                    {option.badge ? (
                      <span className="px-2.5 py-1 rounded-full bg-gold-500/15 border border-gold-500/30 text-gold-300 text-[10px] font-bold uppercase tracking-wider">
                        {option.badge}
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-zinc-500">{option.eta}</span>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <h2 className="text-lg font-bold text-zinc-100 group-hover:text-white transition-colors">
                      {option.title}
                    </h2>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      {option.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs font-bold">
                  <span
                    className={
                      option.featured
                        ? 'text-gold-400'
                        : 'text-zinc-300 group-hover:text-gold-400 transition-colors'
                    }
                  >
                    Começar agora
                  </span>
                  <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-gold-400 group-hover:translate-x-1 transition-all" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
