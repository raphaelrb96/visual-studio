'use client';

import React from 'react';
import { Clapperboard, Clock, Plus, Sparkles } from 'lucide-react';
import type { StudioTimelineClip } from '@/types/studio-timeline';

interface ScenesPanelProps {
  clips: StudioTimelineClip[];
  currentTimeSec: number;
  selectedClipId: string | null;
  onJumpToScene: (clip: StudioTimelineClip) => void;
  onAddScene?: () => void;
}

export default function ScenesPanel({
  clips,
  currentTimeSec,
  selectedClipId,
  onJumpToScene,
  onAddScene,
}: ScenesPanelProps) {
  const sceneClips = [...clips]
    .filter((c) => c.kind === 'effect')
    .sort((a, b) => a.startSec - b.startSec);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="px-3 py-2.5 border-b border-zinc-800 bg-[#050505] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
          <Clapperboard className="w-3.5 h-3.5 text-gold-400" />
          <span>Cenas ({sceneClips.length})</span>
        </div>
        {onAddScene && (
          <button
            type="button"
            onClick={onAddScene}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-gold-500/40 text-[10px] font-bold text-gold-400"
          >
            <Plus className="w-3 h-3" />
            <span>Nova Cena</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {sceneClips.length === 0 ? (
          <div className="text-center py-8 px-3 text-xs text-zinc-500">
            Nenhuma cena adicionada na timeline ainda.
          </div>
        ) : (
          sceneClips.map((sc, idx) => {
            const isCurrent =
              currentTimeSec >= sc.startSec && currentTimeSec < sc.startSec + sc.durationSec;
            const isSelected = selectedClipId === sc.id;
            const headline = String(sc.variables?.headline || sc.label);
            const subtitle = String(sc.variables?.subtitle || sc.detail || '');

            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onJumpToScene(sc)}
                className={`w-full text-left p-3 rounded-xl border transition-all space-y-1.5 ${
                  isSelected
                    ? 'bg-gold-500/10 border-gold-400'
                    : isCurrent
                      ? 'bg-zinc-900 border-gold-500/50'
                      : 'bg-[#050505] border-zinc-800/90 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-gold-400">
                    <Sparkles className="w-3 h-3" />
                    Cena {idx + 1}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono text-zinc-400">
                    <Clock className="w-3 h-3" />
                    {sc.startSec.toFixed(1)}s · {sc.durationSec.toFixed(1)}s
                  </span>
                </div>
                <p className="text-xs font-bold text-zinc-100 truncate">{headline}</p>
                {subtitle && <p className="text-[11px] text-zinc-400 line-clamp-2">{subtitle}</p>}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
