'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Loader2,
  Sparkles,
  Zap,
} from 'lucide-react';

export interface LiveP0MicroItem {
  id: string;
  code: string;
  agentCode: string;
  label: string;
  status: 'pending' | 'running' | 'done';
  detail?: string;
  startedAtMs?: number;
  finishedAtMs?: number;
}

export interface LiveP1MicroItem {
  microIndex: number;
  microTotal: number;
  waveIndex: number;
  agentCode: string;
  agentDisplayName: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'fallback' | 'skipped_user_locked';
  startedAtMs?: number;
  finishedAtMs?: number;
}

export interface LiveP2BatchItem {
  batchIndex: number;
  batchTotal: number;
  sceneRange: string;
  status: 'queued' | 'running' | 'done';
  startedAtMs?: number;
  finishedAtMs?: number;
}

export interface LiveProcessLogLine {
  id: string;
  time: string;
  level: 'info' | 'success' | 'error';
  message: string;
}

interface PlanLiveProgressQueueProps {
  title: string;
  subtitle?: string;
  startedAtMs: number;
  p0Items: LiveP0MicroItem[];
  p1Items: LiveP1MicroItem[];
  p2Items: LiveP2BatchItem[];
  logs: LiveProcessLogLine[];
  errorMessage?: string | null;
}

const AGENT_DOT: Record<string, string> = {
  Vex: '#FDE68A',
  Nyx: '#F472B6',
  Lyra: '#D4AF37',
  Prism: '#C084FC',
  Atlas: '#60A5FA',
  Kael: '#34D399',
  Sonic: '#38BDF8',
  Nova: '#FBBF24',
  Aegis: '#FB923C',
  Soren: '#93C5FD',
};

