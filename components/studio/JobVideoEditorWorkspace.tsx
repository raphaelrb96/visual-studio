'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { doc, getDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  Check,
  Film,
  Layers,
  Loader2,
  Music,
  Pause,
  Play,
  Save,
  Sparkles,
  Terminal,
  Volume2,
  X,
} from 'lucide-react';
import { db } from '@/app/lib/firebase';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeJobLogs } from '@/lib/job-queue-db';
import type { JobLogEntry, RenderJobRecord } from '@/types/job-queue';

interface EditableScene {
  sceneIndex: number;
  durationSec: number;
  spoken?: string;
  headline?: string;
  effectId?: string;
  worldId?: string;
  characterId?: string;
  accentColor?: string;
  sfxAssetId?: string;
}

export default function JobVideoEditorWorkspace() {
  const pathname = usePathname();
  const params = useParams<{ jobId: string }>();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const isAdmin = pathname?.startsWith('/admin') ?? false;
  const jobId = params?.jobId || '';
  const brandId = searchParams.get('brandId') || 'default';
  const targetUid = (isAdmin && searchParams.get('uid')) || user?.uid || '';

  const [job, setJob] = useState<RenderJobRecord | null>(null);
  const [scenes, setScenes] = useState<EditableScene[]>([]);
  const [logs, setLogs] = useState<JobLogEntry[]>([]);
  const [selectedSceneIdx, setSelectedSceneIdx] = useState(0);
  const [selectedLog, setSelectedLog] = useState<JobLogEntry | null>(null);
  const [aspectRatio, setAspectRatio] = useState<'9:16' | '16:9' | '1:1'>('9:16');
  const [playing, setPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!targetUid || !brandId || !jobId) {
      setLoading(false);
      return;
    }
    const jobRef = doc(db, 'users', targetUid, 'brands', brandId, 'jobs', jobId);
    const unsubJob = onSnapshot(jobRef, async (snap: { exists: () => boolean; id: string; data: () => unknown }) => {
      if (snap.exists()) {
        const data = snap.data() as Record<string, unknown>;
        setJob({ ...(data as unknown as RenderJobRecord), id: snap.id, brandId, uid: targetUid });
        if (data.aspectRatio === '16:9' || data.aspectRatio === '1:1' || data.aspectRatio === '9:16') {
          setAspectRatio(data.aspectRatio);
        }

        const rawScenes =
          (data.scenes as EditableScene[]) ||
          (data.plannedScenes as EditableScene[]) ||
          [];
        if (rawScenes.length > 0) {
          setScenes(rawScenes);
        } else if (data.planId || data.plannedJobId) {
          const pid = String(data.planId || data.plannedJobId);
          const planSnap = await getDoc(doc(db, 'users', targetUid, 'brands', brandId, 'plans', pid)).catch(() => null);
          if (planSnap?.exists()) {
            const pData = planSnap.data() as Record<string, unknown>;
            const pScenes = (pData.scenes as EditableScene[]) || (pData.blocks as EditableScene[]) || [];
            if (pScenes.length > 0) setScenes(pScenes);
          }
        }
      }
      setLoading(false);
    });

    const unsubLogs = subscribeJobLogs(targetUid, brandId, jobId, setLogs);
    return () => {
      unsubJob();
      unsubLogs();
    };
  }, [targetUid, brandId, jobId]);

  const totalDurationSec = useMemo(
    () => Math.max(4, scenes.reduce((acc, s) => acc + Number(s.durationSec || 4), 0)),
    [scenes]
  );

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setPlayheadSec((prev) => (prev + 0.1 >= totalDurationSec ? 0 : Number((prev + 0.1).toFixed(1))));
    }, 100);
    return () => clearInterval(id);
  }, [playing, totalDurationSec]);

  const activeScene = scenes[selectedSceneIdx] || null;

  const updateActiveScene = (patch: Partial<EditableScene>) => {
    setScenes((prev) =>
      prev.map((s, idx) => (idx === selectedSceneIdx ? { ...s, ...patch } : s))
    );
  };

  const handleSaveGranular = async () => {
    if (!targetUid || !brandId || !jobId) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'users', targetUid, 'brands', brandId, 'jobs', jobId), {
        scenes,
        aspectRatio,
      });
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen bg-[#050505] flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-gold-400" />
      </div>
    );
  }

  return (
    <div className="h-screen bg-[#050505] text-zinc-100 flex flex-col overflow-hidden">
      {/* Top Studio Bar */}
      <header className="h-14 shrink-0 border-b border-zinc-800 bg-[#0a0a0a] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={isAdmin ? '/admin/jobs' : '/engine'}
            className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xs font-black text-white truncate">
              {job?.title || `Editor de Trabalho (${jobId})`}
            </h1>
            <p className="text-[10px] font-mono text-gold-400">
              {job?.status || 'queued'} · {job?.progress ?? 0}% · {scenes.length} cenas
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-lg border border-zinc-800">
            {(['9:16', '16:9', '1:1'] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setAspectRatio(ratio)}
                className={`px-2 py-1 rounded text-[10px] font-bold ${
                  aspectRatio === ratio ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSaveGranular}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-400 text-black text-xs font-black disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : savedToast ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
            {savedToast ? 'Salvo!' : 'Salvar Camadas'}
          </button>
        </div>
      </header>

      {/* Main 3-Pane Studio */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[300px_1fr_300px] overflow-hidden">
        {/* Left: Inspetor Granulado da Peça */}
        <aside className="border-r border-zinc-800 bg-[#08080a] p-4 overflow-y-auto space-y-4">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-gold-400">
            <Layers className="w-3.5 h-3.5" />
            Inspetor Granulado
          </div>

          {activeScene ? (
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">Headline da Cena {selectedSceneIdx + 1}</span>
                <input
                  value={activeScene.headline || ''}
                  onChange={(e) => updateActiveScene({ headline: e.target.value })}
                  className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-2 text-xs text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">Narração (PT-BR)</span>
                <textarea
                  value={activeScene.spoken || ''}
                  onChange={(e) => updateActiveScene({ spoken: e.target.value })}
                  rows={3}
                  className="w-full rounded-lg bg-zinc-950 border border-zinc-800 p-2.5 text-xs text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">Efeito Visual (effectId)</span>
                <input
                  value={activeScene.effectId || ''}
                  onChange={(e) => updateActiveScene({ effectId: e.target.value })}
                  className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-2 text-xs font-mono text-gold-300"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-400">SFX da Cena (sfxAssetId)</span>
                <input
                  value={activeScene.sfxAssetId || ''}
                  onChange={(e) => updateActiveScene({ sfxAssetId: e.target.value })}
                  placeholder="Ex.: whoosh_impact_ogg"
                  className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-2 text-xs font-mono text-emerald-300"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">Cor Destaque</span>
                  <input
                    type="color"
                    value={activeScene.accentColor || '#D4AF37'}
                    onChange={(e) => updateActiveScene({ accentColor: e.target.value })}
                    className="w-full h-9 rounded-lg bg-zinc-950 border border-zinc-800 p-1 cursor-pointer"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">Duração (s)</span>
                  <input
                    type="number"
                    step="0.2"
                    value={activeScene.durationSec || 4}
                    onChange={(e) => updateActiveScene({ durationSec: Number(e.target.value) })}
                    className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-2 text-xs text-white"
                  />
                </label>
              </div>
            </div>
          ) : (
            <p className="text-xs text-zinc-500">
              Aguardando etapas do trabalho preencherem as cenas na timeline...
            </p>
          )}
        </aside>

        {/* Center: Palco de Prévia ao Vivo */}
        <section className="flex flex-col items-center justify-center bg-[#050505] p-6 relative overflow-hidden">
          <div
            className={`rounded-2xl border border-zinc-800 bg-gradient-to-b from-zinc-950 to-black shadow-2xl flex flex-col items-center justify-center p-6 text-center transition-all ${
              aspectRatio === '9:16'
                ? 'w-[250px] aspect-[9/16]'
                : aspectRatio === '16:9'
                  ? 'w-full max-w-[540px] aspect-video'
                  : 'w-[340px] aspect-square'
            }`}
          >
            {job?.outputUrl ? (
              <video src={job.outputUrl} controls className="w-full h-full object-cover rounded-xl" />
            ) : activeScene ? (
              <div className="space-y-3">
                <span
                  className="inline-block text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border"
                  style={{
                    color: activeScene.accentColor || '#D4AF37',
                    borderColor: activeScene.accentColor || '#D4AF37',
                  }}
                >
                  CENA {selectedSceneIdx + 1} · {activeScene.effectId || 'efeito'}
                </span>
                <h2 className="text-lg font-black text-white leading-tight">
                  {activeScene.headline || 'Headline da Cena'}
                </h2>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {activeScene.spoken || 'Narração sincronizada aparecerá aqui.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2 text-zinc-500">
                <Film className="w-8 h-8 mx-auto text-gold-500/50" />
                <p className="text-xs">Prévia ao vivo da montagem granulada</p>
              </div>
            )}
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="p-2.5 rounded-full bg-gold-500 hover:bg-gold-400 text-black shadow-lg"
            >
              {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
            </button>
            <span className="text-xs font-mono text-zinc-300">
              {playheadSec.toFixed(1)}s / {totalDurationSec.toFixed(1)}s
            </span>
          </div>
        </section>

        {/* Right: Container de Logs ao Vivo */}
        <aside className="border-l border-zinc-800 bg-[#08080a] p-4 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between pb-2.5 border-b border-zinc-800 shrink-0">
            <span className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-gold-400">
              <Terminal className="w-3.5 h-3.5" />
              Logs ao Vivo ({logs.length})
            </span>
          </div>
          <div className="flex-1 overflow-y-auto space-y-1.5 pt-2.5 font-mono text-[11px]">
            {logs.map((log) => (
              <button
                key={log.id}
                type="button"
                onClick={() => setSelectedLog(log)}
                className="w-full text-left p-2 rounded-lg bg-zinc-950 hover:bg-zinc-900 border border-zinc-800/80 transition-colors"
              >
                <span className="text-gold-400 font-bold mr-1.5">[{log.level}]</span>
                <span className="text-zinc-300 line-clamp-2">{log.message}</span>
              </button>
            ))}
            {logs.length === 0 && (
              <p className="text-zinc-500 text-xs">Nenhum log recebido ainda.</p>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom: Super Timeline Multi-Trilhas (CapCut / Clipchamp Style) */}
      <div className="h-52 shrink-0 border-t border-zinc-800 bg-[#0a0a0a] p-3 flex flex-col gap-2 overflow-y-auto">
        <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
          <span className="font-bold text-gold-400">SUPER TIMELINE GRANULADA</span>
          <span>Clique em qualquer bloco para editar no Inspetor</span>
        </div>

        {/* Track 1: Cenas & Efeitos */}
        <div className="flex items-center gap-2">
          <span className="w-24 shrink-0 text-[10px] font-bold text-zinc-400 flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-gold-400" /> Cenas ({scenes.length})
          </span>
          <div className="flex-1 flex gap-1.5 overflow-x-auto pb-1">
            {scenes.map((s, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedSceneIdx(idx)}
                className={`min-w-[110px] px-2.5 py-2 rounded-lg border text-left transition-all ${
                  selectedSceneIdx === idx
                    ? 'bg-gold-500/20 border-gold-400 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-zinc-700'
                }`}
              >
                <p className="text-[10px] font-bold truncate">#{idx + 1} {s.headline || s.effectId || 'Cena'}</p>
                <p className="text-[9px] font-mono text-zinc-500">{s.durationSec || 4}s</p>
              </button>
            ))}
          </div>
        </div>

        {/* Track 2: Narração (TTS) */}
        <div className="flex items-center gap-2">
          <span className="w-24 shrink-0 text-[10px] font-bold text-zinc-400 flex items-center gap-1">
            <Volume2 className="w-3 h-3 text-emerald-400" /> Narração
          </span>
          <div className="flex-1 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-3 flex items-center text-[10px] font-mono text-emerald-300">
            Faixa Contínua PT-BR · Narrativa-Primeiro ({totalDurationSec.toFixed(1)}s)
          </div>
        </div>

        {/* Track 3: Trilha BGM & SFX */}
        <div className="flex items-center gap-2">
          <span className="w-24 shrink-0 text-[10px] font-bold text-zinc-400 flex items-center gap-1">
            <Music className="w-3 h-3 text-sky-400" /> BGM & SFX
          </span>
          <div className="flex-1 h-7 rounded-lg bg-sky-500/10 border border-sky-500/30 px-3 flex items-center text-[10px] font-mono text-sky-300">
            Trilha (-14 LUFS) + SFX Sincronizados por cena
          </div>
        </div>
      </div>

      {/* Modal de Detalhes do Log */}
      {selectedLog && (
        <div className="fixed inset-0 !mt-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#0a0a0a] border border-zinc-800 p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <span className="text-xs font-bold text-gold-400">Detalhes do Log [{selectedLog.level}]</span>
              <button type="button" onClick={() => setSelectedLog(null)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-200 whitespace-pre-wrap font-mono">{selectedLog.message}</p>
          </div>
        </div>
      )}
    </div>
  );
}
