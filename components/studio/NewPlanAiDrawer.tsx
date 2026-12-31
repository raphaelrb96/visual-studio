'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Select from '@/components/ui/Select';
import {
  Bot,
  Cpu,
  Film,
  FlaskConical,
  Image as ImageIcon,
  SlidersHorizontal,
  Layers,
  Loader2,
  Mic,
  Send,
  Sparkles,
  User,
  Wand2,
  X,
} from 'lucide-react';

import type { AiProviderProfile } from '@/types/ai';
import {
  buildUnifiedPlanGeneratePayload,
  detectDurationFromText,
} from '@/lib/studio/plan-generation-client';

export type AiAssistantTaskType =
  | 'planning'
  | 'job_execution'
  | 'text'
  | 'code'
  | 'image'
  | 'video'
  | 'audio';

interface ModelOption {
  id: string;
  label: string;
  badge?: string;
}

interface CatalogStyleItem {
  id: string;
  name: string;
  family?: string;
  isFavorite?: boolean;
}

interface CatalogVideoModelItem {
  id: string;
  name: string;
  isFavorite?: boolean;
}

interface TaskTypeSpec {
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  geminiModels: ModelOption[];
  ossModels: ModelOption[];
}

const TEST_PILLAR_OPTIONS = [
  'Assunto',
  'Modelo',
  'Estilo',
  'Tempo',
  'Objetivo',
  'Tom',
  'Narrativa',
  'Gancho',
  'Trilha Sonora',
] as const;

const TASK_TYPE_CATALOG: Record<AiAssistantTaskType, TaskTypeSpec> = {
  planning: {
    label: 'Planejamento de Roteiro & Cenas',
    subtitle: 'Exibindo apenas modelos de raciocínio e narrativa ativos na infraestrutura.',
    icon: Layers,
    geminiModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', badge: 'Rápido' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', badge: 'Precisão' },
    ],
    ossModels: [
      { id: 'qwen2.5-7b-instruct', label: 'Qwen 2.5 7B Instruct', badge: 'Padrão GPU' },
    ],
  },
  job_execution: {
    label: 'Orquestração & Execução de Trabalho',
    subtitle: 'Exibindo apenas motores ativos aptos para enriquecimento JSON e direção de cenas.',
    icon: Wand2,
    geminiModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', badge: 'Padrão' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', badge: 'Avançado' },
    ],
    ossModels: [
      { id: 'qwen2.5-7b-instruct', label: 'Qwen 2.5 7B Instruct', badge: 'Padrão GPU' },
    ],
  },
  text: {
    label: 'Copywriting & Texto',
    subtitle: 'Exibindo apenas modelos de linguagem ativos.',
    icon: Sparkles,
    geminiModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', badge: 'Rápido' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', badge: 'Editorial' },
    ],
    ossModels: [
      { id: 'qwen2.5-7b-instruct', label: 'Qwen 2.5 7B Instruct', badge: 'Padrão GPU' },
    ],
  },
  code: {
    label: 'Geração de Código Visual (HTML/GSAP/3D)',
    subtitle: 'Exibindo apenas modelos ativos para código estruturado.',
    icon: Cpu,
    geminiModels: [
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', badge: 'Código Pro' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', badge: 'Rápido' },
    ],
    ossModels: [
      { id: 'qwen2.5-7b-instruct', label: 'Qwen 2.5 7B Instruct', badge: 'Padrão GPU' },
    ],
  },
  image: {
    label: 'Geração de Imagem',
    subtitle: 'Exibindo apenas modelos de geração de imagem ativos na GPU.',
    icon: ImageIcon,
    geminiModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', badge: 'Sua Chave' },
    ],
    ossModels: [
      { id: 'dreamshaper-xl-v2-turbo', label: 'DreamShaper XL v2 Turbo (HD)', badge: 'Padrão GPU · 3D + Cinema + Arte' },
      { id: 'realvisxl-v5-lightning', label: 'RealVisXL V5.0 Lightning (HD)', badge: 'GPU · Fotorrealismo' },
      { id: 'sdxl-turbo', label: 'SDXL-Turbo (FP16)', badge: 'GPU · Rascunho ~1.5s' },
    ],
  },
  video: {
    label: 'Geração de Vídeo Generativo',
    subtitle: 'Exibindo modelos de geração de vídeo ativos na GPU.',
    icon: Film,
    geminiModels: [],
    ossModels: [
      { id: 'wan-2.1-t2v-1.3b', label: 'Wan 2.1 T2V (1.3B · Apache 2.0)', badge: 'Padrão GPU' },
    ],
  },
  audio: {
    label: 'Síntese de Voz & Áudio',
    subtitle: 'Exibindo apenas motores de voz ativos e validados.',
    icon: Mic,
    geminiModels: [{ id: 'gemini-2.5-flash-preview-tts', label: 'Gemini TTS', badge: 'Sua Chave' }],
    ossModels: [
      { id: 'edge-tts', label: 'Edge TTS Neural (PT-BR)', badge: 'Estúdio · Grátis' },
      { id: 'xtts-v2', label: 'Coqui XTTS-v2 (GPU)', badge: 'Clonagem + PT-BR' },
    ],
  },
};

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  tags?: string[];
  seq?: number;
  elapsedSec?: number;
}

interface Stage2BatchStatus {
  batchIndex: number;
  batchTotal: number;
  sceneRange: string;
  status: 'queued' | 'running' | 'done';
}

interface Stage1MicroStatus {
  microIndex: number;
  microTotal: number;
  waveIndex: number;
  agentCode: string;
  agentDisplayName: string;
  label: string;
  status: 'queued' | 'running' | 'done' | 'fallback';
}

