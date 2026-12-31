'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Braces,
  Check,
  ChevronDown,
  Columns2,
  Copy,
  Database,
  FileCode2,
  Gauge,
  Layers,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import type {
  PromptKindMeta,
  PromptTemplateOverride,
  UniversalPromptKind,
} from '@/lib/prompts/universal-prompt-engine';
import {
  PROMPT_RESPONSE_SCHEMAS,
  PROMPT_SCHEMA_TOPICS_META,
  SCHEMA_VAR_TO_KIND,
  type CompiledPromptMetadata,
  type PromptDensity,
} from '@/types/prompt-schemas';
import { SPECIALIST_AGENTS_REGISTRY } from '@/lib/agents/specialists-registry';
import RichMarkdownPrompt from '@/components/ui/RichMarkdownPrompt';

function findOwnerSpecialistForPrompt(kind: UniversalPromptKind) {
  return SPECIALIST_AGENTS_REGISTRY.find((a) => a.promptKinds.includes(kind)) || null;
}

interface PromptEntry extends PromptKindMeta {
  defaultTopicContents: Record<string, string>;
  defaultCompactTopicContents?: Record<string, string>;
  override: PromptTemplateOverride | null;
}

interface TopicEntry {
  id: string;
  label: string;
  section?: string;
  description?: string;
  content?: string;
  compactContent?: string;
  isCustom?: boolean;
  updatedAtIso?: string;
}

interface SkillEntry {
  id: string;
  label: string;
  style: string;
  desc: string;
  content: string;
  compactContent?: string;
  defaultLabel: string;
  defaultStyle: string;
  defaultDesc: string;
  defaultContent: string;
  defaultCompactContent?: string;
  isCustomized: boolean;
  updatedAtIso?: string;
}

function estimateTokensLocal(text?: string | null): number {
  return Math.ceil((text || '').length / 4);
}

function getTokenHealth(tokens: number): {
  label: 'Ótimo' | 'Moderado' | 'Pesado';
  badgeClass: string;
  isHeavy: boolean;
} {
  if (tokens <= 500) {
    return {
      label: 'Ótimo',
      badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
      isHeavy: false,
    };
  }
  if (tokens <= 800) {
    return {
      label: 'Moderado',
      badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
      isHeavy: false,
    };
  }
  return {
    label: 'Pesado',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/35',
    isHeavy: true,
  };
}

const VARIABLE_REGEX = /(\{\{[A-Z0-9_]+\}\})/g;

const TOPIC_SECTIONS: Array<{ title: string; ids: string[] }> = [
  {
    title: 'Sessão 1 · Contexto, Identidade & Narrativa',
    ids: ['brand_identity', 'approved_planning', 'narration_first'],
  },
  {
    title: 'Sessão 2 · Catálogos Cloud (2D/2.5D & Áudio)',
    ids: [
      'video_models',
      'effects',
      'styles',
      'worlds',
      'characters',
      'objects',
      'animated_texts',
      'transitions',
      'sound_design',
      'sound_design_bgm',
      'sound_design_sfx',
    ],
  },
  {
    title: 'Sessão 3 · Referências, Mídias & Geração IA',
    ids: ['reference_analysis', 'external_media', 'ondemand_assets'],
  },
  {
    title: 'Sessão 4 · Execução, Scripts, Telemetria & Fila',
    ids: ['bootstrap_setup'],
  },
  {
    title: 'Sessão 5 · Contratos de Retorno (Schemas JSON por Objeto)',
    ids: Object.values(PROMPT_SCHEMA_TOPICS_META).map((s) => s.topicId),
  },
];

const PLATFORM_VARIABLES: Array<{
  varName: string;
  label: string;
  desc: string;
  defaultTopicId?: string;
}> = [
  {
    varName: '{{PLANNING_DOCUMENT}}',
    label: 'Documento do Planejamento Aprovado',
    desc: 'Injeta 100% do documento JSON do planejamento aprovado (briefing, marca, estilo, narração e copy social).',
    defaultTopicId: 'approved_planning',
  },
  {
    varName: '{{PLANNED_SCENES}}',
    label: 'Cenas Planejadas',
    desc: 'Injeta a lista completa das cenas geradas na Etapa 2 com falas, efeitos, objetos e transições.',
    defaultTopicId: 'approved_planning',
  },
  {
    varName: '{{CLOUD_MODELS}}',
    label: 'Catálogo Vivo de Modelos de Vídeo',
    desc: 'Injeta todos os Modelos de Vídeo ativos salvos no Firestore.',
    defaultTopicId: 'video_models',
  },
  {
    varName: '{{CLOUD_EFFECTS}}',
    label: 'Catálogo Vivo de Efeitos Visuais',
    desc: 'Injeta todos os Efeitos Visuais atômicos (palco 360×640) ativos na nuvem.',
    defaultTopicId: 'effects',
  },
  {
    varName: '{{CLOUD_STYLES}}',
    label: 'Catálogo Vivo de Temas & Estilos',
    desc: 'Injeta os Temas & Estilos estruturais 2D/2.5D ativos no Firestore.',
    defaultTopicId: 'styles',
  },
  {
    varName: '{{CLOUD_WORLDS}}',
    label: 'Catálogo Vivo de Ambientes 2D/2.5D',
    desc: 'Injeta os Ambientes e cenários com Pipeline de 8 Camadas ativos na nuvem.',
    defaultTopicId: 'worlds',
  },
  {
    varName: '{{CLOUD_CHARACTERS}}',
    label: 'Catálogo Vivo de Personagens 2D',
    desc: 'Injeta os Personagens 2D com rig, visemas e modo dual-color ativos na nuvem.',
    defaultTopicId: 'characters',
  },
  {
    varName: '{{CLOUD_OBJECTS}}',
    label: 'Catálogo Vivo de Objetos 2D',
    desc: 'Injeta os Objetos/Props 2D SVG ativos disponíveis para acoplar às cenas.',
    defaultTopicId: 'objects',
  },
  {
    varName: '{{CLOUD_TEXTS}}',
    label: 'Catálogo Vivo de Textos Animados',
    desc: 'Injeta os presets de Textos Animados e os 10 temas oficiais de legenda.',
    defaultTopicId: 'animated_texts',
  },
  {
    varName: '{{CLOUD_TRANSITIONS}}',
    label: 'Transições Cinematográficas Nativas',
    desc: 'Injeta a tabela das 16 transições nativas com curvas de easing e durações.',
    defaultTopicId: 'transitions',
  },
  {
    varName: '{{CLOUD_AUDIO}}',
    label: 'Trilhas Sonoras & SFX (Cloud)',
    desc: 'Injeta os áudios favoritos da marca ou o catálogo global de BGM e SFX do Storage.',
    defaultTopicId: 'sound_design',
  },
  {
    varName: '{{CLOUD_AUDIO_BGM}}',
    label: 'Catálogo de Trilhas Sonoras (BGM)',
    desc: 'Injeta exclusivamente as trilhas sonoras musicais (BGM) ativas no Storage.',
    defaultTopicId: 'sound_design_bgm',
  },
  {
    varName: '{{CLOUD_AUDIO_SFX}}',
    label: 'Catálogo de Efeitos Sonoros (SFX)',
    desc: 'Injeta exclusivamente os efeitos sonoros (SFX) ativos no Storage.',
    defaultTopicId: 'sound_design_sfx',
  },
  {
    varName: '{{CLOUD_REFERENCE}}',
    label: 'Análise de Referência Visual',
    desc: 'Injeta as notas e decupagem técnica do vídeo/imagem de referência enviado pelo usuário.',
    defaultTopicId: 'reference_analysis',
  },
  {
    varName: '{{CLOUD_BRAND_MEDIA}}',
    label: 'Mídias Privadas da Marca & Busca CC0',
    desc: 'Injeta a lista de ativos privados da marca (fotos, vídeos, prints) e regras de busca pública.',
    defaultTopicId: 'external_media',
  },
  {
    varName: '{{CONCEITO_IA}}',
    label: 'Conceito Planejado pela IA',
    desc: 'Injeta o conceito visual específico planejado pela IA para o ambiente, personagem, objeto, imagem ou vídeo.',
    defaultTopicId: 'ondemand_assets',
  },
  {
    varName: '{{ESTILO_CONCEITUAL}}',
    label: 'Direção Estética Conceitual do Estilo',
    desc: 'Injeta a descrição conceitual completa do estilo visual selecionado (iluminação, texturas e acabamento).',
    defaultTopicId: 'ondemand_assets',
  },
  {
    varName: '{{PALETA_MARCA}}',
    label: 'Paleta Real da Marca Ativa',
    desc: 'Injeta a paleta oficial real da marca (cores em nomes descritivos e/ou hexadecimais).',
    defaultTopicId: 'brand_identity',
  },
  {
    varName: '{{ENQUADRAMENTO}}',
    label: 'Enquadramento & Proporção',
    desc: 'Injeta a proporção travada (9:16, 16:9, 1:1) e dimensões do slot quando aplicável.',
    defaultTopicId: 'ondemand_assets',
  },
  {
    varName: '{{MOVIMENTO}}',
    label: 'Movimento & Câmera',
    desc: 'Injeta as diretrizes de movimento de câmera / parallax suave 24fps.',
    defaultTopicId: 'ondemand_assets',
  },
  {
    varName: '{{OPTICA}}',
    label: 'Óptica & Iluminação de Estúdio',
    desc: 'Injeta as especificações de lente, profundidade de campo (DoF) e luz principal.',
    defaultTopicId: 'ondemand_assets',
  },
  {
    varName: '{{EXTRA_INSTRUCTIONS}}',
    label: 'Instruções Extras do ADM',
    desc: 'Injeta as diretrizes extras configuradas no Prompt Studio para este template.',
    defaultTopicId: 'ondemand_assets',
  },
  ...Object.values(PROMPT_SCHEMA_TOPICS_META).map((s) => ({
    varName: s.varName,
    label: s.label,
    desc: s.desc,
    defaultTopicId: s.topicId,
  })),
];

