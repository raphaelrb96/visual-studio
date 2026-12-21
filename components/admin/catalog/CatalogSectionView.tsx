'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Copy,
  Edit3,
  EyeOff,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import ReferenceVideoExtractorModal from '@/components/studio/ReferenceVideoExtractorModal';
import { HeaderStyleSelector } from '@/components/studio/StylePreviewToolbar';
import StudioFullscreenPreviewModal, {
  type StudioPreviewAspectRatio,
} from '@/components/studio/StudioFullscreenPreviewModal';
import SceneMasterCompositor from '@/components/studio/SceneMasterCompositor';
import VideoModelListCard from '@/components/studio/VideoModelListCard';
import EffectPreviewModal, {
  type GlobalAudioAssetInfo,
  type VideoEffectItem,
} from '@/components/effects/EffectPreviewModal';
import PreviewSuperTimeline, {
  buildAnimatedTextPreviewTimeline,
  buildCharacterPreviewTimeline,
  buildModelPreviewTimeline,
  buildObjectPreviewTimeline,
  buildStylePreviewTimeline,
  buildWorldPreviewTimeline,
  usePreviewPlaybackClock,
} from '@/components/studio/timeline/PreviewSuperTimeline';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';
import type { VideoModelRecord } from '@/lib/video-models';
import { AdminCatalogCardPreview } from './AdminCatalogCardPreview';

const COLLECTION_CONFIG: Record<
  string,
  { slug: string; label: string; studioEndpoint: string; responseKey: string }
> = {
  video_models: {
    slug: 'models',
    label: 'Modelos de Vídeo',
    studioEndpoint: '/api/studio/models?includeInactive=1',
    responseKey: 'models',
  },
  effects: {
    slug: 'effects',
    label: 'Efeitos Visuais',
    studioEndpoint: '/api/studio/effects?includeInactive=1',
    responseKey: 'effects',
  },
  procedural_worlds: {
    slug: 'worlds',
    label: 'Ambientes 2D/2.5D',
    studioEndpoint: '/api/studio/worlds?includeInactive=1',
    responseKey: 'worlds',
  },
  procedural_characters: {
    slug: 'characters',
    label: 'Personagens 2D',
    studioEndpoint: '/api/studio/characters?includeInactive=1&allBrands=1',
    responseKey: 'characters',
  },
  procedural_objects: {
    slug: 'objects',
    label: 'Objetos 2D',
    studioEndpoint: '/api/studio/objects?includeInactive=1',
    responseKey: 'objects',
  },
  styles: {
    slug: 'styles',
    label: 'Temas & Estilos',
    studioEndpoint: '/api/studio/styles?includeInactive=1',
    responseKey: 'styles',
  },
  animated_texts: {
    slug: 'animated-texts',
    label: 'Textos Animados',
    studioEndpoint: '/api/studio/animated-texts?includeInactive=1',
    responseKey: 'presets',
  },
};

interface CatalogItemMeta {
  id: string;
  name: string;
  isActive: boolean;
  category: string;
  description?: string;
  sfxCount?: number;
  sceneCount?: number;
  previewData: Record<string, unknown>;
}

