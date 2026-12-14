'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Palette,
  BookOpen,
  Sparkles,
  Loader2,
  Play,
  X,
  CheckCircle2,
  Lightbulb,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { RegistryStyleEntry } from '@/lib/style-registry';

interface StylePackDetails {
  entry: RegistryStyleEntry;
  tokens: Record<string, unknown> | null;
  variablesSchema: Record<string, unknown> | null;
}

export default function VisualIdentityPage() {
  const [styles, setStyles] = useState<RegistryStyleEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [details, setDetails] = useState<StylePackDetails | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    fetch('/api/studio/styles')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.styles) && data.styles.length > 0) {
          setStyles(data.styles);
          setSelectedId(data.styles[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingList(false));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoadingDetails(true);
    fetch(`/api/studio/styles?id=${encodeURIComponent(selectedId)}`)
      .then((r) => r.json())
      .then((data) => setDetails(data))
      .catch(() => setDetails(null))
      .finally(() => setLoadingDetails(false));
  }, [selectedId]);

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
            <Palette className="w-7 h-7 text-cyan-400" />
            <span>Identidade Visual dos Modelos</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Aqui você descobre a paleta de cores, o estilo visual e o que cada modelo de vídeo precisa para ficar profissional com a cara da sua marca.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-xs font-bold flex items-center gap-2"
          >
            <BookOpen className="w-4 h-4" />
            <span>Guia de Instruções</span>
          </button>

          {selectedId && (
            <Link
              href={`/create?style=${encodeURIComponent(selectedId)}`}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:brightness-110 text-white font-bold text-xs flex items-center gap-2 shadow-lg shadow-indigo-600/25"
            >
              <Sparkles className="w-4 h-4" />
              <span>Usar este Modelo</span>
            </Link>
          )}
        </div>
      </div>

      {/* Dica Rápida */}
      <div className="p-4 rounded-2xl bg-indigo-950/30 border border-indigo-500/25 flex items-start gap-3">
        <Lightbulb className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <p className="text-xs text-slate-300 leading-relaxed">
          <strong className="text-white">Como funciona esta página:</strong> cada modelo abaixo já vem com cores, ritmo e transições testados. Clique em um modelo à esquerda para ver o exemplo em vídeo e quais informações você deve preencher no Gerador de Prompt.
        </p>
      </div>

      {loadingList ? (
        <div className="flex items-center gap-3 py-16 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando modelos...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Lista de Modelos (4 cols) */}
          <div className="lg:col-span-4 space-y-2.5">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2">
              Escolha um Modelo ({styles.length})
            </h2>
            {styles.map((st) => {
              const isSelected = selectedId === st.id;
              return (
                <button
                  key={st.id}
                  onClick={() => setSelectedId(st.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all ${
                    isSelected
                      ? 'bg-indigo-600/20 border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.15)]'
                      : 'bg-[#0c111e] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <span className="text-[10px] font-bold uppercase text-indigo-300 block">
                    {st.category}
                  </span>
                  <p className="text-sm font-extrabold text-white mt-0.5">{st.name}</p>
                  <p className="text-xs text-slate-400 line-clamp-2 mt-1">{st.description}</p>
                </button>
              );
            })}
          </div>

          {/* Detalhes Amigáveis + Preview (8 cols) */}
          <div className="lg:col-span-8 space-y-5">
            {loadingDetails ? (
              <div className="p-12 rounded-2xl bg-[#0c111e] border border-slate-800 flex items-center justify-center gap-3 text-slate-400 text-sm">
                <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
                <span>Carregando detalhes visuais...</span>
              </div>
            ) : details ? (
              <>
                <div className="rounded-2xl bg-[#0c111e] border border-slate-800 overflow-hidden grid grid-cols-1 md:grid-cols-2">
                  <div className="bg-black flex items-center justify-center min-h-[280px]">
                    {details.entry.preview_video ? (
                      <video
                        key={details.entry.preview_video}
                        src={details.entry.preview_video}
                        controls
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full max-h-[340px] object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-slate-500 text-xs">
                        <Play className="w-7 h-7 opacity-40" />
                        <span>Sem prévia de vídeo</span>
                      </div>
                    )}
                  </div>

                  <div className="p-6 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <span className="px-2.5 py-1 rounded-full bg-indigo-500/15 text-cyan-300 text-[10px] font-bold inline-block">
                        {details.entry.category}
                      </span>
                      <h3 className="text-xl font-black text-white">{details.entry.name}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {details.entry.description}
                      </p>

                      {Array.isArray(details.entry.attributes?.palette) &&
                        details.entry.attributes.palette.length > 0 && (
                          <div className="pt-2 space-y-1.5">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">
                              Cores Padrão do Modelo
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {details.entry.attributes.palette.map((hex) => (
                                <span
                                  key={hex}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-200"
                                >
                                  <span
                                    className="w-3.5 h-3.5 rounded-full border border-white/20"
                                    style={{ backgroundColor: hex }}
                                  />
                                  {hex}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>

                    <Link
                      href={`/create?style=${encodeURIComponent(details.entry.id)}`}
                      className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:brightness-110 text-white text-xs font-bold flex items-center justify-center gap-2"
                    >
                      <span>Personalizar no Gerador de Prompt</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Detalhes Avançados (Opcional / Recolhido) */}
                <div className="rounded-2xl bg-[#0c111e] border border-slate-800 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowAdvanced(!showAdvanced)}
                    className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-bold text-slate-300 hover:text-white"
                  >
                    <span>Ver especificações avançadas (cores e estrutura interna)</span>
                    {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {showAdvanced && (
                    <pre className="p-4 text-[11px] font-mono text-cyan-300 bg-black/50 max-h-[300px] overflow-auto border-t border-slate-800">
                      {JSON.stringify(
                        {
                          cores_e_estilo: details.tokens,
                          campos_aceitos: details.variablesSchema,
                        },
                        null,
                        2
                      )}
                    </pre>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Modal Lateral (Drawer) — Guia de Instruções */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
          onClick={() => setGuideOpen(false)}
        >
          <aside
            className="w-full max-w-md bg-[#090d18] border-l border-slate-800 h-full p-6 overflow-y-auto space-y-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-cyan-400" />
                <h2 className="text-base font-black text-white">Guia Rápido do VideoTurbo</h2>
              </div>
              <button
                onClick={() => setGuideOpen(false)}
                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              {[
                {
                  step: '1. Escolha sua Marca e Mídias',
                  desc: 'Cadastre ou selecione sua empresa em "Marcas" e suba fotos, logos e áudios na "Biblioteca de Mídias".',
                },
                {
                  step: '2. Escolha um Modelo Visual',
                  desc: 'Assista às prévias em "Modelos e Estilos" ou nesta página para escolher o visual que mais combina com seu vídeo.',
                },
                {
                  step: '3. Personalize no Gerador de Prompt',
                  desc: 'Escolha efeitos prontos, escreva o briefing, defina ritmo e narração. Você pode copiar o prompt pronto ou baixar o pacote completo.',
                },
                {
                  step: '4. Defina seus Padrões em Configurações',
                  desc: 'Salve seu formato, duração e voz favoritos em "Configurações" para não precisar repetir toda vez.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-4 rounded-2xl bg-[#0c111e] border border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center gap-2 text-xs font-extrabold text-cyan-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>{item.step}</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
