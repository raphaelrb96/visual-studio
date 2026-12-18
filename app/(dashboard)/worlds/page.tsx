'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Globe, Check, Loader2, Wand2, X, Save, Sparkles, Upload, Layers } from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { uploadStudio3DAssetFile } from '@/lib/client-asset-upload';
import {
  BUILTIN_PROCEDURAL_WORLDS,
  type CameraMoveKind,
  type EnvironmentBlueprint,
  type EnvironmentPresetId,
  type ParticleKind,
  type WorldAspectRatio,
  type WorldRenderMode,
} from '@/lib/procedural-world/environments';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import ProceduralWorldRuntime from '@/components/studio/runtimes/ProceduralWorldRuntime';
import StylePreviewToolbar from '@/components/studio/StylePreviewToolbar';
import PreviewSuperTimeline, {
  buildWorldPreviewTimeline,
  usePreviewPlaybackClock,
} from '@/components/studio/timeline/PreviewSuperTimeline';

const PRESET_OPTIONS: Array<{ id: EnvironmentPresetId; label: string }> = [
  { id: 'studio-editorial', label: 'Estúdio Editorial + Telão' },
  { id: 'podcast-stage', label: 'Estúdio Podcast / Talk Show' },
  { id: 'modern-office', label: 'Escritório & Sala Criativa' },
  { id: 'night-city-parallax', label: 'Metrópole Noturna Paralaxe' },
  { id: 'low-poly-mountains', label: 'Montanhas & Natureza' },
  { id: 'cartoon-forest', label: 'Floresta Cartoon Ilustrada' },
  { id: 'cyber-grid-lab', label: 'Laboratório Tech & Dados' },
  { id: 'deep-space-nebula', label: 'Espaço & Nebulosa' },
  { id: 'noir-rain-alley', label: 'Cena Noir & Chuva' },
  { id: 'documentary-desert', label: 'Deserto Documentário' },
];

