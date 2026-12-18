'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Box, Check, Loader2, Wand2, X, Save, Sparkles, Search, Download, Upload } from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { uploadStudio3DAssetFile } from '@/lib/client-asset-upload';
import {
  BUILTIN_PROCEDURAL_OBJECTS,
  type ObjectComplexity,
  type ObjectMotionBehavior,
  type ObjectMotionPreset,
  type ObjectRenderMode,
  type ProceduralObjectBlueprint,
} from '@/lib/procedural-world/objects';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import ProceduralObjectRuntime from '@/components/studio/runtimes/ProceduralObjectRuntime';
import StylePreviewToolbar from '@/components/studio/StylePreviewToolbar';
import { useActiveBrand } from '@/app/lib/ActiveBrandContext';

interface PolyHavenModelResult {
  id: string;
  name: string;
  categories: string[];
  thumbUrl: string;
  gltfUrl?: string;
}

export default function ObjectsPage() {
  const { user } = useAuth();
  const { effectiveBrandPalette } = useActiveBrand();
  const [uploadingAsset, setUploadingAsset] = useState(false);
  const [styles, setStyles] = useState<VisualStyleRecord[]>(BUILTIN_VISUAL_STYLES);
  const [selectedStyleId, setSelectedStyleId] = useState<string>('');
  const [objects, setObjects] = useState<ProceduralObjectBlueprint[]>(BUILTIN_PROCEDURAL_OBJECTS);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [motionFilter, setMotionFilter] = useState<'all' | 'animated' | 'static'>('all');
  const [activeObj, setActiveObj] = useState<ProceduralObjectBlueprint | null>(null);
  const [saving, setSaving] = useState(false);

  // IA Modal
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  // Explorador Poly Haven CC0 (522+ Modelos 3D Reais sem API Key)
  const [showPolyModal, setShowPolyModal] = useState(false);
  const [polyQuery, setPolyQuery] = useState('');
  const [polyResults, setPolyResults] = useState<PolyHavenModelResult[]>([]);
  const [polyLoading, setPolyLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);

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

  const searchPolyHaven = async (q: string) => {
    setPolyLoading(true);
    try {
      const res = await fetch(
        `/api/studio/assets-3d/search?source=polyhaven&type=models&limit=16&query=${encodeURIComponent(q)}`
      );
      const data = await res.json();
      if (Array.isArray(data?.results)) {
        setPolyResults(data.results);
      }
    } finally {
      setPolyLoading(false);
    }
  };

  useEffect(() => {
    if (showPolyModal && polyResults.length === 0) {
      void searchPolyHaven('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPolyModal]);

  const handleImportPolyModel = async (item: PolyHavenModelResult) => {
    if (!item.gltfUrl) return;
    setImportingId(item.id);
    try {
      const newObj: ProceduralObjectBlueprint = {
        id: `obj-ph-${item.id.toLowerCase().replace(/[^a-z0-9-_]/g, '-')}`,
        name: `${item.name} (Poly Haven CC0)`,
        label: item.name.slice(0, 18),
        category: 'Modelos 3D Reais (CC0)',
        description: `Modelo 3D PBR CC0 importado da Poly Haven (${item.categories.join(', ') || '3D'}).`,
        tags: ['polyhaven', 'cc0', ...item.categories.slice(0, 3)],
        kind: 'prop-geometric-totem',
        renderMode: '3d-model-gltf',
        realismTier: 'ultrarealistic',
        complexity: 'complex',
        motionBehavior: 'animated',
        motionPreset: 'spin-3d',
        hdriUrl: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/poly_haven_studio_1k.hdr',
        model3dUrl: item.gltfUrl,
        sourceCredit: 'Poly Haven (CC0)',
        scale: 1.05,
      };
      await fetch('/api/studio/objects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ object: newObj }),
      });
      loadObjects();
      setShowPolyModal(false);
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

  const activeStyle = useMemo(
    () => styles.find((s) => s.id === selectedStyleId) || null,
    [styles, selectedStyleId]
  );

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
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-200 text-xs font-bold mb-2">
            <Box className="w-3.5 h-3.5 text-zinc-300" />
            <span>Objetos 2D & 3D • Poly Haven CC0 GLTF · PBR + HDRI · Cutouts</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
            Objetos 2D & 3D
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Modelos 3D reais CC0 da Poly Haven, objetos PBR com reflexo HDRI e vetores 2D — personalizados em tempo real pela Marca Ativa e pelos 27 Estilos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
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
            onClick={() => setShowPolyModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-100 font-bold text-xs"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Poly Haven 3D (CC0)</span>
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

      {/* Barra Global: Seletor de 27 Estilos + Status da Marca Ativa */}
      <StylePreviewToolbar
        selectedStyleId={selectedStyleId}
        onChangeStyleId={setSelectedStyleId}
        inheritsBrandPalette={true}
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

      {/* Grid de Objetos */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-zinc-400 gap-3 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Carregando objetos 2D/3D PBR...</span>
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
                <ProceduralObjectRuntime
                  blueprint={obj}
                  mode="loop"
                  activeStyle={activeStyle}
                  brandPalette={effectiveBrandPalette}
                  standaloneStage
                />
                <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1 z-20">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-700 text-[10px] font-extrabold uppercase text-zinc-200">
                    {obj.renderMode || '2d-vector'}
                  </span>
                  {obj.sourceCredit && (
                    <span className="px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-800 text-[9px] font-bold text-zinc-300">
                      {obj.sourceCredit}
                    </span>
                  )}
                </div>
              </div>
              <div className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-zinc-100 group-hover:text-white truncate">
                    {obj.name || obj.label}
                  </h3>
                  <span className="text-[10px] font-semibold text-zinc-500 uppercase">
                    {obj.motionBehavior === 'static' ? 'estático' : 'animado'}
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
                  Teste ao vivo em 2D SVG, 3D PBR, GLTF Poly Haven ou Cutout com o Estilo e a Marca Ativa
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
                <ProceduralObjectRuntime
                  blueprint={activeObj}
                  mode="loop"
                  activeStyle={activeStyle}
                  brandPalette={effectiveBrandPalette}
                  standaloneStage
                />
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
                      <option value="3d-model-gltf">Modelo 3D Real (.GLB / .GLTF)</option>
                      <option value="3d-procedural">3D Procedural PBR (Three.js)</option>
                      <option value="2d-vector">2D Vetorial Editorial</option>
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
                      <option value="spin-3d">Rotação 3D</option>
                      <option value="float">Flutuação Orgânica</option>
                      <option value="pendulum">Pêndulo</option>
                      <option value="orbit-pulse">Pulso Orbital</option>
                      <option value="bounce-pop">Salto Elástico</option>
                      <option value="none">Sem Movimento Extra</option>
                    </select>
                  </label>

                  <label className="text-xs text-zinc-400">
                    Complexidade
                    <select
                      value={activeObj.complexity || 'complex'}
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
                    Cor Primária (Base)
                    <input
                      type="color"
                      value={activeObj.primaryColor || '#52525B'}
                      onChange={(e) => setActiveObj({ ...activeObj, primaryColor: e.target.value })}
                      className="mt-1 h-9 w-full rounded-lg border border-zinc-800 bg-zinc-950"
                    />
                  </label>
                  <label className="text-xs text-zinc-400">
                    Cor Acento (Base)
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

                <div className="space-y-1.5">
                  <span className="block text-xs text-zinc-400">
                    URL ou Upload Privado de Modelo .GLB/.GLTF ou PNG Cutout
                  </span>
                  <div className="flex gap-2">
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
                      placeholder="https://... (.gltf, .glb ou .png)"
                      className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs text-white"
                    />
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200 cursor-pointer shrink-0">
                      {uploadingAsset ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      <span>{uploadingAsset ? 'Enviando...' : 'Enviar .GLB/.PNG'}</span>
                      <input
                        type="file"
                        accept=".glb,.gltf,.png,.webp,.jpg,.jpeg"
                        disabled={uploadingAsset || !user?.uid}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file || !user?.uid) return;
                          setUploadingAsset(true);
                          try {
                            const res = await uploadStudio3DAssetFile(user.uid, 'objects', file);
                            const is3d = res.ext === 'glb' || res.ext === 'gltf';
                            setActiveObj({
                              ...activeObj,
                              renderMode: is3d ? '3d-model-gltf' : 'ultrarealistic-cutout',
                              ...(is3d ? { model3dUrl: res.downloadUrl } : { mediaUrl: res.downloadUrl }),
                            });
                          } finally {
                            setUploadingAsset(false);
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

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

      {/* Modal Explorador Poly Haven 3D (CC0 Grátis sem API Key) */}
      {showPolyModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl border border-zinc-800 bg-[#0a0a0a] overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-white">
                  Biblioteca Poly Haven 3D (522+ Modelos PBR · 100% CC0 Grátis)
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Busque qualquer objeto real em inglês (ex.: camera, chair, lamp, plant, table, radio, books) e importe em 1 clique.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPolyModal(false)}
                className="p-2 rounded-lg bg-zinc-900 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-zinc-800 flex gap-2">
              <input
                type="text"
                value={polyQuery}
                onChange={(e) => setPolyQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void searchPolyHaven(polyQuery);
                }}
                placeholder="Buscar modelos 3D CC0 (ex: camera, lamp, sofa, plant, radio)..."
                className="flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => void searchPolyHaven(polyQuery)}
                disabled={polyLoading}
                className="px-4 py-2 rounded-xl bg-zinc-100 text-zinc-950 text-xs font-bold"
              >
                {polyLoading ? 'Buscando...' : 'Buscar'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {polyLoading ? (
                <div className="col-span-full py-12 flex items-center justify-center gap-2 text-xs text-zinc-400">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Consultando Poly Haven CC0...</span>
                </div>
              ) : (
                polyResults.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950 overflow-hidden flex flex-col"
                  >
                    <div className="aspect-square bg-zinc-900 overflow-hidden">
                      <img
                        src={item.thumbUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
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
                        onClick={() => handleImportPolyModel(item)}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-zinc-200 hover:bg-white text-zinc-950 text-[11px] font-bold disabled:opacity-50"
                      >
                        {importingId === item.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <Download className="w-3 h-3" />
                        )}
                        <span>Importar 3D</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="px-5 py-2.5 border-t border-zinc-800 text-[10px] text-zinc-500 flex justify-between">
              <span>Powered by Poly Haven API (CC0 Public Domain · Zero API Key)</span>
              <span>Formato: glTF 1K PBR</span>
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
