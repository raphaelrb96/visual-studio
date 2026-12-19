'use client';

import React, { useMemo } from 'react';
import {
  computeSceneTransitionFrame,
  type SceneTransitionId,
} from '@/lib/studio-2d/motion-transitions';
import { getVirtualStageDimensions } from './VirtualStageCanvas';
import type { WorldAspectRatio } from '@/lib/procedural-world';

export interface SceneTransitionStageProps {
  /** Renderiza a cena atual (sempre visível; durante transição é a cena que está entrando) */
  renderIncoming: () => React.ReactNode;
  /** Renderiza a cena anterior (visível apenas durante [0, transitionDurationSec]) */
  renderOutgoing?: (() => React.ReactNode) | null;
  /** Tipo de transição de entrada da cena atual */
  transitionId?: SceneTransitionId;
  /** Duração da transição em segundos (ex.: 0.46s) */
  transitionDurationSec?: number;
  /** Tempo local dentro da cena atual (em segundos) */
  localTimeSec: number;
  /** Formato do palco (9:16 | 16:9 | 1:1) */
  aspectRatio?: WorldAspectRatio;
  /** Cor de destaque da marca/estilo para fios luminosos, iris e track matte */
  accentColor?: string;
  /** Palavra de destaque para transição `track-matte-zoom` */
  accentWord?: string;
  /** ID único para filtros SVG */
  uid?: string;
  /** Ativa acabamento sutil de Film Grain cinematográfico */
  enableGrain?: boolean;
  className?: string;
}

/**
 * SceneTransitionStage v12.0
 *
 * Envolve o palco de cenas para executar transições reais entre Cena A (saindo) e Cena B (entrando)
 * com curvas expo/quart, Motion Blur direcional SVG, Match Cut, Track Matte, Diagonal Wipe e Glitch Slice.
 * 100% determinístico em função de `localTimeSec` (idêntico no Preview Live e no Render MP4).
 */
export default function SceneTransitionStage({
  renderIncoming,
  renderOutgoing,
  transitionId = 'cut',
  transitionDurationSec = 0.46,
  localTimeSec,
  aspectRatio = '9:16',
  accentColor = '#F97316',
  accentWord = 'MOTION',
  uid = 'vs-tr',
  enableGrain = true,
  className = '',
}: SceneTransitionStageProps) {
  const { width: stageW, height: stageH } = getVirtualStageDimensions(aspectRatio);
  const effectiveDur = transitionId === 'cut' ? 0 : Math.max(0, transitionDurationSec);
  const isTransitioning =
    Boolean(renderOutgoing) &&
    effectiveDur > 0.02 &&
    localTimeSec >= 0 &&
    localTimeSec < effectiveDur;

  const progress01 = isTransitioning
    ? Math.max(0, Math.min(1, localTimeSec / effectiveDur))
    : 1;

  const trFrame = useMemo(() => {
    if (!isTransitioning) return null;
    return computeSceneTransitionFrame({
      transitionId,
      progress01,
      stageW,
      stageH,
      accentColor,
      accentWord,
      uid,
    });
  }, [isTransitioning, transitionId, progress01, stageW, stageH, accentColor, accentWord, uid]);

  return (
    <div
      data-scene-transition={isTransitioning ? transitionId : 'settled'}
      className={`relative w-full h-full overflow-hidden bg-[#09090B] ${className}`}
    >
      {/* Definições SVG globais de Motion Blur Direcional durante a transição */}
      {trFrame && trFrame.svgFilterDefs && (
        <svg
          width="0"
          height="0"
          aria-hidden="true"
          className="absolute pointer-events-none"
          dangerouslySetInnerHTML={{ __html: `<defs>${trFrame.svgFilterDefs}</defs>` }}
        />
      )}

      {/* Cena Anterior (Outgoing) */}
      {isTransitioning && renderOutgoing && trFrame && (
        <div style={trFrame.outgoingStyle} className="pointer-events-none">
          {renderOutgoing()}
        </div>
      )}

      {/* Cena Atual (Incoming / Settled) */}
      <div style={trFrame ? trFrame.incomingStyle : { position: 'absolute', inset: 0, zIndex: 2 }}>
        {renderIncoming()}
      </div>

      {/* Overlay Geométrico da Transição (Wipe Beam, Match Cut Iris, Track Matte Window, Glitch Slices) */}
      {trFrame && trFrame.overlayMarkup && (
        <svg
          viewBox={`0 0 ${stageW} ${stageH}`}
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none z-40"
          dangerouslySetInnerHTML={{ __html: trFrame.overlayMarkup }}
        />
      )}

      {/* Acabamento Cinematográfico sutil: Film Grain (tira aspecto plástico) */}
      {enableGrain && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none z-50 opacity-[0.045] mix-blend-overlay"
          style={{
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.65) 0.6px, transparent 0.6px), radial-gradient(rgba(0,0,0,0.65) 0.6px, transparent 0.6px)',
            backgroundSize: '3px 3px',
            backgroundPosition: '0 0, 1.5px 1.5px',
          }}
        />
      )}
    </div>
  );
}
