'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import type { RegistryStyleEntry } from '@/lib/style-registry';
import {
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Smartphone,
  Monitor,
  Square,
  Lock,
  Palette,
  Volume2,
  Clock,
  Layers,
  ChevronDown,
  Info,
  Cpu,
  AlertTriangle,
  X,
} from 'lucide-react';
import { AspectRatio, VideoStyleId, GeminiModelId, GEMINI_MODELS } from '@/types/generative-motion';
import {
  VIDEO_STYLES,
  COLOR_PALETTES,
  ColorPaletteId,
  getColorPaletteById,
} from '@/lib/video-styles';

interface BriefingSetupWizardProps {
  initialPrompt?: string;
  errorMessage?: string | null;
  onDismissError?: () => void;
  onStartGeneration: (config: {
    prompt: string;
    aspectRatio: AspectRatio;
    styleId: VideoStyleId;
    paletteId: ColorPaletteId;
    voiceId: 'antonio' | 'francisca' | 'nicolau' | 'thalita';
    targetDurationSec: number;
    modelId: GeminiModelId;
  }) => void;
}

const EXAMPLE_IDEAS = [
  'Por que 92% das empresas perdem dinheiro usando IA do jeito errado em 2026',
  'A engenharia oculta por trás dos vídeos virais de retenção extrema',
  '3 princípios que transformam 1 hora de foco em 10 horas de resultado',
  'A revolução invisível da automação inteligente no mercado financeiro',
];

/**
 * Estágio 1 (V3): Foco total na escolha do Estilo com Card Visual e Imagem de Amostra,
 * Seletor de Paleta de Cores SEPARADO, e Campo de Prompt Fixo Embaixo com Dropdown Menus integrados!
 */
