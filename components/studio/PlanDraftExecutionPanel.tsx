'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Cpu,
  ExternalLink,
  FlaskConical,
  Image as ImageIcon,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import Select from '@/components/ui/Select';
import RichMarkdownPrompt from '@/components/ui/RichMarkdownPrompt';
import type { AiProviderProfile } from '@/types/ai';
import {
  computeEstimatedSkippedGroups,
  type UserLockedPlanSpecs,
} from '@/lib/studio/plan-generation-client';

interface CloudModelOption {
  id: string;
  label: string;
  badge?: string;
  provider: string;
  category: string;
}

interface PlanDraftExecutionPanelProps {
  editorStage: 'draft' | 'planned';
  isReadOnlyPlan: boolean;
  draftScope: 'single' | 'scale';
  onDraftScopeChange: (next: 'single' | 'scale') => void;
  providerProfile: AiProviderProfile;
  onProviderProfileChange: (next: AiProviderProfile) => void;
  llmModel: string;
  onLlmModelChange: (next: string) => void;
  visualGenerationMode: 'code' | 'generative';
  onVisualGenerationModeChange: (next: 'code' | 'generative') => void;
  userObservations: string;
  onUserObservationsChange: (next: string) => void;
  userLockedSpecs: UserLockedPlanSpecs;
  // Dados de resumo no estágio Planejamento Pronto
  scenesCount: number;
  narrationWordCount: number;
  estimatedNarrationSec: number;
  styleLabel: string;
  renderJobHref?: string | null;
  // Prompt preview
  promptTab: 'general' | 'scenes';
  onPromptTabChange: (tab: 'general' | 'scenes') => void;
  generalPromptPreview: string;
  scenesPromptPreview: string;
  copiedPrompt: boolean;
  onCopyPrompt: () => void;
  // Ações diretas (sem modal!)
  isProcessing: boolean;
  generatingWithAi: boolean;
  creatingVideo: boolean;
  canGeneratePlan: boolean;
  onGeneratePlan: () => void;
  onRegenerateScenes: () => void;
  onCreateVideo: () => void;
}

const COMMERCIAL_TEXT_MODELS = [
  { id: 'vturbo-core-1.0', label: 'vTurbo Core 1.0', badge: 'Motor Oficial' },
];

