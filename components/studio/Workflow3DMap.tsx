'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Sparkles,
  Repeat,
  UserCheck,
  Cpu,
  X,
  Copy,
  Check,
  ArrowRight,
  Layers,
  Film,
  Mic,
  ShieldCheck,
  Music,
  Rocket,
  FileSearch,
  Building2,
  FolderOpen,
  PlayCircle,
  FlaskConical,
  Loader2,
  Wand2,
} from 'lucide-react';
import { useAuth } from '@/app/lib/AuthContext';
import { subscribeUserBrands, type UserBrandKit } from '@/lib/brands-db';

export type ProcessTrait = 'ai' | 'scalable' | 'user_interaction' | 'deterministic';

type WorkflowPhase =
  | 'FASE 0 · Pré-Trabalho & Planejamento'
  | 'FASE 1 · Direção Criativa & Modelo Efêmero'
  | 'FASE 2 · Loop Escalável por Lote/Cena'
  | 'FASE 3 · Montagem, Áudio & Entrega';

interface WorkflowStepDef {
  id: string;
  order: string;
  phase: WorkflowPhase;
  title: string;
  shortDesc: string;
  detailedSummary: string;
  inputs: string[];
  outputs: string[];
  traits: ProcessTrait[];
  scaleRule?: string;
  userActionNote?: string;
  aiPromptPreview?: string;
  testableApiStepId?: 'step-0-3-plan' | 'step-1-1-refs' | 'step-1-2-ephemeral' | 'step-2-1-enrich' | 'step-2-2-validate';
  icon: React.ComponentType<{ className?: string }>;
}

const TRAIT_META: Record<
  ProcessTrait,
  { label: string; className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  ai: {
    label: 'Inteligência Artificial',
    className: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
    icon: Sparkles,
  },
  scalable: {
    label: 'Escalável (Loop N×)',
    className: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    icon: Repeat,
  },
  user_interaction: {
    label: 'Interação do Usuário',
    className: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    icon: UserCheck,
  },
  deterministic: {
    label: 'Código Determinístico',
    className: 'bg-zinc-800 text-zinc-300 border-zinc-700',
    icon: Cpu,
  },
};

