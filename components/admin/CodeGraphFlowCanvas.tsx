'use client';

import React, { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  type Node,
  type Edge,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Brain, ChevronDown, ChevronRight, FileCode2, Folder } from 'lucide-react';
import type {
  CodeGraphEdge,
  CodeGraphLayer,
  CodeGraphNode,
  LayerId,
} from '@/app/api/admin/code-graph/route';
import { computeNeuralRadialLayout } from '@/lib/admin/code-graph-layout';

interface NeuralNodeData extends Record<string, unknown> {
  node: CodeGraphNode;
  layerColor: string;
  layerName: string;
  simpleMode: boolean;
  isExpanded: boolean;
  isSelected: boolean;
  isConnected: boolean;
  isDimmed: boolean;
  onToggleExpand: (id: string) => void;
}

function BrainRootNode({ data }: NodeProps<Node<NeuralNodeData>>) {
  const { node, simpleMode, isSelected } = data;
  return (
    <div
      className={`w-[240px] rounded-full border-2 bg-zinc-950/95 px-5 py-4 text-center shadow-2xl transition-all ${
        isSelected
          ? 'border-[#F5B800] ring-4 ring-[#F5B800]/25'
          : 'border-[#F5B800]/70 hover:border-[#F5B800]'
      }`}
    >
      <Handle type="source" position={Position.Right} className="!opacity-0" />
      <Handle type="target" position={Position.Left} className="!opacity-0" />
      <div className="mx-auto w-9 h-9 rounded-full bg-[#F5B800]/20 flex items-center justify-center mb-1.5">
        <Brain className="w-5 h-5 text-[#F5B800]" />
      </div>
      <div className="text-sm font-bold text-white">
        {simpleMode ? node.simpleLabel : node.label}
      </div>
      <p className="text-[11px] text-zinc-400 mt-1 leading-snug">
        {simpleMode ? node.simpleSummary : node.summary}
      </p>
    </div>
  );
}

function FolderNeuronNode({ data }: NodeProps<Node<NeuralNodeData>>) {
  const {
    node,
    layerColor,
    simpleMode,
    isExpanded,
    isSelected,
    isConnected,
    isDimmed,
    onToggleExpand,
  } = data;

  return (
    <div
      className={`w-[260px] rounded-2xl border bg-zinc-950/95 backdrop-blur-md p-3 shadow-xl transition-all ${
        isSelected
          ? 'border-[#F5B800] ring-2 ring-[#F5B800]/30'
          : isConnected
          ? 'border-zinc-400 bg-zinc-900/95'
          : 'border-zinc-800 hover:border-zinc-600'
      } ${isDimmed ? 'opacity-35' : 'opacity-100'}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !border-2 !border-zinc-950"
        style={{ backgroundColor: layerColor }}
      />
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${layerColor}20`, color: layerColor }}
          >
            <Folder className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              {simpleMode ? node.simpleLabel : node.label}
            </div>
            <div className="text-[10px] text-zinc-500 font-mono truncate">
              {node.childrenCount} {node.childrenCount === 1 ? 'item dentro' : 'itens dentro'}
            </div>
          </div>
        </div>

        {node.childrenCount > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand(node.id);
            }}
            className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700/80 flex items-center gap-1 shrink-0"
          >
            {isExpanded ? (
              <>
                <ChevronDown className="w-3 h-3" />
                Fechar
              </>
            ) : (
              <>
                <ChevronRight className="w-3 h-3" />
                Abrir
              </>
            )}
          </button>
        )}
      </div>

      <p className="text-[11px] text-zinc-400 mt-2 line-clamp-2 leading-relaxed">
        {simpleMode ? node.simpleSummary : node.summary}
      </p>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !border-2 !border-zinc-950"
        style={{ backgroundColor: layerColor }}
      />
    </div>
  );
}

