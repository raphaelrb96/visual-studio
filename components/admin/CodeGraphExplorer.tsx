'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Compass,
  FolderOpen,
  Minimize2,
  RefreshCw,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  CodeGraphEdge,
  CodeGraphLayer,
  CodeGraphNode,
  LayerId,
} from '@/app/api/admin/code-graph/route';
import { LEARNING_TRAILS, type LearningTrail } from '@/lib/admin/code-graph-layout';
import { CodeGraphFlowCanvas } from './CodeGraphFlowCanvas';

interface GraphPayload {
  nodes: CodeGraphNode[];
  hierarchyEdges: CodeGraphEdge[];
  synapseEdges: CodeGraphEdge[];
  layers: CodeGraphLayer[];
  stats: {
    totalFiles: number;
    totalFolders: number;
    totalSynapses: number;
    coreFiles: number;
  };
}

export function CodeGraphExplorer() {
  const [data, setData] = useState<GraphPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [simpleMode, setSimpleMode] = useState(true);
  const [showSynapses, setShowSynapses] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set(['root']));
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('root');
  const [activeTrailId, setActiveTrailId] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const loadGraph = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/code-graph', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: GraphPayload = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar Code Graph');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
  }, []);

  const nodeMap = useMemo(() => {
    const map = new Map<string, CodeGraphNode>();
    data?.nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [data]);

  const layerMap = useMemo(() => {
    const map = new Map<LayerId, CodeGraphLayer>();
    data?.layers.forEach((l) => map.set(l.id, l));
    return map;
  }, [data]);

  const toggleExpand = useCallback((id: string) => {
    setActiveTrailId(null);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const collapseAll = () => {
    setActiveTrailId(null);
    setSearch('');
    setExpandedIds(new Set(['root']));
    setSelectedNodeId('root');
  };

  const activateTrail = (trail: LearningTrail) => {
    setSearch('');
    setActiveTrailId(trail.id);
    setExpandedIds(new Set(trail.expandIds));
    setSelectedNodeId(trail.focusNodeIds[0] || 'root');
  };

  const focusIds = useMemo(() => {
    if (!activeTrailId) return new Set<string>();
    const trail = LEARNING_TRAILS.find((t) => t.id === activeTrailId);
    return new Set(trail?.focusNodeIds || []);
  }, [activeTrailId]);

  // Visible nodes: root + any node whose parent is in expandedIds (or matched by search)
  const visibleNodes = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();

    if (!q) {
      return data.nodes.filter(
        (n) => n.kind === 'root' || (n.parentId && expandedIds.has(n.parentId))
      );
    }

    // Search mode: find matches and include all their ancestors so the tree stays connected
    const matched = data.nodes.filter(
      (n) =>
        n.label.toLowerCase().includes(q) ||
        n.simpleLabel.toLowerCase().includes(q) ||
        n.path.toLowerCase().includes(q) ||
        n.simpleSummary.toLowerCase().includes(q)
    );

    const includeSet = new Set<string>(['root']);
    for (const m of matched.slice(0, 25)) {
      let cur: CodeGraphNode | undefined = m;
      while (cur) {
        includeSet.add(cur.id);
        cur = cur.parentId ? nodeMap.get(cur.parentId) : undefined;
      }
    }

    return data.nodes.filter((n) => includeSet.has(n.id));
  }, [data, expandedIds, search, nodeMap]);

  const selectedNode = useMemo(
    () => (selectedNodeId ? nodeMap.get(selectedNodeId) || null : null),
    [nodeMap, selectedNodeId]
  );

  const selectedIncoming = useMemo(() => {
    if (!data || !selectedNodeId) return [];
    return data.synapseEdges
      .filter((e) => e.target === selectedNodeId)
      .map((e) => nodeMap.get(e.source))
      .filter((n): n is CodeGraphNode => Boolean(n));
  }, [data, selectedNodeId, nodeMap]);

  const selectedOutgoing = useMemo(() => {
    if (!data || !selectedNodeId) return [];
    return data.synapseEdges
      .filter((e) => e.source === selectedNodeId)
      .map((e) => nodeMap.get(e.target))
      .filter((n): n is CodeGraphNode => Boolean(n));
  }, [data, selectedNodeId, nodeMap]);

  const jumpToNode = (id: string) => {
    // Expand all ancestors so the target node becomes visible
    const nextExpanded = new Set(expandedIds);
    let cur = nodeMap.get(id);
    while (cur && cur.parentId) {
      nextExpanded.add(cur.parentId);
      cur = nodeMap.get(cur.parentId);
    }
    setExpandedIds(nextExpanded);
    setSelectedNodeId(id);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[70vh] text-zinc-400 gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#F5B800]" />
        <span>Montando o Cérebro Neural do Visual Studio...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-6 rounded-xl border border-red-500/30 bg-red-500/10 text-red-200">
        <p className="font-medium">Não foi possível gerar o Code Graph.</p>
        <p className="text-sm text-red-300/80 mt-1">{error}</p>
        <button
          onClick={loadGraph}
          className="mt-3 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-sm"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800/80">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <Brain className="w-5 h-5 text-[#F5B800]" />
            Cérebro do Visual Studio
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            {data.stats.totalFolders} pastas · {data.stats.totalFiles} peças ·{' '}
            {data.stats.totalSynapses} conversas (sinapses)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar peça ou pasta..."
              className="pl-9 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#F5B800]/60 w-52"
            />
          </div>

          <button
            onClick={() => setSimpleMode((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 ${
              simpleMode
                ? 'bg-[#F5B800]/15 text-[#F5B800] border-[#F5B800]/40'
                : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {simpleMode ? 'Modo Simples (12 anos)' : 'Modo Técnico'}
          </button>

          <button
            onClick={() => setShowSynapses((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              showSynapses
                ? 'bg-zinc-800 text-white border-zinc-600'
                : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200'
            }`}
          >
            {showSynapses ? 'Sinapses: Ligadas' : 'Sinapses: Ocultas'}
          </button>

          <button
            onClick={collapseAll}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-zinc-950 border border-zinc-800 text-zinc-300 hover:text-white flex items-center gap-1.5"
            title="Voltar para a visão inicial limpa"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            Recolher Tudo
          </button>
        </div>
      </div>

      {/* Guided Learning Trails */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-zinc-400 flex items-center gap-1.5 mr-1">
          <Compass className="w-4 h-4 text-[#F5B800]" />
          Trilhas Guiadas:
        </span>
        {LEARNING_TRAILS.map((trail) => {
          const active = activeTrailId === trail.id;
          return (
            <button
              key={trail.id}
              onClick={() => activateTrail(trail)}
              title={trail.subtitle}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                active
                  ? 'bg-zinc-800 text-white border-[#F5B800]/70 shadow-sm'
                  : 'bg-zinc-900/60 text-zinc-300 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              {trail.title}
            </button>
          );
        })}
      </div>

      {/* Main Split: Neural Canvas + Didactic Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-2xl border border-zinc-800/80 bg-[#060609] overflow-hidden">
          <CodeGraphFlowCanvas
            visibleNodes={visibleNodes}
            hierarchyEdges={data.hierarchyEdges}
            synapseEdges={data.synapseEdges}
            layers={data.layers}
            expandedIds={expandedIds}
            selectedNodeId={selectedNodeId}
            focusIds={focusIds}
            simpleMode={simpleMode}
            showSynapses={showSynapses}
            onSelectNode={setSelectedNodeId}
            onToggleExpand={toggleExpand}
          />
        </div>

        {/* Didactic Inspector */}
        <div className="lg:col-span-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4 flex flex-col gap-4 max-h-[650px] overflow-y-auto">
          {selectedNode ? (
            <>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: layerMap.get(selectedNode.layer)?.color }}
                  />
                  <span className="text-xs font-medium text-zinc-400">
                    {simpleMode
                      ? layerMap.get(selectedNode.layer)?.simpleName
                      : layerMap.get(selectedNode.layer)?.name}
                  </span>
                </div>
                <h2 className="text-base font-bold text-white break-words">
                  {simpleMode ? selectedNode.simpleLabel : selectedNode.label}
                </h2>
                <p className="text-[11px] font-mono text-zinc-500 break-all mt-0.5">
                  {selectedNode.path}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800/80 text-xs text-zinc-200 leading-relaxed">
                {simpleMode ? selectedNode.simpleSummary : selectedNode.summary}
              </div>

              {selectedNode.parentId && nodeMap.get(selectedNode.parentId) && (
                <button
                  onClick={() => jumpToNode(selectedNode.parentId!)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-950/70 hover:bg-zinc-800/70 border border-zinc-800/80 text-xs text-zinc-300"
                >
                  <span className="flex items-center gap-2 truncate">
                    <FolderOpen className="w-3.5 h-3.5 text-[#F5B800] shrink-0" />
                    <span className="truncate">
                      Mora dentro de:{' '}
                      <strong className="text-white">
                        {simpleMode
                          ? nodeMap.get(selectedNode.parentId)!.simpleLabel
                          : nodeMap.get(selectedNode.parentId)!.label}
                      </strong>
                    </span>
                  </span>
                </button>
              )}

              {selectedNode.kind === 'file' && (
                <>
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5 mb-2">
                      <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
                      {simpleMode
                        ? `Quem pede ajuda para esta peça (${selectedIncoming.length})`
                        : `Quem importa este arquivo (${selectedIncoming.length})`}
                    </h3>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {selectedIncoming.length === 0 ? (
                        <p className="text-xs text-zinc-500">Nenhuma peça interna chama esta.</p>
                      ) : (
                        selectedIncoming.map((n) => (
                          <button
                            key={n.id}
                            onClick={() => jumpToNode(n.id)}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950/70 hover:bg-zinc-800/70 border border-zinc-800/60 text-xs text-zinc-200 truncate"
                          >
                            {simpleMode ? n.simpleLabel : n.path}
                          </button>
                        ))
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5 mb-2">
                      <ArrowRight className="w-3.5 h-3.5 text-sky-400" />
                      {simpleMode
                        ? `De quem esta peça precisa (${selectedOutgoing.length})`
                        : `O que este arquivo importa (${selectedOutgoing.length})`}
                    </h3>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {selectedOutgoing.length === 0 ? (
                        <p className="text-xs text-zinc-500">Não precisa de outras peças internas.</p>
                      ) : (
                        selectedOutgoing.map((n) => (
                          <button
                            key={n.id}
                            onClick={() => jumpToNode(n.id)}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950/70 hover:bg-zinc-800/70 border border-zinc-800/60 text-xs text-zinc-200 truncate"
                          >
                            {simpleMode ? n.simpleLabel : n.path}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </>
          ) : (
            <p className="text-xs text-zinc-500">Clique em qualquer neurônio para explorar.</p>
          )}
        </div>
      </div>
    </div>
  );
}
