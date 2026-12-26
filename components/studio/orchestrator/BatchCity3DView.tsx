'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Bot,
  Compass,
  Cpu,
  ExternalLink,
  Layers,
  RotateCcw,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CyberCityEngine } from '@/lib/studio-3d/cyber-city/city-engine';
import {
  ORDERED_TOWER_IDS,
  STATUS_VISUAL_CSS,
  TOWER_DEFINITIONS,
  type BatchVisualItem,
  type CameraPresetId,
  type CityQualityTier,
  type CityTelemetryStats,
  type PickableMeta,
} from '@/lib/studio-3d/cyber-city/types';

export interface BatchCity3DViewProps {
  batchTitle: string;
  items: BatchVisualItem[];
  brandIdByBatchId?: Record<string, string>;
  isAdmin?: boolean;
  onRetryItem?: (batchId: string, itemIndex: number) => void;
}

const QUALITY_LABELS: Record<CityQualityTier, string> = {
  high: 'Ultra · GTAO+Bloom',
  medium: 'Equilibrado · Bloom',
  low: 'Performance',
};

/**
 * MODO ESCALA EM LOTE (BATCH SCALE)
 * Reutiliza 100% o mesmo CyberCityEngine + ModularGlassContainer (com InstancedMesh para 100+ itens)
 * empilhando os trabalhos em lote ao redor do Orquestrador Supremo ÚNICO (Singleton).
 */
