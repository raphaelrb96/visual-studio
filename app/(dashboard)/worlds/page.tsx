'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Globe, Check, Loader2, Wand2, X, Save, Sparkles, Search, Download, Upload } from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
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

interface PolyHavenHdriResult {
  id: string;
  name: string;
  categories: string[];
  thumbUrl: string;
  hdriUrl?: string;
}

export default function WorldsPage() {
  const { user } = useAuth();
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const [worlds, setWorlds] = useState<EnvironmentBlueprint[]>(BUILTIN_PROCEDURAL_WORLDS);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [aspectRatio, setAspectRatio] = useState<WorldAspectRatio>('9:16');
  const [activeWorld, setActiveWorld] = useState<EnvironmentBlueprint | null>(null);
  const [saving, setSaving] = useState(false);

  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  // Explorador Poly Haven HDRIs 360° (1.000+ CC0 Grátis)
  const [showHdriModal, setShowHdriModal] = useState(false);
  const [hdriQuery, setHdriQuery] = useState('');
  const [hdriResults, setHdriResults] = useState<PolyHavenHdriResult[]>([]);
  const [hdriLoading, setHdriLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);

  const loadWorlds = () => {
    setLoading(true);
    fetch('/api/studio/worlds')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.worlds) && data.worlds.length > 0) setWorlds(data.worlds);
      })
      .catch((err) => console.error('Erro ao carregar mundos:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadWorlds();
  }, []);

  const searchPolyHdris = async (q: string) => {
    setHdriLoading(true);
    try {
      const res = await fetch(
        `/api/studio/assets-3d/search?source=polyhaven&type=hdris&limit=16&query=${encodeURIComponent(q)}`
      );
      const data = await res.json();
      if (Array.isArray(data?.results)) {
        setHdriResults(data.results);
      }
    } finally {
      setHdriLoading(false);
    }
  };

  useEffect(() => {
    if (showHdriModal && hdriResults.length === 0) {
      void searchPolyHdris('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showHdriModal]);

  const handleImportHdriWorld = async (item: PolyHavenHdriResult) => {
    if (!item.hdriUrl) return;
    setImportingId(item.id);
    try {
      const newWorld: EnvironmentBlueprint = {
        id: `world-ph-${item.id.toLowerCase().replace(/[^a-z0-9-_]/g, '-')}`,
        name: `${item.name} 360° (Poly Haven CC0)`,
        category: 'HDRIs 360° Reais (CC0)',
        description: `Ambiente 3D real 360° com iluminação global IBL da Poly Haven (${item.categories.slice(0, 3).join(', ')}).`,
        tags: ['polyhaven', 'hdri', 'cc0', ...item.categories.slice(0, 3)],
        preset: 'studio-editorial',
        mode: '3d',
        renderMode: '3d-procedural',
        realismTier: 'ultrarealistic',
        motionBehavior: 'animated',
        cameraMove: 'orbit',
        particleKind: 'dust',
        fogDensity: 0.024,
        hdriUrl: item.hdriUrl,
        hdriBackgroundBlur: 0.06,
        pbrGroundPreset: 'concrete',
        sourceCredit: 'Poly Haven HDRI (CC0)',
      };
      await fetch('/api/studio/worlds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ world: newWorld }),
      });
      loadWorlds();
      setShowHdriModal(false);
      setActiveWorld(newWorld);
    } finally {
      setImportingId(null);
    }
  };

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
      const res = await fetch('/api/studio/worlds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ world: activeWorld }),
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
        body: JSON.stringify({ assetType: 'world', prompt: aiPrompt.trim() }),
      });
      const data = await res.json();
      if (res.ok && data?.asset) {
        setShowAiModal(false);
        setAiPrompt('');
        loadWorlds();
        setActiveWorld(data.asset as EnvironmentBlueprint);
      }
    } finally {
      setGeneratingAi(false);
    }
  };

  const activeStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

  const categories = useMemo(
    () => ['Todos', ...Array.from(new Set(worlds.map((w) => w.category || 'Cenário')))],
    [worlds]
  );

  const filtered = useMemo(
    () =>
      selectedCategory === 'Todos'
        ? worlds
        : worlds.filter((w) => (w.category || 'Cenário') === selectedCategory),
    [worlds, selectedCategory]
  );

  const aspectCls =
    aspectRatio === '16:9' ? 'aspect-video' : aspectRatio === '1:1' ? 'aspect-square' : 'aspect-[9/12]';

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold mb-2">
            <Globe className="w-3.5 h-3.5 text-zinc-300" />
            <span>Mundos & Cenários • HDRI 360° Poly Haven CC0 · PBR · 2D · Foto 2.5D</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Mundos & Ambientes
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Cenários com iluminação global 360°, terrenos PBR, sombras macias, neblina FogExp2 e partículas — preservando suas cores naturais com qualquer um dos 27 Estilos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            {(['9:16', '16:9', '1:1'] as WorldAspectRatio[]).map((ar) => (
              <button
                key={ar}
                type="button"
                onClick={() => setAspectRatio(ar)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                  aspectRatio === ar ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowHdriModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 font-bold text-xs"
          >
            <Search className="w-3.5 h-3.5" />
            <span>HDRIs 360° (CC0)</span>
          </button>
          <button
            type="button"
            onClick={handleSeed}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 font-bold text-xs"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            <span>Sincronizar</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black font-bold text-xs shadow-lg"
          >
            <Wand2 className="w-4 h-4" />
            <span>Criar com IA</span>
          </button>
        </div>
      </div>

      {/* Barra Global: Seletor de 27 Estilos (Mundos preservam cores próprias!) */}
      <StylePreviewToolbar
        selectedStyleId={selectedStyleId}
        onChangeStyleId={setSelectedStyleId}
        inheritsBrandPalette={false}
        stylesList={styles}
        onStylesLoaded={setStyles}
      />

      {/* Categorias */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
              selectedCategory === cat
                ? 'bg-zinc-200 text-zinc-950'
                : 'bg-[#0a0a0a] text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grid de Mundos */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-zinc-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Carregando mundos PBR / HDRI...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((w) => (
            <div
              key={w.id}
              onClick={() => setActiveWorld({ ...w })}
              className="group cursor-pointer rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden hover:border-zinc-500 transition-all flex flex-col"
            >
              <div className={`relative ${aspectCls} w-full bg-[#09090B] overflow-hidden border-b border-zinc-800`}>
                <ProceduralWorldRuntime
                  blueprint={w}
                  mode="loop"
                  aspectRatio={aspectRatio}
                  activeStyle={activeStyle}
                />
                <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5 z-20">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-700 text-[10px] font-extrabold uppercase text-zinc-200">
                    {w.renderMode || w.mode}
                  </span>
                  {w.sourceCredit && (
                    <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-800 text-[9px] font-bold text-zinc-300">
                      {w.sourceCredit}
                    </span>
                  )}
                </div>
              </div>
              <div className="p-4 space-y-1">
                <h3 className="text-sm font-bold text-zinc-100 group-hover:text-white">
                  {w.name || w.preset}
                </h3>
                <p className="text-[11px] text-zinc-400 line-clamp-2">{w.description}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Inspector de Mundo */}
      {activeWorld && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-5xl max-h-[92vh] rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-white">{activeWorld.name || activeWorld.preset}</h2>
                <p className="text-[11px] text-zinc-400">
                  Configure HDRI 360°, modalidade 2D/3D/Ultra-Realista, câmera virtual, neblina FogExp2 e partículas
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveWorld(null)}
                className="p-2 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-[1.15fr_1fr] gap-5 p-5">
              <div className="rounded-2xl overflow-hidden border border-zinc-700 bg-[#09090B] min-h-[360px]">
                <ProceduralWorldRuntime
                  blueprint={activeWorld}
                  mode="loop"
                  aspectRatio={aspectRatio}
                  activeStyle={activeStyle}
                />
              </div>

              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-zinc-400">
                    Modalidade Visual
                    <select
                      value={activeWorld.renderMode || (activeWorld.mode === '3d' ? '3d-procedural' : '2d-parallax')}
                      onChange={(e) => {
                        const rm = e.target.value as WorldRenderMode;
                        setActiveWorld({
                          ...activeWorld,
                          renderMode: rm,
                          mode: rm === '3d-procedural' ? '3d' : '2d',
                        });
                      }}
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="3d-procedural">3D PBR + HDRI 360° (Three.js)</option>
                      <option value="2d-parallax">2D Paralaxe + Partículas</option>
                      <option value="fictional-stylized">Fictício Estilizado</option>
                      <option value="ultrarealistic-photo-2.5d">Foto Ultra-Realista 2.5D</option>
                      <option value="ultrarealistic-video-bg">Vídeo Real (B-Roll)</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Cenário Base
                    <select
                      value={activeWorld.preset}
                      onChange={(e) =>
                        setActiveWorld({ ...activeWorld, preset: e.target.value as EnvironmentPresetId })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="studio-editorial">Estúdio Editorial</option>
                      <option value="night-city-parallax">Cidade Noturna</option>
                      <option value="cartoon-forest">Floresta Natural</option>
                      <option value="deep-space-nebula">Espaço & Exoplaneta</option>
                      <option value="low-poly-mountains">Cordilheira Alpina</option>
                      <option value="cyber-grid-lab">Cyber Neon Lab</option>
                      <option value="noir-rain-alley">Rua Noir Chuva</option>
                      <option value="documentary-desert">Deserto & Dunas</option>
                      <option value="modern-office">Ateliê / Escritório</option>
                      <option value="podcast-stage">Palco Podcast</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-zinc-400">
                    Movimento de Câmera
                    <select
                      value={activeWorld.cameraMove || 'dolly-in'}
                      onChange={(e) =>
                        setActiveWorld({ ...activeWorld, cameraMove: e.target.value as CameraMoveKind })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="dolly-in">Dolly-In (Aproximação)</option>
                      <option value="dolly-out">Dolly-Out (Afastamento)</option>
                      <option value="orbit">Órbita 360°</option>
                      <option value="tracking-shot">Tracking Lateral</option>
                      <option value="crane-up">Grua (Crane Up)</option>
                      <option value="pan-parallax">Pan Paralaxe</option>
                      <option value="static">Estático</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Partículas / Clima
                    <select
                      value={activeWorld.particleKind || 'dust'}
                      onChange={(e) =>
                        setActiveWorld({ ...activeWorld, particleKind: e.target.value as ParticleKind })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="none">Nenhuma</option>
                      <option value="dust">Poeira Cinematográfica</option>
                      <option value="stars">Estrelas</option>
                      <option value="rain">Chuva</option>
                      <option value="snow">Neve</option>
                      <option value="sparks">Faíscas</option>
                    </select>
                  </label>
                </div>

                <label className="block text-xs text-zinc-400">
                  Densidade da Neblina 3D (FogExp2): {(activeWorld.fogDensity ?? 0.032).toFixed(3)}
                  <input
                    type="range"
                    min={0}
                    max={0.12}
                    step={0.004}
                    value={activeWorld.fogDensity ?? 0.032}
                    onChange={(e) =>
                      setActiveWorld({ ...activeWorld, fogDensity: Number(e.target.value) })
                    }
                    className="mt-1 w-full accent-zinc-200"
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="block text-xs text-zinc-400">
                    URL ou Upload Privado de HDRI 360° (.hdr), Foto 2.5D ou Vídeo B-Roll (.mp4)
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={activeWorld.hdriUrl || ''}
                      onChange={(e) => setActiveWorld({ ...activeWorld, hdriUrl: e.target.value })}
                      placeholder="https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/..."
                      className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 cursor-pointer shrink-0">
                      {uploadingAsset ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      <span>{uploadingAsset ? 'Enviando...' : 'Enviar .HDR/Mídia'}</span>
                      <input
                        type="file"
                        accept=".hdr,.jpg,.jpeg,.png,.webp,.mp4"
                        disabled={uploadingAsset || !user?.uid}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file || !user?.uid) return;
                          setUploadingAsset(true);
                          try {
                            const res = await uploadStudio3DAssetFile(user.uid, 'worlds', file);
                            if (res.ext === 'hdr') {
                              setActiveWorld({
                                ...activeWorld,
                                mode: '3d',
                                renderMode: '3d-procedural',
                                hdriUrl: res.downloadUrl,
                              });
                            } else if (res.ext === 'mp4') {
                              setActiveWorld({
                                ...activeWorld,
                                renderMode: 'ultrarealistic-video-bg',
                                videoUrl: res.downloadUrl,
                              });
                            } else {
                              setActiveWorld({
                                ...activeWorld,
                                renderMode: 'ultrarealistic-photo-2.5d',
                                mediaUrl: res.downloadUrl,
                              });
                            }
                          } finally {
                            setUploadingAsset(false);
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <label className="block text-xs text-zinc-400">
                  URL de Foto Ultra-Realista (2.5D) ou Vídeo B-Roll (opcional)
                  <input
                    type="text"
                    value={activeWorld.mediaUrl || activeWorld.videoUrl || ''}
                    onChange={(e) => {
                      const v = e.target.value;
                      setActiveWorld({
                        ...activeWorld,
                        ...(activeWorld.renderMode === 'ultrarealistic-video-bg'
                          ? { videoUrl: v }
                          : { mediaUrl: v }),
                      });
                    }}
                    placeholder="https://... (.jpg, .png ou .mp4)"
                    className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                  />
                </label>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Salvar Mundo no Catálogo</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Explorador Poly Haven HDRIs 360° (1.000+ CC0 Grátis) */}
      {showHdriModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-white">
                  Biblioteca Poly Haven HDRIs 360° (1.004 Ambientes Reais · CC0 Grátis)
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Busque qualquer cenário em inglês (ex.: studio, night, forest, desert, sunset, street, indoor, snow) e importe em 1 clique.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHdriModal(false)}
                className="p-2 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-zinc-800 flex gap-2">
              <input
                type="text"
                value={hdriQuery}
                onChange={(e) => setHdriQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void searchPolyHdris(hdriQuery);
                }}
                placeholder="Buscar HDRI 360° CC0 (ex: studio, night, forest, desert, office, neon)..."
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => void searchPolyHdris(hdriQuery)}
                disabled={hdriLoading}
                className="px-4 py-2 rounded-xl bg-zinc-100 text-zinc-950 text-xs font-bold"
              >
                {hdriLoading ? 'Buscando...' : 'Buscar'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {hdriLoading ? (
                <div className="col-span-full py-12 flex items-center justify-center gap-2 text-xs text-zinc-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Consultando Poly Haven HDRIs CC0...</span>
                </div>
              ) : (
                hdriResults.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden flex flex-col"
                  >
                    <div className="aspect-video bg-zinc-900 overflow-hidden">
                      <img src={item.thumbUrl} alt={item.name} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-white truncate">{item.name}</p>
                        <p className="text-[10px] text-zinc-500 truncate">
                          {item.categories.slice(0, 2).join(' · ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={importingId === item.id}
                        onClick={() => handleImportHdriWorld(item)}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-zinc-200 hover:bg-white text-zinc-950 text-[11px] font-bold disabled:opacity-50"
                      >
                        {importingId === item.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        <span>Importar Mundo 360°</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="px-5 py-2.5 border-t border-zinc-800 text-[10px] text-zinc-500 flex justify-between">
              <span>Powered by Poly Haven API (CC0 Public Domain · Zero API Key)</span>
              <span>Formato: HDRI 1K Equiretangular IBL</span>
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar Mundo com IA */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold-400" />
                <h3 className="text-sm font-black text-white">Criar Mundo / Ambiente com IA</h3>
              </div>
              <button type="button" onClick={() => setShowAiModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ex.: Crie uma cidade noturna 3D com chuva e câmera orbital para um curta noir..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="px-4 py-2 rounded-xl bg-zinc-900 text-xs font-bold text-zinc-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleGenerateAi}
                disabled={generatingAi || !aiPrompt.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-500 text-black text-xs font-bold disabled:opacity-50"
              >
                {generatingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>Gerar Agora</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
