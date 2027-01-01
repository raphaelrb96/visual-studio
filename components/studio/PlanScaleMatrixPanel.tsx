'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  FlaskConical,
  FolderOpen,
  Layers,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import Select from '@/components/ui/Select';
import type { VisualStyleRecord } from '@/lib/visual-styles';
import type { VideoModelRecord } from '@/lib/video-models';
import type { ScaleBlueprintRecord } from '@/lib/planning-db';
import type { AiProviderProfile } from '@/types/ai';
import {
  expandScaleMatrix,
  type ScaleMatrixRow,
  type ScaleVariableAxes,
  type UserLockedPlanSpecs,
} from '@/lib/studio/plan-generation-client';

interface PlanScaleMatrixPanelProps {
  uid: string;
  brandId: string;
  brandName?: string;
  styles: VisualStyleRecord[];
  models: VideoModelRecord[];
  baseDraftSnapshot: UserLockedPlanSpecs;
  defaultMacroTheme: string;
  defaultDurationSec: number;
  defaultSceneDurationSec: number;
  defaultVisualGenerationMode: 'code' | 'generative';
  defaultStyleId: string;
  defaultModelId: string;
  defaultSelectedEffectIds: string[];
  providerProfile: AiProviderProfile;
  llmModel: string;
  initialBlueprintId?: string | null;
  launching: boolean;
  onLaunchScale: (payload: {
    title: string;
    macroTheme: string;
    combinationMode: 'zip_cycle' | 'cartesian';
    matrixItems: ScaleMatrixRow[];
    scaleBlueprintId?: string;
    scaleBlueprintName?: string;
    autoDispatchVideos: boolean;
    videoExecutionMode: 'auto' | 'manual';
  }) => Promise<void> | void;
}

const DURATION_CHIPS = [15, 30, 45, 60, 90, 120, 180];
const OBJECTIVE_CHIPS = [
  'Vender / gerar conversão',
  'Gerar autoridade e seguidores',
  'Educar / explicar um conceito',
  'Lançamento de produto / app',
  'Retenção / Viralização',
];
const TONE_CHIPS = [
  'Energético & Viral',
  'Persuasivo & Vendas',
  'Didático & Claro',
  'Cinematográfico & Épico',
  'Conversacional & Próximo',
  'Autoridade & Executivo',
];
const BGM_TYPE_CHIPS = [
  'Sem Trilha (Apenas Voz + SFX)',
  'Corporate / Tech Moderno',
  'Lo-Fi / Editorial Calmo',
  'Trap / Phonk / Alta Energia',
  'Pop / Upbeat Comercial',
  'Épica / Cinematográfica',
];

