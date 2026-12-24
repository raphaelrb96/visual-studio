'use client';

import React, { useState } from 'react';
import {
  Copy,
  Diamond,
  Download,
  Film,
  Lock,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  Unlock,
  Volume2,
  Wand2,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_LAYER_TRANSFORM,
  getDefaultVariablesForKind,
  LAYER_KIND_META,
  type KeyframeProperty,
  type LayerTransform,
  type StudioTimelineClip,
  type StudioTimelineProject,
} from '@/types/studio-timeline';
import { SCENE_TRANSITION_LIST } from '@/lib/studio-2d/motion-transitions';

interface GranularInspectorPanelProps {
  project: StudioTimelineProject;
  selectedClip: StudioTimelineClip | null;
  currentTimeSec: number;
  onUpdateClip: (clipId: string, updater: (clip: StudioTimelineClip) => StudioTimelineClip, label?: string) => void;
  onDeleteClip: (clipId: string) => void;
  onDuplicateClip: (clipId: string) => void;
  onAddKeyframeAtPlayhead: (clipId: string, property: KeyframeProperty) => void;
  onTestAudioClip?: (clip: StudioTimelineClip) => void;
  onUpdateBrandPaletteLock?: (lock: { enabled: boolean; primary: string; accent: string }) => void;
  onTriggerGranularAi?: (clip: StudioTimelineClip, actionId: string, label: string) => void;
  onTriggerExportVariant?: () => void;
}

type InspectorTab = 'visual' | 'content' | 'transition' | 'ai';

