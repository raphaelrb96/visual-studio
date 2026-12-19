'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Copy,
  Edit3,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Volume2,
  Wand2,
} from 'lucide-react';
import ReferenceVideoExtractorModal from '@/components/studio/ReferenceVideoExtractorModal';

const CATALOG_TABS = [
  { href: '/admin/catalog/models', label: 'Modelos', collection: 'video_models', slug: 'models' },
  { href: '/admin/catalog/effects', label: 'Efeitos', collection: 'effects', slug: 'effects' },
  { href: '/admin/catalog/worlds', label: 'Ambientes 2D/2.5D', collection: 'procedural_worlds', slug: 'worlds' },
  { href: '/admin/catalog/characters', label: 'Personagens 2D', collection: 'procedural_characters', slug: 'characters' },
  { href: '/admin/catalog/objects', label: 'Objetos 2D', collection: 'procedural_objects', slug: 'objects' },
  { href: '/admin/catalog/styles', label: 'Estilos (33)', collection: 'styles', slug: 'styles' },
  { href: '/admin/catalog/animated-texts', label: 'Textos Animados', collection: 'animated_texts', slug: 'animated-texts' },
] as const;

interface CatalogItemMeta {
  id: string;
  name: string;
  isActive: boolean;
  category: string;
  source?: 'firestore' | 'builtin_seed';
  description?: string;
  tags?: string[];
  sfxCount?: number;
  sceneCount?: number;
  family?: string;
  renderMode?: string;
  tokens?: Record<string, string>;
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
  const pathname = usePathname();
  const router = useRouter();
  const [items, setItems] = useState<CatalogItemMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'hidden'>('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [showGlobalExtractor, setShowGlobalExtractor] = useState(false);

  const currentTab = CATALOG_TABS.find((t) => t.collection === collection) || CATALOG_TABS[0];

  const loadItems = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/catalog?collection=${encodeURIComponent(collection)}&includeMeta=1`
      );
      if (res.ok) {
        const json = await res.json();
        setItems(Array.isArray(json.items) ? json.items : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (i.category) set.add(i.category);
    });
    return Array.from(set).sort();
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (statusFilter === 'active' && !i.isActive) return false;
      if (statusFilter === 'hidden' && i.isActive) return false;
      if (categoryFilter && i.category !== categoryFilter) return false;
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
  }, [items, query, statusFilter, categoryFilter]);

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
          router.push(`/admin/catalog/${currentTab.slug}/${encodeURIComponent(json.id)}`);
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
                data: { name: `Novo ${currentTab.label}` },
              }
            : {
                collection,
                data: { name: `Novo ${currentTab.label}`, isActive: true },
              }
        ),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.id) {
          router.push(`/admin/catalog/${currentTab.slug}/${encodeURIComponent(json.id)}`);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">{title}</h1>
          <p className="text-xs text-zinc-400 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadItems}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200"
          >
            <RefreshCw className="w-3.5 h-3.5 text-gold-400" />
            Atualizar ({items.length})
          </button>
          <button
            type="button"
            disabled={creating}
            onClick={handleCreateNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-bold"
          >
            {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            Criar Novo
          </button>
          <button
            type="button"
            onClick={() => setShowGlobalExtractor(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 text-xs font-black shadow-lg"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Extrair Vídeo (Global 8-em-1)
          </button>
        </div>
      </div>

      {/* Sub-navigation across the 7 pillars */}
      <div className="flex flex-wrap gap-1.5 border-b border-zinc-800 pb-3">
        {CATALOG_TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                active
                  ? 'bg-gold-500/15 text-gold-300 border border-gold-500/30'
                  : 'bg-[#111111]/85 text-zinc-400 hover:text-zinc-100 border border-zinc-800'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nome, ID, categoria ou descrição..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-gold-500/40"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
        >
          <option value="">Todas as categorias</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'hidden')}
          className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
        >
          <option value="all">Todos os status</option>
          <option value="active">Somente Ativos</option>
          <option value="hidden">Somente Ocultos</option>
        </select>
      </div>

      {/* Rich Gallery Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-gold-400" />
          Carregando ativos da nuvem...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const editorHref = `/admin/catalog/${currentTab.slug}/${encodeURIComponent(item.id)}`;
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-zinc-800 bg-[#111111]/85 p-4 flex flex-col justify-between gap-3 hover:border-gold-500/35 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={editorHref}
                        className="text-sm font-bold text-zinc-100 hover:text-gold-300 transition-colors block truncate"
                      >
                        {item.name}
                      </Link>
                      <p className="text-[10px] font-mono text-zinc-500 truncate">{item.id}</p>
                    </div>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                        item.isActive
                          ? 'bg-gold-500/15 text-gold-300'
                          : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {item.isActive ? 'Ativo' : 'Oculto'}
                    </span>
                  </div>

                  {item.tokens && (
                    <div className="flex items-center gap-1.5">
                      {['canvasBg', 'primary', 'secondary', 'accent'].map((tk) =>
                        item.tokens?.[tk] ? (
                          <span
                            key={tk}
                            className="w-5 h-5 rounded-md border border-zinc-700"
                            style={{ backgroundColor: item.tokens[tk] }}
                            title={`${tk}: ${item.tokens[tk]}`}
                          />
                        ) : null
                      )}
                    </div>
                  )}

                  {item.description && (
                    <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                      {item.description}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    {item.category && (
                      <span className="px-2 py-0.5 rounded bg-zinc-800 text-zinc-300">
                        {item.category}
                      </span>
                    )}
                    {typeof item.sceneCount === 'number' && item.sceneCount > 0 && (
                      <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300">
                        {item.sceneCount} cenas
                      </span>
                    )}
                    {typeof item.sfxCount === 'number' && item.sfxCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
                        <Volume2 className="w-2.5 h-2.5" /> {item.sfxCount} SFX
                      </span>
                    )}
                    {item.source === 'firestore' && (
                      <span className="px-2 py-0.5 rounded bg-gold-500/10 text-gold-400">
                        Cloud
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                  <Link
                    href={editorHref}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-gold-600 via-gold-500 to-gold-400 hover:brightness-110 text-black shadow-lg shadow-gold-600/20 text-xs font-bold"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Abrir no Editor
                  </Link>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleDuplicate(item)}
                      className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300"
                      title="Duplicar ativo"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => toggleActive(item)}
                      className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300"
                      title={item.isActive ? 'Ocultar' : 'Ativar'}
                    >
                      {item.isActive ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-gold-400" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => handleDelete(item)}
                      className="p-1.5 rounded-lg bg-zinc-800/80 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400"
                      title="Excluir"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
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