export function PlanScaleMatrixPanel({
  uid,
  brandId,
  brandName,
  styles,
  models,
  baseDraftSnapshot,
  defaultMacroTheme,
  defaultDurationSec,
  defaultSceneDurationSec,
  defaultVisualGenerationMode,
  defaultStyleId,
  defaultModelId,
  defaultSelectedEffectIds,
  providerProfile,
  llmModel,
  initialBlueprintId,
  launching,
  onLaunchScale,
}: PlanScaleMatrixPanelProps) {
  const [savedBlueprints, setSavedBlueprints] = useState<ScaleBlueprintRecord[]>([]);
  const [loadingBlueprints, setLoadingBlueprints] = useState(false);
  const [activeBlueprintId, setActiveBlueprintId] = useState<string>('');
  const [blueprintName, setBlueprintName] = useState<string>('');
  const [savingBlueprint, setSavingBlueprint] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const [combinationMode, setCombinationMode] = useState<'zip_cycle' | 'cartesian'>('zip_cycle');
  const [targetCount, setTargetCount] = useState<number>(6);
  const [macroTheme, setMacroTheme] = useState<string>(defaultMacroTheme);
  const [topicsText, setTopicsText] = useState<string>('');
  const [selectedStyles, setSelectedStyles] = useState<string[]>(
    defaultStyleId && defaultStyleId !== 'automatico' ? [defaultStyleId] : []
  );
  const [selectedModels, setSelectedModels] = useState<string[]>(
    defaultModelId && defaultModelId !== 'automatico' ? [defaultModelId] : []
  );
  const [selectedVisualModes, setSelectedVisualModes] = useState<Array<'code' | 'generative'>>([
    defaultVisualGenerationMode || 'code',
  ]);
  const [selectedDurations, setSelectedDurations] = useState<number[]>([defaultDurationSec || 30]);
  const [selectedObjectives, setSelectedObjectives] = useState<string[]>([]);
  const [selectedTones, setSelectedTones] = useState<string[]>([]);
  const [selectedBgmTypes, setSelectedBgmTypes] = useState<string[]>([]);
  const [autoDispatchVideos, setAutoDispatchVideos] = useState<boolean>(true);
  const [videoExecutionMode, setVideoExecutionMode] = useState<'auto' | 'manual'>('auto');
  const [removedIndices, setRemovedIndices] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!macroTheme && defaultMacroTheme) {
      setMacroTheme(defaultMacroTheme);
    }
  }, [defaultMacroTheme, macroTheme]);

  const applyBlueprint = (bp: ScaleBlueprintRecord) => {
    setActiveBlueprintId(bp.id);
    setBlueprintName(bp.name || '');
    setCombinationMode(bp.combinationMode === 'cartesian' ? 'cartesian' : 'zip_cycle');
    setTargetCount(Math.max(2, Math.min(200, Number(bp.targetCount || 10))));
    setMacroTheme(bp.macroTheme || '');
    setTopicsText((bp.defaultTopics || []).join('\n'));
    const ax = bp.variableAxes || ({} as ScaleVariableAxes);
    setSelectedStyles(Array.isArray(ax.styleIds) ? ax.styleIds : []);
    setSelectedModels(Array.isArray(ax.modelIds) ? ax.modelIds : []);
    setSelectedVisualModes(
      Array.isArray(ax.visualGenerationModes) && ax.visualGenerationModes.length > 0
        ? ax.visualGenerationModes
        : ['code']
    );
    setSelectedDurations(
      Array.isArray(ax.durationsSec) && ax.durationsSec.length > 0 ? ax.durationsSec : [30]
    );
    setSelectedObjectives(Array.isArray(ax.objectives) ? ax.objectives : []);
    setSelectedTones(Array.isArray(ax.narrationTones) ? ax.narrationTones : []);
    setSelectedBgmTypes(Array.isArray(ax.bgmTypes) ? ax.bgmTypes : []);
    setAutoDispatchVideos(Boolean(bp.executionOptions?.autoDispatchVideos));
    setVideoExecutionMode(bp.executionOptions?.videoExecutionMode === 'manual' ? 'manual' : 'auto');
    setRemovedIndices(new Set());
  };

  useEffect(() => {
    if (!uid || !brandId) return;
    let cancelled = false;
    setLoadingBlueprints(true);
    fetch(
      `/api/studio/plans/scale-blueprints?uid=${encodeURIComponent(uid)}&brandId=${encodeURIComponent(brandId)}`,
      { cache: 'no-store' }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json?.ok || !Array.isArray(json.blueprints)) return;
        const list = json.blueprints as ScaleBlueprintRecord[];
        setSavedBlueprints(list);
        if (initialBlueprintId) {
          const found = list.find((b) => b.id === initialBlueprintId);
          if (found) applyBlueprint(found);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingBlueprints(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, brandId, initialBlueprintId]);

  const parsedTopics = useMemo(
    () =>
      topicsText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
    [topicsText]
  );

  const rawMatrixRows = useMemo(
    () =>
      expandScaleMatrix({
        combinationMode,
        targetCount,
        macroTheme: macroTheme || defaultMacroTheme || 'Campanha em Escala',
        topics: parsedTopics,
        baseDefaults: {
          styleId: defaultStyleId,
          modelId: defaultModelId,
          selectedEffectIds: defaultSelectedEffectIds,
          visualGenerationMode: defaultVisualGenerationMode,
          durationSec: defaultDurationSec,
          sceneDurationSec: defaultSceneDurationSec,
          objective: baseDraftSnapshot.objective,
          narrationTone: baseDraftSnapshot.ttsTone,
          bgmType: baseDraftSnapshot.bgmType,
          bgmTrackId: baseDraftSnapshot.bgmTrackId,
        },
        axes: {
          styleIds: selectedStyles,
          modelIds: selectedModels,
          effectGroups:
            defaultSelectedEffectIds.length > 0 ? [defaultSelectedEffectIds] : [],
          visualGenerationModes: selectedVisualModes,
          durationsSec: selectedDurations,
          objectives: selectedObjectives,
          narrationTones: selectedTones,
          bgmTypes: selectedBgmTypes,
        },
        maxItems: 200,
      }),
    [
      combinationMode,
      targetCount,
      macroTheme,
      defaultMacroTheme,
      parsedTopics,
      defaultStyleId,
      defaultModelId,
      defaultSelectedEffectIds,
      defaultVisualGenerationMode,
      defaultDurationSec,
      defaultSceneDurationSec,
      baseDraftSnapshot.objective,
      baseDraftSnapshot.ttsTone,
      baseDraftSnapshot.bgmType,
      baseDraftSnapshot.bgmTrackId,
      selectedStyles,
      selectedModels,
      selectedVisualModes,
      selectedDurations,
      selectedObjectives,
      selectedTones,
      selectedBgmTypes,
    ]
  );

  const finalRows = useMemo(() => {
    const kept = rawMatrixRows.filter((r) => !removedIndices.has(r.index));
    const total = kept.length;
    return kept.map((r, i) => ({
      ...r,
      index: i + 1,
      total,
    }));
  }, [rawMatrixRows, removedIndices]);

  const toggleStr = (list: string[], val: string, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setRemovedIndices(new Set());
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  };

  const toggleNum = (list: number[], val: number, setter: React.Dispatch<React.SetStateAction<number[]>>) => {
    setRemovedIndices(new Set());
    if (list.includes(val)) {
      if (list.length <= 1) return;
      setter(list.filter((x) => x !== val));
    } else {
      setter([...list, val].sort((a, b) => a - b));
    }
  };

  const handleSaveBlueprint = async () => {
    if (!uid || !brandId) return;
    const cleanName = blueprintName.trim() || `Escala ${brandName || brandId} (${finalRows.length} vídeos)`;
    setSavingBlueprint(true);
    try {
      const res = await fetch('/api/studio/plans/scale-blueprints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: activeBlueprintId || undefined,
          uid,
          brandId,
          name: cleanName,
          combinationMode,
          targetCount,
          macroTheme,
          defaultTopics: parsedTopics,
          baseDraftSnapshot,
          variableAxes: {
            styleIds: selectedStyles,
            modelIds: selectedModels,
            effectGroups: defaultSelectedEffectIds.length > 0 ? [defaultSelectedEffectIds] : [],
            visualGenerationModes: selectedVisualModes,
            durationsSec: selectedDurations,
            objectives: selectedObjectives,
            narrationTones: selectedTones,
            bgmTypes: selectedBgmTypes,
            bgmTrackIds: baseDraftSnapshot.bgmTrackId ? [baseDraftSnapshot.bgmTrackId] : [],
          },
          executionOptions: {
            providerProfile,
            llmModel,
            autoDispatchVideos,
            videoExecutionMode,
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.blueprint) {
        const bp = json.blueprint as ScaleBlueprintRecord;
        setActiveBlueprintId(bp.id);
        setBlueprintName(bp.name);
        setSavedBlueprints((prev) => [bp, ...prev.filter((x) => x.id !== bp.id)]);
        setSavedFeedback(true);
        setTimeout(() => setSavedFeedback(false), 2400);
      } else {
        alert(json?.error || 'Não foi possível salvar a receita de escala.');
      }
    } finally {
      setSavingBlueprint(false);
    }
  };

  const handleDeleteBlueprint = async (id: string) => {
    if (!uid || !brandId || !id) return;
    await fetch(
      `/api/studio/plans/scale-blueprints?uid=${encodeURIComponent(uid)}&brandId=${encodeURIComponent(brandId)}&blueprintId=${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ).catch(() => {});
    setSavedBlueprints((prev) => prev.filter((b) => b.id !== id));
    if (activeBlueprintId === id) {
      setActiveBlueprintId('');
    }
  };

  return (
    <section className="rounded-2xl bg-[#0a0a0c] border border-gold-500/40 p-5 space-y-5 shadow-xl">
      {/* Cabeçalho + Carregar / Salvar Receita Reutilizável */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-zinc-800">
        <div>
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-gold-400" />
            <h2 className="text-sm font-black text-white">
              Escala Reutilizável · Geração em Massa (Planos + Jobs de Vídeo)
            </h2>
          </div>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Herda a Marca, Voz, Proporção e Mídias deste Rascunho e multiplica em 2 a 200 vídeos variando Tema, Assunto, Estilo, Modelo, Efeitos e Duração.
          </p>
        </div>

        <span className="px-2.5 py-1 rounded-lg bg-gold-500/15 border border-gold-500/40 font-mono text-xs font-black text-gold-300 shrink-0">
          {finalRows.length} vídeo(s) na matriz
        </span>
      </div>

      {/* Barra de Receitas Salvas */}
      <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-black uppercase tracking-wider text-gold-300 flex items-center gap-1.5">
            <FolderOpen className="w-3.5 h-3.5" />
            Receitas de Escala Salvas ({savedBlueprints.length})
          </span>
          {loadingBlueprints && <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-500" />}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
          <div className="sm:col-span-5">
            <Select
              size="sm"
              value={activeBlueprintId || '__new__'}
              onChange={(val) => {
                if (val === '__new__') {
                  setActiveBlueprintId('');
                  setBlueprintName('');
                  return;
                }
                const found = savedBlueprints.find((b) => b.id === val);
                if (found) applyBlueprint(found);
              }}
              className="w-full"
              options={[
                { value: '__new__', label: '+ Nova Receita de Escala' },
                ...savedBlueprints.map((b) => ({
                  value: b.id,
                  label: `${b.name} (${b.runsCount || 0}x)`,
                })),
              ]}
            />
          </div>
          <div className="sm:col-span-4">
            <input
              type="text"
              value={blueprintName}
              onChange={(e) => setBlueprintName(e.target.value)}
              placeholder="Nome da receita reutilizável..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500"
            />
          </div>
          <div className="sm:col-span-3 flex items-center gap-1.5">
            <button
              type="button"
              disabled={savingBlueprint}
              onClick={() => void handleSaveBlueprint()}
              className="flex-1 py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-gold-500/45 text-xs font-extrabold text-gold-300 flex items-center justify-center gap-1.5 transition"
            >
              {savingBlueprint ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : savedFeedback ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              <span>{savedFeedback ? 'Salva!' : 'Salvar'}</span>
            </button>
            {activeBlueprintId && (
              <button
                type="button"
                onClick={() => void handleDeleteBlueprint(activeBlueprintId)}
                title="Excluir receita salva"
                className="p-2 rounded-xl bg-zinc-900 hover:bg-rose-500/15 border border-zinc-800 hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tema Macro + Lista de Assuntos + Modo de Combinação */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-zinc-300">Modo de Combinação</label>
            <Select
              value={combinationMode}
              onChange={(v) => {
                setRemovedIndices(new Set());
                setCombinationMode(v === 'cartesian' ? 'cartesian' : 'zip_cycle');
              }}
              className="w-full"
              options={[
                { value: 'zip_cycle', label: 'Rotativo Equilibrado (N vídeos revezando eixos)' },
                { value: 'cartesian', label: 'Matriz Combinatória A×B (todas as combinações)' },
              ]}
            />
          </div>
          {combinationMode === 'zip_cycle' && parsedTopics.length === 0 && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-zinc-300">
                Quantidade de Vídeos (quando assuntos vazio)
              </label>
              <Select
                value={String(targetCount)}
                onChange={(v) => {
                  setRemovedIndices(new Set());
                  setTargetCount(Number(v));
                }}
                className="w-full"
                options={[
                  { value: '3', label: '3 vídeos (Teste rápido)' },
                  { value: '5', label: '5 vídeos' },
                  { value: '10', label: '10 vídeos' },
                  { value: '20', label: '20 vídeos' },
                  { value: '30', label: '30 vídeos (1 mês · 1/dia)' },
                  { value: '60', label: '60 vídeos (1 mês · 2/dia)' },
                  { value: '100', label: '100 vídeos' },
                  { value: '200', label: '200 vídeos (Escala Máxima)' },
                ]}
              />
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-bold text-zinc-300">Tema Macro do Lote</label>
          <input
            type="text"
            value={macroTheme}
            onChange={(e) => setMacroTheme(e.target.value)}
            placeholder="Ex.: Como lojas online aumentam vendas com vídeos curtos criados por IA"
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[11px] font-bold text-zinc-300">
              Lista de Assuntos / Pautas (1 por linha · opcional)
            </label>
            <span className="text-[10px] font-mono text-zinc-500">
              {parsedTopics.length > 0
                ? `${parsedTopics.length} assunto(s) informado(s)`
                : 'Vazio = IA gera ângulos inéditos'}
            </span>
          </div>
          <textarea
            rows={4}
            value={topicsText}
            onChange={(e) => {
              setRemovedIndices(new Set());
              setTopicsText(e.target.value);
            }}
            placeholder={
              'Ex.:\nErro #1 que derruba cliques em anúncios de loja\nComo criar comercial animado em 3 minutos sem câmera\nAntes vs Depois: foto estática contra vídeo dinâmico'
            }
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500"
          />
        </div>
      </div>

      {/* Eixos Multivariáveis */}
      <div className="space-y-3.5 pt-2 border-t border-zinc-800/80">
        {/* Estilos */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-zinc-200">
              Estilos Visuais ({selectedStyles.length === 0 ? 'Usa do Rascunho / Auto' : `${selectedStyles.length} selecionado(s)`})
            </span>
            {selectedStyles.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedStyles([])}
                className="text-[10px] text-zinc-400 hover:text-gold-300"
              >
                Limpar
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
            {styles.slice(0, 24).map((st) => {
              const active = selectedStyles.includes(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleStr(selectedStyles, st.id, setSelectedStyles)}
                  className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-bold transition ${
                    active
                      ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {st.name || st.id}
                </button>
              );
            })}
          </div>
        </div>

        {/* Modelos de Vídeo */}
        {models.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-zinc-200">
                Modelos de Vídeo ({selectedModels.length === 0 ? 'Usa do Rascunho / Livre' : `${selectedModels.length} selecionado(s)`})
              </span>
              {selectedModels.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedModels([])}
                  className="text-[10px] text-zinc-400 hover:text-gold-300"
                >
                  Limpar
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
              {models.slice(0, 18).map((m) => {
                const active = selectedModels.includes(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => toggleStr(selectedModels, m.id, setSelectedModels)}
                    className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-bold transition ${
                      active
                        ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Geração Visual + Durações */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-zinc-200 block">Geração Visual (A/B ou Fixo)</span>
            <div className="flex gap-2">
              {(['code', 'generative'] as const).map((vm) => {
                const active = selectedVisualModes.includes(vm);
                return (
                  <button
                    key={vm}
                    type="button"
                    onClick={() => {
                      setRemovedIndices(new Set());
                      if (active && selectedVisualModes.length <= 1) return;
                      setSelectedVisualModes(
                        active
                          ? selectedVisualModes.filter((x) => x !== vm)
                          : [...selectedVisualModes, vm]
                      );
                    }}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg border text-[11px] font-bold transition ${
                      active
                        ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {vm === 'code' ? 'Visual em Código' : 'Visual Generativa'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-zinc-200 block">Durações</span>
            <div className="flex flex-wrap gap-1.5">
              {DURATION_CHIPS.map((d) => {
                const active = selectedDurations.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleNum(selectedDurations, d, setSelectedDurations)}
                    className={`px-2.5 py-1 rounded-lg border text-[10.5px] font-bold transition ${
                      active
                        ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {d}s
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Objetivo, Tom e Trilha */}
        <div className="grid grid-cols-1 gap-2.5">
          <div className="space-y-1">
            <span className="text-[10.5px] font-bold text-zinc-400 block">Objetivos (opcional · multi-seleção)</span>
            <div className="flex flex-wrap gap-1.5">
              {OBJECTIVE_CHIPS.map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => toggleStr(selectedObjectives, o, setSelectedObjectives)}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold transition ${
                    selectedObjectives.includes(o)
                      ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-[10.5px] font-bold text-zinc-400 block">Tons de Narração (opcional · multi-seleção)</span>
            <div className="flex flex-wrap gap-1.5">
              {TONE_CHIPS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggleStr(selectedTones, t, setSelectedTones)}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold transition ${
                    selectedTones.includes(t)
                      ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <span className="text-[10.5px] font-bold text-zinc-400 block">Tipos de Trilha BGM (opcional · multi-seleção)</span>
            <div className="flex flex-wrap gap-1.5">
              {BGM_TYPE_CHIPS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => toggleStr(selectedBgmTypes, b, setSelectedBgmTypes)}
                  className={`px-2 py-0.5 rounded-md border text-[10px] font-bold transition ${
                    selectedBgmTypes.includes(b)
                      ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Auto-Dispatch para Jobs de Geração de Vídeo */}
      <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/35 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-extrabold text-white flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              Auto-disparar Jobs de Vídeo para cada plano gerado
            </span>
            <span className="text-[10.5px] text-zinc-400 block mt-0.5">
              {autoDispatchVideos
                ? 'Assim que cada planejamento fica pronto, o sistema já inicia automaticamente o Job de vídeo (step_1_init).'
                : 'Gera apenas os planejamentos prontos na fila para você revisar antes de criar os vídeos.'}
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoDispatchVideos}
            onClick={() => setAutoDispatchVideos((v) => !v)}
            className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
              autoDispatchVideos ? 'bg-emerald-500 justify-end' : 'bg-zinc-700 justify-start'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white shadow" />
          </button>
        </div>
        {autoDispatchVideos && (
          <div className="flex items-center gap-2 pt-1">
            <span className="text-[10.5px] font-bold text-zinc-300">Modo do Job de Vídeo:</span>
            <button
              type="button"
              onClick={() => setVideoExecutionMode('auto')}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border ${
                videoExecutionMode === 'auto'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              Automático (Sem pausas)
            </button>
            <button
              type="button"
              onClick={() => setVideoExecutionMode('manual')}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border ${
                videoExecutionMode === 'manual'
                  ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              Manual (Aguardar checkpoints)
            </button>
          </div>
        )}
      </div>

      {/* Prévia Editável da Matriz (#1 .. #N) */}
      <div className="rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden">
        <div className="px-3.5 py-2 bg-zinc-900/80 border-b border-zinc-800 flex items-center justify-between text-[11px]">
          <span className="font-black text-zinc-200 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-gold-400" />
            Prévia da Matriz ({finalRows.length} item(ns))
          </span>
          {removedIndices.size > 0 && (
            <button
              type="button"
              onClick={() => setRemovedIndices(new Set())}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-gold-300 hover:underline"
            >
              <RotateCcw className="w-3 h-3" />
              Restaurar {removedIndices.size} removido(s)
            </button>
          )}
        </div>
        <div className="max-h-56 overflow-y-auto divide-y divide-zinc-800/60">
          {finalRows.slice(0, 40).map((row) => (
            <div
              key={`${row.index}-${row.label}`}
              className="px-3.5 py-2 flex items-center justify-between gap-2 text-[11px] hover:bg-zinc-900/50"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="font-bold text-zinc-100 truncate">{row.label}</div>
                <div className="flex flex-wrap gap-1 font-mono text-[9.5px]">
                  <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-gold-300">
                    {row.resolvedVars.styleId || 'Estilo Auto'}
                  </span>
                  {row.resolvedVars.modelId && (
                    <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-sky-300">
                      Modelo: {row.resolvedVars.modelId}
                    </span>
                  )}
                  <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                    {row.resolvedVars.durationSec}s
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-emerald-300">
                    {row.resolvedVars.visualGenerationMode === 'code' ? 'Código' : 'Generativa'}
                  </span>
                  {row.resolvedVars.narrationTone && (
                    <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                      {row.resolvedVars.narrationTone}
                    </span>
                  )}
                </div>
              </div>
              {finalRows.length > 2 && (
                <button
                  type="button"
                  onClick={() => {
                    const orig = rawMatrixRows.find(
                      (r) => !removedIndices.has(r.index) && r.label === row.label
                    );
                    if (orig) setRemovedIndices((prev) => new Set([...Array.from(prev), orig.index]));
                  }}
                  title="Remover da matriz"
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
          {finalRows.length > 40 && (
            <div className="px-3.5 py-2 text-center text-[10.5px] text-zinc-500 font-mono">
              ... +{finalRows.length - 40} itens adicionais na fila (total {finalRows.length})
            </div>
          )}
        </div>
      </div>

      {/* Botão Disparar Lote em Escala */}
      <button
        type="button"
        disabled={launching || finalRows.length < 2 || (!macroTheme.trim() && parsedTopics.length === 0)}
        onClick={() =>
          void onLaunchScale({
            title:
              blueprintName.trim() ||
              macroTheme.trim().slice(0, 60) ||
              `Escala (${finalRows.length} vídeos)`,
            macroTheme: macroTheme.trim() || parsedTopics[0] || 'Campanha em Escala',
            combinationMode,
            matrixItems: finalRows,
            scaleBlueprintId: activeBlueprintId || undefined,
            scaleBlueprintName: blueprintName.trim() || undefined,
            autoDispatchVideos,
            videoExecutionMode,
          })
        }
        className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F5B800] to-amber-400 hover:brightness-110 disabled:opacity-45 text-black text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-gold-600/25 transition"
      >
        {launching ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : autoDispatchVideos ? (
          <Play className="w-4 h-4 fill-current" />
        ) : (
          <Sparkles className="w-4 h-4" />
        )}
        <span>
          {launching
            ? 'Criando Fila de Escala...'
            : autoDispatchVideos
              ? `Disparar Escala (${finalRows.length} Planos + ${finalRows.length} Jobs de Vídeo)`
              : `Disparar Escala (${finalRows.length} Planejamentos na Fila)`}
        </span>
      </button>
    </section>
  );
}
