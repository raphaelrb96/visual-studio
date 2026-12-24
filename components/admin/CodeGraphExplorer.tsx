'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, RefreshCw, Search, Sparkles, X } from 'lucide-react';
import type {
  DomainId,
  GalaxyDomainMeta,
  GalaxyEdge,
  GalaxyNode,
} from '@/app/api/admin/code-graph/route';
import { CodeGraphFlowCanvas } from './CodeGraphFlowCanvas';

interface GalaxyPayload {
  nodes: GalaxyNode[];
  structureEdges: GalaxyEdge[];
  synapseEdges: GalaxyEdge[];
  domains: GalaxyDomainMeta[];
  stats: {
    totalFiles: number;
    totalSubmodules: number;
    totalDomains: number;
    totalSynapses: number;
  };
}

export function CodeGraphExplorer() {
  const [data, setData] = useState<GalaxyPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDomain, setSelectedDomain] = useState<DomainId | 'all'>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showSynapses, setShowSynapses] = useState(true);
  const [search, setSearch] = useState('');
  const [zoomCommand, setZoomCommand] = useState<{ level: 1 | 2 | 3; ts: number } | null>(null);

  const loadGalaxy = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/code-graph', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: GalaxyPayload = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar Galáxia de Código');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGalaxy();
  }, []);

  const nodeMap = useMemo(() => {
    const map = new Map<string, GalaxyNode>();
    data?.nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [data]);

  const domainMap = useMemo(() => {
    const map = new Map<DomainId, GalaxyDomainMeta>();
    data?.domains.forEach((d) => map.set(d.id, d));
    return map;
  }, [data]);

  const selectedNode = useMemo(
    () => (selectedNodeId ? nodeMap.get(selectedNodeId) || null : null),
    [nodeMap, selectedNodeId]
  );

  const selectedIncoming = useMemo(() => {
    if (!data || !selectedNodeId) return [];
    return data.synapseEdges
      .filter((e) => e.target === selectedNodeId)
      .map((e) => nodeMap.get(e.source))
      .filter((n): n is GalaxyNode => Boolean(n));
  }, [data, selectedNodeId, nodeMap]);

  const selectedOutgoing = useMemo(() => {
    if (!data || !selectedNodeId) return [];
    return data.synapseEdges
      .filter((e) => e.source === selectedNodeId)
      .map((e) => nodeMap.get(e.target))
      .filter((n): n is GalaxyNode => Boolean(n));
  }, [data, selectedNodeId, nodeMap]);

  const filteredNodes = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();

    return data.nodes.filter((n) => {
      if (n.level === 0) return true;
      if (selectedDomain !== 'all' && n.domain !== selectedDomain) return false;
      if (q) {
        if (n.level <= 2) return true;
        return (
          n.label.toLowerCase().includes(q) ||
          n.path.toLowerCase().includes(q) ||
          n.summary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [data, selectedDomain, search]);

  if (loading) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#050508] text-zinc-400 gap-3">
        <RefreshCw className="w-5 h-5 animate-spin text-[#F5B800]" />
        <span>Construindo a Galáxia de Conhecimento do Video Turbo...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#050508] p-6">
        <div className="p-6 rounded-2xl border border-red-500/30 bg-red-500/10 text-red-200 max-w-md text-center">
          <p className="font-medium">Erro ao carregar o mapa.</p>
          <p className="text-xs text-red-300/80 mt-1">{error}</p>
          <button
            onClick={loadGalaxy}
            className="mt-4 px-4 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-xs font-medium"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#050508] overflow-hidden">
      {/* Fullscreen Immersive Canvas */}
      <CodeGraphFlowCanvas
        nodes={filteredNodes}
        structureEdges={data.structureEdges}
        synapseEdges={data.synapseEdges}
        domains={data.domains}
        selectedNodeId={selectedNodeId}
        showSynapses={showSynapses}
        zoomCommand={zoomCommand}
        onSelectNode={setSelectedNodeId}
      />

      {/* Top-Left Floating Back Button + Title */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-2.5">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950/85 hover:bg-zinc-900 backdrop-blur-md border border-zinc-800 text-xs font-medium text-zinc-200 shadow-lg transition-colors"
        >
          <ArrowLeft className="w-4 h-4 text-[#F5B800]" />
          Voltar
        </Link>
        <div className="hidden sm:block px-3.5 py-1.5 rounded-xl bg-zinc-950/75 backdrop-blur-md border border-zinc-800/80">
          <div className="text-xs font-bold text-white">Galáxia Video Turbo</div>
          <div className="text-[10px] text-zinc-400">
            {data.stats.totalDomains} domínios · {data.stats.totalSubmodules} constelações ·{' '}
            {data.stats.totalFiles} estrelas
          </div>
        </div>
      </div>

      {/* Top-Right Floating Controls: 3 Zoom Levels + Search + Synapses */}
      <div className="absolute top-4 right-4 z-20 flex flex-wrap items-center justify-end gap-2 max-w-[65vw]">
        <div className="flex items-center rounded-xl bg-zinc-950/85 backdrop-blur-md border border-zinc-800 p-1 shadow-lg">
          <button
            onClick={() => setZoomCommand({ level: 1, ts: Date.now() })}
            className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-zinc-300 hover:text-white hover:bg-zinc-800"
          >
            1. Galáxia
          </button>
          <button
            onClick={() => setZoomCommand({ level: 2, ts: Date.now() })}
            className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-zinc-300 hover:text-white hover:bg-zinc-800"
          >
            2. Constelações
          </button>
          <button
            onClick={() => setZoomCommand({ level: 3, ts: Date.now() })}
            className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-zinc-300 hover:text-white hover:bg-zinc-800"
          >
            3. Estrelas
          </button>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar estrela..."
            className="pl-8 pr-3 py-1.5 rounded-xl bg-zinc-950/85 backdrop-blur-md border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#F5B800]/60 w-44 shadow-lg"
          />
        </div>

        <button
          onClick={() => setShowSynapses((v) => !v)}
          className={`px-3 py-1.5 rounded-xl text-xs font-medium border backdrop-blur-md shadow-lg flex items-center gap-1.5 ${
            showSynapses
              ? 'bg-[#F5B800]/15 text-[#F5B800] border-[#F5B800]/40'
              : 'bg-zinc-950/85 text-zinc-400 border-zinc-800 hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Sinapses
        </button>
      </div>

      {/* Bottom-Center Floating Conceptual Domain Pills */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-zinc-950/80 backdrop-blur-md border border-zinc-800/90 shadow-xl max-w-[90vw]">
        <button
          onClick={() => {
            setSelectedDomain('all');
            setZoomCommand({ level: 1, ts: Date.now() });
          }}
          className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
            selectedDomain === 'all'
              ? 'bg-white text-black'
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          Todos
        </button>
        {data.domains.map((dom) => (
          <button
            key={dom.id}
            onClick={() => {
              setSelectedDomain(dom.id);
              setSelectedNodeId(`dom:${dom.id}`);
              setZoomCommand({ level: 2, ts: Date.now() });
            }}
            className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1.5 transition-colors ${
              selectedDomain === dom.id
                ? 'bg-zinc-800 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: dom.color }} />
            {dom.name}
          </button>
        ))}
      </div>

      {/* Floating Corner Detail Container (one at a time) */}
      {selectedNode && (
        <div
          className="absolute top-16 right-4 z-30 w-80 max-h-[70vh] overflow-y-auto rounded-2xl border border-zinc-700/90 bg-zinc-950/95 backdrop-blur-xl p-4 shadow-2xl"
          style={{
            boxShadow: `0 16px 48px -12px rgba(0,0,0,0.9), 0 0 0 1px ${
              (selectedNode.domain === 'core'
                ? '#F5B800'
                : domainMap.get(selectedNode.domain)?.color) || '#52525b'
            }55`,
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold"
              style={{
                color:
                  selectedNode.domain === 'core'
                    ? '#F5B800'
                    : domainMap.get(selectedNode.domain)?.color || '#a1a1aa',
                backgroundColor: `${
                  selectedNode.domain === 'core'
                    ? '#F5B800'
                    : domainMap.get(selectedNode.domain)?.color || '#52525b'
                }20`,
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor:
                    selectedNode.domain === 'core'
                      ? '#F5B800'
                      : domainMap.get(selectedNode.domain)?.color || '#a1a1aa',
                }}
              />
              {selectedNode.domain === 'core'
                ? 'Núcleo'
                : domainMap.get(selectedNode.domain)?.name || selectedNode.domain}{' '}
              · Nível {selectedNode.level}
            </span>
            <button
              onClick={() => setSelectedNodeId(null)}
              className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              title="Fechar detalhes"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h3 className="text-sm font-bold text-white mt-2 break-words">{selectedNode.label}</h3>
          <p className="text-[10px] font-mono text-zinc-500 break-all mt-0.5">
            {selectedNode.path}
          </p>

          <p className="text-xs text-zinc-300 mt-2.5 leading-relaxed">{selectedNode.summary}</p>

          <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400">
            {selectedNode.level < 3 ? (
              <span>{selectedNode.childrenCount} elementos conectados</span>
            ) : (
              <span>{selectedNode.lines} linhas de código</span>
            )}
            {selectedNode.level === 3 && (
              <div className="flex items-center gap-2.5">
                <span className="text-emerald-400 font-medium">↓ {selectedNode.inDegree}</span>
                <span className="text-sky-400 font-medium">↑ {selectedNode.outDegree}</span>
              </div>
            )}
          </div>

          {selectedNode.level === 3 &&
            (selectedIncoming.length > 0 || selectedOutgoing.length > 0) && (
              <div className="mt-3 pt-3 border-t border-zinc-800/80 space-y-3 text-[11px]">
                {selectedIncoming.length > 0 && (
                  <div>
                    <div className="text-emerald-400 font-medium flex items-center gap-1 mb-1.5">
                      <ArrowLeft className="w-3 h-3" /> Recebe chamadas de ({selectedIncoming.length})
                    </div>
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {selectedIncoming.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => setSelectedNodeId(n.id)}
                          className="w-full text-left px-2 py-1 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 text-[10px] font-mono text-zinc-300 truncate"
                        >
                          {n.path}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {selectedOutgoing.length > 0 && (
                  <div>
                    <div className="text-sky-400 font-medium flex items-center gap-1 mb-1.5">
                      <ArrowRight className="w-3 h-3" /> Conversa com ({selectedOutgoing.length})
                    </div>
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {selectedOutgoing.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => setSelectedNodeId(n.id)}
                          className="w-full text-left px-2 py-1 rounded-lg bg-zinc-900/80 hover:bg-zinc-800 text-[10px] font-mono text-zinc-300 truncate"
                        >
                          {n.path}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
        </div>
      )}
    </div>
  );
}
