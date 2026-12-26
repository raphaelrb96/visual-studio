'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Box,
  Compass,
  Cpu,
  Crown,
  Film,
  Layers,
  Monitor,
  RotateCw,
  Sliders,
  Sparkles,
  Terminal,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  MicrojobGraphState,
  TempModelArtifact,
} from '@/lib/microjobs/types';
import { CyberCityEngine } from '@/lib/studio-3d/cyber-city/city-engine';
import {
  ORDERED_TOWER_IDS,
  STATUS_VISUAL_CSS,
  TOWER_DEFINITIONS,
  type CameraPresetId,
  type CityQualityTier,
  type CityTelemetryStats,
  type PickableMeta,
  type PlanningOverviewData,
} from '@/lib/studio-3d/cyber-city/types';

export interface OrchestratorFactory3DViewProps {
  graph: MicrojobGraphState;
  selectedSelectionId: string;
  jobTitle: string;
  executionMode: 'auto' | 'manual';
  liveLogs?: Array<{ id: string; step: string; level: string; message: string }>;
  planning?: Partial<PlanningOverviewData>;
  onToggleExecutionMode: (mode: 'auto' | 'manual') => void;
  onSelectId: (id: string) => void;
}

const QUALITY_LABELS: Record<CityQualityTier, string> = {
  high: 'Ultra · GTAO+Bloom',
  medium: 'Equilibrado · Bloom',
  low: 'Performance',
};