const PROMPT_USAGE_REF: Record<UniversalPromptKind, { where: string; route: string }> = {
  planning: { where: 'Criar Vídeo · Etapa 1 (Geral)', route: '/create → POST /api/studio/plans/generate' },
  planning_m1_identity: { where: 'Etapa 1 · M1 Identidade & Estratégia (Nyx)', route: 'POST /api/studio/plans/generate (Onda 1)' },
  planning_m2_narration: { where: 'Etapa 1 · M2 Narração & Locução (Lyra)', route: 'POST /api/studio/plans/generate (Onda 2)' },
  planning_m3_style_look: { where: 'Etapa 1 · M3 Estilo & Paleta (Prism)', route: 'POST /api/studio/plans/generate (Onda 2)' },
  planning_m4_format_pacing: { where: 'Etapa 1 · M4 Formato & Cadência (Atlas)', route: 'POST /api/studio/plans/generate (Onda 2)' },
  planning_m5_motion_visual_rules: { where: 'Etapa 1 · M5 Motion & Visual (Kael)', route: 'POST /api/studio/plans/generate (Onda 3)' },
  planning_m6_audio_design: { where: 'Etapa 1 · M6 Áudio & BGM (Sonic)', route: 'POST /api/studio/plans/generate (Onda 3)' },
  planning_m7_global_assets: { where: 'Etapa 1 · M7 Ativos Globais (Nova)', route: 'POST /api/studio/plans/generate (Onda 4)' },
  planning_m8_social_delivery_qa: { where: 'Etapa 1 · M8 Social & Entrega (Aegis)', route: 'POST /api/studio/plans/generate (Onda 4)' },
  planning_scenes_batch: { where: 'Criar Vídeo · Etapa 2 (Cenas)', route: '/create → POST /api/studio/plans/generate' },
  worker_job: { where: 'Motor / Fila de Render', route: '/engine/[jobId] · Worker Cloud/Local' },
  scene_enrichment: { where: 'Enriquecimento de Cenas IA', route: 'cloud-ai-orchestrator · Lotes de 3 cenas' },
  queue_dispatch: { where: 'Despacho Automático de Fila', route: '/api/studio/jobs/next' },
  effect_create_edit: { where: 'Admin · Editor de Efeitos', route: '/admin/effects → /api/admin/catalog/ai-edit' },
  model_create_edit: { where: 'Admin · Editor de Modelos', route: '/admin/models → /api/admin/catalog/ai-edit' },
  world_create_edit: { where: 'Admin · Ambientes 2D/2.5D', route: '/admin/worlds → /api/admin/catalog/ai-edit' },
  character_create_edit: { where: 'Admin · Personagens 2D', route: '/admin/characters → /api/admin/catalog/ai-edit' },
  object_create_edit: { where: 'Admin · Objetos 2D', route: '/admin/objects → /api/admin/catalog/ai-edit' },
  style_create_edit: { where: 'Admin · Temas & Estilos', route: '/admin/styles → /api/admin/catalog/ai-edit' },
  animated_text_create_edit: { where: 'Admin · Textos Animados', route: '/admin/animated-texts → /api/admin/catalog/ai-edit' },
  temporary_model_audio: { where: 'Pipeline · Passo 3 (Modelo Temporário · Efeitos & SFX)', route: 'orchestrator · step_3_temp_model (temp_model)' },
  bgm_selection: { where: 'Pipeline · Passo 3 (Seleção de Trilha Sonora BGM)', route: 'orchestrator · step_3_temp_model (bgm)' },
  noble_assets: { where: 'Pipeline · Passo 5 (Ativos IA)', route: 'Geração sob demanda 2D/2.5D' },
  polish_qa: { where: 'Pipeline · Passo 9 (QA & Polish)', route: 'Auditoria visual e ritmo final' },
  reference_extract_8in1: { where: 'Extrator 8-em-1 de Referência', route: 'POST /api/studio/effects/extract' },
  brand_enrich: { where: 'Marcas · Enriquecimento IA', route: '/brands → /api/studio/brands/enrich' },
  narration_expand: { where: 'Roteiro · Expansão de Narração', route: '/create → Expansão de fala PT-BR' },
  image_generation_envelope: { where: 'Etapas 5 e 6 · Encapador de Imagem/Overlay (GPU)', route: 'orchestrator · step_5_asset_item & step_6_specialist' },
  video_generation_envelope: { where: 'Etapas 5 e 6 · Encapador de Vídeo (GPU)', route: 'orchestrator · step_5_asset_item & step_6_specialist' },
  procedural_generation_envelope: { where: 'Etapas 5 e 6 · Encapador Procedural 2D/2.5D', route: 'orchestrator · Terra / Kira / Bolt' },
};

function extractVariables(text: string): string[] {
  const matches = text.match(VARIABLE_REGEX) || [];
  return Array.from(new Set(matches));
}

function getEffectiveTopicsForPrompt(p: PromptEntry): string[] {
  return p.override?.enabledTopics && p.override.enabledTopics.length > 0
    ? p.override.enabledTopics
    : p.defaultTopics;
}

function getEffectiveSkillsForPrompt(p: PromptEntry): string[] {
  return p.override?.enabledSkills !== undefined
    ? p.override.enabledSkills
    : p.defaultSkills || [];
}

