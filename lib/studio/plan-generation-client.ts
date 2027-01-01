import type { AiProviderProfile } from '@/types/ai';
import type { PlannedGlobalAssetsBlock } from '@/types/prompt-schemas';
import type { JobManifestAsset } from '@/types/job-queue';

/**
 * Especificações explicitamente travadas/pré-definidas pelo usuário no Modo Rascunho
 * ou resolvidas por linha na Matriz de Escala Reutilizável.
 * Tudo que estiver definido aqui tem precedência absoluta sobre a IA e habilita
 * economia real de processamento (short-circuit 0ms nos micro-grupos M2..M7).
 */
export interface UserLockedPlanSpecs {
  // Visual & Estrutura
  modelId?: string;
  styleId?: string;
  selectedEffectIds?: string[];
  primaryColor?: string;
  secondaryColor?: string;
  sceneBg?: string;
  typography?: string;
  captionThemeId?: string;
  narrativeFormat?: string;

  // Formato & Ritmo
  formatLocked?: boolean;
  aspectRatio?: '9:16' | '16:9' | '1:1';
  durationSec?: number;
  sceneDurationSec?: number;
  fps?: number;
  platform?: string;
  hookStyle?: string;
  cutPacing?: string;

  // Motion & Regras Visuais
  motionLocked?: boolean;
  motionIntensity?: string;
  transitions?: string[];
  imageType?: string;
  syncSubtitles?: boolean;
  endCard?: boolean;
  allowPolymorphicCreativeSlots?: boolean;
  allowDynamicEffectExtension?: boolean;

  // Roteiro & Narração
  fullNarrationLocked?: boolean;
  fullNarration?: string;
  voiceLib?: string;
  ttsVoice?: string;
  ttsSpeed?: string;
  ttsTone?: string;
  pronunciation?: string;

  // Trilha & Áudio
  includeBgm?: boolean;
  bgmTrackId?: string;
  bgmType?: string;
  bgmStyle?: string;
  sfxLevel?: string;
  bgmDucking?: string;

  // Briefing & Estratégia
  audience?: string;
  region?: string;
  objective?: string;
  ctaText?: string;
  strategy?: {
    pillar?: string;
    persona?: string;
    funnel_stage?: string;
  };

  // Mídias da Biblioteca & Ativos Globais (Etapa 5)
  manifestAssets?: JobManifestAsset[];
  globalAssetsLocked?: boolean;
  plannedGlobalAssets?: PlannedGlobalAssetsBlock;

  // Entrega
  visualGenerationMode?: 'code' | 'generative';
  renderEngine?: string;
  visualQa?: boolean;
  extraNotes?: string;
}

export interface ScaleVariableAxes {
  styleIds: string[];
  modelIds: string[];
  effectGroups: string[][];
  visualGenerationModes: Array<'code' | 'generative'>;
  durationsSec: number[];
  objectives: string[];
  narrationTones: string[];
  bgmTypes: string[];
  bgmTrackIds: string[];
}

export interface ScaleResolvedItemVars {
  theme?: string;
  topic?: string | null;
  styleId?: string;
  modelId?: string;
  selectedEffectIds?: string[];
  visualGenerationMode: 'code' | 'generative';
  durationSec: number;
  sceneDurationSec: number;
  objective?: string;
  narrationTone?: string;
  bgmType?: string;
  bgmTrackId?: string;
}

export interface ScaleMatrixRow {
  index: number;
  total: number;
  label: string;
  topic?: string | null;
  resolvedVars: ScaleResolvedItemVars;
}