export function OrchestratorFactory3DView({
  graph,
  selectedSelectionId,
  jobTitle,
  executionMode,
  liveLogs = [],
  planning,
  onToggleExecutionMode,
  onSelectId,
}: OrchestratorFactory3DViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CyberCityEngine | null>(null);
  const onSelectRef = useRef(onSelectId);
  onSelectRef.current = onSelectId;

  const [hovered, setHovered] = useState<{ meta: PickableMeta; x: number; y: number } | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
  const [orchestratorScreenOpen, setOrchestratorScreenOpen] = useState(false);
  const [planningInspectorOpen, setPlanningInspectorOpen] = useState(false);
  const [qualityTier, setQualityTier] = useState<CityQualityTier>('high');
  const [telemetry, setTelemetry] = useState<CityTelemetryStats>({
    fps: 60,
    drawCalls: 0,
    triangles: 0,
    containerCount: 0,
    qualityTier: 'high',
  });

  // Consolida dados completos da Torre 1 (Arquitetura & Planejamento)
  const resolvedPlanning: PlanningOverviewData = useMemo(() => {
    const step3 = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
    const tempModel = (step3?.previewData?.tempModel ||
      step3?.artifacts?.find((a) => a.tempModel)?.tempModel) as TempModelArtifact | undefined;

    const derivedScenes =
      planning?.scenes && planning.scenes.length > 0
        ? planning.scenes
        : (tempModel?.scenes || []).map((s) => ({
            order: s.order,
            title: s.title,
            effectName: s.effectName || s.effectId,
            act: s.act,
            durationSec: s.durationSec,
          }));

    const derivedEffects =
      planning?.effectNames && planning.effectNames.length > 0
        ? planning.effectNames
        : Array.from(new Set(derivedScenes.map((s) => s.effectName).filter(Boolean)));

    return {
      jobId: planning?.jobId,
      jobTitle: planning?.jobTitle || jobTitle,
      brandId: planning?.brandId,
      styleId: planning?.styleId || tempModel?.styleId || 'Obsidian Studio',
      aspectRatio: planning?.aspectRatio || tempModel?.aspectRatio || '9:16',
      narrationBrief: planning?.narrationBrief,
      pillar: planning?.pillar,
      totalScenes: planning?.totalScenes ?? derivedScenes.length,
      scenes: derivedScenes,
      effectNames: derivedEffects,
      plannedStatus: planning?.plannedStatus || 'done',
    };
  }, [graph.nodes, jobTitle, planning]);

  // Instancia o Motor 3D UMA ÚNICA VEZ (Zero recriação de WebGL ao clicar ou atualizar etapas!)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new CyberCityEngine(
      container,
      {
        onSelect: (meta) => {
          if (meta.kind === 'orchestrator' || meta.selectionId === 'core_orchestrator') {
            setPlanningInspectorOpen(false);
            setOrchestratorScreenOpen(true);
            setActivePreset('orchestrator');
            engine.focusPreset('orchestrator');
            onSelectRef.current('core_orchestrator');
            return;
          }
          if (meta.kind === 'planning' || meta.selectionId === 'planning_architecture') {
            setOrchestratorScreenOpen(false);
            setPlanningInspectorOpen(true);
            setActivePreset('architecture_planning');
            engine.focusPreset('architecture_planning');
            return;
          }
          setOrchestratorScreenOpen(false);
          setPlanningInspectorOpen(false);
          onSelectRef.current(meta.selectionId);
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

  // Sincronização reativa por diff (< 1ms) sempre que o grafo, seleção ou modo mudam
  useEffect(() => {
    engineRef.current?.syncSnapshot({
      mode: 'single_job',
      graph,
      planning: resolvedPlanning,
      selectedSelectionId,
      executionMode,
    });
  }, [graph, resolvedPlanning, selectedSelectionId, executionMode]);

  const handleFocusPreset = (preset: CameraPresetId) => {
    setActivePreset(preset);
    engineRef.current?.focusPreset(preset);
    if (preset === 'orchestrator') {
      setPlanningInspectorOpen(false);
    } else if (preset === 'architecture_planning') {
      setOrchestratorScreenOpen(false);
    } else {
      setOrchestratorScreenOpen(false);
      setPlanningInspectorOpen(false);
    }
  };

  const toggleOrchestratorConsole = () => {
    if (orchestratorScreenOpen) {
      setOrchestratorScreenOpen(false);
      handleFocusPreset('overview');
    } else {
      setPlanningInspectorOpen(false);
      setOrchestratorScreenOpen(true);
      setActivePreset('orchestrator');
      engineRef.current?.focusPreset('orchestrator');
    }
  };

  const togglePlanningBlueprint = () => {
    if (planningInspectorOpen) {
      setPlanningInspectorOpen(false);
      handleFocusPreset('overview');
    } else {
      setOrchestratorScreenOpen(false);
      setPlanningInspectorOpen(true);
      setActivePreset('architecture_planning');
      engineRef.current?.focusPreset('architecture_planning');
    }
  };

  const cycleQualityTier = () => {
    const next: CityQualityTier =
      qualityTier === 'high' ? 'medium' : qualityTier === 'medium' ? 'low' : 'high';
    setQualityTier(next);
    engineRef.current?.setQualityTier(next);
  };

  return (
    <div className="relative w-full h-full bg-[#05070e] overflow-hidden select-none">
      {/* Canvas WebGL da Microcidade Modular Distópica */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Barra Superior: Modo Auto/Manual + Console Orquestrador + Torre Arquitetura & Planejamento + GPU */}
      <div className="absolute top-16 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#070912]/90 border border-zinc-800/90 backdrop-blur-md">
            <span className="text-[10px] font-bold uppercase text-zinc-400">Modo:</span>
            <button
              type="button"
              onClick={() => onToggleExecutionMode(executionMode === 'auto' ? 'manual' : 'auto')}
              className="inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span
                className={`text-[11px] font-bold ${
                  executionMode === 'auto' ? 'text-amber-300' : 'text-zinc-500'
                }`}
              >
                Auto
              </span>
              <div
                className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                  executionMode === 'manual'
                    ? 'bg-amber-500 justify-end'
                    : 'bg-zinc-700 justify-start'
                }`}
              >
                <div className="w-3 h-3 rounded-full bg-white shadow" />
              </div>
              <span
                className={`text-[11px] font-bold ${
                  executionMode === 'manual' ? 'text-amber-300' : 'text-zinc-500'
                }`}
              >
                Manual
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={toggleOrchestratorConsole}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border backdrop-blur-md transition ${
              orchestratorScreenOpen
                ? 'bg-amber-500 text-zinc-950 border-amber-300 shadow-[0_0_24px_rgba(245,184,0,0.35)]'
                : 'bg-[#070912]/90 text-amber-300 border-amber-500/40 hover:bg-amber-500/15'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            {orchestratorScreenOpen ? 'Fechar Console Supremo' : 'Console do Orquestrador'}
          </button>

          <button
            type="button"
            onClick={togglePlanningBlueprint}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border backdrop-blur-md transition ${
              planningInspectorOpen
                ? 'bg-sky-400 text-zinc-950 border-sky-200 shadow-[0_0_24px_rgba(56,189,248,0.35)]'
                : 'bg-[#070912]/90 text-sky-300 border-sky-500/40 hover:bg-sky-500/15'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Arquitetura & Planejamento
          </button>
        </div>

        {/* Telemetria em Tempo Real + Controle de Qualidade PBR/GTAO */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={cycleQualityTier}
            title="Alternar qualidade visual (Ultra GTAO+Bloom / Equilibrado / Performance)"
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#070912]/88 border border-zinc-800/90 hover:border-amber-500/40 backdrop-blur-md text-[10px] font-mono text-zinc-300 transition"
          >
            <Cpu className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-emerald-400 font-bold">{telemetry.fps} FPS</span>
            <span className="text-zinc-600">|</span>
            <span>{telemetry.containerCount} contêineres</span>
            <span className="text-zinc-600 hidden sm:inline">|</span>
            <span className="text-amber-300 hidden sm:inline">{QUALITY_LABELS[qualityTier]}</span>
          </button>
        </div>
      </div>

      {/* OVERLAY 1: CONSOLE SOBERANO DO ORQUESTRADOR (Logs Ao Vivo) */}
      {orchestratorScreenOpen && (
        <div className="absolute inset-x-6 top-28 bottom-20 z-30 flex items-center justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-2xl max-h-full rounded-2xl border-2 border-amber-500/60 bg-[#05070e]/94 backdrop-blur-xl shadow-[0_0_70px_rgba(245,184,0,0.22)] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-amber-500/25 bg-amber-500/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Terminal className="w-4 h-4 text-amber-400" />
                <div>
                  <div className="text-xs font-black text-white uppercase tracking-wider">
                    Torre do Orquestrador (Singleton) · {jobTitle}
                  </div>
                  <div className="text-[10px] font-mono text-amber-300">
                    {graph.completedNodes}/{graph.totalNodes} etapas · Modo{' '}
                    {executionMode === 'auto' ? 'Automático' : 'Manual'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleOrchestratorConsole}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 font-mono text-[11px] space-y-1.5 overflow-y-auto flex-1">
              {liveLogs.length === 0 ? (
                <p className="text-zinc-500">
                  Nenhum log registrado ainda na Cidadela do Orquestrador.
                </p>
              ) : (
                liveLogs.slice(-45).map((log) => (
                  <div key={log.id} className="leading-relaxed border-b border-white/5 pb-1">
                    <span className="text-zinc-500 mr-2">[{log.step}]</span>
                    <span className="text-amber-300 font-bold mr-2">[{log.level}]</span>
                    <span className="text-zinc-200">{log.message}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* OVERLAY 2: INSPECTOR DA TORRE 1 — ARQUITETURA & PLANEJAMENTO DO VÍDEO */}
      {planningInspectorOpen && (
        <div className="absolute right-4 top-28 bottom-20 z-30 w-full max-w-md pointer-events-none flex">
          <div className="pointer-events-auto w-full max-h-full rounded-2xl border border-sky-500/50 bg-[#050812]/94 backdrop-blur-xl shadow-[0_0_60px_rgba(56,189,248,0.2)] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-sky-500/25 bg-sky-500/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-400" />
                <div>
                  <div className="text-xs font-black text-white uppercase tracking-wider">
                    TWR-01 · Arquitetura & Planejamento
                  </div>
                  <div className="text-[10px] font-mono text-sky-300">
                    Blueprint inicial herdado/integrado ao trabalho
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={togglePlanningBlueprint}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Metadados Principais */}
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
                  <div className="text-[10px] font-mono uppercase text-zinc-500 flex items-center gap-1">
                    <Sliders className="w-3 h-3 text-sky-400" />
                    Estilo Visual
                  </div>
                  <div className="mt-1 font-bold text-white truncate">
                    {resolvedPlanning.styleId || 'Obsidian Studio'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
                  <div className="text-[10px] font-mono uppercase text-zinc-500 flex items-center gap-1">
                    <Film className="w-3 h-3 text-amber-400" />
                    Formato & Cenas
                  </div>
                  <div className="mt-1 font-bold text-white">
                    {resolvedPlanning.aspectRatio || '9:16'} ·{' '}
                    {resolvedPlanning.totalScenes || 0} cenas
                  </div>
                </div>
              </div>

              {/* Roteiro / Briefing */}
              {resolvedPlanning.narrationBrief && (
                <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800/90 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-sky-300">
                    Briefing / Narrativa Planejada
                  </div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed line-clamp-5">
                    {resolvedPlanning.narrationBrief}
                  </p>
                </div>
              )}

              {/* Efeitos Escolhidos */}
              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-zinc-400 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  Efeitos Selecionados ({resolvedPlanning.effectNames?.length || 0})
                </div>
                {resolvedPlanning.effectNames && resolvedPlanning.effectNames.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {resolvedPlanning.effectNames.map((eff) => (
                      <span
                        key={eff}
                        className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/35 text-sky-200 text-[10px] font-mono"
                      >
                        {eff}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-500">
                    Os efeitos serão detalhados assim que o Modelo Temporário (Etapa 3) for gerado.
                  </p>
                )}
              </div>

              {/* Lista de Cenas Planejadas */}
              {resolvedPlanning.scenes && resolvedPlanning.scenes.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-zinc-400 flex items-center gap-1.5">
                    <Box className="w-3 h-3 text-emerald-400" />
                    Arquitetura de Cenas
                  </div>
                  <div className="space-y-1.5">
                    {resolvedPlanning.scenes.map((sc) => (
                      <div
                        key={`${sc.order}-${sc.title}`}
                        className="p-2 rounded-xl bg-zinc-900/80 border border-zinc-800/90 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-zinc-100 truncate">
                            #{sc.order} · {sc.title}
                          </div>
                          <div className="text-[10px] font-mono text-sky-300 truncate">
                            Efeito: {sc.effectName}
                          </div>
                        </div>
                        {typeof sc.durationSec === 'number' && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] font-mono text-zinc-300">
                            {sc.durationSec.toFixed(1)}s
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tooltip Flutuante de Hover (Contêiner, Robô, Sub-Agente ou Artefato 3D) */}
      {hovered && (
        <div
          style={{ left: hovered.x + 14, top: hovered.y + 14 }}
          className="pointer-events-none absolute z-30 px-3 py-2 rounded-xl bg-[#060913]/95 border border-amber-500/60 backdrop-blur-md shadow-2xl max-w-[280px]"
        >
          <div className="flex items-center gap-1.5 text-xs font-black text-white">
            {hovered.meta.isOfficial ? (
              <Crown className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : hovered.meta.kind === 'artifact' ? (
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : hovered.meta.kind === 'planning' ? (
              <Layers className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            ) : (
              <Bot className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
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

      {/* Barra Inferior: Presets de Câmera das 5 Torres Oficiais + Rotação 90° + Zoom */}
      <div className="absolute bottom-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#070912]/92 border border-zinc-800/90 backdrop-blur-md shadow-2xl">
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
            Microcidade
          </button>

          {ORDERED_TOWER_IDS.map((towerId) => {
            const def = TOWER_DEFINITIONS[towerId];
            const isActive = activePreset === towerId;
            return (
              <button
                key={towerId}
                type="button"
                onClick={() => handleFocusPreset(towerId)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition border ${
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
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-200 hover:text-amber-300 hover:bg-zinc-800 transition"
            title="Orbitar 90°"
          >
            <RotateCw className="w-3.5 h-3.5" />
            90°
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.zoomStep(1.22)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
            title="Afastar câmera"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => engineRef.current?.zoomStep(0.8)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
            title="Aproximar câmera"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
