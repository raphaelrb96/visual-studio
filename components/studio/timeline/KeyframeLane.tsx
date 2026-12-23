'use client';

import React from 'react';
import { Diamond, Plus, Trash2 } from 'lucide-react';
import type {
  KeyframePoint,
  KeyframeProperty,
  StudioTimelineClip,
} from '@/types/studio-timeline';

const PROPERTY_LABELS: Record<KeyframeProperty, string> = {
  x: 'Posição X',
  y: 'Posição Y',
  scaleX: 'Escala X',
  scaleY: 'Escala Y',
  rotationDeg: 'Rotação',
  opacity: 'Opacidade',
  volume: 'Volume',
  cameraYaw: 'Câmera Yaw',
  cameraPitch: 'Câmera Pitch',
  cameraDistance: 'Câmera Zoom',
  dofBlur: 'DoF Blur',
};

interface KeyframeLaneProps {
  clip: StudioTimelineClip;
  zoomPxPerSec: number;
  currentTimeSec: number;
  viewOnly?: boolean;
  onSeek: (timeSec: number) => void;
  onAddKeyframeAtPlayhead?: (clipId: string, property: KeyframeProperty) => void;
  onDeleteKeyframe?: (clipId: string, property: KeyframeProperty, keyframeId: string) => void;
}

export default function KeyframeLane({
  clip,
  zoomPxPerSec,
  currentTimeSec,
  viewOnly = false,
  onSeek,
  onAddKeyframeAtPlayhead,
  onDeleteKeyframe,
}: KeyframeLaneProps) {
  const entries = Object.entries(clip.keyframes || {}).filter(
    ([, pts]) => Array.isArray(pts) && pts.length > 0
  ) as Array<[KeyframeProperty, KeyframePoint[]]>;

  const defaultProps: KeyframeProperty[] =
    clip.kind === 'audio' ? ['volume'] : ['opacity', 'scaleX', 'x', 'y'];

  const rows: Array<[KeyframeProperty, KeyframePoint[]]> =
    entries.length > 0 ? entries : defaultProps.slice(0, 2).map((p) => [p, []]);

  const clipLeftPx = clip.startSec * zoomPxPerSec;
  const clipWidthPx = Math.max(24, clip.durationSec * zoomPxPerSec);
  const playheadInsideClip =
    currentTimeSec >= clip.startSec && currentTimeSec <= clip.startSec + clip.durationSec;

  return (
    <div className="bg-[#070709] border-t border-zinc-800/80 divide-y divide-zinc-900">
      {rows.map(([prop, points]) => (
        <div key={prop} className="relative h-6 flex items-center">
          {/* Rótulo fixo à esquerda dentro da faixa */}
          <div className="sticky left-2 z-10 inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-zinc-950/90 border border-zinc-800 text-[9px] font-mono text-zinc-400">
            <Diamond className="w-2.5 h-2.5 text-gold-400" />
            <span>{PROPERTY_LABELS[prop] || prop}</span>
            {!viewOnly && onAddKeyframeAtPlayhead && playheadInsideClip && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddKeyframeAtPlayhead(clip.id, prop);
                }}
                title={`Adicionar keyframe de ${PROPERTY_LABELS[prop]} no playhead`}
                className="ml-1 text-gold-400 hover:text-gold-300"
              >
                <Plus className="w-2.5 h-2.5" />
              </button>
            )}
          </div>

          {/* Linha base do clipe */}
          <div
            style={{ left: `${clipLeftPx}px`, width: `${clipWidthPx}px` }}
            className="absolute top-1/2 -translate-y-1/2 h-[1px] bg-gold-500/25 pointer-events-none"
          />

          {/* Losangos de Keyframe */}
          {points.map((pt) => {
            const absSec = clip.startSec + pt.offsetSec;
            const xPx = absSec * zoomPxPerSec;
            return (
              <div
                key={pt.id}
                style={{ left: `${xPx - 5}px` }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSeek(absSec);
                }}
                title={`${PROPERTY_LABELS[prop]}: ${pt.value} @ ${pt.offsetSec.toFixed(2)}s (${pt.easing})`}
                className="group/kf absolute top-1/2 -translate-y-1/2 z-10 cursor-pointer flex items-center"
              >
                <div className="w-2.5 h-2.5 rotate-45 bg-gold-400 border border-black shadow shadow-gold-500/40 hover:scale-125 transition" />
                {!viewOnly && onDeleteKeyframe && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteKeyframe(clip.id, prop, pt.id);
                    }}
                    title="Remover keyframe"
                    className="opacity-0 group-hover/kf:opacity-100 ml-1 p-0.5 rounded bg-zinc-950 text-red-400 hover:text-red-300 transition"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
