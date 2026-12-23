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
  | 'FASE 1 · Voz, Trilha Sonora & Modelo Temporário'
  | 'FASE 2 · Agentes por Cena & Renderização'
  | 'FASE 3 · Polish, Aprovação Final & Entrega';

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
  testableApiStepId?:
    | 'step-0-3-plan'
    | 'step-1-2-ephemeral'
    | 'step-2-0-custom-assets'
    | 'step-2-1-enrich'
    | 'step-2-2-validate'
    | 'step-3-0-polish';
  icon: React.ComponentType<{ className?: string }>;
}

const TRAIT_META: Record<
  ProcessTrait,
  { label: string; className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  ai: {
    label: 'IA',
    className: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
    icon: Sparkles,
  },
  scalable: {
    label: 'Agente',
    className: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    icon: Repeat,
  },
  user_interaction: {
    label: 'Interação do Usuário',
    className: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    icon: UserCheck,
  },
  deterministic: {
    label: 'Sistema',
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
    shortDesc: 'Gera narração completa primeiro e monta Cenas com catálogo completo + 1 Estilo único.',
    detailedSummary:
      'Antes de virar trabalho na fila, a IA gera primeiro o texto completo da narração (sem cortes) e, guiada por ele, estrutura a lista de cenas (durações livres) usando o catálogo completo de Efeitos, Estilos, Personagens, Ambientes, Objetos, Sons e Assets da Marca (prioridade: 1º Essencial → 2º Favorito → 3º IA).',
    inputs: ['Marca (Essenciais + Favoritos)', 'Catálogo Completo de Assets', 'Ideia / Duração'],
    outputs: ['Documento oficial plans/{planId} (1 styleId único + scenes[])'],
    traits: ['user_interaction', 'ai'],
    userActionNote: 'Você revisa ou ajusta o planejamento em /create ou abre no Editor NLE (/editor).',
    testableApiStepId: 'step-0-3-plan',
    aiPromptPreview: `Gere primeiro a narração completa (sem cortes) e depois estruture scenes[] mapeando Efeito, Personagens, Ambiente, Objetos e Sons por cena. Escolha APENAS 1 styleId para o vídeo todo. Prioridade: 1º Essencial → 2º Favorito → 3º IA. Pode sugerir até 3 opções por categoria.`,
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

  // FASE 1 — VOZ, TRILHA SONORA & MODELO TEMPORÁRIO
  {
    id: 'step-1-3-tts',
    order: '2',
    phase: 'FASE 1 · Voz, Trilha Sonora & Modelo Temporário',
    title: 'Síntese de Voz + Tempos Reais',
    shortDesc: 'Sintetiza a narração já pronta do Planejamento em áudio contínuo e marca o tempo de cada palavra.',
    detailedSummary:
      'Transforma a narração contínua já aprovada no Planejamento em um único áudio na nuvem sem cortes, extrai os tempos exatos de cada palavra e crava início e duração de cada cena comandados pela fala.',
    inputs: ['Texto integral da narração do Planejamento', 'Voz Neural da Marca'],
    outputs: ['Áudio único da voz na nuvem', 'Início e duração exatos de cada cena'],
    traits: ['deterministic'],
    icon: Mic,
  },
  {
    id: 'step-1-2-ephemeral',
    order: '3',
    phase: 'FASE 1 · Voz, Trilha Sonora & Modelo Temporário',
    title: 'Trilha Sonora + Modelo Temporário',
    shortDesc: 'Escolhe a trilha sonora de fundo e monta o modelo temporário com as cenas e o estilo único.',
    detailedSummary:
      'Sem reescrever a narração: pega as cenas cronometradas e o estilo único do Planejamento, escolhe a trilha sonora coerente e monta o Modelo Temporário só para este vídeo.',
    inputs: ['Cenas com tempos reais', 'Estilo único do vídeo', 'Opção de trilha sonora'],
    outputs: ['Modelo temporário montado', 'Trilha sonora escolhida'],
    traits: ['ai'],
    testableApiStepId: 'step-1-2-ephemeral',
    aiPromptPreview: `Usando a narração e as cenas já aprovadas no Planejamento, escolha 1 trilha sonora coerente e monte o Modelo Temporário em tempo de execução.`,
    icon: Sparkles,
  },
  {
    id: 'cp-1',
    order: '4',
    phase: 'FASE 1 · Voz, Trilha Sonora & Modelo Temporário',
    title: 'Checkpoint 1 · Aprovação Sonora',
    shortDesc: 'Você aprova voz, sotaque, tempos das cenas e trilha sonora antes da geração visual.',
    detailedSummary:
      'Pausa dedicada à aprovação da parte sonora: você ouve a voz, confere sotaque, tempos das cenas e trilha sonora (sem efeitos sonoros ainda) antes de liberar os agentes visuais.',
    inputs: ['Áudio da narração', 'Tempos das cenas', 'Trilha sonora'],
    outputs: ['Aprovação sonora para iniciar geração visual'],
    traits: ['user_interaction'],
    userActionNote: 'Você confere voz, tempos e trilha sonora e clica em "Aprovar e Continuar".',
    icon: UserCheck,
  },

  // FASE 2 — AGENTES POR CENA & RENDERIZAÇÃO
  {
    id: 'step-2-0-custom-assets',
    order: '5',
    phase: 'FASE 2 · Agentes por Cena & Renderização',
    title: 'Geração de Ativos Novos',
    shortDesc: 'Cria elementos reutilizáveis inéditos com IA apenas para sugestões novas aprovadas.',
    detailedSummary:
      'Executa apenas quando você aprovou sugestões de criação nova no Planejamento (efeito, objeto, ambiente, personagem ou som), gerando peças inéditas reutilizáveis prontas para as cenas.',
    inputs: ['Sugestões de criação nova aprovadas no Planejamento'],
    outputs: ['Ativos reutilizáveis inéditos salvos na nuvem'],
    traits: ['ai', 'scalable'],
    scaleRule: '1 agente paralelo por ativo novo aprovado.',
    testableApiStepId: 'step-2-0-custom-assets',
    aiPromptPreview: `Gere especificações completas e reutilizáveis para cada ativo novo aprovado pelo usuário no planejamento, respeitando o estilo único e a paleta da marca.`,
    icon: FileSearch,
  },
  {
    id: 'step-2-1-enrich',
    order: '6',
    phase: 'FASE 2 · Agentes por Cena & Renderização',
    title: 'Enriquecimento & Preenchimento dos Espaços',
    shortDesc: 'Preenche textos finais, trava cores da marca e encaixa fotos e vídeos em cada espaço.',
    detailedSummary:
      'Agentes paralelos preenchem os espaços de cada cena com textos finais, travam a paleta oficial da marca e encaixam imagens, vídeos ou animações nos espaços de mídia.',
    inputs: ['Cena individual + efeito', 'Paleta oficial da marca', 'Referências aprovadas'],
    outputs: ['Textos finais preenchidos', 'Mídias encaixadas em cada espaço'],
    traits: ['ai', 'scalable'],
    scaleRule: '1 agente por lote de cenas em paralelo.',
    testableApiStepId: 'step-2-1-enrich',
    aiPromptPreview: `Preencha os textos finais de cada cena e encaixe as mídias nos espaços correspondentes respeitando a paleta da marca e mantendo os efeitos sonoros nativos.`,
    icon: Wand2,
  },
  {
    id: 'step-2-2-validate',
    order: '7',
    phase: 'FASE 2 · Agentes por Cena & Renderização',
    title: 'Validação & Coleta Seletiva',
    shortDesc: 'Confere textos, cores e mídias e coleta somente os arquivos necessários de cada cena.',
    detailedSummary:
      'Funciona como um porteiro por cena: valida se textos, cores e links na nuvem estão íntegros e separa apenas os arquivos que aquela cena vai usar.',
    inputs: ['Pacote completo de cada cena'],
    outputs: ['Cena validada pronta para renderização'],
    traits: ['deterministic', 'scalable'],
    scaleRule: '1 agente por cena, reaproveitando cache quando nada mudou.',
    testableApiStepId: 'step-2-2-validate',
    icon: ShieldCheck,
  },
  {
    id: 'step-2-3-render',
    order: '8',
    phase: 'FASE 2 · Agentes por Cena & Renderização',
    title: 'Compilação & Renderização dos Blocos',
    shortDesc: 'Monta o palco de cada cena e renderiza quadro a quadro em segundo plano na nuvem.',
    detailedSummary:
      'Renderiza em paralelo cada fatia de tempo da timeline com ambiente, personagem, objetos, imagens, efeitos e legendas sincronizadas à voz, salvando cada bloco na nuvem.',
    inputs: ['Pacote validado da cena', 'Áudio da narração'],
    outputs: ['Blocos de vídeo renderizados por cena'],
    traits: ['deterministic', 'scalable'],
    scaleRule: '1 bloco paralelo por cena (permite refazer só 1 cena se precisar).',
    icon: Film,
  },

  // FASE 3 — POLISH, APROVAÇÃO FINAL & ENTREGA
  {
    id: 'step-3-0-polish',
    order: '9',
    phase: 'FASE 3 · Polish, Aprovação Final & Entrega',
    title: 'Check-up Final & Polish com IA',
    shortDesc: 'Aplica transições entre cenas, micro-interações de impacto e reforço de efeitos sonoros.',
    detailedSummary:
      'Roda antes do Checkpoint 2: a IA analisa o vídeo completo de ponta a ponta e define transições ideais entre cenas, micro-interações de câmera/impacto e reforços de efeitos sonoros.',
    inputs: ['Blocos renderizados', 'Narração e pontos de virada'],
    outputs: ['Transições aplicadas', 'Impactos visuais e sonoros sincronizados'],
    traits: ['ai'],
    testableApiStepId: 'step-3-0-polish',
    aiPromptPreview: `Analise o vídeo completo e defina transições entre cenas, micro-interações de câmera/impacto e reforços de efeitos sonoros nas viradas.`,
    icon: Sparkles,
  },
  {
    id: 'cp-2',
    order: '10',
    phase: 'FASE 3 · Polish, Aprovação Final & Entrega',
    title: 'Checkpoint 2 · Prévia Final Visual + Auditiva',
    shortDesc: 'Você revisa a prévia final já com transições, voz, trilha sonora e efeitos sonoros.',
    detailedSummary:
      'Revisão completa antes da entrega final: você assiste à prévia juntando toda a parte visual (já com transições e impactos) e toda a parte sonora, incluindo os efeitos sonoros.',
    inputs: ['Blocos com transições e polish', 'Voz + Trilha Sonora + Efeitos Sonoros'],
    outputs: ['Aprovação final para mixagem e entrega'],
    traits: ['user_interaction'],
    userActionNote: 'Você assiste à prévia final completa e aprova para entrega.',
    icon: UserCheck,
  },
  {
    id: 'step-3-2-deliver',
    order: '11',
    phase: 'FASE 3 · Polish, Aprovação Final & Entrega',
    title: 'Mixagem Final, Capa & Entrega',
    shortDesc: 'Une todos os blocos com as transições, ajusta a trilha abaixo da voz e entrega no painel.',
    detailedSummary:
      'Une todas as fatias de vídeo com as transições, baixa o volume da trilha sonora durante a fala, gera a capa e publica o vídeo pronto no painel e no Editor.',
    inputs: ['Blocos renderizados', 'Transições + Voz + Trilha Sonora + Efeitos Sonoros'],
    outputs: ['Vídeo final publicado no painel e liberado no Editor'],
    traits: ['deterministic'],
    icon: Rocket,
  },
];

const PHASES_ORDER: WorkflowPhase[] = [
  'FASE 0 · Pré-Trabalho & Planejamento',
  'FASE 1 · Voz, Trilha Sonora & Modelo Temporário',
  'FASE 2 · Agentes por Cena & Renderização',
  'FASE 3 · Polish, Aprovação Final & Entrega',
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
      const step03Out = stepResults['step-0-3-plan']?.output;
      const step12Out = stepResults['step-1-2-ephemeral']?.output;
      const step21Out = stepResults['step-2-1-enrich']?.output;

      const plannedScenes = Array.isArray(step03Out?.scenes)
        ? step03Out.scenes
        : Array.isArray(step12Out?.scenes)
          ? step12Out.scenes
          : [];
      const scenesForEnrich = plannedScenes.length > 0 ? plannedScenes.slice(0, 3) : undefined;
      const scenesForValidate = (() => {
        const base = plannedScenes;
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
        fullNarration: typeof step03Out?.fullNarration === 'string' ? step03Out.fullNarration : '',
        approvedCustomOptions: step03Out?.customOptions ? [step03Out.customOptions] : [],
        essentialAssets: (activeBrand?.essentialAssets || []).map((e) => ({
          filename: e.filename,
          fileType: e.fileType,
          path: e.relative_path || e.storage_path || e.filename,
          usageDescription: e.usageDescription,
        })),
        brandAssetRoutes: (activeBrand?.favoriteAssets || []).map((f) => f.relative_path || f.filename),
        referenceKind: labRefKind,
        rawNotesOrTranscript: labRefNotes,
        referencesPlan: [],
        scenesBatch: scenesForEnrich,
        scenes: scenesForValidate,
        customPrompt:
          labCustomPrompt && labCustomPrompt !== selectedStep.aiPromptPreview ? labCustomPrompt : undefined,
      };

      const stepMap: Record<string, string> = {
        'step-0-3-plan': 'step_1_init',
        'step-1-1-refs': 'step_5_assets',
        'step-1-2-ephemeral': 'step_3_temp_model',
        'step-2-1-enrich': 'step_6_enrich',
        'step-2-2-validate': 'step_7_validate',
      };
      const mappedStepCode = stepMap[String(selectedStep.testableApiStepId || '')] || 'step_1_init';
      const res = await fetch(`/api/studio/microjobs/${encodeURIComponent(mappedStepCode)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          input: payload,
        }),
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

              <div className="text-xs">
                <label className="text-[10px] font-bold text-zinc-400 block mb-1">Ideia / Objetivo do Vídeo</label>
                <input
                  value={labIdea}
                  onChange={(e) => setLabIdea(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-white"
                />
              </div>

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
