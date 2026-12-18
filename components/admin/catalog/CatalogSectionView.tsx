'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search, CheckCircle2, EyeOff, Loader2, RefreshCw, Wand2 } from 'lucide-react';
import ReferenceVideoExtractorModal from '@/components/studio/ReferenceVideoExtractorModal';

const CATALOG_TABS = [
  { href: '/admin/catalog/effects', label: 'Efeitos (50)', collection: 'effects' },
  { href: '/admin/catalog/styles', label: 'Estilos (33)', collection: 'styles' },
  { href: '/admin/catalog/models', label: 'Modelos (10)', collection: 'video_models' },
  { href: '/admin/catalog/animated-texts', label: 'Textos Animados', collection: 'animated_texts' },
  { href: '/admin/catalog/objects', label: 'Objetos 2D', collection: 'procedural_objects' },
  { href: '/admin/catalog/characters', label: 'Personagens 2D', collection: 'procedural_characters' },
  { href: '/admin/catalog/worlds', label: 'Ambientes 2D', collection: 'procedural_worlds' },
] as const;

interface CatalogItem {
  id: string;
  name: string;
  isActive: boolean;
  category: string;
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
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [showGlobalExtractor, setShowGlobalExtractor] = useState(false);

  const loadItems = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/catalog?collection=${encodeURIComponent(collection)}`);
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

  const toggleActive = async (item: CatalogItem) => {
    setTogglingId(item.id);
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
      setTogglingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.id.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-100">{title}</h1>
          <p className="text-xs text-zinc-400">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 ml-auto shrink-0">
          <button
            type="button"
            onClick={loadItems}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200"
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
            Atualizar ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setShowGlobalExtractor(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black shadow-lg"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Extrair Vídeo (Global)
          </button>
        </div>
      </div>

      {/* Sub-navigation across all 7 v8.0 layers */}
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 pb-4 mb-6">
        {CATALOG_TABS.map((tab) => {
          const active = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                active
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-100 border border-zinc-800'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {/* Search */}
      <div className="relative max-w-sm mb-5">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por nome, ID ou categoria..."
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-zinc-400 gap-2 text-xs">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          Carregando coleção {collection}...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-10 text-center text-xs text-zinc-500">
          Nenhum item encontrado em <code className="text-zinc-300">{collection}</code>.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{item.name}</p>
                <p className="text-[11px] font-mono text-zinc-500 truncate">{item.id}</p>
                {item.category && (
                  <span className="inline-block mt-1 px-2 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-[10px] text-zinc-400">
                    {item.category}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={togglingId === item.id}
                onClick={() => toggleActive(item)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                  item.isActive
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                {togglingId === item.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : item.isActive ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                <span>{item.isActive ? 'Ativo' : 'Oculto'}</span>
              </button>
            </div>
          ))}
        </div>
      )}
      {showGlobalExtractor && (
        <ReferenceVideoExtractorModal
          mode="admin"
          onClose={() => setShowGlobalExtractor(false)}
          onExtracted={() => loadItems()}
        />
      )}
    </div>
  );
}
