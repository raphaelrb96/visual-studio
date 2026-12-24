'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Select from '@/components/ui/Select';
import {
  Bot,
  ChevronDown,
  Cpu,
  Film,
  Image as ImageIcon,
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

interface TaskTypeSpec {
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  geminiModels: ModelOption[];
  ossModels: ModelOption[];
}

const TASK_TYPE_CATALOG: Record<AiAssistantTaskType, TaskTypeSpec> = {
  planning: {
    label: 'Planejamento de Roteiro & Cenas',
    subtitle: 'Exibindo apenas modelos de raciocínio e narrativa compatíveis com planejamento.',
    icon: Layers,
    geminiModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', badge: 'Rápido' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', badge: 'Precisão' },
    ],
    ossModels: [
      { id: 'deepseek-v4', label: 'DeepSeek V4', badge: 'Raciocínio' },
      { id: 'qwen3-14b', label: 'Qwen 3 14B', badge: 'Equilibrado' },
      { id: 'llama-3.1-8b-instruct', label: 'Llama 3.1 8B', badge: 'Veloz' },
      { id: 'mistral-nemo-12b', label: 'Mistral Nemo 12B', badge: 'PT-BR' },
    ],
  },
  job_execution: {
    label: 'Orquestração & Execução de Trabalho',
    subtitle: 'Exibindo apenas motores aptos para enriquecimento JSON, código e direção de cenas.',
    icon: Wand2,
    geminiModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', badge: 'Padrão' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', badge: 'Avançado' },
    ],
    ossModels: [
      { id: 'qwen3-coder', label: 'Qwen 3 Coder', badge: 'Código/JSON' },
      { id: 'deepseek-v4', label: 'DeepSeek V4', badge: 'Direção' },
      { id: 'qwen3-14b', label: 'Qwen 3 14B', badge: 'Rápido' },
    ],
  },
  text: {
    label: 'Copywriting & Texto',
    subtitle: 'Exibindo apenas modelos de linguagem otimizados para roteiro e copy.',
    icon: Sparkles,
    geminiModels: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', badge: 'Rápido' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', badge: 'Editorial' },
    ],
    ossModels: [
      { id: 'deepseek-v4', label: 'DeepSeek V4', badge: 'Copy' },
      { id: 'qwen3-14b', label: 'Qwen 3 14B', badge: 'Geral' },
      { id: 'mistral-nemo-12b', label: 'Mistral Nemo 12B', badge: 'Natural' },
    ],
  },
  code: {
    label: 'Geração de Código Visual (HTML/GSAP/3D)',
    subtitle: 'Exibindo apenas modelos especialistas em código estruturado e motion.',
    icon: Cpu,
    geminiModels: [
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro', badge: 'Código Pro' },
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash', badge: 'Rápido' },
    ],
    ossModels: [
      { id: 'qwen3-coder', label: 'Qwen 3 Coder', badge: 'Especialista' },
      { id: 'deepseek-v4', label: 'DeepSeek V4', badge: 'Arquitetura' },
    ],
  },
  image: {
    label: 'Geração de Imagem',
    subtitle: 'Exibindo apenas modelos de geração de imagem compatíveis.',
    icon: ImageIcon,
    geminiModels: [
      { id: 'imagen-3.0-generate-002', label: 'Imagen 3', badge: 'Fotorrealismo' },
      { id: 'gemini-2.5-flash-image', label: 'Gemini Flash Image', badge: 'Rápido' },
    ],
    ossModels: [
      { id: 'z-image-turbo', label: 'Z-Image Turbo', badge: 'Ultra Rápido' },
      { id: 'flux-1-schnell', label: 'FLUX.1 Schnell', badge: 'Alta Qualidade' },
      { id: 'flux-1-dev', label: 'FLUX.1 Dev FP8', badge: 'Cinematográfico' },
    ],
  },
  video: {
    label: 'Geração de Vídeo Generativo',
    subtitle: 'Exibindo apenas modelos de síntese de vídeo compatíveis.',
    icon: Film,
    geminiModels: [
      { id: 'veo-2.0-generate-001', label: 'Veo 2', badge: 'Cinema' },
    ],
    ossModels: [
      { id: 'wan-2.2-5b', label: 'Wan 2.2 (5B)', badge: 'L4 Otimizado' },
      { id: 'ltx-2.5', label: 'LTX 2.5', badge: 'Rápido' },
      { id: 'hunyuan-video-1.5', label: 'HunyuanVideo 1.5', badge: 'Realista' },
    ],
  },
  audio: {
    label: 'Síntese de Voz & Áudio',
    subtitle: 'Exibindo apenas modelos de voz e áudio compatíveis.',
    icon: Mic,
    geminiModels: [
      { id: 'gemini-2.5-flash-preview-tts', label: 'Gemini TTS', badge: 'Natural' },
    ],
    ossModels: [
      { id: 'fish-audio-s2-pro', label: 'Fish Audio S2-Pro', badge: 'Clonagem' },
      { id: 'fish-speech-1.5', label: 'Fish Speech 1.5', badge: 'Estável' },
      { id: 'kokoro-82m', label: 'Kokoro 82M', badge: 'Instantâneo' },
    ],
  },
};

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
}

