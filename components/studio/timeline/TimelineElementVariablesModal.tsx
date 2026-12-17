'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Box,
  Clock,
  Copy,
  Image as ImageIcon,
  Layers,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import {
  getDefaultVariablesForKind,
  LAYER_KIND_META,
  StudioLayerKind,
  StudioTimelineClip,
  StudioVariableField,
} from '@/types/studio-timeline';

interface TimelineElementVariablesModalProps {
  clip: StudioTimelineClip | null;
  totalDurationSec: number;
  onClose: () => void;
  onSave: (updated: StudioTimelineClip) => void;
  onDuplicate?: (clip: StudioTimelineClip) => void;
  onDelete?: (clipId: string) => void;
  onTestAudio?: (clip: StudioTimelineClip) => void;
}

function getKindIcon(kind: StudioLayerKind) {
  switch (kind) {
    case 'effect':
      return <Layers className="w-4 h-4 text-gold-400" />;
    case 'text':
      return <Type className="w-4 h-4 text-gold-400" />;
    case 'media':
      return <ImageIcon className="w-4 h-4 text-gold-400" />;
    case '3d':
      return <Box className="w-4 h-4 text-gold-400" />;
    case 'audio':
      return <Volume2 className="w-4 h-4 text-gold-400" />;
  }
}

