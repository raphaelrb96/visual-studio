'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { GripHorizontal, Monitor, Smartphone, Square, X } from 'lucide-react';

export interface StudioTimelineDockState {
  collapsed: boolean;
  toggleCollapse: () => void;
}

const StudioTimelineDockContext = createContext<StudioTimelineDockState | null>(null);

export function useStudioTimelineDock(): StudioTimelineDockState | null {
  return useContext(StudioTimelineDockContext);
}

export type StudioPreviewAspectRatio = '9:16' | '16:9' | '1:1';

export interface StudioFittedStageMetrics {
  width: number;
  height: number;
  aspectRatio: StudioPreviewAspectRatio;
}

export interface StudioFullscreenPreviewModalProps {
  /** Título exibido no cabeçalho superior */
  title: string;
  /** Subtítulo opcional no cabeçalho */
  subtitle?: string;
  /** Badges ou ícones opcionais à esquerda do título */
  headerBadges?: React.ReactNode;
  /** Botões de ação extras no cabeçalho (ex.: Copiar JSON, Usar Modelo) */
  headerActions?: React.ReactNode;
  /** Formato / Aspect Ratio ativo */
  aspectRatio: StudioPreviewAspectRatio;
  /** Callback ao alterar formato (9:16, 16:9, 1:1) */
  onChangeAspectRatio: (ratio: StudioPreviewAspectRatio) => void;
  /** Se falso, oculta o seletor de formato (padrão: true) */
  showFormatSelector?: boolean;
  /** Fecha o modal */
  onClose: () => void;
  /** Barra superior compacta opcional sobre o palco (ex.: Play/Pause, Mute, Seletor rápido) */
  stageTopBar?: React.ReactNode;
  /** Barra inferior compacta opcional sob o palco (ex.: pílulas de cena ou métricas rápidas) */
  stageBottomBar?: React.ReactNode;
  /** Renderizador do palco dentro da moldura proporcional que encolhe/cresce junto com a timeline */
  renderStage: (metrics: StudioFittedStageMetrics) => React.ReactNode;
  /** Painel direito rolável com detalhes, variáveis, controles e sliders */
  inspector: React.ReactNode;
  /** Super Timeline acoplada no rodapé (sempre visível e redimensionável verticalmente) */
  timeline: React.ReactNode;
  /** Altura inicial da Super Timeline em px (padrão: 224) */
  initialTimelineHeight?: number;
  /** Altura mínima obrigatória da Super Timeline em px (padrão: 184) */
  minTimelineHeight?: number;
  /** Altura máxima permitida da Super Timeline em px (padrão: 440, limitada também a 50vh) */
  maxTimelineHeight?: number;
  /** Largura da coluna de inspeção direita no desktop (padrão: lg:w-[410px] xl:w-[450px]) */
  inspectorWidthClassName?: string;
  /** Atributo de diagnóstico */
  modalId?: string;
}

const ASPECT_OPTIONS: Array<{
  id: StudioPreviewAspectRatio;
  label: string;
  hint: string;
  icon: typeof Smartphone;
}> = [
  { id: '9:16', label: '9:16', hint: 'Vertical (Reels / Shorts)', icon: Smartphone },
  { id: '16:9', label: '16:9', hint: 'Horizontal (YouTube)', icon: Monitor },
  { id: '1:1', label: '1:1', hint: 'Quadrado (Feed)', icon: Square },
];

function aspectToNumber(ratio: StudioPreviewAspectRatio): number {
  if (ratio === '16:9') return 16 / 9;
  if (ratio === '1:1') return 1;
  return 9 / 16;
}

/**
 * Modal de Detalhes 100% Fullscreen Imersivo (v11.4):
 * - Ocupa 100vw x 100vh (`fixed inset-0`) sem segunda dobra;
 * - Seletor de Formato integrado (`9:16`, `16:9`, `1:1`);
 * - Palco adaptativo via `ResizeObserver`: quando a timeline sobe e reduz a altura disponível,
 *   a largura e a altura do palco reduzem proporcionalmente preservando o formato exato;
 * - Super Timeline acoplada no rodapé com divisor arrastável verticalmente, com altura mínima
 *   obrigatória (`minTimelineHeight`) para nunca sumir e altura máxima segura para nunca esmagar o palco.
 */
