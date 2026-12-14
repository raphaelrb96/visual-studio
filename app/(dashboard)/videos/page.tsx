'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Play,
  Download,
  Search,
  Loader2,
  X,
  Sparkles,
  Video,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeUserBrands } from '@/lib/brands-db';
import { RenderedVideoRecord, subscribeRenderedVideos } from '@/lib/job-queue-db';

export default function VideosPage() {
  const { user } = useAuth();
  const [brandIds, setBrandIds] = useState<string[]>([]);
  const [videos, setVideos] = useState<RenderedVideoRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeVideo, setActiveVideo] = useState<RenderedVideoRecord | null>(null);

  useEffect(() => {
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
  }, [user?.uid, user?.isAnonymous]);

  useEffect(() => {
    if (!user?.uid || user?.isAnonymous || brandIds.length === 0) {
      return;
    }
    setLoading(true);
    const unsub = subscribeRenderedVideos(user.uid, brandIds, (list) => {
      setVideos(list.filter((v) => Boolean(v.outputUrl)));
      setLoading(false);
    });
    return () => unsub();
  }, [user?.uid, user?.isAnonymous, brandIds]);

  const filtered = useMemo(
    () =>
      videos.filter((v) =>
        `${v.title} ${v.styleId} ${v.brandId} ${v.id}`
          .toLowerCase()
          .includes(search.toLowerCase())
      ),
    [videos, search]
  );

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-white tracking-tight">
              Vídeos Renderizados
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300">
              {videos.length}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Vídeos concluídos em <code>users/{'{uid}'}/brands/{'{brandId}'}/videos</code>.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar vídeo..."
            className="w-full bg-[#0c111e] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 gap-3 text-slate-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
          <span>Carregando seus vídeos renderizados...</span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#0c111e] border border-slate-800 text-center space-y-3">
          <Video className="w-10 h-10 text-slate-600 mx-auto" />
          <p className="text-sm font-semibold text-white">
            Nenhum vídeo renderizado na sua conta ainda
          </p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Quando um job for finalizado com <code>outputUrl</code>, ele aparecerá automaticamente aqui.
          </p>
          <Link
            href="/create"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-bold hover:bg-cyan-400 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Criar Novo Vídeo
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filtered.map((vid) => (
            <div
              key={`${vid.brandId}_${vid.id}`}
              className="rounded-2xl bg-[#0c111e] border border-slate-800/90 hover:border-indigo-500/50 overflow-hidden flex flex-col justify-between transition-all group"
            >
              <div className="relative aspect-[9/16] bg-black overflow-hidden">
                <video
                  src={vid.outputUrl}
                  muted
                  loop
                  playsInline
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
                  <span className="p-3 rounded-full bg-cyan-500 text-slate-950 shadow-lg">
                    <Play className="w-5 h-5 fill-current" />
                  </span>
                </button>
              </div>

              <div className="p-3.5 space-y-2">
                <h3 className="text-sm font-bold text-white truncate">{vid.title}</h3>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="truncate">
                    {vid.brandId} • {vid.styleId}
                  </span>
                  {vid.outputUrl && (
                    <a
                      href={vid.outputUrl}
                      download
                      className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1 shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" />
                      MP4
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Player */}
      {activeVideo && activeVideo.outputUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0b101d] border border-slate-800 rounded-2xl max-w-lg w-full overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <h3 className="text-sm font-bold text-white truncate">
                {activeVideo.title}
              </h3>
              <button
                onClick={() => setActiveVideo(null)}
                className="p-1 text-slate-400 hover:text-white"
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
