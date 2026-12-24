'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Copy,
  Film,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { PlanBeat } from '@/lib/planning-db';

interface ScenesPlanModalProps {
  open: boolean;
  onClose: () => void;
  beats: PlanBeat[];
  onBeatsChange: (beats: PlanBeat[]) => void;
  durationSec: number;
  sceneDurationSec: number;
  onGenerateScenesWithAi: () => void;
  generating?: boolean;
}

export function ScenesPlanModal({
  open,
  onClose,
  beats,
  onBeatsChange,
  durationSec,
  sceneDurationSec,
  onGenerateScenesWithAi,
  generating = false,
}: ScenesPlanModalProps) {
  if (!open) return null;

  const totalEffectsCount = beats.filter((b) => Boolean(b.effectId?.trim())).length;
  const recalcOrders = (list: PlanBeat[]): PlanBeat[] => {
    const perScene = list.length > 0 ? Number((durationSec / list.length).toFixed(2)) : sceneDurationSec;
    return list.map((b, idx) => ({
      ...b,
      id: b.id || `scene_${idx + 1}`,
      startSec: Number((idx * perScene).toFixed(2)),
      endSec: idx === list.length - 1 ? durationSec : Number(((idx + 1) * perScene).toFixed(2)),
    }));
  };

  const handleAddScene = () => {
    const nextOrder = beats.length + 1;
    const newBeat: PlanBeat = {
      id: `scene_${nextOrder}`,
      headline: `Cena ${nextOrder}`,
      startSec: Math.max(0, durationSec - sceneDurationSec),
      endSec: durationSec,
      effectId: 'spotlight',
      spoken: '',
      caption: '',
    };
    onBeatsChange(recalcOrders([...beats, newBeat]));
  };

  const handleUpdate = (idx: number, patch: Partial<PlanBeat>) => {
    const next = beats.map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onBeatsChange(next);
  };

  const handleDuplicate = (idx: number) => {
    const copy = { ...beats[idx], id: `scene_${Date.now()}`, headline: `${beats[idx].headline || `Cena ${idx + 1}`} (cópia)` };
    const next = [...beats.slice(0, idx + 1), copy, ...beats.slice(idx + 1)];
    onBeatsChange(recalcOrders(next));
  };

  const handleMove = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= beats.length) return;
    const next = [...beats];
    [next[idx], next[target]] = [next[target], next[idx]];
    onBeatsChange(recalcOrders(next));
  };

  const handleDelete = (idx: number) => {
    onBeatsChange(recalcOrders(beats.filter((_, i) => i !== idx)));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-5xl max-h-[88vh] rounded-2xl border border-zinc-800 bg-[#09090b] flex flex-col shadow-2xl overflow-hidden">
        {/* Cabeçalho com Métricas & Ações Rápidas */}
        <div className="px-6 py-4 border-b border-zinc-800 bg-[#050505] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/35 flex items-center justify-center text-gold-400">
              <Film className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">Plano de Cenas</h2>
              <p className="text-xs text-zinc-400">
                {beats.length} cena(s) · 0s → {durationSec}s · {totalEffectsCount} efeito(s) aplicado(s)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddScene}
              className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 text-gold-400" />
              <span>Nova Cena</span>
            </button>
            <button
              type="button"
              disabled={generating}
              onClick={onGenerateScenesWithAi}
              className="px-3.5 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 disabled:opacity-50 text-black text-xs font-black flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Gerar Cenas com IA</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Lista de Cards Detalhados de Cena */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {beats.length === 0 ? (
            <div className="py-16 text-center space-y-3 border border-dashed border-zinc-800 rounded-2xl">
              <p className="text-sm text-zinc-400">Nenhuma cena planejada ainda.</p>
              <button
                type="button"
                onClick={onGenerateScenesWithAi}
                className="px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-black inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Gerar Plano de Cenas com IA</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {beats.map((beat, idx) => {
                const dur = Math.max(0.5, Number(((beat.endSec ?? 0) - (beat.startSec ?? 0)).toFixed(1)));
                const wordsCount = String(beat.spoken || '').trim().split(/\s+/).filter(Boolean).length;
                const tooLong = wordsCount > Math.ceil(dur * 3.2);
                const missingEffect = !beat.effectId?.trim();

                return (
                  <div
                    key={`${beat.id || idx}-${idx}`}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/90 p-4 space-y-3 hover:border-zinc-700 transition"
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
                        <button type="button" onClick={() => handleMove(idx, -1)} className="p-1 rounded hover:bg-zinc-800 text-zinc-400" title="Mover acima">
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleMove(idx, 1)} className="p-1 rounded hover:bg-zinc-800 text-zinc-400" title="Mover abaixo">
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDuplicate(idx)} className="p-1 rounded hover:bg-zinc-800 text-zinc-400" title="Duplicar">
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDelete(idx)} className="p-1 rounded hover:bg-rose-950 text-zinc-400 hover:text-rose-400" title="Excluir">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {(missingEffect || tooLong) && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-amber-950/40 border border-amber-500/30 text-[11px] text-amber-300 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {missingEffect ? 'Cena sem efeito visual definido.' : `Fala longa (${wordsCount} palavras para ${dur}s).`}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={beat.headline || ''}
                        onChange={(e) => handleUpdate(idx, { headline: e.target.value })}
                        placeholder="Título da cena"
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500/50"
                      />
                      <input
                        type="text"
                        value={beat.effectId || ''}
                        onChange={(e) => handleUpdate(idx, { effectId: e.target.value })}
                        placeholder="effectId (ex: spotlight)"
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-gold-300 focus:outline-none focus:border-gold-500/50"
                      />
                    </div>

                    <textarea
                      rows={2}
                      value={beat.spoken || ''}
                      onChange={(e) => handleUpdate(idx, { spoken: e.target.value })}
                      placeholder="Texto falado nesta cena..."
                      className="w-full resize-none px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-gold-500/50"
                    />

                    <input
                      type="text"
                      value={beat.caption || ''}
                      onChange={(e) => handleUpdate(idx, { caption: e.target.value })}
                      placeholder="Texto na tela (caption)"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 focus:outline-none focus:border-gold-500/50"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