export default function StudioFullscreenPreviewModal({
  title,
  subtitle,
  headerBadges,
  headerActions,
  aspectRatio,
  onChangeAspectRatio,
  showFormatSelector = true,
  onClose,
  stageTopBar,
  stageBottomBar,
  renderStage,
  inspector,
  timeline,
  initialTimelineHeight = 224,
  minTimelineHeight = 184,
  maxTimelineHeight = 440,
  inspectorWidthClassName = 'lg:w-[410px] xl:w-[450px]',
  modalId = 'studio-fullscreen-modal',
}: StudioFullscreenPreviewModalProps) {
  const stageHostRef = useRef<HTMLDivElement | null>(null);
  const [hostSize, setHostSize] = useState<{ w: number; h: number }>({ w: 480, h: 520 });
  const [viewportH, setViewportH] = useState<number>(
    typeof window !== 'undefined' ? window.innerHeight : 900
  );
  const [timelineHeight, setTimelineHeight] = useState<number>(initialTimelineHeight);
  const [timelineCollapsed, setTimelineCollapsed] = useState<boolean>(false);
  const [isDraggingSplitter, setIsDraggingSplitter] = useState(false);

  const toggleTimelineCollapse = useCallback(() => {
    setTimelineCollapsed((prev) => !prev);
  }, []);

  const effectiveMaxTimeline = Math.max(
    minTimelineHeight + 24,
    Math.min(maxTimelineHeight, Math.floor(viewportH * 0.5))
  );
  const clampedTimelineHeight = Math.max(
    minTimelineHeight,
    Math.min(effectiveMaxTimeline, timelineHeight)
  );

  // Bloqueia scroll da página por baixo e habilita Escape
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    const onResize = () => {
      setViewportH(window.innerHeight);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [onClose]);

  // Mantém altura dentro do clamp quando a janela redimensiona
  useEffect(() => {
    setTimelineHeight((prev) =>
      Math.max(minTimelineHeight, Math.min(effectiveMaxTimeline, prev))
    );
  }, [minTimelineHeight, effectiveMaxTimeline]);

  // Observa o espaço real do palco em tempo real (reage ao resize da janela e ao arraste da timeline)
  useEffect(() => {
    const el = stageHostRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setHostSize({ w: rect.width, h: rect.height });
      }
    };

    measure();
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Arraste vertical do divisor da Super Timeline (sobe e desce igual editor NLE tradicional)
  const handleStartDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      const startY = e.clientY;
      const startH = clampedTimelineHeight;
      setIsDraggingSplitter(true);

      const onMove = (ev: PointerEvent) => {
        const deltaY = startY - ev.clientY; // arrastar para cima aumenta a timeline
        const next = Math.max(
          minTimelineHeight,
          Math.min(effectiveMaxTimeline, Math.round(startH + deltaY))
        );
        setTimelineHeight(next);
      };

      const onUp = () => {
        setIsDraggingSplitter(false);
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    },
    [clampedTimelineHeight, minTimelineHeight, effectiveMaxTimeline]
  );

  // Calcula dimensão máxima exata do palco ocupando 100% do espaço útil sem margens desperdiçadas
  const ratio = aspectToNumber(aspectRatio);
  const availW = Math.max(120, hostSize.w - 4);
  const availH = Math.max(120, hostSize.h - 4);
  let fitW = availW;
  let fitH = fitW / ratio;
  if (fitH > availH) {
    fitH = availH;
    fitW = fitH * ratio;
  }
  const fittedMetrics: StudioFittedStageMetrics = {
    width: Math.max(96, Math.floor(fitW)),
    height: Math.max(96, Math.floor(fitH)),
    aspectRatio,
  };

  return (
    <div
      data-fullscreen-studio-modal="v11.4"
      data-modal-id={modalId}
      className="fixed inset-0 !m-0 z-[110] w-screen h-screen bg-[#060608] text-zinc-100 flex flex-col overflow-hidden"
    >
      {/* 1. CABEÇALHO SUPERIOR FIXO */}
      <header className="shrink-0 px-4 sm:px-5 py-3 border-b border-zinc-800/90 bg-[#0b0b0f] flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          {headerBadges && <div className="flex flex-wrap items-center gap-1.5 mb-1">{headerBadges}</div>}
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h2 className="text-sm sm:text-base font-black text-white truncate">{title}</h2>
            {subtitle && (
              <span className="hidden md:inline text-xs text-zinc-400 truncate">{subtitle}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap shrink-0">
          {/* Seletor de Formato / Aspect Ratio */}
          {showFormatSelector && (
            <div
              data-modal-format-selector="true"
              className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-zinc-950 border border-zinc-800"
              role="group"
              aria-label="Formato do palco"
            >
              {ASPECT_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = aspectRatio === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.hint}
                    onClick={() => onChangeAspectRatio(opt.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black transition-all ${
                      active
                        ? 'bg-gold-500 text-black shadow-sm'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {headerActions}

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar prévia em tela cheia"
            className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 2. ÁREA CENTRAL FLEXÍVEL (PALCO ADAPTATIVO + INSPECTOR ROLÁVEL) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Coluna do Palco Adaptativo */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#040406] relative overflow-hidden">
          {stageTopBar && (
            <div className="shrink-0 px-4 py-2 border-b border-zinc-900/90 bg-[#08080b] flex items-center justify-between gap-2 flex-wrap">
              {stageTopBar}
            </div>
          )}

          <div
            ref={stageHostRef}
            data-adaptive-stage-host="true"
            className="flex-1 min-h-0 w-full flex items-center justify-center p-0.5 overflow-hidden relative"
          >
            <div
              data-adaptive-stage-box="true"
              data-aspect-ratio={aspectRatio}
              style={{
                width: fittedMetrics.width,
                height: fittedMetrics.height,
              }}
              className="relative rounded-md overflow-hidden bg-[#09090b] shrink-0"
            >
              {renderStage(fittedMetrics)}
            </div>
          </div>

          {stageBottomBar && (
            <div className="shrink-0 px-4 py-2 border-t border-zinc-900/90 bg-[#08080b]">
              {stageBottomBar}
            </div>
          )}
        </section>

        {/* Coluna Direita de Inspeção / Propriedades / Sliders */}
        <aside
          className={`w-full ${inspectorWidthClassName} shrink-0 max-h-[34vh] lg:max-h-none border-t lg:border-t-0 lg:border-l border-zinc-800 bg-[#0a0a0d] overflow-y-auto p-4 sm:p-5 space-y-4`}
        >
          {inspector}
        </aside>
      </div>

      {/* 3. DIVISOR ARRASTÁVEL + SUPER TIMELINE SEMPRE VISÍVEL NO RODAPÉ (OU MICRO-BARRA QUANDO RECOLHIDA) */}
      <StudioTimelineDockContext.Provider
        value={{ collapsed: timelineCollapsed, toggleCollapse: toggleTimelineCollapse }}
      >
        <div
          data-resizable-timeline-dock="true"
          data-timeline-collapsed={timelineCollapsed ? 'true' : 'false'}
          className="shrink-0 flex flex-col bg-[#050505] border-t border-zinc-800 select-none"
        >
          {!timelineCollapsed && (
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Redimensionar altura da timeline"
              data-timeline-resizer="true"
              onPointerDown={handleStartDrag}
              onDoubleClick={() => setTimelineHeight(initialTimelineHeight)}
              title="Arraste para cima ou para baixo para ajustar a altura da Timeline (duplo clique restaura)"
              className={`h-3 w-full cursor-row-resize flex items-center justify-center gap-2 transition-colors border-b border-zinc-800/80 ${
                isDraggingSplitter
                  ? 'bg-gold-500/25 text-gold-300'
                  : 'bg-[#0e0e12] hover:bg-gold-500/15 text-zinc-500 hover:text-gold-300'
              }`}
            >
              <span className="w-10 h-1 rounded-full bg-current opacity-60" />
              <GripHorizontal className="w-3.5 h-3.5 opacity-80" />
              <span className="w-10 h-1 rounded-full bg-current opacity-60" />
            </div>
          )}

          <div
            style={{ height: timelineCollapsed ? 44 : clampedTimelineHeight }}
            className="w-full min-h-0 flex flex-col overflow-hidden transition-[height] duration-150"
          >
            {timeline}
          </div>
        </div>
      </StudioTimelineDockContext.Provider>
    </div>
  );
}
