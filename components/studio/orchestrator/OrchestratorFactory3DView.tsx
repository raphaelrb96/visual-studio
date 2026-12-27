'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Box,
  Compass,
  Cpu,
  Crosshair,
  Crown,
  Eye,
  Film,
  Footprints,
  Layers,
  LayoutGrid,
  Loader2,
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
  DEFAULT_NAVIGATION_CONFIG,
  ORDERED_TOWER_IDS,
  STATUS_VISUAL_CSS,
  TOWER_DEFINITIONS,
  type CameraPresetId,
  type CityQualityTier,
  type CityTelemetryStats,
  type ContextMenuEventPayload,
  type NavigationConfig,
  type NavigationMode,
  type PickableMeta,
  type PlanningOverviewData,
} from '@/lib/studio-3d/cyber-city/types';
import { NavigationFloatingPanel } from './NavigationFloatingPanel';

export interface OrchestratorFactory3DViewProps {
  graph: MicrojobGraphState;
  selectedSelectionId: string;
  jobTitle: string;
  executionMode: 'auto' | 'manual';
  navigationMode?: NavigationMode;
  liveLogs?: Array<{ id: string; step: string; level: string; message: string }>;
  planning?: Partial<PlanningOverviewData>;
  onToggleExecutionMode: (mode: 'auto' | 'manual') => void;
  onNavigationModeChange?: (mode: NavigationMode) => void;
  onSelectId: (id: string) => void;
}

const QUALITY_LABELS: Record<CityQualityTier, string> = {
  high: 'Ultra · HDRI+GTAO',
  medium: 'Equilibrado',
  low: 'Performance',
};

