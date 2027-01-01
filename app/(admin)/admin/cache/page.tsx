'use client';

import React, { useEffect, useState } from 'react';
import { Check, Cpu, Loader2, RefreshCw, Trash2 } from 'lucide-react';

interface CachedModelInfo {
  modelFolder: string;
  filesCount: number;
  totalBytes: number;
}

export default function AdminCachePage() {
  const [loadingTarget, setLoadingTarget] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{ target: string; at: string } | null>(null);
  const [gpuModels, setGpuModels] = useState<CachedModelInfo[]>([]);
  const [cacheSourceLabel, setCacheSourceLabel] = useState<string>('NVMe Local (vcloudturbo)');
  const [gpuLoading, setGpuLoading] = useState(true);

  const loadGpuCache = async () => {
    setGpuLoading(true);
    try {
      const r = await fetch('/api/admin/cache', { cache: 'no-store' });
      if (r.ok) {
        const j = await r.json();
        setGpuModels(j.models || []);
        if (typeof j.bucket === 'string' && j.bucket) {
          setCacheSourceLabel(j.bucket);
        }
      }
    } finally {
      setGpuLoading(false);
    }
  };

  useEffect(() => {
    loadGpuCache();
  }, []);

  const triggerRevalidate = async (target: 'catalog' | 'prompts' | 'all') => {
    setLoadingTarget(target);
    try {
      const res = await fetch('/api/admin/cache', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target }),
      });
      if (res.ok) {
        const json = await res.json();
        setLastResult({ target, at: json.revalidatedAt });
      }
    } finally {
      setLoadingTarget(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl px-5 py-4 flex items-center gap-3 border border-zinc-800/80">
        <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
          <RefreshCw className="w-5 h-5 text-gold-400" />
        </div>
        <div>
          <h1 className="text-lg font-black text-white tracking-tight">Central de Cache & Revalidação</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Force a propagação imediata de alterações globais no catálogo, prompts e rotas do Next.js.
          </p>
        </div>
      </div>

      {lastResult && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium flex items-center gap-2">
          <Check className="w-4 h-4" />
          Cache ({lastResult.target}) revalidado em {new Date(lastResult.at).toLocaleTimeString('pt-BR')}.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-5 border border-zinc-800/80 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-white">Catálogo Visual 2D/2.5D</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Revalida rotas de Efeitos, Ambientes, Personagens, Objetos, Estilos e Modelos.
            </p>
          </div>
          <button
            onClick={() => triggerRevalidate('catalog')}
            disabled={loadingTarget !== null}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-700"
          >
            {loadingTarget === 'catalog' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 text-gold-400" />}
            Revalidar Catálogo
          </button>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-zinc-800/80 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-white">Motor de Prompts</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Revalida /create e /admin/prompts após edições no Prompt Studio.
            </p>
          </div>
          <button
            onClick={() => triggerRevalidate('prompts')}
            disabled={loadingTarget !== null}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-white border border-zinc-700"
          >
            {loadingTarget === 'prompts' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5 text-gold-400" />}
            Revalidar Prompts
          </button>
        </div>

        <div className="glass-panel rounded-2xl p-5 border border-gold-500/30 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-white">Limpeza Global Completa</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Executa revalidação completa de todas as rotas públicas e administrativas.
            </p>
          </div>
          <button
            onClick={() => triggerRevalidate('all')}
            disabled={loadingTarget !== null}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black"
          >
            {loadingTarget === 'all' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
            Limpar Tudo Agora
          </button>
        </div>
      </div>

      {/* Cache de Modelos de IA (Servidor Próprio / NVMe) */}
      <div className="glass-panel rounded-2xl p-5 border border-zinc-800/80 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-gold-400" />
            <h2 className="text-sm font-bold text-white">
              Cache de Modelos de IA (<code>{cacheSourceLabel}</code>)
            </h2>
          </div>
          <button
            type="button"
            onClick={loadGpuCache}
            disabled={gpuLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-gold-400 ${gpuLoading ? 'animate-spin' : ''}`} />
            Atualizar Bucket
          </button>
        </div>

        {gpuLoading ? (
          <p className="text-xs text-zinc-400">Consultando bucket de modelos...</p>
        ) : gpuModels.length === 0 ? (
          <p className="text-xs text-zinc-500">
            Nenhum modelo baixado no bucket ainda. Os pesos serão salvos automaticamente na 1ª execução da GPU.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {gpuModels.map((m) => (
              <div
                key={m.modelFolder}
                className="rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-mono font-bold text-white truncate">{m.modelFolder}</p>
                  <p className="text-[11px] text-zinc-400">{m.filesCount} arquivos</p>
                </div>
                <span className="text-xs font-mono font-bold text-gold-300 shrink-0">
                  {(m.totalBytes / 1024 / 1024 / 1024).toFixed(2)} GB
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