export function CatalogSectionView({
  collection,
  title,
  subtitle,
}: {
  collection: string;
  title: string;
  subtitle: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState<CatalogItemMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [previewStyleId, setPreviewStyleId] = useState('');
  const [stylesList, setStylesList] = useState<VisualStyleRecord[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [showGlobalExtractor, setShowGlobalExtractor] = useState(false);
  const [effectsMap, setEffectsMap] = useState<Map<string, Record<string, unknown>>>(new Map());
  const [globalAudioById, setGlobalAudioById] = useState<Record<string, GlobalAudioAssetInfo>>({});
  const [globalAudioByRole, setGlobalAudioByRole] = useState<Record<string, GlobalAudioAssetInfo>>({});
  const [previewItem, setPreviewItem] = useState<CatalogItemMeta | null>(null);
  const [previewAspectRatio, setPreviewAspectRatio] = useState<StudioPreviewAspectRatio>('9:16');

  const cfg = COLLECTION_CONFIG[collection] || COLLECTION_CONFIG.effects;

  const loadItems = async () => {
    setLoading(true);
    try {
      // Fonte única da verdade: consome EXATAMENTE a mesma API oficial do App do Usuário
      const [res, fxRes] = await Promise.all([
        fetch(cfg.studioEndpoint, { cache: 'no-store' }),
        collection === 'video_models'
          ? fetch('/api/studio/effects?includeInactive=1', { cache: 'no-store' })
          : Promise.resolve(null),
      ]);

      if (fxRes && fxRes.ok) {
        const fxJson = await fxRes.json();
        const fxList = (fxJson.effects || []) as Array<Record<string, unknown>>;
        setEffectsMap(new Map(fxList.map((f) => [String(f.id), f])));
      }

      if (res.ok) {
        const json = await res.json();
        if (json?.globalAudioById) setGlobalAudioById(json.globalAudioById);
        if (json?.globalAudioByRole) setGlobalAudioByRole(json.globalAudioByRole);
        const rawList = (
          json[cfg.responseKey] ||
          json.items ||
          json.presets ||
          json.animatedTexts ||
          []
        ) as Array<Record<string, unknown>>;

        // Mantém apenas ativos globais da plataforma (não mistura ativos privados de marcas de usuários)
        const visibleList = collection === 'procedural_characters' ? rawList : rawList.filter((raw) => raw.scope !== 'brand');

        setItems(
          visibleList.map((raw) => {
            const id = String(raw.id || '');
            const scenes = Array.isArray(raw.scenes) ? raw.scenes : [];
            const audioObj =
              raw.audio && typeof raw.audio === 'object'
                ? (raw.audio as Record<string, unknown>)
                : null;
            const sfxCues = Array.isArray(audioObj?.sfxCues)
              ? audioObj.sfxCues
              : Array.isArray(raw.audioCues)
                ? raw.audioCues
                : [];
            return {
              id,
              name: String(raw.name || raw.title || raw.label || id),
              isActive: raw.isActive !== false,
              category: String(raw.category || raw.family || raw.archetype || raw.kind || 'Geral'),
              description: String(raw.description || raw.tagline || ''),
              sfxCount: sfxCues.length,
              sceneCount: scenes.length,
              previewData: { ...raw, id },
            };
          })
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSelectedCategory('Todos');
    loadItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection]);

  const activePreviewStyle = useMemo(
    () => stylesList.find((s) => s.id === previewStyleId) || null,
    [stylesList, previewStyleId]
  );

  const categories = useMemo(
    () => ['Todos', ...Array.from(new Set(items.map((i) => i.category).filter(Boolean))).sort()],
    [items]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (statusFilter === 'active' && !i.isActive) return false;
      if (statusFilter === 'hidden' && i.isActive) return false;
      if (selectedCategory !== 'Todos' && i.category !== selectedCategory) return false;
      if (
        q &&
        !i.name.toLowerCase().includes(q) &&
        !i.id.toLowerCase().includes(q) &&
        !i.category.toLowerCase().includes(q) &&
        !(i.description || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, query, statusFilter, selectedCategory]);

  const toggleActive = async (item: CatalogItemMeta) => {
    setBusyId(item.id);
    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collection,
          id: item.id,
          isActive: !item.isActive,
        }),
      });
      if (res.ok) {
        setItems((prev) =>
          prev.map((x) => (x.id === item.id ? { ...x, isActive: !item.isActive } : x))
        );
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDuplicate = async (item: CatalogItemMeta) => {
    setBusyId(item.id);
    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collection, duplicateFromId: item.id }),
      });
      if (res.ok) {
        const json = await res.json();
        await loadItems();
        if (json.id) {
          router.push(`/admin/catalog/${cfg.slug}/${encodeURIComponent(json.id)}`);
        }
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateNew = async () => {
    const first = items[0];
    setCreating(true);
    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          first
            ? {
                collection,
                duplicateFromId: first.id,
                data: { name: `Novo ${cfg.label}` },
              }
            : {
                collection,
                data: { name: `Novo ${cfg.label}`, isActive: true },
              }
        ),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.id) {
          router.push(`/admin/catalog/${cfg.slug}/${encodeURIComponent(json.id)}`);
        }
      }
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (item: CatalogItemMeta) => {
    if (!window.confirm(`Excluir "${item.name}" (${item.id}) do catálogo na nuvem?`)) return;
    setBusyId(item.id);
    try {
      const res = await fetch(
        `/api/admin/catalog?collection=${encodeURIComponent(collection)}&id=${encodeURIComponent(item.id)}`,
        { method: 'DELETE' }
      );
      if (res.status === 409) {
        const json = await res.json();
        const confirmForce = window.confirm(
          `Atenção: este ativo é usado por: ${(json.usedBy || []).join(', ')}. Deseja forçar a exclusão?`
        );
        if (confirmForce) {
          await fetch(
            `/api/admin/catalog?collection=${encodeURIComponent(collection)}&id=${encodeURIComponent(item.id)}&force=1`,
            { method: 'DELETE' }
          );
          await loadItems();
        }
      } else if (res.ok) {
        await loadItems();
      }
    } finally {
      setBusyId(null);
    }
  };

  const isModels = collection === 'video_models';

  return (
    <div className="space-y-6">
      {/* 1. Cabeçalho Padrão VideoTurbo (espelho exato do App do Usuário) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold-500/10 border border-gold-500/20 text-gold-300 text-xs font-bold mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Catálogo Global Sincronizado ({items.length} ativos)</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">{title}</h1>
          <p className="text-xs md:text-sm text-zinc-400 mt-1 max-w-2xl">{subtitle}</p>
        </div>

        {collection !== 'styles' && (
          <div className="shrink-0">
            <HeaderStyleSelector
              selectedStyleId={previewStyleId}
              onChangeStyleId={setPreviewStyleId}
              stylesList={stylesList}
              onStylesLoaded={setStylesList}
            />
          </div>
        )}
      </div>

      {/* 2. Container de Ações & Busca */}
      <div className="glass-panel rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome, ID ou descrição..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0a0a0a] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-gold-500/50"
            />
          </div>

          <div className="inline-flex items-center rounded-xl bg-[#0a0a0a] border border-zinc-800 p-1 text-[11px] font-bold">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'active', label: 'Ativos' },
                { id: 'hidden', label: 'Ocultos' },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setStatusFilter(st.id)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  statusFilter === st.id
                    ? 'bg-gold-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadItems}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0a0a0a] hover:bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-200"
          >
            <RefreshCw className="w-3.5 h-3.5 text-gold-400" />
            Atualizar
          </button>
          <button
            type="button"
            disabled={creating}
            onClick={handleCreateNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-black"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Criar Novo
          </button>
          <button
            type="button"
            onClick={() => setShowGlobalExtractor(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black text-xs font-black shadow-lg shadow-gold-600/20"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Extrair Vídeo (8-em-1)
          </button>
        </div>
      </div>

      {/* 3. Pílulas de Categoria (idêntico ao App do Usuário) */}
      <div className="flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
              selectedCategory === cat
                ? 'bg-gold-500 text-black'
                : 'bg-[#0a0a0a] text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* 4. Grade Visual (Hero Frame + Hover-to-Play) */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-xs text-zinc-400 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          Carregando prévias visuais sincronizadas...
        </div>
      ) : (
        <div
          className={
            isModels
              ? 'grid grid-cols-1 lg:grid-cols-2 gap-5'
              : 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4'
          }
        >
          {filtered.map((item) => {
            const editorHref = `/admin/catalog/${cfg.slug}/${encodeURIComponent(item.id)}`;
            const isHovered = hoveredId === item.id;

            if (isModels) {
              const model = item.previewData as unknown as VideoModelRecord;
              const firstScene = model.scenes?.[0] || null;
              const firstFx = firstScene
                ? ((effectsMap.get(firstScene.effectId) as unknown as VideoEffectItem) || null)
                : null;
              const defStyle =
                activePreviewStyle ||
                stylesList.find((s) => s.id === model.defaultStyleId) ||
                BUILTIN_VISUAL_STYLES.find((s) => s.id === model.defaultStyleId) ||
                null;

              return (
                <VideoModelListCard
                  key={item.id}
                  model={model}
                  defaultStyle={defStyle}
                  firstEffect={firstFx}
                  brandPalette={null}
                  isHovered={isHovered}
                  onHoverChange={(h) => setHoveredId(h ? item.id : null)}
                  onPreview={() => setPreviewItem(item)}
                  actionLabel="Abrir prévia"
                  extraActions={
                    <>
                      <Link
                        href={editorHref}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-gold-500/40 text-[11px] font-semibold"
                      >
                        <Edit3 className="w-3 h-3" /> Editar
                      </Link>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDuplicate(item)}
                        className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                        title="Duplicar ativo"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => toggleActive(item)}
                        className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                        title={item.isActive ? 'Ocultar' : 'Ativar'}
                      >
                        {item.isActive ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDelete(item)}
                        className="p-1.5 rounded-lg bg-zinc-900 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400"
                        title="Excluir"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  }
                />
              );
            }

            return (
              <div
                key={item.id}
                onMouseEnter={() => setHoveredId(item.id)}
                onMouseLeave={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
                className="rounded-2xl bg-[#0a0a0a] border border-zinc-800 hover:border-gold-400/75 hover:shadow-[0_12px_36px_rgba(212,175,55,0.12)] transition-all overflow-hidden group flex flex-col"
              >
                <div
                  onClick={() => setPreviewItem(item)}
                  className={`relative bg-[#09090B] overflow-hidden block cursor-pointer ${
                    isModels
                      ? 'aspect-[9/16] sm:aspect-auto sm:h-full min-h-[260px] border-b sm:border-b-0 sm:border-r border-zinc-800'
                      : 'aspect-[9/16] w-full border-b border-zinc-800/80'
                  }`}
                >
                  <AdminCatalogCardPreview
                    collection={collection}
                    previewData={item.previewData}
                    isHovered={isHovered}
                    activeStyle={activePreviewStyle}
                    effectsMap={effectsMap}
                  />

                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none z-20">
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-black/75 backdrop-blur-md text-gold-300 border border-gold-500/30 truncate">
                      {item.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold shrink-0 ${
                        item.isActive
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-zinc-900/90 text-zinc-400 border border-zinc-700'
                      }`}
                    >
                      {item.isActive ? 'Ativo' : 'Oculto'}
                    </span>
                  </div>

                  <div className="absolute inset-x-2.5 bottom-2.5 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20">
                    <div className="px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black text-[10px] font-black flex items-center justify-center gap-1.5 shadow-lg">
                      <Play className="w-3 h-3 fill-black" />
                      <span>Abrir prévia</span>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <Link
                      href={editorHref}
                      className="text-xs font-black text-white group-hover:text-gold-300 transition-colors line-clamp-1 block"
                    >
                      {item.name}
                    </Link>
                    <p className="text-[10px] font-mono text-zinc-500 truncate">{item.id}</p>
                    {item.description && (
                      <p className="text-[10px] text-zinc-400 line-clamp-2 leading-snug pt-0.5">
                        {item.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px]">
                      {typeof item.sceneCount === 'number' && item.sceneCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                          {item.sceneCount} cenas
                        </span>
                      )}
                      {typeof item.sfxCount === 'number' && item.sfxCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300">
                          <Volume2 className="w-2.5 h-2.5" /> {item.sfxCount}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-zinc-800/80 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black text-[11px] font-black"
                      >
                        <Play className="w-3 h-3 fill-black" /> Abrir prévia
                      </button>
                      <Link
                        href={editorHref}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:border-gold-500/40 text-[11px] font-semibold"
                      >
                        <Edit3 className="w-3 h-3" /> Editar
                      </Link>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDuplicate(item)}
                        className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                        title="Duplicar ativo"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => toggleActive(item)}
                        className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
                        title={item.isActive ? 'Ocultar' : 'Ativar'}
                      >
                        {item.isActive ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <EyeOff className="w-3 h-3 text-zinc-400" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDelete(item)}
                        className="p-1.5 rounded-lg bg-zinc-900 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400"
                        title="Excluir"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="col-span-full rounded-xl border border-zinc-800 bg-[#111111]/60 p-10 text-center text-xs text-zinc-500">
              Nenhum ativo encontrado para os filtros aplicados.
            </div>
          )}
        </div>
      )}

      {previewItem && collection === 'effects' && (
        <EffectPreviewModal
          effect={previewItem.previewData as unknown as VideoEffectItem}
          globalAudioById={globalAudioById}
          globalAudioByRole={globalAudioByRole}
          activeStyle={activePreviewStyle}
          brandPalette={null}
          onClose={() => setPreviewItem(null)}
        />
      )}

      {previewItem && collection !== 'effects' && (
        <AdminReusePreviewModal
          collection={collection}
          item={previewItem}
          editorHref={`/admin/catalog/${cfg.slug}/${encodeURIComponent(previewItem.id)}`}
          aspectRatio={previewAspectRatio}
          onChangeAspectRatio={setPreviewAspectRatio}
          activeStyle={activePreviewStyle}
          effectsMap={effectsMap}
          globalAudioById={globalAudioById}
          globalAudioByRole={globalAudioByRole}
          onClose={() => setPreviewItem(null)}
        />
      )}

      {showGlobalExtractor && (
        <ReferenceVideoExtractorModal
          onClose={() => setShowGlobalExtractor(false)}
          mode="admin"
          onExtracted={() => {
            setShowGlobalExtractor(false);
            loadItems();
          }}
        />
      )}
    </div>
  );
}

function AdminReusePreviewModal({
  collection,
  item,
  editorHref,
  aspectRatio,
  onChangeAspectRatio,
  activeStyle,
  effectsMap,
  globalAudioById,
  globalAudioByRole,
  onClose,
}: {
  collection: string;
  item: CatalogItemMeta;
  editorHref: string;
  aspectRatio: StudioPreviewAspectRatio;
  onChangeAspectRatio: (ar: StudioPreviewAspectRatio) => void;
  activeStyle: VisualStyleRecord | null;
  effectsMap: Map<string, Record<string, unknown>>;
  globalAudioById: Record<string, GlobalAudioAssetInfo>;
  globalAudioByRole: Record<string, GlobalAudioAssetInfo>;
  onClose: () => void;
}) {
  const isModel = collection === 'video_models';
  const model = isModel ? (item.previewData as unknown as VideoModelRecord) : null;
  const totalDur = isModel
    ? Math.max(4, Number(model?.totalDurationSec || 15))
    : Math.max(4, Number(item.previewData?.durationSec || item.previewData?.defaultDurationSec || 6));

  const clock = usePreviewPlaybackClock(totalDur, item.id, true);
  const timelineProject = useMemo(() => {
    if (isModel && model) {
      return buildModelPreviewTimeline(
        model,
        effectsMap as unknown as Map<string, VideoEffectItem>,
        globalAudioById,
        globalAudioByRole
      );
    }
    if (collection === 'procedural_worlds') {
      return buildWorldPreviewTimeline(item.previewData as never, totalDur);
    }
    if (collection === 'procedural_characters') {
      return buildCharacterPreviewTimeline(item.previewData as never, 'talk-gesture', true, totalDur);
    }
    if (collection === 'procedural_objects') {
      return buildObjectPreviewTimeline(item.previewData as never, totalDur);
    }
    if (collection === 'styles') {
      return buildStylePreviewTimeline(item.previewData as never, 'Mascote 2D', 'scene2d', undefined, totalDur);
    }
    if (collection === 'animated_texts') {
      const preset = item.previewData as Record<string, unknown>;
      const layer = (preset.layer || {
        id: item.id,
        kind: 'caption',
        text: item.name,
        position: { anchor: 'center', align: 'center' },
        timing: { startSec: 0, endSec: totalDur },
        animation: { enterFx: 'pop-spring', emphasisFx: 'none', exitFx: 'fade-out' },
        sync: { mode: 'fixed' },
        themeId: 'hormozi-pop',
      }) as never;
      return buildAnimatedTextPreviewTimeline(layer, item.name, totalDur);
    }
    return {
      id: item.id,
      title: item.name,
      totalDurationSec: totalDur,
      tracks: [
        { id: 't-main', code: 'V1', name: item.category, kind: 'effect' as const, order: 0, visible: true, locked: false, muted: false },
      ],
      clips: [
        { id: `c-${item.id}`, trackId: 't-main', kind: 'effect' as const, label: item.name, startSec: 0, durationSec: totalDur, variables: {} },
      ],
    };
  }, [collection, isModel, model, item, totalDur, effectsMap, globalAudioById, globalAudioByRole]);

  const activeScene = useMemo(() => {
    if (!model?.scenes?.length) return null;
    return (
      model.scenes.find(
        (s) =>
          clock.currentTimeSec >= Number(s.startSec || 0) &&
          clock.currentTimeSec < Number(s.startSec || 0) + Number(s.durationSec || 4)
      ) || model.scenes[0]
    );
  }, [model, clock.currentTimeSec]);

  return (
    <StudioFullscreenPreviewModal
      title={item.name}
      subtitle={item.description || item.id}
      aspectRatio={aspectRatio}
      onChangeAspectRatio={onChangeAspectRatio}
      onClose={onClose}
      headerActions={
        <Link
          href={editorHref}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 text-black text-xs font-black"
        >
          <Edit3 className="w-3.5 h-3.5" /> Abrir no Editor
        </Link>
      }
      renderStage={() => {
        if (isModel && model && activeScene) {
          const fx = (effectsMap.get(activeScene.effectId) as never) || null;
          const defStyle =
            activeStyle ||
            BUILTIN_VISUAL_STYLES.find((s) => s.id === model.defaultStyleId) ||
            BUILTIN_VISUAL_STYLES[0] ||
            null;
          const localTime = Math.max(0, clock.currentTimeSec - Number(activeScene.startSec || 0));
          return (
            <SceneMasterCompositor
              scene={activeScene}
              model={model}
              effect={fx}
              activeStyle={defStyle}
              captionThemeId={model.defaultCaptionThemeId}
              aspectRatio={aspectRatio}
              mode={clock.isPlaying ? 'loop' : 'controlled'}
              currentTimeSec={localTime}
              wordTimings={activeScene.narrationWords}
              showAutoCaption={true}
            />
          );
        }
        return (
          <AdminCatalogCardPreview
            collection={collection}
            previewData={item.previewData}
            isHovered={clock.isPlaying}
            activeStyle={activeStyle}
            effectsMap={effectsMap}
          />
        );
      }}
      inspector={
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-zinc-800 bg-[#0a0a0a] p-3.5 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gold-400">Informações do Ativo</p>
            <p className="text-white font-bold">{item.name}</p>
            <p className="font-mono text-[10px] text-zinc-500">{item.id}</p>
            {item.description && <p className="text-zinc-400 pt-1 leading-relaxed">{item.description}</p>}
          </div>
          {isModel && model?.scenes && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Cenas ({model.scenes.length})
              </p>
              {model.scenes.map((sc, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => clock.setCurrentTimeSec(Number(sc.startSec || 0))}
                  className="w-full text-left rounded-xl border border-zinc-800 bg-[#0a0a0a] hover:border-gold-500/40 p-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-gold-300">Cena {i + 1} · {sc.act}</span>
                    <span className="font-mono text-[10px] text-zinc-500">{sc.durationSec}s</span>
                  </div>
                  <p className="text-zinc-300 line-clamp-2">{sc.narrationText || sc.headline}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      }
      timeline={
        <PreviewSuperTimeline
          project={timelineProject}
          currentTimeSec={clock.currentTimeSec}
          isPlaying={clock.isPlaying}
          onSeek={clock.setCurrentTimeSec}
          onTogglePlay={() => clock.setIsPlaying((p) => !p)}
          fillHeight={true}
        />
      }
    />
  );
}
