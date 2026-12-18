'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Check, Loader2, Wand2, X, Save, Sparkles, Search, Download, Upload } from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';
import { uploadStudio3DAssetFile } from '@/lib/client-asset-upload';
import {
  BUILTIN_PROCEDURAL_OBJECTS,
  type ObjectMotionBehavior,
  type ObjectMotionPreset,
  type ObjectRenderMode,
  type ProceduralObjectBlueprint,
} from '@/lib/procedural-world/objects';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import ProceduralObjectRuntime from '@/components/studio/runtimes/ProceduralObjectRuntime';
import StylePreviewToolbar from '@/components/studio/StylePreviewToolbar';
import PreviewSuperTimeline, {
  buildObjectPreviewTimeline,
  usePreviewPlaybackClock,
} from '@/components/studio/timeline/PreviewSuperTimeline';

interface IconifySearchItem {
  id: string;
  prefix: string;
  name: string;
  label: string;
  collectionName: string;
  license: string;
  previewUrl: string;
}

export default function ObjectsPage() {
  const { user } = useAuth();
  const { activeBrand, effectiveBrandPalette } = useActiveBrand();
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const [objects, setObjects] = useState<ProceduralObjectBlueprint[]>(BUILTIN_PROCEDURAL_OBJECTS);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'global' | 'brand'>('all');
  const [motionFilter, setMotionFilter] = useState<'all' | 'animated' | 'static'>('all');
  const [activeObj, setActiveObj] = useState<ProceduralObjectBlueprint | null>(null);
  const [saving, setSaving] = useState(false);

  // IA Modal
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiScope, setAiScope] = useState<'global' | 'brand'>('brand');
  const [generatingAi, setGeneratingAi] = useState(false);

  // Buscador Iconify CC0 2D (200.000+ vetores gratuitos sem API Key)
  const [showIconifyModal, setShowIconifyModal] = useState(false);
  const [iconifyQuery, setIconifyQuery] = useState('');
  const [iconifyResults, setIconifyResults] = useState<IconifySearchItem[]>([]);
  const [iconifyLoading, setIconifyLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);

  const loadObjects = () => {
    setLoading(true);
    fetch('/api/studio/objects')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.objects) && data.objects.length > 0) setObjects(data.objects);
      })
      .catch((err) => console.error('Erro ao carregar objetos 2D:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadObjects();
  }, []);

  const searchIconify = async (q: string) => {
    setIconifyLoading(true);
    try {
      const res = await fetch(
        `/api/studio/assets-2d/search?limit=24&query=${encodeURIComponent(q)}`
      );
      const data = await res.json();
      if (Array.isArray(data?.items)) {
        setIconifyResults(data.items);
      }
    } finally {
      setIconifyLoading(false);
    }
  };

  useEffect(() => {
    if (showIconifyModal && iconifyResults.length === 0) {
      void searchIconify('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showIconifyModal]);

  const handleImportIconify = async (item: IconifySearchItem) => {
    setImportingId(item.id);
    try {
      const res = await fetch(
        `/api/studio/assets-2d/search?resolveIcon=${encodeURIComponent(item.id)}`
      );
      const data = await res.json();
      if (!data?.svgMarkup) return;

      const newObj: ProceduralObjectBlueprint = {
        id: `obj-2d-${item.id.toLowerCase().replace(/[^a-z0-9-_]/g, '-')}`,
        name: `${item.label.replace(/\b\w/g, (c) => c.toUpperCase())} (Vetor 2D CC0)`,
        label: item.label.slice(0, 18),
        category: 'Vetores CC0 Importados',
        description: `Ícone vetorial 2D importado via ${data.sourceCredit || 'Iconify CC0'} com adaptação automática à paleta da marca ativa.`,
        tags: ['iconify', 'cc0', '2d', item.prefix, item.name],
        kind: 'prop-custom-svg',
        renderMode: '2d-vector',
        realismTier: 'flat-2d',
        complexity: 'simple',
        motionBehavior: 'animated',
        motionPreset: 'float',
        scope: activeBrand ? 'brand' : 'global',
        brandId: activeBrand?.id || null,
        customSvgMarkup: data.svgMarkup,
        sourceCredit: data.sourceCredit || 'Iconify Open Source',
        scale: 1,
      };
      await fetch('/api/studio/objects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ object: newObj }),
      });
      loadObjects();
      setShowIconifyModal(false);
      setActiveObj(newObj);
    } finally {
      setImportingId(null);
    }
  };

  const handleSeed = async () => {
    setSyncing(true);
    try {
      await fetch('/api/studio/objects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'seed_builtin' }),
      });
      loadObjects();
    } finally {
      setSyncing(false);
    }
  };

  const handleSave = async () => {
    if (!activeObj) return;
    setSaving(true);
    try {
      const payload: ProceduralObjectBlueprint = {
        ...activeObj,
        scope: activeObj.scope || 'global',
        brandId: activeObj.scope === 'brand' ? activeObj.brandId || activeBrand?.id || null : null,
      };
      const res = await fetch('/api/studio/objects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ object: payload }),
      });
      if (res.ok) loadObjects();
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
          assetType: 'object',
          prompt: aiPrompt.trim(),
          scope: aiScope === 'brand' && activeBrand ? 'brand' : 'global',
          brandId: aiScope === 'brand' && activeBrand ? activeBrand.id : null,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.asset) {
        const obj = data.asset as ProceduralObjectBlueprint;
        setShowAiModal(false);
        setAiPrompt('');
        loadObjects();
        setActiveObj(obj);
      }
    } finally {
      setGeneratingAi(false);
    }
  };

  const selectedStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

  const objectClock = usePreviewPlaybackClock(6, activeObj?.id || null, true);
  const objectTimelineProject = useMemo(
    () => (activeObj ? buildObjectPreviewTimeline(activeObj, 6) : null),
    [activeObj]
  );

  const categories = useMemo(
    () => ['Todos', ...Array.from(new Set(objects.map((o) => o.category || 'Objeto 2D')))],
    [objects]
  );

  const filtered = useMemo(() => {
    return objects.filter((o) => {
      if (selectedCategory !== 'Todos' && (o.category || 'Objeto 2D') !== selectedCategory) {
        return false;
      }
      if (motionFilter !== 'all' && (o.motionBehavior || 'animated') !== motionFilter) {
        return false;
      }
      if (scopeFilter === 'global' && o.scope === 'brand') return false;
      if (scopeFilter === 'brand') {
        if (!activeBrand) return o.scope === 'brand';
        return o.scope === 'brand' && (!o.brandId || o.brandId === activeBrand.id);
      }
      if (o.scope === 'brand' && activeBrand && o.brandId && o.brandId !== activeBrand.id) {
        return false;
      }
      return true;
    });
  }, [objects, selectedCategory, motionFilter, scopeFilter, activeBrand]);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold mb-2">
            <Box className="w-3.5 h-3.5 text-zinc-300" />
            <span>Objetos 2D Editoriais • Dual-Color (Materiais Fiéis + Telas e Detalhes da Marca)</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            Objetos & Elementos 2D
          </h1>
          <p className="text-zinc-400 text-xs md:text-sm mt-1 max-w-2xl">
            Ilustrações 2D universais com micro-animações reais (engrenagens, timeline, gráfico subindo, claquete, ondas sonoras) + buscador gratuito de 200.000+ vetores CC0 e suporte a PNG recortado real.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 ml-auto shrink-0">
          <button
            type="button"
            onClick={() => setShowIconifyModal(true)}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 text-xs font-bold flex items-center gap-1.5"
          >
            <Search className="w-3.5 h-3.5" />
            Buscar 200k+ Vetores CC0
          </button>
          <button
            type="button"
            onClick={() => setShowAiModal(true)}
            className="px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold flex items-center gap-1.5"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Criar Objeto com IA
          </button>
          <button
            type="button"
            onClick={handleSeed}
            disabled={syncing}
            className="px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5"
          >
            {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            Sincronizar ({BUILTIN_PROCEDURAL_OBJECTS.length})
          </button>
        </div>
      </div>

      {/* Toolbar 27 Estilos + Marca Ativa Global */}
      <StylePreviewToolbar
        selectedStyleId={selectedStyleId}
        onChangeStyleId={setSelectedStyleId}
        inheritsBrandPalette={true}
        hybridLabel="Materiais fiéis + Telas e faixas na paleta da marca"
        stylesList={styles}
        onStylesLoaded={setStyles}
      />

      {/* Filtros */}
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
          <div className="inline-flex items-center rounded-xl bg-zinc-900 border border-zinc-800 p-1 text-[11px] font-bold">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'animated', label: 'Animados' },
                { id: 'static', label: 'Estáticos' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMotionFilter(m.id)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  motionFilter === m.id ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-xl bg-zinc-900 border border-zinc-800 p-1 text-[11px] font-bold">
            {(
              [
                { id: 'all', label: 'Escopo: Todos' },
                { id: 'global', label: 'Globais' },
                { id: 'brand', label: activeBrand ? activeBrand.name : 'Da Marca' },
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

      {/* Grid de Objetos 2D */}
      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-zinc-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          Carregando objetos 2D...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filtered.map((obj) => (
            <div
              key={obj.id}
              onClick={() => setActiveObj({ ...obj })}
              className="group cursor-pointer rounded-2xl border border-zinc-800 hover:border-zinc-500 bg-[#0a0a0a] overflow-hidden flex flex-col transition-all"
            >
              <div className="relative aspect-square overflow-hidden bg-zinc-950">
                <ProceduralObjectRuntime
                  blueprint={obj}
                  mode="loop"
                  standaloneStage
                  activeStyle={selectedStyle}
                  brandPalette={effectiveBrandPalette}
                />
                <div className="absolute top-2 left-2 flex gap-1 z-10">
                  <span className="px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-zinc-200">
                    {obj.renderMode === 'ultrarealistic-cutout' ? 'Cutout PNG' : '2D Editorial'}
                  </span>
                  {obj.scope === 'brand' && (
                    <span className="px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-zinc-300">
                      Marca
                    </span>
                  )}
                </div>
              </div>

              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-white group-hover:text-zinc-200 truncate">
                    {obj.name || obj.label}
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">{obj.description}</p>
                </div>
                <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-2 border-t border-zinc-800/80">
                  <span className="font-mono truncate max-w-[65%]">{obj.id}</span>
                  <span className="text-zinc-300 font-semibold">Editar →</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Inspector de Objeto 2D */}
      {activeObj && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-[#0b0b0d] p-5 md:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-white">{activeObj.name || activeObj.label}</h2>
                <p className="text-xs text-zinc-400">
                  Personalize movimento, escala, modalidade (2D ou PNG Cutout) e escopo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveObj(null)}
                className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="aspect-square rounded-2xl overflow-hidden border border-zinc-800 bg-black">
                <ProceduralObjectRuntime
                  blueprint={activeObj}
                  mode="controlled"
                  currentTimeSec={objectClock.currentTimeSec}
                  standaloneStage
                  activeStyle={selectedStyle}
                  brandPalette={effectiveBrandPalette}
                />
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-zinc-400 font-semibold block mb-1">Nome</label>
                  <input
                    value={activeObj.name || activeObj.label}
                    onChange={(e) =>
                      setActiveObj({ ...activeObj, name: e.target.value, label: e.target.value.slice(0, 20) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">Modalidade</label>
                    <select
                      value={activeObj.renderMode || '2d-vector'}
                      onChange={(e) =>
                        setActiveObj({ ...activeObj, renderMode: e.target.value as ObjectRenderMode })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                    >
                      <option value="2d-vector">Ilustração 2D Vetorial</option>
                      <option value="ultrarealistic-cutout">Produto / Cutout PNG Real</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">Comportamento</label>
                    <select
                      value={activeObj.motionBehavior || 'animated'}
                      onChange={(e) =>
                        setActiveObj({
                          ...activeObj,
                          motionBehavior: e.target.value as ObjectMotionBehavior,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                    >
                      <option value="animated">Animado</option>
                      <option value="static">Estático</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">Animação de Palco</label>
                    <select
                      value={activeObj.motionPreset || 'float'}
                      onChange={(e) =>
                        setActiveObj({ ...activeObj, motionPreset: e.target.value as ObjectMotionPreset })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                    >
                      <option value="float">Flutuação Suave</option>
                      <option value="bounce-pop">Bounce Pop</option>
                      <option value="pendulum">Pêndulo Editorial</option>
                      <option value="orbit-pulse">Pulso Orbital</option>
                      <option value="spin-3d">Inclinação 2.5D</option>
                      <option value="none">Apenas micro-animação interna</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-zinc-400 font-semibold block mb-1">Escopo</label>
                    <select
                      value={activeObj.scope || 'global'}
                      onChange={(e) =>
                        setActiveObj({
                          ...activeObj,
                          scope: e.target.value as 'global' | 'brand',
                          brandId: e.target.value === 'brand' ? activeBrand?.id || null : null,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white"
                    >
                      <option value="global">Global da Plataforma</option>
                      <option value="brand">
                        Marca Ativa {activeBrand ? `(${activeBrand.name})` : ''}
                      </option>
                    </select>
                  </div>
                </div>

                {activeObj.renderMode === 'ultrarealistic-cutout' && (
                  <div className="p-3 rounded-xl border border-zinc-800 bg-zinc-950 space-y-2">
                    <label className="text-zinc-300 font-semibold block">
                      Enviar PNG Recortado / Foto do Produto
                    </label>
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold">
                        {uploadingAsset ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        Upload PNG
                        <input
                          type="file"
                          accept="image/png,image/webp,image/svg+xml"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f || !user?.uid) return;
                            setUploadingAsset(true);
                            try {
                              const uploaded = await uploadStudio3DAssetFile(user.uid, 'objects', f);
                              setActiveObj({ ...activeObj, mediaUrl: uploaded.downloadUrl });
                            } finally {
                              setUploadingAsset(false);
                            }
                          }}
                        />
                      </label>
                      <span className="text-[10px] text-zinc-500 truncate">
                        {activeObj.mediaUrl || 'Sem imagem enviada'}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-3">
                  <button
                    type="button"
                    onClick={() => setActiveObj(null)}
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
                    Salvar Objeto
                  </button>
                </div>
              </div>
            </div>

            {/* Super Timeline Padronizada (Modo Visualização) acoplada abaixo da prévia */}
            {objectTimelineProject && (
              <PreviewSuperTimeline
                project={objectTimelineProject}
                currentTimeSec={objectClock.currentTimeSec}
                isPlaying={objectClock.isPlaying}
                defaultZoomPxPerSec={110}
                heightClassName="h-[195px]"
                subtitle={`${activeObj.kind} · Movimento ${activeObj.motionBehavior === 'static' ? 'Estático' : activeObj.motionPreset || 'float'}`}
                onSeek={(t) => {
                  objectClock.setIsPlaying(false);
                  objectClock.seek(t);
                }}
                onTogglePlay={objectClock.togglePlay}
              />
            )}
          </div>
        </div>
      )}

      {/* Modal Buscador Iconify CC0 (200.000+ Vetores 2D Grátis) */}
      {showIconifyModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded-2xl border border-zinc-800 bg-[#0b0b0d] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-white">
                  Buscador de Vetores 2D Open Source (Iconify CC0 / MIT)
                </h3>
                <p className="text-xs text-zinc-400">
                  Importe qualquer ícone vetorial gratuitamente — ele entra já estilizado na paleta da marca ativa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIconifyModal(false)}
                className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void searchIconify(iconifyQuery);
              }}
              className="flex gap-2"
            >
              <input
                value={iconifyQuery}
                onChange={(e) => setIconifyQuery(e.target.value)}
                placeholder="Buscar em inglês ou termo simples (ex.: rocket, chart, camera, brain, money, mic)..."
                className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white"
              />
              <button
                type="submit"
                disabled={iconifyLoading}
                className="px-4 py-2 rounded-xl bg-zinc-100 text-zinc-950 text-xs font-bold flex items-center gap-1.5"
              >
                {iconifyLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                Buscar
              </button>
            </form>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {iconifyResults.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border border-zinc-800 bg-zinc-950 flex flex-col items-center gap-2 text-center"
                >
                  <img
                    src={item.previewUrl}
                    alt={item.label}
                    className="w-11 h-11 object-contain"
                  />
                  <div className="min-w-0 w-full">
                    <p className="text-[11px] font-bold text-white truncate capitalize">{item.label}</p>
                    <p className="text-[9.5px] text-zinc-500 truncate">{item.collectionName}</p>
                  </div>
                  <button
                    type="button"
                    disabled={importingId === item.id}
                    onClick={() => handleImportIconify(item)}
                    className="w-full py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-200 hover:text-zinc-950 text-zinc-200 text-[10px] font-bold flex items-center justify-center gap-1 transition-colors"
                  >
                    {importingId === item.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Download className="w-3 h-3" />
                    )}
                    Importar 2D
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar Objeto com IA */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#0b0b0d] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Wand2 className="w-4 h-4 text-zinc-200" />
                Criar Objeto 2D com IA
              </h3>
              <button
                type="button"
                onClick={() => setShowAiModal(false)}
                className="p-1.5 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ex.: Painel de vendas com barras crescendo e badge de destaque para Reels..."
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
                Gerar Objeto 2D
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
