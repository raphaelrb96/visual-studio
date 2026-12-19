'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Loader2, Save, Upload } from 'lucide-react';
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
import { HeaderStyleSelector } from '@/components/studio/StylePreviewToolbar';
import PreviewSuperTimeline, {
  buildObjectPreviewTimeline,
  usePreviewPlaybackClock,
} from '@/components/studio/timeline/PreviewSuperTimeline';
import StudioFullscreenPreviewModal, {
  type StudioPreviewAspectRatio,
} from '@/components/studio/StudioFullscreenPreviewModal';

export default function ObjectsPage() {
  const { user } = useAuth();
  const { activeBrand, effectiveBrandPalette } = useActiveBrand();
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const [objects, setObjects] = useState<ProceduralObjectBlueprint[]>(BUILTIN_PROCEDURAL_OBJECTS);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'global' | 'brand'>('all');
  const [motionFilter, setMotionFilter] = useState<'all' | 'animated' | 'static'>('all');
  const [activeObj, setActiveObj] = useState<ProceduralObjectBlueprint | null>(null);
  const [hoveredObjId, setHoveredObjId] = useState<string | null>(null);
  const [modalAspectRatio, setModalAspectRatio] = useState<StudioPreviewAspectRatio>('1:1');
  const [transparentStageMode, setTransparentStageMode] = useState(true);
  const [saving, setSaving] = useState(false);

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
            <span>Objetos Transparentes • Dual-Color (Materiais Fiéis + Telas e Detalhes da Marca)</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
            Objetos & Elementos
          </h1>
          <p className="text-zinc-400 text-xs md:text-sm mt-1 max-w-2xl">
            Objetos com fundo 100% transparente para sobreposição limpa sobre cenas e vídeos, com micro-animações reais e adaptação estrutural automática a todos os estilos.
          </p>
        </div>

        <HeaderStyleSelector
          selectedStyleId={selectedStyleId}
          onChangeStyleId={setSelectedStyleId}
          stylesList={styles}
          onStylesLoaded={setStyles}
        />
      </div>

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
          Carregando objetos...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filtered.map((obj) => (
            <div
              key={obj.id}
              onClick={() => setActiveObj({ ...obj })}
              onMouseEnter={() => setHoveredObjId(obj.id)}
              onMouseLeave={() => setHoveredObjId((prev) => (prev === obj.id ? null : prev))}
              className="group cursor-pointer rounded-2xl border border-zinc-800 hover:border-zinc-500 bg-[#0a0a0a] overflow-hidden flex flex-col transition-all"
            >
              <div className="relative aspect-square overflow-hidden bg-zinc-950">
                <ProceduralObjectRuntime
                  blueprint={obj}
                  mode={hoveredObjId === obj.id ? 'loop' : 'controlled'}
                  currentTimeSec={0.5}
                  standaloneStage
                  activeStyle={selectedStyle}
                  brandPalette={effectiveBrandPalette}
                />
                <div className="absolute top-2 left-2 flex gap-1 z-10">
                  <span className="px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-bold text-zinc-200">
                    {obj.renderMode === 'ultrarealistic-cutout' ? 'Cutout PNG' : 'Editorial'}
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

      {/* Modal Fullscreen Imersivo v11.4 — Objeto 2D Transparente */}
      {activeObj && (
        <StudioFullscreenPreviewModal
          modalId={`object-preview-${activeObj.id}`}
          title={activeObj.name || activeObj.label}
          subtitle="Camada 100% transparente para sobreposição em cenas e vídeos"
          aspectRatio={modalAspectRatio}
          onChangeAspectRatio={setModalAspectRatio}
          onClose={() => setActiveObj(null)}
          headerActions={
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gold-500 text-black text-xs font-black disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Salvar Objeto</span>
            </button>
          }
          stageTopBar={
            <div className="w-full flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-zinc-400">
                {transparentStageMode
                  ? 'Modo Sobreposição Real: fundo 100% transparente (sem retângulo de background)'
                  : 'Modo Palco do Estilo: visualizando o objeto sobre o fundo artístico'}
              </span>
              <div className="inline-flex rounded-xl bg-zinc-950 border border-zinc-800 p-1 text-[10.5px] font-bold">
                <button
                  type="button"
                  onClick={() => setTransparentStageMode(true)}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    transparentStageMode ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Fundo Transparente
                </button>
                <button
                  type="button"
                  onClick={() => setTransparentStageMode(false)}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    !transparentStageMode ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Palco do Estilo
                </button>
              </div>
            </div>
          }
          renderStage={() => (
            <div
              className="w-full h-full relative"
              style={
                transparentStageMode
                  ? {
                      backgroundColor: '#101014',
                      backgroundImage:
                        'linear-gradient(45deg, #1a1a20 25%, transparent 25%), linear-gradient(-45deg, #1a1a20 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1a1a20 75%), linear-gradient(-45deg, transparent 75%, #1a1a20 75%)',
                      backgroundSize: '20px 20px',
                      backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
                    }
                  : undefined
              }
            >
              <ProceduralObjectRuntime
                blueprint={activeObj}
                mode="controlled"
                currentTimeSec={objectClock.currentTimeSec}
                standaloneStage={!transparentStageMode}
                activeStyle={selectedStyle}
                brandPalette={effectiveBrandPalette}
              />
            </div>
          )}
          inspector={
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl border border-emerald-500/25 bg-emerald-950/20 text-[11px] text-emerald-200">
                <strong className="block mb-0.5">Componente Sem Fundo (Alpha Transparente)</strong>
                Ao ser inserido sobre cenas ou efeitos em vídeos, este objeto entra sem retângulo de fundo.
              </div>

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
                    <option value="2d-vector">Ilustração Vetorial</option>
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

              {/* Micro-Atributos Numéricos do Objeto */}
              <div className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2.5">
                <span className="text-[10.5px] font-black uppercase tracking-wider text-gold-300 block">
                  Micro-Atributos do Objeto (Numéricos)
                </span>

                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Escala</span>
                      <span className="font-mono text-zinc-200">
                        {Math.round((activeObj.scale ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1.45}
                      step={0.02}
                      value={activeObj.scale ?? 1}
                      onChange={(e) =>
                        setActiveObj({
                          ...activeObj,
                          scale: parseFloat(e.target.value),
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Velocidade Movimento</span>
                      <span className="font-mono text-zinc-200">
                        {(activeObj.propConfig?.motionSpeed ?? 1).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.25}
                      max={2.5}
                      step={0.05}
                      value={activeObj.propConfig?.motionSpeed ?? 1}
                      onChange={(e) =>
                        setActiveObj({
                          ...activeObj,
                          propConfig: {
                            ...(activeObj.propConfig || {}),
                            motionSpeed: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Amplitude Movimento</span>
                      <span className="font-mono text-zinc-200">
                        {(activeObj.propConfig?.motionAmplitude ?? 1).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.25}
                      max={2.0}
                      step={0.05}
                      value={activeObj.propConfig?.motionAmplitude ?? 1}
                      onChange={(e) =>
                        setActiveObj({
                          ...activeObj,
                          propConfig: {
                            ...(activeObj.propConfig || {}),
                            motionAmplitude: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Espessura Contorno</span>
                      <span className="font-mono text-zinc-200">
                        {(activeObj.propConfig?.strokeScale ?? 1).toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={2.0}
                      step={0.05}
                      value={activeObj.propConfig?.strokeScale ?? 1}
                      onChange={(e) =>
                        setActiveObj({
                          ...activeObj,
                          propConfig: {
                            ...(activeObj.propConfig || {}),
                            strokeScale: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Profundidade Sombra</span>
                      <span className="font-mono text-zinc-200">
                        {Math.round((activeObj.propConfig?.shadowDepth ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={activeObj.propConfig?.shadowDepth ?? 1}
                      onChange={(e) =>
                        setActiveObj({
                          ...activeObj,
                          propConfig: {
                            ...(activeObj.propConfig || {}),
                            shadowDepth: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>

                  <label className="space-y-1">
                    <div className="flex justify-between text-[10.5px]">
                      <span className="text-zinc-400">Intensidade Brilho</span>
                      <span className="font-mono text-zinc-200">
                        {Math.round((activeObj.propConfig?.glowIntensity ?? 1) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1.5}
                      step={0.05}
                      value={activeObj.propConfig?.glowIntensity ?? 1}
                      onChange={(e) =>
                        setActiveObj({
                          ...activeObj,
                          propConfig: {
                            ...(activeObj.propConfig || {}),
                            glowIntensity: parseFloat(e.target.value),
                          },
                        })
                      }
                      className="w-full accent-gold-400"
                    />
                  </label>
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
            </div>
          }
          timeline={
            objectTimelineProject ? (
              <PreviewSuperTimeline
                project={objectTimelineProject}
                currentTimeSec={objectClock.currentTimeSec}
                isPlaying={objectClock.isPlaying}
                defaultZoomPxPerSec={110}
                fillHeight={true}
                subtitle={`${activeObj.kind} · Fundo Transparente · ${activeObj.motionBehavior === 'static' ? 'Estático' : activeObj.motionPreset || 'float'}`}
                onSeek={(t) => {
                  objectClock.setIsPlaying(false);
                  objectClock.seek(t);
                }}
                onTogglePlay={objectClock.togglePlay}
              />
            ) : null
          }
        />
      )}
    </div>
  );
}
