'use client';

import React, { useState } from 'react';
import { AlignLeft, Plus, Type } from 'lucide-react';
import type { TimelineWordTiming } from '@/types/studio-timeline';
import {
  attachAssetDragData,
  type DraggableEditorAsset,
} from '@/lib/studio-editor/dnd-protocol';

interface TextTranscriptDrawerProps {
  narrationWords?: TimelineWordTiming[];
  currentTimeSec: number;
  onSeek: (timeSec: number) => void;
  onAddTextAsset: (asset: DraggableEditorAsset) => void;
}

const QUICK_TEXT_PRESETS: Array<{ id: string; label: string; kind: string; sample: string }> = [
  { id: 'txt-headline', label: 'Headline de Impacto', kind: 'headline', sample: 'GANCHO PRINCIPAL' },
  { id: 'txt-caption', label: 'Legenda Cinética (Karaoke)', kind: 'caption', sample: 'Sincronizada à voz' },
  { id: 'txt-topic', label: 'Tópico Numerado', kind: 'topic', sample: '01 · Ponto Chave' },
  { id: 'txt-checklist', label: 'Checklist Animado', kind: 'checklist-block', sample: '✓ Item validado' },
  { id: 'txt-code', label: 'Bloco de Código', kind: 'code-block', sample: 'const video = "4K";' },
];

export default function TextTranscriptDrawer({
  narrationWords = [],
  currentTimeSec,
  onSeek,
  onAddTextAsset,
}: TextTranscriptDrawerProps) {
  const [subTab, setSubTab] = useState<'presets' | 'transcript'>('presets');

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-3 py-2.5 border-b border-zinc-800 bg-[#050505] space-y-2 shrink-0">
        <div className="text-xs font-black text-zinc-100">Textos & Transcrição Viva</div>
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-zinc-900 border border-zinc-800">
          <button
            type="button"
            onClick={() => setSubTab('presets')}
            className={`py-1 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition ${
              subTab === 'presets' ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Type className="w-3 h-3" />
            <span>Blocos</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('transcript')}
            className={`py-1 rounded-md text-[10px] font-bold flex items-center justify-center gap-1 transition ${
              subTab === 'transcript' ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <AlignLeft className="w-3 h-3" />
            <span>Transcrição ({narrationWords.length})</span>
          </button>
        </div>
      </div>

      {subTab === 'presets' ? (
        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {QUICK_TEXT_PRESETS.map((preset) => {
            const asset: DraggableEditorAsset = {
              kind: 'text',
              id: preset.id,
              label: preset.label,
              durationSec: 3.5,
              variables: { text: preset.sample, textKind: preset.kind },
            };
            return (
              <div
                key={preset.id}
                draggable
                onDragStart={(e) => attachAssetDragData(e, asset)}
                className="p-3 rounded-xl bg-[#050505] hover:bg-zinc-900 border border-zinc-800 hover:border-gold-500/40 transition cursor-grab flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-zinc-100 truncate">{preset.label}</div>
                  <div className="text-[10px] text-zinc-400 truncate mt-0.5">{preset.sample}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onAddTextAsset(asset)}
                  className="p-1.5 rounded-lg bg-zinc-900 hover:bg-gold-500 text-zinc-300 hover:text-black border border-zinc-800 transition shrink-0"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3">
          {narrationWords.length === 0 ? (
            <div className="py-8 text-center text-[11px] text-zinc-500">
              Nenhuma palavra sincronizada ainda. Assim que o Passo 2 (TTS) concluir, cada palavra aparecerá aqui clicável.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1 leading-relaxed">
              {narrationWords.map((w, idx) => {
                const isActive = currentTimeSec >= w.startSec && currentTimeSec <= w.endSec;
                return (
                  <button
                    key={`${w.word}_${w.startSec}_${idx}`}
                    type="button"
                    onClick={() => onSeek(w.startSec)}
                    title={`${w.startSec.toFixed(2)}s → ${w.endSec.toFixed(2)}s`}
                    className={`px-1.5 py-0.5 rounded text-xs transition ${
                      isActive
                        ? 'bg-gold-500 text-black font-black shadow-sm shadow-gold-500/40'
                        : 'bg-zinc-900/80 hover:bg-zinc-800 text-zinc-200'
                    }`}
                  >
                    {w.word}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
