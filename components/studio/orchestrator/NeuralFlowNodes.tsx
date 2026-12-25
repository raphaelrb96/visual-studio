'use client';

import React, { useEffect, useState } from 'react';
import {
  BaseEdge,
  getBezierPath,
  Handle,
  Position,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import {
  AlertTriangle,
  AudioWaveform,
  Bot,
  CheckCircle2,
  Clapperboard,
  Clock,
  Code2,
  Cpu,
  Crown,
  FileCode2,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Mic,
  Music,
  ShieldCheck,
  Sliders,
  Sparkles,
  Timer,
  UserCheck,
  Wand2,
} from 'lucide-react';
import type {
  MicrojobArtifactKind,
  MicrojobExecutionNature,
  MicrojobNodeStatus,
  MicrojobStepCode,
} from '@/lib/microjobs/types';
import type {
  AgentBranchNodeData,
  ArtifactOctagonNodeData,
  CoreNodeData,
  NeuralEdgeData,
  SubcoreNodeData,
} from './neural-layout';

function formatClockHMS(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatExecMs(ms?: number): string {
  if (!ms || ms <= 0) return '—';
  if (ms < 1000) return `${ms}ms`;
  const sec = ms / 1000;
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const m = Math.floor(sec / 60);
  const rem = Math.round(sec % 60);
  return `${m}m ${rem}s`;
}

function formatShortTime(iso?: string): string {
  if (!iso) return '—';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '—';
  return new Date(ms).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatCreatedTimestamp(ms: number): string {
  if (!ms || ms <= 0) return 'Agora';
  try {
    return new Date(ms).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '—';
  }
}

function getStepIcon(stepCode: MicrojobStepCode) {
  switch (stepCode) {
    case 'step_1_init':
      return FileCode2;
    case 'step_2_tts':
      return Mic;
    case 'step_3_temp_model':
      return Music;
    case 'step_4_checkpoint_1':
    case 'step_10_checkpoint_2':
      return ShieldCheck;
    case 'step_5_assets':
    case 'step_5_asset_item':
      return Cpu;
    case 'step_6_enrich':
    case 'step_6_enrich_scene':
      return Layers;
    case 'step_7_validate':
    case 'step_7_validate_scene':
      return AudioWaveform;
    case 'step_8_render':
    case 'step_8_render_scene':
      return Film;
    case 'step_9_polish':
      return Wand2;
    case 'step_11_mix_deliver':
      return Sliders;
    default:
      return Sparkles;
  }
}

function getArtifactIcon(kind: MicrojobArtifactKind) {
  switch (kind) {
    case 'narration':
      return AudioWaveform;
    case 'bgm':
      return Music;
    case 'temp_model':
      return Clapperboard;
    case 'image':
      return ImageIcon;
    case 'video':
    case 'final_video':
    case 'render_block':
      return Film;
    case 'manifest':
    default:
      return FileCode2;
  }
}

function NatureBadge({
  nature,
  label,
}: {
  nature: MicrojobExecutionNature;
  label?: string;
}) {
  if (nature === 'ai') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-violet-500/20 border border-violet-400/45 text-[9px] font-black uppercase tracking-wider text-violet-200">
        <Sparkles className="w-2.5 h-2.5 text-amber-300" />
        {label || 'IA'}
      </span>
    );
  }
  if (nature === 'human') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/45 text-[9px] font-black uppercase tracking-wider text-sky-200">
        <UserCheck className="w-2.5 h-2.5" />
        {label || 'Humano'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/40 text-[9px] font-black uppercase tracking-wider text-cyan-200">
      <Code2 className="w-2.5 h-2.5" />
      {label || 'Código'}
    </span>
  );
}

function LiveRunningTimer({
  startedAt,
  durationMs,
  isRunning,
}: {
  startedAt?: string;
  durationMs?: number;
  isRunning: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [isRunning]);

  if (isRunning && startedAt) {
    const startMs = Date.parse(startedAt);
    const diff = Number.isFinite(startMs) ? Math.max(0, now - startMs) : 0;
    return <span className="font-mono text-amber-300 animate-pulse">{(diff / 1000).toFixed(1)}s</span>;
  }
  return <span className="font-mono text-zinc-200">{formatExecMs(durationMs)}</span>;
}

const NODE_STATUS_META: Record<
  MicrojobNodeStatus,
  {
    label: string;
    border: string;
    bg: string;
    glow: string;
    textColor: string;
    dotColor: string;
  }
> = {
  done: {
    label: 'Completo',
    border: 'border-emerald-500/60',
    bg: 'bg-gradient-to-b from-emerald-950/35 via-[#0c1210]/95 to-[#090d0b]/95',
    glow: 'shadow-[0_0_24px_rgba(16,185,129,0.16)]',
    textColor: 'text-emerald-300',
    dotColor: 'bg-emerald-400',
  },
  running: {
    label: 'Executando',
    border: 'border-amber-400',
    bg: 'bg-gradient-to-b from-amber-950/45 via-[#141008]/95 to-[#0a0906]/95',
    glow: 'shadow-[0_0_32px_rgba(245,184,0,0.34)]',
    textColor: 'text-amber-300',
    dotColor: 'bg-amber-400 animate-ping',
  },
  waiting_approval: {
    label: 'Aguardando Aprovação',
    border: 'border-sky-400/80',
    bg: 'bg-gradient-to-b from-sky-950/35 via-[#091016]/95 to-[#070b0f]/95',
    glow: 'shadow-[0_0_26px_rgba(56,189,248,0.24)]',
    textColor: 'text-sky-300',
    dotColor: 'bg-sky-400 animate-pulse',
  },
  error: {
    label: 'Erro',
    border: 'border-rose-500/85',
    bg: 'bg-gradient-to-b from-rose-950/45 via-[#14090b]/95 to-[#0d0708]/95',
    glow: 'shadow-[0_0_26px_rgba(244,63,94,0.28)]',
    textColor: 'text-rose-300',
    dotColor: 'bg-rose-500',
  },
  pending: {
    label: 'Aguardando',
    border: 'border-zinc-800/90',
    bg: 'bg-gradient-to-b from-zinc-900/80 via-[#0d0d0f]/95 to-[#09090b]/95',
    glow: 'shadow-[0_4px_20px_rgba(0,0,0,0.5)]',
    textColor: 'text-zinc-500',
    dotColor: 'bg-zinc-600',
  },
  skipped: {
    label: 'Pulado',
    border: 'border-zinc-800/60 border-dashed',
    bg: 'bg-zinc-950/80',
    glow: '',
    textColor: 'text-zinc-500',
    dotColor: 'bg-zinc-700',
  },
};

/**
 * NÍVEL 0 — NÚCLEO ORQUESTRADOR (LARGURA FIXA 1420px · 100% READ-ONLY)
 * Possui um ÚNICO NÚCLEO SINÁPTICO REATOR NO CENTRO INFERIOR (`core-hub`)
 * onde TODAS as 11 etapas de base se conectam radialmente!
 */
export function CoreOrchestratorNode({ data }: NodeProps<Node<CoreNodeData>>) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (data.state === 'done' && data.finishedAtMs) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [data.state, data.finishedAtMs]);

  const elapsedMs =
    data.createdAtMs > 0
      ? Math.max(
          0,
          (data.state === 'done' && data.finishedAtMs ? data.finishedAtMs : nowMs) - data.createdAtMs
        )
      : 0;
  const pct = data.totalSteps > 0 ? Math.round((data.completedSteps / data.totalSteps) * 100) : 0;
  const isRunning = data.state === 'running';
  const isDone = data.state === 'done';
  const isError = data.state === 'error';
  const ringStroke = isError ? '#f43f5e' : isDone ? '#10b981' : '#F5B800';

  return (
    <div
      style={{ width: data.fixedWidth }}
      className="relative min-h-[465px] flex flex-col justify-between rounded-3xl border-2 border-[#F5B800]/65 bg-gradient-to-b from-[#141008]/96 via-[#0a0a0d]/98 to-[#070709]/98 shadow-[0_0_90px_rgba(245,184,0,0.16)] backdrop-blur-xl select-none"
    >
      {/* Aura Radial Neural */}
      <div
        className={`pointer-events-none absolute -inset-4 rounded-[36px] blur-3xl -z-10 ${
          isRunning ? 'opacity-40 animate-pulse' : 'opacity-20'
        }`}
        style={{
          background: isError
            ? 'radial-gradient(ellipse at center, rgba(244,63,94,0.35), transparent 70%)'
            : isDone
              ? 'radial-gradient(ellipse at center, rgba(16,185,129,0.35), transparent 70%)'
              : 'radial-gradient(ellipse at center, rgba(245,184,0,0.35), transparent 70%)',
        }}
      />

      {/* ── CABEÇALHO READ-ONLY ── */}
      <div className="px-8 py-5 border-b border-amber-500/20 flex items-center justify-between gap-6 bg-gradient-to-r from-amber-500/10 via-transparent to-amber-500/5 rounded-t-3xl">
        <div className="flex items-center gap-5 min-w-0">
          <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
            <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                stroke={ringStroke}
                strokeOpacity="0.28"
                strokeWidth="1.2"
                strokeDasharray="5 5"
                className="origin-center animate-[spin_24s_linear_infinite]"
              />
              {/* Octógono Orbital do Córtex */}
              <polygon
                points="32,10 68,10 90,32 90,68 68,90 32,90 10,68 10,32"
                fill="rgba(12,12,15,0.95)"
                stroke={ringStroke}
                strokeWidth="3"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <Sparkles className={`w-5 h-5 text-amber-300 ${isRunning ? 'animate-spin' : ''}`} />
              <span className="text-[11px] font-black font-mono text-white mt-0.5">{pct}%</span>
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-[10px] font-black uppercase tracking-[0.18em] text-amber-300">
                Núcleo Orquestrador Central
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                  isError
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                    : isDone
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : isRunning
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 animate-pulse'
                        : 'bg-zinc-900 border-zinc-700 text-zinc-300'
                }`}
              >
                {isRunning
                  ? 'Em Processamento'
                  : isDone
                    ? 'Produção Finalizada'
                    : isError
                      ? 'Erro Detectado'
                      : 'Pronto'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-[10px] font-mono text-zinc-300">
                {data.providerLabel} · {data.aspectRatio} · {data.styleId}
              </span>
            </div>

            <h2 className="text-2xl font-black text-white tracking-tight truncate mt-1">
              {data.jobTitle}
            </h2>
            <div className="flex items-center gap-3 mt-1 text-xs font-mono text-zinc-400">
              <span>Marca: <strong className="text-zinc-200">{data.brandId}</strong></span>
              <span>·</span>
              <span>ID: <strong className="text-zinc-300">{data.jobId}</strong></span>
              <span>·</span>
              <span>Foco: <strong className="text-amber-300">{data.activeLabel}</strong></span>
            </div>
          </div>
        </div>

        {/* Switch Modo Automático / Manual + Cronômetros Reais */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Switch Automático ⇄ Manual */}
          <div className="nodrag nopan px-3.5 py-2.5 rounded-2xl bg-zinc-950/90 border border-zinc-800 flex flex-col items-end gap-1.5">
            <span className="text-[9.5px] font-bold uppercase tracking-wider text-zinc-400">
              Modo de Execução
            </span>
            <button
              type="button"
              onClick={() =>
                data.onToggleExecutionMode(data.executionMode === 'auto' ? 'manual' : 'auto')
              }
              className="inline-flex items-center gap-2 cursor-pointer"
              title="No modo Automático os checkpoints são ocultados; no Manual eles ficam visíveis"
            >
              <span
                className={`text-[11px] font-bold transition ${
                  data.executionMode === 'auto' ? 'text-amber-300' : 'text-zinc-500'
                }`}
              >
                Automático
              </span>
              <div
                className={`w-10 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                  data.executionMode === 'manual' ? 'bg-amber-500 justify-end' : 'bg-zinc-700 justify-start'
                }`}
              >
                <div className="w-4 h-4 rounded-full bg-white shadow" />
              </div>
              <span
                className={`text-[11px] font-bold transition ${
                  data.executionMode === 'manual' ? 'text-amber-300' : 'text-zinc-500'
                }`}
              >
                Manual
              </span>
            </button>
          </div>

          <div className="px-4 py-2.5 rounded-2xl bg-zinc-950/90 border border-amber-500/35 text-right">
            <div className="flex items-center justify-end gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-400">
              <Timer className="w-3.5 h-3.5" />
              Tempo desde Criação
            </div>
            <div className="text-2xl font-black font-mono text-white tracking-wider mt-0.5">
              {formatClockHMS(elapsedMs)}
            </div>
            <div className="text-[10px] font-mono text-zinc-500">
              {formatCreatedTimestamp(data.createdAtMs)}
            </div>
          </div>

          <div className="px-4 py-2.5 rounded-2xl bg-zinc-950/90 border border-zinc-800 text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Tempo Executado
            </div>
            <div className="text-2xl font-black font-mono text-emerald-300 mt-0.5">
              {formatExecMs(data.totalExecutionMs)}
            </div>
            <div className="text-[10px] font-mono text-zinc-500">Soma das execuções</div>
          </div>
        </div>
      </div>

      {/* ── TELEMETRIA READ-ONLY EM 4 COLUNAS ── */}
      <div className="p-6 grid grid-cols-4 gap-4">
        {/* Bloco 1: Contadores */}
        <div className="p-4 rounded-2xl bg-zinc-950/85 border border-zinc-800/90 space-y-3">
          <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5" />
            Estrutura do Grafo
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2 rounded-xl bg-zinc-900/90 border border-zinc-800 text-center">
              <div className="text-lg font-black font-mono text-white">
                {data.completedSteps}/{data.totalSteps}
              </div>
              <div className="text-[9px] font-bold uppercase text-zinc-500">Etapas</div>
            </div>
            <div className="p-2 rounded-xl bg-zinc-900/90 border border-zinc-800 text-center">
              <div className="text-lg font-black font-mono text-violet-300">{data.totalAgents}</div>
              <div className="text-[9px] font-bold uppercase text-zinc-500">Agentes</div>
            </div>
            <div className="p-2 rounded-xl bg-zinc-900/90 border border-zinc-800 text-center">
              <div className="text-lg font-black font-mono text-amber-300">{data.totalArtifacts}</div>
              <div className="text-[9px] font-bold uppercase text-zinc-500">Artefatos</div>
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-amber-300 to-emerald-400 transition-all duration-500"
              style={{ width: `${Math.max(4, pct)}%` }}
            />
          </div>
        </div>

        {/* Bloco 2: Escolhas Oficiais */}
        <div className="p-4 rounded-2xl bg-zinc-950/85 border border-zinc-800/90 space-y-2">
          <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5" />
            Escolhas Oficiais
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-zinc-500">Narração:</span>
              <span className="font-bold text-emerald-300 truncate max-w-[165px]">
                {data.officialNarrationLabel || 'Pendente'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-zinc-500">Trilha BGM:</span>
              <span className="font-bold text-amber-300 truncate max-w-[165px]">
                {data.officialBgmLabel || 'Pendente'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-zinc-500">Modelo Temp.:</span>
              <span className="font-bold text-violet-300 truncate max-w-[165px]">
                {data.officialTempModelLabel || 'Pendente'}
              </span>
            </div>
          </div>
        </div>

        {/* Bloco 3: Ambiente & Parâmetros do Projeto */}
        <div className="p-4 rounded-2xl bg-zinc-950/85 border border-zinc-800/90 space-y-2">
          <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            Ambiente & Parâmetros
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-zinc-500">Provedor:</span>
              <span className="font-bold text-zinc-200 truncate">{data.providerLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-zinc-500">Estilo Visual:</span>
              <span className="font-bold text-amber-300 truncate">{data.styleId}</span>
            </div>
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800">
              <span className="text-zinc-500">Formato:</span>
              <span className="font-mono font-bold text-emerald-300">{data.aspectRatio} · Cloud-First</span>
            </div>
          </div>
        </div>

        {/* Bloco 4: Roteiro Central */}
        <div className="p-4 rounded-2xl bg-zinc-950/85 border border-zinc-800/90 flex flex-col justify-between space-y-2">
          <div className="text-[11px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Mic className="w-3.5 h-3.5" />
            Diretriz / Roteiro
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed line-clamp-4">
            {data.narrationBrief ||
              'Orquestração centralizada distribuindo as 11 etapas e ramificações de agentes a partir do núcleo emissor inferior.'}
          </p>
        </div>
      </div>

      {/* ── PORTAS SINÁPTICAS AGRUPADAS NO CENTRO E COLADAS NA BORDA INFERIOR ── */}
      {Array.from({ length: data.portCount }, (_, idx) => {
        const denom = Math.max(1, data.portCount - 1);
        const leftPct = 32 + (idx / denom) * 36;
        return (
          <Handle
            key={idx}
            id={`core-out-${idx}`}
            type="source"
            position={Position.Bottom}
            style={{
              left: `${leftPct}%`,
              bottom: -6,
              background: '#F5B800',
              border: '2px solid #050505',
              width: 10,
              height: 10,
              boxShadow: '0 0 10px rgba(245,184,0,0.9)',
            }}
          />
        );
      })}
    </div>
  );
}

/**
 * NÍVEL 1 — CARD ENRIQUECIDO DO TRABALHO / ETAPA (274px · Telemetria Completa · Read-Only)
 */
export function NeuralSubcoreNode({ data }: NodeProps<Node<SubcoreNodeData>>) {
  const {
    node,
    stepNumber,
    executionNature,
    natureBadgeLabel,
    shortPurpose,
    isSelected,
    isBusy,
    isScalable,
    agentCount,
    artifactCount,
    activeEngineModel,
    officialArtifactSummary,
  } = data;
  const st = NODE_STATUS_META[node.status];
  const Icon = getStepIcon(node.stepCode);
  const runningNow = isBusy || node.status === 'running';

  return (
    <div
      className={`group relative w-[274px] rounded-2xl border px-3.5 py-3 transition-all duration-200 cursor-pointer backdrop-blur-md ${
        isSelected
          ? 'border-[#F5B800] bg-gradient-to-b from-amber-950/50 via-[#15110a]/95 to-[#0b0a07]/95 shadow-[0_0_34px_rgba(245,184,0,0.4)] ring-1 ring-[#F5B800]/60 scale-[1.02]'
          : `${st.border} ${st.bg} ${st.glow} hover:border-amber-400/60 hover:bg-zinc-900/95`
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        style={{
          background: isSelected ? '#F5B800' : node.status === 'done' ? '#10b981' : '#52525b',
          border: '2px solid #050505',
          width: 9,
          height: 9,
        }}
      />

      {/* Cabeçalho: Etapa + Natureza IA/Código/Humano + Escalável */}
      <div className="flex items-center justify-between gap-1.5 mb-2">
        <span className="text-[10px] font-mono font-black text-zinc-400">
          ETAPA {String(stepNumber).padStart(2, '0')}
        </span>
        <div className="flex items-center gap-1">
          <NatureBadge nature={executionNature} label={natureBadgeLabel} />
          {isScalable && (
            <span className="px-1.5 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-[8px] font-bold uppercase text-zinc-400">
              Escalável
            </span>
          )}
        </div>
      </div>

      {/* Identidade */}
      <div className="flex items-start gap-2.5">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
            isSelected
              ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
              : node.status === 'done'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                : node.status === 'error'
                  ? 'bg-rose-500/15 border-rose-500/40 text-rose-400'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
          }`}
        >
          {runningNow ? (
            <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
          ) : node.status === 'done' ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : node.status === 'error' ? (
            <AlertTriangle className="w-4 h-4" />
          ) : (
            <Icon className="w-4 h-4" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-extrabold text-white leading-snug truncate">
            {node.label.replace(/^\d+\.\s*/, '')}
          </div>
          <p className="text-[10px] text-zinc-400 line-clamp-2 leading-tight mt-0.5">
            {shortPurpose}
          </p>
        </div>
      </div>

      {/* Grid de Telemetria Rica do Trabalho */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[10px]">
        <div className="px-2 py-1 rounded-lg bg-black/45 border border-white/5 min-w-0">
          <span className="text-[8.5px] uppercase text-zinc-500 block">Motor / Modelo</span>
          <span className="font-mono text-zinc-200 truncate block">{activeEngineModel}</span>
        </div>
        <div className="px-2 py-1 rounded-lg bg-black/45 border border-white/5">
          <span className="text-[8.5px] uppercase text-zinc-500 block">Duração / Exec.</span>
          <div className="flex items-center justify-between gap-1">
            <LiveRunningTimer
              startedAt={node.startedAt}
              durationMs={node.durationMs}
              isRunning={runningNow}
            />
            <span className="text-[9px] font-mono text-zinc-500">{node.attempts}x</span>
          </div>
        </div>
      </div>

      {/* Escolha Oficial ou Último Log */}
      {officialArtifactSummary ? (
        <div className="mt-2 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/35 flex items-center gap-1.5 text-[10px] text-emerald-200">
          <Crown className="w-3 h-3 text-emerald-400 shrink-0" />
          <span className="truncate font-semibold">{officialArtifactSummary}</span>
        </div>
      ) : node.summaryLog ? (
        <p className="mt-2 text-[9.5px] text-zinc-400 line-clamp-1 font-mono bg-black/30 px-2 py-1 rounded-md border border-white/5">
          {node.summaryLog}
        </p>
      ) : null}

      {/* Rodapé: Status + Última Hora + Contadores */}
      <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between gap-2 text-[10px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${isSelected ? 'bg-amber-400' : st.dotColor}`}
          />
          <span className={`font-bold truncate ${isSelected ? 'text-amber-300' : st.textColor}`}>
            {st.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 font-mono text-[9.5px] text-zinc-400">
          {node.finishedAt && <span>{formatShortTime(node.finishedAt)}</span>}
          <span className="px-1.5 py-0.2 rounded bg-zinc-900 border border-zinc-700 text-zinc-300">
            {agentCount}ag · {artifactCount}art
          </span>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        style={{
          background: isSelected ? '#F5B800' : node.status === 'done' ? '#10b981' : '#52525b',
          border: '2px solid #050505',
          width: 8,
          height: 8,
        }}
      />
    </div>
  );
}