export function OrchestratorFactory3DView({
  graph,
  selectedSelectionId,
  jobTitle,
  executionMode,
  navigationMode = 'orbital',
  liveLogs = [],
  planning,
  onToggleExecutionMode,
  onNavigationModeChange,
  onSelectId,
}: OrchestratorFactory3DViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CyberCityEngine | null>(null);
  const onSelectRef = useRef(onSelectId);
  onSelectRef.current = onSelectId;
  const onNavModeRef = useRef(onNavigationModeChange);
  onNavModeRef.current = onNavigationModeChange;

  const [hovered, setHovered] = useState<{ meta: PickableMeta; x: number; y: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuEventPayload | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId | 'top_down'>('overview');
  const [logsDrawerOpen, setLogsDrawerOpen] = useState(false);
  const [planningDrawerOpen, setPlanningDrawerOpen] = useState(false);
  const [qualityTier, setQualityTier] = useState<CityQualityTier>('medium');
  const [navConfig, setNavConfig] = useState<NavigationConfig>({
    ...DEFAULT_NAVIGATION_CONFIG,
    mode: navigationMode,
  });
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [telemetry, setTelemetry] = useState<CityTelemetryStats>({
    fps: 60,
    drawCalls: 0,
    triangles: 0,
    containerCount: 0,
    qualityTier: 'high',
    assetsLoaded: false,
  });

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

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new CyberCityEngine(
      container,
      {
        onSelect: (meta) => {
          // Fecha qualquer painel/menu flutuante e ativa o MODO FOCO IMEDIATO movendo a câmera para o container!
          setContextMenu(null);
          setPlanningDrawerOpen(false);
          setLogsDrawerOpen(false);

          if (engine.getNavigationConfig().mode === 'first_person') {
            if (meta.walkInPosition && meta.walkInLookAt) {
              engine.enterFirstPersonAt(meta.walkInPosition, meta.walkInLookAt);
            }
          } else if (meta.walkInPosition && meta.walkInLookAt) {
            // Move suavemente para a entrada frontal do container olhando direto para o robô e as 2 telas!
            const [wx, , wz] = meta.walkInPosition;
            const [lx, ly, lz] = meta.walkInLookAt;
            const dirX = wx - lx;
            const dirZ = wz - lz;
            const len = Math.max(0.1, Math.hypot(dirX, dirZ));
            const distFromLook = meta.kind === 'orchestrator' ? 14.5 : 13.0;
            const camX = lx + (dirX / len) * distFromLook;
            const camZ = lz + (dirZ / len) * distFromLook;
            engine.focusCameraTo([camX, 5.2, camZ], [lx, Math.max(2.6, ly), lz]);
          } else if (meta.worldPosition) {
            engine.focusWorldPoint(meta.worldPosition, meta.kind === 'orchestrator' ? 15 : 16);
          }

          if (meta.kind === 'orchestrator' || meta.selectionId === 'core_orchestrator') {
            onSelectRef.current('core_orchestrator');
            return;
          }
          onSelectRef.current(meta.selectionId);
        },
        onContextMenu: (payload) => {
          setContextMenu(payload);
        },
        onHover: (hoverState) => setHovered(hoverState),
        onPointerLockChange: (locked) => setIsPointerLocked(locked),
        onNavigationModeChange: (mode) => {
          setNavConfig((prev) => (prev.mode === mode ? prev : { ...prev, mode }));
          onNavModeRef.current?.(mode);
        },
        onTelemetry: (stats) => {
          setTelemetry(stats);
          setQualityTier(stats.qualityTier);
        },
      },
      'medium'
    );

    engineRef.current = engine;
    if (navigationMode === 'first_person') {
      engine.setNavigationMode('first_person');
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.getNavigationConfig().mode !== navigationMode) {
      engine.setNavigationMode(navigationMode);
    }
    setNavConfig((prev) => (prev.mode === navigationMode ? prev : { ...prev, mode: navigationMode }));
  }, [navigationMode]);

  useEffect(() => {
    engineRef.current?.syncSnapshot({
      mode: 'single_job',
      graph,
      planning: resolvedPlanning,
      selectedSelectionId,
      executionMode,
    });
  }, [graph, resolvedPlanning, selectedSelectionId, executionMode]);

  const handleUpdateNavConfig = (patch: Partial<NavigationConfig>) => {
    setNavConfig((prev) => ({ ...prev, ...patch }));
    engineRef.current?.updateNavigationConfig(patch);
  };

  const handleFocusPreset = (preset: CameraPresetId) => {
    setContextMenu(null);
    setActivePreset(preset);
    engineRef.current?.focusPreset(preset);
  };

  const handleTopDownBlueprint = () => {
    setContextMenu(null);
    setActivePreset('top_down');
    engineRef.current?.focusTopDownNeuralBlueprint();
  };

  const cycleQualityTier = () => {
    const next: CityQualityTier =
      qualityTier === 'high' ? 'medium' : qualityTier === 'medium' ? 'low' : 'high';
    setQualityTier(next);
    engineRef.current?.setQualityTier(next);
  };

  const isVirtualMode = navConfig.mode === 'first_person';

  return (
    <div
      className="relative w-full h-full bg-[#090d14] overflow-hidden select-none"
      onClick={() => {
        if (contextMenu) setContextMenu(null);
      }}
    >
      <div ref={mountRef} className="w-full h-full" />

      {/* Mira Central Discreta no Modo Virtual com Mouse Travado (FPS) */}
      {isVirtualMode && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div
            className={`w-4 h-4 rounded-full border transition-all flex items-center justify-center ${
              isPointerLocked
                ? 'border-amber-400/80 bg-amber-400/10 scale-100'
                : 'border-white/25 scale-75 opacity-55'
            }`}
          >
            <div className="w-1 h-1 rounded-full bg-amber-300" />
          </div>
        </div>
      )}

      {/* CONTAINER FLUTUANTE DE NAVEGAÇÃO (Ativo na aba Virtual) */}
      {isVirtualMode && (
        <NavigationFloatingPanel
          config={navConfig}
          isPointerLocked={isPointerLocked}
          onChangeConfig={handleUpdateNavConfig}
          onRequestPointerLock={() => engineRef.current?.requestFpsPointerLock()}
          onRespawnAtCore={() =>
            engineRef.current?.enterFirstPersonAt([0, navConfig.eyeHeight, 21.5], [0, 2.3, 0])
          }
        />
      )}

      {/* Barra Superior Compacta */}
      <div className="absolute top-16 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#090d16]/90 border border-zinc-800/90 backdrop-blur-md">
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
            onClick={() => setPlanningDrawerOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border backdrop-blur-md transition ${
              planningDrawerOpen
                ? 'bg-sky-400 text-zinc-950 border-sky-200'
                : 'bg-[#090d16]/90 text-sky-300 border-sky-500/40 hover:bg-sky-500/15'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Arquitetura do Vídeo
          </button>

          {!telemetry.assetsLoaded && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#090d16]/90 border border-amber-500/40 text-[10px] font-mono text-amber-300">
              <Loader2 className="w-3 h-3 animate-spin" />
              Carregando HDRI & Malhas 3D...
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <span className="hidden md:inline-flex items-center px-2.5 py-1.5 rounded-xl bg-[#090d16]/85 border border-zinc-800/80 text-[10px] font-mono text-zinc-400">
            {isVirtualMode
              ? 'WASD/Setas = Caminhar · Botão dir. = Opções'
              : 'Esq. = Cima/Baixo/Lados · Dir. = Girar · Scroll = Frente/Trás'}
          </span>
          <button
            type="button"
            onClick={cycleQualityTier}
            className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#090d16]/90 border border-zinc-800/90 hover:border-amber-500/40 backdrop-blur-md text-[10px] font-mono text-zinc-300 transition"
          >
            <Cpu className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-emerald-400 font-bold">{telemetry.fps} FPS</span>
            <span className="text-zinc-600">|</span>
            <span>{telemetry.containerCount} módulos</span>
            <span className="text-zinc-600 hidden sm:inline">|</span>
            <span className="text-amber-300 hidden sm:inline">{QUALITY_LABELS[qualityTier]}</span>
          </button>
        </div>
      </div>

      {/* MENU DE CONTEXTO FÍSICO (BOTÃO DIREITO NO CONTAINER / ROBÔ / ARTEFATO OCTOGONAL) */}
      {contextMenu && (
        <div
          style={{
            left: Math.min(contextMenu.x + 6, (mountRef.current?.clientWidth || 800) - 260),
            top: Math.min(contextMenu.y + 6, (mountRef.current?.clientHeight || 600) - 240),
          }}
          onClick={(e) => e.stopPropagation()}
          className="absolute z-40 w-64 rounded-xl border border-zinc-700/90 bg-[#0b101b]/96 backdrop-blur-xl shadow-2xl overflow-hidden text-xs"
        >
          <div className="px-3 py-2 border-b border-zinc-800 bg-zinc-900/80">
            <div className="font-black text-white truncate">{contextMenu.meta.label}</div>
            <div className="text-[10px] font-mono text-zinc-400 truncate mt-0.5">
              {TOWER_DEFINITIONS[contextMenu.meta.towerId].name}
            </div>
          </div>

          <div className="p-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => {
                if (contextMenu.meta.walkInPosition && contextMenu.meta.walkInLookAt) {
                  engineRef.current?.enterFirstPersonAt(
                    contextMenu.meta.walkInPosition,
                    contextMenu.meta.walkInLookAt
                  );
                } else {
                  engineRef.current?.setNavigationMode('first_person');
                }
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-amber-300 hover:bg-amber-500/15 font-bold transition"
            >
              <Footprints className="w-3.5 h-3.5" />
              <span>Entrar aqui no Modo Virtual</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (contextMenu.meta.worldPosition) {
                  const dist = contextMenu.meta.kind === 'orchestrator' ? 14 : 20;
                  engineRef.current?.focusWorldPoint(contextMenu.meta.worldPosition, dist);
                } else {
                  handleFocusPreset(contextMenu.meta.towerId);
                }
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-zinc-200 hover:bg-zinc-800 hover:text-white transition"
            >
              <Crosshair className="w-3.5 h-3.5 text-amber-400" />
              <span>Focar câmera aqui</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectId(contextMenu.meta.selectionId);
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-zinc-200 hover:bg-zinc-800 hover:text-white transition"
            >
              <Eye className="w-3.5 h-3.5 text-sky-400" />
              <span>Inspecionar no painel lateral</span>
            </button>

            {contextMenu.meta.kind === 'orchestrator' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setLogsDrawerOpen(true);
                    setContextMenu(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-sky-300 hover:bg-sky-500/15 transition"
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Ver Logs do Orquestrador</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onToggleExecutionMode(executionMode === 'auto' ? 'manual' : 'auto');
                    setContextMenu(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left text-zinc-200 hover:bg-zinc-800 transition"
                >
                  <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    Trocar para modo {executionMode === 'auto' ? 'Manual' : 'Automático'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* PAINEL LATERAL DE LOGS */}
      {logsDrawerOpen && (
        <div className="absolute left-4 top-28 bottom-20 z-30 w-full max-w-md pointer-events-none flex">
          <div className="pointer-events-auto w-full max-h-full rounded-2xl border border-amber-500/50 bg-[#080c14]/95 backdrop-blur-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-black text-white uppercase tracking-wider">
                  Logs do Orquestrador · {jobTitle}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setLogsDrawerOpen(false)}
                className="p-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3.5 font-mono text-[11px] space-y-1.5 overflow-y-auto flex-1">
              {liveLogs.length === 0 ? (
                <p className="text-zinc-500">Nenhum log registrado ainda.</p>
              ) : (
                liveLogs.slice(-45).map((log) => (
                  <div key={log.id} className="leading-relaxed border-b border-white/5 pb-1">
                    <span className="text-zinc-500 mr-1.5">[{log.step}]</span>
                    <span className="text-amber-300 font-bold mr-1.5">[{log.level}]</span>
                    <span className="text-zinc-200">{log.message}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* PAINEL LATERAL: ARQUITETURA DO VÍDEO */}
      {planningDrawerOpen && (
        <div className="absolute right-4 top-28 bottom-20 z-30 w-full max-w-sm pointer-events-none flex">
          <div className="pointer-events-auto w-full max-h-full rounded-2xl border border-sky-500/45 bg-[#080c14]/95 backdrop-blur-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-sky-400" />
                <div>
                  <div className="text-xs font-black text-white uppercase">
                    Arquitetura do Vídeo
                  </div>
                  <div className="text-[10px] font-mono text-sky-300">
                    Estilo, cenas, efeitos e roteiro
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPlanningDrawerOpen(false)}
                className="p-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 overflow-y-auto flex-1 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
                  <div className="text-[10px] font-mono uppercase text-zinc-500 flex items-center gap-1">
                    <Sliders className="w-3 h-3 text-sky-400" />
                    Estilo
                  </div>
                  <div className="mt-1 font-bold text-white truncate">
                    {resolvedPlanning.styleId || 'Obsidian Studio'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
                  <div className="text-[10px] font-mono uppercase text-zinc-500 flex items-center gap-1">
                    <Film className="w-3 h-3 text-amber-400" />
                    Formato
                  </div>
                  <div className="mt-1 font-bold text-white">
                    {resolvedPlanning.aspectRatio || '9:16'} · {resolvedPlanning.totalScenes || 0}{' '}
                    cenas
                  </div>
                </div>
              </div>

              {resolvedPlanning.narrationBrief && (
                <div className="p-3 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-1">
                  <div className="text-[10px] font-mono uppercase text-sky-300">Roteiro / Brief</div>
                  <p className="text-[11px] text-zinc-300 leading-relaxed line-clamp-5">
                    {resolvedPlanning.narrationBrief}
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase text-zinc-400 flex items-center gap-1">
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
                    Os efeitos aparecem após gerar o Modelo Temporário (Etapa 3).
                  </p>
                )}
              </div>

              {resolvedPlanning.scenes && resolvedPlanning.scenes.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase text-zinc-400 flex items-center gap-1">
                    <Box className="w-3 h-3 text-emerald-400" />
                    Cenas Planejadas
                  </div>
                  <div className="space-y-1.5">
                    {resolvedPlanning.scenes.map((sc) => (
                      <div
                        key={`${sc.order}-${sc.title}`}
                        className="p-2 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-zinc-100 truncate">
                            #{sc.order} · {sc.title}
                          </div>
                          <div className="text-[10px] font-mono text-sky-300 truncate">
                            {sc.effectName}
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

      {/* Tooltip Hover */}
      {hovered && !contextMenu && !isPointerLocked && (
        <div
          style={{ left: hovered.x + 14, top: hovered.y + 14 }}
          className="pointer-events-none absolute z-30 px-3 py-2 rounded-xl bg-[#080c14]/95 border border-zinc-700 backdrop-blur-md shadow-2xl max-w-[280px]"
        >
          <div className="flex items-center gap-1.5 text-xs font-black text-white">
            {hovered.meta.isOfficial ? (
              <Crown className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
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
          <div className="mt-1 flex items-center justify-between gap-2 text-[9px] font-mono text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{ backgroundColor: STATUS_VISUAL_CSS[hovered.meta.status] }}
              />
              {TOWER_DEFINITIONS[hovered.meta.towerId].shortName}
            </span>
            <span className="text-zinc-500">Botão dir.: opções</span>
          </div>
        </div>
      )}

      {/* Barra Inferior: Atalhos de Setor Neural + Planta Superior */}
      <div className="absolute bottom-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#090d16]/92 border border-zinc-800/90 backdrop-blur-md shadow-2xl">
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
            Visão Geral
          </button>

          {!isVirtualMode && (
            <button
              type="button"
              onClick={handleTopDownBlueprint}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                activePreset === 'top_down'
                  ? 'text-zinc-950 bg-sky-400 border-sky-300'
                  : 'text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border-sky-500/30'
              }`}
              title="Vista superior zenital idêntica à arquitetura da aba Fluxo"
            >
              <LayoutGrid className="w-3 h-3" />
              Planta Superior
            </button>
          )}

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
          >
            <RotateCw className="w-3.5 h-3.5" />
            90°
          </button>
          {!isVirtualMode && (
            <>
              <button
                type="button"
                onClick={() => engineRef.current?.zoomStep(1.25)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.zoomStep(0.78)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
