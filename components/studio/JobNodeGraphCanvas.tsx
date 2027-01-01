'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useViewport,
  type NodeMouseHandler,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Box,
  CheckCircle2,
  Clapperboard,
  Clock,
  Code2,
  Crosshair,
  Crown,
  Footprints,
  GitBranch,
  Headphones,
  ListOrdered,
  Loader2,
  Maximize2,
  Mic,
  Music,
  Network,
  Pause,
  Play,
  X,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  UserCheck,
  Volume2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import RichMarkdownPrompt from '@/components/ui/RichMarkdownPrompt';
import Select from '@/components/ui/Select';
import ProceduralWorldRuntime from '@/components/studio/runtimes/ProceduralWorldRuntime';
import ProceduralCharacterRuntime from '@/components/studio/runtimes/ProceduralCharacterRuntime';
import ProceduralObjectRuntime from '@/components/studio/runtimes/ProceduralObjectRuntime';
import type { EnvironmentBlueprint } from '@/lib/procedural-world/environments';
import type { CharacterBlueprint } from '@/lib/procedural-world/characters';
import type { ProceduralObjectBlueprint } from '@/lib/procedural-world/objects';
import {
  normalizeProceduralCharacterBlueprint,
  normalizeProceduralEnvironmentBlueprint,
  normalizeProceduralObjectBlueprint,
} from '@/lib/procedural-world/blueprint-normalizer';
import { useAuth } from '@/app/lib/AuthContext';
import {
  buildCanonicalAgentId,
  createInitialMicrojobGraph,
  normalizeVoiceMotor,
  STEP_EXECUTION_META,
  type MicrojobAgentBranch,
  type MicrojobApiRequest,
  type MicrojobApiResponse,
  type MicrojobArtifactRecord,
  type MicrojobGraphState,
  type MicrojobNode,
  type MicrojobNodeStatus,
  type TempModelArtifact,
} from '@/lib/microjobs/types';
import type { AiProviderProfile } from '@/types/ai';
import {
  buildNeuralGenealogyGraph,
  resolveEffectiveBranchesAndArtifacts,
  SCALABLE_SUBCORE_IDS,
  type CoreMetaInput,
  type NeuralLayoutMode,
} from './orchestrator/neural-layout';
import { resolveSpecialistForMicrojob } from '@/lib/agents/specialists-registry';
import { NEURAL_EDGE_TYPES, NEURAL_NODE_TYPES } from './orchestrator/NeuralFlowNodes';
import { OrchestratorFactory3DView } from './orchestrator/OrchestratorFactory3DView';
import { TempModelPreviewModal } from './TempModelPreviewModal';
import { JobLinearQueueView } from './JobLinearQueueView';
import { Checkpoint2PreviewCard } from './Checkpoint2PreviewCard';

interface JobNodeGraphCanvasProps {
  uid: string;
  brandId: string;
  jobId: string;
  jobTitle?: string;
  jobStyleId?: string;
  jobAspectRatio?: '9:16' | '16:9' | '1:1';
  jobNarrationBrief?: string;
  jobCreatedAtMs?: number;
  jobFinishedAtMs?: number | null;
  liveLogs?: Array<{ id: string; step: string; level: string; message: string }>;
  initialGraph?: MicrojobGraphState | null;
  initialProviderProfile?: AiProviderProfile;
  isAdmin?: boolean;
  editorHref?: string;
  onGraphUpdate?: (graph: MicrojobGraphState) => void;
  onDeleteJob?: () => Promise<void> | void;
}

type CanvasViewMode = 'queue' | 'flow' | 'base3d' | 'virtual3d';

interface CloudModelOption {
  id: string;
  label: string;
  badge?: string;
  provider: string;
  category: string;
}

interface CloudBgmItem {
  id: string;
  name: string;
  url: string;
  role?: string;
  durationSec?: number;
}

interface CloudStyleItem {
  id: string;
  name: string;
}

const FALLBACK_OSS_LLM_MODELS = [
  { id: 'vturbo-core-1.0', label: 'vTurbo Core 1.0' },
];

const FALLBACK_IMAGE_MODELS = [
  { id: 'vturbo-vision-1.0', label: 'vTurbo Vision 1.0 (HD)' },
];

const FALLBACK_VIDEO_MODELS = [
  { id: 'vturbo-motion-1.0', label: 'vTurbo Motion 1.0' },
];

const EDGE_TTS_VOICES = [
  { value: 'pt-BR-AntonioNeural', label: 'Antonio (Masculina firme)' },
  { value: 'pt-BR-FranciscaNeural', label: 'Francisca (Feminina natural)' },
  { value: 'pt-BR-ThalitaMultilingualNeural', label: 'Thalita (Feminina moderna)' },
];

const XTTS_VOICES = [
  { value: 'xtts-damien', label: 'Damien Black (Masculina grave · XTTS)' },
  { value: 'xtts-claribel', label: 'Claribel Dervla (Feminina natural · XTTS)' },
  { value: 'xtts-andrew', label: 'Andrew Chipper (Masculina dinâmica · XTTS)' },
  { value: 'xtts-gracie', label: 'Gracie Wise (Feminina expressiva · XTTS)' },
];

const SPEED_OPTIONS = [
  { value: '0.85x', label: '0.85x · Calma' },
  { value: '0.95x', label: '0.95x · Pausada' },
  { value: '1.0x', label: '1.0x · Natural' },
  { value: '1.1x', label: '1.1x · Dinâmica' },
  { value: '1.2x', label: '1.2x · Ágil (Reels)' },
  { value: '1.3x', label: '1.3x · Frenética' },
];

