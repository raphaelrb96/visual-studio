'use client';

import React, { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import type { LayerTransform } from '@/types/studio-timeline';

export type SafeZonePreset = 'off' | 'tiktok_reels' | 'youtube_16_9';

interface InteractiveStageOverlayProps {
  stageWidthPx: number;
  stageHeightPx: number;
  selectedLabel?: string | null;
  transform: LayerTransform | null;
  safeZone?: SafeZonePreset;
  disabled?: boolean;
  onChangeTransform?: (next: LayerTransform) => void;
}

export default function InteractiveStageOverlay({
  stageWidthPx,
  stageHeightPx,
  selectedLabel,
  transform,
  safeZone = 'off',
  disabled = false,
  onChangeTransform,
}: InteractiveStageOverlayProps) {
  const [snapX, setSnapX] = useState(false);
  const [snapY, setSnapY] = useState(false);

  const dragRef = useRef<{
    mode: 'move' | 'scale' | 'rotate';
    startX: number;
    startY: number;
    orig: LayerTransform;
  } | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const act = dragRef.current;
      if (!act || !onChangeTransform) return;

      const dx = e.clientX - act.startX;
      const dy = e.clientY - act.startY;

      if (act.mode === 'move') {
        let nextX = act.orig.x + (dx / Math.max(1, stageWidthPx)) * 100;
        let nextY = act.orig.y + (dy / Math.max(1, stageHeightPx)) * 100;

        // Snap magnético no centro (0%)
        const hitX = Math.abs(nextX) < 2.2;
        const hitY = Math.abs(nextY) < 2.2;
        if (hitX) nextX = 0;
        if (hitY) nextY = 0;
        setSnapX(hitX);
        setSnapY(hitY);

        onChangeTransform({
          ...act.orig,
          x: Number(nextX.toFixed(2)),
          y: Number(nextY.toFixed(2)),
        });
      } else if (act.mode === 'scale') {
        const delta = (dx - dy) / 180;
        const nextScale = Math.max(0.15, Math.min(4, Number((act.orig.scaleX + delta).toFixed(3))));
        onChangeTransform({
          ...act.orig,
          scaleX: nextScale,
          scaleY: nextScale,
        });
      } else if (act.mode === 'rotate') {
        let nextRot = act.orig.rotationDeg + dx * 0.6;
        if (e.shiftKey) nextRot = Math.round(nextRot / 15) * 15;
        onChangeTransform({
          ...act.orig,
          rotationDeg: Number(nextRot.toFixed(1)),
        });
      }
    };

    const onUp = () => {
      dragRef.current = null;
      setSnapX(false);
      setSnapY(false);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [stageWidthPx, stageHeightPx, onChangeTransform]);

  return (
    <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden">
      {/* Zonas Seguras (TikTok / Reels / Shorts ou YouTube 16:9) */}
      {safeZone === 'tiktok_reels' && (
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 inset-x-0 h-[11%] bg-rose-500/10 border-b border-dashed border-rose-400/40 flex items-end justify-center pb-1">
            <span className="text-[8px] font-mono uppercase text-rose-300/80">Topo UI</span>
          </div>
          <div className="absolute bottom-0 inset-x-0 h-[22%] bg-rose-500/10 border-t border-dashed border-rose-400/40 flex items-start justify-center pt-1">
            <span className="text-[8px] font-mono uppercase text-rose-300/80">Legenda / CTA UI</span>
          </div>
          <div className="absolute right-0 top-[25%] bottom-[22%] w-[16%] bg-rose-500/10 border-l border-dashed border-rose-400/40" />
        </div>
      )}

      {safeZone === 'youtube_16_9' && (
        <div className="absolute inset-[5%] border border-dashed border-cyan-400/45 rounded pointer-events-none">
          <span className="absolute top-1 left-2 text-[8px] font-mono uppercase text-cyan-300/80">
            Title Safe 90%
          </span>
        </div>
      )}

      {/* Guias Magnéticas de Centro */}
      {snapX && (
        <div className="absolute top-0 bottom-0 left-1/2 w-px bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.85)]" />
      )}
      {snapY && (
        <div className="absolute left-0 right-0 top-1/2 h-px bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.85)]" />
      )}

      {/* Transform Gizmo da Camada Selecionada */}
      {transform && !disabled && onChangeTransform && (
        <div
          style={{
            left: `${50 + transform.x}%`,
            top: `${50 + transform.y}%`,
            transform: `translate(-50%, -50%) rotate(${transform.rotationDeg}deg) scale(${transform.scaleX}, ${transform.scaleY})`,
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            dragRef.current = {
              mode: 'move',
              startX: e.clientX,
              startY: e.clientY,
              orig: { ...transform },
            };
          }}
          className="pointer-events-auto absolute w-[58%] h-[42%] border border-gold-400/90 bg-gold-500/[0.03] cursor-move rounded-sm shadow-[0_0_12px_rgba(212,175,55,0.2)]"
        >
          {/* Etiqueta da camada */}
          {selectedLabel && (
            <div className="absolute -top-5 left-0 px-1.5 py-0.5 rounded bg-gold-500 text-black text-[9px] font-mono font-black truncate max-w-[160px] pointer-events-none">
              {selectedLabel}
            </div>
          )}

          {/* Alça de Rotação (Topo) */}
          <button
            type="button"
            title="Arraste para rotacionar (Shift = 15°)"
            onMouseDown={(e) => {
              e.stopPropagation();
              dragRef.current = {
                mode: 'rotate',
                startX: e.clientX,
                startY: e.clientY,
                orig: { ...transform },
              };
            }}
            className="absolute -top-7 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-zinc-950 border border-gold-400 text-gold-300 flex items-center justify-center cursor-grab shadow"
          >
            <RotateCw className="w-2.5 h-2.5" />
          </button>

          {/* 4 Alças de Escala nos Cantos */}
          {[
            '-top-1.5 -left-1.5 cursor-nwse-resize',
            '-top-1.5 -right-1.5 cursor-nesw-resize',
            '-bottom-1.5 -left-1.5 cursor-nesw-resize',
            '-bottom-1.5 -right-1.5 cursor-nwse-resize',
          ].map((pos, idx) => (
            <div
              key={idx}
              onMouseDown={(e) => {
                e.stopPropagation();
                dragRef.current = {
                  mode: 'scale',
                  startX: e.clientX,
                  startY: e.clientY,
                  orig: { ...transform },
                };
              }}
              className={`absolute ${pos} w-3 h-3 rounded-sm bg-gold-400 border border-black shadow`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