export interface UnifiedPlanGenerateInput {
  uid: string;
  brandId: string;
  planId?: string;
  sourceCollection?: 'plans' | 'scheduled_jobs';
  title: string;
  idea: string;
  promptText?: string;
  objective?: string;
  durationSec?: number;
  sceneDurationSec?: number;
  minScenes?: number;
  visualGenerationMode?: 'code' | 'generative';
  aspectRatio?: string;
  fps?: number;
  styleId?: string;
  modelId?: string;
  selectedEffectIds?: string[];
  narrationTone?: string;
  bgmType?: string;
  includeBgm?: boolean;
  providerProfile?: AiProviderProfile;
  llmModel?: string;
  isAdmin?: boolean;
  onlyScenes?: boolean;
  fullNarration?: string;
  storyboardStrategy?: string;
  streamProgress?: boolean;
  useMicroGroups?: boolean;
  userLockedSpecs?: UserLockedPlanSpecs;
  scaleBlueprintId?: string;
  batchId?: string;
  attachments?: Array<{ url: string; mimeType?: string; filename?: string }>;
  testConfig?: { count: number; pillars: string[] };
}

/**
 * Detecta duração explícita mencionada no texto do usuário (ex.: "90 segundos", "2 minutos", "120s", "5 min").
 * Retorna fallbackSec se não encontrar uma duração válida (10s a 600s).
 */
export function detectDurationFromText(text: string, fallbackSec: number): number {
  const clean = String(text || '');
  const minMatch = clean.match(/\b(\d+(?:[.,]\d+)?)\s*(?:minuto|minutos|min|m)\b/i);
  if (minMatch) {
    const mins = parseFloat(minMatch[1].replace(',', '.'));
    if (mins >= 0.25 && mins <= 10) return Math.round(mins * 60);
  }
  const secMatch = clean.match(/\b(\d{2,3})\s*(?:segundo|segundos|seg|s)\b/i);
  if (secMatch) {
    const secs = parseInt(secMatch[1], 10);
    if (secs >= 10 && secs <= 600) return secs;
  }
  return fallbackSec;
}