const STATUS_BADGE: Record<MicrojobNodeStatus, { cls: string; label: string }> = {
  pending: { cls: 'bg-zinc-800/90 text-zinc-400 border-zinc-700', label: 'Aguardando' },
  running: { cls: 'bg-amber-500/20 text-amber-300 border-amber-400/50 animate-pulse', label: 'Executando' },
  done: { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40', label: 'Concluído' },
  error: { cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40', label: 'Erro' },
  waiting_approval: { cls: 'bg-sky-500/15 text-sky-300 border-sky-400/50', label: 'Aguardando Aprovação' },
  skipped: { cls: 'bg-zinc-900 text-zinc-500 border-zinc-800', label: 'Pulado' },
};

function getStep3AgentRole(ag: MicrojobAgentBranch): 'bgm' | 'temp_model' {
  if (ag.subjobRole === 'bgm' || ag.agentId.includes(':bgm:')) return 'bgm';
  return 'temp_model';
}

const STEP3_LIVE_PHASES = [
  '1. Analisando Narrativa & Áudio Oficial da Etapa 2',
  '2. Carregando biblioteca completa (Trilhas BGM + Efeitos & SFX nativos)',
  '3. Curadoria IA escolhendo trilha e efeitos respeitando SFX embutidos',
  '4. Montando Modelo Temporário e sincronizando tempos',
  '5. Registrando Artefatos na Malha Neural',
];

function NeuralCanvasControls({
  onFocusSelected,
  layoutMode,
  onToggleLayoutMode,
}: {
  onFocusSelected: () => void;
  layoutMode: NeuralLayoutMode;
  onToggleLayoutMode: (mode: NeuralLayoutMode) => void;
}) {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const { zoom } = useViewport();

  return (
    <div className="absolute bottom-4 left-4 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0a0a0d]/95 border border-zinc-800/90 backdrop-blur-md shadow-2xl">
      <div className="inline-flex items-center p-0.5 rounded-lg bg-zinc-950 border border-zinc-800 mr-1">
        <button
          type="button"
          onClick={() => {
            onToggleLayoutMode('radial');
            setTimeout(() => fitView({ padding: 0.08, duration: 350 }), 40);
          }}
          className={`px-2 py-1 rounded-md text-[10px] font-bold transition ${
            layoutMode === 'radial'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
              : 'text-zinc-400 hover:text-white'
          }`}
          title="Layout Galáxia Radial 360°"
        >
          Radial 360°
        </button>
        <button
          type="button"
          onClick={() => {
            onToggleLayoutMode('tree');
            setTimeout(() => fitView({ padding: 0.08, duration: 350 }), 40);
          }}
          className={`px-2 py-1 rounded-md text-[10px] font-bold transition ${
            layoutMode === 'tree'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
              : 'text-zinc-400 hover:text-white'
          }`}
          title="Layout Hierárquico em Colunas (1.1 → 11.2)"
        >
          Árvore
        </button>
      </div>
      <button
        type="button"
        onClick={() => zoomOut({ duration: 220 })}
        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
        title="Diminuir zoom"
      >
        <ZoomOut className="w-3.5 h-3.5" />
      </button>
      <span className="text-[11px] font-mono text-zinc-300 w-10 text-center select-none">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        onClick={() => zoomIn({ duration: 220 })}
        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
        title="Aumentar zoom"
      >
        <ZoomIn className="w-3.5 h-3.5" />
      </button>
      <div className="h-4 w-px bg-zinc-800 mx-0.5" />
      <button
        type="button"
        onClick={() => fitView({ padding: 0.08, duration: 350 })}
        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
        title="Ajustar todo o grafo na tela"
      >
        Fit
      </button>
      <button
        type="button"
        onClick={onFocusSelected}
        className="p-1.5 rounded-lg text-zinc-400 hover:text-amber-300 hover:bg-zinc-800 transition"
        title="Centralizar no item selecionado"
      >
        <Crosshair className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function NeuralFlowViewport({
  graph,
  selectedSelectionId,
  busyTaskId,
  coreMeta,
  onSelectId,
}: {
  graph: MicrojobGraphState;
  selectedSelectionId: string;
  busyTaskId: string | null;
  coreMeta: CoreMetaInput;
  onSelectId: (id: string) => void;
}) {
  const { fitView, setCenter } = useReactFlow();
  const [layoutMode, setLayoutMode] = useState<NeuralLayoutMode>('radial');

  const { nodes, edges } = useMemo(
    () =>
      buildNeuralGenealogyGraph({
        graph,
        selectedSelectionId,
        busyTaskId,
        coreMeta,
        layoutMode,
      }),
    [graph, selectedSelectionId, busyTaskId, coreMeta, layoutMode]
  );

  const handleNodeClick: NodeMouseHandler = useCallback(
    (_event, node) => {
      onSelectId(node.id);
    },
    [onSelectId]
  );

  const handleFocusSelected = useCallback(() => {
    const target = nodes.find((n) => n.id === selectedSelectionId);
    if (!target) {
      fitView({ padding: 0.08, duration: 350 });
      return;
    }
    if (target.id === 'core_orchestrator') {
      setCenter(target.position.x + 270, target.position.y + 270, { zoom: 0.72, duration: 400 });
      return;
    }
    setCenter(target.position.x + 110, target.position.y + 65, { zoom: 0.92, duration: 400 });
  }, [nodes, selectedSelectionId, setCenter, fitView]);

  return (
    <div className="relative w-full h-full">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 z-0"
        style={{
          background:
            'radial-gradient(ellipse 55% 45% at 50% 8%, rgba(245,184,0,0.09), transparent 72%)',
        }}
      />

      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={NEURAL_NODE_TYPES}
        edgeTypes={NEURAL_EDGE_TYPES}
        onNodeClick={handleNodeClick}
        fitView
        fitViewOptions={{ padding: 0.08 }}
        minZoom={0.06}
        maxZoom={1.75}
        proOptions={{ hideAttribution: true }}
        className="bg-[#050505]"
      >
        <Background
          id="grid-minor"
          variant={BackgroundVariant.Lines}
          gap={12}
          lineWidth={0.5}
          color="#13131b"
        />
        <Background
          id="grid-major"
          variant={BackgroundVariant.Lines}
          gap={60}
          lineWidth={0.8}
          color="#1c1c28"
        />
        <MiniMap
          position="bottom-left"
          style={{
            marginBottom: 56,
            marginLeft: 16,
            backgroundColor: '#09090c',
            border: '1px solid #27272a',
            borderRadius: 12,
            width: 180,
            height: 98,
          }}
          maskColor="rgba(5, 5, 5, 0.72)"
          nodeColor={(n) => {
            if (n.id === 'core_orchestrator') return '#F5B800';
            if (n.type === 'digitalArtifactOctagon') {
              const d = n.data as { artifact?: MicrojobArtifactRecord };
              return d?.artifact?.isSelected ? '#10b981' : '#818cf8';
            }
            const d = n.data as { node?: MicrojobNode; isSelected?: boolean };
            if (d?.isSelected) return '#F5B800';
            if (d?.node?.status === 'done') return '#10b981';
            if (d?.node?.status === 'running') return '#f59e0b';
            if (d?.node?.status === 'error') return '#f43f5e';
            return '#3f3f46';
          }}
        />
      </ReactFlow>

      <NeuralCanvasControls
        onFocusSelected={handleFocusSelected}
        layoutMode={layoutMode}
        onToggleLayoutMode={setLayoutMode}
      />
    </div>
  );
}

export function JobNodeGraphCanvas({
  uid,
  brandId,
  jobId,
  jobTitle = 'Orquestrador de Trabalho',
  jobStyleId = 'neon-line',
  jobAspectRatio = '9:16',
  jobNarrationBrief = '',
  jobCreatedAtMs,
  jobFinishedAtMs = null,
  liveLogs = [],
  initialGraph,
  initialProviderProfile,
  isAdmin = false,
  editorHref,
  onGraphUpdate,
  onDeleteJob,
}: JobNodeGraphCanvasProps) {
  const { user } = useAuth();
  const [graph, setGraph] = useState<MicrojobGraphState>(
    () => initialGraph || createInitialMicrojobGraph()
  );
  const [viewMode, setViewMode] = useState<CanvasViewMode>('queue');
  const [executionMode, setExecutionMode] = useState<'auto' | 'manual'>(() =>
    initialGraph?.executionMode === 'auto' ? 'auto' : 'manual'
  );
  const executionModeRef = useRef<'auto' | 'manual'>(executionMode);
  executionModeRef.current = executionMode;
  const [providerProfile, setProviderProfile] = useState<AiProviderProfile>('self_hosted_oss');
  const [selectedSelectionId, setSelectedSelectionId] = useState<string>(() => {
    const running = initialGraph?.nodes.find((n) => n.status === 'running');
    if (running) return running.taskId;
    return 'core_orchestrator';
  });

  const [isAutoRunning, setIsAutoRunning] = useState<boolean>(false);
  const [isPausePending, setIsPausePending] = useState<boolean>(false);
  const pauseRequestedRef = useRef<boolean>(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [busyStartedAtMs, setBusyStartedAtMs] = useState<number>(0);
  const [busyElapsedSec, setBusyElapsedSec] = useState<number>(0);
  const [selectingArtifactId, setSelectingArtifactId] = useState<string | null>(null);
  const [addingSubtaskFor, setAddingSubtaskFor] = useState<string | null>(null);
  const [apiBannerError, setApiBannerError] = useState<string | null>(null);
  const [toastSuccess, setToastSuccess] = useState<string | null>(null);

  // Catálogos carregados da nuvem
  const [cloudModels, setCloudModels] = useState<CloudModelOption[]>([]);
  const [bgmCatalog, setBgmCatalog] = useState<CloudBgmItem[]>([]);
  const [stylesCatalog, setStylesCatalog] = useState<CloudStyleItem[]>([]);

  // Seletores de atributos do trabalho (Painel Direito — Marca Comercial vTurbo Core)
  const [selectedLlmModel, setSelectedLlmModel] = useState<string>('vturbo-core-1.0');
  const [voiceLib, setVoiceLib] = useState<string>('edge-tts');
  const [selectedVoice, setSelectedVoice] = useState<string>('pt-BR-AntonioNeural');
  const [voiceSpeed, setVoiceSpeed] = useState<string>('1.0x');
  const [customNarrationText, setCustomNarrationText] = useState<string>('');
  const [previewingVoice, setPreviewingVoice] = useState<boolean>(false);
  const [voiceSampleUrl, setVoiceSampleUrl] = useState<string | null>(null);
  const [referenceAudioUrl, setReferenceAudioUrl] = useState<string>('');
  const [showPromptModal, setShowPromptModal] = useState<boolean>(false);
  const [liveStudioPrompts, setLiveStudioPrompts] = useState<
    Array<{ kind: string; title: string; content: string }>
  >([]);

  const [selectedBgmId, setSelectedBgmId] = useState<string>('automatico');
  const [selectedBgmVolume, setSelectedBgmVolume] = useState<number>(0.18);
  const [selectedMinScenes, setSelectedMinScenes] = useState<string>('automatico');
  const [visualGenerationMode, setVisualGenerationMode] = useState<'code' | 'generative'>('code');
  const [selectedStyleOverride, setSelectedStyleOverride] = useState<string>('automatico');
  const [selectedAssetModel, setSelectedAssetModel] = useState<string>('vturbo-vision-1.0');
  const [imageProvider, setImageProvider] = useState<string>('self_hosted_oss');
  const [selectedVideoAssetModel, setSelectedVideoAssetModel] = useState<string>('vturbo-motion-1.0');
  const [videoProvider, setVideoProvider] = useState<string>('self_hosted_oss');
  const [assetSourcePolicy, setAssetSourcePolicy] = useState<
    'auto' | 'prioritize_library' | 'library_only' | 'generate_only'
  >('auto');
  const [colorInputMode, setColorInputMode] = useState<'auto' | 'brand' | 'style' | 'neutral'>('auto');
  const [visualTypePreferences, setVisualTypePreferences] = useState<
    Array<'image' | 'video' | 'object'>
  >([]);
  const [customAssetPrompt, setCustomAssetPrompt] = useState<string>('');
  const [customAssetPromptDirty, setCustomAssetPromptDirty] = useState<boolean>(false);
  const [minGlobalAssets, setMinGlobalAssets] = useState<number>(0);
  const [enrichMediaSource, setEnrichMediaSource] = useState<'auto' | 'library' | 'generate'>('auto');
  const [enrichContrastPreset, setEnrichContrastPreset] = useState<'auto' | 'viral' | 'editorial'>('auto');
  const [userObservations, setUserObservations] = useState<string>('');

  // Mix Audio (Narração Oficial + Trilha BGM)
  const [isPlayingMix, setIsPlayingMix] = useState<boolean>(false);
  const mixVoiceRef = useRef<HTMLAudioElement | null>(null);
  const mixBgmRef = useRef<HTMLAudioElement | null>(null);

  // Modal de Prévia do Modelo Temporário
  const [previewingTempModel, setPreviewingTempModel] = useState<TempModelArtifact | null>(null);
  const [fullscreenAssetPreview, setFullscreenAssetPreview] = useState<{
    type: 'image' | 'video' | 'procedural';
    url?: string;
    proceduralKind?: 'environment' | 'character' | 'object';
    proceduralBlueprint?: Record<string, unknown>;
    specJson?: string;
    aspectRatio?: '9:16' | '16:9' | '1:1';
    label: string;
  } | null>(null);

  const prefsHydratedRef = useRef<boolean>(false);
  useEffect(() => {
    if (initialGraph && Array.isArray(initialGraph.nodes) && initialGraph.nodes.length > 0) {
      setGraph(initialGraph);
      if (initialGraph.executionMode === 'auto' || initialGraph.executionMode === 'manual') {
        setExecutionMode(initialGraph.executionMode);
        executionModeRef.current = initialGraph.executionMode;
      }
      if (!prefsHydratedRef.current && initialGraph.executionPrefs) {
        prefsHydratedRef.current = true;
        const ep = initialGraph.executionPrefs;
        // Normaliza preferências legadas para a opção única comercial vTurbo Core
        setProviderProfile('self_hosted_oss');
        setSelectedLlmModel('vturbo-core-1.0');
        setVoiceLib('edge-tts');
        if (ep.voice) setSelectedVoice(ep.voice);
        if (ep.voiceSpeed) setVoiceSpeed(ep.voiceSpeed);
        if (ep.bgmAssetId) setSelectedBgmId(ep.bgmAssetId);
        if (ep.styleId) setSelectedStyleOverride(ep.styleId);
        if (ep.minScenes) setSelectedMinScenes(ep.minScenes);
        if (ep.visualGenerationMode === 'code' || ep.visualGenerationMode === 'generative') {
          setVisualGenerationMode(ep.visualGenerationMode);
        }
        setImageProvider('self_hosted_oss');
        setSelectedAssetModel('vturbo-vision-1.0');
        setVideoProvider('self_hosted_oss');
        setSelectedVideoAssetModel('vturbo-motion-1.0');
        if (ep.assetSourcePolicy) setAssetSourcePolicy(ep.assetSourcePolicy);
        if (ep.colorInputMode) setColorInputMode(ep.colorInputMode);
        if (typeof ep.minGlobalAssets === 'number') setMinGlobalAssets(ep.minGlobalAssets);
        if (Array.isArray(ep.visualTypePreferences)) {
          setVisualTypePreferences(ep.visualTypePreferences);
        }
      }
    }
  }, [initialGraph]);

  const handleSaveGlobalExecutionPrefs = useCallback(
    async (silent = false) => {
      const nextPrefs: NonNullable<MicrojobGraphState['executionPrefs']> = {
        providerProfile,
        llmModel: selectedLlmModel,
        voiceLib,
        voice: selectedVoice,
        voiceSpeed,
        bgmAssetId: selectedBgmId,
        styleId: selectedStyleOverride,
        minScenes: selectedMinScenes,
        visualGenerationMode,
        imageProvider,
        imageModel: selectedAssetModel,
        videoProvider,
        videoModel: selectedVideoAssetModel,
        assetSourcePolicy,
        colorInputMode,
        minGlobalAssets,
        visualTypePreferences,
      };
      setGraph((prev) => ({
        ...prev,
        executionMode: executionModeRef.current,
        executionPrefs: nextPrefs,
      }));
      const targetUid = uid || user?.uid;
      if (targetUid && brandId && jobId) {
        await updateDoc(doc(db, 'users', targetUid, 'brands', brandId, 'jobs', jobId), {
          providerProfile,
          executionMode: executionModeRef.current,
          'microjobGraph.executionMode': executionModeRef.current,
          'microjobGraph.executionPrefs': nextPrefs,
        }).catch(() => {});
      }
      if (!silent) {
        showSuccessToast('Preferências globais do Núcleo salvas para toda a execução.');
      }
    },
    [
      uid,
      user?.uid,
      brandId,
      jobId,
      providerProfile,
      selectedLlmModel,
      voiceLib,
      selectedVoice,
      voiceSpeed,
      selectedBgmId,
      selectedStyleOverride,
      selectedMinScenes,
      visualGenerationMode,
      imageProvider,
      selectedAssetModel,
      videoProvider,
      selectedVideoAssetModel,
      assetSourcePolicy,
      colorInputMode,
      minGlobalAssets,
      visualTypePreferences,
    ]
  );

  const handleToggleExecutionMode = useCallback(
    (nextMode: 'auto' | 'manual') => {
      setExecutionMode(nextMode);
      executionModeRef.current = nextMode;
      setGraph((prev) => ({ ...prev, executionMode: nextMode }));
      const targetUid = uid || user?.uid;
      if (targetUid && brandId && jobId) {
        updateDoc(doc(db, 'users', targetUid, 'brands', brandId, 'jobs', jobId), {
          executionMode: nextMode,
          'microjobGraph.executionMode': nextMode,
        }).catch(() => {});
      }
    },
    [uid, user?.uid, brandId, jobId]
  );

  // Cronômetro em tempo real durante a execução de um nó
  useEffect(() => {
    if (!busyTaskId || !busyStartedAtMs) {
      setBusyElapsedSec(0);
      return;
    }
    const id = setInterval(() => {
      setBusyElapsedSec(Number(((Date.now() - busyStartedAtMs) / 1000).toFixed(1)));
    }, 150);
    return () => clearInterval(id);
  }, [busyTaskId, busyStartedAtMs]);

  useEffect(() => {
    let cancelled = false;
    const qs = uid && brandId ? `?uid=${encodeURIComponent(uid)}&brandId=${encodeURIComponent(brandId)}` : '';
    Promise.all([
      fetch('/api/studio/ai-models').then((r) => r.json()).catch(() => ({})),
      fetch(`/api/studio/audio${qs ? `${qs}&` : '?'}category=bgm`).then((r) => r.json()).catch(() => ({})),
      fetch('/api/studio/styles').then((r) => r.json()).catch(() => ({})),
    ]).then(([mData, aData, sData]) => {
      if (cancelled) return;
      if (Array.isArray(mData?.models)) setCloudModels(mData.models);
      if (Array.isArray(aData?.items)) setBgmCatalog(aData.items);
      if (Array.isArray(sData?.styles)) setStylesCatalog(sData.styles);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, brandId]);

  // Resolve a seleção polimórfica: Núcleo, Etapa, Agente (Galho) ou Artefato Digital (Pentágono 3D)
  const resolvedSelection = useMemo<{
    kind: 'core' | 'stage' | 'agent' | 'artifact';
    targetNode: MicrojobNode | null;
    agentBranch: MicrojobAgentBranch | null;
    artifact: MicrojobArtifactRecord | null;
  }>(() => {
    if (selectedSelectionId === 'core_orchestrator') {
      return { kind: 'core', targetNode: null, agentBranch: null, artifact: null };
    }
    // 1. Verifica se é um nó direto (etapa ou subtask escalável)
    const directNode = graph.nodes.find((n) => n.taskId === selectedSelectionId);
    if (directNode) {
      return { kind: 'stage', targetNode: directNode, agentBranch: null, artifact: null };
    }
    // 2. Procura dentro dos agentBranches e artifacts de todos os nós
    for (const n of graph.nodes) {
      const { branches, artifacts } = resolveEffectiveBranchesAndArtifacts(n);
      const art = artifacts.find((a) => a.artifactId === selectedSelectionId);
      if (art) {
        const br = branches.find((b) => b.agentId === art.agentId) || null;
        return { kind: 'artifact', targetNode: n, agentBranch: br, artifact: art };
      }
      const br = branches.find((b) => b.agentId === selectedSelectionId);
      if (br) {
        return { kind: 'agent', targetNode: n, agentBranch: br, artifact: null };
      }
    }
    return { kind: 'stage', targetNode: graph.nodes[0] || null, agentBranch: null, artifact: null };
  }, [graph.nodes, selectedSelectionId]);

  const selectedNode = resolvedSelection.targetNode;

  // Referências oficiais das Etapas 2 e 3
  const step2Node = useMemo(
    () => graph.nodes.find((n) => n.stepCode === 'step_2_tts') || null,
    [graph.nodes]
  );
  const step3Node = useMemo(
    () => graph.nodes.find((n) => n.stepCode === 'step_3_temp_model') || null,
    [graph.nodes]
  );

  const step2Artifacts = useMemo(
    () => (step2Node ? resolveEffectiveBranchesAndArtifacts(step2Node).artifacts : []),
    [step2Node]
  );
  const officialNarrationArtifact = useMemo(
    () =>
      step2Artifacts.find((a) => a.kind === 'narration' && a.isSelected) ||
      step2Artifacts.filter((a) => a.kind === 'narration').slice(-1)[0] ||
      null,
    [step2Artifacts]
  );

  const step3Artifacts = useMemo(
    () => (step3Node ? resolveEffectiveBranchesAndArtifacts(step3Node).artifacts : []),
    [step3Node]
  );
  const officialBgmArtifact = useMemo(
    () =>
      step3Artifacts.find((a) => a.kind === 'bgm' && a.isSelected) ||
      step3Artifacts.filter((a) => a.kind === 'bgm').slice(-1)[0] ||
      null,
    [step3Artifacts]
  );
  const officialTempModelArtifact = useMemo(
    () =>
      step3Artifacts.find((a) => a.kind === 'temp_model' && a.isSelected) ||
      step3Artifacts.filter((a) => a.kind === 'temp_model').slice(-1)[0] ||
      null,
    [step3Artifacts]
  );

  const narrationAudioUrlForMix =
    officialNarrationArtifact?.audioUrl ||
    (typeof step2Node?.previewData?.audioUrl === 'string' ? step2Node.previewData.audioUrl : null);

  const activeBgmUrlForMix =
    (resolvedSelection.artifact?.kind === 'bgm' ? resolvedSelection.artifact.bgmUrl : null) ||
    officialBgmArtifact?.bgmUrl ||
    (typeof step3Node?.previewData?.bgmUrl === 'string' ? step3Node.previewData.bgmUrl : null);

  // Limpa `isPausePending` automaticamente assim que nenhum nó estiver mais em `running`
  useEffect(() => {
    if (isPausePending && !isAutoRunning && !graph.nodes.some((n) => n.status === 'running')) {
      setIsPausePending(false);
    }
  }, [isPausePending, isAutoRunning, graph.nodes]);

  // Para o mix ao trocar de seleção
  useEffect(() => {
    mixVoiceRef.current?.pause();
    mixBgmRef.current?.pause();
    setIsPlayingMix(false);
    setVoiceSampleUrl(null);
    if (selectedNode?.stepCode === 'step_5_asset_item' || selectedNode?.stepCode === 'step_6_specialist') {
      // NUNCA sobrescrever `selectedAssetModel` (Container 2 de Imagens do pai!) ao clicar em subtrabalhos
      setCustomAssetPrompt(String(selectedNode.input?.prompt || selectedNode.input?.label || ''));
      setCustomAssetPromptDirty(false);
    } else {
      setCustomAssetPromptDirty(false);
    }
  }, [selectedSelectionId, selectedNode?.taskId]);

  const llmModelOptions = useMemo(() => {
    const cloudFiltered = cloudModels.filter((m) => {
      const cat = String(m.category || '').toLowerCase();
      return ['text', 'llm'].includes(cat);
    });
    if (cloudFiltered.length > 0) {
      return cloudFiltered.map((m) => ({ id: m.id, label: m.label }));
    }
    return FALLBACK_OSS_LLM_MODELS;
  }, [cloudModels]);

  useEffect(() => {
    if (!llmModelOptions.some((m) => m.id === selectedLlmModel)) {
      setSelectedLlmModel(llmModelOptions[0]?.id || 'vturbo-core-1.0');
    }
  }, [llmModelOptions, selectedLlmModel]);

  const showSuccessToast = (msg: string) => {
    setToastSuccess(msg);
    setTimeout(() => setToastSuccess(null), 3200);
  };

  const togglePlayMix = () => {
    if (!activeBgmUrlForMix && !narrationAudioUrlForMix) return;
    if (isPlayingMix) {
      mixVoiceRef.current?.pause();
      mixBgmRef.current?.pause();
      setIsPlayingMix(false);
      return;
    }
    if (mixVoiceRef.current) {
      mixVoiceRef.current.currentTime = 0;
      mixVoiceRef.current.volume = 0.96;
      mixVoiceRef.current.play().catch(() => {});
    }
    if (mixBgmRef.current) {
      mixBgmRef.current.currentTime = 0;
      mixBgmRef.current.volume = selectedBgmVolume;
      mixBgmRef.current.loop = true;
      mixBgmRef.current.play().catch(() => {});
    }
    setIsPlayingMix(true);
  };

  const handlePreviewVoice6s = async () => {
    setPreviewingVoice(true);
    setApiBannerError(null);
    try {
      const res = await fetch('/api/studio/tts/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voiceLib, voice: selectedVoice }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.audioDataUrl) {
        setVoiceSampleUrl(String(data.audioDataUrl));
      } else {
        setApiBannerError(data?.error || 'Não foi possível gerar a prévia de 6s da voz.');
      }
    } catch {
      setApiBannerError('Falha ao conectar com o serviço de prévia de voz.');
    } finally {
      setPreviewingVoice(false);
    }
  };

  const handleSelectOfficialArtifact = async (
    taskId: string,
    artifactId: string,
    saveAsBrandDefaultVoice = false
  ) => {
    setSelectingArtifactId(artifactId);
    setApiBannerError(null);
    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const res = await fetch('/api/studio/microjobs/select-artifact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({
          uid,
          brandId,
          jobId,
          taskId,
          artifactId,
          saveAsBrandDefaultVoice,
        }),
      });
      const data = await res.json().catch(() => ({ ok: false, error: 'Erro ao salvar escolha oficial.' }));
      if (!res.ok || !data?.ok || !data?.graph) {
        setApiBannerError(data?.error || 'Não foi possível definir este artefato como oficial.');
        return;
      }
      setGraph(data.graph);
      onGraphUpdate?.(data.graph);
      showSuccessToast(
        saveAsBrandDefaultVoice
          ? '★ Artefato definido como oficial e Voz salva como padrão global da Marca!'
          : '★ Artefato definido como escolha oficial para as próximas etapas!'
      );
    } catch {
      setApiBannerError('Falha de conexão ao definir escolha oficial.');
    } finally {
      setSelectingArtifactId(null);
    }
  };

  const handleAddSubtask = async (parentTaskId: string) => {
    setAddingSubtaskFor(parentTaskId);
    setApiBannerError(null);
    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const res = await fetch('/api/studio/microjobs/subtask', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify({ uid, brandId, jobId, parentTaskId }),
      });
      const data = await res.json().catch(() => ({ ok: false, error: 'Erro ao adicionar subtrabalho.' }));
      if (!res.ok || !data?.ok || !data?.graph) {
        setApiBannerError(data?.error || 'Não foi possível adicionar subtrabalho.');
        return;
      }
      setGraph(data.graph);
      onGraphUpdate?.(data.graph);
      if (data.node?.taskId) {
        setSelectedSelectionId(data.node.taskId);
      }
      showSuccessToast('Novo agente subtrabalho adicionado à subárvore.');
    } catch {
      setApiBannerError('Falha de rede ao adicionar subtrabalho.');
    } finally {
      setAddingSubtaskFor(null);
    }
  };

  const buildNodeExecutionInput = (
    node: MicrojobNode,
    opts?: { isBatchRun?: boolean }
  ): Record<string, unknown> => {
    // Se um Agente específico está selecionado, usa os parâmetros FIXOS (engessados) daquele agente!
    if (resolvedSelection.kind === 'agent' && resolvedSelection.agentBranch) {
      const ag = resolvedSelection.agentBranch;
      if (node.stepCode === 'step_2_tts') {
        return {
          targetAgentId: ag.agentId,
          voiceLib: normalizeVoiceMotor(ag.engine),
          voice: selectedVoice || ag.voice || ag.specs?.voz,
          speed: voiceSpeed || ag.speed || ag.specs?.velocidade || '1.0x',
          ...(referenceAudioUrl.trim()
            ? { referenceAudioUrl: referenceAudioUrl.trim() }
            : {}),
          ...(customNarrationText.trim()
            ? { customText: customNarrationText.trim() }
            : {}),
        };
      }
      if (node.stepCode === 'step_3_temp_model') {
        const role = getStep3AgentRole(ag);
        return {
          targetAgentId: ag.agentId,
          step3Scope: role,
          llmModel: ag.model || ag.specs?.modelo || selectedLlmModel,
          ...(role === 'bgm'
            ? {
                bgmAssetId: selectedBgmId,
                bgmVolume: selectedBgmVolume,
              }
            : {
                styleId: ag.styleId || ag.specs?.estilo || selectedStyleOverride,
                ...(selectedMinScenes !== 'automatico'
                  ? { minScenes: Number(selectedMinScenes) }
                  : {}),
              }),
        };
      }
      return {
        targetAgentId: ag.agentId,
        llmModel: ag.model || selectedLlmModel,
      };
    }

    if (node.stepCode === 'step_2_tts') {
      return {
        voiceLib,
        voice: selectedVoice,
        speed: voiceSpeed,
        ...(customNarrationText.trim() ? { text: customNarrationText.trim() } : {}),
      };
    }
    if (node.stepCode === 'step_3_temp_model') {
      return {
        step3Scope: 'both',
        llmModel: selectedLlmModel,
        bgmAssetId: selectedBgmId,
        bgmVolume: selectedBgmVolume,
        styleId: selectedStyleOverride,
        ...(selectedMinScenes !== 'automatico' ? { minScenes: Number(selectedMinScenes) } : {}),
        ...(userObservations.trim() ? { userObservations: userObservations.trim() } : {}),
      };
    }
    if (node.stepCode === 'step_5_assets') {
      return {
        llmModel: selectedLlmModel,
        visualGenerationMode,
        minGlobalAssets,
        imageProvider,
        preferredAssetModel: selectedAssetModel,
        videoProvider,
        preferredVideoModel: selectedVideoAssetModel,
        assetSourcePolicy,
        reuseBrandAssets: assetSourcePolicy !== 'generate_only',
        colorInputMode,
        visualTypePreferences: visualTypePreferences.length > 0 ? visualTypePreferences : ['auto'],
        ...(userObservations.trim() ? { userObservations: userObservations.trim() } : {}),
      };
    }
    if (node.stepCode === 'step_6_enrich' || node.stepCode === 'step_6_enrich_scene') {
      return {
        llmModel: selectedLlmModel,
        visualGenerationMode,
        minGlobalAssets,
        imageProvider,
        preferredAssetModel: selectedAssetModel,
        videoProvider,
        preferredVideoModel: selectedVideoAssetModel,
        assetSourcePolicy,
        reuseBrandAssets: assetSourcePolicy !== 'generate_only',
        colorInputMode,
        visualTypePreferences: visualTypePreferences.length > 0 ? visualTypePreferences : ['auto'],
        mediaSourceMode: enrichMediaSource,
        contrastPreset: enrichContrastPreset,
        ...(userObservations.trim() ? { userObservations: userObservations.trim() } : {}),
      };
    }
    if (node.stepCode === 'step_5_asset_item' || node.stepCode === 'step_6_specialist') {
      const kindKey = String(node.input?.kind || 'image').toLowerCase();
      const isProcedural = ['environment', 'character', 'object'].includes(kindKey);
      const globalModelForKind =
        kindKey === 'video'
          ? selectedVideoAssetModel
          : isProcedural
            ? selectedLlmModel
            : selectedAssetModel;
      const effectiveModel =
        resolvedSelection.kind === 'core' || isAutoRunning
          ? globalModelForKind
          : String(node.input?.model || node.recommendedModel || globalModelForKind);
      const isReusedBundle =
        node.input?.mode === 'reused_bundle' ||
        node.input?.kind === 'reused_bundle' ||
        node.input?.mode === 'reuse_slot';
      const isManualEditForThisNode =
        !opts?.isBatchRun &&
        customAssetPromptDirty &&
        selectedNode?.taskId === node.taskId &&
        Boolean(customAssetPrompt.trim());
      return {
        model: effectiveModel,
        visualGenerationMode,
        imageProvider,
        videoProvider,
        colorInputMode: String(node.input?.colorInputMode || colorInputMode || 'auto'),
        ...(isReusedBundle ? {} : { mode: 'generate_new', reuseBrandAssets: false }),
        ...(isManualEditForThisNode ? { prompt: customAssetPrompt.trim() } : {}),
      };
    }
    return {
      llmModel: selectedLlmModel,
      ...(userObservations.trim() ? { userObservations: userObservations.trim() } : {}),
    };
  };

  async function runSingleNode(
    node: MicrojobNode,
    extraInput: Record<string, unknown> = {},
    options?: { autoDrainChildren?: boolean }
  ) {
    setBusyTaskId(node.taskId);
    setBusyStartedAtMs(Date.now());
    setApiBannerError(null);

    // Atualização otimista IMEDIATA: exibe o novo galho de Agente em `running` no instante em que inicia!
    if (node.stepCode === 'step_2_tts' || node.stepCode === 'step_3_temp_model') {
      const nowIso = new Date().toISOString();
      setGraph((prev) => {
        const nextNodes = prev.nodes.map((n) => {
          if (n.taskId !== node.taskId) return n;
          const branches = Array.isArray(n.agentBranches) ? [...n.agentBranches] : [];
          let label = '';
          let engine = '';
          let specs: Record<string, string> = {};
          let agentId =
            typeof extraInput.targetAgentId === 'string' && extraInput.targetAgentId.trim()
              ? extraInput.targetAgentId.trim()
              : '';
          if (node.stepCode === 'step_2_tts') {
            const vName = String(extraInput.voice || selectedVoice);
            const vShort = vName.replace(/^pt-BR-/, '').replace(/MultilingualNeural|Neural/g, '');
            const normMotor = normalizeVoiceMotor(String(extraInput.voiceLib || voiceLib));
            const mLabel = normMotor === 'edge-tts' ? 'Edge TTS Neural' : normMotor;
            const spd = String(extraInput.speed || voiceSpeed);
            if (!agentId) {
              agentId = buildCanonicalAgentId({
                taskId: n.taskId,
                stepCode: n.stepCode,
                motor: normMotor,
                voice: vName,
                speed: spd,
              });
            }
            label = `${mLabel} · ${vShort}`;
            engine = mLabel;
            specs = { motor: mLabel, voz: vName, velocidade: spd };
            const idx = branches.findIndex((b) => b.agentId === agentId);
            if (idx >= 0) {
              branches[idx] = { ...branches[idx], status: 'running', lastRunAt: nowIso };
            } else {
              branches.push({
                agentId,
                parentTaskId: n.taskId,
                stepCode: n.stepCode,
                label,
                executionNature: STEP_EXECUTION_META[n.stepCode]?.nature || 'ai',
                engine,
                status: 'running',
                runsCount: 0,
                createdAt: nowIso,
                lastRunAt: nowIso,
                specs,
              });
            }
          } else {
            const llmM = String(extraInput.llmModel || selectedLlmModel);
            const stId = String(
              extraInput.styleId && extraInput.styleId !== 'automatico' ? extraInput.styleId : jobStyleId
            );
            const scope = (extraInput.step3Scope as 'bgm' | 'temp_model' | 'both') || 'both';
            const roles: Array<'bgm' | 'temp_model'> =
              scope === 'both' ? ['bgm', 'temp_model'] : [scope];
            const engineName = 'vTurbo Core';

            for (const role of roles) {
              const roleSpecialist = resolveSpecialistForMicrojob({
                stepCode: n.stepCode,
                subjobRole: role,
              });
              const roleAgentId =
                (roles.length === 1 && agentId) ||
                buildCanonicalAgentId({
                  taskId: n.taskId,
                  stepCode: n.stepCode,
                  subjobRole: role,
                  model: llmM,
                });
              const roleLabel =
                role === 'bgm'
                  ? `3.1 · ${roleSpecialist.specialistCode} · Trilha Sonora · ${llmM}`
                  : `3.3 · ${roleSpecialist.specialistCode} · Montagem Final · ${llmM}`;
              const roleSpecs: Record<string, string> = {
                função: role === 'bgm' ? 'Trilha Sonora (BGM)' : 'Montagem Modelo Temp.',
                provedor: providerProfile,
                modelo: llmM,
                ...(role === 'temp_model' ? { estilo: stId } : {}),
              };
              const idx = branches.findIndex((b) => b.agentId === roleAgentId);
              if (idx >= 0) {
                branches[idx] = {
                  ...branches[idx],
                  subjobRole: role,
                  specialist: branches[idx].specialist || roleSpecialist,
                  label: roleLabel,
                  status: 'running',
                  lastRunAt: nowIso,
                };
              } else {
                branches.push({
                  agentId: roleAgentId,
                  parentTaskId: n.taskId,
                  stepCode: n.stepCode,
                  subjobRole: role,
                  specialist: roleSpecialist,
                  label: roleLabel,
                  executionNature: STEP_EXECUTION_META[n.stepCode]?.nature || 'ai',
                  engine: engineName,
                  model: llmM,
                  styleId: stId,
                  status: 'running',
                  runsCount: 0,
                  createdAt: nowIso,
                  lastRunAt: nowIso,
                  specs: roleSpecs,
                });
              }
            }
          }
          return { ...n, status: 'running' as MicrojobNodeStatus, startedAt: nowIso, agentBranches: branches };
        });
        return { ...prev, state: 'running', currentTaskId: node.taskId, nodes: nextNodes };
      });
    }

    try {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const currentExecMode = executionModeRef.current;
      const isCheckpointStep =
        node.stepCode === 'step_4_checkpoint_1' || node.stepCode === 'step_10_checkpoint_2';
      const bodyPayload: MicrojobApiRequest = {
        uid,
        brandId,
        jobId,
        taskId: node.taskId,
        providerProfile,
        input: {
          ...(node.input || {}),
          ...extraInput,
          executionMode: currentExecMode,
          ...(currentExecMode === 'auto' && isCheckpointStep ? { approved: true } : {}),
        },
      };
      const res = await fetch(`/api/studio/microjobs/${encodeURIComponent(node.stepCode)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
        },
        body: JSON.stringify(bodyPayload),
      });
      const data = (await res
        .json()
        .catch(() => ({ ok: false, error: `Erro HTTP ${res.status}` }))) as MicrojobApiResponse;
      if (data.graph) {
        setGraph(data.graph);
        onGraphUpdate?.(data.graph);
      }
      if (!data.ok && data.error) {
        setApiBannerError(data.error);
      } else if (data.ok) {
        const hasSpawned = Array.isArray(data.result?.spawnTasks) && data.result.spawnTasks.length > 0;
        showSuccessToast(
          hasSpawned
            ? `Concluído: ${node.label} — disparando ${data.result!.spawnTasks!.length} subtrabalho(s) no servidor...`
            : `Concluído: ${node.label}`
        );
      }

      return data;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha de conexão com o servidor de microtrabalhos.';
      setApiBannerError(msg);
      return { ok: false, error: msg } as MicrojobApiResponse;
    } finally {
      setBusyTaskId(null);
      setBusyStartedAtMs(0);
    }
  }

  const graphRef = useRef<MicrojobGraphState>(graph);
  useEffect(() => {
    graphRef.current = graph;
  }, [graph]);

  async function runNextPendingChain(overrideGraph?: MicrojobGraphState) {
    pauseRequestedRef.current = false;
    setIsPausePending(false);
    setIsAutoRunning(true);
    try {
      let currentGraph = overrideGraph || graphRef.current;
      const executedInThisRun = new Set<string>();
      const transientRetries = new Map<string, number>();
      const isTransientError = (msg?: string) =>
        /502|503|504|timeout|terminated|fetch failed|failed to fetch|abort|network|conexão|ECONNRESET/i.test(
          String(msg || '')
        );

      const getNodeDepth = (n: MicrojobNode, allNodes: MicrojobNode[]): number => {
        let depth = 0;
        let cur: MicrojobNode | undefined = n;
        while (cur?.parentTaskId && cur.parentTaskId !== 'core_orchestrator' && depth < 6) {
          depth += 1;
          cur = allNodes.find((x) => x.taskId === cur?.parentTaskId);
        }
        return depth;
      };

      const hasIncompleteDescendant = (parentId: string, allNodes: MicrojobNode[]): boolean => {
        const children = allNodes.filter((c) => c.parentTaskId === parentId);
        return children.some(
          (c) =>
            c.status === 'error' ||
            c.status === 'pending' ||
            c.status === 'running' ||
            hasIncompleteDescendant(c.taskId, allNodes)
        );
      };

      const areDepsSatisfied = (n: MicrojobNode, allNodes: MicrojobNode[]): boolean => {
        const deps = n.dependsOn || [];
        return deps.every((depId) => {
          const dep = allNodes.find((d) => d.taskId === depId);
          if (!dep || dep.status === 'done' || dep.status === 'skipped') return true;
          // Para nós filhos/netos, o pai pode estar em `running` (ou `error` legado) se já ramificou
          if (n.parentTaskId && dep.taskId === n.parentTaskId) {
            if (dep.status === 'running') return true;
            if (dep.status === 'error') {
              const parentAlreadyBranched =
                Boolean(dep.output && Object.keys(dep.output).length > 0) ||
                allNodes.some(
                  (sib) => sib.parentTaskId === dep.taskId && sib.taskId !== n.taskId && sib.status === 'done'
                );
              if (parentAlreadyBranched) return true;
            }
          }
          return false;
        });
      };

      const maxSteps = Math.max(120, currentGraph.nodes.length * 3);
      for (let guard = 0; guard < maxSteps; guard++) {
        if (pauseRequestedRef.current) {
          setToastSuccess('Fluxo pausado antes da próxima etapa.');
          break;
        }
        const allNodes = currentGraph.nodes;

        // 1) Prioridade máxima: FOLHA mais profunda com `error` (ex.: neto especialista antes do pai/avô)
        const errorCandidates = allNodes
          .filter(
            (n) =>
              n.status === 'error' &&
              !executedInThisRun.has(n.taskId) &&
              !hasIncompleteDescendant(n.taskId, allNodes) &&
              areDepsSatisfied(n, allNodes)
          )
          .sort((a, b) => getNodeDepth(b, allNodes) - getNodeDepth(a, allNodes));

        // 2) Checkpoints em modo auto ou folhas presas em `running` sem descendentes incompletos
        const stuckCandidates = allNodes
          .filter((n) => {
            if (executedInThisRun.has(n.taskId)) return false;
            if (
              executionModeRef.current === 'auto' &&
              n.status === 'waiting_approval' &&
              (n.stepCode === 'step_4_checkpoint_1' || n.stepCode === 'step_10_checkpoint_2')
            ) {
              return areDepsSatisfied(n, allNodes);
            }
            if (n.status === 'running') {
              return !hasIncompleteDescendant(n.taskId, allNodes) && areDepsSatisfied(n, allNodes);
            }
            return false;
          })
          .sort((a, b) => getNodeDepth(b, allNodes) - getNodeDepth(a, allNodes));

        // 3) Próximo nó `pending` cujas dependências já estão satisfeitas (prioriza subnodes profundos da etapa ativa antes de avançar para a próxima etapa)
        const pendingCandidates = allNodes
          .filter(
            (n) =>
              n.status === 'pending' &&
              !executedInThisRun.has(n.taskId) &&
              areDepsSatisfied(n, allNodes)
          )
          .sort((a, b) => getNodeDepth(b, allNodes) - getNodeDepth(a, allNodes));

        const nextNode = errorCandidates[0] || stuckCandidates[0] || pendingCandidates[0];
        if (!nextNode) break;
        executedInThisRun.add(nextNode.taskId);
        setSelectedSelectionId(nextNode.taskId);
        const data = await runSingleNode(nextNode, {
          ...buildNodeExecutionInput(nextNode, { isBatchRun: true }),
          skipAutoDrain: true,
        });
        if (!data?.ok || !data?.graph) {
          const retries = transientRetries.get(nextNode.taskId) || 0;
          if (isTransientError(data?.error) && retries < 2 && !pauseRequestedRef.current) {
            transientRetries.set(nextNode.taskId, retries + 1);
            executedInThisRun.delete(nextNode.taskId);
            showSuccessToast(
              `Timeout/504 transitório em "${nextNode.label}" — reconectando ao container aquecido (tentativa ${retries + 1}/2)...`
            );
            await new Promise((r) => setTimeout(r, 4000));
            continue;
          }
          break;
        }
        currentGraph = data.graph;
        if (data.result?.requiresUserApproval && executionModeRef.current !== 'auto') break;
      }
    } finally {
      pauseRequestedRef.current = false;
      setIsPausePending(false);
      setIsAutoRunning(false);
    }
  }

  const handleDeleteSubjob = async (parentTaskId: string, subId: string, kind: 'branch' | 'node') => {
    const filteredNodes = graph.nodes.filter((n) => !(kind === 'node' && n.taskId === subId));
    const remainingChildren = filteredNodes.filter((n) => n.parentTaskId === parentTaskId);

    const nextGraph: MicrojobGraphState = {
      ...graph,
      nodes: filteredNodes.map((n) => {
        if (n.taskId !== parentTaskId) return n;
        const nextBranches =
          kind === 'branch'
            ? (n.agentBranches || []).filter((b) => b.agentId !== subId)
            : n.agentBranches || [];
        const nextArtifacts =
          kind === 'branch'
            ? (n.artifacts || []).filter((a) => a.agentId !== subId)
            : n.artifacts || [];

        // Reversão inteligente de status: se o trabalho pai ficou sem subtrabalhos/artefatos
        // ou se algum subtrabalho restante ainda está incompleto, volta o status de `done` para `pending`.
        const hasAnySubOrArtifact =
          nextBranches.length > 0 || nextArtifacts.length > 0 || remainingChildren.length > 0;
        const hasIncompleteChild = remainingChildren.some((c) => c.status !== 'done');
        const nextStatus: MicrojobNodeStatus =
          n.status === 'done' && (!hasAnySubOrArtifact || hasIncompleteChild)
            ? 'pending'
            : n.status;

        return {
          ...n,
          status: nextStatus,
          ...(kind === 'branch' ? { agentBranches: nextBranches, artifacts: nextArtifacts } : {}),
        };
      }),
    };
    setGraph(nextGraph);
    if (selectedSelectionId === subId) {
      setSelectedSelectionId(parentTaskId);
    }
    try {
      const targetUid = uid || user?.uid;
      if (targetUid && brandId && jobId) {
        await updateDoc(doc(db, 'users', targetUid, 'brands', brandId, 'jobs', jobId), {
          microjobGraph: nextGraph,
        });
      }
      setToastSuccess('Subtrabalho excluído permanentemente.');
    } catch {
      setApiBannerError('Não foi possível salvar a exclusão no servidor.');
    }
  };

  const handleDeleteArtifact = async (parentTaskId: string, artifactId: string) => {
    const nextGraph: MicrojobGraphState = {
      ...graph,
      nodes: graph.nodes.map((n) => {
        if (n.taskId !== parentTaskId) return n;
        const nextArtifacts = (n.artifacts || []).filter((a) => a.artifactId !== artifactId);
        return { ...n, artifacts: nextArtifacts };
      }),
    };
    setGraph(nextGraph);
    if (selectedSelectionId === artifactId) {
      setSelectedSelectionId(parentTaskId);
    }
    try {
      const targetUid = uid || user?.uid;
      if (targetUid && brandId && jobId) {
        await updateDoc(doc(db, 'users', targetUid, 'brands', brandId, 'jobs', jobId), {
          microjobGraph: nextGraph,
        });
      }
      setToastSuccess('Artefato destruído permanentemente.');
    } catch {
      setApiBannerError('Não foi possível salvar a exclusão do artefato no servidor.');
    }
  };

  const handleDeleteStageBranch = async (taskId: string) => {
    const nextGraph: MicrojobGraphState = {
      ...graph,
      nodes: graph.nodes
        .filter((n) => !(n.category === 'subtask' && n.parentTaskId === taskId))
        .map((n) => {
          if (n.taskId !== taskId) return n;
          return {
            ...n,
            status: 'pending',
            agentBranches: [],
            artifacts: [],
          };
        }),
    };
    setGraph(nextGraph);
    setSelectedSelectionId(taskId);
    try {
      const targetUid = uid || user?.uid;
      if (targetUid && brandId && jobId) {
        await updateDoc(doc(db, 'users', targetUid, 'brands', brandId, 'jobs', jobId), {
          microjobGraph: nextGraph,
        });
      }
      setToastSuccess('Galho inteiro marcado para destruição sequencial.');
    } catch {
      setApiBannerError('Não foi possível salvar a exclusão do galho no servidor.');
    }
  };

  const providerLabel = 'vTurbo Core';

  const coreMeta = useMemo<CoreMetaInput>(
    () => ({
      jobTitle,
      jobId,
      brandId,
      styleId: selectedStyleOverride === 'automatico' ? jobStyleId : selectedStyleOverride,
      aspectRatio: jobAspectRatio,
      providerLabel,
      narrationBrief:
        officialNarrationArtifact?.narrationText ||
        (typeof step2Node?.previewData?.narrationText === 'string'
          ? step2Node.previewData.narrationText
          : '') ||
        jobNarrationBrief,
      createdAtMs:
        jobCreatedAtMs && jobCreatedAtMs > 0
          ? jobCreatedAtMs
          : graph.createdAt
            ? Date.parse(graph.createdAt)
            : Date.now(),
      finishedAtMs: jobFinishedAtMs,
      executionMode,
      onToggleExecutionMode: handleToggleExecutionMode,
    }),
    [
      jobTitle,
      jobId,
      brandId,
      selectedStyleOverride,
      jobStyleId,
      jobAspectRatio,
      providerLabel,
      officialNarrationArtifact,
      step2Node,
      jobNarrationBrief,
      jobCreatedAtMs,
      jobFinishedAtMs,
      graph.createdAt,
      executionMode,
      handleToggleExecutionMode,
    ]
  );

  const effectiveVoiceLib =
    resolvedSelection.kind === 'agent' &&
    resolvedSelection.agentBranch &&
    selectedNode?.stepCode === 'step_2_tts'
      ? normalizeVoiceMotor(
          resolvedSelection.agentBranch.model || resolvedSelection.agentBranch.engine
        )
      : voiceLib;

  const effectiveLlmModel =
    resolvedSelection.kind === 'agent' &&
    resolvedSelection.agentBranch &&
    selectedNode?.stepCode !== 'step_2_tts'
      ? resolvedSelection.agentBranch.model ||
        resolvedSelection.agentBranch.specs?.motor ||
        resolvedSelection.agentBranch.specs?.modelo ||
        selectedLlmModel
      : selectedLlmModel;

  useEffect(() => {
    if (resolvedSelection.kind === 'agent' && resolvedSelection.agentBranch) {
      if (selectedNode?.stepCode === 'step_2_tts') {
        const agMotor = normalizeVoiceMotor(
          resolvedSelection.agentBranch.model || resolvedSelection.agentBranch.engine
        );
        setVoiceLib(agMotor);
        const targetList = agMotor === 'xtts-v2' ? XTTS_VOICES : EDGE_TTS_VOICES;
        if (!targetList.some((v) => v.value === selectedVoice)) {
          setSelectedVoice(targetList[0].value);
        }
      } else if (resolvedSelection.agentBranch.model) {
        setSelectedLlmModel(resolvedSelection.agentBranch.model);
      }
    }
  }, [resolvedSelection, selectedNode?.stepCode, selectedVoice]);

  const handleRedoFirstStages = async () => {
    if (busyTaskId) return;
    const stepOrder = ['step_1_init', 'step_2_tts', 'step_3_temp_model'] as const;
    for (const sc of stepOrder) {
      const targetNode = graph.nodes.find((n) => n.stepCode === sc);
      if (!targetNode) continue;
      const ok = await runSingleNode(targetNode, buildNodeExecutionInput(targetNode));
      if (!ok) break;
    }
  };

  const voiceChoices = effectiveVoiceLib === 'xtts-v2' ? XTTS_VOICES : EDGE_TTS_VOICES;
  const selectedStepMeta = selectedNode ? STEP_EXECUTION_META[selectedNode.stepCode] : null;
  const step3LivePhaseIndex = Math.min(3, Math.floor(busyElapsedSec / 2.2));
  const selectedStep3Role =
    resolvedSelection.kind === 'agent' &&
    resolvedSelection.agentBranch &&
    selectedNode?.stepCode === 'step_3_temp_model'
      ? getStep3AgentRole(resolvedSelection.agentBranch)
      : null;

  // Carrega ao vivo 1 ou 2 prompts oficiais do Prompt Studio conforme o nó/subtrabalho selecionado
  useEffect(() => {
    if (!selectedNode) {
      setLiveStudioPrompts([]);
      return;
    }

    const targets: Array<{ kind: string; title: string }> = [];
    if (selectedNode.stepCode === 'step_3_temp_model') {
      if (resolvedSelection.kind === 'agent' && selectedStep3Role === 'bgm') {
        targets.push({
          kind: 'bgm_selection',
          title: 'Seleção de Trilha Sonora BGM (bgm_selection)',
        });
      } else if (resolvedSelection.kind === 'agent' && selectedStep3Role === 'temp_model') {
        targets.push({
          kind: 'temporary_model_audio',
          title: 'Modelo Temporário · Efeitos & SFX (temporary_model_audio)',
        });
      } else {
        // Nível de Trabalho (pai): exibe os 2 prompts dos dois subtrabalhos de IA
        targets.push(
          {
            kind: 'bgm_selection',
            title: 'Seleção de Trilha Sonora BGM (bgm_selection)',
          },
          {
            kind: 'temporary_model_audio',
            title: 'Modelo Temporário · Efeitos & SFX (temporary_model_audio)',
          }
        );
      }
    } else if (
      selectedNode.stepCode === 'step_5_asset_item' ||
      selectedNode.stepCode === 'step_6_specialist'
    ) {
      if (selectedNode.input?.mode === 'reused_bundle' || selectedNode.input?.kind === 'reused_bundle') {
        setLiveStudioPrompts([]);
        return;
      }
      const assetKind = String(selectedNode.input?.kind || 'image').toLowerCase();
      const rawAssetIdea = String(
        customAssetPrompt || selectedNode.input?.prompt || selectedNode.input?.label || 'Studio visual asset'
      ).trim();
      const effectiveStyle = selectedStyleOverride === 'automatico' ? jobStyleId : selectedStyleOverride;
      const assetAspect = String(selectedNode.input?.aspectRatio || jobAspectRatio || '9:16');
      const isProcedural = ['environment', 'character', 'object'].includes(assetKind);
      const inheritedModel = String(
        selectedNode.input?.model ||
          selectedNode.recommendedModel ||
          (assetKind === 'video'
            ? selectedVideoAssetModel
            : isProcedural
              ? selectedLlmModel
              : 'vturbo-vision-1.0')
      );
      const executedPromptUsed =
        typeof selectedNode.previewData?.promptUsed === 'string'
          ? selectedNode.previewData.promptUsed.trim()
          : '';
      if (executedPromptUsed) {
        const promptTitleMap = isProcedural
          ? assetKind === 'environment'
            ? { kind: 'world_create_edit', title: `Editor de Ambientes 2D/2.5D (world_create_edit) · ${inheritedModel}` }
            : assetKind === 'character'
              ? { kind: 'character_create_edit', title: `Editor de Personagens 2D (character_create_edit) · ${inheritedModel}` }
              : { kind: 'object_create_edit', title: `Editor de Objetos 2D (object_create_edit) · ${inheritedModel}` }
          : assetKind === 'video'
            ? { kind: 'video_generation_envelope', title: `Encapador de Vídeo (video_generation_envelope) · ${inheritedModel}` }
            : { kind: 'image_generation_envelope', title: `Encapador de Imagem (image_generation_envelope) · ${inheritedModel}` };
        setLiveStudioPrompts([
          {
            kind: promptTitleMap.kind,
            title: promptTitleMap.title,
            content: executedPromptUsed,
          },
        ]);
        return;
      }
      if (isProcedural) {
        const procPromptMeta =
          assetKind === 'environment'
            ? {
                kind: 'world_create_edit',
                title: `Ambiente 2D/2.5D (world_create_edit) · ${inheritedModel}`,
              }
            : assetKind === 'character'
              ? {
                  kind: 'character_create_edit',
                  title: `Personagem 2D (character_create_edit) · ${inheritedModel}`,
                }
              : {
                  kind: 'object_create_edit',
                  title: `Objeto 2D/3D (object_create_edit) · ${inheritedModel}`,
                };
        targets.push(procPromptMeta);
      } else {
        targets.push({
          kind: assetKind === 'video' ? 'video_generation_envelope' : 'image_generation_envelope',
          title:
            assetKind === 'video'
              ? `Encapador de Vídeo (video_generation_envelope · ${inheritedModel})`
              : `Encapador de Imagem (image_generation_envelope · ${inheritedModel})`,
        });
      }
    } else {
      const singleMap: Record<string, { kind: string; title: string }> = {
        step_2_tts: {
          kind: 'narration_expand',
          title: 'Expansão de Narração Contínua (narration_expand)',
        },
        step_5_assets: {
          kind: 'noble_assets',
          title: 'Geração de Ativos Nobres (noble_assets)',
        },
        step_6_enrich: {
          kind: 'scene_enrichment',
          title: 'Enriquecimento de Cenas (scene_enrichment)',
        },
        step_6_enrich_scene: {
          kind: 'scene_enrichment',
          title: 'Enriquecimento de Cenas (scene_enrichment)',
        },
        step_9_polish: {
          kind: 'polish_qa',
          title: 'Polish & QA Cinematográfico (polish_qa)',
        },
      };
      const found = singleMap[selectedNode.stepCode];
      if (found) targets.push(found);
    }

    if (targets.length === 0) {
      setLiveStudioPrompts([]);
      return;
    }

    const subNodeIdea =
      selectedNode.stepCode === 'step_5_asset_item' || selectedNode.stepCode === 'step_6_specialist'
        ? String(customAssetPrompt || selectedNode.input?.prompt || selectedNode.input?.label || jobTitle).trim()
        : jobTitle;
    const subNodeAssetKind =
      selectedNode.stepCode === 'step_5_asset_item' || selectedNode.stepCode === 'step_6_specialist'
        ? String(selectedNode.input?.kind || 'image').toLowerCase()
        : undefined;
    const subNodeColorMode = String(selectedNode.input?.colorInputMode || colorInputMode || 'auto');

    let cancelled = false;
    Promise.all(
      targets.map((t) =>
        fetch('/api/studio/prompts/build', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: t.kind,
            params: {
              uid: uid || user?.uid,
              brandId,
              jobId,
              title: jobTitle,
              idea: subNodeIdea,
              assetKind: subNodeAssetKind,
              colorInputMode: subNodeColorMode,
              styleId: selectedStyleOverride === 'automatico' ? jobStyleId : selectedStyleOverride,
              aspectRatio: jobAspectRatio,
              deliveryMode: 'internal_api',
            },
          }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => ({
            kind: t.kind,
            title: t.title,
            content: typeof data?.prompt === 'string' ? data.prompt : '',
          }))
          .catch(() => ({ kind: t.kind, title: t.title, content: '' }))
      )
    ).then((results) => {
      if (!cancelled) {
        setLiveStudioPrompts(results.filter((r) => r.content));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [selectedNode?.taskId, selectedNode?.stepCode, selectedNode?.previewData?.promptUsed, customAssetPrompt, colorInputMode, resolvedSelection.kind, selectedStep3Role, uid, user?.uid, brandId, jobId, jobTitle, jobStyleId, selectedStyleOverride, jobAspectRatio]);

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col lg:flex-row bg-[#050505] overflow-hidden">
      {/* Áudios ocultos para Mix (Narração Oficial + Trilha BGM) */}
      {narrationAudioUrlForMix && (
        <audio
          ref={mixVoiceRef}
          src={narrationAudioUrlForMix}
          onEnded={() => {
            mixBgmRef.current?.pause();
            setIsPlayingMix(false);
          }}
        />
      )}
      {activeBgmUrlForMix && <audio ref={mixBgmRef} src={activeBgmUrlForMix} loop />}

      {/* ═══════════════════════════════════════════════════════════════════════
          COLUNA PRINCIPAL: FLUXO NEURAL OU FÁBRICA 3D ISOMÉTRICA
         ═══════════════════════════════════════════════════════════════════════ */}
      <div className="relative flex-1 min-w-0 min-h-[420px] flex flex-col overflow-hidden">
        {/* Barra flutuante superior: Seletor Fluxo Neural vs Fábrica 3D + Ação Global */}
        <div className="pointer-events-none absolute top-3.5 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2">
          {/* Switcher das 4 Abas: Fila (padrão) | Fluxo | Base 3D | Virtual */}
          <div className="pointer-events-auto inline-flex items-center p-1 rounded-xl bg-[#0a0a0d]/95 border border-zinc-800/90 backdrop-blur-md shadow-xl">
            <button
              type="button"
              onClick={() => setViewMode('queue')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewMode === 'queue'
                  ? 'bg-gradient-to-r from-[#F5B800] to-amber-400 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              Fila
            </button>
            <button
              type="button"
              onClick={() => setViewMode('flow')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewMode === 'flow'
                  ? 'bg-gradient-to-r from-[#F5B800] to-amber-400 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Network className="w-3.5 h-3.5" />
              Fluxo
            </button>
            <button
              type="button"
              onClick={() => setViewMode('base3d')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewMode === 'base3d'
                  ? 'bg-gradient-to-r from-[#F5B800] to-amber-400 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              Base 3D
            </button>
            <button
              type="button"
              onClick={() => setViewMode('virtual3d')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewMode === 'virtual3d'
                  ? 'bg-gradient-to-r from-[#F5B800] to-amber-400 text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Footprints className="w-3.5 h-3.5" />
              Virtual
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            {(isAutoRunning || graph.nodes.some((n) => n.status === 'running')) && (
              <button
                type="button"
                disabled={isPausePending}
                onClick={async () => {
                  pauseRequestedRef.current = true;
                  setIsPausePending(true);
                  const targetUid = uid || user?.uid;
                  if (targetUid && brandId && jobId) {
                    await updateDoc(
                      doc(db, 'users', targetUid, 'brands', brandId, 'jobs', jobId),
                      { 'microjobGraph.pauseRequested': true }
                    ).catch(() => {});
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-amber-500/50 text-amber-300 text-xs font-bold transition disabled:opacity-60"
                title="Finaliza a etapa atual e pausa antes de iniciar a próxima"
              >
                <Pause className="w-3.5 h-3.5" />
                {isPausePending ? 'Pausando após etapa...' : 'Pausar Fluxo'}
              </button>
            )}
            {resolvedSelection.kind === 'core' ? (
              <button
                type="button"
                disabled={isAutoRunning || Boolean(busyTaskId)}
                onClick={async () => {
                  await handleSaveGlobalExecutionPrefs(true);
                  await runNextPendingChain();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#F5B800] to-amber-400 hover:from-amber-400 hover:to-amber-300 disabled:opacity-50 text-zinc-950 text-xs font-black shadow-[0_0_20px_rgba(245,184,0,0.28)] transition"
              >
                {isAutoRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                {isAutoRunning ? 'Produzindo...' : 'Iniciar Trabalho Global'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSelectedSelectionId('core_orchestrator')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900/95 hover:bg-zinc-800 border border-[#F5B800]/45 text-[#F5B800] text-xs font-bold shadow-lg transition"
                title="Selecionar o card do Orquestrador Global"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Orquestrador Global
              </button>
            )}
          </div>
        </div>

        {/* Banner de Erro ou Sucesso */}
        {apiBannerError && (
          <div className="absolute top-16 left-4 right-4 z-30 px-3.5 py-2.5 rounded-xl bg-rose-950/95 border border-rose-500/50 backdrop-blur-md text-xs text-rose-100 flex items-center justify-between gap-2 shadow-xl">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
              <span className="truncate">{apiBannerError}</span>
            </div>
            <button
              type="button"
              onClick={() => setApiBannerError(null)}
              className="text-[10px] font-bold uppercase text-rose-300 hover:text-white shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        {toastSuccess && !apiBannerError && (
          <div className="absolute top-16 right-4 z-30 px-3.5 py-2 rounded-xl bg-emerald-950/95 border border-emerald-500/50 backdrop-blur-md text-xs font-bold text-emerald-200 flex items-center gap-2 shadow-xl">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastSuccess}</span>
          </div>
        )}

        {viewMode === 'queue' ? (
          <JobLinearQueueView
            graph={graph}
            selectedSelectionId={selectedSelectionId}
            busyTaskId={busyTaskId}
            jobTitle={coreMeta.jobTitle}
            jobId={jobId}
            brandId={brandId}
            styleId={coreMeta.styleId}
            aspectRatio={coreMeta.aspectRatio}
            providerLabel={providerLabel}
            visualGenerationMode={visualGenerationMode}
            narrationBrief={coreMeta.narrationBrief}
            createdAtMs={coreMeta.createdAtMs}
            finishedAtMs={coreMeta.finishedAtMs}
            editorHref={editorHref}
            onSelectId={setSelectedSelectionId}
            onRunNode={(node) => {
              void runSingleNode(node, buildNodeExecutionInput(node));
            }}
          />
        ) : viewMode === 'flow' ? (
          <ReactFlowProvider>
            <NeuralFlowViewport
              graph={graph}
              selectedSelectionId={selectedSelectionId}
              busyTaskId={busyTaskId}
              coreMeta={coreMeta}
              onSelectId={setSelectedSelectionId}
            />
          </ReactFlowProvider>
        ) : (
          <OrchestratorFactory3DView
            graph={graph}
            selectedSelectionId={selectedSelectionId}
            jobTitle={jobTitle || 'Projeto IA'}
            executionMode={executionMode}
            navigationMode={viewMode === 'virtual3d' ? 'first_person' : 'orbital'}
            liveLogs={liveLogs}
            planning={{
              jobId,
              jobTitle: jobTitle || 'Projeto IA',
              brandId,
              styleId: jobStyleId,
              aspectRatio: jobAspectRatio,
              narrationBrief: jobNarrationBrief,
            }}
            onToggleExecutionMode={handleToggleExecutionMode}
            onNavigationModeChange={(nextMode) =>
              setViewMode(nextMode === 'first_person' ? 'virtual3d' : 'base3d')
            }
            onSelectId={setSelectedSelectionId}
            onDeleteSubjob={handleDeleteSubjob}
            onDeleteArtifact={handleDeleteArtifact}
            onDeleteStageBranch={handleDeleteStageBranch}
            onDeleteJob={onDeleteJob}
          />
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          PAINEL DIREITO FIXO: INSPETOR POLIMÓRFICO (ETAPA / AGENTE / ARTEFATO 3D)
         ═══════════════════════════════════════════════════════════════════════ */}
      <aside className="w-full lg:w-[400px] xl:w-[430px] shrink-0 border-t lg:border-t-0 lg:border-l border-zinc-800/90 bg-[#08080a] flex flex-col min-h-0 overflow-hidden">
        {/* Cabeçalho do Item Selecionado */}
        <div className="px-4 py-3.5 border-b border-zinc-800/90 bg-[#0a0a0d] shrink-0">
          {resolvedSelection.kind === 'core' ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Crown className="w-4 h-4 text-[#F5B800] shrink-0" />
                  <h3 className="text-sm font-black text-white truncate">Núcleo Orquestrador</h3>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                    executionMode === 'auto'
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-300'
                  }`}
                >
                  {executionMode === 'auto' ? 'Automático' : 'Manual'}
                </span>
              </div>
              <div className="text-[10px] text-zinc-400">
                Preferências globais de motor e modelo para toda a execução do vídeo
              </div>
            </div>
          ) : resolvedSelection.kind === 'artifact' && resolvedSelection.artifact ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 bg-amber-400 shrink-0"
                    style={{
                      clipPath:
                        'polygon(30% 0%, 70% 0%, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0% 70%, 0% 30%)',
                    }}
                  />
                  <h3 className="text-sm font-black text-white truncate">
                    {resolvedSelection.artifact.label}
                  </h3>
                </div>
                {resolvedSelection.artifact.isSelected ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black text-emerald-300 shrink-0">
                    <Crown className="w-3 h-3" />
                    OFICIAL
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-[10px] font-bold text-zinc-400 shrink-0">
                    Variação #{resolvedSelection.artifact.versionIndex}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-zinc-400">
                <span>Artefato Digital 3D · {resolvedSelection.targetNode?.label}</span>
                {resolvedSelection.artifact.durationMs && (
                  <span className="text-amber-300">
                    {(resolvedSelection.artifact.durationMs / 1000).toFixed(1)}s exec.
                  </span>
                )}
              </div>
            </div>
          ) : resolvedSelection.kind === 'agent' && resolvedSelection.agentBranch ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Bot className="w-4 h-4 text-amber-400 shrink-0" />
                  <h3 className="text-sm font-black text-white truncate">
                    {resolvedSelection.agentBranch.label}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/40 text-[10px] font-bold text-violet-200 shrink-0">
                  Agente ({resolvedSelection.agentBranch.runsCount}x)
                </span>
              </div>
              <div className="text-[10px] font-mono text-zinc-400">
                Galho de {resolvedSelection.targetNode?.label} ·{' '}
                {resolvedSelection.agentBranch.durationMs
                  ? `${(resolvedSelection.agentBranch.durationMs / 1000).toFixed(1)}s`
                  : '—'}
              </div>
            </div>
          ) : selectedNode ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-black text-white truncate">{selectedNode.label}</h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                    STATUS_BADGE[selectedNode.status].cls
                  }`}
                >
                  {STATUS_BADGE[selectedNode.status].label}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[10px]">
                {selectedStepMeta && (
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-black uppercase ${
                      selectedStepMeta.nature === 'ai'
                        ? 'bg-violet-500/20 text-violet-200 border border-violet-400/40'
                        : selectedStepMeta.nature === 'human'
                          ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                          : 'bg-cyan-500/15 text-cyan-200 border border-cyan-500/40'
                    }`}
                  >
                    {selectedStepMeta.nature === 'ai' ? (
                      <Sparkles className="w-2.5 h-2.5" />
                    ) : selectedStepMeta.nature === 'human' ? (
                      <UserCheck className="w-2.5 h-2.5" />
                    ) : (
                      <Code2 className="w-2.5 h-2.5" />
                    )}
                    {selectedStepMeta.badgeLabel}
                  </span>
                )}
                <span className="font-mono text-zinc-400">Tentativas: {selectedNode.attempts}</span>
                {typeof selectedNode.durationMs === 'number' && selectedNode.durationMs > 0 && (
                  <span className="font-mono text-amber-300">
                    {(selectedNode.durationMs / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="text-xs text-zinc-500 flex items-center gap-2">
              <Clock className="w-4 h-4" /> Selecione um nó no canvas.
            </div>
          )}
        </div>

        {/* Corpo Rolável do Inspetor */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
          {/* ═══════════════════════════════════════════════════════════════════
              MODO NÚCLEO ORQUESTRADOR: CONFIGURAÇÃO GLOBAL COMPLETA DO VÍDEO
             ═══════════════════════════════════════════════════════════════════ */}
          {resolvedSelection.kind === 'core' && (
            <div className="space-y-3">
              {/* 0. Modo de Execução */}
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  0. Modo de Execução do Fluxo
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleExecutionMode('auto')}
                    className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border transition ${
                      executionMode === 'auto'
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    Automático (pula checkpoints)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleExecutionMode('manual')}
                    className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border transition ${
                      executionMode === 'manual'
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    Manual (pausa nos checkpoints)
                  </button>
                </div>
              </div>

              {/* 1. Planejamento, Roteiro & Modelagem 2D/3D (LLM) */}
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  1. Planejamento & Modelagem 2D/3D (LLM)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Motor
                    </span>
                    <Select
                      size="sm"
                      value="self_hosted_oss"
                      onChange={() => setProviderProfile('self_hosted_oss')}
                      options={[
                        { value: 'self_hosted_oss', label: 'vTurbo Core' },
                      ]}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Modelo
                    </span>
                    <Select
                      size="sm"
                      value={selectedLlmModel}
                      onChange={setSelectedLlmModel}
                      options={llmModelOptions.map((m) => ({ value: m.id, label: m.label }))}
                    />
                  </div>
                </div>
              </div>

              {/* 2. Narração & Voz (TTS · Etapa 2) */}
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                  2. Narração & Voz (TTS · Etapa 2)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Motor
                    </span>
                    <Select
                      size="sm"
                      value={voiceLib}
                      onChange={(val) => {
                        setVoiceLib(val);
                        const nextList = val === 'xtts-v2' ? XTTS_VOICES : EDGE_TTS_VOICES;
                        if (!nextList.some((v) => v.value === selectedVoice)) {
                          setSelectedVoice(nextList[0].value);
                        }
                      }}
                      options={[
                        { value: 'edge-tts', label: 'vTurbo Voice Neural' },
                      ]}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Velocidade
                    </span>
                    <Select
                      size="sm"
                      value={voiceSpeed}
                      onChange={setVoiceSpeed}
                      options={SPEED_OPTIONS}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Voz
                  </span>
                  <Select
                    size="sm"
                    value={selectedVoice}
                    onChange={setSelectedVoice}
                    options={voiceChoices}
                  />
                </div>
              </div>

              {/* 3. Trilha Sonora & Modelo Temporário (Etapa 3) */}
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                  3. Trilha Sonora & Modelo Temporário (Etapa 3)
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Trilha (BGM)
                  </span>
                  <Select
                    size="sm"
                    value={selectedBgmId}
                    onChange={setSelectedBgmId}
                    options={[
                      { value: 'automatico', label: 'Automático (IA escolhe da nuvem)' },
                      ...bgmCatalog.map((b) => ({ value: b.id, label: b.name })),
                    ]}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Estilo Visual
                    </span>
                    <Select
                      size="sm"
                      value={selectedStyleOverride}
                      onChange={setSelectedStyleOverride}
                      options={[
                        { value: 'automatico', label: `Manter (${jobStyleId})` },
                        ...stylesCatalog.map((s) => ({ value: s.id, label: s.name })),
                      ]}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Geração Visual
                    </span>
                    <Select
                      size="sm"
                      value={visualGenerationMode}
                      onChange={(val) =>
                        setVisualGenerationMode(val === 'generative' ? 'generative' : 'code')
                      }
                      options={[
                        { value: 'code', label: 'Visual em Código' },
                        { value: 'generative', label: 'Visual Generativa' },
                      ]}
                    />
                  </div>
                </div>
              </div>

              {/* 4. Imagens Generativas (Etapas 5 e 6) */}
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  4. Imagens Generativas (Etapas 5 e 6)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Motor
                    </span>
                    <Select
                      size="sm"
                      value="self_hosted_oss"
                      onChange={() => {
                        setImageProvider('self_hosted_oss');
                        setSelectedAssetModel('vturbo-vision-1.0');
                      }}
                      options={[
                        { value: 'self_hosted_oss', label: 'vTurbo Core' },
                      ]}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Modelo
                    </span>
                    <Select
                      size="sm"
                      value={selectedAssetModel}
                      onChange={setSelectedAssetModel}
                      options={[
                        { value: 'vturbo-vision-1.0', label: 'vTurbo Vision 1.0 (HD)' },
                      ]}
                    />
                  </div>
                </div>
              </div>

              {/* 5. Vídeos Generativos (Etapas 5 e 6) */}
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-violet-300">
                  5. Vídeos Generativos (Etapas 5 e 6)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Motor
                    </span>
                    <Select
                      size="sm"
                      value="self_hosted_oss"
                      onChange={() => {
                        setVideoProvider('self_hosted_oss');
                        setSelectedVideoAssetModel('vturbo-motion-1.0');
                      }}
                      options={[
                        { value: 'self_hosted_oss', label: 'vTurbo Core' },
                      ]}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Modelo
                    </span>
                    <Select
                      size="sm"
                      value={selectedVideoAssetModel}
                      onChange={setSelectedVideoAssetModel}
                      options={[
                        { value: 'vturbo-motion-1.0', label: 'vTurbo Motion 1.0' },
                      ]}
                    />
                  </div>
                </div>
              </div>

              {/* 6. Preferências Globais de Mídia & Cor */}
              <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2.5">
                <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                  6. Preferências Globais de Mídia & Cor
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Origem dos Ativos
                  </span>
                  <Select
                    size="sm"
                    value={assetSourcePolicy}
                    onChange={(v) =>
                      setAssetSourcePolicy(
                        v as 'auto' | 'prioritize_library' | 'library_only' | 'generate_only'
                      )
                    }
                    options={[
                      { value: 'auto', label: 'Automático (Biblioteca + Geração)' },
                      { value: 'prioritize_library', label: 'Priorizar Biblioteca' },
                      { value: 'library_only', label: 'Usar Apenas Biblioteca' },
                      { value: 'generate_only', label: 'Usar Apenas Geração (100% Novo)' },
                    ]}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Cor de Entrada
                    </span>
                    <Select
                      size="sm"
                      value={colorInputMode}
                      onChange={(v) => setColorInputMode(v as 'auto' | 'brand' | 'style' | 'neutral')}
                      options={[
                        { value: 'auto', label: 'Automático (IA)' },
                        { value: 'brand', label: 'Cor da Marca' },
                        { value: 'style', label: 'Cor do Estilo' },
                        { value: 'neutral', label: 'Cor Neutra' },
                      ]}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Qtd. Global (Etapa 5)
                    </span>
                    <Select
                      size="sm"
                      value={String(minGlobalAssets)}
                      onChange={(v) => setMinGlobalAssets(Number(v))}
                      options={[
                        { value: '0', label: 'Automático (IA)' },
                        { value: '3', label: 'Mín. 3 ativos' },
                        { value: '5', label: 'Mín. 5 ativos' },
                        { value: '8', label: 'Mín. 8 ativos' },
                        { value: '10', label: 'Mín. 10 ativos' },
                      ]}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Preferência Visual (Multi-seleção)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setVisualTypePreferences([])}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition ${
                        visualTypePreferences.length === 0
                          ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Automático (IA)
                    </button>
                    {(['image', 'video', 'object'] as const).map((t) => {
                      const active = visualTypePreferences.includes(t);
                      const label = t === 'image' ? 'Imagem' : t === 'video' ? 'Vídeo' : 'Objeto';
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() =>
                            setVisualTypePreferences((prev) =>
                              prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition ${
                            active
                              ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Observações Globais (Opcional)
                  </span>
                  <textarea
                    rows={2}
                    value={userObservations}
                    onChange={(e) => setUserObservations(e.target.value)}
                    placeholder="Diretrizes extras aplicadas às etapas do vídeo..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400 resize-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════════
              MODO INSPEÇÃO DE ARTEFATO DIGITAL (PENTÁGONO 3D CLICADO)
             ═══════════════════════════════════════════════════════════════════ */}
          {resolvedSelection.kind === 'artifact' &&
            resolvedSelection.artifact &&
            selectedNode && (
              <div className="space-y-3">
                {/* Especificações do Artefato */}
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                    Especificações do Artefato
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    {Object.entries(resolvedSelection.artifact.specs || {}).map(([k, v]) => (
                      <div key={k} className="px-2 py-1 rounded bg-zinc-900/80 border border-zinc-800/80">
                        <span className="text-[9px] uppercase text-zinc-500 block">{k}</span>
                        <span className="font-mono text-zinc-200 truncate block">{v}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Player de Narração desta Variação */}
                {resolvedSelection.artifact.kind === 'narration' &&
                  resolvedSelection.artifact.audioUrl && (
                    <div className="p-3.5 rounded-xl bg-[#0c0c10] border border-emerald-500/35 space-y-2">
                      <div className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5">
                        <Volume2 className="w-3.5 h-3.5" />
                        Ouvir {resolvedSelection.artifact.label}
                      </div>
                      <audio
                        controls
                        src={resolvedSelection.artifact.audioUrl}
                        className="w-full h-9"
                      />
                    </div>
                  )}

                {/* Player de Trilha BGM desta Variação + Mix */}
                {resolvedSelection.artifact.kind === 'bgm' && resolvedSelection.artifact.bgmUrl && (
                  <div className="p-3.5 rounded-xl bg-[#0c0c10] border border-amber-500/35 space-y-2.5">
                    <div className="text-xs font-bold text-amber-300 inline-flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5" />
                      {resolvedSelection.artifact.bgmName || resolvedSelection.artifact.label}
                    </div>
                    <audio
                      controls
                      src={resolvedSelection.artifact.bgmUrl}
                      className="w-full h-9"
                    />
                    {narrationAudioUrlForMix && (
                      <button
                        type="button"
                        onClick={togglePlayMix}
                        className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-200"
                      >
                        {isPlayingMix ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current text-amber-400" />
                            Parar Mix (Narração Oficial + Trilha)
                          </>
                        ) : (
                          <>
                            <Headphones className="w-3.5 h-3.5 text-amber-400" />
                            Ouvir Mix (Narração Oficial + Esta Trilha)
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}

                {/* Prévia do Modelo Temporário desta Variação */}
                {resolvedSelection.artifact.kind === 'temp_model' &&
                  resolvedSelection.artifact.tempModel && (
                    <div className="p-3.5 rounded-xl bg-[#0c0c10] border border-violet-500/40 space-y-2.5">
                      <div className="text-xs font-bold text-violet-200 inline-flex items-center gap-1.5">
                        <Clapperboard className="w-3.5 h-3.5 text-amber-400" />
                        {resolvedSelection.artifact.tempModel.scenes.length} cenas com efeitos (
                        {resolvedSelection.artifact.tempModel.totalDurationSec}s)
                      </div>
                      <div className="space-y-1 max-h-32 overflow-y-auto">
                        {resolvedSelection.artifact.tempModel.scenes.map((sc) => (
                          <div
                            key={sc.order}
                            className="flex items-center justify-between px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[11px]"
                          >
                            <span className="text-zinc-200 truncate">
                              {sc.order}. {sc.effectName}
                            </span>
                            <span className="font-mono text-[10px] text-zinc-500">
                              {sc.durationSec.toFixed(1)}s
                            </span>
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewingTempModel(resolvedSelection.artifact?.tempModel || null)
                        }
                        className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#F5B800] to-amber-400 text-zinc-950 text-xs font-black"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                        Visualizar Prévia deste Modelo Temporário
                      </button>
                    </div>
                  )}

                {/* Prévia Visual de Vídeo (MP4 Final Etapa 11 ou Bloco MP4 Etapa 8 / 11.1) */}
                {(resolvedSelection.artifact.kind === 'final_video' ||
                  resolvedSelection.artifact.kind === 'render_block' ||
                  (resolvedSelection.artifact.kind === 'video' &&
                    selectedNode.stepCode !== 'step_5_asset_item' &&
                    selectedNode.stepCode !== 'step_6_specialist')) &&
                  (() => {
                    const art = resolvedSelection.artifact!;
                    const finalUrl =
                      art.videoUrl ||
                      (typeof selectedNode.previewData?.videoUrl === 'string'
                        ? selectedNode.previewData.videoUrl
                        : '') ||
                      (typeof (selectedNode.output as Record<string, unknown> | undefined)?.videoUrl === 'string'
                        ? String((selectedNode.output as Record<string, unknown>).videoUrl)
                        : '') ||
                      (typeof (selectedNode.output as Record<string, unknown> | undefined)?.sceneVideoUrl === 'string'
                        ? String((selectedNode.output as Record<string, unknown>).sceneVideoUrl)
                        : '') ||
                      (typeof (selectedNode.output as Record<string, unknown> | undefined)?.concatVideoUrl === 'string'
                        ? String((selectedNode.output as Record<string, unknown>).concatVideoUrl)
                        : '');
                    const thumbUrl =
                      typeof selectedNode.previewData?.thumbnailUrl === 'string'
                        ? selectedNode.previewData.thumbnailUrl
                        : undefined;
                    const renderModeLabel =
                      art.specs?.motor ||
                      art.specs?.efeito ||
                      (selectedNode.previewData?.renderMode === 'playwright-temporary-model'
                        ? 'Palco Playwright + Efeitos GSAP'
                        : 'Render Worker');
                    if (!finalUrl) {
                      return (
                        <div className="p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/35 text-xs text-amber-200">
                          Nenhum arquivo MP4 vinculado a este artefato ainda. Reexecute esta etapa para gerar o vídeo.
                        </div>
                      );
                    }
                    return (
                      <div className="p-3.5 rounded-xl bg-[#0c0c10] border border-emerald-500/40 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5">
                            <Clapperboard className="w-3.5 h-3.5" />
                            {art.label}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[9px] font-bold text-emerald-300">
                              {renderModeLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setFullscreenAssetPreview({
                                  type: 'video',
                                  url: finalUrl,
                                  label: art.label,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-semibold text-zinc-200 transition"
                            >
                              <Maximize2 className="w-3 h-3" />
                              Tela Cheia
                            </button>
                          </div>
                        </div>
                        <video
                          key={finalUrl}
                          controls
                          playsInline
                          preload="metadata"
                          poster={thumbUrl}
                          src={finalUrl}
                          className="w-full max-h-72 rounded-lg bg-black border border-zinc-800 object-contain"
                        />
                        <div className="flex items-center gap-2">
                          <a
                            href={finalUrl}
                            target="_blank"
                            rel="noreferrer"
                            download={`${jobId || 'video-turbo'}.mp4`}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-[#F5B800] to-amber-400 text-zinc-950 text-[11px] font-black transition hover:brightness-105"
                          >
                            <Play className="w-3.5 h-3.5" />
                            Abrir / Baixar MP4
                          </a>
                        </div>
                      </div>
                    );
                  })()}

                {/* Selo de Origem (Gerado pela IA vs Reutilizado da Biblioteca vs Cache) */}
                {selectedNode.stepCode === 'step_5_asset_item' &&
                  (() => {
                    const out = (selectedNode.output || {}) as {
                      origin?: string;
                      reusedFromBrand?: boolean;
                      reusedAssetName?: string;
                      cached?: boolean;
                      assetId?: string;
                    };
                    const isReused = out.origin === 'reused_brand' || out.reusedFromBrand === true;
                    const isCached = out.origin === 'cached' || out.cached === true;
                    return (
                      <div
                        className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 ${
                          isReused
                            ? 'bg-sky-950/35 border-sky-500/40 text-sky-300'
                            : isCached
                              ? 'bg-violet-950/35 border-violet-500/40 text-violet-300'
                              : 'bg-emerald-950/30 border-emerald-500/35 text-emerald-300'
                        }`}
                      >
                        <span>
                          {isReused
                            ? '♻️ Reutilizado da Biblioteca da Marca'
                            : isCached
                              ? '⚡ Reutilizado do Cache (0ms)'
                              : '✨ Gerado Novo pela IA'}
                        </span>
                        {isReused && (out.reusedAssetName || out.assetId) && (
                          <span className="text-[10px] font-mono opacity-80 truncate max-w-[140px]">
                            {out.reusedAssetName || out.assetId}
                          </span>
                        )}
                      </div>
                    );
                  })()}

                {/* Prévia Fiel do Artefato da Etapa 6 (Mídia exata vinculada/gerada ou Variáveis da Cena) */}
                {(selectedNode.stepCode === 'step_6_enrich_scene' ||
                  selectedNode.stepCode === 'step_6_specialist') &&
                  (() => {
                    const art = resolvedSelection.artifact!;
                    const pData = (selectedNode.previewData || {}) as {
                      imageUrl?: string;
                      videoUrl?: string;
                      variablesOverride?: Record<string, unknown>;
                      mediaOverrides?: Record<string, string>;
                    };
                    const out = (selectedNode.output || {}) as {
                      effectId?: string;
                      variablesOverride?: Record<string, unknown>;
                      mediaOverrides?: Record<string, string>;
                    };
                    const vars = (pData.variablesOverride || out.variablesOverride || {}) as Record<string, unknown>;
                    const medias = (pData.mediaOverrides || out.mediaOverrides || {}) as Record<string, string>;
                    const artVideo = art.videoUrl || pData.videoUrl;
                    const artImage = art.imageUrl || pData.imageUrl;

                    return (
                      <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/35 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                            Prévia Fiel da Cena · {art.label}
                          </span>
                          {(artVideo || artImage) && (
                            <button
                              type="button"
                              onClick={() =>
                                setFullscreenAssetPreview({
                                  type: artVideo ? 'video' : 'image',
                                  url: String(artVideo || artImage),
                                  label: art.label,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-semibold text-zinc-200 transition"
                            >
                              <Maximize2 className="w-3 h-3" />
                              Tela Cheia
                            </button>
                          )}
                        </div>
                        {artVideo ? (
                          <video controls src={artVideo} className="w-full max-h-48 rounded-lg bg-black object-contain" />
                        ) : artImage ? (
                          <img
                            src={artImage}
                            alt={art.label}
                            onClick={() =>
                              setFullscreenAssetPreview({ type: 'image', url: artImage, label: art.label })
                            }
                            className="w-full max-h-48 rounded-lg bg-black object-contain cursor-zoom-in"
                          />
                        ) : null}
                        {Object.keys(vars).length > 0 && (
                          <div className="space-y-1 pt-1 border-t border-zinc-800/80">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500 block">
                              Variáveis Preenchidas ({out.effectId || 'efeito'})
                            </span>
                            <div className="space-y-1 max-h-36 overflow-y-auto">
                              {Object.entries(vars).map(([k, v]) => (
                                <div
                                  key={k}
                                  className="px-2 py-1 rounded bg-zinc-900/80 border border-zinc-800/70 text-[10px]"
                                >
                                  <span className="text-amber-300 font-mono">{k}:</span>{' '}
                                  <span className="text-zinc-200">
                                    {Array.isArray(v) ? v.join(' · ') : String(v)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {!artImage && !artVideo && Object.keys(medias).length > 0 && (
                          <div className="grid grid-cols-2 gap-1.5 pt-1">
                            {Object.entries(medias).map(([slot, url]) => (
                              <div key={slot} className="space-y-1">
                                <span className="text-[9px] font-mono text-zinc-500 block">{slot}</span>
                                <img
                                  src={url}
                                  alt={slot}
                                  onClick={() =>
                                    setFullscreenAssetPreview({ type: 'image', url, label: `${art.label} · ${slot}` })
                                  }
                                  className="w-full h-24 rounded border border-zinc-800 object-cover cursor-zoom-in"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                {/* Prévia de Artefato da Etapa 5 (Imagem, Vídeo, Procedural ou Item de Lote Reutilizado) */}
                {selectedNode.stepCode === 'step_5_asset_item' &&
                  (() => {
                    const art = resolvedSelection.artifact!;
                    const rawOut = (selectedNode.output || {}) as {
                      mode?: string;
                      items?: Array<{
                        artifactId?: string;
                        assetId?: string;
                        name?: string;
                        kind?: string;
                        reason?: string;
                        format?: string;
                        mediaUrl?: string;
                        proceduralSpec?: Record<string, unknown>;
                      }>;
                      format?: string;
                      kind?: string;
                      proceduralSpec?: {
                        name?: string;
                        summary?: string;
                        layers?: Array<{ id?: string; role?: string; zIndex?: number; description?: string }>;
                      };
                    };
                    const bundleItem =
                      rawOut.mode === 'reused_bundle' && Array.isArray(rawOut.items)
                        ? rawOut.items.find((it) => it.artifactId === art.artifactId) || rawOut.items[0]
                        : null;
                    const out = bundleItem
                      ? {
                          format: bundleItem.format,
                          kind: bundleItem.kind,
                          proceduralSpec: bundleItem.proceduralSpec as typeof rawOut.proceduralSpec,
                        }
                      : rawOut;
                    const pData = (selectedNode.previewData || {}) as { imageUrl?: string; videoUrl?: string };
                    const effectiveKind = String(
                      bundleItem?.kind || art.specs?.tipo || selectedNode.input?.kind || out.kind || ''
                    ).toLowerCase();
                    const isProceduralKind = ['environment', 'character', 'object'].includes(effectiveKind);
                    const artVideo =
                      (bundleItem?.kind === 'video' ? bundleItem.mediaUrl : undefined) ||
                      art.videoUrl ||
                      pData.videoUrl;
                    const artImage = isProceduralKind
                      ? undefined
                      : (bundleItem && bundleItem.kind !== 'video' && bundleItem.format !== 'procedural_code'
                          ? bundleItem.mediaUrl
                          : undefined) ||
                        art.imageUrl ||
                        pData.imageUrl;
                    const procSpec =
                      (art.meta?.proceduralSpec as Record<string, unknown> | undefined) ||
                      out.proceduralSpec;

                    if (isProceduralKind || out.format === 'procedural_code' || procSpec) {
                      const pKind = (
                        isProceduralKind ? effectiveKind : 'environment'
                      ) as 'environment' | 'character' | 'object';
                      const rawBp = (procSpec || { name: bundleItem?.name || art.label, kind: pKind }) as Record<string, unknown>;
                      const promptHint = String(
                        bundleItem?.name || art.label || selectedNode.input?.prompt || selectedNode.input?.label || ''
                      );
                      const normalizedBp =
                        pKind === 'character'
                          ? normalizeProceduralCharacterBlueprint(rawBp, bundleItem?.name || art.label, promptHint)
                          : pKind === 'object'
                            ? normalizeProceduralObjectBlueprint(rawBp, bundleItem?.name || art.label, promptHint)
                            : normalizeProceduralEnvironmentBlueprint(rawBp, bundleItem?.name || art.label, promptHint);
                      const cleanDesc = (normalizedBp as { description?: string }).description;
                      const rawArtAspect = String(
                        (rawBp as { aspectRatio?: string }).aspectRatio ||
                          selectedNode.input?.aspectRatio ||
                          jobAspectRatio ||
                          '9:16'
                      );
                      const effectiveArtAspect: '9:16' | '16:9' | '1:1' =
                        rawArtAspect === '16:9' ? '16:9' : rawArtAspect === '1:1' ? '1:1' : '9:16';
                      const artStageBoxClass =
                        effectiveArtAspect === '16:9'
                          ? 'w-full aspect-video'
                          : effectiveArtAspect === '1:1'
                            ? 'w-full max-w-[240px] aspect-square mx-auto'
                            : 'w-full max-w-[170px] aspect-[9/16] mx-auto';
                      return (
                        <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/35 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                              Prévia Real ({pKind} · {effectiveArtAspect}) · v{art.versionIndex}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setFullscreenAssetPreview({
                                  type: 'procedural',
                                  proceduralKind: pKind,
                                  proceduralBlueprint: normalizedBp as unknown as Record<string, unknown>,
                                  specJson: JSON.stringify(normalizedBp, null, 2),
                                  aspectRatio: effectiveArtAspect,
                                  label: `${art.label} (${effectiveArtAspect})`,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-semibold text-zinc-200 transition"
                            >
                              <Maximize2 className="w-3 h-3" />
                              Tela Cheia
                            </button>
                          </div>
                          <div className={`${artStageBoxClass} rounded-lg bg-[#08080c] border border-zinc-800 overflow-hidden relative`}>
                            {pKind === 'character' ? (
                              <ProceduralCharacterRuntime
                                blueprint={normalizedBp as CharacterBlueprint}
                                mode="loop"
                                standaloneStage
                                className="w-full h-full"
                              />
                            ) : pKind === 'object' ? (
                              <ProceduralObjectRuntime
                                blueprint={normalizedBp as ProceduralObjectBlueprint}
                                mode="loop"
                                standaloneStage
                                className="w-full h-full"
                              />
                            ) : (
                              <ProceduralWorldRuntime
                                blueprint={normalizedBp as EnvironmentBlueprint}
                                mode="loop"
                                aspectRatio={effectiveArtAspect}
                                className="w-full h-full"
                              />
                            )}
                          </div>
                          {cleanDesc && (
                            <p className="text-[11px] text-zinc-300 leading-snug">{cleanDesc}</p>
                          )}
                        </div>
                      );
                    }
                    if (artVideo || artImage) {
                      return (
                        <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/35 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                              Prévia do Artefato (v{art.versionIndex})
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setFullscreenAssetPreview({
                                  type: artVideo ? 'video' : 'image',
                                  url: String(artVideo || artImage),
                                  label: art.label,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-semibold text-zinc-200 transition"
                            >
                              <Maximize2 className="w-3 h-3" />
                              Tela Cheia
                            </button>
                          </div>
                          {artVideo ? (
                            <video controls src={artVideo} className="w-full max-h-44 rounded-lg bg-black object-contain" />
                          ) : (
                            <img
                              src={artImage}
                              alt={art.label}
                              onClick={() =>
                                setFullscreenAssetPreview({ type: 'image', url: String(artImage), label: art.label })
                              }
                              className="w-full max-h-44 rounded-lg bg-black object-contain cursor-zoom-in"
                            />
                          )}
                        </div>
                      );
                    }
                    return null;
                  })()}

                {/* Botões de Escolha Global Oficial */}
                <div className="p-3.5 rounded-xl bg-emerald-950/25 border border-emerald-500/35 space-y-2">
                  <button
                    type="button"
                    disabled={
                      Boolean(selectingArtifactId) || resolvedSelection.artifact.isSelected
                    }
                    onClick={() =>
                      handleSelectOfficialArtifact(
                        selectedNode.taskId,
                        resolvedSelection.artifact!.artifactId,
                        false
                      )
                    }
                    className={`w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-black transition ${
                      resolvedSelection.artifact.isSelected
                        ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 cursor-default'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950'
                    }`}
                  >
                    {selectingArtifactId === resolvedSelection.artifact.artifactId ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Crown className="w-4 h-4" />
                    )}
                    {resolvedSelection.artifact.isSelected
                      ? '★ Já é a Escolha Oficial deste Trabalho'
                      : '★ Definir como Escolha Oficial deste Trabalho'}
                  </button>

                  {resolvedSelection.artifact.kind === 'narration' && (
                    <button
                      type="button"
                      disabled={Boolean(selectingArtifactId)}
                      onClick={() =>
                        handleSelectOfficialArtifact(
                          selectedNode.taskId,
                          resolvedSelection.artifact!.artifactId,
                          true
                        )
                      }
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-amber-500/35 text-[11px] font-bold text-amber-200 transition"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      Usar Oficial + Salvar Voz como Padrão da Marca
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedSelectionId(selectedNode.taskId)}
                  className="w-full py-1.5 text-[11px] font-semibold text-zinc-400 hover:text-amber-300 transition"
                >
                  ← Voltar para os parâmetros de {selectedNode.label}
                </button>
              </div>
            )}

          {/* ═══════════════════════════════════════════════════════════════════
              MODO INSPEÇÃO DE ETAPA OU AGENTE
             ═══════════════════════════════════════════════════════════════════ */}
          {resolvedSelection.kind !== 'artifact' && selectedNode && (
            <>
              {/* Erro específico do nó */}
              {selectedNode.error && (
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <span className="leading-relaxed">{selectedNode.error}</span>
                </div>
              )}

              {/* Identidade do Agente Especialista (Grau Filho / Neto) */}
              {(() => {
                const activeSpecialist =
                  resolvedSelection.agentBranch?.specialist ||
                  selectedNode.specialist ||
                  (resolvedSelection.kind === 'agent' || selectedNode.category === 'subtask'
                    ? resolveSpecialistForMicrojob({
                        stepCode: selectedNode.stepCode,
                        subjobRole: resolvedSelection.agentBranch?.subjobRole,
                        kind: typeof selectedNode.input?.kind === 'string' ? selectedNode.input.kind : undefined,
                        mode: typeof selectedNode.input?.mode === 'string' ? selectedNode.input.mode : undefined,
                      })
                    : null);
                if (!activeSpecialist) return null;
                const layerLabel =
                  activeSpecialist.specialistLayer === 'pipeline'
                    ? 'Esteira de Produção'
                    : activeSpecialist.specialistLayer === 'asset_factory'
                      ? 'Fábrica de Ativos'
                      : 'Gestão & Operações';
                const targetColId =
                  selectedNode.stepCode === 'step_5_asset_item' ||
                  selectedNode.stepCode === 'step_6_specialist'
                    ? 'assets'
                    : selectedNode.stepCode === 'step_11_mix_deliver'
                      ? 'videos'
                      : 'jobs';
                const targetPath = `users/${uid}/brands/${brandId}/${targetColId}`;
                return (
                  <div className="p-3 rounded-xl bg-amber-950/15 border border-amber-500/35 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-1.5 text-[11px] font-black tracking-wide"
                        style={{ color: activeSpecialist.accentColor || '#FCD34D' }}
                      >
                        <Bot className="w-3.5 h-3.5 shrink-0" />
                        {activeSpecialist.specialistDisplayName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-700 text-[9px] font-bold uppercase text-zinc-300 shrink-0">
                        {layerLabel}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800">
                        <span className="text-[8.5px] uppercase text-zinc-500 block">Especialidade / SubType</span>
                        <span className="font-mono text-zinc-200 truncate block">
                          {activeSpecialist.specialtyTag} · {activeSpecialist.subType}
                        </span>
                      </div>
                      <div className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800">
                        <span className="text-[8.5px] uppercase text-zinc-500 block">Destino Firestore</span>
                        <span className="font-mono text-emerald-300 truncate block" title={targetPath}>
                          {targetColId} ({selectedNode.category === 'subtask' ? 'subtrabalho' : 'galho'})
                        </span>
                      </div>
                      {activeSpecialist.promptKind && (
                        <div className="col-span-2 px-2 py-1 rounded bg-zinc-950 border border-zinc-800">
                          <span className="text-[8.5px] uppercase text-zinc-500 block">Prompt Studio Kind</span>
                          <span className="font-mono text-amber-300 truncate block">
                            {activeSpecialist.promptKind}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Se for um Agente selecionado, mostra suas especificações */}
              {resolvedSelection.kind === 'agent' && resolvedSelection.agentBranch && (
                <div className="p-3 rounded-xl bg-violet-950/20 border border-violet-500/35 space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                    Especificações deste Agente
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800">
                      <span className="text-[9px] uppercase text-zinc-500 block">função</span>
                      <span className="font-mono text-zinc-200 truncate block">
                        {resolvedSelection.agentBranch.specs?.função ||
                          (resolvedSelection.agentBranch.stepCode === 'step_2_tts'
                            ? 'Narração'
                            : resolvedSelection.agentBranch.subjobRole === 'bgm'
                              ? 'Trilha Sonora (BGM)'
                              : resolvedSelection.agentBranch.subjobRole === 'temp_scene'
                                ? 'Escolha de Efeito por Cena'
                                : resolvedSelection.agentBranch.subjobRole === 'temp_model'
                                  ? 'Montagem Modelo Temp.'
                                  : selectedNode.label)}
                      </span>
                    </div>
                    <div className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800">
                      <span className="text-[9px] uppercase text-zinc-500 block">motor</span>
                      <span className="font-mono text-zinc-200 truncate block">
                        {resolvedSelection.agentBranch.specs?.motor ||
                          resolvedSelection.agentBranch.specs?.modelo ||
                          resolvedSelection.agentBranch.model ||
                          resolvedSelection.agentBranch.engine ||
                          '—'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Selo de Origem no Subtrabalho (Gerado pela IA vs Reutilizado) */}
              {selectedNode.stepCode === 'step_5_asset_item' &&
                selectedNode.status === 'done' &&
                (() => {
                  const out = (selectedNode.output || {}) as {
                    origin?: string;
                    reusedFromBrand?: boolean;
                    reusedAssetName?: string;
                    cached?: boolean;
                    assetId?: string;
                  };
                  const isReused = out.origin === 'reused_brand' || out.reusedFromBrand === true;
                  const isCached = out.origin === 'cached' || out.cached === true;
                  return (
                    <div
                      className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-between gap-2 ${
                        isReused
                          ? 'bg-sky-950/35 border-sky-500/40 text-sky-300'
                          : isCached
                            ? 'bg-violet-950/35 border-violet-500/40 text-violet-300'
                            : 'bg-emerald-950/30 border-emerald-500/35 text-emerald-300'
                      }`}
                    >
                      <span>
                        {isReused
                          ? '♻️ Reutilizado da Biblioteca da Marca'
                          : isCached
                            ? '⚡ Reutilizado do Cache (0ms)'
                            : '✨ Gerado Novo pela IA'}
                      </span>
                      {isReused && (out.reusedAssetName || out.assetId) && (
                        <span className="text-[10px] font-mono opacity-80 truncate max-w-[140px]">
                          {out.reusedAssetName || out.assetId}
                        </span>
                      )}
                    </div>
                  );
                })()}

              {/* Prévia Visual Direta no Card do Subtrabalho (Etapa 5 & Especialistas Etapa 6) */}
              {(selectedNode.stepCode === 'step_5_asset_item' ||
                selectedNode.stepCode === 'step_6_specialist') &&
                (() => {
                  const out = (selectedNode.output || {}) as {
                    mode?: string;
                    items?: Array<{
                      artifactId?: string;
                      assetId?: string;
                      name?: string;
                      kind?: string;
                      reason?: string;
                    }>;
                    format?: string;
                    proceduralSpec?: {
                      name?: string;
                      kind?: string;
                      summary?: string;
                      svgMarkup?: string;
                      layers?: Array<{ id?: string; role?: string; zIndex?: number; description?: string }>;
                    };
                  };
                  if (out.mode === 'reused_bundle' && Array.isArray(out.items)) {
                    return (
                      <div className="p-2.5 rounded-xl bg-zinc-950 border border-sky-500/35 space-y-2">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                          ♻️ Biblioteca Reutilizada ({out.items.length} ativo{out.items.length !== 1 ? 's' : ''})
                        </div>
                        <div className="max-h-52 overflow-y-auto space-y-1.5">
                          {out.items.map((it, idx) => (
                            <button
                              key={it.artifactId || it.assetId || idx}
                              type="button"
                              onClick={() => {
                                if (it.artifactId) setSelectedSelectionId(it.artifactId);
                              }}
                              className="w-full text-left px-2.5 py-2 rounded-lg bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 hover:border-sky-500/40 transition space-y-0.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold text-zinc-100 truncate">
                                  {it.name || it.assetId}
                                </span>
                                <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 shrink-0">
                                  {it.kind}
                                </span>
                              </div>
                              {it.reason && (
                                <p className="text-[10px] text-zinc-400 truncate">{it.reason}</p>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  }
                  const pData = (selectedNode.previewData || {}) as {
                    imageUrl?: string;
                    videoUrl?: string;
                  };
                    const procSpec = out.proceduralSpec as {
                      name?: string;
                      kind?: string;
                      summary?: string;
                      svgMarkup?: string;
                      palette?: { skyTop?: string; skyBottom?: string; ground?: string; accent?: string; glow?: string };
                      lighting?: { keyLight?: string; ambient?: string; rimLight?: string; shadowColor?: string };
                      atmosphere?: { mood?: string; particles?: string; fogDensity?: number; stars?: boolean };
                      camera?: { horizonY?: number; depthOfField?: number };
                      layers?: Array<{ id?: string; role?: string; zIndex?: number; shape?: string; description?: string }>;
                    } | undefined;
                  if (out.format === 'procedural_code' || procSpec) {
                    const layers = Array.isArray(procSpec?.layers) ? procSpec.layers : [];
                    const pKind = String(selectedNode.input?.kind || (out as { kind?: string }).kind || 'environment').toLowerCase() as
                      | 'environment'
                      | 'character'
                      | 'object';
                    const rawBp = (procSpec || out) as Record<string, unknown>;
                    const promptHint = String(selectedNode.input?.prompt || selectedNode.input?.label || '');
                    const normalizedBp =
                      pKind === 'character'
                        ? normalizeProceduralCharacterBlueprint(rawBp, selectedNode.label, promptHint)
                        : pKind === 'object'
                          ? normalizeProceduralObjectBlueprint(rawBp, selectedNode.label, promptHint)
                          : normalizeProceduralEnvironmentBlueprint(rawBp, selectedNode.label, promptHint);
                    return (
                      <div className="p-2.5 rounded-xl bg-zinc-950 border border-emerald-500/30 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                            Prévia Real ({pKind} · {selectedNode.artifacts?.length || 1} artefato)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setFullscreenAssetPreview({
                                type: 'procedural',
                                proceduralKind: pKind,
                                proceduralBlueprint: normalizedBp as unknown as Record<string, unknown>,
                                specJson: JSON.stringify(normalizedBp, null, 2),
                                aspectRatio:
                                  String(selectedNode.input?.aspectRatio || jobAspectRatio || '9:16') === '16:9'
                                    ? '16:9'
                                    : String(selectedNode.input?.aspectRatio || jobAspectRatio || '9:16') === '1:1'
                                      ? '1:1'
                                      : '9:16',
                                label: `${normalizedBp.name || selectedNode.label} (${String(selectedNode.input?.aspectRatio || jobAspectRatio || '9:16')})`,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-semibold text-zinc-200 transition"
                          >
                            <Maximize2 className="w-3 h-3" />
                            Tela Cheia
                          </button>
                        </div>
                        {(() => {
                          const rawSubAspect = String(
                            (procSpec as { aspectRatio?: string } | undefined)?.aspectRatio ||
                              selectedNode.input?.aspectRatio ||
                              jobAspectRatio ||
                              '9:16'
                          );
                          const subAspect: '9:16' | '16:9' | '1:1' =
                            rawSubAspect === '16:9' ? '16:9' : rawSubAspect === '1:1' ? '1:1' : '9:16';
                          const subBoxClass =
                            subAspect === '16:9'
                              ? 'w-full aspect-video'
                              : subAspect === '1:1'
                                ? 'w-full max-w-[240px] aspect-square mx-auto'
                                : 'w-full max-w-[170px] aspect-[9/16] mx-auto';
                          return (
                            <div className={`${subBoxClass} rounded-lg bg-[#08080c] border border-zinc-800 overflow-hidden relative`}>
                              {pKind === 'character' ? (
                                <ProceduralCharacterRuntime
                                  blueprint={normalizedBp as CharacterBlueprint}
                                  mode="loop"
                                  standaloneStage
                                  className="w-full h-full"
                                />
                              ) : pKind === 'object' ? (
                                <ProceduralObjectRuntime
                                  blueprint={normalizedBp as ProceduralObjectBlueprint}
                                  mode="loop"
                                  standaloneStage
                                  className="w-full h-full"
                                />
                              ) : (
                                <ProceduralWorldRuntime
                                  blueprint={normalizedBp as EnvironmentBlueprint}
                                  mode="loop"
                                  aspectRatio={subAspect}
                                  className="w-full h-full"
                                />
                              )}
                            </div>
                          );
                        })()}
                        {procSpec?.summary && (
                          <p className="text-[11px] text-zinc-300 leading-snug">{procSpec.summary}</p>
                        )}
                        {layers.length > 0 && (
                          <div className="space-y-1">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500 block">
                              Camadas ({layers.length})
                            </span>
                            <div className="max-h-24 overflow-y-auto space-y-1">
                              {layers.slice(0, 5).map((ly, i) => (
                                <div
                                  key={ly.id || i}
                                  className="text-[10px] text-zinc-400 bg-zinc-900/70 px-2 py-1 rounded border border-zinc-800/70 truncate"
                                >
                                  <span className="text-amber-300 font-mono">z{ly.zIndex ?? i}</span> ·{' '}
                                  <strong className="text-zinc-200">{ly.role || ly.id}</strong>
                                  {ly.description ? ` — ${ly.description}` : ''}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  }
                  if (pData.imageUrl || pData.videoUrl) {
                    return (
                      <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                            Prévia do Ativo Gerado
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (pData.videoUrl) {
                                setFullscreenAssetPreview({
                                  type: 'video',
                                  url: String(pData.videoUrl),
                                  label: selectedNode.label,
                                });
                              } else if (pData.imageUrl) {
                                setFullscreenAssetPreview({
                                  type: 'image',
                                  url: String(pData.imageUrl),
                                  label: selectedNode.label,
                                });
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-semibold text-zinc-200 transition"
                            title="Abrir em Tela Cheia"
                          >
                            <Maximize2 className="w-3 h-3" />
                            Tela Cheia
                          </button>
                        </div>
                        {pData.videoUrl ? (
                          <video
                            controls
                            src={String(pData.videoUrl)}
                            className="w-full max-h-44 rounded-lg bg-black object-contain"
                          />
                        ) : (
                          <img
                            src={String(pData.imageUrl)}
                            alt={selectedNode.label}
                            onClick={() =>
                              setFullscreenAssetPreview({
                                type: 'image',
                                url: String(pData.imageUrl),
                                label: selectedNode.label,
                              })
                            }
                            className="w-full max-h-44 rounded-lg bg-black object-contain cursor-zoom-in"
                          />
                        )}
                      </div>
                    );
                  }
                  return null;
                })()}

              {/* Log resumido (compacto para priorizar a primeira dobra) */}
              {selectedNode.summaryLog && (
                <div className="px-2.5 py-2 rounded-lg bg-zinc-950/70 border border-zinc-800/70 text-[11px] text-zinc-400 leading-snug">
                  {selectedNode.summaryLog}
                </div>
              )}

              {/* Prompts Exatos expansíveis (1 por subtrabalho de IA no nível pai; 1 coerente no subtrabalho) */}
              {liveStudioPrompts.length > 0 && (
                <div className="space-y-2">
                  {liveStudioPrompts.map((pItem) => (
                    <details
                      key={pItem.kind}
                      className="rounded-xl bg-zinc-950 border border-violet-500/30 overflow-hidden"
                    >
                      <summary className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-violet-300 cursor-pointer hover:text-violet-200 select-none flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1.5">
                            <Sparkles className="w-3 h-3 text-violet-400 shrink-0" />
                            Prompt Exato (IA)
                          </span>
                          <span className="block text-[10px] font-medium normal-case tracking-normal text-zinc-400 truncate mt-0.5">
                            Prompt Studio: <strong className="text-zinc-200">{pItem.title}</strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            if (pItem.content) navigator.clipboard?.writeText(pItem.content).catch(() => {});
                          }}
                          className="px-2 py-0.5 rounded bg-violet-500/20 hover:bg-violet-500/35 text-[9px] font-bold text-violet-200 shrink-0"
                        >
                          Copiar
                        </button>
                      </summary>
                      <div className="p-4 bg-[#070709] border-t border-zinc-800/80 max-h-80 overflow-y-auto">
                        <RichMarkdownPrompt content={pItem.content} />
                      </div>
                    </details>
                  ))}
                </div>
              )}

              {/* ── ETAPA 2: GALERIA DE TODAS AS VARIAÇÕES DE NARRAÇÃO + ESCOLHA OFICIAL ── */}
              {selectedNode.stepCode === 'step_2_tts' && step2Artifacts.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#0c0c10] border border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5" />
                      Variações de Narração ({step2Artifacts.length})
                    </span>
                    <span className="text-[10px] text-zinc-500">Clique para escolher ★</span>
                  </div>

                  {officialNarrationArtifact?.audioUrl && (
                    <div className="p-2.5 rounded-lg bg-emerald-950/25 border border-emerald-500/35 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] font-bold text-emerald-300">
                        <span className="inline-flex items-center gap-1">
                          <Crown className="w-3 h-3" />
                          Oficial: {officialNarrationArtifact.label}
                        </span>
                        <span className="font-mono">
                          {officialNarrationArtifact.durationSec}s
                        </span>
                      </div>
                      <audio
                        controls
                        src={officialNarrationArtifact.audioUrl}
                        className="w-full h-8"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {step2Artifacts.map((art) => (
                      <div
                        key={art.artifactId}
                        onClick={() => setSelectedSelectionId(art.artifactId)}
                        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border cursor-pointer transition ${
                          art.isSelected
                            ? 'bg-emerald-500/10 border-emerald-500/45 text-emerald-200'
                            : 'bg-zinc-950 border-zinc-800 hover:border-amber-400/50 text-zinc-300'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold truncate flex items-center gap-1.5">
                            {art.isSelected && <Crown className="w-3 h-3 text-emerald-400 shrink-0" />}
                            <span>{art.label}</span>
                          </div>
                          <div className="text-[9.5px] font-mono text-zinc-500 truncate">
                            {art.specs?.motor} · {art.specs?.velocidade} · {art.durationSec}s
                          </div>
                        </div>
                        {!art.isSelected && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectOfficialArtifact(selectedNode.taskId, art.artifactId, false);
                            }}
                            className="px-2 py-1 rounded bg-zinc-800 hover:bg-emerald-500 hover:text-zinc-950 text-[10px] font-bold text-zinc-200 shrink-0 transition"
                          >
                            Escolher
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── CHECKPOINT 1 (ETAPA 4): VISÃO DIRETA & ENXUTA (PRÉVIA SONORA + RASCUNHO VISUAL) ── */}
              {selectedNode.stepCode === 'step_4_checkpoint_1' && (
                <div className="p-4 rounded-xl bg-[#0c0c10] border border-amber-500/35 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-amber-300 inline-flex items-center gap-1.5">
                      <Headphones className="w-4 h-4" />
                      Prévia Sonora & Rascunho Visual
                    </span>
                    {officialTempModelArtifact?.tempModel && (
                      <span className="text-[10px] font-mono text-zinc-400">
                        {officialTempModelArtifact.tempModel.totalDurationSec}s
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800">
                      <span className="text-zinc-500">Narração (Etapa 2):</span>
                      <span className="font-bold text-emerald-300 truncate max-w-[180px]">
                        {officialNarrationArtifact
                          ? `${officialNarrationArtifact.label} · ${officialNarrationArtifact.durationSec}s`
                          : 'Pendente'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800">
                      <span className="text-zinc-500">Trilha Sonora (BGM):</span>
                      <span className="font-bold text-amber-300 truncate max-w-[180px]">
                        {officialBgmArtifact?.bgmName || 'Pendente'}
                      </span>
                    </div>
                  </div>

                  {activeBgmUrlForMix && narrationAudioUrlForMix && (
                    <button
                      type="button"
                      onClick={togglePlayMix}
                      className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold border transition ${
                        isPlayingMix
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700/80 text-zinc-200'
                      }`}
                    >
                      {isPlayingMix ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          Parar Mix (Narração + Trilha)
                        </>
                      ) : (
                        <>
                          <Headphones className="w-3.5 h-3.5 text-amber-400" />
                          Ouvir Mix (Narração + Trilha)
                        </>
                      )}
                    </button>
                  )}

                  {officialTempModelArtifact?.tempModel && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewingTempModel(officialTempModelArtifact.tempModel || null)
                      }
                      className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-amber-500/40 text-amber-300 text-xs font-bold transition"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      Visualizar Prévia do Modelo Temporário
                    </button>
                  )}
                </div>
              )}

              {/* ── CHECKPOINT 2 (ETAPA 10): PRÉVIA VISUAL FINAL REAL (BLOCOS MP4 ETAPA 8 + NARRAÇÃO + BGM + POLISH) ── */}
              {selectedNode.stepCode === 'step_10_checkpoint_2' && (
                <Checkpoint2PreviewCard
                  graph={graph}
                  aspectRatio={jobAspectRatio}
                  narrationAudioUrl={narrationAudioUrlForMix}
                  bgmAudioUrl={activeBgmUrlForMix}
                  bgmVolume={selectedBgmVolume}
                  tempModel={officialTempModelArtifact?.tempModel || null}
                  onOpenTempModelPreview={() =>
                    setPreviewingTempModel(officialTempModelArtifact?.tempModel || null)
                  }
                />
              )}

              {/* ── PRÉVIA DIRETA DE BLOCO MP4 / CONCAT / PUBLICAÇÃO (ETAPAS 8 & 11) ── */}
              {(selectedNode.stepCode === 'step_8_render_scene' ||
                selectedNode.stepCode === 'step_11_concat' ||
                selectedNode.stepCode === 'step_11_publish') &&
                (() => {
                  const pData = (selectedNode.previewData || {}) as Record<string, unknown>;
                  const out = (selectedNode.output || {}) as Record<string, unknown>;
                  const vUrl = String(
                    pData.videoUrl || out.sceneVideoUrl || out.concatVideoUrl || out.videoUrl || ''
                  ).trim();
                  if (!vUrl) return null;
                  return (
                    <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/35 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                          Prévia do Bloco MP4
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setFullscreenAssetPreview({
                              type: 'video',
                              url: vUrl,
                              label: selectedNode.label,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-semibold text-zinc-200 transition"
                        >
                          <Maximize2 className="w-3 h-3" />
                          Tela Cheia
                        </button>
                      </div>
                      <video
                        key={vUrl}
                        controls
                        playsInline
                        preload="metadata"
                        poster={typeof pData.thumbnailUrl === 'string' ? pData.thumbnailUrl : undefined}
                        src={vUrl}
                        className="w-full max-h-56 rounded-lg bg-black object-contain"
                      />
                    </div>
                  );
                })()}

              {/* ── PRÉVIA DIRETA DE ÁUDIO MASTER (ETAPA 11.2) ── */}
              {selectedNode.stepCode === 'step_11_audio_mix' &&
                (() => {
                  const pData = (selectedNode.previewData || {}) as Record<string, unknown>;
                  const out = (selectedNode.output || {}) as Record<string, unknown>;
                  const aUrl = String(pData.audioUrl || out.mixedAudioUrl || '').trim();
                  if (!aUrl) return null;
                  return (
                    <div className="p-3 rounded-xl bg-zinc-950 border border-emerald-500/35 space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">
                        Áudio Master Mixado (-14 LUFS)
                      </span>
                      <audio controls src={aUrl} className="w-full h-9" />
                    </div>
                  );
                })()}

              {/* ── ETAPA 3: TRANSPARÊNCIA TOTAL (NARRAÇÃO BASE + PROGRESSO AO VIVO + BGM + PRÉVIA) ── */}
              {selectedNode.stepCode === 'step_3_temp_model' && (
                <>
                  {/* Banner da Narração Base Oficial da Etapa 2 */}
                  <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/35 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[9px] font-black uppercase tracking-wider text-emerald-400 block">
                        ★ Narração Oficial Base (Etapa 2)
                      </span>
                      <span className="text-xs font-bold text-white truncate block">
                        {officialNarrationArtifact
                          ? `${officialNarrationArtifact.label} · ${officialNarrationArtifact.durationSec}s`
                          : 'Execute a Etapa 2 primeiro para gerar a narração'}
                      </span>
                    </div>
                    {officialNarrationArtifact && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-[10px] font-mono text-emerald-300 shrink-0">
                        Sincronizado
                      </span>
                    )}
                  </div>

                  {/* Checklist Ao Vivo enquanto a Etapa 3 executa (ZERO confusão!) */}
                  {busyTaskId === 'step_3_temp_model' && (
                    <div className="p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/50 space-y-2">
                      <div className="flex items-center justify-between text-xs font-black text-amber-300">
                        <span className="inline-flex items-center gap-1.5">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Montando Trilha & Modelo Temporário...
                        </span>
                        <span className="font-mono">{busyElapsedSec.toFixed(1)}s</span>
                      </div>
                      <div className="space-y-1.5">
                        {STEP3_LIVE_PHASES.map((phaseText, idx) => (
                          <div
                            key={phaseText}
                            className={`flex items-center gap-2 text-[11px] ${
                              idx < step3LivePhaseIndex
                                ? 'text-emerald-300'
                                : idx === step3LivePhaseIndex
                                  ? 'text-amber-200 font-bold'
                                  : 'text-zinc-500'
                            }`}
                          >
                            {idx < step3LivePhaseIndex ? (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                            ) : idx === step3LivePhaseIndex ? (
                              <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-amber-400" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 shrink-0 opacity-50" />
                            )}
                            <span>{phaseText}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Card Player de Trilha Sonora Oficial + Mix (visível no pai ou no subtrabalho Trilha Sonora) */}
                  {selectedStep3Role !== 'temp_model' && (
                  <div className="p-3.5 rounded-xl bg-[#0c0c10] border border-zinc-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5" />
                        Trilha Sonora Oficial (BGM)
                      </span>
                      {officialBgmArtifact?.bgmMood && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-[10px] font-semibold text-amber-200">
                          {officialBgmArtifact.bgmMood}
                        </span>
                      )}
                    </div>

                    {activeBgmUrlForMix ? (
                      <>
                        <div className="text-xs font-semibold text-white truncate">
                          {officialBgmArtifact?.bgmName || 'Trilha Sonora'}
                        </div>
                        <audio controls src={activeBgmUrlForMix} className="w-full h-9" />
                        {narrationAudioUrlForMix && (
                          <button
                            type="button"
                            onClick={togglePlayMix}
                            className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold border transition ${
                              isPlayingMix
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700/80 text-zinc-200'
                            }`}
                          >
                            {isPlayingMix ? (
                              <>
                                <Square className="w-3.5 h-3.5 fill-current" />
                                Parar Mix (Narração + Trilha)
                              </>
                            ) : (
                              <>
                                <Headphones className="w-3.5 h-3.5 text-amber-400" />
                                Ouvir Mix (Narração Oficial + Trilha)
                              </>
                            )}
                          </button>
                        )}
                      </>
                    ) : (
                      <p className="text-[11px] text-zinc-500">
                        Execute este trabalho para gerar o artefato da Trilha Sonora.
                      </p>
                    )}
                  </div>
                  )}

                  {/* Card Modelo Temporário Oficial + Botão Prévia (visível no pai ou no subtrabalho Modelo Temporário) */}
                  {selectedStep3Role !== 'bgm' && (
                  <div className="p-3.5 rounded-xl bg-[#0c0c10] border border-zinc-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                        <Clapperboard className="w-3.5 h-3.5 text-amber-400" />
                        Modelo Temporário Oficial
                      </span>
                      {officialTempModelArtifact?.tempModel && (
                        <span className="text-[10px] font-mono text-zinc-400">
                          {officialTempModelArtifact.tempModel.scenes.length} cenas ·{' '}
                          {officialTempModelArtifact.tempModel.totalDurationSec}s
                        </span>
                      )}
                    </div>

                    {officialTempModelArtifact?.tempModel ? (
                      <>
                        <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                          {officialTempModelArtifact.tempModel.scenes.map((sc) => (
                            <div
                              key={sc.order}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800/80 text-[11px]"
                            >
                              <span className="text-zinc-200 font-medium truncate">
                                {sc.order}. {sc.effectName}
                              </span>
                              <span className="text-[10px] font-mono text-zinc-500 shrink-0">
                                {sc.durationSec.toFixed(1)}s
                              </span>
                            </div>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewingTempModel(officialTempModelArtifact.tempModel || null)
                          }
                          className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#F5B800] to-amber-400 hover:from-amber-400 hover:to-amber-300 text-zinc-950 text-xs font-black shadow-[0_0_22px_rgba(245,184,0,0.28)] transition"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          Visualizar Prévia do Modelo Temporário
                        </button>
                      </>
                    ) : (
                      <p className="text-[11px] text-zinc-500">
                        Nenhum modelo temporário montado ainda.
                      </p>
                    )}
                  </div>
                  )}
                </>
              )}

              {/* ═══════════════════════════════════════════════════════════════
                  PARÂMETROS DESTE TRABALHO (Livre na Etapa; Engessado no Agente!)
                 ═══════════════════════════════════════════════════════════════ */}
              {selectedNode.stepCode !== 'step_4_checkpoint_1' &&
                selectedNode.stepCode !== 'step_10_checkpoint_2' && (
              <>
              {resolvedSelection.kind === 'agent' && (
                <div className="px-3 py-2 rounded-xl bg-zinc-950 border border-amber-500/25 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-zinc-300 inline-flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-amber-400" />
                    Motor Fixo neste Agente
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSelectionId(selectedNode.taskId)}
                    className="text-[10px] text-amber-300 underline font-semibold hover:text-amber-200"
                  >
                    Trocar motor na etapa
                  </button>
                </div>
              )}
              <div className="p-3.5 rounded-xl bg-[#0c0c10] border border-zinc-800/95 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-100">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                  Parâmetros para Nova Execução
                </div>

                {selectedNode.stepCode === 'step_2_tts' ? (
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                        <span>Motor de Voz</span>
                        {resolvedSelection.kind === 'agent' && (
                          <span className="text-[9px] text-amber-400 font-semibold">
                            Bloqueado no agente
                          </span>
                        )}
                      </label>
                      <select
                        disabled={resolvedSelection.kind === 'agent'}
                        value={effectiveVoiceLib}
                        onChange={(e) => {
                          const nextLib = e.target.value;
                          setVoiceLib(nextLib);
                          setSelectedVoice(
                            nextLib === 'xtts-v2' ? XTTS_VOICES[0].value : EDGE_TTS_VOICES[0].value
                          );
                        }}
                        className="w-full px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-400 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <option value="edge-tts">Edge TTS Neural (PT-BR · Grátis)</option>
                        <option value="xtts-v2">XTTS-v2 (GPU Open-Source)</option>
                        <option value="fish-speech-1.5">Fish Speech 1.5 (GPU)</option>
                        <option value="kokoro-82m">Kokoro 82M (GPU)</option>
                      </select>
                    </div>

                    {(effectiveVoiceLib === 'xtts-v2' || effectiveVoiceLib === 'fish-speech-1.5') && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          Áudio de Referência (Clone de Voz · URL)
                        </label>
                        <input
                          type="url"
                          value={referenceAudioUrl}
                          onChange={(e) => setReferenceAudioUrl(e.target.value)}
                          placeholder="https://.../voz-referencia.wav"
                          className="w-full px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          Voz
                        </label>
                        <button
                          type="button"
                          disabled={previewingVoice}
                          onClick={handlePreviewVoice6s}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 hover:text-amber-200 disabled:opacity-50"
                        >
                          {previewingVoice ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Mic className="w-3 h-3" />
                          )}
                          Ouvir prévia (6s)
                        </button>
                      </div>
                      <select
                        value={selectedVoice}
                        onChange={(e) => setSelectedVoice(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
                      >
                        {voiceChoices.map((v) => (
                          <option key={v.value} value={v.value}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                      {voiceSampleUrl && (
                        <audio controls autoPlay src={voiceSampleUrl} className="w-full h-8 mt-1.5" />
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Velocidade
                      </label>
                      <select
                        value={voiceSpeed}
                        onChange={(e) => setVoiceSpeed(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
                      >
                        {SPEED_OPTIONS.map((sp) => (
                          <option key={sp.value} value={sp.value}>
                            {sp.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Texto Personalizado (opcional)
                      </label>
                      <textarea
                        rows={2}
                        value={customNarrationText}
                        onChange={(e) => setCustomNarrationText(e.target.value)}
                        placeholder="Deixe vazio para usar o roteiro do trabalho..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400 resize-none"
                      />
                    </div>
                  </div>
                ) : selectedNode.stepCode === 'step_5_asset_item' ||
                  selectedNode.stepCode === 'step_6_specialist' ? (
                  selectedNode.input?.mode === 'reused_bundle' ||
                  selectedNode.input?.kind === 'reused_bundle' ? (
                    <div className="p-2.5 rounded-xl bg-sky-950/25 border border-sky-500/35 text-[11px] text-sky-200/90 leading-relaxed">
                      Este subtrabalho vincula em <strong>0ms (Código Determinístico)</strong> os ativos escolhidos pelo Trabalho Pai diretamente da <strong>Biblioteca da Marca</strong>, sem consumir LLM nem GPU.
                    </div>
                  ) : (
                  <div className="space-y-2.5">
                    {(() => {
                      const kindKey = String(selectedNode.input?.kind || 'image').toLowerCase();
                      const kindLabels: Record<string, string> = {
                        environment: 'Ambiente / Background',
                        character: 'Personagem',
                        object: 'Objeto 2D/3D',
                        overlay: 'Overlay Visual',
                        video: 'Vídeo Generativo',
                        image: 'Imagem Generativa',
                      };
                      const isProcedural = ['environment', 'character', 'object'].includes(kindKey);
                      const inheritedModel = String(
                        selectedNode.input?.model ||
                          selectedNode.recommendedModel ||
                          (kindKey === 'video'
                            ? selectedVideoAssetModel
                            : isProcedural
                              ? selectedLlmModel
                              : selectedAssetModel || 'vturbo-vision-1.0')
                      );
                      const modelList =
                        kindKey === 'video'
                          ? FALLBACK_VIDEO_MODELS
                          : isProcedural
                            ? llmModelOptions
                            : FALLBACK_IMAGE_MODELS;
                      const modelLabel =
                        modelList.find((m) => m.id === inheritedModel)?.label || inheritedModel;
                      return (
                        <div className="grid grid-cols-2 gap-2">
                          <div className="p-2 rounded-lg bg-zinc-950 border border-zinc-800 space-y-0.5">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-500 block">
                              Especialidade / Tipo
                            </span>
                            <span className="text-xs font-bold text-amber-300 block truncate">
                              {kindLabels[kindKey] || 'Imagem Generativa'}
                            </span>
                          </div>
                          <div className="p-2 rounded-lg bg-zinc-950 border border-amber-500/30 space-y-0.5">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-amber-400/80 block">
                              Modelo Herdado (Fixo)
                            </span>
                            <span className="text-xs font-mono font-bold text-white block truncate">
                              {modelLabel}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          Prompt do Ativo (Editável para Este Nó)
                        </label>
                        {customAssetPromptDirty && (
                          <span className="text-[9px] font-bold text-amber-300">
                            Editado manualmente
                          </span>
                        )}
                      </div>
                      <textarea
                        rows={3}
                        value={customAssetPrompt}
                        onChange={(e) => {
                          setCustomAssetPrompt(e.target.value);
                          setCustomAssetPromptDirty(true);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-400 resize-none"
                      />
                    </div>
                  </div>
                  )
                ) : selectedStepMeta?.nature === 'code' ? (
                  <p className="text-[11px] text-cyan-200/80 leading-relaxed">
                    Esta etapa executa <strong>Código Determinístico</strong> (não consome LLM/IA). Clique abaixo para executar ou revalidar.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <div
                      className={
                        selectedNode.stepCode === 'step_5_assets' ||
                        selectedNode.stepCode === 'step_6_enrich' ||
                        selectedNode.stepCode === 'step_6_enrich_scene'
                          ? 'p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2'
                          : 'space-y-2.5'
                      }
                    >
                      {selectedNode.stepCode === 'step_5_assets' && (
                        <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                          1. Planejamento & Modelagem (Ambiente · Personagem · Objeto)
                        </div>
                      )}
                      {(selectedNode.stepCode === 'step_6_enrich' ||
                        selectedNode.stepCode === 'step_6_enrich_scene') && (
                        <div className="text-[10px] font-black uppercase tracking-wider text-sky-300">
                          1. Enriquecimento & Modelagem (Variáveis · Estilo)
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                            Motor
                          </label>
                          <Select
                            size="sm"
                            value="self_hosted_oss"
                            onChange={() => setProviderProfile('self_hosted_oss')}
                            options={[
                              { value: 'self_hosted_oss', label: 'vTurbo Core' },
                            ]}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center justify-between">
                            <span>Modelo</span>
                            {resolvedSelection.kind === 'agent' && (
                              <span className="text-[9px] text-amber-400 font-semibold">
                                Fixo
                              </span>
                            )}
                          </label>
                          <Select
                            size="sm"
                            disabled={resolvedSelection.kind === 'agent'}
                            value={effectiveLlmModel}
                            onChange={(val) => setSelectedLlmModel(val)}
                            options={llmModelOptions.map((m) => ({ value: m.id, label: m.label }))}
                          />
                        </div>
                      </div>
                    </div>

                    {selectedNode.stepCode === 'step_3_temp_model' && (
                      <>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Trilha Sonora (BGM)
                          </label>
                          <select
                            value={selectedBgmId}
                            onChange={(e) => setSelectedBgmId(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
                          >
                            <option value="automatico">Automático (IA escolhe da nuvem)</option>
                            {bgmCatalog.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                              Volume BGM no Mix
                            </label>
                            <span className="text-[10px] font-mono text-amber-300">
                              {Math.round(selectedBgmVolume * 100)}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0.05}
                            max={0.45}
                            step={0.01}
                            value={selectedBgmVolume}
                            onChange={(e) => setSelectedBgmVolume(Number(e.target.value))}
                            className="w-full accent-amber-400"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Geração Visual
                          </label>
                          <select
                            value={visualGenerationMode}
                            onChange={(e) =>
                              setVisualGenerationMode(
                                e.target.value === 'generative' ? 'generative' : 'code'
                              )
                            }
                            className="w-full px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
                          >
                            <option value="code">Visual em Código (HTML/SVG + GSAP)</option>
                            <option value="generative">Visual Generativa (vTurbo Vision)</option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Estilo Visual
                          </label>
                          <select
                            value={selectedStyleOverride}
                            onChange={(e) => setSelectedStyleOverride(e.target.value)}
                            className="w-full px-2.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-400"
                          >
                            <option value="automatico">Manter estilo do trabalho ({jobStyleId})</option>
                            {stylesCatalog.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    )}

                    {selectedNode.stepCode === 'step_5_assets' && (
                      <div className="space-y-2.5 pt-1">
                        {/* Container 2: Imagens */}
                        <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                          <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                            2. Imagens (Motor & Modelo)
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                Motor
                              </span>
                              <Select
                                size="sm"
                                value="self_hosted_oss"
                                onChange={() => {
                                  setImageProvider('self_hosted_oss');
                                  setSelectedAssetModel('vturbo-vision-1.0');
                                }}
                                options={[
                                  { value: 'self_hosted_oss', label: 'vTurbo Core' },
                                ]}
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                Modelo
                              </span>
                              <Select
                                size="sm"
                                value={selectedAssetModel}
                                onChange={setSelectedAssetModel}
                                options={[
                                  { value: 'vturbo-vision-1.0', label: 'vTurbo Vision 1.0 (HD)' },
                                ]}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Container 3: Vídeos */}
                        <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                          <div className="text-[10px] font-black uppercase tracking-wider text-violet-300">
                            3. Vídeos (Motor & Modelo)
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                Motor
                              </span>
                              <Select
                                size="sm"
                                value="self_hosted_oss"
                                onChange={() => {
                                  setVideoProvider('self_hosted_oss');
                                  setSelectedVideoAssetModel('vturbo-motion-1.0');
                                }}
                                options={[
                                  { value: 'self_hosted_oss', label: 'vTurbo Core' },
                                ]}
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                Modelo
                              </span>
                              <Select
                                size="sm"
                                value={selectedVideoAssetModel}
                                onChange={setSelectedVideoAssetModel}
                                options={[
                                  { value: 'vturbo-motion-1.0', label: 'vTurbo Motion 1.0' },
                                ]}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Container 4: Preferências */}
                        <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                            4. Preferências
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                              Estratégia de Quantidade
                            </label>
                            <Select
                              size="sm"
                              value={String(minGlobalAssets)}
                              onChange={(v) => setMinGlobalAssets(Number(v))}
                              options={[
                                { value: '0', label: 'Automático Estratégico (IA decide)' },
                                { value: '3', label: 'Mínimo 3 ativos' },
                                { value: '5', label: 'Mínimo 5 ativos' },
                                { value: '8', label: 'Mínimo 8 ativos' },
                                { value: '10', label: 'Mínimo 10 ativos' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                              Origem dos Ativos
                            </label>
                            <Select
                              size="sm"
                              value={assetSourcePolicy}
                              onChange={(v) =>
                                setAssetSourcePolicy(
                                  v as 'auto' | 'prioritize_library' | 'library_only' | 'generate_only'
                                )
                              }
                              options={[
                                { value: 'auto', label: 'Automático (Biblioteca + Geração)' },
                                { value: 'prioritize_library', label: 'Priorizar Biblioteca' },
                                { value: 'library_only', label: 'Usar Apenas Biblioteca' },
                                { value: 'generate_only', label: 'Usar Apenas Geração (100% Novo)' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                              Cor de Entrada
                            </label>
                            <Select
                              size="sm"
                              value={colorInputMode}
                              onChange={(v) =>
                                setColorInputMode(v as 'auto' | 'brand' | 'style' | 'neutral')
                              }
                              options={[
                                { value: 'auto', label: 'Automático (IA decide)' },
                                { value: 'brand', label: 'Cor da Marca' },
                                { value: 'style', label: 'Cor do Estilo' },
                                { value: 'neutral', label: 'Cor Neutra / Sugerida' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                              Preferência Visual (Multi-seleção)
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => setVisualTypePreferences([])}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                                  visualTypePreferences.length === 0
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                                }`}
                              >
                                Automático (IA)
                              </button>
                              {(
                                [
                                  { id: 'image', label: 'Imagem' },
                                  { id: 'video', label: 'Vídeo' },
                                  { id: 'object', label: 'Objeto' },
                                ] as const
                              ).map((opt) => {
                                const active = visualTypePreferences.includes(opt.id);
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() =>
                                      setVisualTypePreferences((prev) =>
                                        prev.includes(opt.id)
                                          ? prev.filter((x) => x !== opt.id)
                                          : [...prev, opt.id]
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                                      active
                                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {(selectedNode.stepCode === 'step_6_enrich' ||
                      selectedNode.stepCode === 'step_6_enrich_scene') && (
                      <div className="space-y-2.5 pt-1">
                        {/* Container 2: Imagens de Cena */}
                        <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                          <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                            2. Imagens de Cena (Motor & Modelo)
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                Motor
                              </span>
                              <Select
                                size="sm"
                                value="self_hosted_oss"
                                onChange={() => {
                                  setImageProvider('self_hosted_oss');
                                  setSelectedAssetModel('vturbo-vision-1.0');
                                }}
                                options={[
                                  { value: 'self_hosted_oss', label: 'vTurbo Core' },
                                ]}
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                Modelo
                              </span>
                              <Select
                                size="sm"
                                value={selectedAssetModel}
                                onChange={setSelectedAssetModel}
                                options={[
                                  { value: 'vturbo-vision-1.0', label: 'vTurbo Vision 1.0 (HD)' },
                                ]}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Container 3: Vídeos de Cena */}
                        <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                          <div className="text-[10px] font-black uppercase tracking-wider text-violet-300">
                            3. Vídeos de Cena (Motor & Modelo)
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                Motor
                              </span>
                              <Select
                                size="sm"
                                value="self_hosted_oss"
                                onChange={() => {
                                  setVideoProvider('self_hosted_oss');
                                  setSelectedVideoAssetModel('vturbo-motion-1.0');
                                }}
                                options={[
                                  { value: 'self_hosted_oss', label: 'vTurbo Core' },
                                ]}
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                Modelo
                              </span>
                              <Select
                                size="sm"
                                value={selectedVideoAssetModel}
                                onChange={setSelectedVideoAssetModel}
                                options={[
                                  { value: 'vturbo-motion-1.0', label: 'vTurbo Motion 1.0' },
                                ]}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Container 4: Preferências de Cena */}
                        <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800/90 space-y-2">
                          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                            4. Preferências da Cena
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                              Estratégia de Quantidade
                            </label>
                            <Select
                              size="sm"
                              value={String(minGlobalAssets)}
                              onChange={(v) => setMinGlobalAssets(Number(v))}
                              options={[
                                { value: '0', label: 'Automático Estratégico (IA decide)' },
                                { value: '3', label: 'Mínimo 3 ativos' },
                                { value: '5', label: 'Mínimo 5 ativos' },
                                { value: '8', label: 'Mínimo 8 ativos' },
                                { value: '10', label: 'Mínimo 10 ativos' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                              Origem dos Ativos
                            </label>
                            <Select
                              size="sm"
                              value={assetSourcePolicy}
                              onChange={(v) => {
                                const pol = v as 'auto' | 'prioritize_library' | 'library_only' | 'generate_only';
                                setAssetSourcePolicy(pol);
                                setEnrichMediaSource(
                                  pol === 'generate_only' ? 'generate' : pol === 'prioritize_library' || pol === 'library_only' ? 'library' : 'auto'
                                );
                              }}
                              options={[
                                { value: 'auto', label: 'Automático (Biblioteca + Geração)' },
                                { value: 'prioritize_library', label: 'Priorizar Biblioteca' },
                                { value: 'library_only', label: 'Usar Apenas Biblioteca' },
                                { value: 'generate_only', label: 'Usar Apenas Geração (100% Novo)' },
                              ]}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                              Preferência Visual (Multi-seleção)
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => setVisualTypePreferences([])}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                                  visualTypePreferences.length === 0
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                                }`}
                              >
                                Automático (IA)
                              </button>
                              {(
                                [
                                  { id: 'image', label: 'Imagem' },
                                  { id: 'video', label: 'Vídeo' },
                                  { id: 'object', label: 'Objeto' },
                                ] as const
                              ).map((opt) => {
                                const active = visualTypePreferences.includes(opt.id);
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() =>
                                      setVisualTypePreferences((prev) =>
                                        prev.includes(opt.id)
                                          ? prev.filter((x) => x !== opt.id)
                                          : [...prev, opt.id]
                                      )
                                    }
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition ${
                                      active
                                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                        Instrução Extra (opcional)
                      </label>
                      <textarea
                        rows={2}
                        value={userObservations}
                        onChange={(e) => setUserObservations(e.target.value)}
                        placeholder="Ex: usar ritmo mais acelerado, clima épico..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-amber-400 resize-none"
                      />
                    </div>
                  </div>
                )}
              </div>
              </>
              )}

              {/* Gerenciar Subtrabalhos (lista para inspecionar e excluir subtrabalhos excessivos/errados) */}
              {resolvedSelection.kind === 'stage' && (() => {
                const branches = selectedNode.agentBranches || [];
                const childNodes = graph.nodes.filter((n) => n.parentTaskId === selectedNode.taskId);
                const totalSubs = branches.length + childNodes.length;
                if (totalSubs === 0) return null;
                return (
                  <details className="rounded-xl bg-zinc-950 border border-zinc-800/90 overflow-hidden">
                    <summary className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-zinc-300 cursor-pointer hover:text-amber-300 select-none flex items-center justify-between">
                      <span>Gerenciar Subtrabalhos ({totalSubs})</span>
                    </summary>
                    <div className="p-2.5 border-t border-zinc-800/80 space-y-1.5 max-h-48 overflow-y-auto">
                      {branches.map((br) => (
                        <div
                          key={br.agentId}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px]"
                        >
                          <span className="text-zinc-200 truncate">{br.label}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteSubjob(selectedNode.taskId, br.agentId, 'branch')}
                            className="px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 text-[10px] font-bold shrink-0"
                          >
                            Excluir
                          </button>
                        </div>
                      ))}
                      {childNodes.map((cn) => (
                        <div
                          key={cn.taskId}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px]"
                        >
                          <span className="text-zinc-200 truncate">{cn.label}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteSubjob(selectedNode.taskId, cn.taskId, 'node')}
                            className="px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 text-[10px] font-bold shrink-0"
                          >
                            Excluir
                          </button>
                        </div>
                      ))}
                    </div>
                  </details>
                );
              })()}

              {isAdmin && selectedNode.output && (
                <details className="rounded-xl bg-zinc-950 border border-zinc-800/80 overflow-hidden">
                  <summary className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500 cursor-pointer hover:text-zinc-300 select-none">
                    Payload Output (ADM)
                  </summary>
                  <pre className="p-3 pt-0 text-[10px] font-mono text-zinc-400 overflow-auto max-h-44">
                    {JSON.stringify(selectedNode.output, null, 2)}
                  </pre>
                </details>
              )}
            </>
          )}
        </div>

        {/* Rodapé Fixo com CTA Principal */}
        {resolvedSelection.kind === 'core' ? (
          <div className="p-4 border-t border-zinc-800/90 bg-[#070709] shrink-0 space-y-2">
            <button
              type="button"
              disabled={isAutoRunning || Boolean(busyTaskId)}
              onClick={async () => {
                await handleSaveGlobalExecutionPrefs(true);
                await runNextPendingChain();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-[#F5B800] to-amber-400 hover:from-amber-400 hover:to-amber-300 disabled:opacity-50 text-zinc-950 text-xs font-black shadow-[0_0_24px_rgba(245,184,0,0.28)] transition"
            >
              {isAutoRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {isAutoRunning ? 'Produzindo...' : 'Iniciar / Retomar Execução Completa'}
            </button>
            <button
              type="button"
              disabled={isAutoRunning || Boolean(busyTaskId)}
              onClick={() => handleSaveGlobalExecutionPrefs(false)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 disabled:opacity-50 text-zinc-200 text-xs font-bold transition"
            >
              Salvar Preferências Globais
            </button>
          </div>
        ) : selectedNode && resolvedSelection.kind !== 'artifact' && (
          <div className="p-4 border-t border-zinc-800/90 bg-[#070709] shrink-0 space-y-2">
            {selectedNode.stepCode === 'step_4_checkpoint_1' ? (
              <>
                <button
                  type="button"
                  disabled={Boolean(busyTaskId)}
                  onClick={async () => {
                    const data = await runSingleNode(selectedNode, { approved: true });
                    if (data?.graph) {
                      await runNextPendingChain(data.graph);
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-[#F5B800] to-amber-400 hover:from-amber-400 hover:to-amber-300 disabled:opacity-50 text-zinc-950 text-xs font-black shadow-[0_0_24px_rgba(245,184,0,0.28)] transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Aprovar Checkpoint
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyTaskId)}
                  onClick={handleRedoFirstStages}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 disabled:opacity-50 text-zinc-200 text-xs font-bold transition"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  Refazer Primeiras Etapas
                </button>
              </>
            ) : selectedNode.stepCode === 'step_10_checkpoint_2' ? (
              <>
                <button
                  type="button"
                  disabled={Boolean(busyTaskId)}
                  onClick={async () => {
                    const data = await runSingleNode(selectedNode, { approved: true });
                    if (data?.graph) {
                      await runNextPendingChain(data.graph);
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-[#F5B800] to-amber-400 hover:from-amber-400 hover:to-amber-300 disabled:opacity-50 text-zinc-950 text-xs font-black shadow-[0_0_24px_rgba(245,184,0,0.28)] transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Aprovar Prévia Final &amp; Liberar Entrega
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyTaskId)}
                  onClick={() => {
                    const step8 = graph.nodes.find((n) => n.stepCode === 'step_8_render');
                    if (step8) setSelectedSelectionId(step8.taskId);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 disabled:opacity-50 text-zinc-200 text-xs font-bold transition"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  Revisar / Refazer Blocos (Etapa 8)
                </button>
              </>
            ) : (
              <>
                {selectedNode.status === 'waiting_approval' && (
                  <button
                    type="button"
                    disabled={Boolean(busyTaskId)}
                    onClick={async () => {
                    const data = await runSingleNode(selectedNode, { approved: true });
                    if (data?.graph) {
                      await runNextPendingChain(data.graph);
                    }
                  }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#F5B800] to-amber-400 hover:from-amber-400 hover:to-amber-300 disabled:opacity-50 text-zinc-950 text-xs font-black transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Aprovar Checkpoint
                  </button>
                )}
                {!selectedNode.parentTaskId &&
                  (() => {
                    const pendingSubs = graph.nodes.filter(
                      (c) =>
                        c.parentTaskId === selectedNode.taskId &&
                        (c.status === 'pending' || c.status === 'error')
                    );
                    if (pendingSubs.length === 0) return null;
                    return (
                      <button
                        type="button"
                        disabled={Boolean(busyTaskId) || isAutoRunning}
                        onClick={async () => {
                          pauseRequestedRef.current = false;
                          setIsPausePending(false);
                          setIsAutoRunning(true);
                          try {
                            for (const sub of pendingSubs) {
                              if (pauseRequestedRef.current) {
                                showSuccessToast('Fila pausada antes do próximo subtrabalho.');
                                break;
                              }
                              await runSingleNode(sub, {}, { autoDrainChildren: false });
                            }
                          } finally {
                            setIsAutoRunning(false);
                          }
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/45 disabled:opacity-50 text-emerald-300 text-xs font-black transition"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Executar Subtrabalhos Pendentes ({pendingSubs.length})
                      </button>
                    );
                  })()}
                {(selectedNode.stepCode === 'step_5_assets' ||
                  selectedNode.stepCode === 'step_6_enrich' ||
                  selectedNode.stepCode === 'step_6_enrich_scene') &&
                  (() => {
                    const hasPrePlan = Boolean(
                      (selectedNode.output as Record<string, unknown> | undefined)?.prePlannedFromStage1 ||
                        selectedNode.input?.enrichmentPlan ||
                        graph.nodes.some((n) => n.parentTaskId === selectedNode.taskId)
                    );
                    if (!hasPrePlan) return null;
                    return (
                      <div className="space-y-1.5">
                        <div className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/35 text-[10px] font-bold text-emerald-300 flex items-center justify-between gap-2">
                          <span>⚡ Plano Pré-Carregado (0ms · Sem custo extra de LLM)</span>
                        </div>
                        <button
                          type="button"
                          disabled={Boolean(busyTaskId)}
                          onClick={() =>
                            runSingleNode(selectedNode, {
                              ...buildNodeExecutionInput(selectedNode),
                              forceReplan: true,
                            })
                          }
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 disabled:opacity-50 text-zinc-200 text-[11px] font-bold transition"
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                          Replanejar com IA (Ignorar Plano Inicial)
                        </button>
                      </div>
                    );
                  })()}
                <button
                  type="button"
                  disabled={Boolean(busyTaskId)}
                  onClick={() => runSingleNode(selectedNode, buildNodeExecutionInput(selectedNode))}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-[#F5B800] to-amber-400 hover:from-amber-400 hover:to-amber-300 disabled:opacity-50 text-zinc-950 text-xs font-black shadow-[0_0_24px_rgba(245,184,0,0.25)] transition"
                >
                  {busyTaskId === selectedNode.taskId ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Executando ({busyElapsedSec.toFixed(1)}s)...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Executar esse trabalho
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        )}
      </aside>

      {/* Modal Tela Cheia para Prévia de Imagem/Vídeo de Ativo */}
      {fullscreenAssetPreview && (
        <div
          className="fixed inset-0 z-[120] bg-black/92 backdrop-blur-sm flex flex-col items-center justify-center p-6"
          onClick={() => setFullscreenAssetPreview(null)}
        >
          <div
            className="w-full max-w-5xl flex items-center justify-between mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="text-sm font-bold text-white truncate pr-4">
              {fullscreenAssetPreview.label}
            </span>
            <button
              type="button"
              onClick={() => setFullscreenAssetPreview(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-200"
            >
              <X className="w-4 h-4" />
              Fechar
            </button>
          </div>
          <div
            className="w-full max-w-5xl max-h-[82vh] flex flex-col lg:flex-row gap-4 items-center justify-center overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {fullscreenAssetPreview.type === 'video' && fullscreenAssetPreview.url ? (
              <video
                controls
                autoPlay
                src={fullscreenAssetPreview.url}
                className="max-w-full max-h-[82vh] rounded-xl border border-zinc-800 bg-black"
              />
            ) : fullscreenAssetPreview.type === 'procedural' ? (
              <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
                {fullscreenAssetPreview.proceduralBlueprint && (() => {
                  const fsAspect: '9:16' | '16:9' | '1:1' =
                    fullscreenAssetPreview.aspectRatio ||
                    (jobAspectRatio === '16:9' ? '16:9' : jobAspectRatio === '1:1' ? '1:1' : '9:16');
                  const fsBoxClass =
                    fsAspect === '16:9'
                      ? 'w-full aspect-video'
                      : fsAspect === '1:1'
                        ? 'h-[66vh] max-w-full aspect-square mx-auto'
                        : 'h-[72vh] max-w-full aspect-[9/16] mx-auto';
                  return (
                    <div className={`${fsBoxClass} rounded-xl border border-zinc-800 bg-[#08080c] overflow-hidden relative`}>
                      {fullscreenAssetPreview.proceduralKind === 'character' ? (
                        <ProceduralCharacterRuntime
                          blueprint={fullscreenAssetPreview.proceduralBlueprint as unknown as CharacterBlueprint}
                          mode="loop"
                          standaloneStage
                          className="w-full h-full"
                        />
                      ) : fullscreenAssetPreview.proceduralKind === 'object' ? (
                        <ProceduralObjectRuntime
                          blueprint={fullscreenAssetPreview.proceduralBlueprint as unknown as ProceduralObjectBlueprint}
                          mode="loop"
                          standaloneStage
                          className="w-full h-full"
                        />
                      ) : (
                        <ProceduralWorldRuntime
                          blueprint={fullscreenAssetPreview.proceduralBlueprint as unknown as EnvironmentBlueprint}
                          mode="loop"
                          aspectRatio={fsAspect}
                          className="w-full h-full"
                        />
                      )}
                    </div>
                  );
                })()}
                <pre className="max-h-[76vh] overflow-auto rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-[11px] font-mono text-emerald-300 whitespace-pre-wrap">
                  {fullscreenAssetPreview.specJson || '{}'}
                </pre>
              </div>
            ) : (
              <img
                src={fullscreenAssetPreview.url}
                alt={fullscreenAssetPreview.label}
                className="max-w-full max-h-[82vh] rounded-xl border border-zinc-800 object-contain bg-black"
              />
            )}
          </div>
        </div>
      )}

      {/* Modal Fullscreen de Prévia Real do Modelo Temporário */}
      <TempModelPreviewModal
        open={Boolean(previewingTempModel)}
        onClose={() => setPreviewingTempModel(null)}
        tempModel={previewingTempModel}
        brandId={brandId}
        editorHref={editorHref}
      />
    </div>
  );
}