export default function BriefingSetupWizard({
  initialPrompt = '',
  errorMessage = null,
  onDismissError,
  onStartGeneration,
}: BriefingSetupWizardProps) {
  const [prompt, setPrompt] = useState(initialPrompt || EXAMPLE_IDEAS[0]);
  const [selectedStyleId, setSelectedStyleId] = useState<VideoStyleId>('cyber-3d');
  const [selectedPaletteId, setSelectedPaletteId] = useState<ColorPaletteId>('neon-cyber');
  const [engineStyles, setEngineStyles] = useState<RegistryStyleEntry[]>([]);
  const [selectedEngineStyleId, setSelectedEngineStyleId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/studio/styles')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.styles)) {
          setEngineStyles(data.styles);
        }
      })
      .catch(() => {});
  }, []);

  // Parâmetros integrados aos Dropdown Menus dentro da barra inferior
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [voiceId, setVoiceId] = useState<'antonio' | 'francisca' | 'nicolau' | 'thalita'>('antonio');
  const [targetDurationSec, setTargetDurationSec] = useState<number>(20);
  const [geminiModelId, setGeminiModelId] = useState<GeminiModelId>('gemini-3.5-flash');

  // Estados dos menus dropdown flutuantes
  const [openDropdown, setOpenDropdown] = useState<'ratio' | 'voice' | 'duration' | 'model' | null>(null);

  const activeStyle = VIDEO_STYLES.find((s) => s.id === selectedStyleId) || VIDEO_STYLES[0];
  const activePalette = getColorPaletteById(selectedPaletteId);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim()) return;
    onStartGeneration({
      prompt: prompt.trim(),
      aspectRatio,
      styleId: selectedStyleId,
      paletteId: selectedPaletteId,
      voiceId,
      targetDurationSec,
      modelId: geminiModelId,
    });
  };

  return (
    <div
      onClick={() => setOpenDropdown(null)}
      className="min-h-screen w-full bg-[#060911] text-slate-100 flex flex-col pb-36 relative"
    >
      {/* Top Header Limpo */}
      <header className="h-16 px-6 border-b border-slate-800/80 bg-[#090e1a]/95 backdrop-blur-md flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 transition-colors flex items-center gap-1.5 text-xs font-semibold"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Painel</span>
          </Link>
          <div className="h-5 w-px bg-slate-800" />
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            <span className="font-black text-sm tracking-tight text-white">
              Studio Generativo 100% IA
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 font-bold border border-indigo-500/30 flex items-center gap-1.5">
            <Lock className="w-3 h-3 text-amber-400" />
            <span>Estilo & Paleta travados após criar</span>
          </span>
        </div>
      </header>

      {/* Conteúdo Superior: Galeria de Estilos e Paleta de Cores */}
      <main className="max-w-7xl w-full mx-auto px-6 py-6 space-y-8 flex-1">
        {/* Banner de Erro em Destaque na View do Prompt (caso a IA falhe) */}
        {errorMessage && (
          <div className="p-4 rounded-2xl bg-rose-950/90 border-2 border-rose-500/80 shadow-2xl shadow-rose-950/60 flex items-start justify-between gap-4 text-rose-200 animate-in fade-in slide-in-from-top-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-rose-500/25 border border-rose-500/50 flex items-center justify-center shrink-0 text-rose-300 mt-0.5">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="text-sm font-black text-white tracking-tight flex items-center gap-2">
                  <span>Falha ao Gerar Vídeo com IA</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 uppercase">
                    Interrompido
                  </span>
                </h4>
                <p className="text-xs text-rose-200/90 leading-relaxed font-medium break-words">
                  {errorMessage}
                </p>
                <p className="text-[11px] text-slate-300 pt-0.5">
                  💡 <strong>Dica:</strong> Se você selecionou um modelo com cota esgotada (como <em>Gemini 2.5 Flash</em> ou <em>4 Argon</em>), selecione <strong>Gemini 3.5 Flash</strong> ou <strong>Gemini 3.5 Lite</strong> no menu abaixo e tente novamente.
                </p>
              </div>
            </div>
            {onDismissError && (
              <button
                type="button"
                onClick={onDismissError}
                className="p-1.5 rounded-lg text-rose-400 hover:text-white hover:bg-rose-900/60 transition-colors shrink-0"
                title="Fechar alerta"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Style Packs do Render Engine (render-engine/styles/registry.json) */}
        {engineStyles.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#0b101d] border border-indigo-500/30 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-wider text-cyan-300 flex items-center gap-2">
                <Cpu className="w-4 h-4" />
                <span>Style Packs Oficiais do Render Engine ({engineStyles.length})</span>
              </h2>
              <Link href="/templates" className="text-[11px] font-bold text-indigo-300 hover:text-white">
                Ver Catálogo Completo →
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {engineStyles.map((st) => {
                const isActive = selectedEngineStyleId === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setSelectedEngineStyleId(st.id);
                      setSelectedStyleId(st.id as VideoStyleId);
                    }}
                    className={`text-left p-3 rounded-xl border transition-all ${
                      isActive
                        ? 'bg-indigo-600/25 border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.2)]'
                        : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <span className="text-[9px] font-bold uppercase text-indigo-300 block">
                      {st.category}
                    </span>
                    <span className="text-xs font-extrabold text-white block mt-0.5 line-clamp-1">
                      {st.name}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 block mt-1">
                      {st.attributes?.fps || 30} FPS • {st.attributes?.energy_level || 'medium'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Título de Seção 1: Estilos com Amostras Visuais */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>1. Escolha a Direção de Arte / Estilo Visual</span>
              <span className="text-xs font-normal text-slate-400 font-sans">
                (14 estilos cinematográficos com preview real)
              </span>
            </h2>
            <span className="text-xs font-bold text-cyan-400 bg-cyan-950/40 border border-cyan-800/60 px-3 py-1 rounded-full">
              Selecionado: {activeStyle.name}
            </span>
          </div>
        </div>

        {/* Grid de Estilos Artísticos com Imagens de Amostra Reais */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3.5">
          {VIDEO_STYLES.map((st) => {
            const isSelected = selectedStyleId === st.id;
            return (
              <div
                key={st.id}
                onClick={() => setSelectedStyleId(st.id)}
                className={`group relative rounded-2xl border cursor-pointer overflow-hidden transition-all flex flex-col ${
                  isSelected
                    ? 'border-white ring-2 ring-cyan-400 shadow-[0_0_30px_rgba(6,182,212,0.35)] scale-[1.03]'
                    : 'border-slate-800 hover:border-slate-600 bg-slate-900/60 opacity-80 hover:opacity-100 hover:scale-[1.01]'
                }`}
              >
                {/* Imagem de Amostra / Preview com fallback elegante */}
                <div className="relative h-28 w-full bg-slate-950 overflow-hidden">
                  <img
                    src={st.sampleImageUrl}
                    alt={st.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b101d] via-transparent to-black/30" />
                  <span
                    className="absolute top-2 left-2 px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider text-slate-950 shadow"
                    style={{ backgroundColor: activePalette.primaryColor }}
                  >
                    {st.badge}
                  </span>
                </div>

                {/* Descrição e Tag */}
                <div className="p-3 bg-[#0b101d] flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-black text-white leading-tight">
                      {st.name}
                    </h3>
                    <p className="text-[10px] text-slate-400 mt-1 line-clamp-2 leading-tight">
                      {st.tagline}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Título de Seção 2: Paleta de Cores SEPARADA do Estilo */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
              <Palette className="w-4 h-4 text-amber-400" />
              <span>2. Escolha a Paleta de Cores (Independente do Estilo)</span>
            </h2>
            <span className="text-xs font-bold text-amber-300">
              Paleta: {activePalette.name}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {COLOR_PALETTES.map((pal) => {
              const isSelected = selectedPaletteId === pal.id;
              return (
                <button
                  type="button"
                  key={pal.id}
                  onClick={() => setSelectedPaletteId(pal.id)}
                  className={`p-3 rounded-2xl border text-left transition-all flex items-center justify-between ${
                    isSelected
                      ? 'bg-slate-900 border-white ring-2 ring-amber-400 shadow-[0_0_20px_rgba(250,204,21,0.25)]'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-bold text-white truncate">
                      {pal.name}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {pal.description}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm"
                      style={{ backgroundColor: pal.primaryColor }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm"
                      style={{ backgroundColor: pal.secondaryColor }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm"
                      style={{ backgroundColor: pal.accentColor }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sugestões Rápidas de Ideias */}
        <div className="space-y-2 pt-1">
          <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-indigo-400" />
            <span>Sugestões rápidas de temas virais:</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_IDEAS.map((idea, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => setPrompt(idea)}
                className="text-[11px] px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-indigo-600/20 border border-slate-800 hover:border-indigo-500/50 text-slate-300 transition-colors"
              >
                {idea}
              </button>
            ))}
          </div>
        </div>
      </main>

      {/* ============================================================== */}
      {/* BARRA INFERIOR FIXA ESTILO IA MODERNA (Prompt + Dropdown Menus) */}
      {/* ============================================================== */}
      <footer className="fixed bottom-0 inset-x-0 z-50 p-4 bg-gradient-to-t from-[#060911] via-[#060911]/95 to-transparent backdrop-blur-md">
        <div className="max-w-5xl mx-auto w-full">
          <div className="relative bg-[#0d1323] border border-slate-700/80 rounded-2xl shadow-[0_15px_50px_rgba(0,0,0,0.8)] p-2.5 focus-within:border-cyan-400 transition-all">
            {/* Input Principal do Prompt */}
            <div className="px-2 pt-1 pb-2">
              <textarea
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder="Descreva o tema do vídeo... A IA programará toda a narrativa, 3D, vetores e legendas..."
                className="w-full bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none resize-none leading-relaxed"
              />
            </div>

            {/* Linha Inferior com Dropdown Menus (Formato, Voz, Duração) + Botão de Disparo */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
              <div className="flex items-center gap-1.5 relative">
                {/* 1. Dropdown Formato */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenDropdown(openDropdown === 'ratio' ? null : 'ratio');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 border border-slate-700"
                  >
                    {aspectRatio === '9:16' ? (
                      <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
                    ) : aspectRatio === '16:9' ? (
                      <Monitor className="w-3.5 h-3.5 text-cyan-400" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                    <span>{aspectRatio}</span>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </button>

                  {openDropdown === 'ratio' && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-11 left-0 w-44 bg-[#0e1628] border border-slate-700 rounded-xl shadow-2xl p-1 z-50 space-y-1"
                    >
                      {[
                        { id: '9:16' as AspectRatio, label: '9:16 (Reels/Shorts)', icon: Smartphone },
                        { id: '16:9' as AspectRatio, label: '16:9 (YouTube)', icon: Monitor },
                        { id: '1:1' as AspectRatio, label: '1:1 (Quadrado)', icon: Square },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setAspectRatio(item.id);
                            setOpenDropdown(null);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 ${
                            aspectRatio === item.id
                              ? 'bg-cyan-500/20 text-cyan-300 font-bold'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <item.icon className="w-3.5 h-3.5" />
                          <span>{item.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Dropdown Voz Neural */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenDropdown(openDropdown === 'voice' ? null : 'voice');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 border border-slate-700"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="capitalize">Voz: {voiceId}</span>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </button>

                  {openDropdown === 'voice' && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-11 left-0 w-60 bg-[#0e1628] border border-slate-700 rounded-xl shadow-2xl p-1 z-50 space-y-1"
                    >
                      {[
                        { id: 'antonio', label: 'Antônio Neural (Doc & Autoridade)' },
                        { id: 'francisca', label: 'Francisca Neural (Dinâmica & Clara)' },
                        { id: 'nicolau', label: 'Nicolau Neural (Grave & Cinema)' },
                        { id: 'thalita', label: 'Thalita Neural (Moderna & Comercial)' },
                      ].map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setVoiceId(item.id as any);
                            setOpenDropdown(null);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold ${
                            voiceId === item.id
                              ? 'bg-emerald-500/20 text-emerald-300 font-bold'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 3. Dropdown Tempo / Duração */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenDropdown(openDropdown === 'duration' ? null : 'duration');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 border border-slate-700"
                  >
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    <span>~{targetDurationSec}s</span>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </button>

                  {openDropdown === 'duration' && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-11 left-0 w-44 bg-[#0e1628] border border-slate-700 rounded-xl shadow-2xl p-1 z-50 space-y-1"
                    >
                      {[
                        { sec: 15, label: '~15s (Shorts Rápido)' },
                        { sec: 20, label: '~20s (Ideal Viral)' },
                        { sec: 30, label: '~30s (Explicativo)' },
                        { sec: 45, label: '~45s (Completo)' },
                      ].map((item) => (
                        <button
                          key={item.sec}
                          type="button"
                          onClick={() => {
                            setTargetDurationSec(item.sec);
                            setOpenDropdown(null);
                          }}
                          className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold ${
                            targetDurationSec === item.sec
                              ? 'bg-amber-500/20 text-amber-300 font-bold'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 4. Dropdown Modelo Gemini */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenDropdown(openDropdown === 'model' ? null : 'model');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 border border-slate-700"
                  >
                    <Cpu className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{GEMINI_MODELS.find((m) => m.id === geminiModelId)?.badge || '3.5 Flash'}</span>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </button>

                  {openDropdown === 'model' && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-11 left-0 sm:left-auto sm:right-0 w-72 bg-[#0e1628] border border-slate-700 rounded-xl shadow-2xl p-1.5 z-50 space-y-1"
                    >
                      <div className="px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800 mb-1">
                        Motor de IA &amp; Raciocínio
                      </div>
                      {GEMINI_MODELS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setGeminiModelId(item.id);
                            setOpenDropdown(null);
                          }}
                          className={`w-full text-left p-2 rounded-lg text-xs transition-colors ${
                            geminiModelId === item.id
                              ? 'bg-indigo-600/25 border border-indigo-500/50 text-white font-bold'
                              : 'text-slate-300 hover:bg-slate-800/80'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-xs">{item.label}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-indigo-300 font-bold">
                              {item.badge}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                            {item.description}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Botão de Disparo da Produção IA */}
              <button
                type="button"
                onClick={() => handleSubmit()}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 via-cyan-500 to-emerald-500 hover:brightness-110 text-white font-black text-xs flex items-center gap-2 shadow-lg shadow-cyan-500/25 transition-all hover:scale-[1.02] active:scale-[0.98]"
              >
                <Sparkles className="w-4 h-4" />
                <span>Gerar Vídeo IA</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
