'use client';

import React, { useState } from 'react';
import {
  Code2,
  Sliders,
  Sparkles,
  Move,
  Clock,
  Cpu,
  Palette,
  Type,
  Trash2,
} from 'lucide-react';
import {
  GenerativeTimelineClip,
  ThreeScenePreset,
  Canvas2DEffectMode,
} from '@/types/generative-motion';

interface GenerativeCodeInspectorProps {
  selectedClip: GenerativeTimelineClip | null;
  onUpdateClip: (clipId: string, updated: Partial<GenerativeTimelineClip>) => void;
  onDeleteClip: (clipId: string) => void;
}

const THREE_PRESETS: ThreeScenePreset[] = [
  'neural-network',
  'cyber-grid',
  'orbital-rings',
  'quantum-field',
  'DNA-helix',
  'data-vortex',
  'floating-monoliths',
  'voxel-blocks',
  'low-poly-terrain',
];

const CANVAS_MODES: Canvas2DEffectMode[] = [
  'aurora-waves',
  'audio-spectrum',
  'radar-sweep',
  'energy-beams',
  'cosmic-dust',
  'matrix-rain',
  'anime-speedlines',
  'chalk-dust',
  'blueprint-scan',
  'pixel-particles',
  'halftone-pulse',
];

const ANIMATION_PRESETS = [
  { label: 'Mola Elástica (Pop Viral)', ease: 'back.out(1.6)' },
  { label: 'Elástico Intenso', ease: 'elastic.out(1, 0.5)' },
  { label: 'Deslize Suave (Editorial)', ease: 'power3.out' },
  { label: 'Impacto Rápido', ease: 'expo.out' },
  { label: 'Linear Contínuo', ease: 'none' },
];

/**
 * GenerativeCodeInspector V2 — Inspetor Visual Intuitivo por Padrão!
 * O código HTML/Tailwind/SVG gerado pela IA fica em um toggle opcional ("</> Código Fonte")
 * para manter a interface limpa para o criador, sem perder o poder de personalização total.
 */