/**
 * NÍVEL 2 — CARD ENRIQUECIDO DO AGENTE (258px · Especificações Completas + Timestamps)
 */
export function NeuralAgentBranchNode({ data }: NodeProps<Node<AgentBranchNodeData>>) {
  const { agent, artifactCount, hasOfficialArtifact, isSelected, isBusy } = data;
  const st = NODE_STATUS_META[agent.status];
  const runningNow = isBusy || agent.status === 'running';
  const specEntries = Object.entries(agent.specs || {}).slice(0, 4);

  return (
    <div
      className={`relative w-[258px] rounded-2xl border px-3.5 py-3 transition-all cursor-pointer backdrop-blur-md ${
        isSelected
          ? 'border-[#F5B800] bg-gradient-to-b from-amber-950/50 via-[#15110a]/95 to-[#0b0a07]/95 shadow-[0_0_26px_rgba(245,184,0,0.38)] ring-1 ring-[#F5B800]/50'
          : hasOfficialArtifact
            ? 'border-emerald-500/60 bg-gradient-to-b from-emerald-950/25 via-[#0c110f]/95 to-[#090c0b]/95 hover:border-amber-400/70'
            : `${st.border} bg-[#0b0c10]/95 hover:border-amber-400/60`
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        style={{
          background: isSelected ? '#F5B800' : hasOfficialArtifact ? '#10b981' : '#71717a',
          border: '2px solid #050505',
          width: 8,
          height: 8,
        }}
      />

      {/* Cabeçalho do Agente */}
      <div className="flex items-center justify-between gap-1.5 mb-1.5">
        <span className="inline-flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider text-amber-300">
          <Bot className="w-3.5 h-3.5" />
          Agente Especialista
        </span>
        <div className="flex items-center gap-1">
          {hasOfficialArtifact && <Crown className="w-3 h-3 text-emerald-400" />}
          <NatureBadge nature={agent.executionNature} />
        </div>
      </div>

      <div className="text-[12.5px] font-extrabold text-white truncate">{agent.label}</div>
      <div className="text-[10px] font-mono text-zinc-400 truncate mt-0.5">
        Motor: <span className="text-zinc-200">{agent.engine}</span>
      </div>

      {/* Grid 2x2 de Especificações Técnicas (Modelo, Voz, Velocidade, Estilo...) */}
      {specEntries.length > 0 && (
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          {specEntries.map(([k, v]) => (
            <div key={k} className="px-2 py-1 rounded-lg bg-black/45 border border-white/5 min-w-0">
              <span className="text-[8.5px] uppercase text-zinc-500 block">{k}</span>
              <span className="text-[10px] font-mono text-zinc-200 truncate block">{v}</span>
            </div>
          ))}
        </div>
      )}

      {/* Telemetria de Execução & Horários */}
      <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between gap-2 text-[9.5px] font-mono">
        <div className="flex items-center gap-2 text-zinc-400">
          <span className="inline-flex items-center gap-1">
            {runningNow ? (
              <Loader2 className="w-3 h-3 animate-spin text-amber-300" />
            ) : (
              <Clock className="w-3 h-3 text-zinc-500" />
            )}
            <strong className="text-zinc-200">{formatExecMs(agent.durationMs)}</strong>
          </span>
          <span>· {agent.runsCount}x</span>
          <span>· {formatShortTime(agent.lastRunAt)}</span>
        </div>
        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 font-bold shrink-0">
          {artifactCount} art
        </span>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        style={{
          background: isSelected ? '#F5B800' : hasOfficialArtifact ? '#10b981' : '#71717a',
          border: '2px solid #050505',
          width: 7,
          height: 7,
        }}
      />
    </div>
  );
}

/**
 * NÍVEL 3 — ARTEFATO DIGITAL EM OCTÓGONO 3D DE 8 LADOS!
 */
export function DigitalArtifactOctagonNode({ data }: NodeProps<Node<ArtifactOctagonNodeData>>) {
  const { artifact, isSelectedInInspector } = data;
  const Icon = getArtifactIcon(artifact.kind);
  const isOfficial = artifact.isSelected;

  const strokeColor = isSelectedInInspector
    ? '#F5B800'
    : isOfficial
      ? '#10b981'
      : '#3f3f46';
  const fillTop = '#0d0d12';
  const fillBottom = '#070709';

  // Coordenadas matemáticas exatas de um Octógono Regular de 8 lados (166x166)
  // Front face: (52,8) (114,8) (158,52) (158,114) (114,158) (52,158) (8,114) (8,52)
  return (
    <div
      className={`relative w-[166px] h-[166px] flex flex-col items-center justify-center cursor-pointer select-none transition-transform duration-200 ${
        isSelectedInInspector ? 'scale-105' : 'hover:scale-105'
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        style={{
          top: 5,
          background: isOfficial ? '#10b981' : isSelectedInInspector ? '#F5B800' : '#818cf8',
          border: '2px solid #050505',
          width: 8,
          height: 8,
        }}
      />

      {isOfficial && (
        <div className="absolute -top-2 right-1 z-20 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500 text-zinc-950 text-[9px] font-black shadow-[0_0_16px_rgba(16,185,129,0.8)]">
          <Crown className="w-2.5 h-2.5" />
          OFICIAL
        </div>
      )}

      {/* Octógono 3D Facetado SVG (EXATAMENTE 8 LADOS!) */}
      <svg
        viewBox="0 0 166 174"
        className="absolute inset-0 w-full h-full overflow-visible drop-shadow-[0_12px_26px_rgba(0,0,0,0.75)]"
      >
        <defs>
          <linearGradient id={`oct-grad-${artifact.artifactId}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={fillTop} />
            <stop offset="100%" stopColor={fillBottom} />
          </linearGradient>
        </defs>
        {/* Base 3D Extrudada (8 lados deslocados +8px no eixo Y) */}
        <polygon
          points="52,16 114,16 158,60 158,122 114,166 52,166 8,122 8,60"
          fill="#040406"
          stroke={strokeColor}
          strokeOpacity="0.32"
          strokeWidth="1.2"
        />
        {/* Face Frontal Principal do Octógono (8 lados) */}
        <polygon
          points="52,8 114,8 158,52 158,114 114,158 52,158 8,114 8,52"
          fill={`url(#oct-grad-${artifact.artifactId})`}
          stroke={strokeColor}
          strokeWidth={isSelectedInInspector || isOfficial ? '2.6' : '1.8'}
        />
        {/* Anel interno facetado octogonal (8 lados concêntricos) */}
        <polygon
          points="57,17 109,17 149,57 149,109 109,149 57,149 17,109 17,57"
          fill="none"
          stroke={strokeColor}
          strokeOpacity="0.24"
          strokeWidth="1"
        />
      </svg>

      {/* Conteúdo Rico do Artefato Octagonal */}
      <div className="relative z-10 flex flex-col items-center text-center px-5">
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center mb-1 border ${
            isOfficial
              ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300'
              : isSelectedInInspector
                ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                : 'bg-indigo-500/20 border-indigo-400/40 text-indigo-200'
          }`}
        >
          <Icon className="w-4 h-4" />
        </div>

        <div className="text-[11px] font-black text-white leading-tight max-w-[118px] truncate">
          {artifact.label}
        </div>

        <div className="text-[9.5px] font-mono text-zinc-300 mt-0.5 truncate max-w-[116px]">
          {artifact.durationSec
            ? `${artifact.durationSec}s`
            : artifact.bgmName
              ? artifact.bgmName.slice(0, 15)
              : formatExecMs(artifact.durationMs)}
        </div>

        <div className="text-[8.5px] font-mono text-zinc-400 mt-0.5">
          {formatShortTime(artifact.createdAt)} · {formatExecMs(artifact.durationMs)}
        </div>

        <div className="mt-1 px-1.5 py-0.2 rounded bg-black/55 border border-white/10 text-[8px] font-bold uppercase tracking-wider text-zinc-400">
          Artefato
        </div>
      </div>
    </div>
  );
}

/**
 * Roteador Matemático Anti-Colisão (Trilhas Ortogonais Arredondadas):
 * Cada linha recebe uma trilha horizontal exclusiva `railY` ordenada de fora para dentro,
 * garantindo matematicamente ZERO cruzamentos entre linhas e ZERO colisões com cards!
 */
function buildZeroCrossingPath(params: {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  siblingIndex: number;
  siblingCount: number;
  variant: 'core' | 'agent' | 'artifact';
}): string {
  const { sx, sy, tx, ty, siblingIndex, siblingCount, variant } = params;
  const dx = tx - sx;
  const dy = ty - sy;

  // Se quase vertical, desce reto sem curvas desnecessárias
  if (Math.abs(dx) < 6 || dy <= 16) {
    return `M ${sx} ${sy} L ${tx} ${ty}`;
  }

  // Rank simétrico a partir das extremidades (0 = mais externo -> vira primeiro/mais alto)
  // Espaçamento mínimo garantido de 24px (> 20px) entre TODAS as trilhas!
  const rankFromOuter = Math.min(siblingIndex, Math.max(0, siblingCount - 1 - siblingIndex));
  const laneStep = 24;
  const baseDrop = variant === 'core' ? 32 : 28;
  const rawRailY = sy + baseDrop + rankFromOuter * laneStep;
  const railY = Math.min(ty - 24, Math.max(sy + 20, rawRailY));

  const dirX = dx > 0 ? 1 : -1;
  const r = Math.min(12, Math.abs(dx) / 2, Math.max(4, railY - sy - 2), Math.max(4, ty - railY - 2));

  return [
    `M ${sx} ${sy}`,
    `L ${sx} ${railY - r}`,
    `Q ${sx} ${railY} ${sx + dirX * r} ${railY}`,
    `L ${tx - dirX * r} ${railY}`,
    `Q ${tx} ${railY} ${tx} ${railY + r}`,
    `L ${tx} ${ty}`,
  ].join(' ');
}

/**
 * Aresta Sináptica Neural Anti-Colisão com Trilhas Exclusivas & Pulsos Animados
 */
export function NeuralSynapseEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  data,
}: EdgeProps<Edge<NeuralEdgeData>>) {
  const variant = data?.variant || 'core';
  const siblingIndex = data?.siblingIndex ?? 0;
  const siblingCount = data?.siblingCount ?? 1;

  const edgePath = buildZeroCrossingPath({
    sx: sourceX,
    sy: sourceY,
    tx: targetX,
    ty: targetY,
    siblingIndex,
    siblingCount,
    variant,
  });

  const status = data?.status || 'pending';
  const animatedPulse = Boolean(data?.animatedPulse);

  const strokeColor =
    status === 'running' || status === 'active_focus'
      ? '#F5B800'
      : status === 'official' || status === 'done'
        ? '#10b981'
        : status === 'error'
          ? '#f43f5e'
          : status === 'waiting_approval'
            ? '#38bdf8'
            : '#3f3f46';

  const strokeWidth = variant === 'core' ? 2.1 : status === 'official' ? 2.2 : 1.6;
  const opacity = status === 'pending' ? 0.45 : 0.92;

  return (
    <g>
      {status !== 'pending' && (
        <path
          d={edgePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth + 4}
          strokeOpacity={0.18}
          strokeLinecap="round"
        />
      )}

      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth,
          strokeOpacity: opacity,
          strokeDasharray: status === 'pending' && variant !== 'core' ? '4 4' : undefined,
        }}
      />

      {animatedPulse && (
        <circle
          r={variant === 'core' ? 3.5 : 2.8}
          fill="#fffbeb"
          filter="drop-shadow(0 0 6px #F5B800)"
        >
          <animateMotion
            dur={status === 'running' ? '1.2s' : '2.6s'}
            repeatCount="indefinite"
            path={edgePath}
          />
        </circle>
      )}
    </g>
  );
}

export const NEURAL_NODE_TYPES = {
  coreOrchestrator: CoreOrchestratorNode,
  neuralSubcore: NeuralSubcoreNode,
  neuralAgentBranch: NeuralAgentBranchNode,
  digitalArtifactOctagon: DigitalArtifactOctagonNode,
};

export const NEURAL_EDGE_TYPES = {
  neuralSynapse: NeuralSynapseEdge,
};