const WORKFLOW_STEPS: WorkflowStepDef[] = [
  // FASE 0 — PRÉ-TRABALHO & PLANEJAMENTO
  {
    id: 'step-0-1-brand',
    order: '0.1',
    phase: 'FASE 0 · Pré-Trabalho & Planejamento',
    title: 'Marca & Identidade (Brand Lock)',
    shortDesc: 'Paleta oficial, voz neural, pronúncia TTS e regras da marca.',
    detailedSummary:
      'Ponto de partida obrigatório da plataforma. Aqui ficam gravadas as cores oficiais da marca (que travam o Brand Palette Lock em todos os vídeos e legendas karaoke), a voz neural padrão e a pronúncia correta para o TTS.',
    inputs: ['Nome da Marca', 'Paleta Hex (Primary / Accent)', 'Pronúncia TTS & Voz'],
    outputs: ['Documento users/{uid}/brands/{brandId}'],
    traits: ['user_interaction'],
    userActionNote: 'Você cadastra e ajusta a identidade visual da marca em /brands.',
    icon: Building2,
  },
  {
    id: 'step-0-2-media',
    order: '0.2',
    phase: 'FASE 0 · Pré-Trabalho & Planejamento',
    title: 'Biblioteca de Mídia (Essenciais + Favoritos)',
    shortDesc: 'Ativos Essenciais obrigatórios em todo vídeo + Favoritos prioritários.',
    detailedSummary:
      'Em /media, você organiza imagens, vídeos, músicas e modelos 3D da marca. Itens marcados como ESSENCIAL (escudo verde) são injetados obrigatoriamente em todo planejamento e vídeo; Favoritos (estrela dourada) aparecem no topo para escolha rápida.',
    inputs: ['Uploads da Marca', 'Marcação Essencial (obrigatório) vs Favorito'],
    outputs: ['essentialAssets[]', 'favoriteAssets[]', 'Rotas públicas GCS'],
    traits: ['user_interaction'],
    userActionNote: 'Você marca a logomarca, foto-chave ou selo como Essencial para nunca faltar em nenhum vídeo.',
    icon: FolderOpen,
  },
  {
    id: 'step-0-3-plan',
    order: '0.3',
    phase: 'FASE 0 · Pré-Trabalho & Planejamento',
    title: 'Construção do Planejamento',
    shortDesc: 'Todo vídeo nasce em /create com Estilo, Estratégia, Ideia e Essenciais.',
    detailedSummary:
      'Antes de virar trabalho na fila, o vídeo ganha um Planejamento oficial (plans/{planId}). Nele você define Tema & Estilo Visual, duração, estratégia DOP e revisa os ativos Essenciais já pré-anexados — podendo gerar o planejamento manualmente ou via IA na nuvem.',
    inputs: ['Marca + Essenciais', 'Estilo Visual (27 opções)', 'Ideia / Duração'],
    outputs: ['Documento oficial plans/{planId}'],
    traits: ['user_interaction', 'ai'],
    userActionNote: 'Você revisa ou ajusta o planejamento em /create ou abre no Editor NLE (/editor).',
    testableApiStepId: 'step-0-3-plan',
    aiPromptPreview: `Gere um Planejamento Completo (title, idea, strategy, recommendedEffects, beats[]) respeitando o Estilo escolhido e alocando os ativos Essenciais obrigatórios da Marca.`,
    icon: Layers,
  },
  {
    id: 'step-0-4-init',
    order: '0.4',
    phase: 'FASE 0 · Pré-Trabalho & Planejamento',
    title: 'Inicialização → Fila de Trabalho',
    shortDesc: 'Cria job, gera Mapa Limpo de Rotas Públicas e Manifesto v5.2.',
    detailedSummary:
      'Ao clicar em Iniciar Trabalho, o servidor cria o documento em jobs/{jobId}, monta o Mapa de Rotas Públicas (sem URLs assinadas gigantes), inclui essentialAssets[] e entrega o Prompt + Manifesto v5.2 pronto para o Motor Local ou API Gemini Nuvem.',
    inputs: ['plans/{planId}', 'Modo Turbo ou Manual'],
    outputs: ['jobs/{jobId} na fila', 'Manifesto JSON v5.2 + Rotas Públicas'],
    traits: ['deterministic', 'user_interaction'],
    userActionNote: 'Você escolhe Modo Turbo ou Manual e dispara via Motor Local ou API Nuvem.',
    icon: PlayCircle,
  },

  // FASE 1 — DIREÇÃO CRIATIVA & MODELO EFÊMERO
  {
    id: 'step-1-1-refs',
    order: '1.1',
    phase: 'FASE 1 · Direção Criativa & Modelo Efêmero',
    title: 'Análise de Referências (Img/Vid)',
    shortDesc: '1 ciclo por anexo: vídeo→áudio→texto→cortes 5s; imagem→plano 1×.',
    detailedSummary:
      'Processo escalável executado 1 vez por mídia de referência enviada pelo usuário. Se VÍDEO: FFmpeg extrai áudio, IA transcreve narração + efeitos sonoros em texto e recomenda cortes úteis de 5s. Se IMAGEM: IA analisa 1x e define onde encaixar.',
    inputs: ['userReferences[] (MP4/MOV/JPG/PNG)', 'FFmpeg audio + keyframes'],
    outputs: ['references_plan.json (cortes de 5s e plano de uso)'],
    traits: ['ai', 'scalable'],
    scaleRule: 'Executa N ciclos independentes (ex.: 5 vídeos = 5 ciclos completos isolados).',
    testableApiStepId: 'step-1-1-refs',
    aiPromptPreview: `PASSO A (Vídeo): Transcreva o áudio extraído em texto com timestamps (narração + efeitos sonoros).\nPASSO B (Vídeo): Resuma como usar o vídeo no projeto e liste cortes úteis de até 5s ({ startSec, endSec, reason }).\nPASSO ÚNICO (Imagem): Analise 1x e informe em qual cena/slot [data-media-slot] encaixar.`,
    icon: FileSearch,
  },
  {
    id: 'step-1-2-ephemeral',
    order: '1.2',
    phase: 'FASE 1 · Direção Criativa & Modelo Efêmero',
    title: 'Roteiro + BGM + Modelo Efêmero',
    shortDesc: 'IA escreve narração contínua, escolhe 1 BGM e monta sequência dos 45 efeitos.',
    detailedSummary:
      'Usando o Índice Compacto dos 45 Efeitos (~2.200 tokens), a IA cria o roteiro contínuo PT-BR, seleciona 1 BGM do mapa público e monta o Modelo Efêmero em tempo de execução combinando efeitos sem repetir consecutivos.',
    inputs: ['Briefing + references_plan.json', 'Índice Compacto 45 Efeitos', 'essentialAssets[]'],
    outputs: ['ephemeral_model.json (fullNarration, bgmRoute, scenes[])'],
    traits: ['ai'],
    testableApiStepId: 'step-1-2-ephemeral',
    aiPromptPreview: `Crie narração contínua natural em PT-BR (fullNarration), escolha 1 bgmRoute do mapa público e monte o Modelo Efêmero (effectId por cena sem repetir consecutivos). Proibido procurar SFX.`,
    icon: Sparkles,
  },
  {
    id: 'step-1-3-tts',
    order: '1.3',
    phase: 'FASE 1 · Direção Criativa & Modelo Efêmero',
    title: 'Narração Contínua & Particionamento',
    shortDesc: '1 áudio TTS contínuo + timestamps palavra-a-palavra alinhando cenas.',
    detailedSummary:
      'Sintetiza toda a narração em um único áudio contínuo (cadência natural humana) com timestamps exatos de cada palavra (words[]) para a legenda karaoke e particiona scenes_queue.json no fim exato de cada frase.',
    inputs: ['fullNarration (PT-BR)', 'Voz Neural + Pronúncia TTS'],
    outputs: ['narration.mp3', 'narration_timeline.json', 'scenes_queue.json'],
    traits: ['deterministic'],
    icon: Mic,
  },
  {
    id: 'cp-1',
    order: 'CP1',
    phase: 'FASE 1 · Direção Criativa & Modelo Efêmero',
    title: 'Checkpoint 1 · Aprovação do Roteiro',
    shortDesc: 'Pausa no Modo Manual para você revisar roteiro, efeitos e trilha.',
    detailedSummary:
      'Quando o Modo Manual está ativo, o fluxo pausa exibindo o roteiro completo, BGM escolhida e mapa das cenas para sua aprovação antes da Fase 2.',
    inputs: ['Roteiro + Modelo Efêmero + Duração TTS real'],
    outputs: ['Decisão approved para liberar Fase 2'],
    traits: ['user_interaction'],
    userActionNote: 'Você revisa tudo no Visualizador de Trabalhos e clica em "Aprovar e Continuar".',
    icon: UserCheck,
  },

  // FASE 2 — LOOP ESCALÁVEL POR LOTE / CENA
  {
    id: 'step-2-1-enrich',
    order: '2.1',
    phase: 'FASE 2 · Loop Escalável por Lote/Cena',
    title: 'Enriquecimento & Slots Criativos Livres',
    shortDesc: 'IA preenche textos, estende listas (10+ itens) e cria imagem/GIF/vídeo/HTML+GSAP nos slots.',
    detailedSummary:
      'Executa em micro-lotes escaláveis de 3 cenas. A IA preenche variablesOverride respeitando maxChars, estende efeitos dinamicamente se houver muitos itens (paginação/extendedItems[]) e tem liberdade total nos Slots Criativos ([data-media-slot]): foto, GIF, vídeo, imagem IA ou código HTML+GSAP/3D animado!',
    inputs: ['Lote de 3 cenas + fala exata', 'essentialAssets[]', 'Rotas da Marca'],
    outputs: ['variablesOverride', 'extendedItems[]', 'slotAssignments (polimórficos)'],
    traits: ['ai', 'scalable'],
    scaleRule: 'Executa em micro-lotes de 3 cenas (escala para vídeos de 30s até 10+ minutos).',
    testableApiStepId: 'step-2-1-enrich',
    aiPromptPreview: `Preencha variablesOverride (maxChars), estenda o efeito se a narração listar >3 itens e preencha [data-media-slot] livremente com brandRoute:, publicSearch:, ai_image ou { type: "html_gsap", html, css, gsap }. Mantenha 100% os SFX nativos.`,
    icon: Wand2,
  },
  {
    id: 'step-2-2-validate',
    order: '2.2',
    phase: 'FASE 2 · Loop Escalável por Lote/Cena',
    title: 'Porteiro Validador & Coleta Seletiva',
    shortDesc: 'Valida maxChars, gera sceneHash e baixa só mídias da cena.',
    detailedSummary:
      'Código determinístico (0 tokens) que garante zero quebra visual: barra repetição consecutiva de efeitos, clampa textos longos, calcula sceneHash (SHA-256) e baixa apenas os arquivos usados via Storage Público ou Openverse/Wikimedia/Iconify.',
    inputs: ['scenes_queue.json enriquecido', 'publicBaseUrl'],
    outputs: ['scenes_queue.json sanitizado + sceneHash', 'media/scene_00k_*'],
    traits: ['deterministic', 'scalable'],
    scaleRule: 'Roda 1x por cena k = 1..N, reaproveitando cache quando o sceneHash não mudou.',
    testableApiStepId: 'step-2-2-validate',
    icon: ShieldCheck,
  },
  {
    id: 'step-2-3-render',
    order: '2.3',
    phase: 'FASE 2 · Loop Escalável por Lote/Cena',
    title: 'Compilação v5.2 & Render de Chunks',
    shortDesc: 'Compila Efeito + Estilo + Brand Lock + Slots Polimórficos e renderiza MP4.',
    detailedSummary:
      'Aninha todas as cenas na Timeline Mestre GSAP (100% fiel à prévia!), aplica estilo sem deformação, trava a paleta da marca (incluindo legenda karaoke), injeta fotos/vídeos/HTML+GSAP nos slots e renderiza chunks/scene_00k.mp4.',
    inputs: ['Efeito v4.2 + Estilo + Brand Lock + Mídias/HTML Slots'],
    outputs: ['chunks/scene_001.mp4 .. scene_00N.mp4', 'sfx_timeline.json'],
    traits: ['deterministic', 'scalable'],
    scaleRule: '1 chunk independente por cena (permite re-render parcial instantâneo na nuvem).',
    icon: Film,
  },
  {
    id: 'cp-2',
    order: 'CP2',
    phase: 'FASE 2 · Loop Escalável por Lote/Cena',
    title: 'Checkpoint 2 · Revisão dos Blocos',
    shortDesc: 'Pausa no Modo Manual para conferir os blocos renderizados.',
    detailedSummary:
      'No Modo Manual, apresenta o resumo dos blocos antes da concatenação final e mixagem de áudio.',
    inputs: ['Chunks renderizados + stills QA'],
    outputs: ['Aprovação final para montagem'],
    traits: ['user_interaction'],
    userActionNote: 'Você inspeciona os blocos e libera a montagem final.',
    icon: UserCheck,
  },

  // FASE 3 — MONTAGEM, ÁUDIO & ENTREGA
  {
    id: 'step-3-1-audio',
    order: '3.1',
    phase: 'FASE 3 · Montagem, Áudio & Entrega',
    title: 'Concatenação & Áudio Nativo (-14 LUFS)',
    shortDesc: 'Une chunks + SFX nativos travados + BGM obrigatória com ducking.',
    detailedSummary:
      'Concatena os chunks sem perda, aplica os SFX nativos exatos de cada efeito e mixa a narração com a trilha sonora BGM obrigatória (com fallback automático garantido) em -14 LUFS.',
    inputs: ['chunks/*.mp4', 'narration.mp3', 'sfx_timeline.json', 'bgmRoute'],
    outputs: ['master_audio.wav (-14 LUFS)', 'output.mp4'],
    traits: ['deterministic'],
    icon: Music,
  },
  {
    id: 'step-3-2-deliver',
    order: '3.2',
    phase: 'FASE 3 · Montagem, Áudio & Entrega',
    title: 'Thumbnail, Entrega & Editor NLE',
    shortDesc: 'Gera capa, sobe MP4, registra tokens/tempo e libera ajuste no /editor.',
    detailedSummary:
      'Gera thumbnail.jpg no estilo do vídeo, faz upload para o Storage e entrega no painel com tempo total, modelo usado, tokens consumidos e acesso ao Editor Profissional NLE.',
    inputs: ['output.mp4', 'thumbnail.jpg'],
    outputs: ['Vídeo entregue em /videos e /engine/[jobId]'],
    traits: ['deterministic'],
    icon: Rocket,
  },
];