export default function WorldsPage() {
  const { user } = useAuth();
  const { activeBrand, effectiveBrandPalette } = useActiveBrand();
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const [worlds, setWorlds] = useState<EnvironmentBlueprint[]>(BUILTIN_PROCEDURAL_WORLDS);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'global' | 'brand'>('all');
  const [aspectRatio, setAspectRatio] = useState<WorldAspectRatio>('9:16');
  const [activeWorld, setActiveWorld] = useState<EnvironmentBlueprint | null>(null);
  const [saving, setSaving] = useState(false);

  // IA Modal
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiScope, setAiScope] = useState<'global' | 'brand'>('brand');
  const [generatingAi, setGeneratingAi] = useState(false);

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

  const handleSeed = async () => {
    setSyncing(true);
    try {
      await fetch('/api/studio/worlds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'seed_builtin' }),
      });
      loadWorlds();
    } finally {
      setSyncing(false);
    }
  };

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

  const handleGenerateAi = async () => {
    if (!aiPrompt.trim()) return;
    setGeneratingAi(true);
    try {
      const res = await fetch('/api/studio/procedural/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetType: 'world',
          prompt: aiPrompt.trim(),
          scope: aiScope === 'brand' && activeBrand ? 'brand' : 'global',
          brandId: aiScope === 'brand' && activeBrand ? activeBrand.id : null,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.asset) {
        const w = data.asset as EnvironmentBlueprint;
        setShowAiModal(false);
        setAiPrompt('');
        loadWorlds();
        setActiveWorld(w);
      }
    } finally {
      setGeneratingAi(false);
    }
  };

  const selectedStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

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
            <span>Ambientes 2D Paralaxe • Dual-Color (Natureza Fiel + Telões e LEDs da Marca)</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            Ambientes & Cenários 2D
          </h1>
          <p className="text-zinc-400 text-xs md:text-sm mt-1 max-w-2xl">
            Cenários genéricos universais com múltiplas camadas de paralaxe em 60 FPS: céu, árvores e arquitetura preservam cores naturais, enquanto telões, LEDs e acentos vestem automaticamente a paleta da marca selecionada no cabeçalho.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 ml-auto shrink-0">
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
          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold flex items-center gap-1.5"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Criar Ambiente com IA
          </button>
          <button
            type="button"
            onClick={handleSeed}
            disabled={syncing}
            className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Sincronizar ({BUILTIN_PROCEDURAL_WORLDS.length})
          </button>
        </div>
      </div>

      {/* Toolbar 27 Estilos + Marca Ativa Global */}
      <StylePreviewToolbar
        selectedStyleId={selectedStyleId}
        onChangeStyleId={setSelectedStyleId}
        inheritsBrandPalette={true}
        hybridLabel="Natureza fiel + Telões e LEDs na paleta da marca"
        stylesList={styles}
        onStylesLoaded={setStyles}
      />

      {/* Filtros Escopo + Categorias */}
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
            Crie um cenário exclusivo com o botão <strong>Criar Ambiente com IA</strong> acima.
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
                onClick={() => setActiveWorld({ ...world })}
                className="group cursor-pointer rounded-2xl border border-zinc-800 hover:border-zinc-500 bg-[#0a0a0a] overflow-hidden flex flex-col transition-all"
              >
                <div className={`relative w-full ${aspectClass} overflow-hidden bg-zinc-950`}>
                  <ProceduralWorldRuntime
                    blueprint={world}
                    mode="loop"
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

      {/* Modal Inspector & Customização */}
      {activeWorld && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-[#0b0b0d] p-5 md:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-white">{activeWorld.name}</h2>
                <p className="text-xs text-zinc-400">
                  Ajuste câmera 2D, partículas, foto/vídeo de fundo e escopo (Global ou Marca Ativa).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveWorld(null)}
                className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="aspect-[9/14] rounded-2xl overflow-hidden border border-zinc-800 bg-black">
                <ProceduralWorldRuntime
                  blueprint={activeWorld}
                  mode="controlled"
                  currentTimeSec={worldClock.currentTimeSec}
                  durationSec={8}
                  aspectRatio="9:16"
                  activeStyle={selectedStyle}
                  brandPalette={effectiveBrandPalette}
                />
              </div>

              <div className="space-y-3.5 text-xs">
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

                {(activeWorld.renderMode === 'ultrarealistic-photo-2.5d' ||
                  activeWorld.renderMode === 'ultrarealistic-video-bg') && (
                  <div className="p-3 rounded-xl border border-zinc-800 bg-zinc-950/70 space-y-2">
                    <label className="text-zinc-300 font-semibold block">
                      {activeWorld.renderMode === 'ultrarealistic-video-bg'
                        ? 'Upload de Vídeo de Fundo (.MP4 / .WEBM)'
                        : 'Upload de Foto de Cenário (.PNG / .JPG / .WEBP)'}
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold">
                        {uploadingAsset ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        Enviar Arquivo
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
                  <strong className="text-white block mb-0.5">Dual-Color Automático Ativo</strong>
                  Céu, montanhas, vegetação e arquitetura preservam cores naturais. Telões, LEDs e placas de destaque acompanham a paleta da marca selecionada no cabeçalho (sem logomarca automática em ativos globais).
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveWorld(null)}
                    className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 font-semibold"
                  >
                    Fechar
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-bold flex items-center gap-1.5"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    Salvar Ambiente
                  </button>
                </div>
              </div>
            </div>

            {/* Super Timeline Padronizada (Modo Visualização) acoplada abaixo da prévia */}
            {worldTimelineProject && (
              <PreviewSuperTimeline
                project={worldTimelineProject}
                currentTimeSec={worldClock.currentTimeSec}
                isPlaying={worldClock.isPlaying}
                defaultZoomPxPerSec={90}
                heightClassName="h-[215px]"
                subtitle={`${activeWorld.preset} · Câmera ${activeWorld.cameraMove || 'dolly-in'} · Partículas ${activeWorld.particleKind || 'dust'}`}
                onSeek={(t) => {
                  worldClock.setIsPlaying(false);
                  worldClock.seek(t);
                }}
                onTogglePlay={worldClock.togglePlay}
              />
            )}
          </div>
        </div>
      )}

      {/* Modal Criar Ambiente com IA */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#0b0b0d] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-zinc-200" />
                Criar Ambiente 2D com IA
              </h3>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Descreva o cenário desejado (ex.: &ldquo;Estúdio minimalista de tecnologia com janelas noturnas e partículas bokeh&rdquo;). A IA gera o blueprint 2D Dual-Color pronto para todos os seus vídeos.
            </p>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ex.: Sala de podcast acolhedora com prateleiras, iluminação suave e telão da marca..."
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
            />
            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="text-zinc-400 font-semibold">Salvar em:</label>
              <select
                value={aiScope}
                onChange={(e) => setAiScope(e.target.value as 'global' | 'brand')}
                className="px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
              >
                {activeBrand && <option value="brand">Exclusivo de {activeBrand.name}</option>}
                <option value="global">Global da Plataforma</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleGenerateAi}
                disabled={generatingAi || !aiPrompt.trim()}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {generatingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Gerar Ambiente 2D
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
