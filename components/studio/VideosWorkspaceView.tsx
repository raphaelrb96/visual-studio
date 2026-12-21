'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Play,
  Download,
  Search,
  Loader2,
  X,
  Sparkles,
  Video,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeUserBrands } from '@/lib/brands-db';
import { RenderedVideoRecord, subscribeRenderedVideos } from '@/lib/job-queue-db';
import type { AdminJobItem } from '@/app/api/admin/jobs/route';

type VideoWithUser = RenderedVideoRecord & { userId?: string };

export interface VideosWorkspaceViewProps {
  scope?: 'user' | 'admin';
}

export default function VideosWorkspaceView({ scope = 'user' }: VideosWorkspaceViewProps) {
  const isAdmin = scope === 'admin';
  const searchParams = useSearchParams();
  const targetVideoId = searchParams.get('videoId');
  const { user } = useAuth();
  const [brandIds, setBrandIds] = useState<string[]>([]);
  const [videos, setVideos] = useState<VideoWithUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeVideo, setActiveVideo] = useState<VideoWithUser | null>(null);

  const loadAdminVideos = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/jobs?tab=videos&full=1&limit=250', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        const items: AdminJobItem[] = json.jobs || [];
        const mapped: VideoWithUser[] = items
          .map((item) => {
            const raw = (item.raw || {}) as Record<string, unknown>;
            const outputUrl = String(raw.outputUrl || raw.videoUrl || raw.downloadUrl || item.videoUrl || '');
            return {
              ...(raw as unknown as RenderedVideoRecord),
              id: item.id,
              userId: item.uid,
              brandId: item.brandId,
              title: item.title,
              styleId: item.styleId || String(raw.styleId || ''),
              outputUrl,
              createdAt: raw.createdAt || item.createdAtIso,
            };
          })
          .filter((v) => Boolean(v.outputUrl));
        setVideos(mapped);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!targetVideoId || videos.length === 0) return;
    const found = videos.find((v) => v.id === targetVideoId || v.jobId === targetVideoId);
    if (found) setActiveVideo(found);
  }, [targetVideoId, videos]);

  useEffect(() => {
    if (isAdmin) {
      loadAdminVideos();
      return;
    }

    if (!user?.uid || user?.isAnonymous) {
      setBrandIds([]);
      setVideos([]);
      setLoading(false);
      return;
    }

    const unsubBrands = subscribeUserBrands(user.uid, (list) => {
      const ids = list.map((b) => b.id);
      setBrandIds(ids);
      if (ids.length === 0) {
        setLoading(false);
      }
    });
    return () => unsubBrands();
  }, [isAdmin, user?.uid, user?.isAnonymous]);

  useEffect(() => {
    if (isAdmin) return;
    if (!user?.uid || user?.isAnonymous || brandIds.length === 0) {
      return;
    }
    setLoading(true);
    const unsub = subscribeRenderedVideos(user.uid, brandIds, (list) => {
      setVideos(list.filter((v) => Boolean(v.outputUrl)));
      setLoading(false);
    });
    return () => unsub();
  }, [isAdmin, user?.uid, user?.isAnonymous, brandIds]);

  const getTimeMs = (val: unknown): number => {
    if (!val) return 0;
    if (typeof val === 'object' && 'seconds' in (val as Record<string, unknown>)) {
      return Number((val as { seconds: number }).seconds) * 1000;
    }
    if (typeof val === 'string') {
      const parsed = Date.parse(val);
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  };

  const filtered = useMemo(
    () =>
      videos
        .filter((v) =>
          `${v.title} ${v.styleId} ${v.brandId} ${v.userId || ''} ${v.id}`
            .toLowerCase()
            .includes(search.toLowerCase())
        )
        .sort(
          (a, b) =>
            getTimeMs((b as unknown as { updatedAt?: unknown }).updatedAt || b.createdAt) -
            getTimeMs((a as unknown as { updatedAt?: unknown }).updatedAt || a.createdAt)
        ),
    [videos, search]
  );

  return (
    <div className={isAdmin ? 'space-y-6' : 'max-w-[1360px] mx-auto px-6 py-8 space-y-6'}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-white tracking-tight">
              {isAdmin ? 'Vídeos Gerados (Global)' : 'Vídeos Renderizados'}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-300">
              {videos.length}
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            {isAdmin
              ? 'Galeria multi-tenant de todos os vídeos renderizados na plataforma.'
              : <>Vídeos concluídos em <code>users/{'{uid}'}/brands/{'{brandId}'}/videos</code>.</>}
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAdmin ? 'Buscar vídeo, marca ou uid...' : 'Buscar vídeo...'}
              className="w-full bg-[#0a0a0a] border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-gold-500"
            />
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={loadAdminVideos}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-gold-400 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-zinc-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Carregando vídeos renderizados...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0a0a0a] border border-zinc-800 text-center space-y-3">
          <Video className="w-10 h-10 text-zinc-600 mx-auto" />
          <p className="text-sm font-semibold text-white">
            {isAdmin ? 'Nenhum vídeo renderizado encontrado na plataforma' : 'Nenhum vídeo renderizado na sua conta ainda'}
          </p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Quando um job for finalizado com <code>outputUrl</code>, ele aparecerá automaticamente aqui.
          </p>
          {!isAdmin && (
            <Link
              href="/create"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gold-500 text-zinc-950 text-xs font-bold hover:bg-gold-400 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Criar Novo Vídeo
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filtered.map((vid) => (
            <div
              key={`${vid.userId || ''}_${vid.brandId}_${vid.id}`}
              className="rounded-2xl bg-[#0a0a0a] border border-zinc-800/90 hover:border-gold-500/50 overflow-hidden flex flex-col justify-between transition-all group"
            >
              <div className="relative aspect-[9/16] bg-black overflow-hidden">
                <video
                  src={vid.outputUrl}
                  poster={(vid as unknown as { thumbnailUrl?: string }).thumbnailUrl || undefined}
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
                  onMouseLeave={(e) => {
                    e.currentTarget.pause();
                    e.currentTarget.currentTime = 0;
                  }}
                  className="w-full h-full object-cover"
                />
                <button
                  onClick={() => setActiveVideo(vid)}
                  className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <span className="p-3 rounded-full bg-gold-500 text-zinc-950 shadow-lg">
                    <Play className="w-5 h-5 fill-current" />
                  </span>
                </button>
              </div>

              <div className="p-3.5 space-y-2">
                <h3 className="text-sm font-bold text-white truncate">{vid.title}</h3>
                <div className="flex items-center justify-between text-[11px] text-zinc-400">
                  <span className="truncate">
                    {vid.brandId} • {vid.styleId}
                  </span>
                  {vid.outputUrl && (
                    <a
                      href={vid.outputUrl}
                      download
                      className="text-gold-400 hover:text-gold-300 flex items-center gap-1 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      MP4
                    </a>
                  )}
                </div>
                {isAdmin && vid.userId && (
                  <p className="text-[10px] font-mono text-zinc-500 truncate">uid: {vid.userId}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Player */}
      {activeVideo && activeVideo.outputUrl && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0a0a0a] border border-zinc-800 rounded-2xl max-w-lg w-full overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800">
              <h3 className="text-sm font-bold text-white truncate">
                {activeVideo.title}
              </h3>
              <button
                onClick={() => setActiveVideo(null)}
                className="p-1 text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black flex justify-center">
              <video
                src={activeVideo.outputUrl}
                controls
                autoPlay
                className="max-h-[75vh] w-auto"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