const PHASES_ORDER: WorkflowPhase[] = [
  'FASE 0 · Pré-Trabalho & Planejamento',
  'FASE 1 · Direção Criativa & Modelo Efêmero',
  'FASE 2 · Loop Escalável por Lote/Cena',
  'FASE 3 · Montagem, Áudio & Entrega',
];

export default function Workflow3DMap() {
  const { user } = useAuth();
  const [brands, setBrands] = useState<UserBrandKit[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>('');

  const [selectedStep, setSelectedStep] = useState<WorkflowStepDef | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Interactive Step-by-Step Lab State
  const [labIdea, setLabIdea] = useState('Mostrar como a IA transforma uma ideia simples em vídeo profissional em minutos');
  const [labStyleId, setLabStyleId] = useState('neon-line');
  const [labDuration, setLabDuration] = useState(30);
  const [labRefKind, setLabRefKind] = useState<'video' | 'image'>('video');
  const [labRefNotes, setLabRefNotes] = useState('[00:01] Clique rápido no app; [00:02-00:06] Voz: "Veja o painel funcionando na hora!"');
  const [labCustomPrompt, setLabCustomPrompt] = useState('');
  const [labRunning, setLabRunning] = useState(false);
  const [labError, setLabError] = useState<string | null>(null);
  const [stepResults, setStepResults] = useState<Record<string, any>>({});

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeUserBrands(user.uid, (list) => {
      setBrands(list);
      setSelectedBrandId((prev) => (list.length > 0 && !list.some((b) => b.id === prev) ? list[0].id : prev));
    });
    return () => unsub();
  }, [user?.uid]);

  const activeBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) || brands[0] || null,
    [brands, selectedBrandId]
  );

  const handleOpenStep = (st: WorkflowStepDef) => {
    setCopiedPrompt(false);
    setLabError(null);
    setLabCustomPrompt(st.aiPromptPreview || '');
    setSelectedStep(st);
  };

  const handleCopyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1600);
  };

  const handleRunStepTest = async () => {
    if (!selectedStep?.testableApiStepId) return;
    setLabRunning(true);
    setLabError(null);
    try {
      const step12Out = stepResults['step-1-2-ephemeral']?.output;
      const step21Out = stepResults['step-2-1-enrich']?.output;
      const step11Out = stepResults['step-1-1-refs']?.output;

      const scenesForEnrich = Array.isArray(step12Out?.scenes) ? step12Out.scenes.slice(0, 3) : undefined;
      const scenesForValidate = (() => {
        const base = Array.isArray(step12Out?.scenes) ? step12Out.scenes : [];
        const enr = Array.isArray(step21Out?.enriched) ? step21Out.enriched : [];
        if (base.length === 0) {
          return [
            { sceneIndex: 1, effectId: 'cover-star', variablesOverride: { headline: 'Título de Exemplo Muito Grande Que Ultrapassa Limite' } },
            { sceneIndex: 2, effectId: 'cover-star', variablesOverride: { headline: 'Cena 2 Repetida' } },
          ];
        }
        return base.map((sc: any, i: number) => ({
          ...sc,
          ...(enr[i] || {}),
        }));
      })();

      const payload: Record<string, unknown> = {
        stepId: selectedStep.testableApiStepId,
        brandName: activeBrand?.name || 'Marca Demo',
        ttsPronunciation: activeBrand?.ttsPronunciation || activeBrand?.name || 'Marca Demo',
        styleId: labStyleId,
        durationSec: labDuration,
        idea: labIdea,
        essentialAssets: (activeBrand?.essentialAssets || []).map((e) => ({
          filename: e.filename,
          fileType: e.fileType,
          path: e.relative_path || e.storage_path || e.filename,
          usageDescription: e.usageDescription,
        })),
        brandAssetRoutes: (activeBrand?.favoriteAssets || []).map((f) => f.relative_path || f.filename),
        referenceKind: labRefKind,
        rawNotesOrTranscript: labRefNotes,
        referencesPlan: step11Out ? [step11Out] : [],
        scenesBatch: scenesForEnrich,
        scenes: scenesForValidate,
        customPrompt:
          labCustomPrompt && labCustomPrompt !== selectedStep.aiPromptPreview ? labCustomPrompt : undefined,
      };

      const res = await fetch('/api/studio/cloud-ai/step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setLabError(data?.error || `Erro HTTP ${res.status}`);
      } else {
        setStepResults((prev) => ({ ...prev, [selectedStep.testableApiStepId!]: data }));
      }
    } catch (err: unknown) {
      setLabError(err instanceof Error ? err.message : 'Falha de rede ao executar etapa');
    } finally {
      setLabRunning(false);
    }
  };

  const activeResult = selectedStep?.testableApiStepId
    ? stepResults[selectedStep.testableApiStepId]
    : null;

  const drawerNode = selectedStep && (
    <div
      className="fixed inset-0 !m-0 z-[100] bg-black/80 backdrop-blur-sm flex justify-end"
      onClick={() => setSelectedStep(null)}
    >
      <div
        className="w-full max-w-2xl h-full bg-[#09090b] border-l border-zinc-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Drawer */}
        <div className="p-5 sm:p-6 border-b border-zinc-800 flex items-start justify-between gap-4 bg-[#0d0d11]">
          <div className="space-y-2">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-gold-400">
              {selectedStep.phase} · Etapa {selectedStep.order}
            </span>
            <h3 className="text-xl font-black text-white">{selectedStep.title}</h3>
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {selectedStep.traits.map((tr) => {
                const meta = TRAIT_META[tr];
                const TIcon = meta.icon;
                return (
                  <span
                    key={tr}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold ${meta.className}`}
                  >
                    <TIcon className="w-3 h-3" />
                    {meta.label}
                  </span>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedStep(null)}
            className="p-2 rounded-xl bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Drawer */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          <div className="space-y-1.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-zinc-400">
              Resumo Detalhado do Processo
            </h4>
            <p className="text-sm text-zinc-200 leading-relaxed">{selectedStep.detailedSummary}</p>
          </div>

          {selectedStep.scaleRule && (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-300">
                <Repeat className="w-3.5 h-3.5" />
                <span>Processo Escalável (Múltiplas Execuções em Loop)</span>
              </div>
              <p className="text-xs text-emerald-100/90 leading-relaxed">{selectedStep.scaleRule}</p>
            </div>
          )}

          {selectedStep.userActionNote && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                <UserCheck className="w-3.5 h-3.5" />
                <span>Interação / Análise / Aprovação do Usuário</span>
              </div>
              <p className="text-xs text-amber-100/90 leading-relaxed">{selectedStep.userActionNote}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">Entradas</span>
              <ul className="space-y-1.5">
                {selectedStep.inputs.map((inp) => (
                  <li key={inp} className="text-xs text-zinc-200 flex items-start gap-1.5">
                    <ArrowRight className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                    <span>{inp}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">Saídas</span>
              <ul className="space-y-1.5">
                {selectedStep.outputs.map((out) => (
                  <li key={out} className="text-xs text-zinc-200 flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{out}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Laboratório Interativo Etapa-por-Etapa (API Gemini Online + Porteiro 0 Tokens) */}
          {selectedStep.testableApiStepId && (
            <div className="p-4 rounded-2xl bg-[#0b0d14] border border-violet-500/40 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-violet-300">
                  <FlaskConical className="w-4 h-4 text-gold-400" />
                  <span>Laboratório Interativo — Testar Etapa Online</span>
                </div>
                {activeBrand && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-300">
                    {(activeBrand.essentialAssets || []).length} Essenciais auto-injetados
                  </span>
                )}
              </div>

              {/* Inputs rápidos */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">Marca</label>
                  <select
                    value={selectedBrandId}
                    onChange={(e) => setSelectedBrandId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white"
                  >
                    {brands.length === 0 && <option value="">Marca Demo</option>}
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">Estilo Visual</label>
                  <input
                    value={labStyleId}
                    onChange={(e) => setLabStyleId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">Duração (s)</label>
                  <input
                    type="number"
                    value={labDuration}
                    onChange={(e) => setLabDuration(Number(e.target.value) || 30)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white font-mono"
                  />
                </div>
              </div>

              {selectedStep.testableApiStepId === 'step-1-1-refs' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-zinc-400 block mb-1">Tipo Anexo</label>
                    <select
                      value={labRefKind}
                      onChange={(e) => setLabRefKind(e.target.value === 'image' ? 'image' : 'video')}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white"
                    >
                      <option value="video">Vídeo (MP4)</option>
                      <option value="image">Imagem (JPG/PNG)</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-[10px] font-bold text-zinc-400 block mb-1">
                      Transcrição / Descrição da Referência
                    </label>
                    <input
                      value={labRefNotes}
                      onChange={(e) => setLabRefNotes(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white"
                    />
                  </div>
                </div>
              ) : (
                <div className="text-xs">
                  <label className="text-[10px] font-bold text-zinc-400 block mb-1">Ideia / Objetivo do Vídeo</label>
                  <input
                    value={labIdea}
                    onChange={(e) => setLabIdea(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white"
                  />
                </div>
              )}

              {selectedStep.aiPromptPreview && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-violet-300">
                      Prompt da Etapa (Editável para Teste)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(labCustomPrompt)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[10px] font-bold text-zinc-200"
                    >
                      {copiedPrompt ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedPrompt ? 'Copiado!' : 'Copiar'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={labCustomPrompt}
                    onChange={(e) => setLabCustomPrompt(e.target.value)}
                    className="w-full p-3 rounded-xl bg-[#050508] border border-zinc-800 text-xs text-zinc-200 font-mono leading-relaxed focus:outline-none focus:border-violet-400"
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-zinc-400">
                  {selectedStep.testableApiStepId === 'step-2-2-validate'
                    ? 'Usa a saída da Etapa 1.2/2.1 automaticamente.'
                    : 'Usa a chave GEMINI_API_KEY online no servidor.'}
                </span>
                <button
                  type="button"
                  onClick={handleRunStepTest}
                  disabled={labRunning}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white text-xs font-black disabled:opacity-50"
                >
                  {labRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>
                    {labRunning
                      ? 'Executando...'
                      : selectedStep.testableApiStepId === 'step-2-2-validate'
                        ? 'Validar Agora (0 Tokens)'
                        : 'Executar Etapa com Gemini API'}
                  </span>
                </button>
              </div>

              {labError && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200">
                  {labError}
                </div>
              )}

              {activeResult && (
                <div className="space-y-2 pt-2 border-t border-zinc-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
                    <span className="text-emerald-300 font-bold">
                      ✓ {activeResult.modelUsed} · {(activeResult.durationMs / 1000).toFixed(2)}s
                    </span>
                    <span className="text-zinc-400">
                      Tokens: {activeResult.tokensUsed} (in {activeResult.inputTokens} / out {activeResult.outputTokens})
                    </span>
                  </div>
                  <pre className="p-3 rounded-xl bg-[#050508] border border-emerald-500/30 text-[11px] text-emerald-100 font-mono overflow-x-auto max-h-64">
                    {JSON.stringify(activeResult.output, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          {!selectedStep.testableApiStepId && selectedStep.aiPromptPreview && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-violet-300">
                  Prompt da Etapa
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyText(selectedStep.aiPromptPreview!)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-bold text-zinc-200"
                >
                  {copiedPrompt ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedPrompt ? 'Copiado!' : 'Copiar'}</span>
                </button>
              </div>
              <pre className="p-4 rounded-2xl bg-[#050508] border border-violet-500/30 text-xs text-zinc-200 whitespace-pre-wrap font-mono leading-relaxed">
                {selectedStep.aiPromptPreview}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-6 rounded-3xl bg-[#0a0a0a] border border-zinc-800 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300 text-[10px] font-black uppercase tracking-wider mb-1.5">
            <Sparkles className="w-3 h-3" />
            <span>Arquitetura v5.2 · Pré-Trabalho → API Nuvem / Motor Local</span>
          </div>
          <h2 className="text-lg font-black text-white">
            Mapa Completo do Fluxo + Laboratório de Testes por Etapa
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Clique em qualquer processo para ver detalhes, copiar o prompt ou testar a etapa individualmente com a API Gemini.
          </p>
        </div>

        {/* Legenda dos 4 tipos de processo */}
        <div className="flex flex-wrap gap-1.5">
          {(['ai', 'scalable', 'user_interaction', 'deterministic'] as ProcessTrait[]).map((t) => {
            const m = TRAIT_META[t];
            const Icon = m.icon;
            return (
              <span
                key={t}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold ${m.className}`}
              >
                <Icon className="w-3 h-3" />
                {m.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* Fases 0, 1, 2 e 3 separadas visualmente */}
      <div className="space-y-5">
        {PHASES_ORDER.map((phase) => {
          const items = WORKFLOW_STEPS.filter((s) => s.phase === phase);
          return (
            <div key={phase} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-gold-400">
                  {phase}
                </span>
                <div className="h-px flex-1 bg-zinc-800/80" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {items.map((st) => {
                  const Icon = st.icon;
                  const isUser = st.traits.includes('user_interaction');
                  const isAi = st.traits.includes('ai');
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => handleOpenStep(st)}
                      className={`text-left p-4 rounded-2xl border transition-all group flex flex-col justify-between gap-3 ${
                        isUser && !isAi
                          ? 'bg-amber-950/15 border-amber-500/35 hover:border-amber-400'
                          : isAi
                            ? 'bg-violet-950/15 border-violet-500/35 hover:border-violet-400'
                            : 'bg-zinc-950 border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-[10px] font-mono font-black text-gold-400">
                              {st.order}
                            </span>
                            {st.testableApiStepId && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[8px] font-black text-emerald-300 uppercase">
                                Testar
                              </span>
                            )}
                          </div>
                          <Icon className="w-4 h-4 text-zinc-400 group-hover:text-white transition-colors" />
                        </div>
                        <div className="text-xs font-black text-white leading-snug">{st.title}</div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-2">{st.shortDesc}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 pt-1">
                        {st.traits.map((tr) => {
                          const meta = TRAIT_META[tr];
                          const TIcon = meta.icon;
                          return (
                            <span
                              key={tr}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[9px] font-bold ${meta.className}`}
                            >
                              <TIcon className="w-2.5 h-2.5" />
                              {meta.label}
                            </span>
                          );
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {typeof document !== 'undefined' && drawerNode ? createPortal(drawerNode, document.body) : null}
    </div>
  );
}