interface NewPlanAiDrawerProps {
  open: boolean;
  onClose: () => void;
  uid: string;
  brandId: string;
  brandName?: string;
  brandLogoUrl?: string;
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
  isAdmin = false,
  title = 'Assistente IA',
  actionLabel = 'Executar com IA',
  taskType,
  interactionMode,
  onConfirmExecute,
}: NewPlanAiDrawerProps) {
  const router = useRouter();

  // O sistema decide automaticamente o modo e o tipo de trabalho com base no contexto
  const resolvedMode: 'chat' | 'quick' = interactionMode ?? (onConfirmExecute ? 'quick' : 'chat');
  const resolvedTaskType: AiAssistantTaskType =
    taskType ?? (onConfirmExecute ? 'job_execution' : 'planning');

  const taskSpec = TASK_TYPE_CATALOG[resolvedTaskType];
  const TaskIcon = taskSpec.icon;

  const [input, setInput] = useState('');
  const [aspectRatio, setAspectRatio] = useState<string>('9:16');
  const [durationSec, setDurationSec] = useState<string>('30');
  const [objective, setObjective] = useState<string>('automatico');
  const [visualStyleId, setVisualStyleId] = useState<string>('automatico');
  const [providerProfile, setProviderProfile] = useState<AiProviderProfile>(
    isAdmin ? 'gemini_platform' : 'self_hosted_oss'
  );

  const [cloudModels, setCloudModels] = useState<Array<ModelOption & { provider: string; category: string }>>([]);

  useEffect(() => {
    if (!open) return;
    fetch('/api/studio/ai-models')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.models) && d.models.length > 0) {
          setCloudModels(d.models);
        }
      })
      .catch(() => {});
  }, [open]);

  const availableModels = useMemo<ModelOption[]>(() => {
    if (cloudModels.length > 0) {
      const filtered = cloudModels.filter((m) =>
        providerProfile === 'self_hosted_oss'
          ? m.provider === 'self_hosted_oss' || m.provider === 'oss'
          : m.provider === 'gemini' || m.provider === providerProfile
      );
      if (filtered.length > 0) return filtered;
    }
    return providerProfile === 'self_hosted_oss' ? taskSpec.ossModels : taskSpec.geminiModels;
  }, [providerProfile, taskSpec, cloudModels]);

  const [llmModel, setLlmModel] = useState<string>(availableModels[0]?.id || 'gemini-2.5-flash');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Olá! Me conte sua ideia para o novo vídeo${brandName ? ` da marca ${brandName}` : ''}. Vou estruturar a narrativa completa, escolher o estilo visual e montar todas as cenas automaticamente para você.`,
    },
  ]);

  // Sempre garante que o modelo selecionado pertence à lista filtrada do tipo de trabalho atual
  useEffect(() => {
    if (!availableModels.some((m) => m.id === llmModel)) {
      setLlmModel(availableModels[0]?.id || '');
    }
  }, [availableModels, llmModel]);

  if (!open) return null;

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

    setInput('');
    setLoading(true);
    setMessages((prev) => [
      ...prev,
      { id: `u_${Date.now()}`, role: 'user', text: idea },
      {
        id: `s1_${Date.now()}`,
        role: 'assistant',
        text: 'Perfeito! Estou analisando sua ideia, consultando o catálogo da marca e escrevendo a narrativa completa sem cortes...',
      },
    ]);

    const t1 = setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `s2_${Date.now()}`,
          role: 'assistant',
          text: 'Estruturando o storyboard cena por cena, escolhendo estilo visual, efeitos e efeitos sonoros sincronizados...',
        },
      ]);
    }, 3200);

    try {
      // Busca o prompt oficial de planejamento (mesmo prompt padrão copiado manualmente)
      let officialPromptText = `Crie um planejamento completo de vídeo em PT-BR baseado na ideia: "${idea}".`;
      try {
        const buildRes = await fetch('/api/studio/prompts/build', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: 'plan_create',
            uid,
            brandId,
            title: idea.slice(0, 60),
            idea,
            durationSec: Number(durationSec) || 30,
            sceneDurationSec: Number(durationSec) <= 15 ? 3 : 5,
            aspectRatio,
            objective: objective === 'automatico' ? undefined : objective,
            styleId: visualStyleId === 'automatico' ? undefined : visualStyleId,
          }),
        });
        const buildData = await buildRes.json().catch(() => ({}));
        if (buildRes.ok && typeof buildData?.prompt === 'string' && buildData.prompt.trim()) {
          officialPromptText = buildData.prompt.trim();
        }
      } catch {
        // mantém prompt base se /prompts/build falhar
      }

      const res = await fetch('/api/studio/plans/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          uid,
          brandId,
          promptText: `${officialPromptText}\n\n### OBSERVAÇÕES PRINCIPAIS DO USUÁRIO\n${idea}`,
          title: idea.slice(0, 60),
          idea,
          durationSec: Number(durationSec) || 30,
          sceneDurationSec: Number(durationSec) <= 15 ? 3 : 5,
          aspectRatio,
          styleId: visualStyleId === 'automatico' ? undefined : visualStyleId,
          fps: 30,
          includeBgm: true,
          providerProfile,
          llmModel,
          isAdmin,
        }),
      });
      clearTimeout(t1);
      const data = await res.json().catch(() => ({}));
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

      const basePath = isAdmin ? '/admin/create' : '/create';
      setTimeout(() => {
        onClose();
        router.push(`${basePath}/${encodeURIComponent(data.planId)}?brand=${encodeURIComponent(brandId)}`);
      }, 650);
    } catch {
      clearTimeout(t1);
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

  /** Seletor profissional de Motor & Modelo posicionado ao lado do botão de ação */
  const renderEngineModelControls = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full [&>div>div:last-child]:bottom-full [&>div>div:last-child]:top-auto [&>div>div:last-child]:mb-1.5">
      <Select
        value={providerProfile}
        onChange={(val) => setProviderProfile(val as AiProviderProfile)}
        disabled={loading}
        options={[
          { value: 'self_hosted_oss', label: 'Motor Nuvem GPU' },
          { value: 'gemini_byok', label: 'Gemini (Sua Chave)' },
          ...(isAdmin ? [{ value: 'gemini_platform', label: 'Gemini Plataforma (ADM)' }] : []),
        ]}
      />

      <Select
        value={llmModel}
        onChange={(val) => setLlmModel(val)}
        disabled={loading}
        options={availableModels.map((m) => ({
          value: m.id,
          label: `${m.label}${m.badge ? ` · ${m.badge}` : ''}`,
        }))}
      />
    </div>
  );

  return (
    <div className="fixed inset-0 !mt-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-lg h-full bg-[#09090b] border-l border-zinc-800 flex flex-col shadow-2xl">
        {/* Cabeçalho Fixo */}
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
                    {brandLogoUrl ? (
                      <img src={brandLogoUrl} alt={brandName} className="w-3.5 h-3.5 rounded-full object-cover" />
                    ) : (
                      <span className="w-3.5 h-3.5 rounded-full bg-gold-500/20 text-gold-300 flex items-center justify-center text-[9px] font-black">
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

        {/* Faixa Explícita do Tipo de Trabalho (define os modelos listados) */}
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

        {/* Corpo controlado pelo algoritmo (chat ou ação rápida) */}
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
                    {m.text}
                  </div>
                  {m.role === 'user' && (
                    <div className="w-7 h-7 rounded-lg bg-gold-500/20 border border-gold-500/40 flex items-center justify-center text-gold-300 shrink-0 mt-0.5">
                      <User className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              ))}

              {/* Balão Interativo 1: Formato & Tempo */}
              <div className="flex items-start gap-2.5 justify-start">
                <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400 shrink-0 mt-0.5">
                  <Bot className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 max-w-[88%] p-3 rounded-2xl rounded-bl-sm bg-zinc-900/90 border border-zinc-800 space-y-2">
                  <div className="text-[11px] font-bold text-zinc-200">1. Defina o formato e a duração do vídeo:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Select
                      value={aspectRatio}
                      onChange={(val) => setAspectRatio(val)}
                      disabled={loading}
                      options={[
                        { value: '9:16', label: '9:16 · Vertical (Reels/TikTok)' },
                        { value: '16:9', label: '16:9 · Horizontal (YouTube)' },
                        { value: '1:1', label: '1:1 · Quadrado (Feed/Ads)' },
                      ]}
                    />
                    <Select
                      value={durationSec}
                      onChange={(val) => setDurationSec(val)}
                      disabled={loading}
                      options={[
                        { value: '15', label: '15s · Ultra Curto' },
                        { value: '30', label: '30s · Curto Padrão' },
                        { value: '45', label: '45s · Médio' },
                        { value: '60', label: '60s · Completo' },
                        { value: '90', label: '90s · Longo / VSL' },
                      ]}
                    />
                  </div>
                </div>
              </div>

              {/* Balão Interativo 2: Objetivo & Estilo Visual */}
              <div className="flex items-start gap-2.5 justify-start">
                <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center text-gold-400 shrink-0 mt-0.5">
                  <Bot className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 max-w-[88%] p-3 rounded-2xl rounded-bl-sm bg-zinc-900/90 border border-zinc-800 space-y-2">
                  <div className="text-[11px] font-bold text-zinc-200">2. Escolha o objetivo e o estilo visual:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Select
                      value={objective}
                      onChange={(val) => setObjective(val)}
                      disabled={loading}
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
                      value={visualStyleId}
                      onChange={(val) => setVisualStyleId(val)}
                      disabled={loading}
                      options={[
                        { value: 'automatico', label: 'Estilo: Livre / Automático' },
                        { value: 'flat-vector', label: 'Flat Vector' },
                        { value: 'cartoon', label: 'Cartoon' },
                        { value: 'anime-hd', label: 'Anime HD' },
                        { value: 'cel-shaded-3d', label: 'Cel-Shaded 3D' },
                        { value: 'neon-line', label: 'Neon Line' },
                        { value: 'editorial-magazine', label: 'Editorial Magazine' },
                        { value: 'dark-luxury', label: 'Dark Luxury' },
                      ]}
                    />
                  </div>
                </div>
              </div>
              {loading && (
                <div className="flex items-center gap-2 text-xs text-gold-400 pl-9">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Processando com {llmModel}...</span>
                </div>
              )}
            </div>

            {/* Rodapé com Input + Seletor de Motor/Modelo ao lado do botão Enviar */}
            <form onSubmit={handleSend} className="p-4 border-t border-zinc-800 bg-[#050505] space-y-2.5 shrink-0">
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

            {/* Rodapé Fixo com Motor/Modelo ao lado do botão de Execução */}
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