export function PlanDraftExecutionPanel({
  editorStage,
  isReadOnlyPlan,
  draftScope,
  onDraftScopeChange,
  providerProfile,
  onProviderProfileChange,
  llmModel,
  onLlmModelChange,
  visualGenerationMode,
  onVisualGenerationModeChange,
  userObservations,
  onUserObservationsChange,
  userLockedSpecs,
  scenesCount,
  narrationWordCount,
  estimatedNarrationSec,
  styleLabel,
  renderJobHref,
  promptTab,
  onPromptTabChange,
  generalPromptPreview,
  scenesPromptPreview,
  copiedPrompt,
  onCopyPrompt,
  isProcessing,
  generatingWithAi,
  creatingVideo,
  canGeneratePlan,
  onGeneratePlan,
  onRegenerateScenes,
  onCreateVideo,
}: PlanDraftExecutionPanelProps) {
  const [cloudModels, setCloudModels] = useState<CloudModelOption[]>([]);
  const [promptOpen, setPromptOpen] = useState<boolean>(false);

  // Carrega modelos ativos e dispara pré-aquecimento silencioso da GPU enquanto o usuário preenche o rascunho
  useEffect(() => {
    fetch('/api/studio/ai-warmup?target=llm').catch(() => {});
    fetch('/api/studio/ai-models')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.models) && d.models.length > 0) {
          setCloudModels(d.models as CloudModelOption[]);
        }
      })
      .catch(() => {});
  }, []);

  const availableModels = useMemo(() => {
    if (cloudModels.length > 0) {
      const filtered = cloudModels.filter((m) => {
        const cat = String(m.category || '').toLowerCase();
        return ['text', 'llm'].includes(cat);
      });
      if (filtered.length > 0) return filtered;
    }
    return COMMERCIAL_TEXT_MODELS;
  }, [cloudModels]);

  useEffect(() => {
    if (providerProfile !== 'self_hosted_oss') {
      onProviderProfileChange('self_hosted_oss');
    }
    if (availableModels.length > 0 && !availableModels.some((m) => m.id === llmModel)) {
      onLlmModelChange(availableModels[0].id);
    }
  }, [availableModels, llmModel, onLlmModelChange, providerProfile, onProviderProfileChange]);

  const economy = useMemo(() => computeEstimatedSkippedGroups(userLockedSpecs), [userLockedSpecs]);

  return (
    <div className="p-5 rounded-2xl bg-[#0a0a0c] border border-zinc-800/90 flex flex-col gap-4 h-full min-h-0 overflow-hidden">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-800/70 shrink-0">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            {editorStage === 'draft' ? 'Motor & Disparo do Rascunho' : 'Execução & Entrega do Plano'}
          </span>
          <h3 className="text-xs font-extrabold text-white mt-0.5">
            {editorStage === 'draft'
              ? draftScope === 'scale'
                ? 'Escala Reutilizável em Massa'
                : 'Configuração direta (sem modal)'
              : 'Planejamento pronto para produção'}
          </h3>
        </div>
        <span
          className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold ${
            editorStage === 'planned'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-gold-500/15 border-gold-500/40 text-gold-300'
          }`}
        >
          {editorStage === 'planned' ? 'PRONTO' : 'RASCUNHO'}
        </span>
      </div>

      {/* Corpo scrollável */}
      <div className="space-y-4 xl:flex-1 xl:min-h-0 xl:overflow-y-auto xl:pr-1">
        {/* Alternador Unitário vs Escala Reutilizável (exclusivo do Modo Rascunho) */}
        {editorStage === 'draft' && !isReadOnlyPlan && (
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => onDraftScopeChange('single')}
              className={`py-2 px-2.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition ${
                draftScope === 'single'
                  ? 'bg-gold-500/20 border border-gold-400 text-white'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-gold-400" />
              1 Vídeo
            </button>
            <button
              type="button"
              disabled={isProcessing}
              onClick={() => onDraftScopeChange('scale')}
              className={`py-2 px-2.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1.5 transition ${
                draftScope === 'scale'
                  ? 'bg-gold-500/20 border border-gold-400 text-white'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5 text-gold-400" />
              Escala em Massa
            </button>
          </div>
        )}

        {/* Resumo de Prontidão no Estágio Planejamento Pronto */}
        {editorStage === 'planned' && (
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
              <span className="text-[9.5px] uppercase font-bold text-zinc-500 block">Cenas</span>
              <span className="text-xs font-black text-white">{scenesCount} cena(s)</span>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
              <span className="text-[9.5px] uppercase font-bold text-zinc-500 block">Narração</span>
              <span className="text-xs font-black text-emerald-300">
                {narrationWordCount} pal. (~{estimatedNarrationSec}s)
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 col-span-2">
              <span className="text-[9.5px] uppercase font-bold text-zinc-500 block">Estilo Aplicado</span>
              <span className="text-xs font-black text-gold-300 truncate block">{styleLabel}</span>
            </div>
          </div>
        )}

        {/* Geração Visual: Visual em Código vs Visual Generativa */}
        {!isReadOnlyPlan && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-zinc-300 block">Geração Visual das Cenas</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => onVisualGenerationModeChange('code')}
                className={`p-2.5 rounded-xl border text-left transition ${
                  visualGenerationMode === 'code'
                    ? 'bg-gold-500/15 border-gold-400 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <Code2 className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                  Visual em Código
                </div>
                <span className="text-[9.5px] text-zinc-400 block mt-0.5">
                  HTML/SVG + GSAP na paleta da marca
                </span>
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => onVisualGenerationModeChange('generative')}
                className={`p-2.5 rounded-xl border text-left transition ${
                  visualGenerationMode === 'generative'
                    ? 'bg-gold-500/15 border-gold-400 text-white'
                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
                  <ImageIcon className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                  Visual Generativa
                </div>
                <span className="text-[9.5px] text-zinc-400 block mt-0.5">
                  Imagens / vídeos gerados por IA
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Motor & Modelo de IA (Opção Comercial Única da Plataforma) */}
        {!isReadOnlyPlan && (
          <div className="space-y-2">
            <label className="text-[11px] font-bold text-zinc-300 block">Motor & Modelo de IA</label>
            <div className="grid grid-cols-1 gap-2">
              <Select
                value="self_hosted_oss"
                onChange={() => onProviderProfileChange('self_hosted_oss')}
                disabled={isProcessing}
                className="w-full"
                options={[
                  { value: 'self_hosted_oss', label: 'vTurbo Core', badge: 'Oficial' },
                ]}
              />
              <Select
                value={llmModel}
                onChange={onLlmModelChange}
                disabled={isProcessing}
                className="w-full"
                options={availableModels.map((m) => ({
                  value: m.id,
                  label: m.label,
                  badge: m.badge,
                }))}
              />
            </div>
          </div>
        )}

        {/* Painel de Economia Real (0ms) no Rascunho */}
        {editorStage === 'draft' && (
          <div
            className={`p-3 rounded-xl border space-y-2 ${
              economy.skippedCount > 0
                ? 'bg-emerald-950/20 border-emerald-500/35'
                : 'bg-zinc-950/80 border-zinc-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                Economia de Processamento (0ms)
              </span>
              <span className="font-mono text-[10.5px] font-black text-emerald-300">
                {economy.skippedCount}/6
              </span>
            </div>
            {economy.skippedCount > 0 ? (
              <div className="flex flex-wrap gap-1">
                {economy.labels.map((lbl) => (
                  <span
                    key={lbl}
                    className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[9.5px] font-mono font-bold text-emerald-200"
                  >
                    ⚡ {lbl}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[10.5px] text-zinc-400 leading-snug">
                Tudo em <strong>Automático</strong> — a IA decidirá cada detalhe. Selecione Estilo, Modelo, Trilha ou Formato no Rascunho para economizar GPU.
              </p>
            )}
          </div>
        )}

        {/* Observações extras (substitui o campo de observações da antiga gaveta) */}
        {!isReadOnlyPlan && draftScope === 'single' && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-zinc-300 block">
              Instruções extras para a IA (opcional)
            </label>
            <textarea
              rows={2}
              value={userObservations}
              onChange={(e) => onUserObservationsChange(e.target.value)}
              disabled={isProcessing}
              placeholder="Ex.: Foque em gancho polêmico nos primeiros 3s, sem termos técnicos..."
              className="w-full resize-none bg-zinc-950/90 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-gold-500"
            />
          </div>
        )}

        {/* Botões de Ação Diretos (SEM abrir modal) */}
        <div className="space-y-2 pt-1">
          {isReadOnlyPlan ? (
            renderJobHref ? (
              <Link
                href={renderJobHref}
                className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Abrir Trabalho de Vídeo (Aba Fila)</span>
              </Link>
            ) : (
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-400 text-center">
                Planejamento já enviado para produção (somente leitura).
              </div>
            )
          ) : editorStage === 'draft' ? (
            draftScope === 'single' ? (
              <button
                type="button"
                disabled={isProcessing || !canGeneratePlan}
                onClick={onGeneratePlan}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F5B800] to-amber-400 hover:brightness-110 disabled:opacity-45 text-black text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-gold-600/25 transition"
              >
                {generatingWithAi ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>{generatingWithAi ? 'Gerando Planejamento...' : 'Gerar Planejamento'}</span>
              </button>
            ) : (
              <div className="p-3 rounded-xl bg-gold-500/10 border border-gold-500/35 text-[11px] text-gold-200 leading-relaxed">
                Configure os eixos de variação na <strong>Matriz de Escala</strong> ao lado e clique em <strong>Disparar Escala</strong> para enfileirar todos os vídeos.
              </div>
            )
          ) : (
            <>
              <button
                type="button"
                disabled={isProcessing}
                onClick={onCreateVideo}
                className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition"
              >
                {creatingVideo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4 fill-current" />
                )}
                <span>{creatingVideo ? 'Iniciando Trabalho...' : 'Criar Vídeo Agora'}</span>
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={onRegenerateScenes}
                className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-gold-500/40 disabled:opacity-50 text-gold-300 text-xs font-extrabold flex items-center justify-center gap-2 transition"
              >
                {generatingWithAi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5" />
                )}
                <span>Regerar Apenas Plano de Cenas</span>
              </button>
            </>
          )}
        </div>

        {/* Visualizador de Prompt Recolhível (100% paridade com fluxo manual / cópia) */}
        <div className="rounded-xl bg-zinc-950/90 border border-zinc-800 overflow-hidden">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPromptOpen((v) => !v)}
              className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-300 hover:text-white transition"
            >
              {promptOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>Ver Prompt para IA ({promptTab === 'general' ? '1. Geral' : '2. Cenas'})</span>
            </button>
            <button
              type="button"
              onClick={onCopyPrompt}
              title={copiedPrompt ? 'Copiado!' : 'Copiar prompt completo'}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-bold text-gold-300 transition"
            >
              {copiedPrompt ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copiedPrompt ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
          {promptOpen && (
            <div className="border-t border-zinc-800 p-3 space-y-2.5">
              <div className="flex items-center gap-1 bg-black p-1 rounded-lg border border-zinc-800">
                <button
                  type="button"
                  onClick={() => onPromptTabChange('general')}
                  className={`flex-1 py-1 rounded-md text-[10px] font-bold transition ${
                    promptTab === 'general' ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  1. Geral
                </button>
                <button
                  type="button"
                  onClick={() => onPromptTabChange('scenes')}
                  className={`flex-1 py-1 rounded-md text-[10px] font-bold transition ${
                    promptTab === 'scenes' ? 'bg-gold-500 text-black' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  2. Cenas
                </button>
              </div>
              <div className="max-h-72 rounded-xl bg-black border border-zinc-800 p-3 overflow-y-auto">
                <RichMarkdownPrompt
                  content={promptTab === 'general' ? generalPromptPreview : scenesPromptPreview}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {editorStage === 'planned' && (
        <div className="pt-2 border-t border-zinc-800/70 flex items-center gap-1.5 text-[10px] text-emerald-300/90 shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Salve ajustes antes de iniciar o vídeo para manter a nuvem sincronizada.</span>
        </div>
      )}
    </div>
  );
}
