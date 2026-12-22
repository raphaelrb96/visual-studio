'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Layers,
  Network,
  RefreshCw,
  Search,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  CodeGraphEdge,
  CodeGraphLayer,
  CodeGraphNode,
  LayerId,
} from '@/app/api/admin/code-graph/route';

interface GraphPayload {
  nodes: CodeGraphNode[];
  edges: CodeGraphEdge[];
  layers: CodeGraphLayer[];
  stats: {
    totalFiles: number;
    totalEdges: number;
    coreFiles: number;
  };
}

export function CodeGraphExplorer() {
  const [data, setData] = useState<GraphPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'layers' | 'graph'>('layers');
  const [selectedLayer, setSelectedLayer] = useState<LayerId | 'all'>('all');
  const [onlyCore, setOnlyCore] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Pan & zoom for SVG graph
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);

  const loadGraph = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/code-graph', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: GraphPayload = await res.json();
      setData(json);
      if (!selectedNodeId && json.nodes.length > 0) {
        const firstCore = json.nodes.find((n) => n.isCore) || json.nodes[0];
        setSelectedNodeId(firstCore.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar Code Graph');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGraph();
  }, []);

  const layerMap = useMemo(() => {
    const map = new Map<LayerId, CodeGraphLayer>();
    data?.layers.forEach((l) => map.set(l.id, l));
    return map;
  }, [data]);

  const filteredNodes = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.nodes.filter((n) => {
      if (selectedLayer !== 'all' && n.layer !== selectedLayer) return false;
      if (onlyCore && !q && !n.isCore) return false;
      if (q && !n.path.toLowerCase().includes(q) && !n.summary.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data, selectedLayer, onlyCore, search]);

  const visibleNodeSet = useMemo(() => new Set(filteredNodes.map((n) => n.id)), [filteredNodes]);

  const filteredEdges = useMemo(() => {
    if (!data) return [];
    return data.edges.filter(
      (e) => visibleNodeSet.has(e.source) && visibleNodeSet.has(e.target)
    );
  }, [data, visibleNodeSet]);

  const selectedNode = useMemo(
    () => data?.nodes.find((n) => n.id === selectedNodeId) || null,
    [data, selectedNodeId]
  );

  const selectedIncoming = useMemo(() => {
    if (!data || !selectedNodeId) return [];
    return data.edges
      .filter((e) => e.target === selectedNodeId)
      .map((e) => data.nodes.find((n) => n.id === e.source))
      .filter((n): n is CodeGraphNode => Boolean(n));
  }, [data, selectedNodeId]);

  const selectedOutgoing = useMemo(() => {
    if (!data || !selectedNodeId) return [];
    return data.edges
      .filter((e) => e.source === selectedNodeId)
      .map((e) => data.nodes.find((n) => n.id === e.target))
      .filter((n): n is CodeGraphNode => Boolean(n));
  }, [data, selectedNodeId]);

  // Deterministic radial-by-layer layout for SVG graph
  const nodePositions = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    const byLayer = new Map<LayerId, CodeGraphNode[]>();
    filteredNodes.forEach((n) => {
      const list = byLayer.get(n.layer) || [];
      list.push(n);
      byLayer.set(n.layer, list);
    });

    const layerKeys = Array.from(byLayer.keys());
    const cx = 600;
    const cy = 380;
    const groupRadius = Math.max(180, layerKeys.length * 36);

    layerKeys.forEach((layerId, li) => {
      const angle = (li / Math.max(1, layerKeys.length)) * Math.PI * 2 - Math.PI / 2;
      const gx = cx + Math.cos(angle) * groupRadius;
      const gy = cy + Math.sin(angle) * groupRadius;
      const items = byLayer.get(layerId) || [];
      items.forEach((node, ni) => {
        const subAngle = (ni / Math.max(1, items.length)) * Math.PI * 2;
        const subR = items.length === 1 ? 0 : Math.min(120, 35 + items.length * 8);
        pos.set(node.id, {
          x: gx + Math.cos(subAngle) * subR,
          y: gy + Math.sin(subAngle) * subR,
        });
      });
    });

    return pos;
  }, [filteredNodes]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[70vh] text-zinc-400 gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#F5B800]" />
        <span>Mapeando arquivos e dependências reais do Visual Studio...</span>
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
            <Network className="w-5 h-5 text-[#F5B800]" />
            Code Graph — Mapa de Aprendizado
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            {data.stats.totalFiles} arquivos indexados · {data.stats.totalEdges} conexões reais ·{' '}
            {data.stats.coreFiles} módulos principais
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar arquivo ou função..."
              className="pl-9 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#F5B800]/60 w-56"
            />
          </div>

          <button
            onClick={() => setOnlyCore((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors flex items-center gap-1.5 ${
              onlyCore
                ? 'bg-[#F5B800]/15 text-[#F5B800] border-[#F5B800]/40'
                : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-zinc-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {onlyCore ? 'Somente Núcleo' : 'Todos os Arquivos'}
          </button>

          <div className="flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5">
            <button
              onClick={() => setViewMode('layers')}
              className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 ${
                viewMode === 'layers' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Camadas (Didático)
            </button>
            <button
              onClick={() => setViewMode('graph')}
              className={`px-3 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 ${
                viewMode === 'graph' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              Grafo (Conexões)
            </button>
          </div>

          <button
            onClick={loadGraph}
            title="Reanalisar arquivos"
            className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Layer Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSelectedLayer('all')}
          className={`px-3 py-1 rounded-full text-xs font-medium border ${
            selectedLayer === 'all'
              ? 'bg-white text-black border-white'
              : 'bg-zinc-900/70 text-zinc-400 border-zinc-800 hover:text-white'
          }`}
        >
          Todas ({data.stats.totalFiles})
        </button>
        {data.layers
          .filter((l) => l.count > 0)
          .map((layer) => (
            <button
              key={layer.id}
              onClick={() => setSelectedLayer(layer.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium border flex items-center gap-1.5 transition-colors ${
                selectedLayer === layer.id
                  ? 'bg-zinc-800 text-white border-zinc-600'
                  : 'bg-zinc-900/60 text-zinc-400 border-zinc-800/80 hover:text-zinc-200'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: layer.color }}
              />
              {layer.name} ({layer.count})
            </button>
          ))}
      </div>

      {/* Main Split: Visualization + Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-2xl border border-zinc-800/80 bg-zinc-950/80 overflow-hidden min-h-[540px]">
          {viewMode === 'layers' ? (
            <div className="p-4 space-y-4 max-h-[680px] overflow-y-auto">
              {data.layers
                .filter((l) => selectedLayer === 'all' || l.id === selectedLayer)
                .map((layer) => {
                  const nodesInLayer = filteredNodes.filter((n) => n.layer === layer.id);
                  if (nodesInLayer.length === 0) return null;
                  return (
                    <div
                      key={layer.id}
                      className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3.5"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: layer.color }}
                          />
                          <h2 className="text-sm font-semibold text-white">{layer.name}</h2>
                        </div>
                        <span className="text-xs text-zinc-500">{nodesInLayer.length} exibidos</span>
                      </div>
                      <p className="text-xs text-zinc-400 mb-3">{layer.description}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {nodesInLayer.map((node) => {
                          const active = node.id === selectedNodeId;
                          return (
                            <button
                              key={node.id}
                              onClick={() => setSelectedNodeId(node.id)}
                              className={`text-left p-2.5 rounded-lg border transition-all ${
                                active
                                  ? 'bg-[#F5B800]/10 border-[#F5B800]/60'
                                  : 'bg-zinc-950/80 border-zinc-800/80 hover:border-zinc-700'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-mono font-semibold text-zinc-100 truncate">
                                  {node.label}
                                </span>
                                <span className="text-[10px] text-zinc-500 shrink-0">
                                  ↓{node.inDegree} ↑{node.outDegree}
                                </span>
                              </div>
                              <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2">
                                {node.summary}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
            </div>
          ) : (
            <div className="relative h-[620px] select-none">
              <div className="absolute top-3 right-3 z-10 flex items-center gap-1 bg-zinc-900/90 border border-zinc-800 rounded-lg p-1">
                <button
                  onClick={() => setZoom((z) => Math.min(2.2, z + 0.2))}
                  className="p-1.5 text-zinc-300 hover:text-white"
                  title="Aumentar zoom"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setZoom((z) => Math.max(0.4, z - 0.2))}
                  className="p-1.5 text-zinc-300 hover:text-white"
                  title="Diminuir zoom"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="px-2 py-1 text-[11px] text-zinc-400 hover:text-white"
                >
                  Reset
                </button>
              </div>

              <svg
                className="w-full h-full cursor-grab active:cursor-grabbing"
                onMouseDown={(e) => setDragging({ x: e.clientX - pan.x, y: e.clientY - pan.y })}
                onMouseMove={(e) => {
                  if (dragging) setPan({ x: e.clientX - dragging.x, y: e.clientY - dragging.y });
                }}
                onMouseUp={() => setDragging(null)}
                onMouseLeave={() => setDragging(null)}
              >
                <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                  {filteredEdges.map((edge, idx) => {
                    const s = nodePositions.get(edge.source);
                    const t = nodePositions.get(edge.target);
                    if (!s || !t) return null;
                    const highlighted =
                      edge.source === selectedNodeId || edge.target === selectedNodeId;
                    return (
                      <line
                        key={`${edge.source}-${edge.target}-${idx}`}
                        x1={s.x}
                        y1={s.y}
                        x2={t.x}
                        y2={t.y}
                        stroke={highlighted ? '#F5B800' : '#27272a'}
                        strokeWidth={highlighted ? 1.8 : 0.8}
                        strokeOpacity={highlighted ? 0.9 : 0.55}
                      />
                    );
                  })}

                  {filteredNodes.map((node) => {
                    const p = nodePositions.get(node.id);
                    if (!p) return null;
                    const layer = layerMap.get(node.layer);
                    const active = node.id === selectedNodeId;
                    const r = active ? 9 : node.isCore ? 7 : 4.5;
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${p.x}, ${p.y})`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedNodeId(node.id);
                        }}
                        className="cursor-pointer"
                      >
                        <circle
                          r={r}
                          fill={layer?.color || '#71717a'}
                          stroke={active ? '#ffffff' : '#09090b'}
                          strokeWidth={active ? 2.5 : 1.2}
                        />
                        {(active || node.isCore) && (
                          <text
                            y={r + 11}
                            textAnchor="middle"
                            className="fill-zinc-300 text-[9px] font-mono pointer-events-none"
                          >
                            {node.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              </svg>
            </div>
          )}
        </div>

        {/* Inspector Panel */}
        <div className="lg:col-span-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4 flex flex-col gap-4 max-h-[680px] overflow-y-auto">
          {selectedNode ? (
            <>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: layerMap.get(selectedNode.layer)?.color }}
                  />
                  <span className="text-xs font-medium text-zinc-400">
                    {layerMap.get(selectedNode.layer)?.name}
                  </span>
                </div>
                <h2 className="text-base font-bold text-white font-mono break-all">
                  {selectedNode.label}
                </h2>
                <p className="text-[11px] font-mono text-zinc-500 break-all mt-0.5">
                  {selectedNode.path}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800/80 text-xs text-zinc-300 leading-relaxed">
                {selectedNode.summary}
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="text-sm font-bold text-white">{selectedNode.lines}</div>
                  <div className="text-[10px] text-zinc-500">Linhas</div>
                </div>
                <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="text-sm font-bold text-emerald-400">{selectedNode.inDegree}</div>
                  <div className="text-[10px] text-zinc-500">Quem usa</div>
                </div>
                <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-800/80">
                  <div className="text-sm font-bold text-sky-400">{selectedNode.outDegree}</div>
                  <div className="text-[10px] text-zinc-500">Importa</div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5 mb-2">
                  <ArrowLeft className="w-3.5 h-3.5 text-emerald-400" />
                  Quem importa este arquivo ({selectedIncoming.length})
                </h3>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {selectedIncoming.length === 0 ? (
                    <p className="text-xs text-zinc-500">Nenhum arquivo interno importa este.</p>
                  ) : (
                    selectedIncoming.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => setSelectedNodeId(n.id)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950/70 hover:bg-zinc-800/70 border border-zinc-800/60 text-xs font-mono text-zinc-300 truncate"
                      >
                        {n.path}
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5 mb-2">
                  <ArrowRight className="w-3.5 h-3.5 text-sky-400" />
                  O que este arquivo importa ({selectedOutgoing.length})
                </h3>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {selectedOutgoing.length === 0 ? (
                    <p className="text-xs text-zinc-500">Sem imports internos mapeados.</p>
                  ) : (
                    selectedOutgoing.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => setSelectedNodeId(n.id)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg bg-zinc-950/70 hover:bg-zinc-800/70 border border-zinc-800/60 text-xs font-mono text-zinc-300 truncate"
                      >
                        {n.path}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-zinc-500">Selecione um módulo no mapa para inspecionar.</p>
          )}
        </div>
      </div>
    </div>
  );
}
