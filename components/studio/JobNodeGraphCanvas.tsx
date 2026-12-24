'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Cpu,
  AlertTriangle,
  Play,
  RotateCcw,
  Pause,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sparkles,
  Layers,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { NewPlanAiDrawer } from '@/components/studio/NewPlanAiDrawer';
import {
  createInitialMicrojobGraph,
  type MicrojobApiRequest,
  type MicrojobApiResponse,
  type MicrojobGraphState,
  type MicrojobNode,
  type MicrojobNodeStatus,
} from '@/lib/microjobs/types';
import type { AiProviderProfile } from '@/types/ai';

interface JobNodeGraphCanvasProps {
  uid: string;
  brandId: string;
  jobId: string;
  initialGraph?: MicrojobGraphState | null;
  initialProviderProfile?: AiProviderProfile;
  isAdmin?: boolean;
  onGraphUpdate?: (graph: MicrojobGraphState) => void;
}

const STATUS_STYLE: Record<MicrojobNodeStatus, { badge: string; border: string; text: string; label: string }> = {
  pending: { badge: 'bg-zinc-800 text-zinc-400', border: 'border-zinc-700/80', text: 'text-zinc-300', label: 'Pendente' },
  running: { badge: 'bg-amber-500/20 text-amber-300 animate-pulse', border: 'border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.28)]', text: 'text-amber-200', label: 'Executando' },
  done: { badge: 'bg-emerald-500/20 text-emerald-300', border: 'border-emerald-500/70', text: 'text-emerald-200', label: 'Concluído' },
  error: { badge: 'bg-rose-500/20 text-rose-300', border: 'border-rose-500', text: 'text-rose-200', label: 'Erro' },
  waiting_approval: { badge: 'bg-sky-500/20 text-sky-300', border: 'border-sky-400 shadow-[0_0_16px_rgba(56,189,248,0.25)]', text: 'text-sky-200', label: 'Aguardando Aprovação' },
  skipped: { badge: 'bg-zinc-800/80 text-zinc-500', border: 'border-zinc-800', text: 'text-zinc-500', label: 'Pulado' },
};

