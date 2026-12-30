'use client';

import React, { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  Copy,
  Film,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { PlanBeat } from '@/lib/planning-db';
import Select from '@/components/ui/Select';

export interface SceneEffectOption {
  id: string;
  name: string;
  category?: string;
}

interface ScenesPlanModalProps {
  open: boolean;
  onClose: () => void;
  beats: PlanBeat[];
  onBeatsChange: (beats: PlanBeat[]) => void;
  durationSec: number;
  sceneDurationSec: number;
  effects?: SceneEffectOption[];
  onGenerateScenesWithAi?: () => void;
  generating?: boolean;
}

export function ScenesPlanModal({
  open,
  onClose,
  beats,
  onBeatsChange,
  durationSec,
  sceneDurationSec,
  effects = [],
  onGenerateScenesWithAi,
}: ScenesPlanModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  const effectOptions = useMemo(() => {
    const base = [{ value: '', label: 'Livre / Automático' }];
    for (const ef of effects) {
      base.push({
        value: ef.id,
        label: ef.name ? `${ef.name} (${ef.id})` : ef.id,
      });
    }
    return base;
  }, [effects]);

  if (!open || typeof document === 'undefined') return null;

  const totalEffectsCount = beats.filter((b) => Boolean(b.effectId?.trim())).length;
  const totalSpecialistsCount = beats.reduce((acc, b) => {
    const bindings = b.enrichmentPlan?.mediaBindings;
    return acc + (bindings ? Object.keys(bindings).length : 0);
  }, 0);
  const fixedStep = Math.max(1, sceneDurationSec || 2);
  const actualDurationSec =
    beats.length > 0 ? Number((beats.length * fixedStep).toFixed(1)) : durationSec;

  const recalcOrders = (list: PlanBeat[]): PlanBeat[] =>
    list.map((b, idx) => ({
      ...b,
      id: b.id || `scene_${idx + 1}`,
      startSec: Number((idx * fixedStep).toFixed(2)),
      endSec: Number(((idx + 1) * fixedStep).toFixed(2)),
    }));

  const handleUpdate = (idx: number, patch: Partial<PlanBeat>) => {
    const next = beats.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onBeatsChange(next);
  };

  const handleDuplicate = (idx: number) => {
    const copy = {
      ...beats[idx],
      id: `scene_${Date.now()}`,
      headline: `${beats[idx].headline || `Cena ${idx + 1}`} (cópia)`,
    };
    const next = [...beats.slice(0, idx + 1), copy, ...beats.slice(idx + 1)];
    onBeatsChange(recalcOrders(next));
  };

  const handleDelete = (idx: number) => {
    onBeatsChange(recalcOrders(beats.filter((_, i) => i !== idx)));
  };

  return createPortal(
    <div className="fixed inset-0 !m-0 z-[100] bg-black/85 backdrop-blur-xl flex flex-col">
      {/* Cabeçalho Fixo Full-Screen (idêntico aos modais de Modelo, Estilo e Efeitos) */}
      <div className="px-6 py-4 border-b border-zinc-800/90 bg-[#08080a]/95 flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/35 flex items-center justify-center text-gold-400 shrink-0">
            <Film className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black text-white tracking-tight truncate">
              Plano de Cenas
            </h2>
            <p className="text-xs text-zinc-400 truncate">
              {beats.length} cena(s) · {actualDurationSec}s totais (mínimo {durationSec}s · {fixedStep}s/cena) · {totalEffectsCount} efeito(s) · {totalSpecialistsCount} especialista(s)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-gold-500 hover:brightness-110 text-black text-xs font-black flex items-center gap-1.5 transition-all"
          >
            <Check className="w-3.5 h-3.5 stroke-[3]" />
            <span>Concluir</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Lista Imersiva de Cards Detalhados de Cena */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-7xl mx-auto">
          {beats.length === 0 ? (
            <div className="py-20 text-center space-y-3 border border-dashed border-zinc-800 rounded-2xl bg-zinc-950/60">
              <p className="text-sm text-zinc-400">Nenhuma cena planejada ainda.</p>
              {onGenerateScenesWithAi && (
                <button
                  type="button"
                  onClick={onGenerateScenesWithAi}
                  className="px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-black inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Gerar Plano de Cenas com IA</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {beats.map((beat, idx) => {
                const dur = Math.max(0.5, Number(((beat.endSec ?? 0) - (beat.startSec ?? 0)).toFixed(1)));
                const wordsCount = String(beat.spoken || '').trim().split(/\s+/).filter(Boolean).length;
                const tooLong = wordsCount > Math.ceil(dur * 3.2);
                const missingEffect = !beat.effectId?.trim();
                const currentEffectId = String(beat.effectId || '').trim();
                const optionsForScene =
                  currentEffectId && !effectOptions.some((o) => o.value === currentEffectId)
                    ? [...effectOptions, { value: currentEffectId, label: currentEffectId }]
                    : effectOptions;

                return (
                  <div
                    key={`${beat.id || idx}-${idx}`}
                    className="rounded-2xl border border-zinc-800 bg-[#0b0b0e] p-4 space-y-3 hover:border-zinc-700 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded-md bg-gold-500/15 border border-gold-500/35 text-[11px] font-black text-gold-300">
                          #{idx + 1}
                        </span>
                        <span className="text-[11px] font-mono text-zinc-400">
                          {beat.startSec ?? 0}s – {beat.endSec ?? 0}s ({dur}s)
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDuplicate(idx)}
                          className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white transition"
                          title="Duplicar cena"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(idx)}
                          className="p-1.5 rounded-lg hover:bg-rose-950 text-zinc-400 hover:text-rose-400 transition"
                          title="Excluir cena"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {(missingEffect || tooLong) && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-amber-950/40 border border-amber-500/30 text-[11px] text-amber-300 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {missingEffect
                            ? 'Cena sem efeito visual definido.'
                            : `Fala longa (${wordsCount} palavras para ${dur}s).`}
                        </span>
                      </div>
                    )}

                    <div className="space-y-2">
                      <input
                        type="text"
                        value={beat.headline || ''}
                        onChange={(e) => handleUpdate(idx, { headline: e.target.value })}
                        placeholder="Título da cena"
                        className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500/60"
                      />
                      <Select
                        value={currentEffectId}
                        onChange={(val) => handleUpdate(idx, { effectId: val })}
                        options={optionsForScene}
                        placeholder="Selecionar efeito visual..."
                        className="w-full"
                      />
                    </div>

                    <textarea
                      rows={2}
                      value={beat.spoken || ''}
                      onChange={(e) => handleUpdate(idx, { spoken: e.target.value })}
                      placeholder="Texto falado nesta cena..."
                      className="w-full resize-none px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-gold-500/60"
                    />

                    <input
                      type="text"
                      value={beat.caption || ''}
                      onChange={(e) => handleUpdate(idx, { caption: e.target.value })}
                      placeholder="Texto na tela (caption)"
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-300 focus:outline-none focus:border-gold-500/60"
                    />

                    {/* Enriquecimento da Cena · Etapa 6 (variablesOverride + mediaBindings + colorContrast) */}
                    {(() => {
                      const enrich = beat.enrichmentPlan || {};
                      const vars = enrich.variablesOverride || {};
                      const bindings = enrich.mediaBindings || {};
                      const slotEntries = Object.entries(bindings);
                      const contrast = enrich.colorContrast || {};

                      const patchEnrich = (patch: Partial<NonNullable<PlanBeat['enrichmentPlan']>>) => {
                        handleUpdate(idx, {
                          enrichmentPlan: {
                            ...enrich,
                            ...patch,
                          },
                        });
                      };

                      return (
                        <details className="rounded-xl border border-zinc-800/90 bg-zinc-950/70 overflow-hidden">
                          <summary className="px-3 py-2 text-[11px] font-bold text-emerald-300 cursor-pointer hover:text-emerald-200 select-none flex items-center justify-between">
                            <span>Enriquecimento da Cena (Etapa 6 · {slotEntries.length} slot{slotEntries.length === 1 ? '' : 's'})</span>
                            <span className="text-[10px] font-normal text-zinc-400">Expandir</span>
                          </summary>
                          <div className="p-3 border-t border-zinc-800/80 space-y-3">
                            {/* Variáveis de texto do efeito */}
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                Variáveis de Texto (variablesOverride)
                              </span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  value={vars.headline || ''}
                                  onChange={(e) =>
                                    patchEnrich({
                                      variablesOverride: { ...vars, headline: e.target.value },
                                    })
                                  }
                                  placeholder="Headline"
                                  className="px-2.5 py-1.5 rounded-lg bg-black border border-zinc-800 text-[11px] text-zinc-100 focus:outline-none focus:border-gold-500/60"
                                />
                                <input
                                  type="text"
                                  value={vars.badge || ''}
                                  onChange={(e) =>
                                    patchEnrich({
                                      variablesOverride: { ...vars, badge: e.target.value },
                                    })
                                  }
                                  placeholder="Badge (opcional)"
                                  className="px-2.5 py-1.5 rounded-lg bg-black border border-zinc-800 text-[11px] text-zinc-100 focus:outline-none focus:border-gold-500/60"
                                />
                              </div>
                              <input
                                type="text"
                                value={vars.subtitle || ''}
                                onChange={(e) =>
                                  patchEnrich({
                                    variablesOverride: { ...vars, subtitle: e.target.value },
                                  })
                                }
                                placeholder="Subtítulo"
                                className="w-full px-2.5 py-1.5 rounded-lg bg-black border border-zinc-800 text-[11px] text-zinc-200 focus:outline-none focus:border-gold-500/60"
                              />
                            </div>

                            {/* Slots Visuais / Especialistas */}
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                  Especialistas Visuais ({slotEntries.length})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextKey = !bindings.bg
                                      ? 'bg'
                                      : !bindings.hero
                                        ? 'hero'
                                        : `card-${slotEntries.length + 1}`;
                                    patchEnrich({
                                      mediaBindings: {
                                        ...bindings,
                                        [nextKey]: {
                                          type: 'image',
                                          source: 'generate',
                                          prompt: '',
                                        },
                                      },
                                    });
                                  }}
                                  className="px-2 py-0.5 rounded bg-gold-500/15 hover:bg-gold-500/25 border border-gold-500/40 text-[10px] font-bold text-gold-300"
                                >
                                  + Adicionar Slot
                                </button>
                              </div>
                              {slotEntries.map(([slotName, slotCfg]) => (
                                <div
                                  key={slotName}
                                  className="p-2 rounded-lg bg-black/70 border border-zinc-800 space-y-1.5"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-mono font-bold text-amber-300">
                                      slot: {slotName}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const nextB = { ...bindings };
                                        delete nextB[slotName];
                                        patchEnrich({ mediaBindings: nextB });
                                      }}
                                      className="text-[10px] text-rose-400 hover:text-rose-300 font-bold"
                                    >
                                      Remover
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <Select
                                      size="sm"
                                      value={slotCfg.type || 'image'}
                                      onChange={(val) =>
                                        patchEnrich({
                                          mediaBindings: {
                                            ...bindings,
                                            [slotName]: {
                                              ...slotCfg,
                                              type: val as 'image' | 'video' | 'environment' | 'character' | 'object',
                                            },
                                          },
                                        })
                                      }
                                      options={[
                                        { value: 'image', label: 'Imagem' },
                                        { value: 'video', label: 'Vídeo' },
                                        { value: 'object', label: 'Objeto 2D/3D' },
                                        { value: 'environment', label: 'Ambiente' },
                                        { value: 'character', label: 'Personagem' },
                                      ]}
                                    />
                                    <Select
                                      size="sm"
                                      value={slotCfg.source || 'generate'}
                                      onChange={(val) =>
                                        patchEnrich({
                                          mediaBindings: {
                                            ...bindings,
                                            [slotName]: {
                                              ...slotCfg,
                                              source: val as 'generate' | 'library',
                                            },
                                          },
                                        })
                                      }
                                      options={[
                                        { value: 'generate', label: '✨ Gerar Novo' },
                                        { value: 'library', label: '♻️ Biblioteca' },
                                      ]}
                                    />
                                  </div>
                                  {slotCfg.source === 'library' ? (
                                    <input
                                      type="text"
                                      value={slotCfg.assetUrl || ''}
                                      onChange={(e) =>
                                        patchEnrich({
                                          mediaBindings: {
                                            ...bindings,
                                            [slotName]: { ...slotCfg, assetUrl: e.target.value },
                                          },
                                        })
                                      }
                                      placeholder="URL do ativo na biblioteca da marca..."
                                      className="w-full px-2 py-1.5 rounded bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-200 focus:outline-none focus:border-gold-500/60"
                                    />
                                  ) : (
                                    <textarea
                                      rows={2}
                                      value={slotCfg.prompt || ''}
                                      onChange={(e) =>
                                        patchEnrich({
                                          mediaBindings: {
                                            ...bindings,
                                            [slotName]: { ...slotCfg, prompt: e.target.value },
                                          },
                                        })
                                      }
                                      placeholder="Prompt visual em inglês para este slot..."
                                      className="w-full resize-none px-2 py-1.5 rounded bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-200 focus:outline-none focus:border-gold-500/60"
                                    />
                                  )}
                                </div>
                              ))}
                            </div>

                            {/* Contraste & Luz */}
                            <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-zinc-800/70">
                              <div>
                                <span className="text-[9px] text-zinc-500 block">Contraste</span>
                                <input
                                  type="number"
                                  step="0.05"
                                  value={contrast.contrastBoost ?? 1.08}
                                  onChange={(e) =>
                                    patchEnrich({
                                      colorContrast: { ...contrast, contrastBoost: Number(e.target.value) },
                                    })
                                  }
                                  className="w-full px-2 py-1 rounded bg-black border border-zinc-800 text-[11px] text-zinc-200"
                                />
                              </div>
                              <div>
                                <span className="text-[9px] text-zinc-500 block">Brilho</span>
                                <input
                                  type="number"
                                  step="0.05"
                                  value={contrast.brightness ?? 1.02}
                                  onChange={(e) =>
                                    patchEnrich({
                                      colorContrast: { ...contrast, brightness: Number(e.target.value) },
                                    })
                                  }
                                  className="w-full px-2 py-1 rounded bg-black border border-zinc-800 text-[11px] text-zinc-200"
                                />
                              </div>
                              <div>
                                <span className="text-[9px] text-zinc-500 block">Overlay</span>
                                <input
                                  type="number"
                                  step="0.05"
                                  value={contrast.overlayOpacity ?? 0.35}
                                  onChange={(e) =>
                                    patchEnrich({
                                      colorContrast: { ...contrast, overlayOpacity: Number(e.target.value) },
                                    })
                                  }
                                  className="w-full px-2 py-1 rounded bg-black border border-zinc-800 text-[11px] text-zinc-200"
                                />
                              </div>
                            </div>
                          </div>
                        </details>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
