'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  Film,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  STEP_EXECUTION_META,
  type MicrojobAgentBranch,
  type MicrojobGraphState,
  type MicrojobNode,
  type MicrojobNodeStatus,
  type MicrojobStepCode,
} from '@/lib/microjobs/types';
import { resolveSpecialistForMicrojob } from '@/lib/agents/specialists-registry';

interface JobLinearQueueViewProps {
  graph: MicrojobGraphState;
  selectedSelectionId: string;
  busyTaskId: string | null;
  jobTitle: string;
  jobId: string;
  brandId: string;
  styleId: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  providerLabel: string;
  visualGenerationMode: 'code' | 'generative';
  narrationBrief?: string;
  createdAtMs?: number;
  finishedAtMs?: number | null;
  editorHref?: string;
  onSelectId: (id: string) => void;
  onRunNode?: (node: MicrojobNode) => void;
}

type QueueFilter = 'all' | 'running' | 'done' | 'error' | 'pending';

interface QueueRowItem {
  id: string;
  selectionId: string;
  code: string;
  agentCode: string;
  agentDisplayName: string;
  label: string;
  detail: string;
  model: string;
  status: MicrojobNodeStatus;
  depth: 0 | 1 | 2;
  startedAtMs: number;
  finishedAtMs: number;
  durationMs: number;
  imageUrl?: string;
  videoUrl?: string;
  node?: MicrojobNode;
  isBranch?: boolean;
}

interface QueueStageGroup {
  id: string;
  badge: string;
  title: string;
  phase: string;
  items: QueueRowItem[];
}

const AGENT_DOT_COLORS: Record<string, string> = {
  Vex: '#FDE68A',
  Nyx: '#F472B6',
  Lyra: '#D4AF37',
  Prism: '#C084FC',
  Atlas: '#60A5FA',
  Kael: '#34D399',
  Sonic: '#38BDF8',
  Nova: '#FBBF24',
  Aegis: '#FB923C',
  Echo: '#A78BFA',
  Terra: '#4ADE80',
  Kira: '#F9A8D4',
  Bolt: '#FACC15',
  Flux: '#818CF8',
  Pulse: '#2DD4BF',
  Soren: '#93C5FD',
  Axis: '#CBD5E1',
};

const STAGE_SPECS: Array<{
  stepCode: MicrojobStepCode;
  badge: string;
  title: string;
  phase: string;
}> = [
  { stepCode: 'step_1_init', badge: 'ETAPA 01', title: '1. Estruturar Workflow, Cache IA & Manifesto', phase: 'Pré-voo' },
  { stepCode: 'step_2_tts', badge: 'ETAPA 02', title: '2. Narração Neural & Tempos Reais (WordBoundary)', phase: 'Áudio' },
  { stepCode: 'step_3_temp_model', badge: 'ETAPA 03', title: '3. Trilha BGM + Efeitos por Cena + Modelo Temporário', phase: 'Roteiro Visual' },
  { stepCode: 'step_4_checkpoint_1', badge: 'ETAPA 04', title: '4. Checkpoint 1 · Aprovação Sonora', phase: 'Checkpoint' },
  { stepCode: 'step_5_assets', badge: 'ETAPA 05', title: '5. Geração de Ativos Globais (Por Tipo)', phase: 'Produção' },
  { stepCode: 'step_6_enrich', badge: 'ETAPA 06', title: '6. Enriquecimento por Cena (Avô → Pai → Especialistas)', phase: 'Produção' },
  { stepCode: 'step_7_validate', badge: 'ETAPA 07', title: '7. Validação Determinística & Sincronia SFX', phase: 'QA' },
  { stepCode: 'step_8_render', badge: 'ETAPA 08', title: '8. Renderização dos Blocos MP4 por Cena', phase: 'Render' },
  { stepCode: 'step_9_polish', badge: 'ETAPA 09', title: '9. Polish & Transições IA (Revisão Final)', phase: 'Acabamento' },
  { stepCode: 'step_10_checkpoint_2', badge: 'ETAPA 10', title: '10. Checkpoint 2 · Prévia Final', phase: 'Checkpoint' },
  { stepCode: 'step_11_mix_deliver', badge: 'ETAPA 11', title: '11. Mixagem Final (-14 LUFS) & Entrega MP4', phase: 'Entrega' },
];

function parseIsoMs(iso?: string | null): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

function fmtDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const m = Math.floor(totalSec / 60);
  const s = (totalSec % 60).toFixed(1).padStart(4, '0');
  return `${m}m ${s}s`;
}