function FileNeuronNode({ data }: NodeProps<Node<NeuralNodeData>>) {
  const { node, layerColor, layerName, simpleMode, isSelected, isConnected, isDimmed } = data;

  return (
    <div
      className={`w-[250px] rounded-xl border bg-zinc-950/95 backdrop-blur-md p-3 shadow-lg transition-all ${
        isSelected
          ? 'border-[#F5B800] ring-2 ring-[#F5B800]/30'
          : isConnected
          ? 'border-zinc-400 bg-zinc-900/95'
          : 'border-zinc-800/90 hover:border-zinc-700'
      } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2 !h-2 !border-2 !border-zinc-950"
        style={{ backgroundColor: layerColor }}
      />

      <div className="flex items-center justify-between gap-2 mb-1">
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium"
          style={{
            color: layerColor,
            backgroundColor: `${layerColor}18`,
          }}
        >
          <FileCode2 className="w-3 h-3" />
          {layerName}
        </span>
        {node.isCore && (
          <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#F5B800]/15 text-[#F5B800] font-semibold">
            Essencial
          </span>
        )}
      </div>

      <div className="text-xs font-bold text-white truncate">
        {simpleMode ? node.simpleLabel : node.label}
      </div>
      {!simpleMode && (
        <div className="font-mono text-[10px] text-zinc-500 truncate">{node.path}</div>
      )}

      <p className="text-[11px] text-zinc-300/90 mt-1.5 line-clamp-2 leading-relaxed">
        {simpleMode ? node.simpleSummary : node.summary}
      </p>

      <div className="mt-2 pt-1.5 border-t border-zinc-800/80 flex items-center justify-between text-[10px] text-zinc-400">
        <span>{node.lines} linhas</span>
        <div className="flex items-center gap-2">
          <span className="text-emerald-400" title="Quem pede ajuda para esta peça">
            ↓ {node.inDegree}
          </span>
          <span className="text-sky-400" title="De quem esta peça precisa">
            ↑ {node.outDegree}
          </span>
        </div>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2 !h-2 !border-2 !border-zinc-950"
        style={{ backgroundColor: layerColor }}
      />
    </div>
  );
}

const nodeTypes = {
  brainRoot: BrainRootNode,
  folderNeuron: FolderNeuronNode,
  fileNeuron: FileNeuronNode,
};

interface CodeGraphFlowCanvasProps {
  visibleNodes: CodeGraphNode[];
  hierarchyEdges: CodeGraphEdge[];
  synapseEdges: CodeGraphEdge[];
  layers: CodeGraphLayer[];
  expandedIds: Set<string>;
  selectedNodeId: string | null;
  focusIds: Set<string>;
  simpleMode: boolean;
  showSynapses: boolean;
  onSelectNode: (id: string) => void;
  onToggleExpand: (id: string) => void;
}

export function CodeGraphFlowCanvas({
  visibleNodes,
  hierarchyEdges,
  synapseEdges,
  layers,
  expandedIds,
  selectedNodeId,
  focusIds,
  simpleMode,
  showSynapses,
  onSelectNode,
  onToggleExpand,
}: CodeGraphFlowCanvasProps) {
  const layerMap = useMemo(() => {
    const map = new Map<LayerId, CodeGraphLayer>();
    layers.forEach((l) => map.set(l.id, l));
    return map;
  }, [layers]);

  const positions = useMemo(() => computeNeuralRadialLayout(visibleNodes), [visibleNodes]);

  const activeSelection = useMemo(() => {
    const set = new Set<string>(focusIds);
    if (selectedNodeId) set.add(selectedNodeId);
    return set;
  }, [focusIds, selectedNodeId]);

  const connectedIds = useMemo(() => {
    const set = new Set<string>();
    if (activeSelection.size === 0) return set;
    synapseEdges.forEach((e) => {
      if (activeSelection.has(e.source)) set.add(e.target);
      if (activeSelection.has(e.target)) set.add(e.source);
    });
    return set;
  }, [synapseEdges, activeSelection]);

  const flowNodes: Node<NeuralNodeData>[] = useMemo(() => {
    return visibleNodes.map((node) => {
      const layerMeta = layerMap.get(node.layer);
      const pos = positions.get(node.id) || { x: 0, y: 0 };
      const isSelected = activeSelection.has(node.id);
      const isConnected = connectedIds.has(node.id);
      const isDimmed =
        activeSelection.size > 0 && !isSelected && !isConnected && node.kind !== 'root';

      const type =
        node.kind === 'root'
          ? 'brainRoot'
          : node.kind === 'folder'
          ? 'folderNeuron'
          : 'fileNeuron';

      return {
        id: node.id,
        type,
        position: pos,
        data: {
          node,
          layerColor: layerMeta?.color || '#71717a',
          layerName: simpleMode
            ? layerMeta?.simpleName || node.layer
            : layerMeta?.name || node.layer,
          simpleMode,
          isExpanded: expandedIds.has(node.id),
          isSelected,
          isConnected,
          isDimmed,
          onToggleExpand,
        },
      };
    });
  }, [
    visibleNodes,
    layerMap,
    positions,
    activeSelection,
    connectedIds,
    simpleMode,
    expandedIds,
    onToggleExpand,
  ]);

  const flowEdges: Edge[] = useMemo(() => {
    const visibleSet = new Set(visibleNodes.map((n) => n.id));
    const nodeLayerMap = new Map(visibleNodes.map((n) => [n.id, n.layer]));

    // 1. Solid structural hierarchy edges (Parent -> Child)
    const hEdges: Edge[] = hierarchyEdges
      .filter((e) => visibleSet.has(e.source) && visibleSet.has(e.target))
      .map((e) => {
        const targetLayer = nodeLayerMap.get(e.target) || 'other';
        const color = layerMap.get(targetLayer)?.color || '#52525b';
        return {
          id: `h:${e.source}->${e.target}`,
          source: e.source,
          target: e.target,
          type: 'smoothstep',
          style: {
            stroke: color,
            strokeWidth: 2.2,
            opacity: 0.65,
          },
        };
      });

    if (!showSynapses) return hEdges;

    // 2. Subtle dashed synapse edges (Imports / Conversations)
    const sEdges: Edge[] = synapseEdges
      .filter((e) => visibleSet.has(e.source) && visibleSet.has(e.target))
      .map((e, idx) => {
        const isHighlighted =
          activeSelection.has(e.source) || activeSelection.has(e.target);

        return {
          id: `s:${e.source}->${e.target}-${idx}`,
          source: e.source,
          target: e.target,
          type: 'default',
          animated: isHighlighted,
          style: {
            stroke: isHighlighted ? '#F5B800' : '#52525b',
            strokeWidth: isHighlighted ? 2 : 0.9,
            strokeDasharray: isHighlighted ? undefined : '4 4',
            opacity: activeSelection.size > 0 ? (isHighlighted ? 0.95 : 0.08) : 0.22,
          },
          markerEnd: isHighlighted
            ? {
                type: MarkerType.ArrowClosed,
                color: '#F5B800',
                width: 14,
                height: 14,
              }
            : undefined,
        };
      });

    return [...hEdges, ...sEdges];
  }, [visibleNodes, hierarchyEdges, synapseEdges, layerMap, showSynapses, activeSelection]);

  return (
    <div className="w-full h-[650px] bg-[#060609]">
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        minZoom={0.15}
        maxZoom={1.8}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#27272a" gap={26} size={1} />
        <Controls className="!bg-zinc-900 !border-zinc-800 !text-zinc-200 [&>button]:!bg-zinc-900 [&>button]:!border-zinc-800 [&>button:hover]:!bg-zinc-800" />
        <MiniMap
          nodeColor={(n) => (n.data as NeuralNodeData)?.layerColor || '#52525b'}
          maskColor="rgba(6, 6, 9, 0.78)"
          className="!bg-zinc-950 !border !border-zinc-800 !rounded-xl"
        />
      </ReactFlow>
    </div>
  );
}
