'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Film,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { getPlannedJobById } from '@/lib/planning-db';

interface GenerationLogEntry {
  seq?: number;
  stage?: string;
  atIso?: string;
  elapsedSec?: number;
  message?: string;
}

export default function PlanGenerationLogView({ scope = 'user' }: { scope?: 'user' | 'admin' }) {
  const isAdmin = scope === 'admin';
  const { user } = useAuth();
  const params = useParams();
  const searchParams = useSearchParams();
  const planId = String(params?.planId || '');
  const brandId = searchParams.get('brand') || '';

  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!planId || !user?.uid || !brandId) {
      setLoading(false);
      return;
    }
    getPlannedJobById(user.uid, brandId, planId)
      .then((doc) => {
        setPlan((doc as unknown as Record<string, unknown>) || null);
      })
      .finally(() => setLoading(false));
  }, [planId, user?.uid, brandId]);

  const editorHref = `${isAdmin ? '/admin/create' : '/create'}/${encodeURIComponent(planId)}${brandId ? `?brand=${encodeURIComponent(brandId)}` : ''}`;
  const backHref = isAdmin ? '/admin/planning' : '/planning';
  const logs: GenerationLogEntry[] = Array.isArray(plan?.generationLogs)
    ? (plan.generationLogs as GenerationLogEntry[])
        .map((entry, idx) => ({ entry, idx }))
        .sort((a, b) => (a.entry.seq ?? a.idx) - (b.entry.seq ?? b.idx))
        .map((item) => item.entry)
    : [];
  const scenesCount = Array.isArray(plan?.beats)
    ? plan.beats.length
    : Array.isArray(plan?.scenes)
      ? plan.scenes.length
      : 0;

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={backHref}
            className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-white transition shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-white flex items-center gap-2 truncate">
              <FileText className="w-5 h-5 text-gold-400 shrink-0" />
              <span className="truncate">
                Log de Geração · {String(plan?.title || 'Planejamento')}
              </span>
            </h1>
            <p className="text-xs text-zinc-400">
              ID: <span className="font-mono text-zinc-300">{planId}</span>
              {brandId ? ` · Marca: ${brandId}` : ''}
            </p>
          </div>
        </div>

        <Link
          href={editorHref}
          className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 text-black text-xs font-black inline-flex items-center gap-1.5 transition"
        >
          <span>Abrir no Editor</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-zinc-400 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-gold-400" />
          <span>Carregando log de geração...</span>
        </div>
      ) : !plan ? (
        <div className="p-10 rounded-2xl bg-[#0a0a0c] border border-zinc-800 text-center text-xs text-zinc-400">
          Planejamento não encontrado ou marca não informada na URL.
        </div>
      ) : (
        <>
          {/* Métricas Resumo */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-[#0a0a0c] border border-zinc-800">
              <span className="text-[10px] font-bold uppercase text-zinc-500 block">Status</span>
              <span className="text-sm font-black text-emerald-400 flex items-center gap-1.5 mt-1">
                <CheckCircle2 className="w-4 h-4" />
                {String(plan.status || 'ready')}
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0a0a0c] border border-zinc-800">
              <span className="text-[10px] font-bold uppercase text-zinc-500 block">Cenas Geradas</span>
              <span className="text-sm font-black text-white flex items-center gap-1.5 mt-1">
                <Film className="w-4 h-4 text-gold-400" />
                {scenesCount} cena(s)
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0a0a0c] border border-zinc-800">
              <span className="text-[10px] font-bold uppercase text-zinc-500 block">Estilo Travado</span>
              <span className="text-sm font-black text-white flex items-center gap-1.5 mt-1 truncate">
                <Sparkles className="w-4 h-4 text-gold-400 shrink-0" />
                <span className="truncate">{String(plan.styleId || '—')}</span>
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-[#0a0a0c] border border-zinc-800">
              <span className="text-[10px] font-bold uppercase text-zinc-500 block">Eventos Registrados</span>
              <span className="text-sm font-black text-white flex items-center gap-1.5 mt-1">
                <Clock className="w-4 h-4 text-gold-400" />
                {logs.length} etapa(s)
              </span>
            </div>
          </div>

          {/* Linha do Tempo Completa */}
          <div className="rounded-2xl bg-[#0a0a0c] border border-zinc-800 p-5 space-y-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-gold-400">
              Linha do Tempo da Geração
            </h2>
            {logs.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">
                Nenhum evento de log registrado para este planejamento ainda.
              </p>
            ) : (
              <div className="space-y-2.5">
                {logs.map((entry, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/90 flex items-start gap-3"
                  >
                    <span className="px-2 py-0.5 rounded-md bg-gold-500/15 border border-gold-500/30 text-[11px] font-mono font-bold text-gold-300 shrink-0">
                      +{entry.elapsedSec ?? 0}s
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-zinc-200 leading-relaxed">{entry.message}</p>
                      {entry.atIso && (
                        <p className="text-[10px] font-mono text-zinc-500 mt-0.5">
                          {new Date(entry.atIso).toLocaleString('pt-BR')}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