interface NewPlanAiDrawerProps {
  open: boolean;
  onClose: () => void;
  uid: string;
  brandId: string;
  brandName?: string;
  brandLogoUrl?: string;
  favoriteStyleIds?: string[];
  favoriteModelIds?: string[];
  isAdmin?: boolean;
  title?: string;
  actionLabel?: string;
  /** Definido exclusivamente pelo sistema/algoritmo conforme o contexto da página */
  taskType?: AiAssistantTaskType;
  /** Modo controlado apenas pelo sistema (nunca alternável livremente pelo usuário) */
  interactionMode?: 'chat' | 'quick';
  onConfirmExecute?: (opts: {
    providerProfile: AiProviderProfile;
    llmModel: string;
    userObservations: string;
  }) => Promise<void> | void;
}

export function NewPlanAiDrawer({
  open,
  onClose,
  uid,
  brandId,
  brandName,
  brandLogoUrl,
  favoriteStyleIds = [],
  favoriteModelIds = [],
  isAdmin = false,
  title = 'Assistente IA',
  actionLabel = 'Executar com IA',
  taskType,
  interactionMode,
  onConfirmExecute,
}: NewPlanAiDrawerProps) {
  const router = useRouter();

  const resolvedMode: 'chat' | 'quick' = interactionMode ?? (onConfirmExecute ? 'quick' : 'chat');
  const resolvedTaskType: AiAssistantTaskType =
    taskType ?? (onConfirmExecute ? 'job_execution' : 'planning');

  const taskSpec = TASK_TYPE_CATALOG[resolvedTaskType];
  const TaskIcon = taskSpec.icon;

  const [logoFailed, setLogoFailed] = useState(false);
  useEffect(() => {
    setLogoFailed(false);
  }, [brandLogoUrl, brandId]);

  const [input, setInput] = useState('');
  const [aspectRatio, setAspectRatio] = useState<string>('9:16');
  const [durationSec, setDurationSec] = useState<string>('30');
  const [minScenes, setMinScenes] = useState<string>('automatico');
  const [objective, setObjective] = useState<string>('automatico');
  const [visualStyleId, setVisualStyleId] = useState<string>('automatico');
  const [videoModelId, setVideoModelId] = useState<string>('automatico');
  const [narrationTone, setNarrationTone] = useState<string>('automatico');
  const [bgmType, setBgmType] = useState<string>('automatico');

  const [activeSubPanel, setActiveSubPanel] = useState<'none' | 'prefs' | 'tests'>('none');
  const [massMode, setMassMode] = useState<boolean>(false);
  const [massCount, setMassCount] = useState<string>('30');
  const [massTopicsText, setMassTopicsText] = useState<string>('');
  const [testCount, setTestCount] = useState<string>('1');
  const [testPillars, setTestPillars] = useState<string[]>(['Estilo', 'Gancho']);

  // Padrão SEMPRE Motor Nuvem GPU (nunca Gemini Plataforma ADM)
  const [providerProfile, setProviderProfile] = useState<AiProviderProfile>('self_hosted_oss');

  const [cloudModels, setCloudModels] = useState<Array<ModelOption & { provider: string; category: string }>>([]);
  const [platformStyles, setPlatformStyles] = useState<CatalogStyleItem[]>([]);
  const [platformVideoModels, setPlatformVideoModels] = useState<CatalogVideoModelItem[]>([]);

  useEffect(() => {
    if (!open) return;
    // Pré-aquece o worker GPU silenciosamente assim que o modal abre
    fetch(`/api/studio/ai-warmup?target=${resolvedTaskType === 'image' || resolvedTaskType === 'video' || resolvedTaskType === 'audio' ? 'media' : 'llm'}`).catch(() => {});

    fetch('/api/studio/ai-models')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.models) && d.models.length > 0) {
          setCloudModels(d.models);
        }
      })
      .catch(() => {});

    fetch('/api/studio/styles')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.styles)) {
          setPlatformStyles(d.styles);
        }
      })
      .catch(() => {});

    fetch('/api/studio/models')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.models)) {
          setPlatformVideoModels(d.models);
        }
      })
      .catch(() => {});
  }, [open]);

  const availableModels = useMemo<ModelOption[]>(() => {
    const allowedCategoriesByTask: Record<AiAssistantTaskType, string[]> = {
      planning: ['text', 'llm', 'code'],
      job_execution: ['text', 'llm', 'code'],
      text: ['text', 'llm'],
      code: ['code', 'text', 'llm'],
      image: ['image'],
      video: ['video'],
      audio: ['audio', 'voice', 'tts'],
    };
    const allowedCats = allowedCategoriesByTask[resolvedTaskType] || ['text'];

    if (providerProfile === 'vturbo_core') {
      const edgeSupportedTasks: AiAssistantTaskType[] = [
        'planning',
        'job_execution',
        'text',
        'code',
        'image',
        'video',
      ];
      if (!edgeSupportedTasks.includes(resolvedTaskType)) {
        return [];
      }
      const edgeSuffix =
        resolvedTaskType === 'image'
          ? ' (HTML/SVG/JSON)'
          : resolvedTaskType === 'video'
            ? ' (HTML+GSAP/JSON)'
            : '';
      return [
        {
          id: 'agent-v-beta',
          label: `Agent V Beta${edgeSuffix}`,
          badge: 'Edge',
        },
      ];
    }

    if (cloudModels.length > 0) {
      const filtered = cloudModels.filter((m) => {
        const providerMatch =
          providerProfile === 'self_hosted_oss'
            ? m.provider === 'self_hosted_oss' || m.provider === 'oss'
            : m.provider === 'gemini' || m.provider === 'gemini_byok';
        const cat = String(m.category || '').toLowerCase();
        return providerMatch && allowedCats.includes(cat);
      });
      if (filtered.length > 0) return filtered;
    }
    return providerProfile === 'self_hosted_oss' ? taskSpec.ossModels : taskSpec.geminiModels;
  }, [providerProfile, taskSpec, cloudModels, resolvedTaskType]);

  const styleOptions = useMemo(() => {
    const favSet = new Set(favoriteStyleIds);
    const enriched = platformStyles.map((s) => ({
      value: s.id,
      label: s.name || s.id,
      isFavorite: Boolean(s.isFavorite || favSet.has(s.id)),
    }));
    enriched.sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || a.label.localeCompare(b.label));
    return [{ value: 'automatico', label: 'Estilo: Livre / Automático' }, ...enriched];
  }, [platformStyles, favoriteStyleIds]);

  const videoModelOptions = useMemo(() => {
    const favSet = new Set(favoriteModelIds);
    const enriched = platformVideoModels.map((m) => ({
      value: m.id,
      label: m.name || m.id,
      isFavorite: Boolean(m.isFavorite || favSet.has(m.id)),
    }));
    enriched.sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || a.label.localeCompare(b.label));
    return [{ value: 'automatico', label: 'Modelo: Livre / Automático' }, ...enriched];
  }, [platformVideoModels, favoriteModelIds]);

  const [llmModel, setLlmModel] = useState<string>(taskSpec.ossModels[0]?.id || 'qwen2.5-7b-instruct');
  const [loading, setLoading] = useState(false);
  const [liveElapsedSec, setLiveElapsedSec] = useState(0);
  const [liveStageText, setLiveStageText] = useState('');
  const [stage1Micros, setStage1Micros] = useState<Stage1MicroStatus[]>([]);
  const [stage2Batches, setStage2Batches] = useState<Stage2BatchStatus[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Olá! Me conte sua ideia para o novo vídeo${brandName ? ` da marca ${brandName}` : ''}. Vou estruturar a narrativa completa, escolher o estilo visual e montar todas as cenas automaticamente para você.`,
    },
  ]);

  useEffect(() => {
    if (!loading) return;
    const t0 = Date.now();
    setLiveElapsedSec(0);
    const id = setInterval(() => {
      setLiveElapsedSec(Math.floor((Date.now() - t0) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [loading]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, stage1Micros, stage2Batches]);

  useEffect(() => {
    if (!availableModels.some((m) => m.id === llmModel)) {
      setLlmModel(availableModels[0]?.id || '');
    }
  }, [availableModels, llmModel]);

  if (!open) return null;

  const toggleTestPillar = (pillar: string) => {
    setTestPillars((prev) =>
      prev.includes(pillar) ? prev.filter((p) => p !== pillar) : [...prev, pillar]
    );
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const idea = input.trim();
    if (!idea && !onConfirmExecute) return;
    if (loading) return;

    if (onConfirmExecute) {
      setLoading(true);
      setMessages((prev) => [
        ...prev,
        ...(idea ? [{ id: `u_${Date.now()}`, role: 'user' as const, text: idea }] : []),
        {
          id: `s_${Date.now()}`,
          role: 'assistant',
          text: `Iniciando "${taskSpec.label}" com ${llmModel}...`,
        },
      ]);
      try {
        await onConfirmExecute({ providerProfile, llmModel, userObservations: idea });
        setInput('');
        onClose();
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!uid || !brandId) {
      setMessages((prev) => [
        ...prev,
        { id: `err_${Date.now()}`, role: 'assistant', text: 'Selecione uma marca antes de iniciar o planejamento.' },
      ]);
      return;
    }

    const resolvedMinScenes = minScenes === 'automatico' ? undefined : Number(minScenes) || undefined;
    const parsedTopics = massMode
      ? massTopicsText
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
      : [];
    const totalTests = massMode
      ? Math.max(2, Math.min(200, parsedTopics.length > 0 ? parsedTopics.length : Number(massCount) || 30))
      : Math.max(1, Math.min(5, Number(testCount) || 1));

    const selectedDurNum = Number(durationSec) || 30;
    const effectiveDurationSec =
      selectedDurNum === 30 ? detectDurationFromText(idea, selectedDurNum) : selectedDurNum;
    const minWordsTarget = Math.max(15, Math.round(effectiveDurationSec * 2.3));
    const maxWordsTarget = Math.max(25, Math.round(effectiveDurationSec * 2.7));

    const styleLabel = styleOptions.find((s) => s.value === visualStyleId)?.label;
    const modelLabel = videoModelOptions.find((m) => m.value === videoModelId)?.label;
    const userPrefTags = [
      aspectRatio,
      `Mín. ${effectiveDurationSec}s`,
      resolvedMinScenes ? `Mín. ${resolvedMinScenes} cenas` : null,
      objective !== 'automatico' ? objective : null,
      visualStyleId !== 'automatico' && styleLabel ? `Estilo: ${styleLabel}` : null,
      videoModelId !== 'automatico' && modelLabel ? `Modelo: ${modelLabel}` : null,
      narrationTone !== 'automatico' ? `Tom: ${narrationTone}` : null,
      bgmType !== 'automatico' ? `Trilha: ${bgmType}` : null,
      massMode ? `Em Massa: ${totalTests} vídeos` : totalTests > 1 ? `Testes: ${totalTests}x` : null,
    ].filter((t): t is string => Boolean(t));

    const prefsPromptBlock = `\n\n### PREFERÊNCIAS INDIVIDUAIS DO VÍDEO\n- ${userPrefTags.join('\n- ')}`;

    setInput('');
    setLoading(true);
    setStage1Micros([]);
    setStage2Batches([]);
    setLiveStageText('Enviando solicitação ao servidor...');
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text: idea, tags: userPrefTags },
      ...(massMode || totalTests > 1
        ? [
            {
              id: `s1_${Date.now()}`,
              role: 'assistant' as const,
              text: massMode
                ? `Criando lote em massa com ${totalTests} planejamentos (${parsedTopics.length > 0 ? `${parsedTopics.length} assuntos informados` : 'pauta variada automática'})...`
                : `Iniciando fila de ${totalTests} testes variando ${testPillars.join(', ') || 'abordagem criativa'}...`,
            },
          ]
        : []),
    ]);

    try {
      // Não duplicar o Prompt Universal aqui — /api/studio/plans/generate já monta o Stage 1 oficial com contagem exata de palavras
      const conciseUserContext = `${prefsPromptBlock}\n- Duração alvo obrigatória: ${effectiveDurationSec}s (${minWordsTarget} a ${maxWordsTarget} palavras contínuas em fullNarration)\n\n### IDEIA E OBSERVAÇÕES DO USUÁRIO\n${idea}`;

      if (totalTests > 1 || massMode) {
        const queueRes = await fetch('/api/studio/plans/queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid,
            brandId,
            brandName,
            title: idea.slice(0, 60),
            idea,
            mode: massMode ? 'mass' : 'tests',
            count: totalTests,
            topics: parsedTopics.length > 0 ? parsedTopics : undefined,
            pillars: testPillars,
            basePayload: {
              promptText: conciseUserContext,
              objective: objective === 'automatico' ? undefined : objective,
              durationSec: effectiveDurationSec,
              sceneDurationSec: 5,
              minScenes: resolvedMinScenes,
              aspectRatio,
              styleId: visualStyleId === 'automatico' ? undefined : visualStyleId,
              modelId: videoModelId === 'automatico' ? undefined : videoModelId,
              narrationTone: narrationTone === 'automatico' ? undefined : narrationTone,
              bgmType: bgmType === 'automatico' ? undefined : bgmType,
              includeBgm: bgmType !== 'Sem Trilha (Apenas Voz + SFX)',
              fps: 30,
              providerProfile,
              llmModel,
              isAdmin,
            },
          }),
        });
        const queueData = await queueRes.json().catch(() => ({}));
        if (!queueRes.ok || !queueData?.batchId) {
          setMessages((prev) => [
            ...prev,
            {
              id: `err_${Date.now()}`,
              role: 'assistant',
              text: queueData?.error || 'Não foi possível criar a fila de planejamentos agora.',
            },
          ]);
          return;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `ok_${Date.now()}`,
            role: 'assistant',
            text: `Fila criada com ${totalTests} testes! Abrindo a Fila de Planejamento para você acompanhar o progresso em tempo real...`,
          },
        ]);
        const queuePath = isAdmin ? '/admin/planning/queue' : '/planning/queue';
        setTimeout(() => {
          onClose();
          router.push(`${queuePath}?batch=${encodeURIComponent(queueData.batchId)}`);
        }, 600);
        return;
      }

      // Etapa 0: Verifica se a LLM GPU está online e aquecida ANTES de iniciar o trabalho (mensurando tempo real)
      if (providerProfile === 'self_hosted_oss' && !massMode && totalTests === 1) {
        const warmMsgId = `warm_${Date.now()}`;
        const warmStart = Date.now();
        setLiveStageText('Verificando se a LLM está online e aquecida...');
        setMessages((prev) => [
          ...prev,
          {
            id: warmMsgId,
            role: 'assistant',
            text: 'Etapa 0 · Verificando se o motor de IA está online e aquecido...',
          },
        ]);

        let isWarm = false;
        const maxWarmMs = 300_000;
        while (Date.now() - warmStart < maxWarmMs) {
          try {
            const wRes = await fetch('/api/studio/ai-warmup?target=llm', { cache: 'no-store' });
            const wJson = await wRes.json().catch(() => ({}));
            if (wJson?.results?.llm?.warm === true) {
              isWarm = true;
              break;
            }
          } catch {
            // continua tentando até aquecer
          }
          const elapsedS = Math.round((Date.now() - warmStart) / 1000);
          setLiveStageText(`Aquecendo motor de IA (${elapsedS}s)...`);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === warmMsgId
                ? {
                    ...m,
                    text: `Etapa 0 · Aquecendo motor de IA na nuvem (${elapsedS}s decorridos)... o trabalho só inicia quando estiver pronto.`,
                  }
                : m
            )
          );
          await new Promise((r) => setTimeout(r, 6_000));
        }

        const totalWarmS = ((Date.now() - warmStart) / 1000).toFixed(1);
        if (!isWarm) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === warmMsgId
                ? {
                    ...m,
                    text: `Etapa 0 · O motor de IA não respondeu após ${totalWarmS}s. Trabalho não iniciado para evitar timeout — tente novamente.`,
                  }
                : m
            )
          );
          setLiveStageText('');
          setLoading(false);
          return;
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === warmMsgId
              ? {
                  ...m,
                  text: `Etapa 0 · Motor de IA online e aquecido em ${totalWarmS}s! Iniciando planejamento agora...`,
                }
              : m
          )
        );
      }

      const res = await fetch('/api/studio/plans/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          buildUnifiedPlanGeneratePayload({
            uid,
            brandId,
            promptText: conciseUserContext,
            title: idea.slice(0, 60),
            idea,
            objective,
            durationSec: effectiveDurationSec,
            sceneDurationSec: 5,
            minScenes: resolvedMinScenes,
            aspectRatio,
            styleId: visualStyleId,
            modelId: videoModelId,
            narrationTone,
            bgmType,
            includeBgm: bgmType !== 'Sem Trilha (Apenas Voz + SFX)',
            fps: 30,
            providerProfile,
            llmModel,
            isAdmin,
            streamProgress: true,
            testConfig: totalTests > 1 ? { count: totalTests, pillars: testPillars } : undefined,
          })
        ),
      });
      let data: { planId?: string; error?: string } = {};
      const runBatchSeqBase = Date.now();
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/x-ndjson') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const evt = JSON.parse(trimmed) as {
                type?: string;
                text?: string;
                seq?: number;
                elapsedSec?: number;
                currentStage?: string;
                batchIndex?: number;
                batchTotal?: number;
                sceneRange?: string;
                microIndex?: number;
                microTotal?: number;
                waveIndex?: number;
                agentCode?: string;
                agentDisplayName?: string;
                label?: string;
                status?: 'running' | 'done' | 'fallback';
                planId?: string;
                error?: string;
              };
              if (evt.type === 'progress' && evt.text) {
                const msgSeq = typeof evt.seq === 'number' ? evt.seq : undefined;
                const msgId = msgSeq !== undefined ? `p_${runBatchSeqBase}_${msgSeq}` : `p_${Date.now()}_${Math.random()}`;
                setLiveStageText(evt.text);
                if (typeof evt.elapsedSec === 'number') {
                  setLiveElapsedSec(Math.max(0, Math.round(evt.elapsedSec)));
                }
                setMessages((prev) => {
                  if (msgSeq !== undefined && prev.some((m) => m.id === msgId)) return prev;
                  const next: ChatMessage[] = [
                    ...prev,
                    {
                      id: msgId,
                      role: 'assistant',
                      text: evt.text!,
                      seq: msgSeq,
                      elapsedSec: evt.elapsedSec,
                    },
                  ];
                  return next.sort((a, b) => {
                    if (a.seq !== undefined && b.seq !== undefined) return a.seq - b.seq;
                    return 0;
                  });
                });
              } else if (evt.type === 'stage1_micro_update' && typeof evt.microIndex === 'number') {
                const mIdx = evt.microIndex as number;
                const mTotal = typeof evt.microTotal === 'number' ? evt.microTotal : 8;
                const mWave = typeof evt.waveIndex === 'number' ? evt.waveIndex : 1;
                const mCode = String(evt.agentCode || `M${mIdx}`);
                const mDisplay = String(evt.agentDisplayName || mCode);
                const mLabel = String(evt.label || `P1.${mIdx}`);
                const mStatus =
                  evt.status === 'done' || evt.status === 'fallback' ? evt.status : 'running';
                if (typeof evt.elapsedSec === 'number') {
                  setLiveElapsedSec(Math.max(0, Math.round(evt.elapsedSec)));
                }
                setLiveStageText(`[${mCode}] ${mLabel}`);
                setStage1Micros((prev) => {
                  const byIdx = new Map<number, Stage1MicroStatus>();
                  prev.forEach((m) => byIdx.set(m.microIndex, m));
                  byIdx.set(mIdx, {
                    microIndex: mIdx,
                    microTotal: mTotal,
                    waveIndex: mWave,
                    agentCode: mCode,
                    agentDisplayName: mDisplay,
                    label: mLabel,
                    status: mStatus,
                  });
                  return Array.from(byIdx.values()).sort((a, b) => a.microIndex - b.microIndex);
                });
              } else if (evt.type === 'batch_update' && typeof evt.batchIndex === 'number' && typeof evt.batchTotal === 'number') {
                const total = evt.batchTotal;
                const idx = evt.batchIndex;
                const range = evt.sceneRange || '';
                const nextStatus = evt.status === 'done' ? 'done' : 'running';
                if (typeof evt.elapsedSec === 'number') {
                  setLiveElapsedSec(Math.max(0, Math.round(evt.elapsedSec)));
                }
                setStage2Batches((prev) => {
                  const byIdx = new Map<number, Stage2BatchStatus>();
                  if (prev.length === total) {
                    prev.forEach((b) => byIdx.set(b.batchIndex, b));
                  } else {
                    for (let i = 1; i <= total; i++) {
                      byIdx.set(i, {
                        batchIndex: i,
                        batchTotal: total,
                        sceneRange: '',
                        status: 'queued',
                      });
                    }
                    prev.forEach((b) => byIdx.set(b.batchIndex, b));
                  }
                  const existing = byIdx.get(idx);
                  byIdx.set(idx, {
                    batchIndex: idx,
                    batchTotal: total,
                    sceneRange: range || existing?.sceneRange || '',
                    status: existing?.status === 'done' ? 'done' : nextStatus,
                  });
                  return Array.from(byIdx.values()).sort((a, b) => a.batchIndex - b.batchIndex);
                });
              } else if (evt.type === 'heartbeat') {
                if (typeof evt.elapsedSec === 'number') {
                  setLiveElapsedSec(Math.max(0, Math.round(evt.elapsedSec)));
                }
                if (evt.currentStage) {
                  const motorHint =
                    providerProfile === 'vturbo_core'
                      ? 'Agent V Beta (Vturbo Core) processando...'
                      : providerProfile === 'gemini_byok' || providerProfile === 'gemini_platform'
                        ? 'Gemini processando...'
                        : 'Motor Nuvem processando...';
                  setLiveStageText(`${evt.currentStage} · ${motorHint}`);
                }
              } else if (evt.type === 'done') {
                data = { planId: evt.planId };
              } else if (evt.type === 'error') {
                data = { error: evt.error };
              }
            } catch {
              // ignora linha malformada
            }
          }
        }
      } else {
        data = await res.json().catch(() => ({}));
      }

      if (!res.ok || !data?.planId) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err_${Date.now()}`,
            role: 'assistant',
            text: data?.error || 'Não foi possível gerar o planejamento agora. Tente novamente.',
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ok_${Date.now()}`,
          role: 'assistant',
          text: 'Planejamento pronto e salvo! Abrindo o editor completo já preenchido para você revisar...',
        },
      ]);

      const savedPlanId = data.planId;
      const basePath = isAdmin ? '/admin/create' : '/create';
      setTimeout(() => {
        onClose();
        router.push(`${basePath}/${encodeURIComponent(savedPlanId)}?brand=${encodeURIComponent(brandId)}`);
      }, 650);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: 'Falha de conexão com a API de planejamento. Tente novamente.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  /** Seletor padronizado de Motor & Modelo (somente Motor Nuvem GPU padrão + Gemini Sua Chave) */
  const renderEngineModelControls = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
      <Select
        direction="up"
        value={providerProfile}
        onChange={(val) => setProviderProfile(val as AiProviderProfile)}
        disabled={loading}
        className="w-full"
        options={[
          { value: 'self_hosted_oss', label: 'Motor Nuvem GPU' },
          { value: 'vturbo_core', label: 'Vturbo Core' },
          { value: 'gemini_byok', label: 'Gemini (Sua Chave)' },
        ]}
      />

      <Select
        direction="up"
        value={llmModel}
        onChange={(val) => setLlmModel(val)}
        disabled={loading}
        className="w-full"
        options={availableModels.map((m) => ({
          value: m.id,
          label: m.label,
          badge: m.badge,
        }))}
      />
    </div>
  );

  return (
    <div className="fixed inset-0 !mt-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-lg h-full bg-[#09090b] border-l border-zinc-800 flex flex-col shadow-2xl">
        {/* Cabeçalho Fixo com Etiqueta Minimalista da Marca (ícone corrigido com fallback seguro) */}
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-[#050505] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gold-500/15 border border-gold-500/35 flex items-center justify-center text-gold-400 shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-white truncate">{title}</h3>
                {brandName && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-zinc-900 border border-gold-500/35 text-[10px] font-semibold text-zinc-100 shrink-0">
                    {brandLogoUrl && !logoFailed ? (
                      <img
                        src={brandLogoUrl}
                        alt={brandName}
                        onError={() => setLogoFailed(true)}
                        className="w-3.5 h-3.5 rounded-full object-contain bg-zinc-950 shrink-0"
                      />
                    ) : (
                      <span className="w-3.5 h-3.5 rounded-full bg-gold-500/20 text-gold-300 flex items-center justify-center text-[9px] font-black shrink-0">
                        {brandName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="truncate max-w-[115px]">{brandName}</span>
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 truncate">
                {brandName ? `Planejamento exclusivo para ${brandName}` : 'Assistente inteligente contextual'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Faixa Explícita do Tipo de Trabalho */}
        <div className="px-5 py-2.5 border-b border-zinc-800/80 bg-zinc-950/80 flex items-start gap-2.5 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-400 shrink-0 mt-0.5">
            <TaskIcon className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                Tipo de Trabalho:
              </span>
              <span className="text-[11px] font-bold text-gold-300">{taskSpec.label}</span>
            </div>
            <p className="text-[11px] text-zinc-400 leading-snug mt-0.5">{taskSpec.subtitle}</p>
          </div>
        </div>

        {resolvedMode === 'chat' ? (
          <>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {messages.map((m) => (
                <div key={m.id} className={`flex items-start gap-2.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role === 'assistant' && (
                    <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400 shrink-0 mt-0.5">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                  )}
                  <div
                    className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-gold-500 text-black font-semibold rounded-br-sm'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-bl-sm'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>{m.text}</div>
                      {typeof m.elapsedSec === 'number' && (
                        <span className="px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 text-[9px] font-mono text-gold-300 shrink-0 mt-0.5">
                          +{m.elapsedSec}s
                        </span>
                      )}
                    </div>
                    {m.tags && m.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-black/15">
                        {m.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded bg-black/15 text-[10px] font-bold text-black/90"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  {m.role === 'user' && (
                    <div className="w-7 h-7 rounded-lg bg-gold-500/20 border border-gold-500/40 flex items-center justify-center text-gold-300 shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              ))}
              {stage1Micros.length > 0 && (
                <div className="ml-9 p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-gold-300 font-bold uppercase tracking-wider">
                      Esteira Etapa P1 · 8 Especialistas
                    </span>
                    <span className="text-zinc-400">
                      {stage1Micros.filter((m) => m.status === 'done' || m.status === 'fallback').length}/
                      {stage1Micros[0]?.microTotal || 8} concluídos
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {stage1Micros.map((m) => (
                      <div
                        key={m.microIndex}
                        title={`${m.agentDisplayName} · ${m.label}`}
                        className={`px-2 py-1 rounded-md border text-[10px] font-mono flex items-center justify-between gap-1.5 ${
                          m.status === 'done'
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : m.status === 'fallback'
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                              : 'bg-gold-500/15 border-gold-400/50 text-gold-200 animate-pulse'
                        }`}
                      >
                        <span className="font-bold truncate">
                          P1.{m.microIndex} · {m.agentCode}
                        </span>
                        <span className="text-[9px] opacity-80 shrink-0">O{m.waveIndex}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {stage2Batches.length > 0 && (
                <div className="ml-9 p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-gold-300 font-bold uppercase tracking-wider">
                      Etapa P2 · Atlas (1 Cena por Lote)
                    </span>
                    <span className="text-zinc-400">
                      {stage2Batches.filter((b) => b.status === 'done').length}/{stage2Batches.length} cenas
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-zinc-900 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-gold-500 to-emerald-400 transition-all duration-300"
                      style={{
                        width: `${Math.round(
                          (stage2Batches.filter((b) => b.status === 'done').length /
                            Math.max(1, stage2Batches.length)) *
                            100
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {stage2Batches.map((b) => {
                      const isSingleScene =
                        !b.sceneRange ||
                        b.sceneRange === `${b.batchIndex}-${b.batchIndex}` ||
                        b.sceneRange === String(b.batchIndex);
                      return (
                        <span
                          key={b.batchIndex}
                          title={b.sceneRange ? `Cena(s) ${b.sceneRange} · Atlas` : `Cena ${b.batchIndex} · Atlas`}
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold transition-colors ${
                            b.status === 'done'
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : b.status === 'running'
                                ? 'bg-gold-500/15 border-gold-400/50 text-gold-200 animate-pulse'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                          }`}
                        >
                          {isSingleScene
                            ? `Cena ${b.batchIndex} · Atlas`
                            : `Lote ${b.batchIndex} (${b.sceneRange})`}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
              {loading && (
                <div className="flex items-center gap-2 text-xs text-gold-400 pl-9">
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span className="truncate">
                    {liveStageText || `Processando com ${llmModel}...`}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-gold-500/10 border border-gold-500/30 text-[10px] font-mono text-gold-300 shrink-0">
                    +{liveElapsedSec}s
                  </span>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Rodapé com Preferências & Testes Expansíveis + Input + Motor/Modelo */}
            <form onSubmit={handleSend} className="p-4 border-t border-zinc-800 bg-[#050505] space-y-2.5 shrink-0">
              {activeSubPanel === 'prefs' && (
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <Select
                    direction="up"
                    value={aspectRatio}
                    onChange={setAspectRatio}
                    disabled={loading}
                    className="w-full"
                    options={[
                      { value: '9:16', label: '9:16 · Vertical (Reels/TikTok)' },
                      { value: '16:9', label: '16:9 · Horizontal (YouTube)' },
                      { value: '1:1', label: '1:1 · Quadrado (Feed/Ads)' },
                    ]}
                  />
                  <Select
                    direction="up"
                    value={durationSec}
                    onChange={setDurationSec}
                    disabled={loading}
                    className="w-full"
                    options={[
                      { value: '15', label: 'Mínimo 15s · Ultra Curto' },
                      { value: '30', label: 'Mínimo 30s · Curto Padrão' },
                      { value: '45', label: 'Mínimo 45s · Médio' },
                      { value: '60', label: 'Mínimo 60s · Completo' },
                      { value: '90', label: 'Mínimo 90s · Longo / VSL' },
                      { value: '120', label: 'Mínimo 120s · 2 minutos' },
                      { value: '180', label: 'Mínimo 180s · 3 minutos' },
                      { value: '300', label: 'Mínimo 300s · 5 minutos' },
                    ]}
                  />
                  <Select
                    direction="up"
                    value={minScenes}
                    onChange={setMinScenes}
                    disabled={loading}
                    className="w-full"
                    options={[
                      { value: 'automatico', label: 'Cenas: Livre / Automático' },
                      { value: '5', label: 'Mínimo 5 cenas' },
                      { value: '8', label: 'Mínimo 8 cenas' },
                      { value: '10', label: 'Mínimo 10 cenas' },
                      { value: '15', label: 'Mínimo 15 cenas' },
                      { value: '20', label: 'Mínimo 20 cenas' },
                      { value: '30', label: 'Mínimo 30 cenas' },
                    ]}
                  />
                  <Select
                    direction="up"
                    value={objective}
                    onChange={setObjective}
                    disabled={loading}
                    className="w-full"
                    options={[
                      { value: 'automatico', label: 'Objetivo: Livre / Automático' },
                      { value: 'Vender / Gerar Conversão', label: 'Vender / Conversão' },
                      { value: 'Gerar Autoridade e Seguidores', label: 'Autoridade / Seguidores' },
                      { value: 'Educar / Tutorial Rápido', label: 'Educar / Tutorial' },
                      { value: 'Lançamento de Produto', label: 'Lançamento de Produto' },
                      { value: 'Retenção / Viralização', label: 'Retenção / Viralização' },
                    ]}
                  />
                  <Select
                    direction="up"
                    value={visualStyleId}
                    onChange={setVisualStyleId}
                    disabled={loading}
                    className="w-full"
                    options={styleOptions}
                  />
                  <Select
                    direction="up"
                    value={videoModelId}
                    onChange={setVideoModelId}
                    disabled={loading}
                    className="w-full"
                    options={videoModelOptions}
                  />
                  <Select
                    direction="up"
                    value={narrationTone}
                    onChange={setNarrationTone}
                    disabled={loading}
                    className="w-full"
                    options={[
                      { value: 'automatico', label: 'Tom: Livre / Automático' },
                      { value: 'Energético & Viral', label: 'Tom: Energético & Viral' },
                      { value: 'Persuasivo & Vendas', label: 'Tom: Persuasivo & Vendas' },
                      { value: 'Didático & Claro', label: 'Tom: Didático & Claro' },
                      { value: 'Cinematográfico & Épico', label: 'Tom: Cinematográfico' },
                      { value: 'Conversacional & Próximo', label: 'Tom: Conversacional' },
                      { value: 'Autoridade & Executivo', label: 'Tom: Autoridade' },
                      { value: 'Storytelling Emocional', label: 'Tom: Emocional' },
                    ]}
                  />
                  <Select
                    direction="up"
                    value={bgmType}
                    onChange={setBgmType}
                    disabled={loading}
                    className="w-full"
                    options={[
                      { value: 'automatico', label: 'Trilha: Livre / Automático' },
                      { value: 'Sem Trilha (Apenas Voz + SFX)', label: 'Sem Trilha (Voz + SFX)' },
                      { value: 'Épica / Cinematográfica', label: 'Trilha: Épica / Cinema' },
                      { value: 'Corporate / Tech Moderno', label: 'Trilha: Corporate / Tech' },
                      { value: 'Lo-Fi / Editorial Calmo', label: 'Trilha: Lo-Fi / Calmo' },
                      { value: 'Trap / Phonk / Alta Energia', label: 'Trilha: Trap / Alta Energia' },
                      { value: 'Pop / Upbeat Comercial', label: 'Trilha: Pop Comercial' },
                      { value: 'Suspense / Documentário', label: 'Trilha: Suspense / Doc' },
                      { value: 'Acústica / Orgânica', label: 'Trilha: Acústica' },
                      { value: 'Eletrônica / Futurista', label: 'Trilha: Eletrônica' },
                    ]}
                  />
                </div>
              )}

              {activeSubPanel === 'tests' && (
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2.5">
                  {/* Switch único: Planejar em massa */}
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-800/80">
                    <div>
                      <span className="text-[11px] font-extrabold text-white block">Planejar em massa</span>
                      <span className="text-[10px] text-zinc-400">
                        {massMode
                          ? 'Gera até 200 planejamentos de assuntos diferentes em fila'
                          : 'Modo testes (2 a 5 variações da mesma ideia)'}
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={massMode}
                      onClick={() => setMassMode((v) => !v)}
                      className={`w-10 h-5 rounded-full p-0.5 transition-colors shrink-0 ${
                        massMode ? 'bg-gold-500' : 'bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-black transition-transform ${
                          massMode ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  {massMode ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-white">Quantidade de vídeos</span>
                        <div className="w-44">
                          <Select
                            direction="up"
                            size="sm"
                            value={massCount}
                            onChange={setMassCount}
                            disabled={loading}
                            className="w-full"
                            options={[
                              { value: '10', label: '10 vídeos' },
                              { value: '20', label: '20 vídeos' },
                              { value: '30', label: '30 vídeos (1 mês · 1/dia)' },
                              { value: '60', label: '60 vídeos (1 mês · 2/dia)' },
                              { value: '100', label: '100 vídeos' },
                              { value: '200', label: '200 vídeos (Pacote Cheio)' },
                            ]}
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                          Lista de assuntos (opcional · 1 por linha; vazio = IA varia automaticamente)
                        </span>
                        <textarea
                          rows={3}
                          value={massTopicsText}
                          onChange={(e) => setMassTopicsText(e.target.value)}
                          placeholder={'Ex:\nComo economizar 30% no mês\nErro #1 ao investir em renda fixa\n...'}
                          className="w-full resize-none rounded-lg bg-zinc-900 border border-zinc-800 px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/60"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-white">Quantidade de Testes</span>
                      <div className="w-44">
                        <Select
                          direction="up"
                          size="sm"
                          value={testCount}
                          onChange={setTestCount}
                          disabled={loading}
                          className="w-full"
                          options={[
                            { value: '1', label: '1 teste (Padrão)' },
                            { value: '2', label: '2 testes' },
                            { value: '3', label: '3 testes' },
                            { value: '4', label: '4 testes' },
                            { value: '5', label: '5 testes' },
                          ]}
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                      Pilares que podem variar (desmarcado = fixo)
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {TEST_PILLAR_OPTIONS.map((pillar) => {
                        const checked = testPillars.includes(pillar);
                        return (
                          <button
                            key={pillar}
                            type="button"
                            onClick={() => toggleTestPillar(pillar)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                              checked
                                ? 'bg-gold-500/20 border-gold-400 text-gold-200'
                                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {pillar}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveSubPanel((p) => (p === 'prefs' ? 'none' : 'prefs'))}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition ${
                    activeSubPanel === 'prefs'
                      ? 'bg-gold-500/15 border-gold-500/40 text-gold-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Preferências ({aspectRatio} · {durationSec}s)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSubPanel((p) => (p === 'tests' ? 'none' : 'tests'))}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold transition ${
                    activeSubPanel === 'tests' || Number(testCount) > 1
                      ? 'bg-gold-500/15 border-gold-500/40 text-gold-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>
                    {massMode
                      ? `Em Massa (${massCount}x)`
                      : `Testes${Number(testCount) > 1 ? ` (${testCount}x · ${testPillars.length} var)` : ''}`}
                  </span>
                </button>
              </div>

              <textarea
                rows={3}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                disabled={loading}
                placeholder="Descreva sua ideia de vídeo ou instrução para a IA..."
                className="w-full resize-none rounded-xl bg-zinc-900/90 border border-zinc-800 px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/60"
              />
              <div className="flex items-center justify-between gap-2">
                {renderEngineModelControls()}
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 disabled:opacity-40 text-black font-black text-xs flex items-center gap-1.5 transition shrink-0"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Enviar</span>
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="p-4 rounded-2xl bg-zinc-900/70 border border-zinc-800 space-y-2">
                <div className="text-xs font-bold text-white">Observações Opcionais</div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Adicione instruções extras (opcional) que serão anexadas ao final do prompt antes de executar{' '}
                  <span className="text-gold-300 font-semibold">{taskSpec.label}</span>.
                </p>
                <textarea
                  rows={4}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={loading}
                  placeholder="Ex.: Foque em tom mais cinematográfico, ritmo ágil nos primeiros 3 segundos..."
                  className="w-full mt-2 resize-none rounded-xl bg-[#050505] border border-zinc-800 px-3.5 py-2.5 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/60"
                />
              </div>
            </div>

            <div className="p-4 border-t border-zinc-800 bg-[#050505] flex items-center justify-between gap-2 shrink-0">
              {renderEngineModelControls()}
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleSend()}
                className="px-4 py-2 rounded-xl bg-gold-500 hover:bg-gold-400 disabled:opacity-50 text-black text-xs font-black flex items-center gap-1.5 transition shrink-0"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{actionLabel}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
