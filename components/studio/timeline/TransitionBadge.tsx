'use client';

import React from 'react';
import { Zap, X } from 'lucide-react';
import type { ClipTransitionConfig } from '@/types/studio-timeline';

interface TransitionBadgeProps {
  transition: ClipTransitionConfig;
  leftPx: number;
  selected?: boolean;
  viewOnly?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
}

export default function TransitionBadge({
  transition,
  leftPx,
  selected = false,
  viewOnly = false,
  onClick,
  onRemove,
}: TransitionBadgeProps) {
  return (
    <div
      style={{ left: `${Math.max(0, leftPx - 14)}px` }}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      title={`Transição: ${transition.transitionId} (${transition.durationSec.toFixed(2)}s)`}
      className={`group/tr absolute top-1/2 -translate-y-1/2 z-20 flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[9px] font-mono font-bold cursor-pointer transition shadow-md ${
        selected
          ? 'bg-gold-500 text-black border-gold-300 shadow-gold-500/30'
          : 'bg-[#121216]/95 text-gold-300 border-gold-500/50 hover:border-gold-400 hover:bg-zinc-900'
      }`}
    >
      <Zap className="w-2.5 h-2.5 shrink-0" />
      <span className="max-w-[64px] truncate">{transition.transitionId}</span>
      {!viewOnly && onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="opacity-0 group-hover/tr:opacity-100 ml-0.5 hover:text-red-400 transition"
          title="Remover transição"
        >
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </div>
  );
}
