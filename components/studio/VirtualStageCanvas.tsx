'use client';

import React, { useEffect, useRef, useState } from 'react';

export type VirtualStageAspectRatio = '9:16' | '16:9' | '1:1';

export function getVirtualStageDimensions(aspectRatio: VirtualStageAspectRatio = '9:16'): {
  width: number;
  height: number;
} {
  if (aspectRatio === '16:9') return { width: 640, height: 360 };
  if (aspectRatio === '1:1') return { width: 480, height: 480 };
  return { width: 360, height: 640 };
}

interface VirtualStageCanvasProps {
  aspectRatio?: VirtualStageAspectRatio;
  className?: string;
  children: React.ReactNode;
}

/**
 * Palco Virtual Proporcional (v11.5):
 * Renderiza todo o conteúdo (efeitos, ambientes, personagens, objetos, headlines e legendas)
 * em resolução lógica fixa (`360×640` em 9:16, `640×360` em 16:9, `480×480` em 1:1) e aplica
 * `transform: scale(min(w/vw, h/vh))` em tempo real via `ResizeObserver`.
 *
 * Garante 100% WYSIWYG: ao arrastar a Super Timeline para cima/baixo ou trocar o tamanho da janela,
 * TODAS as fontes, margens, bordas e elementos encolhem ou crescem exatamente na mesma proporção
 * — jamais deixando legendas/headlines gigantes em quadros reduzidos.
 */
export default function VirtualStageCanvas({
  aspectRatio = '9:16',
  className = '',
  children,
}: VirtualStageCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const { width: vw, height: vh } = getVirtualStageDimensions(aspectRatio);
  const [scale, setScale] = useState<number>(1);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    const recalc = () => {
      // Usa clientWidth/clientHeight (dimensões de layout NÃO afetadas por CSS transform:scale ancestral,
      // evitando dupla escala 2x×2x em /stage-render e durante transições de zoom do SceneTransitionStage!)
      const w = el.clientWidth || el.offsetWidth;
      const h = el.clientHeight || el.offsetHeight;
      if (w > 0 && h > 0) {
        const s = Math.min(w / vw, h / vh);
        setScale(Number.isFinite(s) && s > 0 ? s : 1);
      }
    };

    recalc();
    const ro = new ResizeObserver(() => recalc());
    ro.observe(el);
    return () => ro.disconnect();
  }, [vw, vh]);

  return (
    <div
      ref={hostRef}
      data-virtual-stage="v11.5"
      data-virtual-width={vw}
      data-virtual-height={vh}
      className={`relative w-full h-full overflow-hidden bg-[#09090B] select-none ${className}`}
    >
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: `${vw}px`,
          height: `${vh}px`,
          transform: `translate(-50%, -50%) scale(${scale})`,
          transformOrigin: 'center center',
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </div>
  );
}
