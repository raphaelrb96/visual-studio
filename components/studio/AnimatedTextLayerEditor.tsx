'use client';

import React from 'react';
import {
  TEXT_ANIMATION_PRESETS,
  type AnimatedTextKind,
  type AnimatedTextLayer,
  type TextAnchor,
  type TextEmphasisFx,
  type TextEnterFx,
  type TextExitFx,
  type TextSyncMode,
} from '@/lib/animated-text';

interface AnimatedTextLayerEditorProps {
  layers: AnimatedTextLayer[];
  onChange: (layers: AnimatedTextLayer[]) => void;
}

const KIND_OPTIONS: Array<{ value: AnimatedTextKind; label: string }> = [
  { value: 'caption', label: 'Legenda' },
  { value: 'headline', label: 'Headline' },
  { value: 'description', label: 'Descrição' },
  { value: 'text', label: 'Texto Livre' },
  { value: 'topic', label: 'Tópico' },
  { value: 'code-block', label: 'Bloco de Código' },
  { value: 'checklist-block', label: 'Bloco de Checklist' },
];

export function AnimatedTextLayerEditor({ layers, onChange }: AnimatedTextLayerEditorProps) {
  const addLayer = () => {
    const next: AnimatedTextLayer = {
      id: `atl-${Date.now()}`,
      kind: 'headline',
      text: 'Novo texto animado',
      position: { anchor: 'center', align: 'center' },
      timing: { startSec: 0.2, endSec: 4.5 },
      animation: { enterFx: 'pop-spring', emphasisFx: 'none', exitFx: 'fade-out' },
      sync: { mode: 'fixed' },
      themeId: 'hormozi-pop',
    };
    onChange([...layers, next]);
  };

  const updateLayer = (id: string, patch: Partial<AnimatedTextLayer>) => {
    onChange(layers.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const removeLayer = (id: string) => {
    onChange(layers.filter((l) => l.id !== id));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Camadas de Texto Animado ({layers.length})
        </span>
        <button
          type="button"
          onClick={addLayer}
          className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
        >
          + Adicionar Texto Animado
        </button>
      </div>

      {layers.map((layer) => (
        <div
          key={layer.id}
          className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <select
              value={layer.kind}
              onChange={(e) => updateLayer(layer.id, { kind: e.target.value as AnimatedTextKind })}
              className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
            >
              {KIND_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => removeLayer(layer.id)}
              className="text-xs text-zinc-400 hover:text-red-400"
            >
              Remover
            </button>
          </div>

          <textarea
            value={layer.text}
            onChange={(e) => updateLayer(layer.id, { text: e.target.value })}
            rows={2}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-xs text-zinc-100"
            placeholder="Conteúdo do texto..."
          />

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <select
              value={layer.position.anchor}
              onChange={(e) =>
                updateLayer(layer.id, {
                  position: { ...layer.position, anchor: e.target.value as TextAnchor },
                })
              }
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-200"
            >
              <option value="top">Posição: Topo</option>
              <option value="center">Posição: Centro</option>
              <option value="bottom">Posição: Base</option>
              <option value="custom">Posição: Custom</option>
            </select>

            <select
              value={layer.animation.enterFx}
              onChange={(e) =>
                updateLayer(layer.id, {
                  animation: { ...layer.animation, enterFx: e.target.value as TextEnterFx },
                })
              }
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-200"
            >
              {Object.entries(TEXT_ANIMATION_PRESETS.enter).map(([k, v]) => (
                <option key={k} value={k}>
                  Entrada: {v.label}
                </option>
              ))}
            </select>

            <select
              value={layer.animation.emphasisFx}
              onChange={(e) =>
                updateLayer(layer.id, {
                  animation: { ...layer.animation, emphasisFx: e.target.value as TextEmphasisFx },
                })
              }
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-200"
            >
              {Object.entries(TEXT_ANIMATION_PRESETS.emphasis).map(([k, v]) => (
                <option key={k} value={k}>
                  Ênfase: {v.label}
                </option>
              ))}
            </select>

            <select
              value={layer.animation.exitFx}
              onChange={(e) =>
                updateLayer(layer.id, {
                  animation: { ...layer.animation, exitFx: e.target.value as TextExitFx },
                })
              }
              className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-200"
            >
              {Object.entries(TEXT_ANIMATION_PRESETS.exit).map(([k, v]) => (
                <option key={k} value={k}>
                  Saída: {v.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="text-[11px] text-zinc-400">
              Início (s)
              <input
                type="number"
                step="0.1"
                min="0"
                value={layer.timing.startSec}
                onChange={(e) =>
                  updateLayer(layer.id, {
                    timing: { ...layer.timing, startSec: Number(e.target.value) || 0 },
                  })
                }
                className="mt-0.5 w-full rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
              />
            </label>
            <label className="text-[11px] text-zinc-400">
              Fim (s)
              <input
                type="number"
                step="0.1"
                min="0.2"
                value={layer.timing.endSec}
                onChange={(e) =>
                  updateLayer(layer.id, {
                    timing: { ...layer.timing, endSec: Number(e.target.value) || 1 },
                  })
                }
                className="mt-0.5 w-full rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
              />
            </label>
            <label className="text-[11px] text-zinc-400">
              Sincronia
              <select
                value={layer.sync.mode}
                onChange={(e) =>
                  updateLayer(layer.id, {
                    sync: { ...layer.sync, mode: e.target.value as TextSyncMode },
                  })
                }
                className="mt-0.5 w-full rounded border border-zinc-800 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
              >
                <option value="fixed">Tempo Fixo</option>
                <option value="speech-word">Fala (Palavra)</option>
                <option value="speech-phrase">Fala (Frase)</option>
                <option value="sfx-cue">Efeito Sonoro (SFX)</option>
              </select>
            </label>
          </div>
        </div>
      ))}
    </div>
  );
}