export default function TimelineElementVariablesModal({
  clip,
  totalDurationSec,
  onClose,
  onSave,
  onDuplicate,
  onDelete,
  onTestAudio,
}: TimelineElementVariablesModalProps) {
  const [mounted, setMounted] = useState(false);
  const [draft, setDraft] = useState<StudioTimelineClip | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!clip) {
      setDraft(null);
      return;
    }
    const defaults = getDefaultVariablesForKind(clip.kind, clip);
    setDraft({
      ...clip,
      variables: { ...defaults.variables, ...(clip.variables || {}) },
      variableSchema:
        clip.variableSchema && clip.variableSchema.length > 0
          ? clip.variableSchema
          : defaults.schema,
    });
  }, [clip]);

  if (!mounted || !clip || !draft) return null;

  const schema: StudioVariableField[] =
    draft.variableSchema && draft.variableSchema.length > 0
      ? draft.variableSchema
      : getDefaultVariablesForKind(draft.kind, draft).schema;

  const setVariable = (key: string, value: string | number | boolean) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            variables: {
              ...prev.variables,
              [key]: value,
            },
          }
        : prev
    );
  };

  const handleResetVariables = () => {
    const defaults = getDefaultVariablesForKind(draft.kind, clip);
    setDraft((prev) => (prev ? { ...prev, variables: defaults.variables } : prev));
  };

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanStart = Math.max(0, Number(draft.startSec) || 0);
    const cleanDur = Math.max(0.15, Number(draft.durationSec) || 0.5);
    onSave({
      ...draft,
      startSec: Number(cleanStart.toFixed(3)),
      durationSec: Number(cleanDur.toFixed(3)),
      mediaUrl:
        typeof draft.variables.mediaUrl === 'string'
          ? draft.variables.mediaUrl
          : draft.mediaUrl,
      audioUrl:
        typeof draft.variables.audioUrl === 'string'
          ? draft.variables.audioUrl
          : draft.audioUrl,
      model3dUrl:
        typeof draft.variables.model3dUrl === 'string'
          ? draft.variables.model3dUrl
          : draft.model3dUrl,
      volume:
        typeof draft.variables.volume === 'number'
          ? draft.variables.volume
          : draft.volume,
    });
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#0a0a0a] border border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-zinc-800 bg-[#050505] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-gold-500/40 flex items-center justify-center shrink-0">
              {getKindIcon(draft.kind)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-gold-500/15 border border-gold-500/30 text-[10px] font-mono font-bold text-gold-400 uppercase">
                  {LAYER_KIND_META[draft.kind].label}
                </span>
                <span className="text-[11px] font-mono text-zinc-500 truncate">
                  {Math.round(draft.startSec * 1000)}ms →{' '}
                  {Math.round((draft.startSec + draft.durationSec) * 1000)}ms
                </span>
              </div>
              <h3 className="text-sm font-bold text-white truncate mt-0.5">{draft.label}</h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleApply} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Identificação + Timing */}
          <div className="p-4 rounded-xl bg-[#050505] border border-zinc-800/90 space-y-3">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              <Clock className="w-3.5 h-3.5 text-gold-400" />
              <span>Identificação &amp; Tempo na Timeline</span>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Nome / Rótulo do Elemento
              </label>
              <input
                type="text"
                value={draft.label}
                onChange={(e) => setDraft({ ...draft, label: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500/60"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Início (segundos)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  max={Math.max(60, totalDurationSec)}
                  value={draft.startSec}
                  onChange={(e) =>
                    setDraft({ ...draft, startSec: Math.max(0, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white focus:outline-none focus:border-gold-500/60"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                  Duração (segundos)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0.15}
                  max={Math.max(120, totalDurationSec)}
                  value={draft.durationSec}
                  onChange={(e) =>
                    setDraft({ ...draft, durationSec: Math.max(0.15, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white focus:outline-none focus:border-gold-500/60"
                />
              </div>
            </div>
          </div>

          {/* Variáveis do Elemento */}
          <div className="p-4 rounded-xl bg-[#050505] border border-zinc-800/90 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                <Sliders className="w-3.5 h-3.5 text-gold-400" />
                <span>Variáveis do Elemento ({schema.length})</span>
              </div>
              <button
                type="button"
                onClick={handleResetVariables}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-400 hover:text-gold-400 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restaurar padrão</span>
              </button>
            </div>

            <div className="space-y-3">
              {schema.map((field) => {
                const val = draft.variables[field.key] ?? field.defaultValue ?? '';

                if (field.type === 'textarea') {
                  return (
                    <div key={field.key}>
                      <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                        {field.label}
                      </label>
                      <textarea
                        rows={2}
                        value={String(val)}
                        onChange={(e) => setVariable(field.key, e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500/60"
                      />
                    </div>
                  );
                }

                if (field.type === 'range') {
                  const numVal = Number(val) || 0;
                  return (
                    <div key={field.key}>
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-semibold text-zinc-300">{field.label}</span>
                        <span className="font-mono text-gold-400 font-bold">{numVal}</span>
                      </div>
                      <input
                        type="range"
                        min={field.min ?? 0}
                        max={field.max ?? 100}
                        step={field.step ?? 1}
                        value={numVal}
                        onChange={(e) => setVariable(field.key, Number(e.target.value))}
                        className="w-full accent-gold-500"
                      />
                    </div>
                  );
                }

                if (field.type === 'boolean') {
                  const checked = Boolean(val);
                  return (
                    <label
                      key={field.key}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-900/70 border border-zinc-800 cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-zinc-200">{field.label}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => setVariable(field.key, e.target.checked)}
                        className="w-4 h-4 accent-gold-500"
                      />
                    </label>
                  );
                }

                if (field.type === 'select' && field.options) {
                  return (
                    <div key={field.key}>
                      <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                        {field.label}
                      </label>
                      <select
                        value={String(val)}
                        onChange={(e) => setVariable(field.key, e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500/60"
                      >
                        {field.options.map((opt) => (
                          <option key={opt.value} value={opt.value} className="bg-zinc-900">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                }

                if (field.type === 'color') {
                  return (
                    <div key={field.key} className="flex items-center justify-between gap-3">
                      <label className="text-[11px] font-semibold text-zinc-300">
                        {field.label}
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={String(val || '#d4af37')}
                          onChange={(e) => setVariable(field.key, e.target.value)}
                          className="w-8 h-8 rounded bg-transparent border border-zinc-700 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={String(val || '#d4af37')}
                          onChange={(e) => setVariable(field.key, e.target.value)}
                          className="w-24 px-2 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-mono text-white"
                        />
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={field.key}>
                    <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                      {field.label}
                    </label>
                    <input
                      type={field.type === 'number' ? 'number' : 'text'}
                      step={field.step}
                      min={field.min}
                      max={field.max}
                      value={String(val)}
                      onChange={(e) =>
                        setVariable(
                          field.key,
                          field.type === 'number' ? Number(e.target.value) : e.target.value
                        )
                      }
                      className="w-full px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-none focus:border-gold-500/60"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800">
            <div className="flex items-center gap-2">
              {draft.kind === 'audio' && onTestAudio && (
                <button
                  type="button"
                  onClick={() => onTestAudio(draft)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-gold-400"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Ouvir Áudio</span>
                </button>
              )}
              {onDuplicate && (
                <button
                  type="button"
                  onClick={() => {
                    onDuplicate(draft);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Duplicar</span>
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(draft.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-400 hover:text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remover</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-400 to-gold-500 text-black text-xs font-extrabold shadow-lg shadow-gold-500/20 hover:brightness-110"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Aplicar Variáveis</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