export default function AdminPromptStudioPage() {
  const [prompts, setPrompts] = useState<PromptEntry[]>([]);
  const [topics, setTopics] = useState<TopicEntry[]>([]);
  const [skillsCatalog, setSkillsCatalog] = useState<SkillEntry[]>([]);
  const [globalTopicOverrides, setGlobalTopicOverrides] = useState<Record<string, string>>({});
  const [globalTopicCompactOverrides, setGlobalTopicCompactOverrides] = useState<Record<string, string>>({});
  const [resolvedVariables, setResolvedVariables] = useState<Record<string, string>>({});
  const [selectedKind, setSelectedKind] = useState<UniversalPromptKind>('planning');
  const [loading, setLoading] = useState(true);
  const [aiCacheRevision, setAiCacheRevision] = useState<string>('');
  const [aiCacheUpdatedAt, setAiCacheUpdatedAt] = useState<string>('');
  const [refreshingAiCache, setRefreshingAiCache] = useState(false);

  const loadAiCacheState = async () => {
    try {
      const r = await fetch('/api/admin/ai-cache/refresh', { cache: 'no-store' });
      const d = await r.json();
      if (d?.ok && d.cacheState) {
        setAiCacheRevision(String(d.cacheState.cacheRevision || ''));
        setAiCacheUpdatedAt(String(d.cacheState.updatedAtIso || ''));
      }
    } catch {
      // ignore
    }
  };

  const handleRefreshAiCache = async () => {
    setRefreshingAiCache(true);
    try {
      const r = await fetch('/api/admin/ai-cache/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: 'prompt_studio_manual_refresh',
          seedRegistry: true,
          seedMicroTemplates: true,
        }),
      });
      const d = await r.json();
      if (r.ok && d?.ok && d.cacheState) {
        setAiCacheRevision(String(d.cacheState.cacheRevision || ''));
        setAiCacheUpdatedAt(String(d.cacheState.updatedAtIso || ''));
        setToast(
          `Cache IA atualizado (rev #${d.cacheState.cacheRevision}) · ${d.seededAgents || 20} especialistas sincronizados.`
        );
      }
    } finally {
      setRefreshingAiCache(false);
    }
  };

  useEffect(() => {
    void loadAiCacheState();
  }, []);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [promptMenuOpen, setPromptMenuOpen] = useState(false);
  const [skillPickerOpen, setSkillPickerOpen] = useState(false);
  const [varPickerOpen, setVarPickerOpen] = useState(false);
  const [varPickerSearch, setVarPickerSearch] = useState('');
  const [selectedInspectVar, setSelectedInspectVar] = useState<string>('');
  const [promptSearch, setPromptSearch] = useState('');
  const [leftSearch, setLeftSearch] = useState('');
  const promptMenuRef = useRef<HTMLDivElement | null>(null);
  const skillPickerRef = useRef<HTMLDivElement | null>(null);
  const varPickerRef = useRef<HTMLDivElement | null>(null);

  // Container Esquerdo: 4 Abas -> Prompts | Tópicos | Skills | Variáveis
  const [leftTab, setLeftTab] = useState<'prompts' | 'topics' | 'skills' | 'variables'>('prompts');

  // Container Direito: 2 Abas -> Preview (Padrão · Banco de Dados) | Editor (Híbrido)
  const [rightTab, setRightTab] = useState<'editor' | 'prompt'>('prompt');

  // Modo do Editor Híbrido: 'prompt' | 'topic' | 'skill'
  const [editorMode, setEditorMode] = useState<'prompt' | 'topic' | 'skill'>('prompt');

  // Contexto da aba Preview: acompanha a aba/item selecionado (Prompt | Tópico | Skill | Variável)
  const [previewContext, setPreviewContext] = useState<'prompt' | 'topic' | 'skill' | 'variable'>('prompt');
  const [selectedVarName, setSelectedVarName] = useState<string>(PLATFORM_VARIABLES[0].varName);

  // --- Estado de Edição: Modo PROMPT ---
  const [promptDensityDraft, setPromptDensityDraft] = useState<PromptDensity>('standard');
  const [systemPreamble, setSystemPreamble] = useState('');
  const [extraInstructions, setExtraInstructions] = useState('');
  const [negativeRules, setNegativeRules] = useState('');
  const [enabledTopics, setEnabledTopics] = useState<string[]>([]);
  const [enabledSkills, setEnabledSkills] = useState<string[]>([]);
  const [topicOverrides, setTopicOverrides] = useState<Record<string, string>>({});

  // --- Estado de Edição: Modo TÓPICO (Global / Padronizado) ---
  const [editingTopicId, setEditingTopicId] = useState<string>('brand_identity');
  const [isCreatingTopic, setIsCreatingTopic] = useState(false);
  const [topicIdInput, setTopicIdInput] = useState('');
  const [topicLabelInput, setTopicLabelInput] = useState('');
  const [topicSectionInput, setTopicSectionInput] = useState(
    'Sessão 6 · Tópicos Padronizados da Plataforma'
  );
  const [topicDescInput, setTopicDescInput] = useState('');
  const [topicContentDraft, setTopicContentDraft] = useState('');
  const [topicCompactContentDraft, setTopicCompactContentDraft] = useState('');
  const topicTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // --- Estado de Edição: Modo SKILL (Exclusivo) ---
  const [editingSkillId, setEditingSkillId] = useState<string>('video-script-architect');
  const [skillLabelDraft, setSkillLabelDraft] = useState('');
  const [skillStyleDraft, setSkillStyleDraft] = useState('');
  const [skillDescDraft, setSkillDescDraft] = useState('');
  const [skillContentDraft, setSkillContentDraft] = useState('');
  const [skillCompactContentDraft, setSkillCompactContentDraft] = useState('');

  // --- Prévia Oficial do Banco de Dados + Comparativo Standard vs Compact + Split SYSTEM/USER ---
  const [previewDensityView, setPreviewDensityView] = useState<'standard' | 'compact' | 'compare'>('compact');
  const [previewLayoutMode, setPreviewLayoutMode] = useState<'split' | 'unified'>('split');
  const [previewExecutionTarget, setPreviewExecutionTarget] = useState<'gemini_json' | 'vllm_guided_json'>('gemini_json');
  const [compiledPrompt, setCompiledPrompt] = useState('');
  const [compiledSystemPrompt, setCompiledSystemPrompt] = useState('');
  const [compiledUserPrompt, setCompiledUserPrompt] = useState('');
  const [compiledTokens, setCompiledTokens] = useState<number>(0);
  const [compiledCompactPrompt, setCompiledCompactPrompt] = useState('');
  const [compiledCompactSystemPrompt, setCompiledCompactSystemPrompt] = useState('');
  const [compiledCompactUserPrompt, setCompiledCompactUserPrompt] = useState('');
  const [compiledCompactTokens, setCompiledCompactTokens] = useState<number>(0);
  const [compiledStandardMeta, setCompiledStandardMeta] = useState<CompiledPromptMetadata | null>(null);
  const [compiledCompactMeta, setCompiledCompactMeta] = useState<CompiledPromptMetadata | null>(null);
  const [compiledSavingsPercent, setCompiledSavingsPercent] = useState<number>(0);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadAll = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/admin/prompts', { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        setPrompts(json.prompts || []);
        setTopics(json.topics || []);
        setSkillsCatalog(json.skills || []);
        setGlobalTopicOverrides(json.globalTopicOverrides || {});
        setGlobalTopicCompactOverrides(json.globalTopicCompactOverrides || {});
        setResolvedVariables(json.resolvedVariables || {});
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (promptMenuRef.current && !promptMenuRef.current.contains(e.target as Node)) {
        setPromptMenuOpen(false);
      }
      if (skillPickerRef.current && !skillPickerRef.current.contains(e.target as Node)) {
        setSkillPickerOpen(false);
      }
      if (varPickerRef.current && !varPickerRef.current.contains(e.target as Node)) {
        setVarPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const currentPrompt = useMemo(
    () => prompts.find((p) => p.kind === selectedKind) || null,
    [prompts, selectedKind]
  );

  // Sincroniza o estado do editor de Prompt ao trocar de prompt selecionado
  useEffect(() => {
    if (!currentPrompt) return;
    setPromptDensityDraft(currentPrompt.override?.promptDensity || 'standard');
    setSystemPreamble(currentPrompt.override?.systemPreamble || '');
    setExtraInstructions(currentPrompt.override?.extraInstructions || '');
    setNegativeRules(currentPrompt.override?.negativeRules || '');
    setEnabledTopics(getEffectiveTopicsForPrompt(currentPrompt));
    setEnabledSkills(getEffectiveSkillsForPrompt(currentPrompt));
    setTopicOverrides(currentPrompt.override?.topicOverrides || {});
  }, [currentPrompt]);

  const resolveVariableContent = (varName: string): string => {
    if (resolvedVariables[varName]) return resolvedVariables[varName];
    const schemaKind = SCHEMA_VAR_TO_KIND[varName];
    if (schemaKind && PROMPT_RESPONSE_SCHEMAS[schemaKind]) {
      return PROMPT_RESPONSE_SCHEMAS[schemaKind];
    }
    const varMeta = PLATFORM_VARIABLES.find((v) => v.varName === varName);
    return varMeta
      ? `${varMeta.label}\n${varMeta.desc}`
      : '(Variável dinâmica preenchida em tempo de execução)';
  };

  // Conteúdo efetivo de cada tópico (global salvo no banco > conteúdo custom > padrão do motor)
  const getTopicEffectiveContent = (topicId: string, promptRef?: PromptEntry | null): string => {
    const refPrompt = promptRef || currentPrompt || prompts[0];
    const customObj = topics.find((t) => t.id === topicId);
    if (globalTopicOverrides[topicId]) return globalTopicOverrides[topicId];
    if (customObj?.isCustom && customObj.content) return customObj.content;
    return refPrompt?.defaultTopicContents?.[topicId] || '';
  };

  const getTopicEffectiveCompactContent = (topicId: string, promptRef?: PromptEntry | null): string => {
    const refPrompt = promptRef || currentPrompt || prompts[0];
    const customObj = topics.find((t) => t.id === topicId);
    if (globalTopicCompactOverrides[topicId]) return globalTopicCompactOverrides[topicId];
    if (customObj?.isCustom && customObj.compactContent) return customObj.compactContent;
    return refPrompt?.defaultCompactTopicContents?.[topicId] || '';
  };

  // Mapa: TopicID -> Prompts que usam esse tópico
  const topicUsedByPrompts = useMemo(() => {
    const map: Record<string, PromptEntry[]> = {};
    for (const t of topics) map[t.id] = [];
    for (const p of prompts) {
      const active = getEffectiveTopicsForPrompt(p);
      for (const tid of active) {
        if (!map[tid]) map[tid] = [];
        map[tid].push(p);
      }
    }
    return map;
  }, [prompts, topics]);

  // Mapa: SkillID -> Prompts que usam essa skill
  const skillUsedByPrompts = useMemo(() => {
    const map: Record<string, PromptEntry[]> = {};
    for (const sk of skillsCatalog) map[sk.id] = [];
    for (const p of prompts) {
      const active = getEffectiveSkillsForPrompt(p);
      for (const sid of active) {
        if (!map[sid]) map[sid] = [];
        map[sid].push(p);
      }
    }
    return map;
  }, [prompts, skillsCatalog]);

  // Mapa: Variável -> { topics: TopicEntry[], prompts: PromptEntry[] }
  const variableUsageMap = useMemo(() => {
    const result: Record<string, { topics: TopicEntry[]; prompts: PromptEntry[] }> = {};
    for (const v of PLATFORM_VARIABLES) {
      const matchedTopics: TopicEntry[] = [];
      for (const t of topics) {
        const content = getTopicEffectiveContent(t.id);
        if (content.includes(v.varName) || v.defaultTopicId === t.id) {
          matchedTopics.push(t);
        }
      }
      const matchedTopicIds = new Set(matchedTopics.map((t) => t.id));
      const matchedPrompts: PromptEntry[] = [];
      for (const p of prompts) {
        const activeTopics = getEffectiveTopicsForPrompt(p);
        const usesViaTopic = activeTopics.some((tid) => matchedTopicIds.has(tid));
        const usesViaExtra =
          (p.override?.systemPreamble || '').includes(v.varName) ||
          (p.override?.extraInstructions || '').includes(v.varName);
        if (usesViaTopic || usesViaExtra) {
          matchedPrompts.push(p);
        }
      }
      result[v.varName] = { topics: matchedTopics, prompts: matchedPrompts };
    }
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topics, prompts, globalTopicOverrides]);

  // Carrega o prompt oficial compilado EXATAMENTE como está salvo no banco de dados (Standard + Compact + SYSTEM/USER)
  const handleLoadCompiledPrompt = async (
    kindOverride?: UniversalPromptKind,
    execTargetOverride?: 'gemini_json' | 'vllm_guided_json'
  ) => {
    const targetKind = kindOverride || selectedKind;
    const targetExec = execTargetOverride || previewExecutionTarget;
    setPreviewLoading(true);
    setCompiledPrompt('');
    setCompiledSystemPrompt('');
    setCompiledUserPrompt('');
    setCompiledCompactPrompt('');
    setCompiledCompactSystemPrompt('');
    setCompiledCompactUserPrompt('');
    try {
      const res = await fetch('/api/studio/prompts/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: targetKind,
          forceRefresh: true,
          compareBoth: true,
          executionTarget: targetExec,
          params: {
            brandName: 'Vídeo Turbo',
            title: 'Prévia Oficial do Prompt Universal',
            idea: 'Criação de vídeos cinematográficos com IA em PT-BR',
            durationSec: 30,
          },
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const std = json.comparison?.standard || json;
        const cmp = json.comparison?.compact || json;
        setCompiledPrompt(std.prompt || '');
        setCompiledSystemPrompt(std.systemPrompt || '');
        setCompiledUserPrompt(std.userPrompt || '');
        setCompiledTokens(Number(std.estimatedTokens || 0));
        setCompiledCompactPrompt(cmp.prompt || '');
        setCompiledCompactSystemPrompt(cmp.systemPrompt || '');
        setCompiledCompactUserPrompt(cmp.userPrompt || '');
        setCompiledCompactTokens(Number(cmp.estimatedTokens || 0));
        setCompiledStandardMeta(std.metadata || null);
        setCompiledCompactMeta(cmp.metadata || null);
        setCompiledSavingsPercent(Number(json.comparison?.savingsPercent || 0));
      }
    } finally {
      setPreviewLoading(false);
    }
  };

  useEffect(() => {
    if (rightTab === 'prompt') {
      handleLoadCompiledPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rightTab, selectedKind, previewExecutionTarget]);

  // --- Navegação do Editor Híbrido & Preview Contextual ---
  const selectPromptItem = (kind: UniversalPromptKind, switchToEditor = false) => {
    setSelectedKind(kind);
    setPreviewContext('prompt');
    setEditorMode('prompt');
    if (switchToEditor) setRightTab('editor');
  };

  const openPromptEditor = (kind: UniversalPromptKind) => {
    selectPromptItem(kind, true);
  };

  const selectTopicItem = (topic: TopicEntry, switchToEditor = false) => {
    setIsCreatingTopic(false);
    setEditingTopicId(topic.id);
    setTopicIdInput(topic.id);
    setTopicLabelInput(topic.label);
    setTopicSectionInput(topic.section || 'Sessão 6 · Tópicos Padronizados da Plataforma');
    setTopicDescInput(topic.description || '');
    setTopicContentDraft(getTopicEffectiveContent(topic.id));
    setTopicCompactContentDraft(getTopicEffectiveCompactContent(topic.id));
    setPreviewContext('topic');
    setEditorMode('topic');
    if (switchToEditor) setRightTab('editor');
  };

  const openTopicEditor = (topic: TopicEntry) => {
    selectTopicItem(topic, true);
  };

  const openNewTopicEditor = () => {
    setIsCreatingTopic(true);
    setEditingTopicId('');
    setTopicIdInput('');
    setTopicLabelInput('');
    setTopicSectionInput('Sessão 6 · Tópicos Padronizados da Plataforma');
    setTopicDescInput('');
    setTopicContentDraft('### NOVO TÓPICO DE COMANDO DA PLATAFORMA\n- Descreva aqui as regras reutilizáveis em português...');
    setTopicCompactContentDraft('');
    setPreviewContext('topic');
    setEditorMode('topic');
    setRightTab('editor');
  };

  const selectSkillItem = (skill: SkillEntry, switchToEditor = false) => {
    setEditingSkillId(skill.id);
    setSkillLabelDraft(skill.label);
    setSkillStyleDraft(skill.style);
    setSkillDescDraft(skill.desc);
    setSkillContentDraft(skill.content);
    setSkillCompactContentDraft(skill.compactContent || skill.defaultCompactContent || '');
    setPreviewContext('skill');
    setEditorMode('skill');
    if (switchToEditor) setRightTab('editor');
  };

  const openSkillEditor = (skill: SkillEntry) => {
    selectSkillItem(skill, true);
  };

  const selectVariableItem = (varName: string) => {
    setSelectedVarName(varName);
    setPreviewContext('variable');
    setRightTab('prompt');
  };

  // --- Ações de Salvamento no Banco de Dados (Firestore) ---
  const handleSavePrompt = async () => {
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch('/api/admin/prompts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: selectedKind,
          promptDensity: promptDensityDraft,
          systemPreamble,
          extraInstructions,
          negativeRules,
          enabledTopics,
          enabledSkills,
          topicOverrides,
        }),
      });
      if (res.ok) {
        setToast(`Prompt "${currentPrompt?.label || selectedKind}" salvo no banco de dados!`);
        await loadAll(true);
        if (rightTab === 'prompt') await handleLoadCompiledPrompt();
      } else {
        const errJson = await res.json().catch(() => ({}));
        setToast(`Erro ao salvar prompt (${res.status}): ${errJson.error || 'Verifique sua sessão.'}`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResetPrompt = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/prompts?kind=${encodeURIComponent(selectedKind)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setToast(`Prompt "${currentPrompt?.label || selectedKind}" restaurado para o padrão.`);
        await loadAll(true);
        if (rightTab === 'prompt') await handleLoadCompiledPrompt();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTopic = async () => {
    const activeTopicObj = topics.find((t) => t.id === editingTopicId);
    const isCustom = isCreatingTopic || Boolean(activeTopicObj?.isCustom);

    setSaving(true);
    setToast(null);
    try {
      if (isCustom) {
        const cleanId = (isCreatingTopic ? topicIdInput || topicLabelInput : editingTopicId)
          .trim()
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9_-]+/g, '_')
          .replace(/^_+|_+$/g, '');

        if (!cleanId || !topicLabelInput.trim() || !topicContentDraft.trim()) {
          setToast('Preencha nome e conteúdo do tópico antes de salvar.');
          setSaving(false);
          return;
        }

        const res = await fetch('/api/admin/prompts', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customTopic: {
              id: cleanId,
              label: topicLabelInput.trim(),
              section: topicSectionInput.trim() || 'Sessão 6 · Tópicos Padronizados da Plataforma',
              description: topicDescInput.trim(),
              content: topicContentDraft.trim(),
              compactContent: topicCompactContentDraft.trim(),
            },
          }),
        });
        if (res.ok) {
          setIsCreatingTopic(false);
          setEditingTopicId(cleanId);
          setTopicIdInput(cleanId);
          setToast(`Tópico da plataforma "${topicLabelInput.trim()}" salvo no banco de dados!`);
          await loadAll(true);
        } else {
          const errJson = await res.json().catch(() => ({}));
          setToast(`Erro ao salvar tópico (${res.status}): ${errJson.error || 'Falha no servidor'}`);
        }
      } else {
        const defaultVal = currentPrompt?.defaultTopicContents?.[editingTopicId] || '';
        const defaultCompactVal = currentPrompt?.defaultCompactTopicContents?.[editingTopicId] || '';
        const isDefault =
          topicContentDraft.trim() === defaultVal.trim() || !topicContentDraft.trim();
        const isCompactDefault =
          topicCompactContentDraft.trim() === defaultCompactVal.trim() ||
          !topicCompactContentDraft.trim();

        const res = await fetch('/api/admin/prompts', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            globalTopicId: editingTopicId,
            globalTopicContent: isDefault ? null : topicContentDraft.trim(),
            globalTopicCompactContent: isCompactDefault ? null : topicCompactContentDraft.trim(),
          }),
        });
        if (res.ok) {
          setToast(
            `Tópico global "${activeTopicObj?.label || editingTopicId}" salvo no banco e sincronizado com todos os prompts!`
          );
          await loadAll(true);
        } else {
          const errJson = await res.json().catch(() => ({}));
          setToast(`Erro ao salvar tópico (${res.status}): ${errJson.error || 'Falha no servidor'}`);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomTopic = async (topicId: string) => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/prompts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteCustomTopicId: topicId }),
      });
      if (res.ok) {
        setToast('Tópico customizado removido do banco de dados.');
        setEditorMode('prompt');
        await loadAll(true);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResetBuiltinTopic = () => {
    const fallback = currentPrompt?.defaultTopicContents?.[editingTopicId] || '';
    const fallbackCompact = currentPrompt?.defaultCompactTopicContents?.[editingTopicId] || '';
    setTopicContentDraft(fallback);
    setTopicCompactContentDraft(fallbackCompact);
  };

  const handleSaveSkill = async () => {
    if (!editingSkillId) return;
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch('/api/admin/prompts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          globalSkillId: editingSkillId,
          globalSkillPayload: {
            label: skillLabelDraft.trim(),
            style: skillStyleDraft.trim(),
            desc: skillDescDraft.trim(),
            content: skillContentDraft.trim(),
            compactContent: skillCompactContentDraft.trim(),
          },
        }),
      });
      if (res.ok) {
        setToast(`Skill "${skillLabelDraft.trim() || editingSkillId}" salva no banco de dados!`);
        await loadAll(true);
      } else {
        const errJson = await res.json().catch(() => ({}));
        setToast(`Erro ao salvar skill (${res.status}): ${errJson.error || 'Falha no servidor'}`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleResetSkill = async () => {
    if (!editingSkillId) return;
    setSaving(true);
    try {
      const res = await fetch('/api/admin/prompts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          globalSkillId: editingSkillId,
          globalSkillPayload: { reset: true },
        }),
      });
      if (res.ok) {
        const sk = skillsCatalog.find((s) => s.id === editingSkillId);
        if (sk) {
          setSkillLabelDraft(sk.defaultLabel);
          setSkillStyleDraft(sk.defaultStyle);
          setSkillDescDraft(sk.defaultDesc);
          setSkillContentDraft(sk.defaultContent);
          setSkillCompactContentDraft(sk.defaultCompactContent || '');
        }
        setToast('Skill restaurada para o padrão em português.');
        await loadAll(true);
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleTopicOnCurrentPrompt = (id: string) => {
    if (id === 'response_schema') return;
    setEnabledTopics((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSkillOnCurrentPrompt = (id: string) => {
    setEnabledSkills((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const insertVariableInTopic = (variable: string) => {
    const el = topicTextareaRef.current;
    if (!el) {
      setTopicContentDraft((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${variable}`);
      return;
    }
    const start = el.selectionStart ?? topicContentDraft.length;
    const end = el.selectionEnd ?? topicContentDraft.length;
    const next = topicContentDraft.slice(0, start) + variable + topicContentDraft.slice(end);
    setTopicContentDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + variable.length, start + variable.length);
    });
  };

  const customPlatformTopics = useMemo(
    () => topics.filter((t) => t.isCustom),
    [topics]
  );

  const editingTopicObj = useMemo(
    () => topics.find((t) => t.id === editingTopicId) || null,
    [topics, editingTopicId]
  );

  const editingSkillObj = useMemo(
    () => skillsCatalog.find((s) => s.id === editingSkillId) || null,
    [skillsCatalog, editingSkillId]
  );

  const normalizedLeftQuery = leftSearch.trim().toLowerCase();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-7 h-7 animate-spin text-gold-400" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Cabeçalho do Prompt Studio + Seletor Rápido de Prompt */}
      <div className="glass-panel relative z-30 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-zinc-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gold-500/15 border border-gold-500/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-gold-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-black text-white tracking-tight">
                Prompt Studio
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-[10px] font-mono text-zinc-300">
                30 prompts · 20 especialistas
              </span>
              {aiCacheRevision && (
                <span
                  className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/35 text-[10px] font-mono text-emerald-300"
                  title={aiCacheUpdatedAt ? `Última atualização: ${aiCacheUpdatedAt}` : undefined}
                >
                  Cache IA #{aiCacheRevision}
                </span>
              )}
              <button
                type="button"
                onClick={handleRefreshAiCache}
                disabled={refreshingAiCache}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-[10px] font-bold text-amber-200 transition disabled:opacity-50"
                title="Invalida caches da Matriz, sincroniza os 20 especialistas e gera nova revisão para Nuvem/Edge"
              >
                <RefreshCw className={`w-3 h-3 ${refreshingAiCache ? 'animate-spin' : ''}`} />
                {refreshingAiCache ? 'Atualizando Cache...' : 'Atualizar Cache IA'}
              </button>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Engenharia modular de prompts, tópicos reutilizáveis, skills e variáveis 100% sincronizados no banco de dados.
            </p>
          </div>
        </div>

        {/* Seletor Rápido de Prompt Ativo */}
        <div ref={promptMenuRef} className="relative min-w-[280px] sm:w-[380px]">
          <button
            type="button"
            onClick={() => setPromptMenuOpen((o) => !o)}
            className="w-full flex items-center justify-between gap-3 rounded-xl bg-zinc-950 border border-gold-500/35 hover:border-gold-400/70 px-4 py-2.5 text-left transition-all shadow-[0_0_20px_rgba(212,175,55,0.06)]"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white truncate">
                  {currentPrompt?.label || 'Selecionar Prompt'}
                </span>
                {currentPrompt && findOwnerSpecialistForPrompt(currentPrompt.kind) && (
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/35 shrink-0">
                    {findOwnerSpecialistForPrompt(currentPrompt.kind)!.code}
                  </span>
                )}
                {currentPrompt?.override && (
                  <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30 shrink-0">
                    Personalizado
                  </span>
                )}
              </div>
              <p className="text-[10px] font-mono text-zinc-400 truncate mt-0.5">
                {currentPrompt ? PROMPT_USAGE_REF[currentPrompt.kind]?.where : ''} · {currentPrompt?.kind}
              </p>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-gold-400 shrink-0 transition-transform duration-200 ${
                promptMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {promptMenuOpen && (
            <div className="absolute right-0 mt-2 w-full sm:w-[460px] rounded-2xl bg-[#0a0a0a] border border-zinc-800 shadow-2xl z-[100] overflow-hidden">
              <div className="p-2.5 border-b border-zinc-800/80 bg-zinc-950/80">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={promptSearch}
                    onChange={(e) => setPromptSearch(e.target.value)}
                    placeholder="Filtrar prompts por nome, tipo ou onde é usado..."
                    autoFocus
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/50"
                  />
                </div>
              </div>

              <div className="max-h-[380px] overflow-y-auto p-2 space-y-1">
                {prompts
                  .filter((p) => {
                    const q = promptSearch.trim().toLowerCase();
                    if (!q) return true;
                    const usage = PROMPT_USAGE_REF[p.kind];
                    return (
                      p.label.toLowerCase().includes(q) ||
                      p.kind.toLowerCase().includes(q) ||
                      p.description.toLowerCase().includes(q) ||
                      (usage?.where || '').toLowerCase().includes(q)
                    );
                  })
                  .map((p) => {
                    const active = p.kind === selectedKind;
                    const ownerSpec = findOwnerSpecialistForPrompt(p.kind);
                    const isP1Micro = p.kind.startsWith('planning_m');
                    return (
                      <button
                        key={p.kind}
                        type="button"
                        onClick={() => {
                          setSelectedKind(p.kind);
                          setPromptMenuOpen(false);
                          setPromptSearch('');
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all ${
                          active
                            ? 'bg-gold-500/15 border-gold-500/40'
                            : 'bg-zinc-950/40 border-transparent hover:bg-zinc-900/80 hover:border-zinc-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white">{p.label}</span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isP1Micro && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                P1 Micro
                              </span>
                            )}
                            {ownerSpec && (
                              <span
                                className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/35"
                                title={ownerSpec.displayName}
                              >
                                {ownerSpec.code}
                              </span>
                            )}
                            {p.override && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30">
                                Personalizado
                              </span>
                            )}
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                              {p.kind}
                            </span>
                          </div>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                          {p.description}
                        </p>
                        <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-[10px] font-semibold text-sky-300">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>Usado em: {PROMPT_USAGE_REF[p.kind]?.where || p.kind}</span>
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-xl bg-zinc-950 border border-gold-500/40 text-zinc-100 text-xs font-medium flex items-center justify-between gap-3 shadow-2xl">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-zinc-400 hover:text-white shrink-0">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Grade Balanceada de 2 Colunas: Esquerda (Catálogo de 4 Abas) | Direita (Editor Híbrido & Prompt do Banco) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* ================= CONTAINER ESQUERDO ================= */}
        <div className="glass-panel rounded-2xl p-4 space-y-3.5 border border-zinc-800/80 min-w-0">
          {/* 4 Abas: Prompts | Tópicos | Skills | Variáveis */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
            <div className="flex flex-wrap items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setLeftTab('prompts');
                  setLeftSearch('');
                  setPreviewContext('prompt');
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  leftTab === 'prompts'
                    ? 'bg-gold-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Prompts ({prompts.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeftTab('topics');
                  setLeftSearch('');
                  setPreviewContext('topic');
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  leftTab === 'topics'
                    ? 'bg-gold-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Tópicos ({topics.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeftTab('skills');
                  setLeftSearch('');
                  setPreviewContext('skill');
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  leftTab === 'skills'
                    ? 'bg-gold-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Skills ({skillsCatalog.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setLeftTab('variables');
                  setLeftSearch('');
                  setPreviewContext('variable');
                  setRightTab('prompt');
                }}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  leftTab === 'variables'
                    ? 'bg-gold-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Variáveis ({PLATFORM_VARIABLES.length})
              </button>
            </div>

            {leftTab === 'topics' && (
              <button
                type="button"
                onClick={openNewTopicEditor}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-gold-500/15 hover:bg-gold-500 hover:text-black text-gold-300 border border-gold-500/35 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Novo Tópico
              </button>
            )}
          </div>

          {/* Filtro Rápido da Aba Esquerda */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={leftSearch}
              onChange={(e) => setLeftSearch(e.target.value)}
              placeholder={
                leftTab === 'prompts'
                  ? 'Buscar prompts por nome, descrição ou tela de uso...'
                  : leftTab === 'topics'
                    ? 'Buscar tópicos gerais e de comando da plataforma...'
                    : leftTab === 'skills'
                      ? 'Buscar skills por nome, estilo ou descrição...'
                      : 'Buscar variáveis dinâmicas, tópicos ou prompts...'
              }
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-gold-500/45"
            />
          </div>

          {/* ABA 1: PROMPTS */}
          {leftTab === 'prompts' && (
            <div className="space-y-2.5 max-h-[64vh] overflow-y-auto pr-1">
              {prompts
                .filter((p) => {
                  if (!normalizedLeftQuery) return true;
                  const usage = PROMPT_USAGE_REF[p.kind];
                  return (
                    p.label.toLowerCase().includes(normalizedLeftQuery) ||
                    p.kind.toLowerCase().includes(normalizedLeftQuery) ||
                    p.description.toLowerCase().includes(normalizedLeftQuery) ||
                    (usage?.where || '').toLowerCase().includes(normalizedLeftQuery)
                  );
                })
                .map((p) => {
                  const active = p.kind === selectedKind;
                  const activeTCount = getEffectiveTopicsForPrompt(p).length;
                  const activeSCount = getEffectiveSkillsForPrompt(p).length;
                  return (
                    <div
                      key={p.kind}
                      onClick={() => selectPromptItem(p.kind, false)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        active && previewContext === 'prompt'
                          ? 'bg-gold-500/15 border-gold-500/50'
                          : active
                            ? 'bg-gold-500/5 border-gold-500/25'
                            : 'bg-zinc-950/60 border-zinc-800/80 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-white">{p.label}</span>
                            {p.override && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30">
                                Personalizado
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPromptEditor(p.kind);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-gold-500 hover:text-black text-[11px] font-bold text-gold-300 border border-gold-500/30 transition-colors shrink-0"
                        >
                          <Pencil className="w-3 h-3" />
                          Editar
                        </button>
                      </div>

                      <p className="text-[11px] text-zinc-400 mt-1.5 line-clamp-2 leading-relaxed">
                        {p.description}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-[10px] font-semibold text-sky-300">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {PROMPT_USAGE_REF[p.kind]?.where || p.kind}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                          {activeTCount} tópicos · {activeSCount} skills
                        </span>
                        {(() => {
                          const effTopics = getEffectiveTopicsForPrompt(p);
                          const stdTok = effTopics.reduce(
                            (sum, tid) => sum + estimateTokensLocal(getTopicEffectiveContent(tid, p)),
                            0
                          );
                          const cmpTok = effTopics.reduce(
                            (sum, tid) => sum + estimateTokensLocal(getTopicEffectiveCompactContent(tid, p) || getTopicEffectiveContent(tid, p)),
                            0
                          );
                          return (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                              Std ~{stdTok}t · Cmp ~{cmpTok}t
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {/* ABA 2: TÓPICOS PADRONIZADOS DA PLATAFORMA */}
          {leftTab === 'topics' && (
            <div className="space-y-2.5 max-h-[64vh] overflow-y-auto pr-1">
              <div className="rounded-xl bg-zinc-950/80 border border-zinc-800/80 px-3 py-2 text-[11px] text-zinc-400 flex items-center justify-between gap-2">
                <span>
                  Todos os tópicos padronizados da plataforma — editou aqui, sincroniza em todos os prompts no banco.
                </span>
                <Database className="w-3.5 h-3.5 text-gold-400 shrink-0" />
              </div>

              {topics
                .filter((t) => {
                  if (!normalizedLeftQuery) return true;
                  const content = getTopicEffectiveContent(t.id);
                  return (
                    t.label.toLowerCase().includes(normalizedLeftQuery) ||
                    t.id.toLowerCase().includes(normalizedLeftQuery) ||
                    content.toLowerCase().includes(normalizedLeftQuery)
                  );
                })
                .map((t) => {
                  const isEditingThis =
                    editorMode === 'topic' && !isCreatingTopic && editingTopicId === t.id;
                  const isCustomized = Boolean(globalTopicOverrides[t.id]) || Boolean(t.isCustom);
                  const previewText = getTopicEffectiveContent(t.id);
                  const usedInPrompts = topicUsedByPrompts[t.id] || [];
                  const varsInTopic = extractVariables(previewText);

                  return (
                    <div
                      key={t.id}
                      onClick={() => selectTopicItem(t, false)}
                      className={`rounded-xl border p-3.5 transition-all cursor-pointer ${
                        previewContext === 'topic' && !isCreatingTopic && editingTopicId === t.id
                          ? 'bg-gold-500/15 border-gold-500/50'
                          : 'bg-zinc-950/65 border-zinc-800/80 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-white">{t.label}</span>
                            {t.isCustom ? (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">
                                Plataforma (DB)
                              </span>
                            ) : isCustomized ? (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30">
                                Personalizado
                              </span>
                            ) : null}
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                              Std {estimateTokensLocal(previewText)}t · Cmp {estimateTokensLocal(getTopicEffectiveCompactContent(t.id) || previewText)}t
                            </span>
                          </div>
                          {t.description && (
                            <p className="text-[11px] text-zinc-400 mt-0.5">{t.description}</p>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openTopicEditor(t);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-gold-500 hover:text-black text-[11px] font-bold text-gold-300 border border-gold-500/30 transition-colors shrink-0"
                        >
                          <Pencil className="w-3 h-3" />
                          Editar
                        </button>
                      </div>

                      {previewText && (
                        <p className="text-[11px] text-zinc-400 mt-1.5 line-clamp-2 font-mono leading-relaxed">
                          {previewText}
                        </p>
                      )}

                      {varsInTopic.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          {varsInTopic.map((v) => (
                            <span
                              key={v}
                              className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25"
                            >
                              {v}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Etiquetas de Prompts onde este tópico está sendo usado */}
                      <div className="mt-2.5 pt-2 border-t border-zinc-800/70">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                          Usado nos Prompts ({usedInPrompts.length})
                        </p>
                        {usedInPrompts.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {usedInPrompts.map((pr) => (
                              <button
                                key={pr.kind}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openPromptEditor(pr.kind);
                                }}
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/25 transition-colors"
                              >
                                {pr.label.split(' (')[0]}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[10px] text-zinc-500 italic">
                            Ainda não vinculado a nenhum prompt — ative no Editor de Prompt.
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {/* ABA 3: SKILLS (100% PT-BR + Descrição do Estilo + Etiquetas de Prompts + Editar Skill) */}
          {leftTab === 'skills' && (
            <div className="space-y-2.5 max-h-[64vh] overflow-y-auto pr-1">
              {skillsCatalog
                .filter((sk) => {
                  if (!normalizedLeftQuery) return true;
                  return (
                    sk.label.toLowerCase().includes(normalizedLeftQuery) ||
                    sk.style.toLowerCase().includes(normalizedLeftQuery) ||
                    sk.desc.toLowerCase().includes(normalizedLeftQuery) ||
                    sk.id.toLowerCase().includes(normalizedLeftQuery)
                  );
                })
                .map((sk) => {
                  const isEditingThis = editorMode === 'skill' && editingSkillId === sk.id;
                  const activeInSelected = enabledSkills.includes(sk.id);
                  const usedInPrompts = skillUsedByPrompts[sk.id] || [];

                  return (
                    <div
                      key={sk.id}
                      onClick={() => selectSkillItem(sk, false)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        previewContext === 'skill' && editingSkillId === sk.id
                          ? 'bg-gold-500/15 border-gold-500/50'
                          : 'bg-zinc-950/65 border-zinc-800/80 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-white">{sk.label}</span>
                            {sk.isCustomized && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30">
                                Personalizada
                              </span>
                            )}
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 text-zinc-400 border border-zinc-800">
                              Std {estimateTokensLocal(sk.content)}t · Cmp {estimateTokensLocal(sk.compactContent || sk.defaultCompactContent || sk.content)}t
                            </span>
                          </div>
                          <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-500/10 border border-violet-500/25 text-[10px] font-semibold text-violet-300">
                            <Wand2 className="w-3 h-3 shrink-0" />
                            <span>Estilo: {sk.style}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openSkillEditor(sk);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-gold-500 hover:text-black text-[11px] font-bold text-gold-300 border border-gold-500/30 transition-colors"
                          >
                            <Pencil className="w-3 h-3" />
                            Editar
                          </button>
                        </div>
                      </div>

                      <p className="text-[11px] text-zinc-300 mt-2 leading-relaxed">{sk.desc}</p>

                      {/* Etiquetas de quais prompts usam esta Skill */}
                      <div className="mt-2.5 pt-2 border-t border-zinc-800/70">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                            Usada nos Prompts ({usedInPrompts.length})
                          </p>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSkillOnCurrentPrompt(sk.id);
                            }}
                            title={`Alternar esta skill no prompt selecionado (${currentPrompt?.label})`}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                              activeInSelected
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                            }`}
                          >
                            {activeInSelected
                              ? 'Ativa no prompt atual'
                              : '+ Ativar no prompt atual'}
                          </button>
                        </div>

                        {usedInPrompts.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {usedInPrompts.map((pr) => (
                              <button
                                key={pr.kind}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openPromptEditor(pr.kind);
                                }}
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/25 transition-colors"
                              >
                                {pr.label.split(' (')[0]}
                              </button>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[10px] text-zinc-500 italic">
                            Nenhuma vinculação ativa ainda.
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {/* ABA 4: VARIÁVEIS (Etiquetas de Tópicos + Etiquetas de Prompts) */}
          {leftTab === 'variables' && (
            <div className="space-y-2.5 max-h-[64vh] overflow-y-auto pr-1">
              {PLATFORM_VARIABLES.filter((v) => {
                if (!normalizedLeftQuery) return true;
                const usage = variableUsageMap[v.varName];
                return (
                  v.varName.toLowerCase().includes(normalizedLeftQuery) ||
                  v.label.toLowerCase().includes(normalizedLeftQuery) ||
                  v.desc.toLowerCase().includes(normalizedLeftQuery) ||
                  (usage?.topics || []).some((t) =>
                    t.label.toLowerCase().includes(normalizedLeftQuery)
                  ) ||
                  (usage?.prompts || []).some((p) =>
                    p.label.toLowerCase().includes(normalizedLeftQuery)
                  )
                );
              }).map((item) => {
                const usage = variableUsageMap[item.varName] || { topics: [], prompts: [] };
                return (
                  <div
                    key={item.varName}
                    onClick={() => selectVariableItem(item.varName)}
                    className={`rounded-xl border p-3.5 space-y-2.5 transition-all cursor-pointer ${
                      previewContext === 'variable' && selectedVarName === item.varName
                        ? 'bg-emerald-500/10 border-emerald-500/45'
                        : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-mono font-bold text-emerald-300">
                            {item.varName}
                          </span>
                          <span className="text-[11px] font-semibold text-white">
                            {item.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>

                    {/* Etiquetas dos Tópicos que usam esta Variável */}
                    <div className="pt-2 border-t border-zinc-800/70">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                        Usada nos Tópicos ({usage.topics.length})
                      </p>
                      {usage.topics.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {usage.topics.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => openTopicEditor(t)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/25 transition-colors"
                            >
                              <BookOpen className="w-2.5 h-2.5" />
                              {t.label}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[10px] text-zinc-500 italic">
                          Nenhum tópico usando esta variável no momento.
                        </span>
                      )}
                    </div>

                    {/* Etiquetas dos Prompts que usam esta Variável */}
                    <div className="pt-2 border-t border-zinc-800/70">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                        Usada nos Prompts ({usage.prompts.length})
                      </p>
                      {usage.prompts.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {usage.prompts.map((pr) => (
                            <button
                              key={pr.kind}
                              type="button"
                              onClick={() => openPromptEditor(pr.kind)}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/25 transition-colors"
                            >
                              {pr.label.split(' (')[0]}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[10px] text-zinc-500 italic">
                          Nenhum prompt ativo usando esta variável.
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ================= CONTAINER DIREITO: EDITOR HÍBRIDO | PROMPT ================= */}
        <div className="glass-panel rounded-2xl p-4 space-y-3.5 border border-zinc-800/80 flex flex-col min-w-0">
          {/* Barra Superior: Editor | Prompt + Ação Principal */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
            <div className="flex items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setRightTab('prompt')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  rightTab === 'prompt'
                    ? 'bg-gold-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                Preview
              </button>
              <button
                type="button"
                onClick={() => setRightTab('editor')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  rightTab === 'editor'
                    ? 'bg-gold-500 text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                Editor
              </button>
            </div>

            {rightTab === 'editor' && (
              <div className="flex items-center gap-2">
                {editorMode === 'prompt' && (
                  <button
                    type="button"
                    onClick={handleSavePrompt}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black transition-colors disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    Salvar Prompt
                  </button>
                )}
                {editorMode === 'topic' && (
                  <button
                    type="button"
                    onClick={handleSaveTopic}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black transition-colors disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    Salvar Tópico no Banco
                  </button>
                )}
                {editorMode === 'skill' && (
                  <button
                    type="button"
                    onClick={handleSaveSkill}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black transition-colors disabled:opacity-60"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    Salvar Skill no Banco
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ================= CONTEÚDO DA ABA: EDITOR HÍBRIDO ================= */}
          {rightTab === 'editor' ? (
            <>
              {/* Indicador de Modo Ativo do Editor Híbrido */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                        editorMode === 'prompt'
                          ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                          : editorMode === 'topic'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                            : 'bg-violet-500/15 text-violet-300 border-violet-500/30'
                      }`}
                    >
                      {editorMode === 'prompt'
                        ? 'Modo Editor · Prompt'
                        : editorMode === 'topic'
                          ? isCreatingTopic
                            ? 'Modo Editor · Novo Tópico da Plataforma'
                            : 'Modo Editor · Tópico Global'
                          : 'Modo Editor · Skill Exclusiva'}
                    </span>

                    <span className="text-xs font-bold text-white truncate">
                      {editorMode === 'prompt'
                        ? currentPrompt?.label
                        : editorMode === 'topic'
                          ? isCreatingTopic
                            ? topicLabelInput || 'Novo tópico reutilizável'
                            : editingTopicObj?.label || editingTopicId
                          : skillLabelDraft || editingSkillObj?.label || editingSkillId}
                    </span>
                  </div>
                </div>

                {editorMode !== 'prompt' && (
                  <button
                    type="button"
                    onClick={() => setEditorMode('prompt')}
                    className="text-[11px] font-semibold text-zinc-400 hover:text-white px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 shrink-0"
                  >
                    Voltar ao Prompt
                  </button>
                )}
              </div>

              {/* ---------- MODO 1: EDITOR DE PROMPT ---------- */}
              {editorMode === 'prompt' && currentPrompt && (
                <div className="space-y-4 max-h-[63vh] overflow-y-auto pr-1">
                  {/* Perfil de Densidade Padrão do Prompt (Standard vs Compact) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-950/75 border border-zinc-800 px-3 py-2.5">
                    <div>
                      <p className="text-[11px] font-bold text-white flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-gold-400" />
                        Perfil de Densidade Padrão
                      </p>
                      <p className="text-[10px] text-zinc-400">
                        Compact remove redundâncias e verbosidade preservando 100% dos catálogos completos (Estilos, Efeitos, etc.).
                      </p>
                    </div>
                    <div className="flex items-center gap-1 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800">
                      <button
                        type="button"
                        onClick={() => setPromptDensityDraft('standard')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                          promptDensityDraft === 'standard'
                            ? 'bg-zinc-700 text-white'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        Standard
                      </button>
                      <button
                        type="button"
                        onClick={() => setPromptDensityDraft('compact')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                          promptDensityDraft === 'compact'
                            ? 'bg-emerald-500 text-black'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        Compact
                      </button>
                    </div>
                  </div>

                  {/* Skills Ativas neste Prompt (Multiseletor + Etiquetas Minimalistas) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between border-b border-zinc-800/80 pb-1 px-1">
                      <h4 className="text-[11px] font-black uppercase tracking-wider text-violet-300">
                        Skills Ativas ({enabledSkills.length})
                      </h4>
                      <span className="text-[10px] text-zinc-500">
                        Selecione no menu ou clique no lápis para editar
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Multiseletor compacto de Skills */}
                      <div ref={skillPickerRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setSkillPickerOpen((o) => !o)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950 hover:bg-zinc-900 border border-zinc-700 hover:border-violet-500/50 text-[11px] font-semibold text-zinc-200 transition-colors"
                        >
                          <Plus className="w-3 h-3 text-violet-400" />
                          <span>Selecionar skills</span>
                          <ChevronDown
                            className={`w-3 h-3 text-zinc-400 transition-transform ${
                              skillPickerOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {skillPickerOpen && (
                          <div className="absolute left-0 mt-1.5 w-72 rounded-xl bg-[#0a0a0a] border border-zinc-800 shadow-2xl z-50 p-1.5 max-h-64 overflow-y-auto space-y-0.5">
                            {skillsCatalog.map((sk) => {
                              const selected = enabledSkills.includes(sk.id);
                              return (
                                <button
                                  key={sk.id}
                                  type="button"
                                  onClick={() => toggleSkillOnCurrentPrompt(sk.id)}
                                  className={`w-full text-left px-2.5 py-2 rounded-lg flex items-start justify-between gap-2 transition-colors ${
                                    selected
                                      ? 'bg-violet-500/15 text-violet-200'
                                      : 'hover:bg-zinc-900 text-zinc-300'
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-bold truncate">
                                      {sk.label.split(' · ')[0]}
                                    </p>
                                    <p className="text-[10px] text-zinc-500 truncate">{sk.style}</p>
                                  </div>
                                  {selected && (
                                    <Check className="w-3.5 h-3.5 text-violet-400 shrink-0 mt-0.5" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Etiquetas Minimalistas das Skills Selecionadas */}
                      {enabledSkills.map((sid) => {
                        const sk = skillsCatalog.find((s) => s.id === sid);
                        if (!sk) return null;
                        return (
                          <span
                            key={sk.id}
                            title={sk.desc}
                            className="inline-flex items-center gap-1 rounded-lg bg-violet-500/15 border border-violet-500/30 px-2 py-1 text-[11px] font-semibold text-violet-200"
                          >
                            <span>{sk.label.split(' · ')[0]}</span>
                            <button
                              type="button"
                              onClick={() => openSkillEditor(sk)}
                              title={`Editar skill "${sk.label}"`}
                              className="p-0.5 rounded hover:bg-violet-500/25 text-violet-300 hover:text-white transition-colors"
                            >
                              <Pencil className="w-2.5 h-2.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSkillOnCurrentPrompt(sk.id)}
                              title="Remover skill deste prompt"
                              className="p-0.5 rounded hover:bg-violet-500/25 text-violet-300 hover:text-white transition-colors"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        );
                      })}

                      {enabledSkills.length === 0 && (
                        <span className="text-[11px] text-zinc-500 italic">
                          Nenhuma skill selecionada
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Tópicos Ativos neste Prompt (Nativos + Padronizados da Plataforma) */}
                  {TOPIC_SECTIONS.map((section) => {
                    const sectionTopics = topics.filter((t) => section.ids.includes(t.id));
                    if (sectionTopics.length === 0) return null;
                    return (
                      <div key={section.title} className="space-y-2">
                        <h4 className="text-[11px] font-black uppercase tracking-wider text-gold-400 px-1 border-b border-zinc-800/80 pb-1">
                          {section.title}
                        </h4>
                        {sectionTopics.map((t) => {
                          const enabled = enabledTopics.includes(t.id);
                          const isCustom = Boolean(globalTopicOverrides[t.id]);
                          const previewText = getTopicEffectiveContent(t.id);
                          const vars = extractVariables(previewText);

                          return (
                            <div
                              key={t.id}
                              className={`rounded-xl border p-3 transition-all ${
                                enabled
                                  ? 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700'
                                  : 'bg-zinc-950/20 border-zinc-900 opacity-55'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0 flex-wrap">
                                  <span className="text-xs font-bold text-white truncate">
                                    {t.label}
                                  </span>
                                  {isCustom && (
                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gold-500/15 text-gold-300 border border-gold-500/30 shrink-0">
                                      Personalizado
                                    </span>
                                  )}
                                  {vars.map((v) => (
                                    <span
                                      key={v}
                                      className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 hidden xl:inline shrink-0"
                                    >
                                      {v}
                                    </span>
                                  ))}
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openTopicEditor(t)}
                                    title="Editar conteúdo global deste tópico"
                                    className="p-1.5 rounded-lg bg-zinc-900 hover:bg-gold-500/20 text-zinc-400 hover:text-gold-300 border border-zinc-800 transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => toggleTopicOnCurrentPrompt(t.id)}
                                    disabled={t.id === 'response_schema'}
                                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                                      enabled
                                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                        : 'bg-zinc-900 text-zinc-500 border-zinc-800'
                                    }`}
                                  >
                                    {enabled ? 'Ativo' : 'Desativado'}
                                  </button>
                                </div>
                              </div>
                              {previewText && (
                                <p className="text-[11px] text-zinc-400 mt-1.5 line-clamp-2 font-mono leading-relaxed">
                                  {previewText}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}

                  {/* Tópicos Customizados da Plataforma */}
                  {customPlatformTopics.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-[11px] font-black uppercase tracking-wider text-violet-300 px-1 border-b border-zinc-800/80 pb-1">
                        Sessão 6 · Tópicos Padronizados da Plataforma (Banco de Dados)
                      </h4>
                      {customPlatformTopics.map((t) => {
                        const enabled = enabledTopics.includes(t.id);
                        const previewText = getTopicEffectiveContent(t.id);
                        return (
                          <div
                            key={t.id}
                            className={`rounded-xl border p-3 transition-all ${
                              enabled
                                ? 'bg-zinc-950/70 border-violet-500/30'
                                : 'bg-zinc-950/20 border-zinc-900 opacity-55'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">
                                {t.label}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openTopicEditor(t)}
                                  className="p-1.5 rounded-lg bg-zinc-900 hover:bg-gold-500/20 text-zinc-400 hover:text-gold-300 border border-zinc-800"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleTopicOnCurrentPrompt(t.id)}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                                    enabled
                                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                      : 'bg-zinc-900 text-zinc-500 border-zinc-800'
                                  }`}
                                >
                                  {enabled ? 'Ativo' : 'Desativado'}
                                </button>
                              </div>
                            </div>
                            {previewText && (
                              <p className="text-[11px] text-zinc-400 mt-1.5 line-clamp-2 font-mono">
                                {previewText}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ---------- MODO 2: EDITOR DE TÓPICO GLOBAL / PADRONIZADO ---------- */}
              {editorMode === 'topic' && (
                <div className="space-y-3.5 max-h-[63vh] overflow-y-auto pr-1">
                  {(isCreatingTopic || editingTopicObj?.isCustom) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                      <div>
                        <label className="text-[11px] font-bold text-zinc-300 block mb-1">
                          Nome do Tópico (PT-BR)
                        </label>
                        <input
                          value={topicLabelInput}
                          onChange={(e) => setTopicLabelInput(e.target.value)}
                          placeholder="Ex.: Regras de Copy para Redes Sociais"
                          className="w-full rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-gold-500/50"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-zinc-300 block mb-1">
                          Identificador Técnico (ID)
                        </label>
                        <input
                          value={topicIdInput}
                          onChange={(e) => setTopicIdInput(e.target.value)}
                          disabled={!isCreatingTopic}
                          placeholder="ex.: regras_copy_social"
                          className="w-full rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-200 disabled:opacity-60 focus:outline-none focus:border-gold-500/50"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-[11px] font-bold text-zinc-300 block mb-1">
                          Descrição curta (opcional)
                        </label>
                        <input
                          value={topicDescInput}
                          onChange={(e) => setTopicDescInput(e.target.value)}
                          placeholder="Para que serve este tópico reutilizável na plataforma..."
                          className="w-full rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-zinc-200 focus:outline-none focus:border-gold-500/50"
                        />
                      </div>
                    </div>
                  )}

                  {/* Editor Markdown do Tópico + Seletor Compacto de Variáveis */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label className="text-[11px] font-bold text-zinc-300">
                        Conteúdo do Tópico (Markdown · Aplicado globalmente no banco)
                      </label>

                      <div ref={varPickerRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setVarPickerOpen((o) => !o)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950 hover:bg-zinc-900 border border-zinc-700 hover:border-emerald-500/50 text-[11px] font-semibold text-emerald-300 transition-colors"
                        >
                          <Braces className="w-3 h-3" />
                          <span>Inserir variável</span>
                          <ChevronDown
                            className={`w-3 h-3 text-zinc-400 transition-transform ${
                              varPickerOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {varPickerOpen && (
                          <div className="absolute right-0 mt-1.5 w-80 rounded-xl bg-[#0a0a0a] border border-zinc-800 shadow-2xl z-50 overflow-hidden">
                            <div className="p-2 border-b border-zinc-800 bg-zinc-950">
                              <input
                                value={varPickerSearch}
                                onChange={(e) => setVarPickerSearch(e.target.value)}
                                placeholder="Filtrar variáveis..."
                                autoFocus
                                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500/50"
                              />
                            </div>
                            <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
                              {PLATFORM_VARIABLES.filter((v) => {
                                const q = varPickerSearch.trim().toLowerCase();
                                if (!q) return true;
                                return (
                                  v.varName.toLowerCase().includes(q) ||
                                  v.label.toLowerCase().includes(q)
                                );
                              }).map((v) => {
                                const alreadyInTopic = topicContentDraft.includes(v.varName);
                                return (
                                  <button
                                    key={v.varName}
                                    type="button"
                                    onClick={() => {
                                      insertVariableInTopic(v.varName);
                                      setSelectedInspectVar(v.varName);
                                    }}
                                    className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-start justify-between gap-2 transition-colors ${
                                      alreadyInTopic
                                        ? 'bg-emerald-500/15 text-emerald-200'
                                        : 'hover:bg-zinc-900 text-zinc-300'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <p className="text-[11px] font-mono font-bold truncate text-emerald-300">
                                        {v.varName}
                                      </p>
                                      <p className="text-[10px] text-zinc-400 truncate">
                                        {v.label}
                                      </p>
                                    </div>
                                    {alreadyInTopic && (
                                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <textarea
                      ref={topicTextareaRef}
                      value={topicContentDraft}
                      onChange={(e) => setTopicContentDraft(e.target.value)}
                      rows={9}
                      className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 text-xs font-mono text-zinc-200 leading-relaxed focus:outline-none focus:border-gold-500/50"
                    />
                    <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-zinc-500">
                      <span>Standard: {topicContentDraft.length} chars · ~{estimateTokensLocal(topicContentDraft)} tokens</span>
                    </div>
                  </div>

                  {/* Versão Compacta do Tópico (`compactContent`) */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        Versão Compacta (compactContent · opcional)
                      </label>
                      <span className="text-[10px] font-mono text-emerald-400">
                        ~{estimateTokensLocal(topicCompactContentDraft)} tokens
                        {estimateTokensLocal(topicContentDraft) > 0 && topicCompactContentDraft.trim()
                          ? ` (-${Math.max(
                              0,
                              Math.round(
                                ((estimateTokensLocal(topicContentDraft) -
                                  estimateTokensLocal(topicCompactContentDraft)) /
                                  estimateTokensLocal(topicContentDraft)) *
                                  100
                              )
                            )}%)`
                          : ''}
                      </span>
                    </div>
                    <textarea
                      value={topicCompactContentDraft}
                      onChange={(e) => setTopicCompactContentDraft(e.target.value)}
                      rows={3}
                      placeholder="Redação canônica enxuta (1–2 linhas). Se vazio, o compilador normaliza automaticamente o conteúdo Standard..."
                      className="w-full rounded-xl bg-zinc-950 border border-emerald-500/25 p-3 text-xs font-mono text-emerald-100 leading-relaxed focus:outline-none focus:border-emerald-400/60"
                    />
                  </div>

                  {/* Container: Conteúdo Real da Variável usada neste tópico */}
                  {(() => {
                    const varsInDraft = extractVariables(topicContentDraft);
                    if (varsInDraft.length === 0) return null;
                    const activeVar = varsInDraft.includes(selectedInspectVar)
                      ? selectedInspectVar
                      : varsInDraft[0];
                    const resolvedPreview = resolveVariableContent(activeVar);

                    return (
                      <div className="rounded-xl bg-zinc-950 border border-emerald-500/25 overflow-hidden">
                        <div className="px-3 py-2 border-b border-zinc-800/80 bg-zinc-950/90 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Braces className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-[11px] font-bold text-white">
                              Conteúdo da Variável
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            {varsInDraft.map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => setSelectedInspectVar(v)}
                                className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-md border transition-colors ${
                                  v === activeVar
                                    ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                                    : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                                }`}
                              >
                                {v}
                              </button>
                            ))}
                          </div>
                        </div>
                        <pre className="p-3 text-[11px] font-mono text-emerald-200/90 overflow-x-auto max-h-56 overflow-y-auto leading-relaxed">
                          {resolvedPreview}
                        </pre>
                      </div>
                    );
                  })()}

                  {/* Etiquetas dos Prompts Impactados */}
                  {!isCreatingTopic && editingTopicId && (
                    <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                        Prompts que usam este tópico ({(topicUsedByPrompts[editingTopicId] || []).length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {(topicUsedByPrompts[editingTopicId] || []).map((pr) => (
                          <button
                            key={pr.kind}
                            type="button"
                            onClick={() => openPromptEditor(pr.kind)}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/25"
                          >
                            {pr.label.split(' (')[0]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Rodapé de Ações do Tópico */}
                  <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                    {!isCreatingTopic && editingTopicObj?.isCustom ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomTopic(editingTopicId)}
                        disabled={saving}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Excluir tópico
                      </button>
                    ) : !isCreatingTopic ? (
                      <button
                        type="button"
                        onClick={handleResetBuiltinTopic}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-900"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Restaurar texto padrão
                      </button>
                    ) : (
                      <span />
                    )}

                    <button
                      type="button"
                      onClick={handleSaveTopic}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black disabled:opacity-60"
                    >
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      Salvar Tópico no Banco
                    </button>
                  </div>
                </div>
              )}

              {/* ---------- MODO 3: EDITOR EXCLUSIVO DE SKILL ---------- */}
              {editorMode === 'skill' && (
                <div className="space-y-3.5 max-h-[63vh] overflow-y-auto pr-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                    <div>
                      <label className="text-[11px] font-bold text-zinc-300 block mb-1">
                        Nome da Skill (PT-BR)
                      </label>
                      <input
                        value={skillLabelDraft}
                        onChange={(e) => setSkillLabelDraft(e.target.value)}
                        className="w-full rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-violet-500/50"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-zinc-300 block mb-1">
                        Estilo / Especialidade da Skill
                      </label>
                      <input
                        value={skillStyleDraft}
                        onChange={(e) => setSkillStyleDraft(e.target.value)}
                        placeholder="Ex.: Direção Cinematográfica & Ritmo"
                        className="w-full rounded-lg bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-violet-200 focus:outline-none focus:border-violet-500/50"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-[11px] font-bold text-zinc-300 block mb-1">
                        Descrição do Estilo (exibida na lista de Skills)
                      </label>
                      <textarea
                        value={skillDescDraft}
                        onChange={(e) => setSkillDescDraft(e.target.value)}
                        rows={2}
                        className="w-full rounded-lg bg-zinc-900 border border-zinc-800 p-2.5 text-xs text-zinc-200 focus:outline-none focus:border-violet-500/50"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-bold text-zinc-300">
                        Diretrizes da Skill — Standard (PT-BR)
                      </label>
                      <span className="text-[10px] font-mono text-zinc-400">
                        ~{estimateTokensLocal(skillContentDraft)} tokens
                      </span>
                    </div>
                    <textarea
                      value={skillContentDraft}
                      onChange={(e) => setSkillContentDraft(e.target.value)}
                      rows={7}
                      className="w-full rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 text-xs font-mono text-zinc-200 leading-relaxed focus:outline-none focus:border-violet-500/50"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5" />
                        Diretriz Compacta da Skill (compactContent · 1 linha)
                      </label>
                      <span className="text-[10px] font-mono text-emerald-400">
                        ~{estimateTokensLocal(skillCompactContentDraft)} tokens
                      </span>
                    </div>
                    <textarea
                      value={skillCompactContentDraft}
                      onChange={(e) => setSkillCompactContentDraft(e.target.value)}
                      rows={2}
                      placeholder="Regra canônica enxuta para o modo Compact (~15–25 tokens)..."
                      className="w-full rounded-xl bg-zinc-950 border border-emerald-500/25 p-3 text-xs font-mono text-emerald-100 leading-relaxed focus:outline-none focus:border-emerald-400/60"
                    />
                  </div>

                  {/* Prompts onde esta Skill está ativa */}
                  <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">
                      Prompts que usam esta Skill ({(skillUsedByPrompts[editingSkillId] || []).length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(skillUsedByPrompts[editingSkillId] || []).map((pr) => (
                        <button
                          key={pr.kind}
                          type="button"
                          onClick={() => openPromptEditor(pr.kind)}
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/25"
                        >
                          {pr.label.split(' (')[0]}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                    <button
                      type="button"
                      onClick={handleResetSkill}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white hover:bg-zinc-900"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restaurar padrão da Skill
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveSkill}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gold-500 hover:bg-gold-400 text-black disabled:opacity-60"
                    >
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      Salvar Skill no Banco
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* ================= CONTEÚDO DA ABA: PREVIEW CONTEXTUAL (PROMPT | TÓPICO | SKILL | VARIÁVEL) ================= */
            previewContext === 'topic' ? (
              (() => {
                const topicObj = topics.find((t) => t.id === editingTopicId) || topics[0];
                const rawTopic = topicObj ? getTopicEffectiveContent(topicObj.id) : '';
                const resolvedTopic = rawTopic.replace(/\{\{[A-Z0-9_]+\}\}/g, (m) =>
                  resolveVariableContent(m)
                );
                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-amber-500/35">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            Preview · Tópico
                          </span>
                          <p className="text-xs font-bold text-white truncate">
                            {topicObj?.label || editingTopicId}
                          </p>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Conteúdo exato do tópico salvo no banco de dados (com variáveis de schema expandidas).
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {topicObj && (
                          <button
                            type="button"
                            onClick={() => openTopicEditor(topicObj)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!resolvedTopic}
                          onClick={() => {
                            navigator.clipboard.writeText(resolvedTopic);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 text-black disabled:opacity-50"
                        >
                          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copied ? 'Copiado!' : 'Copiar Tópico'}
                        </button>
                      </div>
                    </div>
                    <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-4 max-h-[58vh] overflow-y-auto">
                      <RichMarkdownPrompt content={resolvedTopic || '(Tópico sem conteúdo)'} />
                    </div>
                  </div>
                );
              })()
            ) : previewContext === 'skill' ? (
              (() => {
                const skillObj = skillsCatalog.find((s) => s.id === editingSkillId) || skillsCatalog[0];
                const skillMd = skillObj
                  ? `### ${skillObj.label}\n**Estilo:** ${skillObj.style}\n\n> ${skillObj.desc}\n\n---\n\n${skillObj.content}`
                  : '';
                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-violet-500/35">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">
                            Preview · Skill
                          </span>
                          <p className="text-xs font-bold text-white truncate">
                            {skillObj?.label || editingSkillId}
                          </p>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Diretrizes exatas desta skill salvas no banco de dados e injetadas nos prompts vinculados.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {skillObj && (
                          <button
                            type="button"
                            onClick={() => openSkillEditor(skillObj)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Editar
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!skillObj?.content}
                          onClick={() => {
                            navigator.clipboard.writeText(skillObj?.content || '');
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 text-black disabled:opacity-50"
                        >
                          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copied ? 'Copiado!' : 'Copiar Skill'}
                        </button>
                      </div>
                    </div>
                    <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-4 max-h-[58vh] overflow-y-auto">
                      <RichMarkdownPrompt content={skillMd || '(Selecione uma skill)'} />
                    </div>
                  </div>
                );
              })()
            ) : previewContext === 'variable' ? (
              (() => {
                const varMeta =
                  PLATFORM_VARIABLES.find((v) => v.varName === selectedVarName) ||
                  PLATFORM_VARIABLES[0];
                const varContent = resolveVariableContent(varMeta.varName);
                const usage = variableUsageMap[varMeta.varName] || { topics: [], prompts: [] };

                return (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-emerald-500/35">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            Preview · Variável
                          </span>
                          <span className="text-xs font-mono font-bold text-emerald-300">
                            {varMeta.varName}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">{varMeta.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(varContent);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 text-black shrink-0"
                      >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copiado!' : 'Copiar Conteúdo'}
                      </button>
                    </div>

                    <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-4 max-h-[50vh] overflow-y-auto">
                      <pre className="text-xs font-mono text-emerald-200/95 leading-relaxed whitespace-pre-wrap">
                        {varContent}
                      </pre>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                          Tópicos que usam ({usage.topics.length})
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {usage.topics.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => selectTopicItem(t, false)}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/25"
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
                          Prompts que usam ({usage.prompts.length})
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {usage.prompts.map((pr) => (
                            <button
                              key={pr.kind}
                              type="button"
                              onClick={() => selectPromptItem(pr.kind, false)}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/25"
                            >
                              {pr.label.split(' (')[0]}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
            (() => {
              const activeText =
                previewDensityView === 'standard' ? compiledPrompt : compiledCompactPrompt;
              const activeSystemText =
                previewDensityView === 'standard' ? compiledSystemPrompt : compiledCompactSystemPrompt;
              const activeUserText =
                previewDensityView === 'standard' ? compiledUserPrompt : compiledCompactUserPrompt;
              const activeTokens =
                previewDensityView === 'standard' ? compiledTokens : compiledCompactTokens;
              const activeMeta =
                previewDensityView === 'standard' ? compiledStandardMeta : compiledCompactMeta;
              const health = getTokenHealth(activeTokens);
              const coverage = activeMeta?.catalogCoverage;

              return (
                <div className="space-y-3">
                  {/* Barra de Auditoria de Tokens + Seletor Standard / Compact / Comparar + Prefix Cache */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-gold-500/35">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-bold text-white">Auditoria do Prompt (Tempo Real · Banco)</p>
                        {!previewLoading && activeTokens > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${health.badgeClass}`}
                          >
                            <Gauge className="w-3 h-3" />
                            {health.label} · ~{activeTokens.toLocaleString('pt-BR')}t ({activeText.length.toLocaleString('pt-BR')} chars)
                          </span>
                        )}
                        {!previewLoading && activeMeta?.prefixCacheHash && (
                          <span
                            title="Hash determinístico do bloco SYSTEM congelado enviado ao vLLM Prefix Cache na GPU L4"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-mono font-bold text-emerald-300"
                          >
                            Cache #{activeMeta.prefixCacheHash} · SYS ~{activeMeta.systemTokensEstimate || 0}t · USR ~{activeMeta.userTokensEstimate || 0}t
                          </span>
                        )}
                        {!previewLoading && compiledSavingsPercent > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-black text-emerald-300">
                            <Zap className="w-3 h-3" />
                            -{compiledSavingsPercent}% em Compact
                          </span>
                        )}
                        {!previewLoading && activeMeta && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] font-mono text-zinc-400">
                            <Layers className="w-3 h-3 text-gold-400" />
                            {activeMeta.catalogItemsInjected} itens
                            {coverage && coverage.stylesInjected > 0
                              ? ` · Estilos ${coverage.stylesInjected}/${coverage.stylesTotal} (100%)`
                              : ''}
                            {coverage && coverage.effectsInjected > 0
                              ? ` · Efeitos ${coverage.effectsInjected}/${coverage.effectsTotal} (100%)`
                              : ''}
                          </span>
                        )}
                      </div>

                      {/* Alternadores: Densidade | Visão SYSTEM+USER | Alvo GPU */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="inline-flex items-center gap-0.5 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800">
                          <button
                            type="button"
                            onClick={() => setPreviewDensityView('compact')}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                              previewDensityView === 'compact'
                                ? 'bg-emerald-500 text-black'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            Compact ({compiledCompactTokens}t)
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewDensityView('standard')}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                              previewDensityView === 'standard'
                                ? 'bg-gold-500 text-black'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            Standard ({compiledTokens}t)
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewDensityView('compare')}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                              previewDensityView === 'compare'
                                ? 'bg-sky-500 text-black'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            <Columns2 className="w-3 h-3" />
                            Comparar
                          </button>
                        </div>

                        {previewDensityView !== 'compare' && (
                          <div className="inline-flex items-center gap-0.5 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800">
                            <button
                              type="button"
                              onClick={() => setPreviewLayoutMode('split')}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                                previewLayoutMode === 'split'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              Execução Real (SYSTEM + USER)
                            </button>
                            <button
                              type="button"
                              onClick={() => setPreviewLayoutMode('unified')}
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                                previewLayoutMode === 'unified'
                                  ? 'bg-zinc-700 text-white'
                                  : 'text-zinc-400 hover:text-white'
                              }`}
                            >
                              Unificado (Cópia)
                            </button>
                          </div>
                        )}

                        <div className="inline-flex items-center gap-0.5 bg-zinc-900 p-0.5 rounded-lg border border-zinc-800">
                          <button
                            type="button"
                            onClick={() => setPreviewExecutionTarget('gemini_json')}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                              previewExecutionTarget === 'gemini_json'
                                ? 'bg-gold-500/20 text-gold-300'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            Padrão (JSON)
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewExecutionTarget('vllm_guided_json')}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                              previewExecutionTarget === 'vllm_guided_json'
                                ? 'bg-purple-500/25 text-purple-200'
                                : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            GPU Guided JSON
                          </button>
                        </div>

                        {currentPrompt && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-[10px] font-semibold text-sky-300">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {PROMPT_USAGE_REF[currentPrompt.kind]?.where}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={previewLoading}
                        onClick={() => handleLoadCompiledPrompt()}
                        title="Recarregar direto do banco de dados"
                        className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${previewLoading ? 'animate-spin' : ''}`} />
                        Atualizar
                      </button>
                      <button
                        type="button"
                        disabled={previewLoading || !activeText}
                        onClick={() => {
                          navigator.clipboard.writeText(activeText);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-gold-600 to-gold-500 hover:brightness-110 text-black shrink-0 disabled:opacity-50"
                      >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copiado!' : `Copiar ${previewDensityView === 'standard' ? 'Standard' : 'Compact'}`}
                      </button>
                    </div>
                  </div>

                  {/* Alerta de Saúde quando > 800 tokens */}
                  {!previewLoading && health.isHeavy && previewDensityView !== 'compare' && (
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-[11px] text-red-200">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                        <span>
                          <strong>Prompt Pesado ({activeTokens} tokens &gt; 800):</strong> o bloco <strong>SYSTEM</strong> (~{activeMeta?.systemTokensEstimate || 0}t) fica em <strong>Prefix Cache na VRAM</strong> da GPU, reduzindo drasticamente o custo nas chamadas seguintes.
                        </span>
                      </div>
                      {previewDensityView === 'standard' && (
                        <button
                          type="button"
                          onClick={() => setPreviewDensityView('compact')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 text-black font-bold text-[10px] shrink-0"
                        >
                          Ver Compact
                        </button>
                      )}
                    </div>
                  )}

                  {previewLoading ? (
                    <div className="rounded-xl bg-zinc-950 border border-zinc-800 py-24 flex flex-col items-center justify-center gap-3 text-zinc-400">
                      <Loader2 className="w-6 h-6 animate-spin text-gold-400" />
                      <p className="text-xs font-semibold text-zinc-300">
                        Compilando blocos SYSTEM (Cache) &amp; USER (Dinâmico) direto do banco...
                      </p>
                    </div>
                  ) : previewDensityView === 'compare' ? (
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                      <div className="rounded-xl bg-zinc-950 border border-zinc-800 overflow-hidden flex flex-col">
                        <div className="px-3 py-2 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/90">
                          <span className="text-[11px] font-bold text-gold-300">
                            Standard · ~{compiledTokens}t (SYS ~{compiledStandardMeta?.systemTokensEstimate || 0}t · USR ~{compiledStandardMeta?.userTokensEstimate || 0}t)
                          </span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${getTokenHealth(compiledTokens).badgeClass}`}>
                            {getTokenHealth(compiledTokens).label}
                          </span>
                        </div>
                        <div className="p-3 max-h-[54vh] overflow-y-auto">
                          <RichMarkdownPrompt content={compiledPrompt} />
                        </div>
                      </div>
                      <div className="rounded-xl bg-zinc-950 border border-emerald-500/35 overflow-hidden flex flex-col">
                        <div className="px-3 py-2 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/90">
                          <span className="text-[11px] font-bold text-emerald-300">
                            Compact · ~{compiledCompactTokens}t (SYS ~{compiledCompactMeta?.systemTokensEstimate || 0}t · USR ~{compiledCompactMeta?.userTokensEstimate || 0}t · -{compiledSavingsPercent}%)
                          </span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${getTokenHealth(compiledCompactTokens).badgeClass}`}>
                            {getTokenHealth(compiledCompactTokens).label}
                          </span>
                        </div>
                        <div className="p-3 max-h-[54vh] overflow-y-auto">
                          <RichMarkdownPrompt content={compiledCompactPrompt} formatCompact />
                        </div>
                      </div>
                    </div>
                  ) : previewLayoutMode === 'split' ? (
                    <div className="space-y-3">
                      <div className="rounded-xl bg-zinc-950 border border-emerald-500/35 overflow-hidden">
                        <div className="px-3.5 py-2 border-b border-emerald-500/20 bg-emerald-500/5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                              1. SYSTEM · Congelado (Prefix Cache VRAM)
                            </span>
                            <span className="text-[10px] font-mono text-emerald-200/80">
                              ~{activeMeta?.systemTokensEstimate || 0} tokens · {activeSystemText.length.toLocaleString('pt-BR')} chars
                              {activeMeta?.prefixCacheHash ? ` · #${activeMeta.prefixCacheHash}` : ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(activeSystemText);
                              setCopied(true);
                              setTimeout(() => setCopied(false), 1800);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-zinc-900 hover:bg-zinc-800 text-emerald-300 border border-emerald-500/30"
                          >
                            <Copy className="w-3 h-3" />
                            Copiar SYSTEM
                          </button>
                        </div>
                        <div className="p-4 max-h-[34vh] overflow-y-auto">
                          <RichMarkdownPrompt
                            content={activeSystemText || '(Vazio)'}
                            formatCompact={previewDensityView === 'compact'}
                          />
                        </div>
                      </div>

                      <div className="rounded-xl bg-zinc-950 border border-amber-500/35 overflow-hidden">
                        <div className="px-3.5 py-2 border-b border-amber-500/20 bg-amber-500/5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/35">
                              2. USER · Dinâmico (Por Vídeo / Lote)
                            </span>
                            <span className="text-[10px] font-mono text-amber-200/80">
                              ~{activeMeta?.userTokensEstimate || 0} tokens · {activeUserText.length.toLocaleString('pt-BR')} chars
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(activeUserText);
                              setCopied(true);
                              setTimeout(() => setCopied(false), 1800);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-zinc-900 hover:bg-zinc-800 text-amber-300 border border-amber-500/30"
                          >
                            <Copy className="w-3 h-3" />
                            Copiar USER
                          </button>
                        </div>
                        <div className="p-4 max-h-[24vh] overflow-y-auto">
                          <RichMarkdownPrompt
                            content={activeUserText || '(Apenas variáveis dinâmicas da chamada em tempo de execução)'}
                            formatCompact={previewDensityView === 'compact'}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-4 max-h-[58vh] overflow-y-auto">
                      <RichMarkdownPrompt
                        content={activeText}
                        formatCompact={previewDensityView === 'compact'}
                      />
                    </div>
                  )}
                </div>
              );
            })()
            )
          )}
        </div>
      </div>
    </div>
  );
}