export default function GenerativeCodeInspector({
  selectedClip,
  onUpdateClip,
  onDeleteClip,
}: GenerativeCodeInspectorProps) {
  const [showDeveloperCode, setShowDeveloperCode] = useState(false);

  if (!selectedClip) {
    return (
      <aside className="w-80 bg-[#0b101d] border-l border-slate-800/90 p-6 flex flex-col items-center justify-center text-center select-none shrink-0">
        <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-3">
          <Sliders className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-bold text-white mb-1">Inspetor de Propriedades</h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          Clique em qualquer elemento na tela ou clipe na timeline para ajustar posição, tempo, animação, cores ou código.
        </p>
      </aside>
    );
  }

  const updateTransform = (key: keyof GenerativeTimelineClip['transform'], val: number) => {
    onUpdateClip(selectedClip.id, {
      transform: {
        ...selectedClip.transform,
        [key]: val,
      },
    });
  };

  const updatePayload = (partialPayload: Partial<GenerativeTimelineClip['codePayload']>) => {
    onUpdateClip(selectedClip.id, {
      codePayload: {
        ...selectedClip.codePayload,
        ...partialPayload,
      },
    });
  };

  return (
    <aside className="w-80 bg-[#0b101d] border-l border-slate-800/90 flex flex-col h-full overflow-hidden shrink-0">
      {/* Cabeçalho Limpo do Elemento */}
      <div className="p-3.5 border-b border-slate-800/80 bg-[#0e1526] flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <span className="text-[10px] font-mono font-bold uppercase text-cyan-400 block">
            {selectedClip.kind}
          </span>
          <input
            type="text"
            value={selectedClip.name}
            onChange={(e) => onUpdateClip(selectedClip.id, { name: e.target.value })}
            className="w-full bg-transparent text-sm font-black text-white focus:outline-none border-b border-transparent focus:border-indigo-500"
          />
        </div>
        <button
          onClick={() => onDeleteClip(selectedClip.id)}
          title="Remover Elemento"
          className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {/* Toggle Rápido Visual vs Código Fonte */}
      <div className="p-2 border-b border-slate-800 bg-[#090d18] flex items-center justify-between">
        <span className="text-[11px] font-bold text-slate-400 pl-2">
          {showDeveloperCode ? 'Editor de Código Vivo' : 'Controles Visuais'}
        </span>
        <button
          onClick={() => setShowDeveloperCode((v) => !v)}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all border ${
            showDeveloperCode
              ? 'bg-indigo-600 text-white border-indigo-400'
              : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-indigo-500/50'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>{showDeveloperCode ? 'Voltar ao Visual' : '</> Código'}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {!showDeveloperCode ? (
          <>
            {/* Tempo na Timeline */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                <span>Tempo e Duração</span>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Início (s)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={selectedClip.startSec}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, {
                        startSec: Math.max(0, Number(e.target.value)),
                      })
                    }
                    className="w-full bg-transparent text-xs font-mono font-bold text-white mt-0.5 focus:outline-none"
                  />
                </div>
                <div className="bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">Duração (s)</span>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    value={selectedClip.durationSec}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, {
                        durationSec: Math.max(0.5, Number(e.target.value)),
                      })
                    }
                    className="w-full bg-transparent text-xs font-mono font-bold text-cyan-400 mt-0.5 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Sliders de Posição e Escala */}
            <div className="space-y-3">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Move className="w-3.5 h-3.5 text-indigo-400" />
                <span>Posição & Escala</span>
              </label>

              <div className="space-y-2 bg-slate-900/60 p-3 rounded-xl border border-slate-800/80">
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-400">Horizontal (X)</span>
                    <span className="font-mono text-white">{selectedClip.transform.x}%</span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="40"
                    value={selectedClip.transform.x}
                    onChange={(e) => updateTransform('x', Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-400">Vertical (Y)</span>
                    <span className="font-mono text-white">{selectedClip.transform.y}%</span>
                  </div>
                  <input
                    type="range"
                    min="-40"
                    max="40"
                    value={selectedClip.transform.y}
                    onChange={(e) => updateTransform('y', Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-400">Escala</span>
                    <span className="font-mono text-white">{selectedClip.transform.scale}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.3"
                    max="1.8"
                    step="0.05"
                    value={selectedClip.transform.scale}
                    onChange={(e) => updateTransform('scale', Number(e.target.value))}
                    className="w-full accent-cyan-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-400">Opacidade</span>
                    <span className="font-mono text-white">
                      {Math.round(selectedClip.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={selectedClip.opacity}
                    onChange={(e) =>
                      onUpdateClip(selectedClip.id, { opacity: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* Animação GSAP Amigável */}
            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Física da Animação (GSAP)</span>
              </label>
              <select
                value={selectedClip.keyframes.to?.ease || 'back.out(1.6)'}
                onChange={(e) =>
                  onUpdateClip(selectedClip.id, {
                    keyframes: {
                      ...selectedClip.keyframes,
                      to: {
                        ...selectedClip.keyframes.to,
                        ease: e.target.value,
                      },
                    },
                  })
                }
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-semibold"
              >
                {ANIMATION_PRESETS.map((p) => (
                  <option key={p.ease} value={p.ease}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Controles Contextuais 3D */}
            {selectedClip.kind === 'threejs-3d' && selectedClip.codePayload.threeConfig && (
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <label className="text-[11px] font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Geometria WebGL 3D</span>
                </label>
                <select
                  value={selectedClip.codePayload.threeConfig.mode}
                  onChange={(e) =>
                    updatePayload({
                      threeConfig: {
                        ...selectedClip.codePayload.threeConfig!,
                        mode: e.target.value as ThreeScenePreset,
                      },
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-semibold"
                >
                  {THREE_PRESETS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Controles Contextuais Canvas 2D */}
            {selectedClip.kind === 'canvas-2d' && selectedClip.codePayload.canvasConfig && (
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <label className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5" />
                  <span>Efeito Canvas 2D</span>
                </label>
                <select
                  value={selectedClip.codePayload.canvasConfig.mode}
                  onChange={(e) =>
                    updatePayload({
                      canvasConfig: {
                        ...selectedClip.codePayload.canvasConfig!,
                        mode: e.target.value as Canvas2DEffectMode,
                      },
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-semibold"
                >
                  {CANVAS_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Controles Contextuais de Legenda */}
            {selectedClip.kind === 'kinetic-subtitle' &&
              selectedClip.codePayload.subtitleConfig && (
                <div className="space-y-3 pt-2 border-t border-slate-800">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                    <Type className="w-3.5 h-3.5" />
                    <span>Legenda Cinética</span>
                  </label>
                  <div className="flex items-center justify-between bg-slate-900 p-2.5 rounded-xl border border-slate-800">
                    <span className="text-xs text-slate-300">Cor de Destaque</span>
                    <input
                      type="color"
                      value={selectedClip.codePayload.subtitleConfig.activeColor}
                      onChange={(e) =>
                        updatePayload({
                          subtitleConfig: {
                            ...selectedClip.codePayload.subtitleConfig!,
                            activeColor: e.target.value,
                          },
                        })
                      }
                      className="w-8 h-6 rounded cursor-pointer bg-transparent"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-400">Altura Vertical</span>
                      <span className="font-mono text-white">
                        {selectedClip.codePayload.subtitleConfig.positionYPercent}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="68"
                      max="85"
                      value={selectedClip.codePayload.subtitleConfig.positionYPercent}
                      onChange={(e) =>
                        updatePayload({
                          subtitleConfig: {
                            ...selectedClip.codePayload.subtitleConfig!,
                            positionYPercent: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-amber-400"
                    />
                  </div>
                </div>
              )}
          </>
        ) : (
          <div className="space-y-3">
            <p className="text-[11px] text-slate-400">
              Edição direta em tempo real do código gerado pela IA para este elemento:
            </p>
            {selectedClip.kind === 'tailwind-dom' && (
              <textarea
                rows={18}
                value={selectedClip.codePayload.tailwindHtml || ''}
                onChange={(e) => updatePayload({ tailwindHtml: e.target.value })}
                className="w-full bg-[#060911] border border-slate-800 focus:border-indigo-500 rounded-xl p-3 font-mono text-[11px] text-cyan-300 leading-relaxed focus:outline-none"
              />
            )}
            {selectedClip.kind === 'svg-vector' && (
              <textarea
                rows={18}
                value={selectedClip.codePayload.svgMarkup || ''}
                onChange={(e) => updatePayload({ svgMarkup: e.target.value })}
                className="w-full bg-[#060911] border border-slate-800 focus:border-pink-500 rounded-xl p-3 font-mono text-[11px] text-pink-300 leading-relaxed focus:outline-none"
              />
            )}
            {selectedClip.kind !== 'tailwind-dom' && selectedClip.kind !== 'svg-vector' && (
              <textarea
                rows={18}
                value={JSON.stringify(selectedClip.codePayload, null, 2)}
                onChange={(e) => {
                  try {
                    const parsed = JSON.parse(e.target.value);
                    onUpdateClip(selectedClip.id, { codePayload: parsed });
                  } catch {
                    // Aguarda JSON válido
                  }
                }}
                className="w-full bg-[#060911] border border-slate-800 focus:border-cyan-500 rounded-xl p-3 font-mono text-[11px] text-emerald-300 leading-relaxed focus:outline-none"
              />
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
