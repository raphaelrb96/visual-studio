'use client';

import React, { useEffect, useMemo } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  useReactFlow,
  useViewport,
  type Node,
  type Edge,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type {
  GalaxyDomainMeta,
  GalaxyEdge,
  GalaxyNode,
  DomainId,
} from '@/app/api/admin/code-graph/route';
import { computeGalaxyLayout } from '@/lib/admin/code-graph-layout';

interface GalaxyStarData extends Record<string, unknown> {
  node: GalaxyNode;
  color: string;
  domainName: string;
  isSelected: boolean;
  isConnected: boolean;
  isDimmed: boolean;
  incomingCount: number;
  outgoingCount: number;
  incomingNames: string[];
  outgoingNames: string[];
  onCloseCard: () => void;
  onJumpTo: (id: string) => void;
}

function GalaxyStarNode({ data }: NodeProps<Node<GalaxyStarData>>) {
  const { zoom } = useViewport();
  const {
    node,
    color,
    isSelected,
    isConnected,
    isDimmed,
  } = data;

  // Dot diameter by conceptual level
  const size =
    node.level === 0
      ? 34
      : node.level === 1
      ? 22
      : node.level === 2
      ? 13
      : node.isCore
      ? 9
      : 6;

  // Semantic zoom: show labels progressively across the 3 zoom levels
  const showLabel =
    isSelected ||
    isConnected ||
    node.level === 0 ||
    node.level === 1 ||
    (node.level === 2 && zoom >= 0.48) ||
    (node.level === 3 && zoom >= 1.05);

  return (
    <div
      className={`relative flex items-center justify-center select-none transition-opacity duration-200 ${
        isDimmed ? 'opacity-20' : 'opacity-100'
      }`}
      style={{ width: size, height: size }}
    >
      {/* Handles pinned to the exact center of the dot */}
      <Handle
        type="target"
        position={Position.Left}
        style={{
          top: '50%',
          left: '50%',
          right: 'auto',
          bottom: 'auto',
          transform: 'translate(-50%, -50%)',
          opacity: 0,
          pointerEvents: 'none',
          width: 2,
          height: 2,
        }}
      />
      <Handle
        type="source"
        position={Position.Right}
        style={{
          top: '50%',
          left: '50%',
          right: 'auto',
          bottom: 'auto',
          transform: 'translate(-50%, -50%)',
          opacity: 0,
          pointerEvents: 'none',
          width: 2,
          height: 2,
        }}
      />

      {/* Glowing Galaxy Dot / Star */}
      <div
        className="w-full h-full rounded-full transition-transform duration-200 hover:scale-125 cursor-pointer"
        style={{
          backgroundColor: color,
          boxShadow: isSelected
            ? `0 0 24px 6px ${color}, 0 0 0 3px #ffffff`
            : node.level <= 1
            ? `0 0 18px 3px ${color}99`
            : `0 0 8px 1px ${color}80`,
        }}
      />

      {/* Label overlapping the center of the dot (does not affect handle geometry) */}
      {showLabel && (
        <div
          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 px-2 py-0.5 rounded-full whitespace-nowrap pointer-events-none ${
            isSelected
              ? 'text-xs font-bold text-white bg-zinc-950/95 border border-white/80 shadow-lg'
              : node.level === 0
              ? 'text-xs font-bold text-white bg-zinc-950/85 border border-[#F5B800]/60 shadow-lg'
              : node.level === 1
              ? 'text-[11px] font-semibold text-white bg-zinc-950/80 border border-zinc-700/80 shadow-md'
              : node.level === 2
              ? 'text-[10px] font-medium text-zinc-100 bg-zinc-950/75'
              : 'text-[9px] font-mono text-zinc-200 bg-zinc-950/70'
          }`}
        >
          {node.label}
        </div>
      )}
    </div>
  );
}

const nodeTypes = {
  galaxyStar: GalaxyStarNode,
};

interface CanvasInnerProps {
  nodes: GalaxyNode[];
  structureEdges: GalaxyEdge[];
  synapseEdges: GalaxyEdge[];
  domains: GalaxyDomainMeta[];
  selectedNodeId: string | null;
  showSynapses: boolean;
  zoomCommand: { level: 1 | 2 | 3; ts: number } | null;
  onSelectNode: (id: string | null) => void;
}

function GalaxyCanvasInner({
  nodes,
  structureEdges,
  synapseEdges,
  domains,
  selectedNodeId,
  showSynapses,
  zoomCommand,
  onSelectNode,
}: CanvasInnerProps) {
  const { fitView, setCenter } = useReactFlow();

  const domainMap = useMemo(() => {
    const map = new Map<DomainId, GalaxyDomainMeta>();
    domains.forEach((d) => map.set(d.id, d));
    return map;
  }, [domains]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, GalaxyNode>();
    nodes.forEach((n) => map.set(n.id, n));
    return map;
  }, [nodes]);

  const positions = useMemo(() => computeGalaxyLayout(nodes), [nodes]);

  // Handle explicit 3-level zoom commands
  useEffect(() => {
    if (!zoomCommand) return;
    if (zoomCommand.level === 1) {
      fitView({ padding: 0.14, duration: 500 });
    } else if (zoomCommand.level === 2) {
      const targetPos = selectedNodeId ? positions.get(selectedNodeId) : { x: 0, y: 0 };
      setCenter(targetPos?.x ?? 0, targetPos?.y ?? 0, { zoom: 0.72, duration: 500 });
    } else if (zoomCommand.level === 3) {
      const targetPos = selectedNodeId
        ? positions.get(selectedNodeId)
        : positions.get(nodes.find((n) => n.level === 2)?.id || 'core');
      setCenter(targetPos?.x ?? 0, targetPos?.y ?? 0, { zoom: 1.35, duration: 500 });
    }
  }, [zoomCommand, fitView, setCenter, selectedNodeId, positions, nodes]);

  const connectedIds = useMemo(() => {
    const set = new Set<string>();
    if (!selectedNodeId) return set;
    synapseEdges.forEach((e) => {
      if (e.source === selectedNodeId) set.add(e.target);
      if (e.target === selectedNodeId) set.add(e.source);
    });
    structureEdges.forEach((e) => {
      if (e.source === selectedNodeId) set.add(e.target);
      if (e.target === selectedNodeId) set.add(e.source);
    });
    return set;
  }, [synapseEdges, structureEdges, selectedNodeId]);

  const flowNodes: Node<GalaxyStarData>[] = useMemo(() => {
    return nodes.map((node) => {
      const dom = domainMap.get(node.domain);
      const color = node.domain === 'core' ? '#F5B800' : dom?.color || '#71717a';
      const pos = positions.get(node.id) || { x: 0, y: 0 };
      const isSelected = node.id === selectedNodeId;
      const isConnected = connectedIds.has(node.id);
      const isDimmed = Boolean(selectedNodeId && !isSelected && !isConnected);

      const incomingNames = isSelected
        ? synapseEdges
            .filter((e) => e.target === node.id)
            .map((e) => nodeMap.get(e.source)?.label || e.source)
        : [];
      const outgoingNames = isSelected
        ? synapseEdges
            .filter((e) => e.source === node.id)
            .map((e) => nodeMap.get(e.target)?.label || e.target)
        : [];

      return {
        id: node.id,
        type: 'galaxyStar',
        position: pos,
        zIndex: isSelected ? 1000 : node.level <= 1 ? 20 : 1,
        data: {
          node,
          color,
          domainName: node.domain === 'core' ? 'Núcleo' : dom?.name || node.domain,
          isSelected,
          isConnected,
          isDimmed,
          incomingCount: node.inDegree,
          outgoingCount: node.outDegree,
          incomingNames,
          outgoingNames,
          onCloseCard: () => onSelectNode(null),
          onJumpTo: (id: string) => onSelectNode(id),
        },
      };
    });
  }, [nodes, domainMap, positions, selectedNodeId, connectedIds, synapseEdges, nodeMap, onSelectNode]);

  const flowEdges: Edge[] = useMemo(() => {
    const visibleSet = new Set(nodes.map((n) => n.id));
    const sEdges: Edge[] = structureEdges
      .filter((e) => visibleSet.has(e.source) && visibleSet.has(e.target))
      .map((e) => {
        const targetNode = nodeMap.get(e.target);
        const color =
          targetNode?.domain === 'core'
            ? '#F5B800'
            : domainMap.get(targetNode?.domain || 'core')?.color || '#52525b';
        const isHigh = e.source === selectedNodeId || e.target === selectedNodeId;
        const isMacro = (targetNode?.level ?? 3) <= 2;

        return {
          id: `st:${e.source}->${e.target}`,
          source: e.source,
          target: e.target,
          type: 'straight',
          style: {
            stroke: color,
            strokeWidth: isHigh ? 2 : isMacro ? 1.4 : 0.6,
            opacity: selectedNodeId ? (isHigh ? 0.85 : 0.08) : isMacro ? 0.45 : 0.16,
          },
        };
      });

    if (!showSynapses || !selectedNodeId) return sEdges;

    // Show glowing animated synapses ONLY for the selected star (zero clutter!)
    const synEdges: Edge[] = synapseEdges
      .filter(
        (e) =>
          visibleSet.has(e.source) &&
          visibleSet.has(e.target) &&
          (e.source === selectedNodeId || e.target === selectedNodeId)
      )
      .map((e, idx) => ({
        id: `syn:${e.source}->${e.target}-${idx}`,
        source: e.source,
        target: e.target,
        type: 'default',
        animated: true,
        style: {
          stroke: '#F5B800',
          strokeWidth: 1.8,
          opacity: 0.9,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: '#F5B800',
          width: 12,
          height: 12,
        },
      }));

    return [...sEdges, ...synEdges];
  }, [nodes, structureEdges, synapseEdges, nodeMap, domainMap, selectedNodeId, showSynapses]);

  return (
    <ReactFlow
      nodes={flowNodes}
      edges={flowEdges}
      nodeTypes={nodeTypes}
      onNodeClick={(_, node) => onSelectNode(node.id === selectedNodeId ? null : node.id)}
      onPaneClick={() => onSelectNode(null)}
      fitView
      fitViewOptions={{ padding: 0.14 }}
      minZoom={0.12}
      maxZoom={2.4}
      proOptions={{ hideAttribution: true }}
    >
      <Background variant={BackgroundVariant.Lines} color="#181820" gap={32} lineWidth={1} />
      <Controls
        position="bottom-left"
        className="!bg-zinc-900/90 !border-zinc-800 !text-zinc-200 [&>button]:!bg-zinc-900 [&>button]:!border-zinc-800 [&>button:hover]:!bg-zinc-800"
      />
      <MiniMap
        position="bottom-right"
        nodeColor={(n) => (n.data as GalaxyStarData)?.color || '#52525b'}
        maskColor="rgba(5, 5, 8, 0.8)"
        className="!bg-zinc-950/90 !border !border-zinc-800 !rounded-xl"
      />
    </ReactFlow>
  );
}

export function CodeGraphFlowCanvas(props: CanvasInnerProps) {
  return (
    <ReactFlowProvider>
      <GalaxyCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