export function BatchCity3DView({
  batchTitle,
  items,
  brandIdByBatchId = {},
  isAdmin = false,
  onRetryItem,
}: BatchCity3DViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CyberCityEngine | null>(null);

  const [selectedItemId, setSelectedItemId] = useState<string>('');
  const [hovered, setHovered] = useState<{ meta: PickableMeta; x: number; y: number } | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [qualityTier, setQualityTier] = useState<CityQualityTier>('high');
  const [telemetry, setTelemetry] = useState<CityTelemetryStats>({
    fps: 60,
    drawCalls: 0,
    triangles: 0,
    containerCount: items.length,
    qualityTier: 'high',
  });

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) || null,
    [items, selectedItemId]
  );

  const statsSummary = useMemo(() => {
    const running = items.filter((i) => i.status === 'running').length;
    const done = items.filter((i) => i.status === 'done').length;
    const queued = items.filter((i) => i.status === 'queued').length;
    const error = items.filter((i) => i.status === 'error').length;
    return { running, done, queued, error };
  }, [items]);

  // Instancia o CyberCityEngine UMA única vez
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new CyberCityEngine(
      container,
      {
        onSelect: (meta) => {
          if (meta.kind === 'orchestrator') {
            setSelectedItemId('');
            setActivePreset('orchestrator');
            engine.focusPreset('orchestrator');
            return;
          }
          setSelectedItemId(meta.selectionId);
        },
        onHover: (hoverState) => setHovered(hoverState),
        onTelemetry: (stats) => {
          setTelemetry(stats);
          setQualityTier(stats.qualityTier);
        },
      },
      'high'
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sincronização incremental dos contêineres empilhados
  useEffect(() => {
    engineRef.current?.syncSnapshot({
      mode: 'batch_scale',
      batchTitle,
      items,
      selectedItemId,
    });
  }, [batchTitle, items, selectedItemId]);

  const handleFocusPreset = (preset: CameraPresetId) => {
    setActivePreset(preset);
    engineRef.current?.focusPreset(preset);
  };

  const cycleQualityTier = () => {
    const next: CityQualityTier =
      qualityTier === 'high' ? 'medium' : qualityTier === 'medium' ? 'low' : 'high';
    setQualityTier(next);
    engineRef.current?.setQualityTier(next);
  };

  const editorBase = isAdmin ? '/admin/create' : '/create';
  const planBase = isAdmin ? '/admin/planning' : '/planning';

  return (
    <div className="relative w-full h-[680px] rounded-2xl border border-zinc-800 bg-[#05070e] overflow-hidden select-none shadow-2xl">
      <div ref={mountRef} className="w-full h-full" />

      {/* HUD Superior: Métricas de Escala + Telemetria GPU */}
      <div className="absolute top-3 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-xl bg-[#070912]/90 border border-zinc-800/90 backdrop-blur-md text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-black text-amber-300">
            <Layers className="w-3.5 h-3.5" />
            Modo Escala · {items.length} Contêineres
          </span>
          <span className="text-zinc-600">|</span>
          <span className="text-amber-300 font-mono">{statsSummary.running} rodando</span>
          <span className="text-emerald-400 font-mono">{statsSummary.done} prontos</span>
          <span className="text-zinc-400 font-mono">{statsSummary.queued} fila</span>
          {statsSummary.error > 0 && (
            <span className="text-rose-400 font-mono">{statsSummary.error} erro</span>
          )}
        </div>

        <button
          type="button"
          onClick={cycleQualityTier}
          className="pointer-events-auto inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#070912]/90 border border-zinc-800/90 hover:border-amber-500/40 backdrop-blur-md text-[10px] font-mono text-zinc-300 transition"
        >
          <Cpu className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-emerald-400 font-bold">{telemetry.fps} FPS</span>
          <span className="text-zinc-600">|</span>
          <span>{telemetry.drawCalls} draws</span>
          <span className="text-zinc-600 hidden sm:inline">|</span>
          <span className="text-amber-300 hidden sm:inline">{QUALITY_LABELS[qualityTier]}</span>
        </button>
      </div>

      {/* Painel Lateral do Contêiner Selecionado */}
      {selectedItem && (
        <div className="absolute top-16 right-3 z-30 w-80 rounded-2xl border border-amber-500/50 bg-[#060913]/95 backdrop-blur-xl shadow-2xl overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-zinc-800 bg-amber-500/10 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase text-amber-300">
                LOTE #{String(selectedItem.index + 1).padStart(2, '0')} · {selectedItem.batchTitle}
              </div>
              <div className="text-xs font-black text-white truncate">
                {selectedItem.topic || selectedItem.label}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedItemId('')}
              className="p-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-3.5 space-y-3 text-xs">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">Etapa atual</span>
              <span className="font-mono font-bold text-white truncate max-w-[175px]">
                {selectedItem.currentStageLabel || selectedItem.status}
              </span>
            </div>

            <div className="w-full h-1.5 rounded-full bg-zinc-900 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-emerald-400"
                style={{ width: `${Math.max(4, Math.round(selectedItem.progressPct))}%` }}
              />
            </div>

            {selectedItem.pillar && (
              <div className="text-[11px] text-zinc-400">
                Pilar: <strong className="text-zinc-200">{selectedItem.pillar}</strong>
              </div>
            )}

            {selectedItem.errorMessage && (
              <div className="p-2 rounded-lg bg-rose-950/70 border border-rose-500/40 text-[11px] text-rose-200">
                {selectedItem.errorMessage}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              {selectedItem.status === 'done' && selectedItem.planId && (
                <>
                  <Link
                    href={`${planBase}/${encodeURIComponent(selectedItem.planId)}/log?brand=${encodeURIComponent(brandIdByBatchId[selectedItem.batchId] || '')}`}
                    className="flex-1 justify-center px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-[11px] font-bold inline-flex items-center gap-1"
                  >
                    Log
                  </Link>
                  <Link
                    href={`${editorBase}/${encodeURIComponent(selectedItem.planId)}?brand=${encodeURIComponent(brandIdByBatchId[selectedItem.batchId] || '')}`}
                    className="flex-1 justify-center px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[11px] font-black inline-flex items-center gap-1"
                  >
                    Abrir
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </>
              )}
              {selectedItem.status === 'error' && onRetryItem && (
                <button
                  type="button"
                  onClick={() => onRetryItem(selectedItem.batchId, selectedItem.index)}
                  className="w-full justify-center px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-[11px] font-bold inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  Reexecutar Contêiner
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tooltip Flutuante de Hover */}
      {hovered && (
        <div
          style={{ left: hovered.x + 14, top: hovered.y + 14 }}
          className="pointer-events-none absolute z-30 px-3 py-2 rounded-xl bg-[#060913]/95 border border-amber-500/60 backdrop-blur-md shadow-2xl max-w-[270px]"
        >
          <div className="flex items-center gap-1.5 text-xs font-black text-white">
            <Bot className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">{hovered.meta.label}</span>
          </div>
          <div className="text-[10px] font-mono text-zinc-400 mt-0.5 truncate">
            {hovered.meta.subtitle}
          </div>
          <div className="mt-1 flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-full inline-block"
              style={{ backgroundColor: STATUS_VISUAL_CSS[hovered.meta.status] }}
            />
            <span className="text-[9px] font-mono uppercase tracking-wider text-zinc-300">
              {TOWER_DEFINITIONS[hovered.meta.towerId].name}
            </span>
          </div>
        </div>
      )}

      {/* Barra Inferior de Navegação entre as 5 Torres */}
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#070912]/92 border border-zinc-800/90 backdrop-blur-md shadow-2xl">
        <button
          type="button"
          onClick={() => handleFocusPreset('overview')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
            activePreset === 'overview'
              ? 'text-zinc-950 bg-amber-400 border-amber-300'
              : 'text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30'
          }`}
        >
          <Compass className="w-3 h-3" />
          Megacidade
        </button>

        {ORDERED_TOWER_IDS.map((towerId) => {
          const def = TOWER_DEFINITIONS[towerId];
          const isActive = activePreset === towerId;
          return (
            <button
              key={towerId}
              type="button"
              onClick={() => handleFocusPreset(towerId)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-semibold transition border ${
                isActive
                  ? 'bg-zinc-800 text-white border-amber-400/60'
                  : 'text-zinc-300 border-transparent hover:text-white hover:bg-zinc-800/70'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: def.accentCss }}
              />
              <span>{def.shortName}</span>
            </button>
          );
        })}

        <div className="h-4 w-px bg-zinc-800 mx-0.5" />
        <button
          type="button"
          onClick={() => engineRef.current?.rotateOrbit90()}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-200 hover:text-amber-300 hover:bg-zinc-800"
        >
          <RotateCw className="w-3.5 h-3.5" />
          90°
        </button>
        <button
          type="button"
          onClick={() => engineRef.current?.zoomStep(1.22)}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => engineRef.current?.zoomStep(0.8)}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
