'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Check, Loader2, Wand2, X, Save, Sparkles } from 'lucide-react';
import {
  BUILTIN_PROCEDURAL_OBJECTS,
  type ObjectComplexity,
  type ObjectMotionBehavior,
  type ObjectMotionPreset,
  type ObjectRenderMode,
  type ProceduralObjectBlueprint,
} from '@/lib/procedural-world/objects';
import ProceduralObjectRuntime from '@/components/studio/runtimes/ProceduralObjectRuntime';

export default function ObjectsPage() {
  const [objects, setObjects] = useState<ProceduralObjectBlueprint[]>(BUILTIN_PROCEDURAL_OBJECTS);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [motionFilter, setMotionFilter] = useState<'all' | 'animated' | 'static'>('all');
  const [activeObj, setActiveObj] = useState<ProceduralObjectBlueprint | null>(null);
  const [saving, setSaving] = useState(false);

  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  const loadObjects = () => {
    setLoading(true);
    fetch('/api/studio/objects')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.objects) && data.objects.length > 0) setObjects(data.objects);
      })
      .catch((err) => console.error('Erro ao carregar objetos:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadObjects();
  }, []);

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
      const res = await fetch('/api/studio/objects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ object: activeObj }),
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
        body: JSON.stringify({ assetType: 'object', prompt: aiPrompt.trim() }),
      });
      const data = await res.json();
      if (res.ok && data?.asset) {
        setShowAiModal(false);
        setAiPrompt('');
        loadObjects();
        setActiveObj(data.asset as ProceduralObjectBlueprint);
      }
    } finally {
      setGeneratingAi(false);
    }
  };

  const categories = useMemo(
    () => ['Todos', ...Array.from(new Set(objects.map((o) => o.category || 'Objeto')))],
    [objects]
  );

  const filtered = useMemo(
    () =>
      objects.filter((o) => {
        if (selectedCategory !== 'Todos' && (o.category || 'Objeto') !== selectedCategory) {
          return false;
        }
        if (motionFilter !== 'all' && (o.motionBehavior || 'animated') !== motionFilter) {
          return false;
        }
        return true;
      }),
    [objects, selectedCategory, motionFilter]
  );

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-7">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold mb-2">
            <Box className="w-3.5 h-3.5 text-zinc-300" />
            <span>Objetos & Primitivas • 2D · 3D PBR · GLTF · Ultra-Realista</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Objetos 2D & 3D
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Objetos simples e complexos, estáticos ou animados em tempo real — prontos para entrar em qualquer cena ou modelo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            {(
              [
                ['all', 'Todos'],
                ['animated', 'Animados'],
                ['static', 'Estáticos'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMotionFilter(k)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                  motionFilter === k ? 'bg-zinc-200 text-zinc-950' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {lbl}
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
            <span>Criar Objeto com IA</span>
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

      {/* Grid de Objetos */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-zinc-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Carregando objetos 2D/3D...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((obj) => (
            <div
              key={obj.id}
              onClick={() => setActiveObj({ ...obj })}
              className="group cursor-pointer rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden hover:border-zinc-500 transition-all flex flex-col"
            >
              <div className="relative aspect-square w-full bg-[#09090B] overflow-hidden border-b border-zinc-800">
                <ProceduralObjectRuntime blueprint={obj} mode="loop" standaloneStage />
                <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1 z-20">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-700 text-[10px] font-extrabold uppercase text-zinc-200">
                    {obj.renderMode || '2d-vector'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-800 text-[10px] font-bold text-zinc-400">
                    {obj.motionBehavior === 'static' ? 'estático' : 'animado'}
                  </span>
                </div>
              </div>
              <div className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-zinc-100 group-hover:text-white truncate">
                    {obj.name || obj.label}
                  </h3>
                  <span className="text-[10px] font-semibold text-zinc-500 uppercase">
                    {obj.complexity || 'simple'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 line-clamp-2">{obj.description}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Inspector de Objeto */}
      {activeObj && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-black text-white">{activeObj.name || activeObj.label}</h2>
                <p className="text-[11px] text-zinc-400">
                  Alterne entre 2D SVG, 3D PBR, GLTF ou Cutout Ultra-Realista e ajuste movimento e cores
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveObj(null)}
                className="p-2 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-[320px_1fr] gap-5 p-5">
              <div className="aspect-square rounded-2xl overflow-hidden border border-zinc-700 bg-[#09090B]">
                <ProceduralObjectRuntime blueprint={activeObj} mode="loop" standaloneStage />
              </div>

              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-zinc-400">
                    Modalidade Visual
                    <select
                      value={activeObj.renderMode || '2d-vector'}
                      onChange={(e) =>
                        setActiveObj({ ...activeObj, renderMode: e.target.value as ObjectRenderMode })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="2d-vector">2D Vetorial / Bézier</option>
                      <option value="3d-procedural">3D Procedural (Three.js PBR)</option>
                      <option value="3d-model-gltf">Modelo 3D (.GLB / .GLTF)</option>
                      <option value="ultrarealistic-cutout">Cutout Ultra-Realista (PNG)</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Comportamento
                    <select
                      value={activeObj.motionBehavior || 'animated'}
                      onChange={(e) =>
                        setActiveObj({
                          ...activeObj,
                          motionBehavior: e.target.value as ObjectMotionBehavior,
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="animated">Animado (em movimento)</option>
                      <option value="static">Estático</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-zinc-400">
                    Movimento
                    <select
                      value={activeObj.motionPreset || 'float'}
                      onChange={(e) =>
                        setActiveObj({ ...activeObj, motionPreset: e.target.value as ObjectMotionPreset })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="float">Flutuação Orgânica</option>
                      <option value="spin-3d">Rotação 3D</option>
                      <option value="orbit-pulse">Pulso Orbital</option>
                      <option value="bounce-pop">Salto Elástico</option>
                      <option value="pendulum">Pêndulo</option>
                      <option value="none">Sem Movimento Extra</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Complexidade
                    <select
                      value={activeObj.complexity || 'simple'}
                      onChange={(e) =>
                        setActiveObj({ ...activeObj, complexity: e.target.value as ObjectComplexity })
                      }
                      className="mt-1 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-2.5 py-2 text-xs text-white"
                    >
                      <option value="simple">Simples</option>
                      <option value="complex">Complexo</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="text-xs text-zinc-400">
                    Cor Primária
                    <input
                      type="color"
                      value={activeObj.primaryColor || '#52525B'}
                      onChange={(e) => setActiveObj({ ...activeObj, primaryColor: e.target.value })}
                      className="mt-1 h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950"
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    Cor Acento
                    <input
                      type="color"
                      value={activeObj.accentColor || '#E4E4E7'}
                      onChange={(e) => setActiveObj({ ...activeObj, accentColor: e.target.value })}
                      className="mt-1 h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950"
                    />
                  </label>
                  <label className="text-xs text-zinc-400 flex items-center gap-2 pt-5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(activeObj.wireframe)}
                      onChange={(e) => setActiveObj({ ...activeObj, wireframe: e.target.checked })}
                      className="accent-zinc-200"
                    />
                    <span className="text-zinc-200 font-semibold">Wireframe 3D</span>
                  </label>
                </div>

                <label className="block text-xs text-zinc-400">
                  URL de Modelo .GLB/.GLTF ou PNG Cutout Ultra-Realista (opcional)
                  <input
                    type="text"
                    value={
                      activeObj.renderMode === '3d-model-gltf'
                        ? activeObj.model3dUrl || ''
                        : activeObj.mediaUrl || ''
                    }
                    onChange={(e) => {
                      const v = e.target.value;
                      setActiveObj({
                        ...activeObj,
                        ...(activeObj.renderMode === '3d-model-gltf'
                          ? { model3dUrl: v }
                          : { mediaUrl: v }),
                      });
                    }}
                    placeholder="https://... (.glb ou .png)"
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
                    <span>Salvar Objeto no Catálogo</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar Objeto com IA */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#0a0a0a] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-gold-400" />
                <h3 className="text-sm font-black text-white">Criar Objeto 2D/3D com IA</h3>
              </div>
              <button type="button" onClick={() => setShowAiModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ex.: Crie um foguete 3D complexo girando ou uma câmera ultra-realista para documentário..."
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
