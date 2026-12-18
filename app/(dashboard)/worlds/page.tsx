'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Globe, Check, Loader2, Wand2, X, Save, Sparkles } from 'lucide-react';
import {
  BUILTIN_PROCEDURAL_WORLDS,
  type CameraMoveKind,
  type EnvironmentBlueprint,
  type EnvironmentPresetId,
  type ParticleKind,
  type WorldAspectRatio,
  type WorldRenderMode,
} from '@/lib/procedural-world/environments';
import ProceduralWorldRuntime from '@/components/studio/runtimes/ProceduralWorldRuntime';

export default function WorldsPage() {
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
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-7">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold mb-2">
            <Globe className="w-3.5 h-3.5 text-zinc-300" />
            <span>Mundos & Cenários • 2D Paralaxe · 3D Three.js · Ultra-Realista</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Mundos & Ambientes
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Cenários com câmera virtual, neblina FogExp2, iluminação 3 pontos, partículas e suporte a fotos 2.5D ou vídeos reais.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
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
            onClick={handleSeed}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5 text-zinc-300" />}
            <span>Sincronizar</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-600 to-gold-500 text-black font-bold text-xs shadow-lg"
          >
            <Wand2 className="w-4 h-4" />
            <span>Criar Mundo com IA</span>
          </button>
        </div>
      </div>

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

      {/* Grid de Mundos com Prévia Viva */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-zinc-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Carregando ambientes 2D/3D...</span>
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
                <ProceduralWorldRuntime blueprint={w} mode="loop" aspectRatio={aspectRatio} />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-20">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-700 text-[10px] font-extrabold uppercase text-zinc-200">
                    {w.renderMode || w.mode}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-800 text-[10px] font-bold text-zinc-400">
                    {w.cameraMove || 'dolly-in'}
                  </span>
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
                  Alterne entre 2D Paralaxe, 3D Three.js, Foto Ultra-Realista 2.5D ou Vídeo Real ao vivo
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
              <div className="rounded-2xl overflow-hidden border border-zinc-700 bg-[#09090B] min-h-[340px]">
                <ProceduralWorldRuntime blueprint={activeWorld} mode="loop" aspectRatio={aspectRatio} />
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
                      <option value="2d-parallax">2D Paralaxe + Partículas</option>
                      <option value="3d-procedural">3D Procedural (Three.js + FogExp2)</option>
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
                      <option value="cartoon-forest">Floresta Cartoon</option>
                      <option value="deep-space-nebula">Espaço & Nebulosa</option>
                      <option value="low-poly-mountains">Montanhas Low-Poly</option>
                      <option value="cyber-grid-lab">Cyber Grid Lab</option>
                      <option value="noir-rain-alley">Beco Noir Chuva</option>
                      <option value="documentary-desert">Deserto Documentário</option>
                      <option value="modern-office">Escritório Moderno</option>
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
                  Densidade da Neblina 3D (FogExp2): {(activeWorld.fogDensity ?? 0.055).toFixed(3)}
                  <input
                    type="range"
                    min={0}
                    max={0.14}
                    step={0.005}
                    value={activeWorld.fogDensity ?? 0.055}
                    onChange={(e) =>
                      setActiveWorld({ ...activeWorld, fogDensity: Number(e.target.value) })
                    }
                    className="mt-1 w-full accent-zinc-200"
                  />
                </label>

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

                <div className="pt-3 flex justify-end">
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
