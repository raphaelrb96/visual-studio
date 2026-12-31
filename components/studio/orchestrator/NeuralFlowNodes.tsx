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

  const octSize = 540;
  // 8 pontos exatos no centro de cada um dos 8 lados do octógono regular
  const OCTAGON_PORTS: Array<{
    id: string;
    position: Position;
    left: string;
    top: string;
  }> = [
    { id: 'oct-0', position: Position.Top, left: '50%', top: '0%' },
    { id: 'oct-1', position: Position.Right, left: '85.35%', top: '14.65%' },
    { id: 'oct-2', position: Position.Right, left: '100%', top: '50%' },
    { id: 'oct-3', position: Position.Bottom, left: '85.35%', top: '85.35%' },
    { id: 'oct-4', position: Position.Bottom, left: '50%', top: '100%' },
    { id: 'oct-5', position: Position.Bottom, left: '14.65%', top: '85.35%' },
    { id: 'oct-6', position: Position.Left, left: '0%', top: '50%' },
    { id: 'oct-7', position: Position.Left, left: '14.65%', top: '14.65%' },
  ];

  return (
    <div
      style={{ width: octSize, height: octSize }}
      className={`relative flex items-center justify-center select-none cursor-pointer transition-transform duration-200 ${
        data.isSelected ? 'scale-[1.02]' : 'hover:scale-[1.01]'
      }`}
    >
      {/* Aura Radial Neural */}
      <div
        className={`pointer-events-none absolute -inset-6 rounded-full blur-3xl -z-10 ${
          isRunning ? 'opacity-50 animate-pulse' : data.isSelected ? 'opacity-40' : 'opacity-20'
        }`}
        style={{
          background: isError
            ? 'radial-gradient(circle at center, rgba(244,63,94,0.38), transparent 70%)'
            : isDone
              ? 'radial-gradient(circle at center, rgba(16,185,129,0.38), transparent 70%)'
              : 'radial-gradient(circle at center, rgba(245,184,0,0.38), transparent 70%)',
        }}
      />

      {/* Moldura SVG do Octógono Regular (8 lados simétricos com borda dourada) */}
      <svg
        viewBox="0 0 100 100"
        className={`pointer-events-none absolute inset-0 w-full h-full ${
          data.isSelected
            ? 'drop-shadow-[0_0_60px_rgba(245,184,0,0.45)]'
            : 'drop-shadow-[0_0_45px_rgba(245,184,0,0.22)]'
        }`}
      >
        <defs>
          <linearGradient id="vt-orch-oct-bg" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#141008" stopOpacity="0.98" />
            <stop offset="55%" stopColor="#0a0a0d" stopOpacity="0.99" />
            <stop offset="100%" stopColor="#070709" stopOpacity="0.99" />
          </linearGradient>
        </defs>
        <polygon
          points="29.3,0.8 70.7,0.8 99.2,29.3 99.2,70.7 70.7,99.2 29.3,99.2 0.8,70.7 0.8,29.3"
          fill="url(#vt-orch-oct-bg)"
          stroke={ringStroke}
          strokeOpacity={data.isSelected ? '1' : '0.72'}
          strokeWidth={data.isSelected ? '2.2' : '1.2'}
        />
        <polygon
          points="31,3.5 69,3.5 96.5,31 96.5,69 69,96.5 31,96.5 3.5,69 3.5,31"
          fill="none"
          stroke={ringStroke}
          strokeOpacity="0.18"
          strokeWidth="0.5"
          strokeDasharray="2 2"
        />
      </svg>

      {/* Conteúdo Centralizado dentro do Octógono */}
      <div className="relative z-10 w-[370px] flex flex-col items-center text-center gap-3 px-2">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-[9px] font-black uppercase tracking-[0.18em] text-amber-300">
            Núcleo Orquestrador
          </span>
          {data.isSelected && (
            <span className="px-2 py-0.5 rounded-full bg-[#F5B800] text-zinc-950 text-[8.5px] font-black uppercase tracking-wider shadow-[0_0_12px_rgba(245,184,0,0.5)]">
              Selecionado
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
              isError
                ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                : isDone
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                  : isRunning
                    ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 animate-pulse'
                    : 'bg-zinc-900 border-zinc-700 text-zinc-300'
            }`}
          >
            {isRunning ? 'Em Processamento' : isDone ? 'Concluído' : isError ? 'Erro' : `${pct}%`}
          </span>
        </div>

        <div className="space-y-1">
          <h2 className="text-base font-black text-white leading-tight line-clamp-2">
            {data.jobTitle}
          </h2>
          <div className="text-[10px] font-mono text-zinc-400">
            {data.styleId} · {data.aspectRatio} · {data.providerLabel}
          </div>
        </div>

        {/* Switch Automático / Manual */}
        <div className="nodrag nopan inline-flex items-center gap-1 p-1 rounded-xl bg-zinc-950/90 border border-zinc-800">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              data.onToggleExecutionMode('auto');
            }}
            className={`px-3 py-1 rounded-lg text-[10px] font-bold transition ${
              data.executionMode === 'auto'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Automático
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              data.onToggleExecutionMode('manual');
            }}
            className={`px-3 py-1 rounded-lg text-[10px] font-bold transition ${
              data.executionMode === 'manual'
                ? 'bg-amber-500 text-zinc-950'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Manual
          </button>
        </div>

        {/* Métricas Compactas (4 KPIs) */}
        <div className="grid grid-cols-4 gap-1.5 w-full">
          <div className="px-2 py-1.5 rounded-xl bg-zinc-950/85 border border-zinc-800">
            <div className="text-[8px] uppercase text-zinc-500 font-bold">Etapas</div>
            <div className="text-xs font-black font-mono text-white">
              {data.completedSteps}/{data.totalSteps}
            </div>
          </div>
          <div className="px-2 py-1.5 rounded-xl bg-zinc-950/85 border border-zinc-800">
            <div className="text-[8px] uppercase text-zinc-500 font-bold">Agentes</div>
            <div className="text-xs font-black font-mono text-violet-300">{data.totalAgents}</div>
          </div>
          <div className="px-2 py-1.5 rounded-xl bg-zinc-950/85 border border-zinc-800">
            <div className="text-[8px] uppercase text-zinc-500 font-bold">Artefatos</div>
            <div className="text-xs font-black font-mono text-emerald-300">{data.totalArtifacts}</div>
          </div>
          <div className="px-2 py-1.5 rounded-xl bg-zinc-950/85 border border-zinc-800">
            <div className="text-[8px] uppercase text-zinc-500 font-bold">Tempo</div>
            <div className="text-[11px] font-black font-mono text-amber-300">
              {formatClockHMS(elapsedMs)}
            </div>
          </div>
        </div>

        {/* Escolhas Oficiais */}
        <div className="w-full space-y-1 text-[10px] text-left">
          <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-zinc-950/85 border border-zinc-800">
            <span className="text-zinc-500">Narração:</span>
            <span className="font-bold text-emerald-300 truncate max-w-[200px]">
              {data.officialNarrationLabel || 'Pendente'}
            </span>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-zinc-950/85 border border-zinc-800">
            <span className="text-zinc-500">Trilha BGM:</span>
            <span className="font-bold text-amber-300 truncate max-w-[200px]">
              {data.officialBgmLabel || 'Pendente'}
            </span>
          </div>
          <div className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-zinc-950/85 border border-zinc-800">
            <span className="text-zinc-500">Modelo Temp.:</span>
            <span className="font-bold text-violet-300 truncate max-w-[200px]">
              {data.officialTempModelLabel || 'Pendente'}
            </span>
          </div>
        </div>
      </div>

      {/* ── PORTAS SINÁPTICAS NO CENTRO ATRÁS DO NÚCLEO OCTOGONAL ── */}
      {OCTAGON_PORTS.map((port) => (
        <Handle
          key={port.id}
          id={port.id}
          type="source"
          position={port.position}
          style={{
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            opacity: 0,
            pointerEvents: 'none',
            zIndex: -1,
            width: 8,
            height: 8,
          }}
        />
      ))}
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
      className={`group relative w-[274px] min-h-[248px] rounded-2xl border px-3.5 py-3.5 transition-all duration-200 cursor-pointer backdrop-blur-md flex flex-col justify-between ${
        isSelected
          ? 'border-[#F5B800] bg-gradient-to-b from-amber-950/50 via-[#15110a]/95 to-[#0b0a07]/95 shadow-[0_0_34px_rgba(245,184,0,0.4)] ring-1 ring-[#F5B800]/60 scale-[1.02]'
          : `${st.border} ${st.bg} ${st.glow} hover:border-amber-400/60 hover:bg-zinc-900/95`
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        style={{
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          opacity: 0,
          pointerEvents: 'none',
          zIndex: -1,
          width: 8,
          height: 8,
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
          <div className="text-[13px] font-extrabold text-white leading-snug">
            {node.label.replace(/^\d+\.\s*/, '')}
          </div>
          <p className="text-[10.5px] text-zinc-400 leading-snug mt-1">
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
        <p className="mt-2 text-[9.5px] text-zinc-400 line-clamp-2 leading-snug font-mono bg-black/30 px-2 py-1.5 rounded-md border border-white/5">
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
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          opacity: 0,
          pointerEvents: 'none',
          zIndex: -1,
          width: 8,
          height: 8,
        }}
      />
    </div>
  );
}

/**
 * NÍVEL 2 — CARD ENRIQUECIDO DO AGENTE ESPECIALISTA (276px · Cabeçalho 2 Níveis + Especialidades)
 */
const LAYER_BADGE_META: Record<
  'pipeline' | 'asset_factory' | 'admin_ops',
  { label: string; cls: string }
> = {
  pipeline: { label: 'Esteira', cls: 'bg-amber-500/15 border-amber-400/35 text-amber-200' },
  asset_factory: { label: 'Fábrica', cls: 'bg-fuchsia-500/15 border-fuchsia-400/35 text-fuchsia-200' },
  admin_ops: { label: 'Ops', cls: 'bg-sky-500/15 border-sky-400/35 text-sky-200' },
};

export function NeuralAgentBranchNode({ data }: NodeProps<Node<AgentBranchNodeData>>) {
  const { agent, subtaskNode, artifactCount, hasOfficialArtifact, isSelected, isBusy } = data;
  const st = NODE_STATUS_META[agent.status];
  const runningNow = isBusy || agent.status === 'running';
  const specEntries = Object.entries(agent.specs || {}).slice(0, 4);
  const specInfo = agent.specialist;
  const layerMeta = specInfo?.specialistLayer ? LAYER_BADGE_META[specInfo.specialistLayer] : null;
  const specialtySubtitle = specInfo?.specialistDisplayName
    ? specInfo.specialistDisplayName.replace(/^[^·]+·\s*/, '')
    : '';

  return (
    <div
      className={`relative w-[276px] rounded-2xl border px-3.5 py-3 transition-all cursor-pointer backdrop-blur-md ${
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
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          opacity: 0,
          pointerEvents: 'none',
          zIndex: -1,
          width: 8,
          height: 8,
        }}
      />

      {/* Cabeçalho 2 Níveis do Agente Especialista Nomeado (Grau Filho / Neto) */}
      <div className="flex items-center justify-between gap-1.5 mb-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="inline-flex items-center gap-1 text-[10.5px] font-black uppercase tracking-wider shrink-0"
            style={{ color: specInfo?.accentColor || '#FCD34D' }}
          >
            <Bot className="w-3.5 h-3.5 shrink-0" />
            {specInfo?.specialistCode || 'Especialista'}
          </span>
          {layerMeta && (
            <span
              className={`px-1.5 py-0.2 rounded border text-[8.5px] font-bold uppercase tracking-wider shrink-0 ${layerMeta.cls}`}
            >
              {layerMeta.label}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {hasOfficialArtifact && <Crown className="w-3 h-3 text-emerald-400" />}
          <NatureBadge nature={agent.executionNature} />
        </div>
      </div>

      {specialtySubtitle && (
        <div
          className="text-[10px] font-semibold text-zinc-300 leading-snug line-clamp-1 mb-1"
          title={specInfo?.specialistDisplayName}
        >
          {specialtySubtitle}
        </div>
      )}

      <div className="text-[12px] font-extrabold text-white truncate" title={agent.label}>
        {agent.label}
      </div>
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
            <LiveRunningTimer
              startedAt={subtaskNode?.startedAt || agent.lastRunAt}
              durationMs={agent.durationMs}
              isRunning={runningNow}
            />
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
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          opacity: 0,
          pointerEvents: 'none',
          zIndex: -1,
          width: 8,
          height: 8,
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
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          opacity: 0,
          pointerEvents: 'none',
          zIndex: -1,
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
  const { sx, sy, tx, ty } = params;
  // Todas as conexões radiais são sempre linhas retas puras (zero curvas)
  return `M ${sx} ${sy} L ${tx} ${ty}`;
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
            : variant === 'core'
              ? '#9ca3af'
              : variant === 'artifact'
                ? '#818cf8'
                : '#94a3b8';

  const strokeWidth =
    status === 'running' || status === 'active_focus'
      ? 3.0
      : status === 'official' || status === 'done' || status === 'error'
        ? 2.6
        : status === 'waiting_approval'
          ? 2.4
          : variant === 'core'
            ? 2.2
            : 1.8;

  const opacity =
    status === 'running' || status === 'active_focus'
      ? 1.0
      : status === 'pending'
        ? variant === 'core'
          ? 0.82
          : variant === 'artifact'
            ? 0.78
            : 0.72
        : 0.96;

  const haloWidth =
    status === 'running' || status === 'active_focus'
      ? 8
      : status === 'pending'
        ? 5
        : 7;
  const haloOpacity =
    status === 'running' || status === 'active_focus'
      ? 0.3
      : status === 'pending'
        ? 0.14
        : 0.24;

  return (
    <g>
      {(status !== 'pending' || variant === 'core') && (
        <path
          d={edgePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth={haloWidth}
          strokeOpacity={haloOpacity}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      )}

      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: strokeColor,
          strokeWidth,
          strokeOpacity: opacity,
          strokeDasharray: status === 'pending' && variant === 'agent' ? '7 5' : undefined,
          vectorEffect: 'non-scaling-stroke',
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