function fmtClock(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '00:00.0';
  const totalSec = ms / 1000;
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  const d = Math.floor((ms % 1000) / 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

function getRowElapsedMs(row: QueueRowItem, nowMs: number): number {
  if (row.status === 'running' && row.startedAtMs > 0) {
    return Math.max(0, nowMs - row.startedAtMs);
  }
  if (row.durationMs > 0) return row.durationMs;
  if (row.startedAtMs > 0 && row.finishedAtMs >= row.startedAtMs) {
    return row.finishedAtMs - row.startedAtMs;
  }
  return 0;
}

function getStageStatus(items: QueueRowItem[]): 'pending' | 'running' | 'done' | 'error' | 'waiting_approval' {
  if (items.some((i) => i.status === 'error')) return 'error';
  if (items.some((i) => i.status === 'running')) return 'running';
  if (items.some((i) => i.status === 'waiting_approval')) return 'waiting_approval';
  if (items.length > 0 && items.every((i) => i.status === 'done' || i.status === 'skipped')) return 'done';
  if (items.some((i) => i.status === 'done')) return 'running';
  return 'pending';
}

function getStageDurationMs(items: QueueRowItem[], nowMs: number): number {
  let minStart = Infinity;
  let maxEnd = 0;
  let anyRunning = false;
  let sumFallback = 0;

  for (const it of items) {
    if (it.startedAtMs > 0 && it.startedAtMs < minStart) minStart = it.startedAtMs;
    if (it.status === 'running') {
      anyRunning = true;
      maxEnd = Math.max(maxEnd, nowMs);
    } else if (it.finishedAtMs > 0) {
      maxEnd = Math.max(maxEnd, it.finishedAtMs);
    }
    if (it.durationMs > 0) sumFallback += it.durationMs;
  }
  if (minStart !== Infinity) {
    const wall = Math.max(0, (anyRunning ? nowMs : maxEnd) - minStart);
    if (wall > 0) return wall;
  }
  return sumFallback;
}

function resolveNodeModelLabel(node: MicrojobNode): string {
  const out = (node.output || {}) as Record<string, unknown>;
  const inp = (node.input || {}) as Record<string, unknown>;
  const candidate =
    out.model ||
    out.llmModel ||
    out.voiceMotor ||
    inp.model ||
    node.recommendedModel ||
    (STEP_EXECUTION_META[node.stepCode]?.nature === 'code' ? 'Código (0ms)' : '');
  const str = String(candidate || '').trim();
  return str || '—';
}

function resolveNodeDetail(node: MicrojobNode): string {
  if (node.status === 'error' && node.error) return node.error;
  if (node.summaryLog) return node.summaryLog;
  if (node.status === 'waiting_approval') return 'Aguardando aprovação manual para prosseguir.';
  if (node.status === 'running') return `Executando ${node.stepCode}...`;
  if (node.status === 'pending') return 'Aguardando vez na fila...';
  if (node.status === 'skipped') return 'Etapa pulada.';
  return 'Concluído.';
}

function resolveNodePreviewUrls(node: MicrojobNode): { imageUrl?: string; videoUrl?: string } {
  const pd = (node.previewData || {}) as Record<string, unknown>;
  const out = (node.output || {}) as Record<string, unknown>;
  const selArt =
    node.artifacts?.find((a) => a.isSelected) ||
    node.artifacts?.[node.artifacts.length - 1];
  const imageUrl =
    (typeof pd.imageUrl === 'string' && pd.imageUrl) ||
    (typeof selArt?.imageUrl === 'string' && selArt.imageUrl) ||
    (typeof pd.thumbnailUrl === 'string' && pd.thumbnailUrl) ||
    undefined;
  const videoUrl =
    (typeof pd.videoUrl === 'string' && pd.videoUrl) ||
    (typeof out.sceneVideoUrl === 'string' && out.sceneVideoUrl) ||
    (typeof out.outputUrl === 'string' && out.outputUrl) ||
    (typeof selArt?.videoUrl === 'string' && selArt.videoUrl) ||
    undefined;
  return { imageUrl, videoUrl };
}

function buildRowFromNode(
  node: MicrojobNode,
  code: string,
  depth: 0 | 1 | 2,
  busyTaskId: string | null
): QueueRowItem {
  const spec =
    node.specialist ||
    resolveSpecialistForMicrojob({
      stepCode: node.stepCode,
      kind: typeof node.input?.kind === 'string' ? node.input.kind : undefined,
    });
  const startedAtMs = parseIsoMs(node.startedAt);
  const finishedAtMs = parseIsoMs(node.finishedAt);
  const durationMs =
    typeof node.durationMs === 'number' && node.durationMs > 0
      ? node.durationMs
      : startedAtMs > 0 && finishedAtMs >= startedAtMs
        ? finishedAtMs - startedAtMs
        : 0;
  const status: MicrojobNodeStatus =
    busyTaskId === node.taskId && node.status !== 'done' ? 'running' : node.status;
  const { imageUrl, videoUrl } = resolveNodePreviewUrls(node);

  return {
    id: node.taskId,
    selectionId: node.taskId,
    code,
    agentCode: spec?.specialistCode || 'Vex',
    agentDisplayName: spec?.specialistDisplayName || spec?.specialistCode || 'Núcleo',
    label: node.label,
    detail: resolveNodeDetail(node),
    model: resolveNodeModelLabel(node),
    status,
    depth,
    startedAtMs,
    finishedAtMs,
    durationMs,
    imageUrl,
    videoUrl,
    node,
  };
}

function buildRowFromBranch(
  branch: MicrojobAgentBranch,
  parentNode: MicrojobNode,
  code: string
): QueueRowItem {
  const spec =
    branch.specialist ||
    resolveSpecialistForMicrojob({
      stepCode: branch.stepCode,
      subjobRole: branch.subjobRole,
    });
  // Quando o ramo está rodando, usa `lastRunAt` (início da execução atual) para não herdar o relógio antigo de execuções passadas;
  // quando está `pending`, não exibe cronômetro até realmente iniciar!
  const startedAtMs =
    branch.status === 'pending'
      ? 0
      : branch.status === 'running'
        ? parseIsoMs(branch.lastRunAt || branch.createdAt || parentNode.startedAt)
        : parseIsoMs(branch.createdAt || parentNode.startedAt);
  const finishedAtMs =
    branch.status === 'done' || branch.status === 'error'
      ? parseIsoMs(branch.lastRunAt || parentNode.finishedAt)
      : 0;
  const art = parentNode.artifacts?.find((a) => a.agentId === branch.agentId && a.isSelected) ||
    parentNode.artifacts?.find((a) => a.agentId === branch.agentId);
  const durationMs =
    branch.status === 'pending'
      ? 0
      : typeof art?.durationMs === 'number' && art.durationMs > 0
        ? art.durationMs
        : startedAtMs > 0 && finishedAtMs >= startedAtMs
          ? finishedAtMs - startedAtMs
          : 0;
  return {
    id: branch.agentId,
    selectionId: branch.agentId,
    code,
    agentCode: spec?.specialistCode || 'Vex',
    agentDisplayName: spec?.specialistDisplayName || branch.engine || 'Especialista',
    label: branch.label,
    detail:
      branch.status === 'pending'
        ? 'Aguardando etapa anterior na fila...'
        : branch.status === 'running'
          ? `Executando agente ${branch.engine}...`
          : art?.label || Object.entries(branch.specs || {}).map(([k, v]) => `${k}: ${v}`).join(' · ') || 'Agente concluído.',
    model: branch.model || branch.engine || '—',
    status: branch.status,
    depth: 1,
    startedAtMs,
    finishedAtMs,
    durationMs,
    node: parentNode,
    isBranch: true,
  };
}

export function JobLinearQueueView({
  graph,
  selectedSelectionId,
  busyTaskId,
  jobTitle,
  jobId,
  brandId,
  styleId,
  aspectRatio,
  providerLabel,
  visualGenerationMode,
  narrationBrief,
  createdAtMs,
  finishedAtMs,
  editorHref,
  onSelectId,
  onRunNode,
}: JobLinearQueueViewProps) {
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>({});
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const lastScrolledIdRef = useRef<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const hasAnythingRunning = useMemo(
    () =>
      Boolean(busyTaskId) ||
      graph.state === 'running' ||
      graph.nodes.some(
        (n) =>
          n.status === 'running' ||
          (n.agentBranches || []).some((b) => b.status === 'running')
      ),
    [busyTaskId, graph]
  );

  // Ticker rápido (120ms) apenas enquanto existe algo rodando para cronômetros fluírem ao vivo
  useEffect(() => {
    if (!hasAnythingRunning) return;
    const id = setInterval(() => setNowMs(Date.now()), 120);
    return () => clearInterval(id);
  }, [hasAnythingRunning]);

  const stageGroups = useMemo<QueueStageGroup[]>(() => {
    const nodes = graph.nodes || [];
    const byStep = (code: MicrojobStepCode) => nodes.filter((n) => n.stepCode === code);

    return STAGE_SPECS.map((spec, sIdx) => {
      const num = sIdx + 1;
      const items: QueueRowItem[] = [];
      const rootNode = nodes.find((n) => n.stepCode === spec.stepCode && n.category !== 'subtask') ||
        nodes.find((n) => n.stepCode === spec.stepCode);

      if (spec.stepCode === 'step_2_tts' && rootNode) {
        items.push(buildRowFromNode(rootNode, `${num}.0`, 0, busyTaskId));
        (rootNode.agentBranches || []).forEach((br, bIdx) => {
          items.push(buildRowFromBranch(br, rootNode, `${num}.${bIdx + 1}`));
        });
      } else if (spec.stepCode === 'step_3_temp_model' && rootNode) {
        items.push(buildRowFromNode(rootNode, `${num}.0`, 0, busyTaskId));
        let tempSceneSeq = 0;
        (rootNode.agentBranches || []).forEach((br, bIdx) => {
          let bCode = `3.${bIdx + 1}`;
          if (br.subjobRole === 'bgm') bCode = '3.1';
          else if (br.subjobRole === 'temp_scene') {
            tempSceneSeq += 1;
            bCode = `3.2.${tempSceneSeq}`;
          } else if (br.subjobRole === 'temp_model') bCode = '3.3';
          items.push(buildRowFromBranch(br, rootNode, bCode));
        });
      } else if (spec.stepCode === 'step_5_assets') {
        if (rootNode) items.push(buildRowFromNode(rootNode, '5.0', 0, busyTaskId));
        const children = byStep('step_5_asset_item');
        children.forEach((child, cIdx) => {
          items.push(buildRowFromNode(child, `5.${cIdx + 1}`, 1, busyTaskId));
        });
      } else if (spec.stepCode === 'step_6_enrich') {
        if (rootNode) items.push(buildRowFromNode(rootNode, '6.0', 0, busyTaskId));
        const sceneParents = byStep('step_6_enrich_scene').sort(
          (a, b) => (a.sceneIndex ?? 0) - (b.sceneIndex ?? 0)
        );
        const allSpecialists = byStep('step_6_specialist');
        const usedSpecialists = new Set<string>();
        sceneParents.forEach((p, pIdx) => {
          const scNum = typeof p.sceneIndex === 'number' ? p.sceneIndex + 1 : pIdx + 1;
          items.push(buildRowFromNode(p, `6.${scNum}`, 1, busyTaskId));
          const grandchildren = allSpecialists.filter((g) => g.parentTaskId === p.taskId);
          grandchildren.forEach((g) => {
            usedSpecialists.add(g.taskId);
            const slot = String(g.input?.slotName || 'slot');
            items.push(buildRowFromNode(g, `6.${scNum}.${slot}`, 2, busyTaskId));
          });
        });
        // Órfãos de etapa 6 caso existam
        allSpecialists
          .filter((g) => !usedSpecialists.has(g.taskId))
          .forEach((g, idx) => {
            items.push(buildRowFromNode(g, `6.x.${idx + 1}`, 2, busyTaskId));
          });
      } else if (spec.stepCode === 'step_8_render') {
        if (rootNode) items.push(buildRowFromNode(rootNode, '8.0', 0, busyTaskId));
        const sceneBlocks = byStep('step_8_render_scene').sort(
          (a, b) => (a.sceneIndex ?? 0) - (b.sceneIndex ?? 0)
        );
        sceneBlocks.forEach((b, idx) => {
          const scNum = typeof b.sceneIndex === 'number' ? b.sceneIndex + 1 : idx + 1;
          items.push(buildRowFromNode(b, `8.${scNum}`, 1, busyTaskId));
        });
      } else if (spec.stepCode === 'step_11_mix_deliver') {
        if (rootNode) items.push(buildRowFromNode(rootNode, '11.0', 0, busyTaskId));
        const c1 = nodes.find((n) => n.stepCode === 'step_11_concat');
        const c2 = nodes.find((n) => n.stepCode === 'step_11_audio_mix');
        const c3 = nodes.find((n) => n.stepCode === 'step_11_publish');
        if (c1) items.push(buildRowFromNode(c1, '11.1', 1, busyTaskId));
        if (c2) items.push(buildRowFromNode(c2, '11.2', 1, busyTaskId));
        if (c3) items.push(buildRowFromNode(c3, '11.3', 1, busyTaskId));
      } else if (rootNode) {
        items.push(buildRowFromNode(rootNode, `${num}.1`, 0, busyTaskId));
      }

      return {
        id: spec.stepCode,
        badge: spec.badge,
        title: spec.title,
        phase: spec.phase,
        items,
      };
    });
  }, [graph.nodes, busyTaskId]);

  const allItems = useMemo(() => stageGroups.flatMap((g) => g.items), [stageGroups]);
  const counts = useMemo(() => {
    const done = allItems.filter((i) => i.status === 'done' || i.status === 'skipped').length;
    const running = allItems.filter((i) => i.status === 'running').length;
    const error = allItems.filter((i) => i.status === 'error').length;
    const waiting = allItems.filter((i) => i.status === 'waiting_approval').length;
    const pending = allItems.filter((i) => i.status === 'pending').length;
    return { total: allItems.length, done, running, error, waiting, pending };
  }, [allItems]);

  const progressPct = counts.total > 0 ? Math.round((counts.done / counts.total) * 100) : 0;

  const maxRowDurationMs = useMemo(
    () => Math.max(1000, ...allItems.map((i) => getRowElapsedMs(i, nowMs))),
    [allItems, nowMs]
  );

  // Cronômetro global do trabalho
  const globalElapsedMs = useMemo(() => {
    const earliestNodeStart = allItems.reduce((acc, i) => {
      if (i.startedAtMs > 0 && i.startedAtMs < acc) return i.startedAtMs;
      return acc;
    }, Infinity);
    const startMs =
      earliestNodeStart !== Infinity
        ? earliestNodeStart
        : createdAtMs && createdAtMs > 0
          ? createdAtMs
          : parseIsoMs(graph.createdAt);
    if (!startMs) return 0;
    if (hasAnythingRunning) return Math.max(0, nowMs - startMs);
    const latestNodeEnd = allItems.reduce((acc, i) => Math.max(acc, i.finishedAtMs), 0);
    const endMs =
      finishedAtMs && finishedAtMs > startMs
        ? finishedAtMs
        : latestNodeEnd > startMs
          ? latestNodeEnd
          : startMs;
    return Math.max(0, endMs - startMs);
  }, [allItems, createdAtMs, finishedAtMs, graph.createdAt, hasAnythingRunning, nowMs]);

  // Auto-scroll suave para o primeiro micro-trabalho em execução quando ele muda
  useEffect(() => {
    if (!autoScroll) return;
    const runningRow = allItems.find((i) => i.status === 'running');
    if (runningRow && runningRow.id !== lastScrolledIdRef.current) {
      lastScrolledIdRef.current = runningRow.id;
      const el = rowRefs.current[runningRow.id];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [allItems, autoScroll]);

  // Vídeo final entregue (step_11_publish ou step_11_mix_deliver)
  const finalDelivery = useMemo(() => {
    const pubNode =
      graph.nodes.find((n) => n.stepCode === 'step_11_publish' && n.status === 'done') ||
      graph.nodes.find((n) => n.stepCode === 'step_11_mix_deliver' && n.status === 'done');
    if (!pubNode) return null;
    const pd = (pubNode.previewData || {}) as Record<string, unknown>;
    const out = (pubNode.output || {}) as Record<string, unknown>;
    const videoUrl =
      (typeof pd.videoUrl === 'string' && pd.videoUrl) ||
      (typeof out.outputUrl === 'string' && out.outputUrl) ||
      pubNode.artifacts?.find((a) => a.isSelected)?.videoUrl ||
      null;
    if (!videoUrl) return null;
    return {
      videoUrl,
      thumbnailUrl: typeof pd.thumbnailUrl === 'string' ? pd.thumbnailUrl : undefined,
      renderMode: String(out.renderMode || pd.renderMode || 'playwright_atomic'),
      sfxCount: typeof out.sfxCount === 'number' ? out.sfxCount : typeof pd.sfxCount === 'number' ? pd.sfxCount : null,
      audioStandard: String(out.audioStandard || 'EBU R128 -14 LUFS'),
    };
  }, [graph.nodes]);

  const globalDotClass =
    counts.error > 0
      ? 'bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.7)]'
      : hasAnythingRunning
        ? 'bg-[#F5B800] animate-pulse shadow-[0_0_14px_rgba(245,184,0,0.8)]'
        : counts.total > 0 && counts.done === counts.total
          ? 'bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.7)]'
          : 'bg-zinc-500';

  const activeRunningRow = allItems.find((i) => i.status === 'running');
  const subtitleText = activeRunningRow
    ? `Executando [${activeRunningRow.code}] ${activeRunningRow.agentCode} · ${activeRunningRow.label}`
    : counts.error > 0
      ? `${counts.error} micro-trabalho(s) com erro — clique na linha para inspecionar ou re-executar.`
      : counts.total > 0 && counts.done === counts.total
        ? 'Todas as etapas e micro-trabalhos concluídos com sucesso!'
        : `${counts.done} de ${counts.total} micro-trabalhos concluídos · clique em qualquer item para configurar no inspetor.`;

  const allCollapsed = stageGroups.every((g) => collapsedStages[g.id]);
  const isOrchestratorSelected = selectedSelectionId === 'core_orchestrator';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#07070a] text-zinc-100 pt-16 pb-10 px-4 sm:px-6">
      <div className="max-w-[1160px] mx-auto space-y-4">
        {/* Cabeçalho Sticky de Telemetria da Fila (Selecionável como Orquestrador Global) */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onSelectId('core_orchestrator')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectId('core_orchestrator');
            }
          }}
          title="Clique para selecionar o Orquestrador Global e exibir o botão flutuante / inspetor global"
          className={`sticky top-0 z-10 rounded-2xl backdrop-blur-md p-4 shadow-2xl space-y-3 cursor-pointer transition ${
            isOrchestratorSelected
              ? 'bg-[#101118]/95 border border-[#F5B800]/75 ring-1 ring-[#F5B800]/30'
              : 'bg-[#0c0d12]/95 border border-zinc-800/90 hover:border-[#F5B800]/45'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${globalDotClass}`} />
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-sm sm:text-base font-black text-white truncate tracking-tight">
                    {jobTitle || 'Fila Linear de Micro-Trabalhos'}
                  </h2>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-md text-[9.5px] font-black uppercase tracking-wider border ${
                      isOrchestratorSelected
                        ? 'bg-[#F5B800]/20 border-[#F5B800]/60 text-[#F5B800]'
                        : 'bg-zinc-900 border-zinc-700 text-zinc-400'
                    }`}
                  >
                    {isOrchestratorSelected ? 'Orquestrador Ativo' : 'Selecionar Orquestrador'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 truncate mt-0.5">{subtitleText}</p>
              </div>
            </div>

            {/* Cronômetro Global */}
            <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#12131a] border border-zinc-800 shrink-0">
              <Clock className="w-4 h-4 text-[#F5B800] shrink-0" />
              <div>
                <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">
                  Cronômetro
                </div>
                <div className="font-mono text-lg font-black tabular-nums text-[#F5B800] leading-tight">
                  {fmtClock(globalElapsedMs)}
                </div>
              </div>
            </div>
          </div>

          {/* Barra de Progresso */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#D4AF37] via-[#F5B800] to-emerald-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-xs font-bold text-zinc-200 tabular-nums shrink-0 min-w-[92px] text-right">
              {counts.done} / {counts.total} ({progressPct}%)
            </span>
          </div>

          {/* Meta Chips + Filtros */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] font-mono">
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                ✓ {counts.done} OK
              </span>
              {counts.running > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-200">
                  ● {counts.running} Rodando
                </span>
              )}
              {counts.waiting > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/40 text-sky-200">
                  ⏸ {counts.waiting} Aprovação
                </span>
              )}
              {counts.error > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/40 text-rose-300">
                  ✕ {counts.error} Erro
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300">
                Formato: <strong className="text-[#F5B800]">{aspectRatio}</strong>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300">
                Estilo: <strong className="text-[#F5B800]">{styleId}</strong>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300">
                Visual:{' '}
                <strong className="text-[#F5B800]">
                  {visualGenerationMode === 'code' ? 'Em Código' : 'Generativa'}
                </strong>
              </span>
              <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300">
                Motor: <strong className="text-zinc-100">{providerLabel}</strong>
              </span>
              <span className="hidden xl:inline-flex px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400">
                {brandId} · {jobId.slice(-10)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              {(
                [
                  ['all', 'Todos'],
                  ['running', 'Rodando'],
                  ['done', 'Concluídos'],
                  ['error', 'Erros'],
                  ['pending', 'Fila'],
                ] as Array<[QueueFilter, string]>
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                    filter === k
                      ? 'bg-[#F5B800]/15 border-[#F5B800]/60 text-[#F5B800]'
                      : 'bg-zinc-900/90 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'
                  }`}
                >
                  {lbl}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAutoScroll((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                  autoScroll
                    ? 'bg-[#F5B800]/15 border-[#F5B800]/50 text-[#F5B800]'
                    : 'bg-zinc-900/90 border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                Auto-Scroll: {autoScroll ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next: Record<string, boolean> = {};
                  if (!allCollapsed) {
                    stageGroups.forEach((g) => {
                      next[g.id] = true;
                    });
                  }
                  setCollapsedStages(next);
                }}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold border bg-zinc-900/90 border-zinc-800 text-zinc-400 hover:text-white transition"
              >
                {allCollapsed ? 'Expandir' : 'Recolher'}
              </button>
            </div>
          </div>
        </div>

        {/* Lista Sequencial das 11 Etapas + Todos os Micro-Trabalhos */}
        <div className="space-y-3">
          {stageGroups.map((stage) => {
            const visibleItems = stage.items.filter((it) => {
              if (filter === 'all') return true;
              if (filter === 'running') return it.status === 'running' || it.status === 'waiting_approval';
              if (filter === 'done') return it.status === 'done' || it.status === 'skipped';
              if (filter === 'error') return it.status === 'error';
              if (filter === 'pending') return it.status === 'pending';
              return true;
            });
            if (filter !== 'all' && visibleItems.length === 0) return null;
            if (stage.items.length === 0) return null;

            const stStatus = getStageStatus(stage.items);
            const stDone = stage.items.filter((i) => i.status === 'done' || i.status === 'skipped').length;
            const stDurMs = getStageDurationMs(stage.items, nowMs);
            const isCollapsed = Boolean(collapsedStages[stage.id]);

            const cardBorder =
              stStatus === 'running'
                ? 'border-[#F5B800]/60 shadow-[0_0_0_1px_rgba(245,184,0,0.16),0_10px_28px_rgba(0,0,0,0.45)]'
                : stStatus === 'error'
                  ? 'border-rose-500/60'
                  : stStatus === 'done'
                    ? 'border-emerald-500/30'
                    : stStatus === 'waiting_approval'
                      ? 'border-sky-400/50'
                      : 'border-zinc-800/90';

            const badgeCls =
              stStatus === 'done'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                : stStatus === 'error'
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                  : stStatus === 'running'
                    ? 'bg-[#F5B800]/15 text-[#F5B800] border-[#F5B800]/45'
                    : 'bg-zinc-900 text-[#F5B800] border-[#F5B800]/25';

            return (
              <div
                key={stage.id}
                className={`rounded-2xl bg-[#101116] border overflow-hidden transition-colors ${cardBorder}`}
              >
                {/* Cabeçalho da Etapa */}
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedStages((prev) => ({ ...prev, [stage.id]: !prev[stage.id] }))
                  }
                  className="w-full flex items-center justify-between gap-3 px-4 py-2.5 bg-[#151720] border-b border-zinc-800/70 hover:bg-[#191c27] transition text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isCollapsed ? (
                      <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
                    )}
                    <span className={`font-mono text-[10.5px] font-black px-2 py-0.5 rounded-md border shrink-0 ${badgeCls}`}>
                      {stage.badge}
                    </span>
                    <span className="text-xs sm:text-[13px] font-extrabold text-zinc-100 truncate">
                      {stage.title}
                    </span>
                    <span className="hidden md:inline text-[10px] font-bold uppercase tracking-wider text-zinc-500 shrink-0">
                      · {stage.phase}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-xs shrink-0">
                    <span className="text-[11px] text-zinc-400">
                      {stDone}/{stage.items.length}
                    </span>
                    <span
                      className={`font-extrabold tabular-nums min-w-[60px] text-right ${
                        stStatus === 'running'
                          ? 'text-[#F5B800]'
                          : stStatus === 'done'
                            ? 'text-emerald-300'
                            : 'text-zinc-400'
                      }`}
                    >
                      {stDurMs > 0 ? fmtDuration(stDurMs) : '—'}
                    </span>
                  </div>
                </button>

                {/* Linhas dos Micro-Trabalhos */}
                {!isCollapsed && (
                  <div className="divide-y divide-zinc-800/60">
                    {visibleItems.map((it) => {
                      const durMs = getRowElapsedMs(it, nowMs);
                      const barPct =
                        it.status === 'pending'
                          ? 0
                          : Math.max(4, Math.min(100, Math.round((durMs / maxRowDurationMs) * 100)));
                      const isSelected = selectedSelectionId === it.selectionId;
                      const agentDot = AGENT_DOT_COLORS[it.agentCode] || '#A1A1AA';

                      const rowBg = isSelected
                        ? 'bg-[#F5B800]/[0.12] ring-1 ring-inset ring-[#F5B800]/50'
                        : it.status === 'running'
                          ? 'bg-gradient-to-r from-[#F5B800]/[0.10] to-transparent'
                          : it.status === 'error'
                            ? 'bg-rose-500/[0.08]'
                            : it.status === 'done'
                              ? 'bg-emerald-500/[0.025] hover:bg-zinc-900/60'
                              : 'hover:bg-zinc-900/50';

                      const indentCls =
                        it.depth === 2 ? 'pl-9 sm:pl-11' : it.depth === 1 ? 'pl-6 sm:pl-7' : 'pl-3.5 sm:pl-4';

                      const statusBadge =
                        it.status === 'running'
                          ? { cls: 'bg-[#F5B800]/15 text-[#F5B800] border-[#F5B800]/45', text: 'RODANDO' }
                          : it.status === 'done'
                            ? { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35', text: 'OK' }
                            : it.status === 'error'
                              ? { cls: 'bg-rose-500/15 text-rose-300 border-rose-500/45', text: 'ERRO' }
                              : it.status === 'waiting_approval'
                                ? { cls: 'bg-sky-500/15 text-sky-300 border-sky-400/45', text: 'APROVAR' }
                                : it.status === 'skipped'
                                  ? { cls: 'bg-zinc-900 text-zinc-500 border-zinc-800', text: 'PULADO' }
                                  : { cls: 'bg-zinc-900/90 text-zinc-500 border-zinc-800', text: 'FILA' };

                      return (
                        <div
                          key={it.id}
                          ref={(el) => {
                            rowRefs.current[it.id] = el;
                          }}
                          onClick={() => onSelectId(it.selectionId)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectId(it.selectionId);
                            }
                          }}
                          className={`group grid grid-cols-[64px_96px_1fr_84px_76px] md:grid-cols-[74px_112px_1fr_140px_90px_86px] gap-2.5 items-center pr-3.5 sm:pr-4 py-2.5 cursor-pointer transition ${indentCls} ${rowBg}`}
                        >
                          {/* Código */}
                          <div
                            className={`font-mono text-[11px] font-bold truncate ${
                              it.status === 'running'
                                ? 'text-[#F5B800]'
                                : it.status === 'done'
                                  ? 'text-emerald-300'
                                  : it.status === 'error'
                                    ? 'text-rose-300'
                                    : 'text-zinc-500'
                            }`}
                          >
                            {it.code}
                          </div>

                          {/* Especialista */}
                          <div className="min-w-0">
                            <span
                              title={it.agentDisplayName}
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-extrabold bg-[#191b24] border border-white/10 text-zinc-200 max-w-full"
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: agentDot }}
                              />
                              <span className="truncate">{it.agentCode}</span>
                            </span>
                          </div>

                          {/* Descrição + Detalhe + Thumb */}
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs font-bold text-zinc-100 truncate" title={it.label}>
                                {it.label}
                              </span>
                              {it.node && !it.isBranch && onRunNode && it.status !== 'running' && (
                                <button
                                  type="button"
                                  title={it.status === 'done' || it.status === 'error' ? 'Re-executar micro-trabalho' : 'Executar micro-trabalho'}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onSelectId(it.selectionId);
                                    onRunNode(it.node!);
                                  }}
                                  className="opacity-0 group-hover:opacity-100 focus:opacity-100 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F5B800]/20 hover:bg-[#F5B800] text-[#F5B800] hover:text-zinc-950 border border-[#F5B800]/40 text-[9.5px] font-black transition shrink-0"
                                >
                                  {it.status === 'done' || it.status === 'error' ? (
                                    <RotateCcw className="w-2.5 h-2.5" />
                                  ) : (
                                    <Play className="w-2.5 h-2.5" />
                                  )}
                                  {it.status === 'error' ? 'Retry' : it.status === 'done' ? 'Refazer' : 'Rodar'}
                                </button>
                              )}
                            </div>
                            <div
                              className={`text-[11px] leading-snug ${
                                it.status === 'error'
                                  ? 'text-rose-300 whitespace-normal'
                                  : 'text-zinc-400 truncate'
                              }`}
                              title={it.detail}
                            >
                              {it.detail}
                            </div>
                            {(it.imageUrl || it.videoUrl) && (
                              <div className="flex items-center gap-2 pt-1">
                                {it.imageUrl && (
                                  <a
                                    href={it.imageUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1.5 group/thumb"
                                  >
                                    <img
                                      src={it.imageUrl}
                                      alt={it.label}
                                      className="w-10 h-6 object-cover rounded border border-zinc-700 bg-zinc-950"
                                    />
                                    <span className="text-[10px] font-semibold text-emerald-300 group-hover/thumb:underline">
                                      Artefato ↗
                                    </span>
                                  </a>
                                )}
                                {it.videoUrl && (
                                  <a
                                    href={it.videoUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[10px] font-bold text-amber-300 hover:bg-amber-500/25"
                                  >
                                    <Film className="w-3 h-3" />
                                    MP4 ↗
                                  </a>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Modelo (desktop) */}
                          <div
                            className="hidden md:block font-mono text-[10.5px] text-zinc-400 truncate"
                            title={it.model}
                          >
                            {it.model}
                          </div>

                          {/* Status */}
                          <div className="flex justify-center">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[9.5px] font-black uppercase tracking-wider ${statusBadge.cls}`}
                            >
                              {it.status === 'running' && <Loader2 className="w-2.5 h-2.5 animate-spin" />}
                              {it.status === 'done' && <CheckCircle2 className="w-2.5 h-2.5" />}
                              {it.status === 'error' && <AlertTriangle className="w-2.5 h-2.5" />}
                              {statusBadge.text}
                            </span>
                          </div>

                          {/* Cronômetro + Barra Relativa */}
                          <div className="text-right">
                            <div
                              className={`font-mono text-xs font-extrabold tabular-nums ${
                                it.status === 'running'
                                  ? 'text-[#F5B800]'
                                  : it.status === 'done'
                                    ? 'text-emerald-100'
                                    : it.status === 'error'
                                      ? 'text-rose-300'
                                      : 'text-zinc-500'
                              }`}
                            >
                              {it.status === 'pending' ? '—' : fmtDuration(durMs)}
                            </div>
                            <div className="h-1 rounded-full bg-zinc-800/90 mt-1 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  it.status === 'error'
                                    ? 'bg-rose-500'
                                    : it.status === 'done'
                                      ? 'bg-emerald-400'
                                      : 'bg-[#F5B800]'
                                }`}
                                style={{ width: `${barPct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Painel Inferior: Entrega Final MP4 & Roteiro da Narração */}
        {(finalDelivery || narrationBrief) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
            {finalDelivery && (
              <div className="rounded-2xl bg-[#101116] border border-emerald-500/35 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#F5B800]" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#F5B800]">
                      Vídeo Final Entregue (MP4)
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={finalDelivery.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-[#F5B800] text-[11px] font-bold text-zinc-200 hover:text-[#F5B800] transition"
                    >
                      Abrir MP4
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    {editorHref && (
                      <Link
                        href={editorHref}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#F5B800] to-amber-400 text-zinc-950 text-[11px] font-black transition hover:brightness-110"
                      >
                        Super Editor
                      </Link>
                    )}
                  </div>
                </div>
                <video
                  controls
                  poster={finalDelivery.thumbnailUrl}
                  src={finalDelivery.videoUrl}
                  className="w-full max-h-[340px] rounded-xl bg-black border border-zinc-800"
                />
                <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono">
                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                    Render: {finalDelivery.renderMode}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300">
                    Áudio: {finalDelivery.audioStandard}
                  </span>
                  {finalDelivery.sfxCount !== null && (
                    <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300">
                      SFX: <strong className="text-[#F5B800]">{finalDelivery.sfxCount}</strong>
                    </span>
                  )}
                </div>
              </div>
            )}

            {narrationBrief && (
              <div className="rounded-2xl bg-[#101116] border border-zinc-800/90 p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[#F5B800]" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#F5B800]">
                      Narração Oficial (Narrativa-Primeiro)
                    </h3>
                  </div>
                  <span className="font-mono text-[10.5px] text-zinc-400">
                    {narrationBrief.trim().split(/\s+/).filter(Boolean).length} palavras
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-zinc-300 bg-[#090a0e] border border-zinc-800/80 rounded-xl p-3 max-h-[340px] overflow-y-auto whitespace-pre-wrap">
                  {narrationBrief}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
