'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Globe, Loader2, Save, Upload, Layers, Sparkles } from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { uploadStudio3DAssetFile } from '@/lib/client-asset-upload';
import {
  BUILTIN_PROCEDURAL_WORLDS,
  type CameraMoveKind,
  type EnvironmentBlueprint,
  type EnvironmentLightingMood,
  type EnvironmentPresetId,
  type ParticleKind,
  type WorldAspectRatio,
  type WorldRenderMode,
} from '@/lib/procedural-world/environments';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import ProceduralWorldRuntime from '@/components/studio/runtimes/ProceduralWorldRuntime';
import EnvironmentPipelineInspector from '@/components/studio/EnvironmentPipelineInspector';
import { HeaderStyleSelector } from '@/components/studio/StylePreviewToolbar';
import PreviewSuperTimeline, {
  buildWorldPreviewTimeline,
  usePreviewPlaybackClock,
} from '@/components/studio/timeline/PreviewSuperTimeline';
import StudioFullscreenPreviewModal, {
  type StudioPreviewAspectRatio,
} from '@/components/studio/StudioFullscreenPreviewModal';

const PRESET_OPTIONS: Array<{ id: EnvironmentPresetId; label: string }> = [
  { id: 'minimal-dark-studio', label: 'Estúdio Dark Profundo' },
  { id: 'editorial-paper', label: 'Papel Editorial & Documentário' },
  { id: 'blueprint-grid', label: 'Blueprint & Grade Técnica' },
  { id: 'infinity-cyclorama', label: 'Ciclorama Infinito (Chão Fixo)' },
  { id: 'cinema-bokeh', label: 'Atmosfera Cinema & Bokeh' },
  { id: 'minimal-collage-layers', label: 'Colagem Minimal em Camadas' },
  { id: 'ai-scenic-25d', label: 'Cenário 2.5D Gerado por IA (Chão Calibrado)' },
];

const QUICK_SCENIC_PROMPTS = [
  { label: 'Neve & Pinheiros', prompt: 'peaceful snowy forest clearing with flat snow path in foreground, soft winter sunlight, depth of field' },
  { label: 'Estúdio Moderno', prompt: 'minimalist warm architectural studio room with clean wooden floor in foreground and soft window light' },
  { label: 'Rua Noturna', prompt: 'atmospheric cinematic city street at night with flat wet sidewalk in foreground, soft bokeh lights' },
  { label: 'Montanhas', prompt: 'scenic alpine valley at golden hour with flat meadow floor in foreground, clean horizon' },
];