export function JobNodeGraphCanvas({
  uid,
  brandId,
  jobId,
  initialGraph,
  initialProviderProfile,
  isAdmin = false,
  onGraphUpdate,
}: JobNodeGraphCanvasProps) {
  const { user } = useAuth();
  const [graph, setGraph] = useState<MicrojobGraphState>(() => initialGraph || createInitialMicrojobGraph());
  const [providerProfile, setProviderProfile] = useState<AiProviderProfile>(
    initialProviderProfile && initialProviderProfile !== 'gemini_platform'
      ? initialProviderProfile
      : 'self_hosted_oss'
  );
  const [selectedTaskId, setSelectedTaskId] = useState<string>('step_1_init');
  const [zoom, setZoom] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isAutoRunning, setIsAutoRunning] = useState<boolean>(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [apiBannerError, setApiBannerError] = useState<string | null>(null);
  const [nodeDrawerOpen, setNodeDrawerOpen] = useState(false);

  useEffect(() => {
    if (initialGraph && Array.isArray(initialGraph.nodes) && initialGraph.nodes.length > 0) {
      setGraph(initialGraph);
    }
  }, [initialGraph]);

  const subcores = useMemo(
    () => graph.nodes.filter((n) => n.category === 'subcore'),
    [graph.nodes]
  );

  const childrenByParent = useMemo(() => {
    const map = new Map<string, MicrojobNode[]>();
    for (const node of graph.nodes) {
      if (node.category === 'subtask' && node.parentTaskId) {
        const list = map.get(node.parentTaskId) || [];
        list.push(node);
        map.set(node.parentTaskId, list);
      }
    }
    return map;
  }, [graph.nodes]);

  const selectedNode = useMemo(
    () => graph.nodes.find((n) => n.taskId === selectedTaskId) || graph.nodes[0] || null,
    [graph.nodes, selectedTaskId]
  );

  async function runSingleNode(node: MicrojobNode, extraInput: Record<string, unknown> = {}) {
    setBusyTaskId(node.taskId);
    setApiBannerError(null);
    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const bodyPayload: MicrojobApiRequest = {
        uid,
        brandId,
        jobId,
        taskId: node.taskId,
        providerProfile,
        input: { ...(node.input || {}), ...extraInput },
      };
      const res = await fetch(`/api/studio/microjobs/${encodeURIComponent(node.stepCode)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify(bodyPayload),
      });
      const data = (await res.json().catch(() => ({ ok: false, error: `Erro HTTP ${res.status}` }))) as MicrojobApiResponse;
      if (data.graph) {
        setGraph(data.graph);
        onGraphUpdate?.(data.graph);
      }
      if (!data.ok && data.error) {
        setApiBannerError(data.error);
      }
      return data;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha de conexão com o servidor de microtrabalhos.';
      setApiBannerError(msg);
      return { ok: false, error: msg } as MicrojobApiResponse;
    } finally {
      setBusyTaskId(null);
    }
  }

  async function runNextPendingChain() {
    setIsAutoRunning(true);
    try {
      let currentGraph = graph;
      for (let guard = 0; guard < 80; guard++) {
        // Nunca pular uma etapa com erro ou travada em running: sempre retentar antes de avançar
        const stuckOrFailedNode = currentGraph.nodes.find(
          (n) => n.status === 'error' || n.status === 'running'
        );
        const nextNode =
          stuckOrFailedNode ||
          currentGraph.nodes.find((n) => {
            if (n.status !== 'pending') return false;
            const deps = n.dependsOn || [];
            return deps.every((depId) => {
              const dep = currentGraph.nodes.find((d) => d.taskId === depId);
              return !dep || dep.status === 'done' || dep.status === 'skipped';
            });
          });
        if (!nextNode) break;
        const data = await runSingleNode(nextNode);
        if (!data?.ok || !data?.graph) break;
        currentGraph = data.graph;
        if (data.result?.requiresUserApproval) break;
      }
    } finally {
      setIsAutoRunning(false);
    }
  }

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-[#050505] flex flex-col overflow-hidden'
          : 'rounded-2xl border border-zinc-800 bg-zinc-950/90 overflow-hidden'
      }
    >
      {/* Barra superior do Canvas de Nodes */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-zinc-800 bg-zinc-900/70 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-100">
              Fluxo de Produção do Vídeo
            </h3>
            <p className="text-[11px] text-zinc-400">
              {graph.completedNodes}/{graph.totalNodes} etapas concluídas · Estado: <span className="text-amber-300 font-medium">{graph.state}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={providerProfile === 'gemini_platform' ? 'self_hosted_oss' : providerProfile}
            onChange={(e) => setProviderProfile(e.target.value as AiProviderProfile)}
            className="px-2 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 focus:outline-none focus:border-amber-400"
            title="Motor de IA para produção"
          >
            <option value="self_hosted_oss">Motor Nuvem GPU</option>
            <option value="gemini_byok">Gemini (Sua Chave)</option>
          </select>

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
            title="Diminuir zoom"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs text-zinc-400 w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
            className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
            title="Aumentar zoom"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsFullscreen((v) => !v);
              setZoom(1);
            }}
            className={`p-1.5 rounded-lg transition ${
              isFullscreen
                ? 'bg-amber-500 text-black'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
            }`}
            title={isFullscreen ? 'Sair da tela cheia' : 'Expandir tela cheia'}
          >
            <Maximize2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            disabled={isAutoRunning || Boolean(busyTaskId)}
            onClick={runNextPendingChain}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-semibold"
          >
            {isAutoRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isAutoRunning ? 'Executando...' : 'Iniciar / Retomar Produção'}
          </button>
        </div>
      </div>

      {/* Banner de erro claro (sem fallback silencioso) */}
      {apiBannerError && (
        <div className="px-4 py-2.5 bg-rose-950/60 border-b border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{apiBannerError}</span>
        </div>
      )}

      {/* Área do Canvas + Inspetor Lateral */}
      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
        {/* Canvas Interativo */}
        <div
          className="lg:col-span-8 p-5 overflow-auto bg-[radial-gradient(#27272a_1px,transparent_1px)] [background-size:18px_18px]"
        >
          <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }} className="space-y-5">
            {/* Node Raiz: Núcleo Orquestrador */}
            <div className="inline-flex items-center gap-3 px-4 py-3 rounded-xl border-2 border-amber-500/70 bg-zinc-900/95 shadow-[0_0_24px_rgba(245,158,11,0.18)]">
              <Sparkles className="w-5 h-5 text-amber-400" />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Núcleo Orquestrador
                </div>
                <div className="text-xs text-zinc-300">
                  Despacha microtrabalhos e ramificações dinâmicas ({graph.totalNodes} nodes)
                </div>
              </div>
            </div>

            {/* Subnúcleos conectados ao Núcleo */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-4 border-l-2 border-amber-500/30">
              {subcores.map((node) => {
                const st = STATUS_STYLE[node.status];
                const children = childrenByParent.get(node.taskId) || [];
                const isSelected = selectedTaskId === node.taskId;
                return (
                  <div
                    key={node.taskId}
                    onClick={() => setSelectedTaskId(node.taskId)}
                    className={`cursor-pointer rounded-xl border p-3 bg-zinc-900/90 transition-all ${st.border} ${
                      isSelected ? 'ring-2 ring-amber-400/70' : 'hover:border-zinc-500'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-zinc-100 truncate">{node.label}</div>
                        {node.recommendedModel && (
                          <div className="text-[10px] text-zinc-400 mt-0.5">
                            Modelo: <span className="text-amber-300/90">{node.recommendedModel}</span>
                          </div>
                        )}
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${st.badge}`}>
                        {st.label}
                      </span>
                    </div>

                    {node.summaryLog && (
                      <p className="text-[11px] text-zinc-400 mt-2 line-clamp-2">{node.summaryLog}</p>
                    )}

                    {/* Ramificações (Subtrabalhos filhos) */}
                    {children.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-zinc-800 space-y-1.5">
                        <div className="flex items-center gap-1 text-[10px] font-medium text-zinc-400">
                          <Layers className="w-3 h-3 text-amber-400" />
                          {children.length} ramificações
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {children.map((child) => {
                            const cst = STATUS_STYLE[child.status];
                            return (
                              <button
                                key={child.taskId}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedTaskId(child.taskId);
                                }}
                                className={`px-2 py-1 rounded-md border text-[10px] font-medium transition ${cst.border} ${cst.badge}`}
                              >
                                {child.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Inspetor Lateral do Node Selecionado */}
        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-zinc-800 bg-zinc-900/50 p-4 flex flex-col justify-between gap-4">
          {selectedNode ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-zinc-100">{selectedNode.label}</h4>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${STATUS_STYLE[selectedNode.status].badge}`}>
                  {STATUS_STYLE[selectedNode.status].label}
                </span>
              </div>

              <div className="text-xs text-zinc-400 space-y-1">
                <div>ID: <code className="text-zinc-300">{selectedNode.taskId}</code></div>
                <div>Tentativas: <span className="text-zinc-200">{selectedNode.attempts}</span></div>
                {selectedNode.durationMs !== undefined && (
                  <div>Duração: <span className="text-zinc-200">{selectedNode.durationMs}ms</span></div>
                )}
                {selectedNode.engineMode && (
                  <div>Motor v13: <span className="text-amber-300">{selectedNode.engineMode}</span></div>
                )}
              </div>

              {selectedNode.summaryLog && (
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-300">
                  {selectedNode.summaryLog}
                </div>
              )}

              {/* Prévia Parcial ao Vivo (Áudio, Vídeo ou Imagem) */}
              {typeof selectedNode.previewData?.audioUrl === 'string' && selectedNode.previewData.audioUrl && (
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-amber-400">Prévia de Áudio</div>
                  <audio controls src={selectedNode.previewData.audioUrl} className="w-full h-8" />
                </div>
              )}

              {typeof selectedNode.previewData?.videoUrl === 'string' && selectedNode.previewData.videoUrl && (
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-amber-400">Prévia de Vídeo</div>
                  <video controls src={selectedNode.previewData.videoUrl} className="w-full rounded-md max-h-48" />
                </div>
              )}

              {typeof selectedNode.previewData?.imageUrl === 'string' && selectedNode.previewData.imageUrl && (
                <div className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-amber-400">Prévia de Imagem</div>
                  <img src={selectedNode.previewData.imageUrl} alt={selectedNode.label} className="w-full rounded-md max-h-48 object-contain" />
                </div>
              )}

              {selectedNode.error && (
                <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{selectedNode.error}</span>
                </div>
              )}

              {isAdmin && selectedNode.output && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">Payload Output (ADM)</div>
                  <pre className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[10px] text-zinc-300 overflow-auto max-h-40">
                    {JSON.stringify(selectedNode.output, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-zinc-500 flex items-center gap-2">
              <Clock className="w-4 h-4" /> Selecione um node no canvas.
            </div>
          )}

          {selectedNode && (
            <div className="flex flex-col gap-2 pt-3 border-t border-zinc-800">
              {selectedNode.status === 'waiting_approval' && (
                <button
                  type="button"
                  disabled={Boolean(busyTaskId)}
                  onClick={() => runSingleNode(selectedNode, { approved: true })}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4" /> Aprovar Checkpoint
                </button>
              )}
              <button
                type="button"
                disabled={Boolean(busyTaskId)}
                onClick={() => setNodeDrawerOpen(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {busyTaskId === selectedNode.taskId ? 'Executando...' : 'Reexecutar só este Node'}
              </button>
            </div>
          )}
        </div>
      </div>

      <NewPlanAiDrawer
        open={nodeDrawerOpen}
        onClose={() => setNodeDrawerOpen(false)}
        uid={uid}
        brandId={brandId}
        isAdmin={isAdmin}
        title={`Reexecutar: ${selectedNode?.label || 'Node'}`}
        actionLabel="Reexecutar Node"
        onConfirmExecute={async (opts) => {
          if (!selectedNode) return;
          setProviderProfile(opts.providerProfile);
          await runSingleNode(selectedNode, {
            llmModel: opts.llmModel,
            userObservations: opts.userObservations,
          });
        }}
      />
    </div>
  );
}