export default function GranularInspectorPanel({
  project,
  selectedClip,
  currentTimeSec,
  onUpdateClip,
  onDeleteClip,
  onDuplicateClip,
  onAddKeyframeAtPlayhead,
  onTestAudioClip,
  onUpdateBrandPaletteLock,
  onTriggerGranularAi,
  onTriggerExportVariant,
}: GranularInspectorPanelProps) {
  const [tab, setTab] = useState<InspectorTab>('visual');

  // Modo Global do Projeto + Lista de Variantes MP4 quando nenhum clipe está selecionado
  if (!selectedClip) {
    const paletteLock = project.brandPaletteLock || {
      enabled: true,
      primary: '#0A0A0D',
      accent: '#D4AF37',
    };
    const variants = project.exportVariants || [];

    return (
      <div className="flex flex-col h-full min-h-0 overflow-y-auto p-3.5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-gold-400">
          <Sliders className="w-3.5 h-3.5" />
          <span>Projeto & Variantes MP4</span>
        </div>

        {/* Trava de Paleta da Marca */}
        <div className="p-3 rounded-xl bg-[#050505] border border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-200">
              <Palette className="w-3.5 h-3.5 text-gold-400" />
              Brand Palette Lock
            </span>
            <input
              type="checkbox"
              checked={paletteLock.enabled}
              onChange={(e) =>
                onUpdateBrandPaletteLock?.({ ...paletteLock, enabled: e.target.checked })
              }
              className="accent-gold-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] text-zinc-400 space-y-1">
              <span>Primária</span>
              <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1">
                <input
                  type="color"
                  value={paletteLock.primary}
                  onChange={(e) =>
                    onUpdateBrandPaletteLock?.({ ...paletteLock, primary: e.target.value })
                  }
                  className="w-4 h-4 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono text-[10px] text-zinc-300">{paletteLock.primary}</span>
              </div>
            </label>
            <label className="text-[10px] text-zinc-400 space-y-1">
              <span>Acento</span>
              <div className="flex items-center gap-1.5 bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1">
                <input
                  type="color"
                  value={paletteLock.accent}
                  onChange={(e) =>
                    onUpdateBrandPaletteLock?.({ ...paletteLock, accent: e.target.value })
                  }
                  className="w-4 h-4 bg-transparent border-0 cursor-pointer"
                />
                <span className="font-mono text-[10px] text-zinc-300">{paletteLock.accent}</span>
              </div>
            </label>
          </div>
        </div>

        {/* Variantes MP4 Exportadas deste Trabalho */}
        <div className="p-3 rounded-xl bg-[#050505] border border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-200">
              <Film className="w-3.5 h-3.5 text-gold-400" />
              Variantes MP4 ({variants.length})
            </span>
            {onTriggerExportVariant && (
              <button
                type="button"
                onClick={onTriggerExportVariant}
                className="px-2 py-1 rounded-lg bg-gold-500 hover:bg-gold-400 text-black text-[10px] font-black transition"
              >
                + Nova Variante
              </button>
            )}
          </div>

          {variants.length === 0 ? (
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Nenhum MP4 exportado ainda. Revise a timeline, faça ajustes granulares e clique em{' '}
              <span className="text-gold-300 font-semibold">Exportar MP4</span> quando estiver pronto.
            </p>
          ) : (
            <div className="space-y-2">
              {variants.map((v) => (
                <div
                  key={v.id}
                  className="p-2.5 rounded-lg bg-zinc-900/80 border border-zinc-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-zinc-100 truncate">{v.label}</div>
                    <div className="text-[9px] font-mono text-zinc-400">
                      {v.aspectRatio} · rev #{v.revisionNumber} · {v.status}
                    </div>
                  </div>
                  {v.videoUrl && (
                    <a
                      href={v.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="p-1.5 rounded-lg bg-gold-500/15 hover:bg-gold-500 text-gold-300 hover:text-black transition shrink-0"
                      title="Abrir / Baixar MP4"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const tr: LayerTransform = { ...DEFAULT_LAYER_TRANSFORM, ...(selectedClip.transform || {}) };
  const isAudio = selectedClip.kind === 'audio';
  const isUserLocked = Boolean(selectedClip.generation?.userLocked);
  const schema =
    selectedClip.variableSchema && selectedClip.variableSchema.length > 0
      ? selectedClip.variableSchema
      : getDefaultVariablesForKind(selectedClip.kind, selectedClip).schema;

  const updateTransform = (patch: Partial<LayerTransform>) => {
    onUpdateClip(
      selectedClip.id,
      (c) => ({
        ...c,
        transform: { ...DEFAULT_LAYER_TRANSFORM, ...(c.transform || {}), ...patch },
        generation: { ...(c.generation || { status: 'ready' }), userLocked: true },
      }),
      'Ajustar Transform'
    );
  };

  const playheadInsideClip =
    currentTimeSec >= selectedClip.startSec &&
    currentTimeSec <= selectedClip.startSec + selectedClip.durationSec;

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      {/* Cabeçalho do Clipe */}
      <div className="px-3.5 py-3 border-b border-zinc-800 bg-[#050505] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="px-2 py-0.5 rounded bg-gold-500/15 border border-gold-500/35 text-[9px] font-mono font-bold text-gold-300 uppercase">
            {LAYER_KIND_META[selectedClip.kind].label}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                onUpdateClip(
                  selectedClip.id,
                  (c) => ({
                    ...c,
                    generation: {
                      ...(c.generation || { status: 'ready' }),
                      userLocked: !c.generation?.userLocked,
                    },
                  }),
                  'Alternar Trava Humana'
                )
              }
              title={isUserLocked ? 'Protegido contra sobrescrita do Job Cloud' : 'Travar peça manualmente'}
              className={`p-1.5 rounded-lg border transition ${
                isUserLocked
                  ? 'bg-gold-500/20 border-gold-500/50 text-gold-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              {isUserLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => onDuplicateClip(selectedClip.id)}
              title="Duplicar clipe"
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white"
            >
              <Copy className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteClip(selectedClip.id)}
              title="Excluir clipe"
              className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-red-400"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        <input
          type="text"
          value={selectedClip.label}
          onChange={(e) =>
            onUpdateClip(selectedClip.id, (c) => ({ ...c, label: e.target.value }), 'Renomear clipe')
          }
          className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-bold text-white focus:outline-none focus:border-gold-500/60"
        />

        {/* Abas do Inspetor */}
        <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
          {(
            [
              { id: 'visual', label: isAudio ? 'Áudio' : 'Visual' },
              { id: 'content', label: 'Vars' },
              { id: 'transition', label: 'Trans.' },
              { id: 'ai', label: 'IA' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`py-1 rounded-md text-[10px] font-bold transition ${
                tab === item.id ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Conteúdo da Aba Ativa */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
        {tab === 'visual' && !isAudio && (
          <>
            {/* Tempo (precisão em ms · validado pela Física Anti-Sobreposição) */}
            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-zinc-400 space-y-1">
                <span>Início (s) · {Math.round(selectedClip.startSec * 1000)}ms</span>
                <input
                  type="number"
                  step={0.05}
                  min={0}
                  value={selectedClip.startSec}
                  onChange={(e) =>
                    onUpdateClip(
                      selectedClip.id,
                      (c) => ({ ...c, startSec: Math.max(0, Number(e.target.value) || 0) }),
                      'Ajustar Início'
                    )
                  }
                  className="w-full px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white"
                />
              </label>
              <label className="text-[10px] text-zinc-400 space-y-1">
                <span>Duração (s) · {Math.round(selectedClip.durationSec * 1000)}ms</span>
                <input
                  type="number"
                  step={0.05}
                  min={0.05}
                  value={selectedClip.durationSec}
                  onChange={(e) =>
                    onUpdateClip(
                      selectedClip.id,
                      (c) => ({ ...c, durationSec: Math.max(0.05, Number(e.target.value) || 0.2) }),
                      'Ajustar Duração'
                    )
                  }
                  className="w-full px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white"
                />
              </label>
            </div>

            {/* Blend Mode */}
            <label className="block text-[10px] text-zinc-400 space-y-1">
              <span>Modo de Mesclagem (Blend)</span>
              <select
                value={tr.blendMode || 'normal'}
                onChange={(e) =>
                  updateTransform({
                    blendMode: e.target.value as LayerTransform['blendMode'],
                  })
                }
                className="w-full px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
              >
                <option value="normal">Normal</option>
                <option value="screen">Screen (Clarear)</option>
                <option value="multiply">Multiply (Escurecer)</option>
                <option value="overlay">Overlay (Contraste)</option>
                <option value="lighten">Lighten</option>
              </select>
            </label>

            {/* Sliders com botão Keyframe ◇ */}
            {(
              [
                { key: 'x' as KeyframeProperty, label: 'Posição X (%)', val: tr.x, min: -100, max: 100, step: 1 },
                { key: 'y' as KeyframeProperty, label: 'Posição Y (%)', val: tr.y, min: -100, max: 100, step: 1 },
                { key: 'scaleX' as KeyframeProperty, label: 'Escala', val: tr.scaleX, min: 0.15, max: 3, step: 0.05 },
                { key: 'rotationDeg' as KeyframeProperty, label: 'Rotação (°)', val: tr.rotationDeg, min: -180, max: 180, step: 1 },
                { key: 'opacity' as KeyframeProperty, label: 'Opacidade', val: tr.opacity, min: 0, max: 1, step: 0.05 },
              ] as const
            ).map((field) => (
              <div key={field.key} className="space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-zinc-400">{field.label}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-zinc-200">{field.val}</span>
                    <button
                      type="button"
                      disabled={!playheadInsideClip}
                      onClick={() => onAddKeyframeAtPlayhead(selectedClip.id, field.key)}
                      title="Gravar Keyframe no Playhead"
                      className="text-gold-400 hover:text-gold-300 disabled:opacity-25"
                    >
                      <Diamond className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  value={field.val}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (field.key === 'scaleX') updateTransform({ scaleX: num, scaleY: num });
                    else updateTransform({ [field.key]: num } as Partial<LayerTransform>);
                  }}
                  className="w-full accent-gold-400"
                />
              </div>
            ))}

            <button
              type="button"
              onClick={() => updateTransform(DEFAULT_LAYER_TRANSFORM)}
              className="w-full py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] font-semibold text-zinc-300 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Resetar Transformação</span>
            </button>
          </>
        )}

        {tab === 'visual' && isAudio && (
          <div className="space-y-3">
            {onTestAudioClip && (
              <button
                type="button"
                onClick={() => onTestAudioClip(selectedClip)}
                className="w-full py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Ouvir Prévia deste Áudio</span>
              </button>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-zinc-400">Volume</span>
                <span className="font-mono text-zinc-200">
                  {Math.round((selectedClip.audioEnvelope?.volume ?? selectedClip.volume ?? 1) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.05}
                value={selectedClip.audioEnvelope?.volume ?? selectedClip.volume ?? 1}
                onChange={(e) => {
                  const vol = Number(e.target.value);
                  onUpdateClip(
                    selectedClip.id,
                    (c) => ({
                      ...c,
                      volume: vol,
                      audioEnvelope: {
                        fadeInSec: c.audioEnvelope?.fadeInSec ?? 0,
                        fadeOutSec: c.audioEnvelope?.fadeOutSec ?? 0,
                        ...c.audioEnvelope,
                        volume: vol,
                      },
                    }),
                    'Ajustar Volume'
                  );
                }}
                className="w-full accent-emerald-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="text-[10px] text-zinc-400 space-y-1">
                <span>Fade In (s)</span>
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.1}
                  value={selectedClip.audioEnvelope?.fadeInSec ?? 0}
                  onChange={(e) =>
                    onUpdateClip(
                      selectedClip.id,
                      (c) => ({
                        ...c,
                        audioEnvelope: {
                          volume: c.audioEnvelope?.volume ?? c.volume ?? 1,
                          fadeOutSec: c.audioEnvelope?.fadeOutSec ?? 0,
                          ...c.audioEnvelope,
                          fadeInSec: Math.max(0, Number(e.target.value) || 0),
                        },
                      }),
                      'Ajustar Fade In'
                    )
                  }
                  className="w-full px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white"
                />
              </label>
              <label className="text-[10px] text-zinc-400 space-y-1">
                <span>Fade Out (s)</span>
                <input
                  type="number"
                  min={0}
                  max={5}
                  step={0.1}
                  value={selectedClip.audioEnvelope?.fadeOutSec ?? 0}
                  onChange={(e) =>
                    onUpdateClip(
                      selectedClip.id,
                      (c) => ({
                        ...c,
                        audioEnvelope: {
                          volume: c.audioEnvelope?.volume ?? c.volume ?? 1,
                          fadeInSec: c.audioEnvelope?.fadeInSec ?? 0,
                          ...c.audioEnvelope,
                          fadeOutSec: Math.max(0, Number(e.target.value) || 0),
                        },
                      }),
                      'Ajustar Fade Out'
                    )
                  }
                  className="w-full px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white"
                />
              </label>
            </div>

            {/* Balanço Estéreo (Pan L/C/R) + Auto-Ducking */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-zinc-400">Pan Estéreo (L / C / R)</span>
                <span className="font-mono text-zinc-200">
                  {(selectedClip.audioEnvelope?.pan ?? 0) === 0
                    ? 'Centro'
                    : (selectedClip.audioEnvelope?.pan ?? 0) < 0
                      ? `L ${Math.round(Math.abs(selectedClip.audioEnvelope?.pan ?? 0) * 100)}%`
                      : `R ${Math.round((selectedClip.audioEnvelope?.pan ?? 0) * 100)}%`}
                </span>
              </div>
              <input
                type="range"
                min={-1}
                max={1}
                step={0.05}
                value={selectedClip.audioEnvelope?.pan ?? 0}
                onChange={(e) => {
                  const pan = Number(e.target.value);
                  onUpdateClip(
                    selectedClip.id,
                    (c) => ({
                      ...c,
                      audioEnvelope: {
                        volume: c.audioEnvelope?.volume ?? c.volume ?? 1,
                        fadeInSec: c.audioEnvelope?.fadeInSec ?? 0,
                        fadeOutSec: c.audioEnvelope?.fadeOutSec ?? 0,
                        ...c.audioEnvelope,
                        pan,
                      },
                    }),
                    'Ajustar Pan Estéreo'
                  );
                }}
                className="w-full accent-emerald-400"
              />
            </div>

            <label className="flex items-center justify-between p-2 rounded-lg bg-zinc-900/70 border border-zinc-800 text-[11px] text-zinc-200 cursor-pointer">
              <span>Auto-Ducking durante fala</span>
              <input
                type="checkbox"
                checked={Boolean(selectedClip.audioEnvelope?.autoDucking)}
                onChange={(e) =>
                  onUpdateClip(
                    selectedClip.id,
                    (c) => ({
                      ...c,
                      audioEnvelope: {
                        volume: c.audioEnvelope?.volume ?? c.volume ?? 1,
                        fadeInSec: c.audioEnvelope?.fadeInSec ?? 0,
                        fadeOutSec: c.audioEnvelope?.fadeOutSec ?? 0,
                        ...c.audioEnvelope,
                        autoDucking: e.target.checked,
                      },
                    }),
                    'Alternar Auto-Ducking'
                  )
                }
                className="accent-emerald-400"
              />
            </label>
          </div>
        )}

        {tab === 'content' && (
          <div className="space-y-2.5">
            {schema.map((field) => {
              const currentVal = selectedClip.variables?.[field.key] ?? field.defaultValue ?? '';
              return (
                <label key={field.key} className="block text-[10px] text-zinc-400 space-y-1">
                  <span>{field.label}</span>
                  {field.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      value={String(currentVal)}
                      onChange={(e) =>
                        onUpdateClip(
                          selectedClip.id,
                          (c) => ({
                            ...c,
                            variables: { ...c.variables, [field.key]: e.target.value },
                            generation: { ...(c.generation || { status: 'ready' }), userLocked: true },
                          }),
                          `Editar ${field.label}`
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                    />
                  ) : field.type === 'select' && field.options ? (
                    <select
                      value={String(currentVal)}
                      onChange={(e) =>
                        onUpdateClip(
                          selectedClip.id,
                          (c) => ({
                            ...c,
                            variables: { ...c.variables, [field.key]: e.target.value },
                            generation: { ...(c.generation || { status: 'ready' }), userLocked: true },
                          }),
                          `Alterar ${field.label}`
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                    >
                      {field.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'range' ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={field.min ?? 0}
                        max={field.max ?? 100}
                        step={field.step ?? 1}
                        value={Number(currentVal) || 0}
                        onChange={(e) =>
                          onUpdateClip(
                            selectedClip.id,
                            (c) => ({
                              ...c,
                              variables: { ...c.variables, [field.key]: Number(e.target.value) },
                              generation: { ...(c.generation || { status: 'ready' }), userLocked: true },
                            }),
                            `Ajustar ${field.label}`
                          )
                        }
                        className="flex-1 accent-gold-400"
                      />
                      <span className="font-mono text-[10px] text-zinc-200 w-10 text-right">
                        {String(currentVal)}
                      </span>
                    </div>
                  ) : field.type === 'boolean' ? (
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800">
                      <span className="text-[11px] text-zinc-200">{Boolean(currentVal) ? 'Ativado' : 'Desativado'}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(currentVal)}
                        onChange={(e) =>
                          onUpdateClip(
                            selectedClip.id,
                            (c) => ({
                              ...c,
                              variables: { ...c.variables, [field.key]: e.target.checked },
                              generation: { ...(c.generation || { status: 'ready' }), userLocked: true },
                            }),
                            `Alternar ${field.label}`
                          )
                        }
                        className="accent-gold-500"
                      />
                    </div>
                  ) : field.type === 'color' ? (
                    <input
                      type="color"
                      value={String(currentVal || '#d4af37')}
                      onChange={(e) =>
                        onUpdateClip(
                          selectedClip.id,
                          (c) => ({
                            ...c,
                            variables: { ...c.variables, [field.key]: e.target.value },
                            generation: { ...(c.generation || { status: 'ready' }), userLocked: true },
                          }),
                          `Alterar cor ${field.label}`
                        )
                      }
                      className="w-full h-8 rounded-lg bg-zinc-900 border border-zinc-800 cursor-pointer"
                    />
                  ) : (
                    <input
                      type={field.type === 'number' ? 'number' : 'text'}
                      value={String(currentVal)}
                      onChange={(e) =>
                        onUpdateClip(
                          selectedClip.id,
                          (c) => ({
                            ...c,
                            variables: {
                              ...c.variables,
                              [field.key]:
                                field.type === 'number' ? Number(e.target.value) : e.target.value,
                            },
                            generation: { ...(c.generation || { status: 'ready' }), userLocked: true },
                          }),
                          `Editar ${field.label}`
                        )
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
                    />
                  )}
                </label>
              );
            })}
          </div>
        )}

        {tab === 'transition' && (
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-gold-300">
              <Zap className="w-3.5 h-3.5" />
              <span>Transição de Entrada</span>
            </div>
            <select
              value={selectedClip.inTransition?.transitionId || ''}
              onChange={(e) => {
                const id = e.target.value;
                onUpdateClip(
                  selectedClip.id,
                  (c) => ({
                    ...c,
                    inTransition: id
                      ? {
                          transitionId: id,
                          durationSec:
                            SCENE_TRANSITION_LIST.find((t) => t.id === id)?.defaultDurationSec || 0.46,
                          autoSfx: true,
                        }
                      : undefined,
                  }),
                  'Alterar Transição'
                );
              }}
              className="w-full px-2.5 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
            >
              <option value="">Sem transição (Corte seco)</option>
              {SCENE_TRANSITION_LIST.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.shortLabel} · {t.defaultDurationSec}s
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 text-[11px] font-bold text-gold-300 pt-2">
              <Zap className="w-3.5 h-3.5" />
              <span>Transição de Saída</span>
            </div>
            <select
              value={selectedClip.outTransition?.transitionId || ''}
              onChange={(e) => {
                const id = e.target.value;
                onUpdateClip(
                  selectedClip.id,
                  (c) => ({
                    ...c,
                    outTransition: id
                      ? {
                          transitionId: id,
                          durationSec:
                            SCENE_TRANSITION_LIST.find((t) => t.id === id)?.defaultDurationSec || 0.46,
                          autoSfx: false,
                        }
                      : undefined,
                  }),
                  'Alterar Transição de Saída'
                );
              }}
              className="w-full px-2.5 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white"
            >
              <option value="">Sem transição (Corte seco)</option>
              {SCENE_TRANSITION_LIST.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.shortLabel} · {t.defaultDurationSec}s
                </option>
              ))}
            </select>
          </div>
        )}

        {tab === 'ai' && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-gold-300">
              <Wand2 className="w-3.5 h-3.5" />
              <span>Cirurgia IA só nesta peça</span>
            </div>
            {[
              { id: 'rewrite_hook', label: 'Reescrever texto / 3 variações' },
              { id: 'regen_image', label: 'Regenerar imagem/fundo com IA' },
              { id: 'lipsync_clip', label: 'Aplicar Lip-Sync nesta cena' },
              { id: 'swap_sfx_fav', label: 'Trocar por SFX Favorito' },
            ].map((act) => (
              <button
                key={act.id}
                type="button"
                onClick={() => onTriggerGranularAi?.(selectedClip, act.id, act.label)}
                className="w-full text-left px-3 py-2 rounded-xl bg-[#050505] hover:bg-zinc-900 border border-gold-500/30 hover:border-gold-400 text-[11px] font-semibold text-zinc-200 flex items-center gap-2 transition"
              >
                <Sparkles className="w-3 h-3 text-gold-400 shrink-0" />
                <span>{act.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