export default function WorldsPage() {
  const { user } = useAuth();
  const { activeBrand, effectiveBrandPalette } = useActiveBrand();
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const [worlds, setWorlds] = useState<EnvironmentBlueprint[]>(BUILTIN_PROCEDURAL_WORLDS);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'global' | 'brand'>('all');
  const [aspectRatio, setAspectRatio] = useState<WorldAspectRatio>('9:16');
  const [activeWorld, setActiveWorld] = useState<EnvironmentBlueprint | null>(null);
  const [hoveredWorldId, setHoveredWorldId] = useState<string | null>(null);
  const [showFloorGuide, setShowFloorGuide] = useState(true);
  const [previewStageLimit, setPreviewStageLimit] = useState<number | null>(null);
  const [generatingScenic, setGeneratingScenic] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadWorlds = () => {
    setLoading(true);
    fetch('/api/studio/worlds')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.worlds) && data.worlds.length > 0) setWorlds(data.worlds);
      })
      .catch((err) => console.error('Erro ao carregar ambientes 2D:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadWorlds();
  }, []);

  const handleSave = async () => {
    if (!activeWorld) return;
    setSaving(true);
    try {
      const payload: EnvironmentBlueprint = {
        ...activeWorld,
        mode: '2d',
        scope: activeWorld.scope || 'global',
        brandId: activeWorld.scope === 'brand' ? activeWorld.brandId || activeBrand?.id || null : null,
      };
      const res = await fetch('/api/studio/worlds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ world: payload }),
      });
      if (res.ok) loadWorlds();
    } finally {
      setSaving(false);
    }
  };

  const selectedStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

  const handleGenerate25dScenic = async (overridePrompt?: string) => {
    if (!activeWorld) return;
    const promptText = (overridePrompt ?? activeWorld.aiPrompt ?? '').trim();
    if (!promptText) return;
    setGeneratingScenic(true);
    try {
      const styleDirective =
        selectedStyle?.aiDirectives?.imagePromptPrefix ||
        'clean cinematic editorial illustration, balanced depth of field, clear flat ground in lower foreground';
      const res = await fetch('/api/studio/generate-ai-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenePrompt: `${promptText}, clear unobstructed floor in lower foreground for character standing`,
          style: styleDirective,
          aspectRatio,
        }),
      });
      const data = await res.json();
      if (data?.success && typeof data.imageUrl === 'string') {
        setActiveWorld({
          ...activeWorld,
          renderMode: 'ultrarealistic-photo-2.5d',
          aiPrompt: promptText,
          mediaUrl: data.imageUrl,
          groundPlane: {
            groundY: activeWorld.groundPlane?.groundY ?? 80,
            contactShadowOpacity: activeWorld.groundPlane?.contactShadowOpacity ?? 0.6,
            perspectiveScale: activeWorld.groundPlane?.perspectiveScale ?? 1.0,
            hasFixedFloor: true,
          },
        });
      }
    } finally {
      setGeneratingScenic(false);
    }
  };

  const worldClock = usePreviewPlaybackClock(8, activeWorld?.id || null, true);
  const worldTimelineProject = useMemo(
    () => (activeWorld ? buildWorldPreviewTimeline(activeWorld, 8) : null),
    [activeWorld]
  );

  const categories = useMemo(
    () => ['Todos', ...Array.from(new Set(worlds.map((w) => w.category || 'Ambiente 2D')))],
    [worlds]
  );

  const filtered = useMemo(() => {
    return worlds.filter((w) => {
      if (selectedCategory !== 'Todos' && (w.category || 'Ambiente 2D') !== selectedCategory) {
        return false;
      }
      if (scopeFilter === 'global' && w.scope === 'brand') return false;
      if (scopeFilter === 'brand') {
        if (!activeBrand) return w.scope === 'brand';
        return w.scope === 'brand' && (!w.brandId || w.brandId === activeBrand.id);
      }
      if (w.scope === 'brand' && activeBrand && w.brandId && w.brandId !== activeBrand.id) {
        return false;
      }
      return true;
    });
  }, [worlds, selectedCategory, scopeFilter, activeBrand]);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold mb-2">
            <Globe className="w-3.5 h-3.5 text-zinc-300" />
            <span>Pipeline 8 Camadas (Model → Texture → Shading → Lighting → Fog → Rain → Post) + 2.5D IA</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            Ambientes & Palcos 2D
          </h1>
          <p className="text-zinc-400 text-xs md:text-sm mt-1 max-w-2xl">
            Cada ambiente conta com pipeline cinematográfico completo em 8 camadas independentes (modelo, cor base, textura, sombreamento/reflexo, iluminação volumétrica, neblina, chuva com respingos e pós-processamento) + chão calibrado para avatares.
          </p>
        </div>

        <HeaderStyleSelector
          selectedStyleId={selectedStyleId}
          onChangeStyleId={setSelectedStyleId}
          stylesList={styles}
          onStylesLoaded={setStyles}
        />
      </div>

      {/* Filtros Escopo + Categorias + Formato da Grade */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                selectedCategory === cat
                  ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                  : 'bg-zinc-900/70 text-zinc-400 border-zinc-800 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl bg-zinc-900 border border-zinc-800 p-1">
            {(['9:16', '16:9', '1:1'] as WorldAspectRatio[]).map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() => setAspectRatio(ar)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  aspectRatio === ar ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-xl bg-zinc-900 border border-zinc-800 p-1 text-[11px] font-bold">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'global', label: 'Plataforma (Globais)' },
              { id: 'brand', label: activeBrand ? `Da Marca (${activeBrand.name})` : 'Customizados' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScopeFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg transition-colors ${
                scopeFilter === tab.id ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
          </div>
        </div>
      </div>

      {/* Grid de Ambientes 2D */}
      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-zinc-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          Carregando ambientes 2D...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 rounded-2xl border border-zinc-800 bg-[#0a0a0a] text-center space-y-2">
          <Layers className="w-8 h-8 text-zinc-600 mx-auto" />
          <p className="text-sm font-bold text-white">Nenhum ambiente encontrado nesse filtro</p>
          <p className="text-xs text-zinc-400">
            Ajuste os filtros de categoria ou escopo acima para visualizar os ambientes 2D disponíveis.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((world) => {
            const aspectClass =
              aspectRatio === '16:9'
                ? 'aspect-video'
                : aspectRatio === '1:1'
                  ? 'aspect-square'
                  : 'aspect-[9/14]';
            return (
              <div
                key={world.id}
                onClick={() => {
                  setPreviewStageLimit(null);
                  setActiveWorld({ ...world });
                }}
                onMouseEnter={() => setHoveredWorldId(world.id)}
                onMouseLeave={() => setHoveredWorldId((prev) => (prev === world.id ? null : prev))}
                className="group cursor-pointer rounded-2xl border border-zinc-800 hover:border-zinc-500 bg-[#0a0a0a] overflow-hidden flex flex-col transition-all"
              >
                <div className={`relative w-full ${aspectClass} overflow-hidden bg-zinc-950`}>
                  <ProceduralWorldRuntime
                    blueprint={world}
                    mode={hoveredWorldId === world.id ? 'loop' : 'controlled'}
                    currentTimeSec={0.5}
                    aspectRatio={aspectRatio}
                    activeStyle={selectedStyle}
                    brandPalette={effectiveBrandPalette}
                  />
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5 z-10">
                    <span className="px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-zinc-200 backdrop-blur">
                      {world.renderMode === 'ultrarealistic-photo-2.5d'
                        ? 'Foto Real 2.5D'
                        : world.renderMode === 'ultrarealistic-video-bg'
                          ? 'Vídeo Real'
                          : '2D Paralaxe'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-gold-500/20 border border-gold-400/40 text-[10px] font-bold text-gold-200 backdrop-blur">
                      8 Camadas
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-semibold text-zinc-300 backdrop-blur">
                      {world.scope === 'brand' ? 'Da Marca' : 'Global'}
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white group-hover:text-zinc-200 transition-colors">
                      {world.name}
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{world.description}</p>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-2 border-t border-zinc-800/80">
                    <span className="font-mono">{world.id}</span>
                    <span className="text-zinc-300 font-semibold">Personalizar →</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Fullscreen Imersivo v11.4 — Ambientes & Cenários 2D */}
      {activeWorld && (
        <StudioFullscreenPreviewModal
          modalId={`world-preview-${activeWorld.id}`}
          title={activeWorld.name}
          subtitle="Pipeline de 8 Camadas (Model → Cor → Textura → Shading → Lighting → Fog → Rain → Post) + Chão Calibrado"
          aspectRatio={aspectRatio as StudioPreviewAspectRatio}
          onChangeAspectRatio={(ar) => setAspectRatio(ar)}
          onClose={() => {
            setPreviewStageLimit(null);
            setActiveWorld(null);
          }}
          headerActions={
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gold-500 text-black text-xs font-black disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Salvar Ambiente</span>
            </button>
          }
          renderStage={({ aspectRatio: ar }) => (
            <ProceduralWorldRuntime
              blueprint={activeWorld}
              mode="controlled"
              currentTimeSec={worldClock.currentTimeSec}
              durationSec={8}
              aspectRatio={ar}
              activeStyle={selectedStyle}
              brandPalette={effectiveBrandPalette}
              showFloorGuide={showFloorGuide}
              previewStageLimit={previewStageLimit}
            />
          )}
          inspector={
            <div className="space-y-3.5 text-xs">
              <EnvironmentPipelineInspector
                world={activeWorld}
                onChangeWorld={setActiveWorld}
                previewStageLimit={previewStageLimit}
                onChangePreviewStageLimit={setPreviewStageLimit}
              />

              <div>
                <label className="text-zinc-400 font-semibold block mb-1">Nome do Ambiente</label>
                <input
                  value={activeWorld.name}
                  onChange={(e) => setActiveWorld({ ...activeWorld, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-zinc-400 font-semibold block mb-1">Cenário Base 2D</label>
                  <select
                    value={activeWorld.preset}
                    onChange={(e) =>
                      setActiveWorld({
                        ...activeWorld,
                        preset: e.target.value as EnvironmentPresetId,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                  >
                    {PRESET_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-zinc-400 font-semibold block mb-1">Modalidade</label>
                  <select
                    value={activeWorld.renderMode || '2d-parallax'}
                    onChange={(e) =>
                      setActiveWorld({
                        ...activeWorld,
                        renderMode: e.target.value as WorldRenderMode,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                  >
                    <option value="2d-parallax">Ilustração 2D Paralaxe</option>
                    <option value="fictional-stylized">Cenário Fictício 2D</option>
                    <option value="ultrarealistic-photo-2.5d">Foto Real 2.5D (Ken Burns)</option>
                    <option value="ultrarealistic-video-bg">Vídeo Real B-Roll (.MP4)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-zinc-400 font-semibold block mb-1">Movimento de Câmera</label>
                  <select
                    value={activeWorld.cameraMove || 'dolly-in'}
                    onChange={(e) =>
                      setActiveWorld({
                        ...activeWorld,
                        cameraMove: e.target.value as CameraMoveKind,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                  >
                    <option value="dolly-in">Dolly In (Aproximação)</option>
                    <option value="pan-right">Pan Direita</option>
                    <option value="pan-left">Pan Esquerda</option>
                    <option value="orbit">Órbita Suave</option>
                    <option value="ken-burns">Ken Burns Editorial</option>
                    <option value="static">Estático</option>
                  </select>
                </div>

                <div>
                  <label className="text-zinc-400 font-semibold block mb-1">Partículas Atmosféricas</label>
                  <select
                    value={activeWorld.particleKind || 'dust'}
                    onChange={(e) =>
                      setActiveWorld({
                        ...activeWorld,
                        particleKind: e.target.value as ParticleKind,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                  >
                    <option value="dust">Poeira de Luz</option>
                    <option value="bokeh">Bokeh Editorial</option>
                    <option value="stars">Estrelas / Cosmos</option>
                    <option value="rain">Chuva Noir</option>
                    <option value="snow">Neve / Flocos</option>
                    <option value="fireflies">Vagalumes</option>
                    <option value="none">Sem partículas</option>
                  </select>
                </div>
              </div>

              {/* Micro-Atributos Numéricos do Cenário */}
              <div className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-black uppercase tracking-wider text-gold-300">
                    Micro-Atributos do Cenário (Numéricos)
                  </span>
                  <select
                    value={activeWorld.sceneConfig?.lightingMood || 'auto'}
                    onChange={(e) =>
                      setActiveWorld({
                        ...activeWorld,
                        sceneConfig: {
                          ...(activeWorld.sceneConfig || {}),
                          lightingMood: e.target.value as EnvironmentLightingMood,
                        },
                      })
                    }
                    className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-[10.5px] font-bold text-white"
                  >
                    <option value="auto">Luz Automática</option>
                    <option value="dramatic">Dramático</option>
                    <option value="warm-studio">Estúdio Quente</option>
                    <option value="neon-night">Noite Neon</option>
                    <option value="daylight">Luz do Dia</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Profundidade Paralaxe</span>
                      <span className="font-mono text-zinc-200">
                        {(activeWorld.sceneConfig?.parallaxDepth ?? 1).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.2}
                      max={2.0}
                      step={0.05}
                      value={activeWorld.sceneConfig?.parallaxDepth ?? 1}
                      onChange={(e) =>
                        setActiveWorld({
                          ...activeWorld,
                          sceneConfig: {
                            ...(activeWorld.sceneConfig || {}),
                            parallaxDepth: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Linha do Horizonte</span>
                      <span className="font-mono text-zinc-200">
                        {Math.round(activeWorld.sceneConfig?.horizonPct ?? 73)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={55}
                      max={82}
                      step={1}
                      value={activeWorld.sceneConfig?.horizonPct ?? 73}
                      onChange={(e) =>
                        setActiveWorld({
                          ...activeWorld,
                          sceneConfig: {
                            ...(activeWorld.sceneConfig || {}),
                            horizonPct: parseInt(e.target.value, 10),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Zoom de Câmera</span>
                      <span className="font-mono text-zinc-200">
                        {Math.round((activeWorld.sceneConfig?.cameraZoom ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.9}
                      max={1.35}
                      step={0.02}
                      value={activeWorld.sceneConfig?.cameraZoom ?? 1}
                      onChange={(e) =>
                        setActiveWorld({
                          ...activeWorld,
                          sceneConfig: {
                            ...(activeWorld.sceneConfig || {}),
                            cameraZoom: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Densidade Atmosférica</span>
                      <span className="font-mono text-zinc-200">
                        {Math.round((activeWorld.sceneConfig?.atmosphereDensity ?? 0.7) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activeWorld.sceneConfig?.atmosphereDensity ?? 0.7}
                      onChange={(e) =>
                        setActiveWorld({
                          ...activeWorld,
                          sceneConfig: {
                            ...(activeWorld.sceneConfig || {}),
                            atmosphereDensity: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>

                  <label className="space-y-1 col-span-2">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Espessura do Contorno do Estilo</span>
                      <span className="font-mono text-zinc-200">
                        {(activeWorld.sceneConfig?.strokeScale ?? 1).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2.0}
                      step={0.05}
                      value={activeWorld.sceneConfig?.strokeScale ?? 1}
                      onChange={(e) =>
                        setActiveWorld({
                          ...activeWorld,
                          sceneConfig: {
                            ...(activeWorld.sceneConfig || {}),
                            strokeScale: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="text-zinc-400 font-semibold block mb-1">Escopo do Ambiente</label>
                <select
                  value={activeWorld.scope || 'global'}
                  onChange={(e) =>
                    setActiveWorld({
                      ...activeWorld,
                      scope: e.target.value as 'global' | 'brand',
                      brandId: e.target.value === 'brand' ? activeBrand?.id || null : null,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                >
                  <option value="global">Global da Plataforma (todos os projetos)</option>
                  <option value="brand">
                    Exclusivo da Marca Ativa {activeBrand ? `(${activeBrand.name})` : ''}
                  </option>
                </select>
              </div>

              {/* Calibração Física do Chão para Avatares (v11.6) */}
              <div className="p-3 rounded-xl bg-zinc-950/90 border border-gold-500/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-black uppercase tracking-wider text-gold-300">
                    Chão Calibrado (Ancoragem de Avatares)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFloorGuide((v) => !v)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                      showFloorGuide
                        ? 'bg-gold-500/20 border-gold-400/50 text-gold-200'
                        : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                    }`}
                  >
                    {showFloorGuide ? 'Guia Visível' : 'Guia Oculta'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Linha do Chão (Pés)</span>
                      <span className="font-mono text-zinc-200">
                        {Math.round(activeWorld.groundPlane?.groundY ?? activeWorld.sceneConfig?.horizonPct ?? 79)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={58}
                      max={88}
                      step={1}
                      value={activeWorld.groundPlane?.groundY ?? activeWorld.sceneConfig?.horizonPct ?? 79}
                      onChange={(e) => {
                        const gy = parseInt(e.target.value, 10);
                        setActiveWorld({
                          ...activeWorld,
                          groundPlane: {
                            ...(activeWorld.groundPlane || { hasFixedFloor: true }),
                            groundY: gy,
                          },
                        });
                      }}
                      className="w-full accent-gold-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Sombra de Contato</span>
                      <span className="font-mono text-zinc-200">
                        {Math.round((activeWorld.groundPlane?.contactShadowOpacity ?? 0.55) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={activeWorld.groundPlane?.contactShadowOpacity ?? 0.55}
                      onChange={(e) =>
                        setActiveWorld({
                          ...activeWorld,
                          groundPlane: {
                            ...(activeWorld.groundPlane || { groundY: 79, hasFixedFloor: true }),
                            contactShadowOpacity: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>
                </div>
              </div>

              {(activeWorld.renderMode === 'ultrarealistic-photo-2.5d' ||
                activeWorld.renderMode === 'ultrarealistic-video-bg' ||
                activeWorld.preset === 'ai-scenic-25d') && (
                <div className="p-3 rounded-xl border border-zinc-800 bg-zinc-950/80 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-zinc-200 font-bold flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-gold-400" />
                      Cenário 2.5D Gerado por IA (ou Upload)
                    </label>
                  </div>

                  {activeWorld.renderMode !== 'ultrarealistic-video-bg' && (
                    <>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_SCENIC_PROMPTS.map((qp) => (
                          <button
                            key={qp.label}
                            type="button"
                            disabled={generatingScenic}
                            onClick={() => void handleGenerate25dScenic(qp.prompt)}
                            className="px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[10px] font-bold text-zinc-300 hover:text-white transition-colors"
                          >
                            {qp.label}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={activeWorld.aiPrompt || ''}
                        onChange={(e) => setActiveWorld({ ...activeWorld, aiPrompt: e.target.value })}
                        placeholder="Ex.: trilha na neve com pinheiros ao fundo e chão plano no primeiro plano..."
                        className="w-full px-2.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] text-white"
                      />
                      <button
                        type="button"
                        disabled={generatingScenic || !(activeWorld.aiPrompt || '').trim()}
                        onClick={() => void handleGenerate25dScenic()}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gold-500 text-black font-black text-[11px] disabled:opacity-50"
                      >
                        {generatingScenic ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {generatingScenic
                            ? 'Gerando Cenário 2.5D no Estilo Ativo...'
                            : `Gerar Cenário 2.5D${selectedStyle ? ` (${selectedStyle.name})` : ''}`}
                        </span>
                      </button>
                    </>
                  )}

                  <div className="flex items-center gap-2 pt-1 border-t border-zinc-800/80">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold shrink-0">
                      {uploadingAsset ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      {activeWorld.renderMode === 'ultrarealistic-video-bg' ? 'Enviar MP4' : 'Enviar Foto'}
                      <input
                        type="file"
                        accept={
                          activeWorld.renderMode === 'ultrarealistic-video-bg'
                            ? 'video/mp4,video/webm'
                            : 'image/png,image/jpeg,image/webp'
                        }
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f || !user?.uid) return;
                          setUploadingAsset(true);
                          try {
                            const uploaded = await uploadStudio3DAssetFile(user.uid, 'worlds', f);
                            if (activeWorld.renderMode === 'ultrarealistic-video-bg') {
                              setActiveWorld({ ...activeWorld, videoUrl: uploaded.downloadUrl });
                            } else {
                              setActiveWorld({ ...activeWorld, mediaUrl: uploaded.downloadUrl });
                            }
                          } finally {
                            setUploadingAsset(false);
                          }
                        }}
                      />
                    </label>
                    <span className="text-[10px] text-zinc-500 truncate">
                      {activeWorld.videoUrl || activeWorld.mediaUrl || 'Nenhum arquivo enviado'}
                    </span>
                  </div>
                </div>
              )}

              <div className="p-3 rounded-xl border border-zinc-800 bg-zinc-900/40 text-[11px] text-zinc-300">
                <strong className="text-white block mb-0.5">Arquitetura Minimalista + Chão Calibrado</strong>
                Os 6 palcos de estúdio mantêm fundo limpo sem poluição. Para mundos ricos (neve, casas, ruas), gere o cenário 2.5D por IA acima e ajuste a linha do chão para os avatares pisarem firmes.
              </div>
            </div>
          }
          timeline={
            worldTimelineProject ? (
              <PreviewSuperTimeline
                project={worldTimelineProject}
                currentTimeSec={worldClock.currentTimeSec}
                isPlaying={worldClock.isPlaying}
                defaultZoomPxPerSec={90}
                fillHeight={true}
                subtitle={`${activeWorld.preset} · Câmera ${activeWorld.cameraMove || 'dolly-in'} · Partículas ${activeWorld.particleKind || 'dust'}`}
                onSeek={(t) => {
                  worldClock.setIsPlaying(false);
                  worldClock.seek(t);
                }}
                onTogglePlay={worldClock.togglePlay}
              />
            ) : null
          }
        />
      )}
    </div>
  );
}
