'use client';

import React from 'react';
import {
  Check,
  Clock,
  Layers,
  Sparkles,
  Volume2,
  Wand2,
  Camera,
  Eye,
} from 'lucide-react';
import type { CustomEffectOption, EffectStrategy } from '@/lib/planning-db';

export function EffectStrategyBadge({ strategy }: { strategy?: EffectStrategy }) {
  if (strategy === 'custom_new') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/15 border border-purple-400/40 text-[10px] font-black text-purple-200">
        <Wand2 className="w-2.5 h-2.5" />
        Efeito Novo
      </span>
    );
  }
  if (strategy === 'extend_catalog') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/40 text-[10px] font-black text-sky-200">
        <Sparkles className="w-2.5 h-2.5" />
        Estendido
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-[10px] font-bold text-zinc-300">
      <Layers className="w-2.5 h-2.5" />
      Catálogo
    </span>
  );
}

interface SceneEffectOptionsCardProps {
  options: CustomEffectOption[];
  selectedOptionId?: string;
  startSec?: number;
  endSec?: number;
  durationSec?: number;
  onSelectOption?: (optionId: string) => void;
  readOnly?: boolean;
}

export default function SceneEffectOptionsCard({
  options,
  selectedOptionId,
  startSec,
  endSec,
  durationSec,
  onSelectOption,
  readOnly = false,
}: SceneEffectOptionsCardProps) {
  if (!Array.isArray(options) || options.length === 0) return null;

  const activeId =
    selectedOptionId ||
    options.find((o) => o.recommended)?.id ||
    options[0]?.id;

  const timeRange =
    typeof startSec === 'number' && typeof endSec === 'number'
      ? `${startSec}s → ${endSec}s`
      : durationSec
        ? `${durationSec}s`
        : null;

  return (
    <div className="mt-2.5 pt-2.5 border-t border-zinc-800/80 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-gold-300 flex items-center gap-1.5">
          <Wand2 className="w-3 h-3 text-gold-400" />
          3 Opções de Efeito Sugeridas pela IA
        </span>
        {timeRange && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-800 text-[10px] font-mono text-zinc-300">
            <Clock className="w-2.5 h-2.5 text-gold-400" />
            Janela: {timeRange}
          </span>
        )}
      </div>

      <div className="space-y-2">
        {options.map((opt, idx) => {
          const isSelected = opt.id === activeId;
          const Tag = readOnly || !onSelectOption ? 'div' : 'button';

          return (
            <Tag
              key={opt.id || idx}
              {...(!readOnly && onSelectOption
                ? {
                    type: 'button' as const,
                    onClick: () => onSelectOption(opt.id),
                  }
                : {})}
              className={`w-full text-left p-3 rounded-xl border transition-all space-y-2 ${
                isSelected
                  ? 'bg-gradient-to-br from-gold-500/15 via-zinc-950 to-zinc-950 border-gold-400 shadow-[0_0_16px_rgba(212,175,55,0.12)]'
                  : 'bg-zinc-950/75 border-zinc-800/90 hover:border-zinc-700'
              } ${!readOnly && onSelectOption ? 'cursor-pointer' : ''}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-extrabold text-white">{opt.title}</span>
                  {opt.recommended && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/35 text-[9px] font-black text-emerald-300">
                      RECOMENDADA
                    </span>
                  )}
                  <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-[9px] font-bold text-zinc-400">
                    {opt.approach === 'custom_new' ? 'Efeito Novo' : 'Estendido'}
                  </span>
                </div>

                {isSelected && (
                  <span className="w-5 h-5 rounded-full bg-gold-500 text-black flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-1.5 text-[11px] leading-relaxed">
                <p className="text-zinc-300 flex items-start gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-gold-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-zinc-200">Visual:</strong> {opt.visualConcept}
                  </span>
                </p>
                <p className="text-zinc-300 flex items-start gap-1.5">
                  <Camera className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-zinc-200">Movimento:</strong> {opt.motionAndCamera}
                  </span>
                </p>
                <p className="text-zinc-300 flex items-start gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-zinc-200">SFX:</strong> {opt.sfxPlan}
                  </span>
                </p>
                {opt.narrativeReason && (
                  <p className="text-[10px] text-zinc-400 italic pl-5">
                    Por que funciona: {opt.narrativeReason}
                  </p>
                )}
              </div>
            </Tag>
          );
        })}
      </div>
    </div>
  );
}