function fmtClock(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '00:00.0';
  const totalSec = ms / 1000;
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  const d = Math.floor((ms % 1000) / 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

function fmtSec(startMs?: number, endMs?: number, nowMs?: number): string {
  if (!startMs) return '—';
  const diff = Math.max(0, (endMs || nowMs || startMs) - startMs);
  if (diff < 1000) return `${Math.round(diff)}ms`;
  return `${(diff / 1000).toFixed(1)}s`;
}

export function PlanLiveProgressQueue({
  title,
  subtitle = 'Executando micro-trabalhos de planejamento em paralelo na nuvem.',
  startedAtMs,
  p0Items,
  p1Items,
  p2Items,
  logs,
  errorMessage,
}: PlanLiveProgressQueueProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [logsExpanded, setLogsExpanded] = useState<boolean>(false);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 120);
    return () => clearInterval(id);
  }, []);

  const stats = useMemo(() => {
    const p0Total = Math.max(p0Items.length, 4);
    const p0Done = p0Items.filter((i) => i.status === 'done').length;
    const p1Total = p1Items.length > 0 ? p1Items[0].microTotal || p1Items.length : 8;
    const p1Done = p1Items.filter(
      (i) => i.status === 'done' || i.status === 'fallback' || i.status === 'skipped_user_locked'
    ).length;
    const p1Skipped = p1Items.filter((i) => i.status === 'skipped_user_locked').length;
    const p2Total = p2Items.length;
    const p2Done = p2Items.filter((i) => i.status === 'done').length;
    const total = p0Total + p1Total + p2Total;
    const done = p0Done + p1Done + p2Done;
    const pct = total > 0 ? Math.min(99, Math.round((done / total) * 100)) : 5;
    return { p0Total, p0Done, p1Total, p1Done, p1Skipped, p2Total, p2Done, total, done, pct };
  }, [p0Items, p1Items, p2Items]);

  return (
    <section className="rounded-2xl bg-[#0a0a0c] border border-gold-500/45 shadow-2xl overflow-hidden space-y-4 p-5">
      {/* Cabeçalho + Cronômetro */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-zinc-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gold-500/15 border border-gold-500/40 flex items-center justify-center text-gold-400 shrink-0">
            {errorMessage ? (
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            ) : (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-white truncate">{title}</h3>
            <p className="text-[11px] text-zinc-400 truncate">{subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 shrink-0">
          <Clock className="w-3.5 h-3.5 text-gold-400" />
          <span className="font-mono text-base font-black tabular-nums text-gold-400">
            {fmtClock(Math.max(0, nowMs - startedAtMs))}
          </span>
        </div>
      </div>

      {/* Barra de progresso global */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-zinc-300 font-bold">
            {stats.done} / {stats.total} micro-trabalhos concluídos
          </span>
          <div className="flex items-center gap-2">
            {stats.p1Skipped > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold">
                <Zap className="w-3 h-3" />
                {stats.p1Skipped} pulado(s) em 0ms
              </span>
            )}
            <span className="text-gold-300 font-black">{stats.pct}%</span>
          </div>
        </div>
        <div className="h-2 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#D4AF37] via-[#F5B800] to-emerald-400 transition-all duration-300"
            style={{ width: `${stats.pct}%` }}
          />
        </div>
      </div>

      {errorMessage && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/50 text-xs text-rose-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Etapa P0: Pré-voo Paralelo */}
      {p0Items.length > 0 && (
        <div className="rounded-xl bg-[#0e0f14] border border-zinc-800/90 overflow-hidden">
          <div className="px-3.5 py-2 bg-zinc-900/70 border-b border-zinc-800/80 flex items-center justify-between text-[11px]">
            <span className="font-black text-gold-300 uppercase tracking-wider">
              Etapa P0 · Pré-voo Atômico (Paralelo)
            </span>
            <span className="font-mono text-zinc-400">
              {stats.p0Done}/{p0Items.length}
            </span>
          </div>
          <div className="divide-y divide-zinc-800/60">
            {p0Items.map((it) => (
              <div
                key={it.id}
                className={`px-3.5 py-2 grid grid-cols-[44px_76px_1fr_64px_56px] gap-2 items-center text-[11px] ${
                  it.status === 'running' ? 'bg-gold-500/[0.07]' : ''
                }`}
              >
                <span className="font-mono font-bold text-zinc-400">{it.code}</span>
                <span className="inline-flex items-center gap-1.5 font-bold text-zinc-200 truncate">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: AGENT_DOT[it.agentCode] || '#A1A1AA' }}
                  />
                  {it.agentCode}
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-zinc-100 truncate">{it.label}</div>
                  {it.detail && <div className="text-[10px] text-zinc-400 truncate">{it.detail}</div>}
                </div>
                <div className="text-center">
                  {it.status === 'done' ? (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-mono text-[9.5px] font-black">
                      OK
                    </span>
                  ) : it.status === 'running' ? (
                    <span className="px-1.5 py-0.5 rounded bg-gold-500/15 border border-gold-400/50 text-gold-300 font-mono text-[9.5px] font-black animate-pulse">
                      ATIVO
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-500 font-mono text-[9.5px]">
                      FILA
                    </span>
                  )}
                </div>
                <span className="font-mono text-[10.5px] text-right tabular-nums text-zinc-300">
                  {it.status === 'pending' ? '—' : fmtSec(it.startedAtMs, it.finishedAtMs, nowMs)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Etapa P1: 8 Especialistas (com destaque verde para 0ms Pré-definido) */}
      {p1Items.length > 0 && (
        <div className="rounded-xl bg-[#0e0f14] border border-zinc-800/90 overflow-hidden">
          <div className="px-3.5 py-2 bg-zinc-900/70 border-b border-zinc-800/80 flex items-center justify-between text-[11px]">
            <span className="font-black text-gold-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Etapa P1 · 8 Especialistas (4 Ondas)
            </span>
            <span className="font-mono text-zinc-400">
              {stats.p1Done}/{stats.p1Total}
            </span>
          </div>
          <div className="divide-y divide-zinc-800/60">
            {p1Items.map((m) => (
              <div
                key={`${m.microIndex}-${m.label}`}
                className={`px-3.5 py-2 grid grid-cols-[44px_76px_1fr_92px_52px] gap-2 items-center text-[11px] ${
                  m.status === 'running'
                    ? 'bg-gold-500/[0.08]'
                    : m.status === 'skipped_user_locked'
                      ? 'bg-emerald-500/[0.05]'
                      : ''
                }`}
              >
                <span className="font-mono font-bold text-zinc-400">P1.{m.microIndex}</span>
                <span className="inline-flex items-center gap-1.5 font-bold text-zinc-200 truncate">
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: AGENT_DOT[m.agentCode] || '#A1A1AA' }}
                  />
                  {m.agentCode}
                </span>
                <span className="font-semibold text-zinc-100 truncate" title={m.label}>
                  {m.label}
                </span>
                <div className="text-center">
                  {m.status === 'skipped_user_locked' ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 font-mono text-[9px] font-black">
                      <Zap className="w-2.5 h-2.5" />
                      0ms TRAVADO
                    </span>
                  ) : m.status === 'done' ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-mono text-[9.5px] font-black">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      OK
                    </span>
                  ) : m.status === 'fallback' ? (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300 font-mono text-[9.5px] font-black">
                      FALLBACK
                    </span>
                  ) : m.status === 'running' ? (
                    <span className="px-1.5 py-0.5 rounded bg-gold-500/15 border border-gold-400/50 text-gold-300 font-mono text-[9.5px] font-black animate-pulse">
                      RODANDO
                    </span>
                  ) : (
                    <span className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-500 font-mono text-[9.5px]">
                      FILA
                    </span>
                  )}
                </div>
                <span className="font-mono text-[10.5px] text-right tabular-nums text-zinc-300">
                  {m.status === 'skipped_user_locked'
                    ? '0ms'
                    : m.status === 'pending'
                      ? '—'
                      : fmtSec(m.startedAtMs, m.finishedAtMs, nowMs)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Etapa P2: Plano de Cenas (1 cena/lote · Atlas) */}
      {p2Items.length > 0 && (
        <div className="rounded-xl bg-[#0e0f14] border border-zinc-800/90 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-black text-gold-300 uppercase tracking-wider">
              Etapa P2 · Atlas (1 Cena por Lote)
            </span>
            <span className="font-mono text-zinc-400">
              {stats.p2Done}/{p2Items.length} cenas
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {p2Items.map((b) => (
              <span
                key={b.batchIndex}
                className={`px-2 py-1 rounded-lg border font-mono text-[10px] font-bold transition ${
                  b.status === 'done'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : b.status === 'running'
                      ? 'bg-gold-500/15 border-gold-400/50 text-gold-200 animate-pulse'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                }`}
              >
                Cena {b.batchIndex} ·{' '}
                {b.status === 'done'
                  ? fmtSec(b.startedAtMs, b.finishedAtMs, nowMs)
                  : b.status === 'running'
                    ? '...'
                    : 'fila'}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Logs Técnicos Recolhíveis */}
      <div className="rounded-xl bg-[#050507] border border-zinc-800/80 overflow-hidden">
        <button
          type="button"
          onClick={() => setLogsExpanded((v) => !v)}
          className="w-full px-3.5 py-2 flex items-center justify-between text-[11px] font-bold text-zinc-400 hover:text-zinc-200 transition"
        >
          <span className="flex items-center gap-1.5">
            {logsExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            Log detalhado em tempo real ({logs.length} eventos)
          </span>
          <span className="font-mono text-[10px] text-zinc-500">NDJSON</span>
        </button>
        {logsExpanded && (
          <div className="px-3.5 pb-3 max-h-56 overflow-y-auto space-y-1 font-mono text-[10.5px] border-t border-zinc-800/70 pt-2">
            {logs.map((l) => (
              <div key={l.id} className="flex items-start gap-2">
                <span className="text-zinc-600 shrink-0">[{l.time}]</span>
                <span
                  className={
                    l.level === 'error'
                      ? 'text-rose-300'
                      : l.level === 'success'
                        ? 'text-emerald-300'
                        : 'text-zinc-300'
                  }
                >
                  {l.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