function countWordsSimple(text?: string): number {
  return String(text || '').trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Calcula exatamente quais micro-grupos (M2..M7) serão pulados em 0ms pela pré-definição do Rascunho.
 * Compartilhado entre frontend (/create) e backend (stage1-micro-orchestrator) para transparência 100%.
 */
export function computeEstimatedSkippedGroups(locked?: UserLockedPlanSpecs): {
  m2Narration: boolean;
  m3StyleLook: boolean;
  m4FormatPacing: boolean;
  m5MotionRules: boolean;
  m6AudioDesign: boolean;
  m7GlobalAssets: boolean;
  skippedCount: number;
  labels: string[];
} {
  if (!locked) {
    return {
      m2Narration: false,
      m3StyleLook: false,
      m4FormatPacing: false,
      m5MotionRules: false,
      m6AudioDesign: false,
      m7GlobalAssets: false,
      skippedCount: 0,
      labels: [],
    };
  }
  const m2Narration =
    Boolean(locked.fullNarrationLocked) && countWordsSimple(locked.fullNarration) >= 12;
  const m3StyleLook = Boolean(
    (locked.styleId && locked.styleId !== 'automatico') ||
      (locked.modelId && locked.modelId !== 'automatico')
  );
  const m4FormatPacing = Boolean(
    locked.formatLocked &&
      locked.aspectRatio &&
      typeof locked.durationSec === 'number' &&
      locked.durationSec >= 10
  );
  const m5MotionRules = Boolean(
    locked.motionLocked &&
      locked.motionIntensity &&
      Array.isArray(locked.transitions) &&
      locked.transitions.length > 0
  );
  const m6AudioDesign =
    locked.includeBgm === false ||
    Boolean(locked.bgmTrackId && locked.bgmTrackId !== 'automatico');
  const m7GlobalAssets = Boolean(
    locked.globalAssetsLocked &&
      locked.plannedGlobalAssets &&
      ((locked.plannedGlobalAssets.assets?.length || 0) > 0 ||
        (locked.plannedGlobalAssets.reusedAssets?.length || 0) > 0)
  );

  const labels: string[] = [];
  if (m2Narration) labels.push('P1.2 Narração (Lyra)');
  if (m3StyleLook) labels.push('P1.3 Estilo & Look (Prism)');
  if (m4FormatPacing) labels.push('P1.4 Formato & Cadência (Atlas)');
  if (m5MotionRules) labels.push('P1.5 Motion & Visual (Kael)');
  if (m6AudioDesign) labels.push('P1.6 Trilha & Áudio (Sonic)');
  if (m7GlobalAssets) labels.push('P1.7 Ativos Globais (Nova)');

  return {
    m2Narration,
    m3StyleLook,
    m4FormatPacing,
    m5MotionRules,
    m6AudioDesign,
    m7GlobalAssets,
    skippedCount: labels.length,
    labels,
  };
}

/**
 * Expande uma Receita de Escala Reutilizável em linhas concretas (`#1 .. #N`, máximo 200),
 * suportando distribuição rotativa equilibrada (`zip_cycle`) ou matriz combinatória A×B (`cartesian`).
 */
export function expandScaleMatrix(params: {
  combinationMode: 'zip_cycle' | 'cartesian';
  targetCount: number;
  macroTheme: string;
  topics: string[];
  baseDefaults: {
    styleId?: string;
    modelId?: string;
    selectedEffectIds?: string[];
    visualGenerationMode?: 'code' | 'generative';
    durationSec?: number;
    sceneDurationSec?: number;
    objective?: string;
    narrationTone?: string;
    bgmType?: string;
    bgmTrackId?: string;
  };
  axes: Partial<ScaleVariableAxes>;
  maxItems?: number;
}): ScaleMatrixRow[] {
  const maxItems = Math.max(2, Math.min(200, params.maxItems || 200));
  const cleanTopics = (params.topics || []).map((t) => t.trim()).filter(Boolean);
  const styleList = (params.axes.styleIds || []).filter((s) => s && s !== 'automatico');
  const modelList = (params.axes.modelIds || []).filter((m) => m && m !== 'automatico');
  const effectGroupList = (params.axes.effectGroups || []).filter((g) => Array.isArray(g) && g.length > 0);
  const visualModeList: Array<'code' | 'generative'> =
    params.axes.visualGenerationModes && params.axes.visualGenerationModes.length > 0
      ? params.axes.visualGenerationModes
      : [params.baseDefaults.visualGenerationMode || 'code'];
  const durationList =
    params.axes.durationsSec && params.axes.durationsSec.length > 0
      ? params.axes.durationsSec.filter((d) => Number.isFinite(d) && d >= 10)
      : [params.baseDefaults.durationSec || 30];
  const objectiveList = (params.axes.objectives || []).filter((v) => v && v !== 'automatico');
  const toneList = (params.axes.narrationTones || []).filter((v) => v && v !== 'automatico');
  const bgmTypeList = (params.axes.bgmTypes || []).filter((v) => v && v !== 'automatico');
  const bgmTrackList = (params.axes.bgmTrackIds || []).filter((v) => v && v !== 'automatico');

  const sceneDur = Math.max(2, Math.min(10, Number(params.baseDefaults.sceneDurationSec || 5)));

  if (params.combinationMode === 'cartesian') {
    const tPool: Array<string | null> = cleanTopics.length > 0 ? cleanTopics : [null];
    const sPool: Array<string | undefined> =
      styleList.length > 0
        ? styleList
        : [params.baseDefaults.styleId && params.baseDefaults.styleId !== 'automatico' ? params.baseDefaults.styleId : undefined];
    const mPool: Array<string | undefined> =
      modelList.length > 0
        ? modelList
        : [params.baseDefaults.modelId && params.baseDefaults.modelId !== 'automatico' ? params.baseDefaults.modelId : undefined];
    const ePool: Array<string[] | undefined> =
      effectGroupList.length > 0
        ? effectGroupList
        : [params.baseDefaults.selectedEffectIds && params.baseDefaults.selectedEffectIds.length > 0 ? params.baseDefaults.selectedEffectIds : undefined];
    const oPool: Array<string | undefined> =
      objectiveList.length > 0 ? objectiveList : [params.baseDefaults.objective];
    const tonePool: Array<string | undefined> =
      toneList.length > 0 ? toneList : [params.baseDefaults.narrationTone];
    const bgmPool: Array<string | undefined> =
      bgmTypeList.length > 0 ? bgmTypeList : [params.baseDefaults.bgmType];

    const rawCombos: ScaleResolvedItemVars[] = [];
    outer: for (const topic of tPool) {
      for (const styleId of sPool) {
        for (const modelId of mPool) {
          for (const selectedEffectIds of ePool) {
            for (const visualGenerationMode of visualModeList) {
              for (const durationSec of durationList) {
                for (const objective of oPool) {
                  for (const narrationTone of tonePool) {
                    for (const bgmType of bgmPool) {
                      rawCombos.push({
                        theme: params.macroTheme.trim() || undefined,
                        topic,
                        styleId,
                        modelId,
                        selectedEffectIds,
                        visualGenerationMode,
                        durationSec,
                        sceneDurationSec: sceneDur,
                        objective: objective && objective !== 'automatico' ? objective : undefined,
                        narrationTone:
                          narrationTone && narrationTone !== 'automatico' ? narrationTone : undefined,
                        bgmType: bgmType && bgmType !== 'automatico' ? bgmType : undefined,
                        bgmTrackId:
                          bgmTrackList.length > 0
                            ? bgmTrackList[rawCombos.length % bgmTrackList.length]
                            : params.baseDefaults.bgmTrackId,
                      });
                      if (rawCombos.length >= maxItems) break outer;
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    const total = rawCombos.length;
    return rawCombos.map((rv, idx) => ({
      index: idx + 1,
      total,
      label: rv.topic
        ? `#${idx + 1} · ${rv.topic.slice(0, 42)}`
        : `#${idx + 1} · ${rv.styleId || 'Auto'} · ${rv.durationSec}s`,
      topic: rv.topic || null,
      resolvedVars: rv,
    }));
  }

  // Modo Rotativo Equilibrado (`zip_cycle`)
  const count = Math.max(
    2,
    Math.min(
      maxItems,
      cleanTopics.length > 0 ? cleanTopics.length : Math.max(2, Number(params.targetCount || 5))
    )
  );
  const rows: ScaleMatrixRow[] = [];
  for (let i = 0; i < count; i++) {
    const topic = cleanTopics[i] || null;
    const styleId =
      styleList.length > 0
        ? styleList[i % styleList.length]
        : params.baseDefaults.styleId && params.baseDefaults.styleId !== 'automatico'
          ? params.baseDefaults.styleId
          : undefined;
    const modelId =
      modelList.length > 0
        ? modelList[i % modelList.length]
        : params.baseDefaults.modelId && params.baseDefaults.modelId !== 'automatico'
          ? params.baseDefaults.modelId
          : undefined;
    const selectedEffectIds =
      effectGroupList.length > 0
        ? effectGroupList[i % effectGroupList.length]
        : params.baseDefaults.selectedEffectIds && params.baseDefaults.selectedEffectIds.length > 0
          ? params.baseDefaults.selectedEffectIds
          : undefined;
    const visualGenerationMode = visualModeList[i % visualModeList.length] || 'code';
    const durationSec = durationList[i % durationList.length] || 30;
    const objective =
      objectiveList.length > 0
        ? objectiveList[i % objectiveList.length]
        : params.baseDefaults.objective && params.baseDefaults.objective !== 'automatico'
          ? params.baseDefaults.objective
          : undefined;
    const narrationTone =
      toneList.length > 0
        ? toneList[i % toneList.length]
        : params.baseDefaults.narrationTone && params.baseDefaults.narrationTone !== 'automatico'
          ? params.baseDefaults.narrationTone
          : undefined;
    const bgmType =
      bgmTypeList.length > 0
        ? bgmTypeList[i % bgmTypeList.length]
        : params.baseDefaults.bgmType && params.baseDefaults.bgmType !== 'automatico'
          ? params.baseDefaults.bgmType
          : undefined;
    const bgmTrackId =
      bgmTrackList.length > 0
        ? bgmTrackList[i % bgmTrackList.length]
        : params.baseDefaults.bgmTrackId && params.baseDefaults.bgmTrackId !== 'automatico'
          ? params.baseDefaults.bgmTrackId
          : undefined;

    rows.push({
      index: i + 1,
      total: count,
      label: topic ? `#${i + 1} · ${topic.slice(0, 42)}` : `Vídeo ${i + 1}/${count}`,
      topic,
      resolvedVars: {
        theme: params.macroTheme.trim() || undefined,
        topic,
        styleId,
        modelId,
        selectedEffectIds,
        visualGenerationMode,
        durationSec,
        sceneDurationSec: sceneDur,
        objective,
        narrationTone,
        bgmType,
        bgmTrackId,
      },
    });
  }
  return rows;
}

/**
 * Helper único de frontend para montar o payload de /api/studio/plans/generate.
 * Garante 100% de consistência de duração, contagem de palavras, sceneDurationSec,
 * useMicroGroups (8 especialistas) e userLockedSpecs (short-circuit 0ms).
 */
export function buildUnifiedPlanGeneratePayload(input: UnifiedPlanGenerateInput) {
  const durationSec = Math.max(10, Number(input.durationSec) || 30);
  const sceneDurationSec = Math.max(2, Number(input.sceneDurationSec) || 5);
  const minWords = Math.max(15, Math.round(durationSec * 2.3));
  const maxWords = Math.max(25, Math.round(durationSec * 2.7));

  const durationRule = `Duração alvo obrigatória: ${durationSec}s (${minWords} a ${maxWords} palavras contínuas em fullNarration · cadência ${sceneDurationSec}s/cena).`;
  const promptText = input.promptText
    ? `${input.promptText}\n\n${durationRule}`
    : durationRule;

  return {
    uid: input.uid,
    brandId: input.brandId,
    planId: input.planId || undefined,
    sourceCollection: input.sourceCollection,
    promptText,
    title: input.title,
    idea: input.idea,
    objective: input.objective && input.objective !== 'automatico' ? input.objective : undefined,
    durationSec,
    sceneDurationSec,
    minScenes: input.minScenes,
    visualGenerationMode: input.visualGenerationMode || 'code',
    aspectRatio: input.aspectRatio || '9:16',
    fps: input.fps || 30,
    styleId: input.styleId && input.styleId !== 'automatico' ? input.styleId : undefined,
    modelId: input.modelId && input.modelId !== 'automatico' ? input.modelId : undefined,
    selectedEffectIds: input.selectedEffectIds,
    narrationTone:
      input.narrationTone && input.narrationTone !== 'automatico' ? input.narrationTone : undefined,
    bgmType: input.bgmType && input.bgmType !== 'automatico' ? input.bgmType : undefined,
    includeBgm: input.includeBgm ?? true,
    providerProfile: input.providerProfile || 'self_hosted_oss',
    llmModel: input.llmModel,
    isAdmin: Boolean(input.isAdmin),
    onlyScenes: Boolean(input.onlyScenes),
    fullNarration: input.fullNarration,
    storyboardStrategy: input.storyboardStrategy,
    streamProgress: Boolean(input.streamProgress),
    useMicroGroups: input.useMicroGroups !== false,
    userLockedSpecs: input.userLockedSpecs,
    scaleBlueprintId: input.scaleBlueprintId,
    batchId: input.batchId,
    attachments: input.attachments,
    testConfig: input.testConfig,
  };
}
