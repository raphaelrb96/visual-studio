/**
 * Fonte Única da Verdade — Contratos de Tipagem e Schemas JSON dos Prompts do Video Turbo (v13.0)
 *
 * TODOS os schemas de retorno de IA (`PROMPT_RESPONSE_SCHEMAS`) e interfaces TypeScript
 * correspondentes vivem neste arquivo.
 *
 * Consumidores diretos:
 * - `lib/prompts/universal-prompt-engine.ts` (Motor Universal Cloud-First)
 * - `app/(dashboard)/create/page.tsx` (Prévia da Etapa 1 / Etapa 2 no front)
 * - `app/api/studio/plans/generate/route.ts` (Parser e persistência no Firestore)
 * - `lib/planning-db.ts` (Tipagem oficial de `PlannedJobRecord`)
 * - `docs/PROMPT_SCHEMAS_REFERENCE.md` e `docs/firestore-schema.md`
 */

import type { CaptionThemeId } from '@/lib/animated-text';
import type { CharacterActionKind } from '@/lib/procedural-world';
import type { VideoNarrativeFormat } from '@/lib/video-models';

export type PromptDensity = 'standard' | 'compact';

export type PromptExecutionTarget = 'vllm_guided_json' | 'gemini_json' | 'manual_copy';

export interface CompiledPromptCatalogCoverage {
  stylesTotal: number;
  stylesInjected: number;
  effectsTotal: number;
  effectsInjected: number;
}

export interface CompiledPromptMetadata {
  promptKind: string;
  promptDensity: PromptDensity;
  executionTarget?: PromptExecutionTarget;
  estimatedTokensIn: number;
  systemTokensEstimate?: number;
  userTokensEstimate?: number;
  prefixCacheHash?: string;
  catalogItemsInjected: number;
  deduplicatedTopicsCount: number;
  catalogCoverage?: CompiledPromptCatalogCoverage;
}

export type UniversalPromptKind =
  | 'planning'
  | 'planning_m1_identity'
  | 'planning_m2_narration'
  | 'planning_m3_style_look'
  | 'planning_m4_format_pacing'
  | 'planning_m5_motion_visual_rules'
  | 'planning_m6_audio_design'
  | 'planning_m7_global_assets'
  | 'planning_m8_social_delivery_qa'
  | 'planning_scenes_batch'
  | 'worker_job'
  | 'scene_enrichment'
  | 'effect_create_edit'
  | 'model_create_edit'
  | 'world_create_edit'
  | 'character_create_edit'
  | 'object_create_edit'
  | 'style_create_edit'
  | 'animated_text_create_edit'
  | 'reference_extract_8in1'
  | 'temporary_model_audio'
  | 'noble_assets'
  | 'polish_qa'
  | 'queue_dispatch'
  | 'brand_enrich'
  | 'narration_expand'
  | 'bgm_selection'
  | 'image_generation_envelope'
  | 'video_generation_envelope'
  | 'procedural_generation_envelope';

// ============================================================================
// 1. ETAPA 1 — PLANEJAMENTO GERAL (`planning`)
// ============================================================================

export interface PlanningBriefingSchema {
  brandOrTopic: string;
  mainMessage: string;
  audience: string;
  region: string;
  objective: string;
  ctaText: string;
  pronunciation?: string;
}

export interface PlanningFormatSchema {
  aspectRatio: '9:16' | '16:9' | '1:1';
  platform: string;
  fps: number;
  durationSec: number;
  sceneDurationSec: number;
  hookStyle: string;
  cutPacing: string;
  motionIntensity: 'Sutil' | 'Média' | 'Alta' | string;
  transitions: string[];
  syncSubtitles: boolean;
  endCard: boolean;
}

export interface PlanningVisualSchema {
  primaryColor: string;
  secondaryColor: string;
  sceneBg: string;
  imageType: string;
  logoPath: string;
  heroCharacterId: string | null;
  heroAction: CharacterActionKind | string;
  heroEnvironmentId: string | null;
  searchArchiveOrg: boolean;
  allowPolymorphicCreativeSlots: boolean;
  allowDynamicEffectExtension: boolean;
}

export interface PlanningNarrationSchema {
  voice: string;
  rate: string;
  tone: string;
}

export interface PlanningAudioSchema {
  includeBgm: boolean;
  bgmType: string;
  bgmStyle: string;
  bgmRoute: string | null;
  sfxLevel: string;
  bgmDucking: string;
}

export interface PlanningStrategySchema {
  pillar: string;
  persona: string;
  funnel_stage: string;
  storyboardStrategy: string;
}

/**
 * Copy pronta para publicação nas redes sociais (Reels, TikTok, Shorts, YouTube).
 * Sempre 3 variações de título, 3 descrições curtas e 3 descrições longas.
 */
export interface SocialPublicationCopySchema {
  titleSuggestions: [string, string, string] | string[];
  shortDescriptionSuggestions: [string, string, string] | string[];
  longDescriptionSuggestions: [string, string, string] | string[];
  hashtags?: string[];
}

export interface PlanningProductionSchema {
  renderEngine: string;
  visualQa: boolean;
  extraNotes: string;
}

export interface PlanningDeliverySchema {
  priority: 'high' | 'medium' | 'low';
  outputFilename: string;
  scheduledFor: string;
}

export interface PlannedGlobalAssetItem {
  label: string;
  kind: 'environment' | 'character' | 'object' | 'image' | 'video' | 'overlay';
  prompt: string;
  model?: string;
}

export interface PlannedReusedAssetItem {
  assetId: string;
  label: string;
  kind: string;
  reason: string;
}

export interface PlannedGlobalAssetsBlock {
  colorPaletteApplied: 'auto' | 'brand' | 'style' | 'neutral';
  reusedAssets: PlannedReusedAssetItem[];
  assets: PlannedGlobalAssetItem[];
}

export interface SceneMediaBindingPlan {
  type: 'image' | 'video' | 'environment' | 'character' | 'object';
  source: 'library' | 'generate';
  assetUrl?: string;
  prompt?: string;
}

export interface SceneEnrichmentPlanBlock {
  variablesOverride?: {
    headline?: string;
    subtitle?: string;
    badge?: string;
    items?: string[];
  };
  mediaBindings?: Record<string, SceneMediaBindingPlan>;
  colorContrast?: {
    contrastBoost?: number;
    brightness?: number;
    overlayOpacity?: number;
  };
  appliedGlobalAssets?: string[];
}

export interface PlanningGeneralOutput {
  title: string;
  idea: string;
  styleId: string;
  modelId: string | null;
  narrativeFormat: VideoNarrativeFormat;
  captionThemeId: CaptionThemeId;
  typography: string;
  fullNarration: string;
  briefing: PlanningBriefingSchema;
  format: PlanningFormatSchema;
  visual: PlanningVisualSchema;
  narration: PlanningNarrationSchema;
  audio: PlanningAudioSchema;
  strategy: PlanningStrategySchema;
  socialPublication: SocialPublicationCopySchema;
  production: PlanningProductionSchema;
  delivery: PlanningDeliverySchema;
  brandAssets: string[];
  plannedGlobalAssets?: PlannedGlobalAssetsBlock;
}

// ============================================================================
// 2. ETAPA 2 — PLANO DE CENAS EM LOTE (`planning_scenes_batch`)
// ============================================================================

export interface PlanningSceneItemSchema {
  order: number;
  title: string;
  act: 'hook' | 'tension' | 'demo' | 'proof' | 'climax' | 'cta';
  startSec: number;
  endSec: number;
  sceneSpeed: 'normal' | 'fast' | 'slow';
  effectId: string;
  worldId?: string;
  characterIds: string[];
  propIds: string[];
  sfxRoles: string[];
  cameraMove: 'dolly-in' | 'pan-right' | 'ken-burns' | 'static' | string;
  transitionIn: string;
  spoken: string;
  onScreenText: string;
  visualIntent: string;
  enrichmentPlan?: SceneEnrichmentPlanBlock;
}

export interface PlanningScenesBatchOutput {
  scenes: PlanningSceneItemSchema[];
}

// ============================================================================
// 3. BUILDER DINÂMICO DO SCHEMA DA ETAPA 1 (USADO NO FRONT E NO MOTOR UNIVERSAL)
// ============================================================================

export interface PlanningSchemaHintOverrides {
  typography?: string;
  brandOrTopic?: string;
  mainMessage?: string;
  audience?: string;
  region?: string;
  objective?: string;
  ctaText?: string;
  pronunciation?: string;
  aspectRatio?: string;
  platform?: string;
  fps?: number;
  durationSec?: number;
  sceneDurationSec?: number;
  hookStyle?: string;
  cutPacing?: string;
  motionIntensity?: string;
  transitions?: string[];
  syncSubtitles?: boolean;
  endCard?: boolean;
  primaryColor?: string;
  secondaryColor?: string;
  sceneBg?: string;
  imageType?: string;
  logoPath?: string;
  heroCharacterId?: string | null;
  heroAction?: string;
  heroEnvironmentId?: string | null;
  searchArchiveOrg?: boolean;
  allowPolymorphicCreativeSlots?: boolean;
  allowDynamicEffectExtension?: boolean;
  ttsVoice?: string;
  ttsSpeed?: string;
  ttsTone?: string;
  includeBgm?: boolean;
  bgmType?: string;
  bgmStyle?: string;
  sfxLevel?: string;
  bgmDucking?: string;
  pillar?: string;
  persona?: string;
  funnelStage?: string;
  renderEngine?: string;
  visualQa?: boolean;
  extraNotes?: string;
  outputFilename?: string;
  scheduledFor?: string;
}

export function buildPlanningGeneralSchemaJson(h: PlanningSchemaHintOverrides = {}): string {
  const esc = (v?: unknown, fallback = ''): string => {
    const raw = v === undefined || v === null || v === '' ? fallback : v;
    const str =
      typeof raw === 'string'
        ? raw
        : typeof raw === 'number' || typeof raw === 'boolean'
          ? String(raw)
          : JSON.stringify(raw);
    return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ');
  };
  const transitionsJson = JSON.stringify(
    h.transitions && h.transitions.length > 0 ? h.transitions : ['Corte seco', 'Whip pan']
  );

  return `{
  "title": "Título magnético e curto do vídeo (máx 60 chars)",
  "idea": "Resumo estratégico em 2–3 frases (gancho, virada narrativa e resultado prometido)",
  "styleId": "id_unico_do_estilo_para_o_video_inteiro",
  "modelId": "id_do_modelo_base_ou_null",
  "narrativeFormat": "viral-short | cartoon-story | documentary | short-film | explainer",
  "captionThemeId": "hormozi-pop | vox-editorial | neon-outline | glass-minimal | kinetic-stamp | mono-terminal | cinema-subtitle | comic-burst | editorial-serif | minimal-bar",
  "typography": "${esc(h.typography, 'Nome da tipografia ou Seguir o modelo')}",
  "fullNarration": "Narração contínua natural em PT-BR sem cortes e sem clichês de IA",
  "briefing": {
    "brandOrTopic": "${esc(h.brandOrTopic, 'Marca ou assunto principal')}",
    "mainMessage": "${esc(h.mainMessage, 'Mensagem central / tese principal que o espectador precisa lembrar')}",
    "audience": "${esc(h.audience, 'Público-alvo específico (quem assiste e qual dor sente)')}",
    "region": "${esc(h.region, 'Brasil (Nacional)')}",
    "objective": "${esc(h.objective, 'Vender / gerar conversão | Educar / autoridade | Atrair seguidores')}",
    "ctaText": "${esc(h.ctaText, 'Chamada para ação final direta e acionável')}",
    "pronunciation": "${esc(h.pronunciation, '')}"
  },
  "format": {
    "aspectRatio": "${esc(h.aspectRatio, '9:16 | 16:9 | 1:1')}",
    "platform": "${esc(h.platform, 'Reels, TikTok e Shorts')}",
    "fps": ${h.fps ?? 30},
    "durationSec": ${h.durationSec ?? 60},
    "sceneDurationSec": ${h.sceneDurationSec ?? 5},
    "hookStyle": "${esc(h.hookStyle, 'Pergunta direta ao espectador | Dado chocante | Dor + Promessa')}",
    "cutPacing": "${esc(h.cutPacing, '1.0s Micro-cuts | Dinâmico | Calmo')}",
    "motionIntensity": "${esc(h.motionIntensity, 'Sutil | Média | Alta')}",
    "transitions": ${transitionsJson},
    "syncSubtitles": ${h.syncSubtitles ?? true},
    "endCard": ${h.endCard ?? true}
  },
  "visual": {
    "primaryColor": "${esc(h.primaryColor, '')}",
    "secondaryColor": "${esc(h.secondaryColor, '')}",
    "sceneBg": "${esc(h.sceneBg, 'Seguir o modelo (alternar claro e escuro)')}",
    "imageType": "${esc(h.imageType, 'Foto realista de estúdio')}",
    "logoPath": "${esc(h.logoPath, '')}",
    "heroCharacterId": ${h.heroCharacterId ? `"${esc(h.heroCharacterId)}"` : 'null'},
    "heroAction": "${esc(h.heroAction, 'talk-gesture')}",
    "heroEnvironmentId": ${h.heroEnvironmentId ? `"${esc(h.heroEnvironmentId)}"` : 'null'},
    "searchArchiveOrg": ${h.searchArchiveOrg ?? true},
    "allowPolymorphicCreativeSlots": ${h.allowPolymorphicCreativeSlots ?? true},
    "allowDynamicEffectExtension": ${h.allowDynamicEffectExtension ?? true}
  },
  "narration": {
    "voice": "${esc(h.ttsVoice, 'pt-BR-AntonioNeural')}",
    "rate": "${esc(h.ttsSpeed, '1.0x')}",
    "tone": "${esc(h.ttsTone, 'Confiante, direto e natural')}"
  },
  "audio": {
    "includeBgm": ${h.includeBgm ?? true},
    "bgmType": "${esc(h.bgmType, 'automatico')}",
    "bgmStyle": "${esc(h.bgmStyle, 'Leve, moderna e comercial')}",
    "bgmRoute": "string (rota da trilha) ou null",
    "sfxLevel": "${esc(h.sfxLevel, 'SFX nativo pré-definido de cada efeito (100% sincronizado)')}",
    "bgmDucking": "${esc(h.bgmDucking, '-12 dB durante a fala')}"
  },
  "strategy": {
    "pillar": "${esc(h.pillar, 'Educação & Tutorial | Prova Social & Cases | Oferta Direta & Conversão')}",
    "persona": "${esc(h.persona, 'Decisor / Empreendedor')}",
    "funnel_stage": "${esc(h.funnelStage, 'Topo (Atração) | Meio (Consideração) | Fundo (Conversão)')}",
    "storyboardStrategy": "Resumo da linha narrativa, curva de retenção e ritmo visual para guiar a Etapa 2 (Lotes de Cenas)"
  },
  "socialPublication": {
    "titleSuggestions": [
      "Sugestão de título 1 (gancho direto e alto CTR)",
      "Sugestão de título 2 (curiosidade / quebra de padrão)",
      "Sugestão de título 3 (benefício claro / autoridade)"
    ],
    "shortDescriptionSuggestions": [
      "Descrição curta 1 (1–2 linhas para Reels/TikTok/Shorts com CTA)",
      "Descrição curta 2 (1–2 linhas focada em dor + solução)",
      "Descrição curta 3 (1–2 linhas com pergunta para gerar comentários)"
    ],
    "longDescriptionSuggestions": [
      "Descrição longa 1 (storytelling completo + bullets de valor + CTA + hashtags)",
      "Descrição longa 2 (contexto educativo aprofundado + prova + CTA + hashtags)",
      "Descrição longa 3 (copy persuasiva de conversão + objeções respondidas + CTA + hashtags)"
    ],
    "hashtags": ["#videoturbo", "#marketingdigital", "#ia"]
  },
  "production": {
    "renderEngine": "${esc(h.renderEngine, 'HyperFrames (Apache 2.0)')}",
    "visualQa": ${h.visualQa ?? true},
    "extraNotes": "${esc(h.extraNotes, '')}"
  },
  "delivery": {
    "priority": "high | medium | low",
    "outputFilename": "${esc(h.outputFilename, 'YYYY-MM-DD_CANAL_TEMA_v01.mp4')}",
    "scheduledFor": "${esc(h.scheduledFor, '')}"
  },
  "brandAssets": ["brandRoute:..."],
  "plannedGlobalAssets": {
    "colorPaletteApplied": "auto | brand | style | neutral",
    "reusedAssets": [
      {
        "assetId": "id_exato_do_favorito_ou_essencial_da_marca",
        "label": "Nome do ativo reutilizado",
        "kind": "environment | character | object | image | video",
        "reason": "Por que este ativo se encaixa no vídeo"
      }
    ],
    "assets": [
      {
        "label": "string",
        "kind": "environment | character | object | image | video | overlay",
        "prompt": "string"
      }
    ]
  }
}`;
}

// ============================================================================
// 4. REGISTRO UNIFICADO DE SCHEMAS JSON ENRIQUECIDOS PARA TODOS OS 19 PROMPTS
// ============================================================================

export const PROMPT_RESPONSE_SCHEMAS: Record<UniversalPromptKind, string> = {
  planning: buildPlanningGeneralSchemaJson(),
  planning_m1_identity: `{"title":"","idea":"","narrativeFormat":"viral-short","briefing":{"brandOrTopic":"","audience":"","region":"","objective":"","pronunciation":""},"strategy":{"pillar":"","persona":"","funnel_stage":"topo","storyboardStrategy":""}}`,
  planning_m2_narration: `{"fullNarration":"","narration":{"voice":"","rate":"1.0x","tone":""},"briefing":{"mainMessage":"","ctaText":""}}`,
  planning_m3_style_look: `{"styleId":"","modelId":null,"captionThemeId":"hormozi-pop","typography":"","visual":{"primaryColor":"","secondaryColor":"","sceneBg":""}}`,
  planning_m4_format_pacing: `{"format":{"aspectRatio":"9:16","platform":"reels","fps":30,"durationSec":60,"sceneDurationSec":5,"hookStyle":"","cutPacing":"medio"}}`,
  planning_m5_motion_visual_rules: `{"format":{"motionIntensity":"Média","transitions":[""],"syncSubtitles":true,"endCard":true},"visual":{"imageType":"","heroAction":"","allowPolymorphicCreativeSlots":true}}`,
  planning_m6_audio_design: `{"audio":{"includeBgm":true,"bgmType":"","bgmStyle":"","bgmRoute":null,"sfxLevel":"Equilibrado","bgmDucking":"-12 dB durante a fala"}}`,
  planning_m7_global_assets: `{"plannedGlobalAssets":{"colorPaletteApplied":"auto","reusedAssets":[],"assets":[{"label":"","kind":"environment","prompt":""}]},"brandAssets":[],"visual":{"heroCharacterId":null,"heroEnvironmentId":null}}`,
  planning_m8_social_delivery_qa: `{"socialPublication":{"titleSuggestions":["","",""],"shortDescriptionSuggestions":["","",""],"longDescriptionSuggestions":["","",""],"hashtags":[""]},"production":{"renderEngine":"HyperFrames","visualQa":true,"extraNotes":""},"delivery":{"priority":"high","outputFilename":"","scheduledFor":""}}`,

  planning_scenes_batch: `{
  "scenes": [
    {
      "order": 1,
      "title": "Título curto e descritivo da cena",
      "act": "hook | tension | demo | proof | climax | cta",
      "startSec": 0,
      "endSec": 5,
      "sceneSpeed": "normal | fast | slow",
      "effectId": "id_ativo_do_catalogo_cloud_sem_repetir_consecutivo",
      "worldId": "id_ambiente_ativo_ou_null",
      "characterIds": ["id_personagem_ativo_ou_vazio"],
      "propIds": ["id_objeto_2d_ativo_ou_vazio"],
      "sfxRoles": ["whoosh", "pop", "impact"],
      "cameraMove": "dolly-in | pan-right | pan-left | ken-burns | orbit-soft | static",
      "transitionIn": "cross-zoom | whip-pan | whip-up | fade-black | track-matte-zoom | slide-left",
      "transitionDurationSec": 0.45,
      "spoken": "Trecho exato e natural falado nesta cena em PT-BR",
      "onScreenText": "TEXTO CURTO DE ALTO IMPACTO (MÁX 5 PALAVRAS)",
      "visualIntent": "Descrição cinematográfica clara do enquadramento, foco visual, ação e composição da cena",
      "variablesOverride": {
        "headline": "Preencha TODAS as variáveis de texto/metric/list declaradas em Vars() do effectId escolhido respeitando min..max caracteres",
        "subtitle": "Subtítulo complementar dentro do limite min..max",
        "badge": "Etiqueta curta dentro do limite min..max",
        "items": ["Item 1", "Item 2", "Item 3"]
      },
      "slotAssignments": {
        "hero": "Preencha TODOS os slots de tipo image/video/media/element_3d/world/character declarados em Vars() do effectId usando brandRoute:<path> ou publicSearch:<query_em_ingles>"
      },
      "enrichmentPlan": {
        "variablesOverride": {
          "headline": "Título curto na tela em PT-BR dentro do limite min..max",
          "subtitle": "Subtítulo complementar em PT-BR",
          "badge": "Etiqueta curta",
          "items": ["Item 1", "Item 2"]
        },
        "mediaBindings": {
          "bg": { "type": "image | video | environment", "source": "generate | library", "assetUrl": "", "prompt": "string" },
          "hero": { "type": "image | video | object | character", "source": "generate", "prompt": "string" }
        },
        "colorContrast": { "contrastBoost": 1.08, "brightness": 1.02, "overlayOpacity": 0.35 },
        "appliedGlobalAssets": []
      }
    }
  ]
}`,

  worker_job: `{
  "scenes_queue": [
    {
      "sceneIndex": 1,
      "act": "hook | tension | demo | proof | climax | cta",
      "effectId": "id_valido_do_catalogo",
      "worldId": "id_ambiente_ou_null",
      "characterIds": [],
      "propIds": [],
      "startSec": 0,
      "endSec": 4.5,
      "durationSec": 4.5,
      "spoken": "Fala exata sincronizada com o áudio TTS",
      "onScreenText": "TEXTO CURTO NA TELA",
      "transitionIn": "whip-up | cross-zoom | cut",
      "transitionDurationSec": 0.45,
      "variablesOverride": { "headline": "...", "subtitle": "...", "items": [] },
      "slotAssignments": { "hero": "brandRoute:... ou publicSearch:..." },
      "sfxCues": [{ "sfxAssetId": "id_sfx", "role": "whoosh | pop | impact", "offsetSec": 0.2, "vol": 0.9 }]
    }
  ],
  "renderChecklist": {
    "narrationFirst": true,
    "aspectRatio": "9:16 | 16:9 | 1:1",
    "targetLufs": -14,
    "brandPaletteLocked": true,
    "zeroConsecutiveEffectRepeat": true
  }
}`,

  scene_enrichment: `{
  "soundtrackRoute": "global/audio/bgm/...",
  "temporaryModel": {
    "name": "Modelo Efêmero Gerado em Runtime",
    "styleId": "id_unico_do_estilo",
    "totalDurationSec": 45
  },
  "generatedCustomAssets": [
    {
      "type": "world | object | image",
      "id": "custom_asset_01",
      "prompt": "Prompt descritivo de geração com plano de chão limpo"
    }
  ],
  "scenes": [
    {
      "sceneIndex": 1,
      "effectId": "id_ativo_do_catalogo",
      "worldId": "id_ambiente_opcional",
      "characterIds": [],
      "propIds": [],
      "variablesOverride": {
        "headline": "Manchete <= 28 caracteres",
        "subtitle": "Subtítulo <= 48 caracteres",
        "badge": "Selo <= 16 caracteres",
        "items": ["Item 1", "Item 2", "Item 3"]
      },
      "slotAssignments": {
        "hero": "brandRoute:... ou publicSearch:<query_especifica_em_ingles>",
        "bg": "publicSearch:<query_cenario_em_ingles>"
      },
      "colorPaletteApplied": "auto | brand | style | neutral",
      "preferredVisualTypes": ["image", "video", "object"],
      "extendedItems": ["Item 4", "Item 5"],
      "animatedTextLayers": [
        {
          "text": "FRASE DE IMPACTO",
          "themeId": "hormozi-pop | vox-editorial | neon-outline",
          "position": "top | center | bottom",
          "startOffsetSec": 0.2
        }
      ],
      "proceduralAction": "talk-gesture | walk-cycle | wave-hand | point-to-target | idle-breathe"
    }
  ],
  "polishManifest": {
    "transitions": [{ "fromScene": 1, "toScene": 2, "transitionId": "whip-up", "durationSec": 0.45 }],
    "microFxCues": [{ "atSec": 1.2, "kind": "zoom-punch | flash-soft | shake-micro", "intensity": 0.7 }],
    "extraSfxCues": [{ "atSec": 1.2, "sfxRole": "impact | pop | whoosh", "vol": 0.36 }]
  }
}`,

  queue_dispatch: `{
  "queueStatus": "dispatched | idle | waiting_approval",
  "currentJobId": "id_do_trabalho_atual",
  "nextJobId": "id_do_proximo_trabalho_ou_null",
  "executionMode": "turbo | manual",
  "renderedOutputs": [
    {
      "jobId": "id_do_trabalho",
      "outputUrl": "https://...",
      "thumbnailUrl": "https://...",
      "durationSec": 30
    }
  ]
}`,

  bgm_selection: `{
  "bgmAssetId": "<id real da trilha sonora da biblioteca>",
  "bgmMood": "<clima musical escolhido em PT-BR>",
  "volume": 0.18,
  "duckingDb": -12,
  "rationale": "Motivo curto explicando por que esta trilha combina com o ritmo e a emoção da narrativa"
}`,

  image_generation_envelope: `{{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{COMPOSICAO}}, {{OPTICA}}`,

  video_generation_envelope: `{{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{MOVIMENTO}}, {{OPTICA}}`,

  narration_expand: `{
  "fullNarration": "Texto completo contínuo em PT-BR natural, rítmico e sem clichês de IA, dimensionado exatamente para a duração alvo (~2,5 palavras/segundo).",
  "estimatedWordCount": 75,
  "estimatedDurationSec": 30,
  "toneApplied": "Confiante, direto e natural"
}`,

  brand_enrich: `{
  "segment": "Segmento principal de atuação da marca",
  "tagline": "Frase de posicionamento curta e memorável",
  "ttsPronunciation": "Pronúncia fonética exata para leitura em voz neural PT-BR",
  "defaultVoice": "pt-BR-AntonioNeural | pt-BR-ThalitaMultilingualNeural | pt-BR-FranciscaNeural",
  "defaultFormat": "1080x1920 (9:16)",
  "defaultFps": 30,
  "accentColor": "#hex",
  "primaryColor": "#hex",
  "secondaryColor": "#hex",
  "colors": {
    "brand": [{ "hex": "#hex", "label": "Primária / Destaque" }],
    "semantic": [{ "hex": "#hex", "label": "Sucesso / Alerta" }],
    "surfaces": [{ "hex": "#hex", "label": "Fundo / Card" }]
  },
  "typography": { "display": "Fonte de títulos", "editorial": "Fonte editorial", "body": "Fonte de corpo", "mono": "Fonte técnica" },
  "videoPrefs": { "pacing": "Dinâmico", "approvedStyle": "id_estilo", "subtitles": "hormozi-pop", "bgm": "Estilo de trilha", "sfx": "SFX nativo sincronizado", "forbidden": "O que evitar" },
  "communication": { "tone": "Tom de voz", "channels": "Reels, TikTok, Shorts", "defaultCta": "CTA padrão", "audience": "Público-alvo" },
  "brandDossier": { "summary": "Resumo estratégico", "targetAudience": "Perfil do cliente ideal", "toneOfVoice": "Personalidade verbal", "keyDifferentials": "Diferenciais competitivos", "visualGuidelines": "Regras visuais da marca", "ctaDefault": "Chamada para ação oficial" }
}`,

  effect_create_edit: `{
  "summary": "Resumo objetivo das melhorias aplicadas ao efeito em PT-BR",
  "changedFields": ["durationSec", "htmlTemplate", "cssTemplate", "gsapTimeline", "audio"],
  "proposedPatch": {
    "name": "Nome legível do efeito em PT-BR",
    "category": "Tipografia | Dados | Na tela | Listas | 3D & Ecossistema | Câmera | Colagem | CTA",
    "durationSec": 4.5,
    "whenToUse": "Quando usar este efeito na narrativa",
    "variablesSchema": {
      "headline": { "label": "Manchete", "maxChars": 28, "default": "TÍTULO FORTE" },
      "subtitle": { "label": "Subtítulo", "maxChars": 48, "default": "Complemento direto" }
    },
    "mediaSlots": ["hero"],
    "htmlTemplate": "<div class=\\"fx-root\\">...</div>",
    "cssTemplate": ".fx-root { /* usar exclusivamente tokens var(--st-*) */ }",
    "gsapTimeline": "tl.from('.fx-card', { y: 24, opacity: 0, duration: 0.45, ease: 'power2.out' }, 0.1);",
    "audio": {
      "sfxCues": [
        { "sfxAssetId": "id_sfx_valido", "role": "whoosh | pop | impact", "offsetSec": 0.1, "vol": 0.85 }
      ]
    }
  }
}`,

  model_create_edit: `{
  "summary": "Resumo objetivo das alterações no modelo de vídeo em PT-BR",
  "changedFields": ["tagline", "defaultStyleId", "scenes"],
  "proposedPatch": {
    "name": "Nome do Modelo de Vídeo",
    "tagline": "Proposta narrativa e ritmo do modelo",
    "pacingLabel": "Dinâmico · 4.5s/cena",
    "defaultStyleId": "id_estilo_valido",
    "narrativeFormat": "viral-short | explainer | documentary | cartoon-story",
    "previewTopic": "Geração de Vídeos com IA",
    "totalDurationSec": 30,
    "scenes": [
      {
        "order": 1,
        "title": "Abertura / Gancho",
        "act": "hook | tension | demo | proof | climax | cta",
        "startSec": 0,
        "durationSec": 5,
        "effectId": "id_efeito_ativo",
        "worldId": "id_ambiente_opcional",
        "characterIds": [],
        "propIds": [],
        "spoken": "Fala de exemplo em PT-BR para a prévia",
        "variablesOverride": { "headline": "TÍTULO CURTO", "subtitle": "Subtítulo" },
        "sfxCues": [{ "sfxAssetId": "id_sfx", "offsetSec": 0.15, "vol": 0.85 }]
      }
    ]
  }
}`,

  world_create_edit: `{
  "summary": "Resumo das características visuais do ambiente 2D/2.5D criado em PT-BR",
  "changedFields": ["sceneGraph"],
  "proposedPatch": {
    "name": "Nome Original do Ambiente",
    "description": "Descrição atmosférica e finalidade narrativa do cenário",
    "category": "studio | urban | nature | office | abstract | editorial",
    "sceneGraph": {
      "sky": {
        "topColor": "#07080D",
        "midColor": "#121521",
        "bottomColor": "#1C1F2E",
        "radialGlow": { "x": 50, "y": 32, "radius": 48, "color": "#D4AF37", "intensity": 0.42 }
      },
      "parallaxLayers": [
        {
          "name": "Fundo Arquitetônico",
          "depth": 0.25,
          "blurPx": 2.5,
          "opacity": 0.85,
          "shapes": [
            { "kind": "window-grid | skyline | mountain-ridge | arch | curtain | panel", "x": 10, "y": 12, "w": 80, "h": 52, "fill": "#151826", "gradientTo": "#0B0D14", "materialRole": "surface" },
            { "kind": "led-strip | beam | ring | orb", "x": 15, "y": 20, "w": 70, "h": 2, "fill": "#D4AF37", "glow": 0.8, "materialRole": "emissive" }
          ]
        },
        {
          "name": "Plano Médio de Estúdio",
          "depth": 0.65,
          "blurPx": 0.5,
          "opacity": 0.96,
          "shapes": [
            { "kind": "monitor-wall | bookshelf | column | studio-desk | trees | hills", "x": 18, "y": 36, "w": 64, "h": 34, "fill": "#1D2030", "stroke": "#D4AF37", "materialRole": "surface" }
          ]
        }
      ],
      "groundPlane": {
        "groundY": 78,
        "horizonY": 72,
        "floorColor": "#0D0E14",
        "surfaceTexture": "wet-asphalt | wood-floor | brushed-metal | concrete | editorial-paper | blueprint-grid",
        "reflectivity": 0.45,
        "perspectiveGrid": false
      },
      "lighting": {
        "direction": "top-center | top-left | top-right | backlight | side-dramatic",
        "keyColor": "#D4AF37",
        "rimColor": "#60A5FA",
        "ambientIntensity": 0.72,
        "volumetricBeams": true
      },
      "atmosphere": {
        "fogDensity": 0.28,
        "fogColor": "#D4AF37",
        "weather": "dust | bokeh | rain | sparks | stars | fireflies | none",
        "vignetteStrength": 0.42,
        "grainOpacity": 0.06
      }
    }
  }
}`,

  character_create_edit: `{
  "summary": "Resumo das características do personagem 2D criado em PT-BR",
  "changedFields": ["modularRig"],
  "proposedPatch": {
    "name": "Nome Original do Personagem",
    "description": "Personalidade e papel narrativo",
    "transparentBackground": true,
    "defaultAction": "talk-gesture | wave-hand | point-to-target | idle-breathe",
    "modularRig": {
      "framing": "full-body-rig | editorial-bust",
      "proportions": {
        "style": "editorial | chibi | tall-anime | stylized",
        "headScale": 1.0,
        "shoulderWidth": 1.0,
        "eyeScale": 1.05,
        "outlineWeight": 1.4
      },
      "anatomy": {
        "skinTone": "#E8B89A",
        "faceShape": "oval | round | angular",
        "hairStyle": "short-fade | wavy | bun | spiky | bob | hood | robot-dome | animal-ears",
        "hairColor": "#261C1A",
        "eyeStyle": "expressive | minimal | visor | glasses | cyber-ring",
        "eyeColor": "#1E293B",
        "expression": "happy | confident | focused | surprised | neutral",
        "beardOrDetail": "none | stubble | beard | freckles | blush"
      },
      "outfit": {
        "topKind": "blazer | hoodie | tshirt | turtleneck | cape | armor",
        "topColor": "#18181B",
        "accentColor": "#D4AF37",
        "bottomColor": "#111116",
        "accessory": "none | headset | glasses | tie | scarf | badge | crown"
      }
    }
  }
}`,

  object_create_edit: `{
  "summary": "Resumo do objeto 2D/3D composto criado em PT-BR",
  "changedFields": ["compositeSpec", "motionPreset"],
  "proposedPatch": {
    "name": "Nome Original do Objeto",
    "description": "Descrição visual e uso narrativo",
    "category": "Dispositivos | Dados | Estúdio | Negócios | Social",
    "motionPreset": "float | bounce-pop | orbit-pulse | spin-3d | pendulum | none",
    "transparentBackground": true,
    "compositeSpec": {
      "glowColor": "#D4AF37",
      "outlineColor": "#27272A",
      "parts": [
        { "id": "body", "shape": "screen-frame | rounded-rect | circle | ellipse | capsule | ring | polygon | star | bar-chart | line-wave | lens | badge", "x": 45, "y": 30, "w": 150, "h": 170, "z": 1, "rx": 16, "fill": "#18181F", "gradientTo": "#09090D", "stroke": "#D4AF37", "strokeWidth": 2, "material": "metal", "shadow": true, "animation": "none" },
        { "id": "accent", "shape": "bar-chart", "x": 70, "y": 80, "w": 100, "h": 70, "z": 2, "fill": "#D4AF37", "material": "emissive", "animation": "pulse" }
      ]
    }
  }
}`,

  style_create_edit: `{
  "summary": "Resumo das alterações no tema e estilo visual em PT-BR",
  "changedFields": ["tokens", "surfaceFx", "aiDirectives", "cssSkinOverride"],
  "proposedPatch": {
    "name": "Nome do Tema & Estilo",
    "family": "editorial | tech | cartoon | luxury | collage | kinetic",
    "whenToUse": "Quando aplicar este design system",
    "tokens": {
      "primary": "#D4AF37",
      "secondary": "#18181B",
      "accent": "#F59E0B",
      "surfaceBg": "#09090B",
      "textPrimary": "#FAFAFA",
      "borderColor": "#27272A",
      "fontDisplay": "Space Grotesk",
      "fontBody": "Inter"
    },
    "surfaceFx": {
      "material": "glass | paper | matte | neon | ink-cel",
      "motionFeel": "snappy | elastic | editorial-smooth | stepped-12fps",
      "grainOpacity": 0.06,
      "outlineWidth": 2
    },
    "aiDirectives": {
      "imagePromptPrefix": "Prefixo estético obrigatório para geração de imagens IA",
      "forbiddenPatterns": ["Cores neon aleatórias fora da paleta"]
    },
    "cssSkinOverride": ""
  }
}`,

  animated_text_create_edit: `{
  "summary": "Resumo das alterações no texto animado / legenda em PT-BR",
  "changedFields": ["layer", "sfxRole"],
  "proposedPatch": {
    "name": "Nome do Preset de Texto Animado",
    "layer": {
      "text": "TEXTO DE IMPACTO",
      "themeId": "hormozi-pop | vox-editorial | neon-outline | glass-minimal | kinetic-stamp | mono-terminal | cinema-subtitle | comic-burst | editorial-serif | minimal-bar",
      "position": "top | center | bottom",
      "fontSize": 48,
      "maxCharsPerLine": 22,
      "entranceAnim": "pop-scale | slide-up | typewriter | slam-blur",
      "exitAnim": "fade-out | slide-down | pop-out",
      "highlightColor": "brand.primary",
      "syncWithTts": true
    },
    "sfxRole": "pop | click | impact"
  }
}`,

  temporary_model_audio: `{
  "temporaryModel": {
    "name": "Modelo Temporário Sincronizado",
    "styleId": "id_estilo_unico",
    "totalDurationSec": 30,
    "scenes": [
      {
        "order": 1,
        "act": "hook | tension | demo | proof | climax | cta",
        "startSec": 0,
        "durationSec": 5,
        "effectId": "id_efeito_valido",
        "spoken": "Trecho exato da narração",
        "sfxRoles": ["whoosh", "pop"]
      }
    ]
  },
  "bgmTrack": {
    "assetId": "id_trilha_nuvem",
    "mood": "Clima musical",
    "volume": 0.18,
    "duckingDb": -12
  },
  "sfxCues": [
    { "atSec": 0.04, "sfxAssetId": "id_sfx", "role": "whoosh", "vol": 0.85 }
  ]
}`,

  noble_assets: `{
  "colorPaletteApplied": "auto | brand | style | neutral",
  "reusedAssets": [
    {
      "assetId": "id_exato_do_ativo_na_biblioteca_da_marca",
      "label": "Nome do ativo reutilizado",
      "kind": "environment | character | object | image | video | overlay",
      "reason": "Por que este ativo existente encaixa nas cenas do vídeo"
    }
  ],
  "assets": [
    {
      "label": "Nome descritivo em PT-BR do ativo INÉDITO a gerar",
      "kind": "environment | character | object | image | video | overlay",
      "model": "modelo_herdado_para_este_tipo",
      "prompt": "Descrição visual detalhada ligada ao tema do vídeo e à cor de entrada selecionada"
    }
  ]
}`,

  polish_qa: `{
  "qaPassed": true,
  "overallScore": 95,
  "issuesFound": [
    {
      "sceneOrder": 2,
      "severity": "high | medium | low",
      "category": "pacing | contrast | repetition | audio_sync | framing",
      "description": "Descrição clara do problema detectado",
      "fixApplied": "Correção aplicada no patch"
    }
  ],
  "polishedScenesPatch": [
    {
      "sceneOrder": 2,
      "effectId": "novo_effect_id_se_necessario",
      "transitionIn": "whip-up",
      "transitionDurationSec": 0.45,
      "sfxCues": [{ "atSec": 0.1, "sfxRole": "pop", "vol": 0.85 }]
    }
  ]
}`,

  reference_extract_8in1: `{
  "style": { "id": "style_extracted", "name": "Nome do Estilo", "tokens": {}, "surfaceFx": {} },
  "effects": [
    { "id": "fx_extracted_01", "name": "Nome do Efeito", "durationSec": 4.5, "htmlTemplate": "...", "cssTemplate": "...", "gsapTimeline": "...", "audio": { "sfxCues": [] } }
  ],
  "sfx": [
    { "id": "sfx_01", "role": "whoosh | pop | impact", "description": "Descrição do som extraído" }
  ],
  "animatedTexts": [
    { "id": "txt_01", "themeId": "hormozi-pop", "text": "EXEMPLO" }
  ],
  "worlds": [
    { "id": "world_01", "name": "Ambiente Extraído", "groundPlane": { "groundY": 78 }, "renderPipeline": {} }
  ],
  "objects": [
    { "id": "obj_01", "name": "Objeto 2D Extraído", "motionPreset": "float", "transparentBackground": true }
  ],
  "characters": [
    { "id": "char_01", "name": "Personagem 2D Extraído", "archetype": "creator", "transparentBackground": true }
  ],
  "videoModel": {
    "id": "model_extracted",
    "name": "Modelo Extraído",
    "previewTopic": "Geração de Vídeos com IA",
    "defaultStyleId": "style_extracted",
    "scenes": []
  }
}`,
  procedural_generation_envelope: `{
  "prompt": "2D/2.5D procedural blueprint description",
  "styleId": "id_do_estilo",
  "colorMode": "auto | brand | style | neutral"
}`,
};

// ============================================================================
// 5. METADADOS DOS TÓPICOS DEDICADOS DE SCHEMA JSON + VARIÁVEIS {{SCHEMA_*}}
// ============================================================================

export interface PromptSchemaTopicMeta {
  kind: UniversalPromptKind;
  topicId: string;
  varName: string;
  label: string;
  desc: string;
  commands: string;
}

export const PROMPT_SCHEMA_TOPICS_META: Record<UniversalPromptKind, PromptSchemaTopicMeta> = {
  planning: {
    kind: 'planning',
    topicId: 'schema_planning',
    varName: '{{SCHEMA_PLANNING}}',
    label: 'Schema JSON · Planejamento Geral (Etapa 1)',
    desc: 'Injeta a tipagem oficial completa do objeto de Planejamento Geral (briefing, formato, visual, narração, áudio, estratégia, copy social com 3 variações, entrega e `plannedGlobalAssets` da Etapa 5).',
    commands:
      '- Retorne **APENAS JSON válido** sem markdown extra ou comentários.\n- **PROIBIDO** incluir o array `"scenes"` nesta etapa.\n- Preencha **100% dos blocos** (`briefing`, `format`, `visual`, `narration`, `audio`, `strategy`, `socialPublication`, `production`, `delivery`, `plannedGlobalAssets`).\n- **DIREÇÃO DE ARTE COMPLETA EM `plannedGlobalAssets`** (Etapa 5 · ativos globais separados por tipo `environment`, `character`, `object`, `image`, `overlay`, `video`, nunca por cena): cada `"prompt"` DEVE ser escrito em **inglês rico (50–80 palavras)** cobrindo os 6 pilares obrigatórios: (1) sujeito exato e elementos que precisam conter no resultado; (2) câmera, enquadramento, ângulo e lente em mm (e movimento de câmera 24fps para `video`); (3) iluminação completa (key light, rim light, fill, temperatura e sombras); (4) detalhes concretos do estilo selecionado, materiais e texturas; (5) composição/espaço negativo (ou `groundPlane` + 3–5 camadas parallax para `environment`; silhueta/rig/roupas/fundo limpo para `character`; geometria/5–12 peças/materiais/animação para `object`); (6) paleta descritiva sem `#HEX` e sem texto/logos/colagem.\n- Em `reusedAssets`, use apenas IDs reais de Favoritos/Essenciais da marca.\n- Em `socialPublication`, gere obrigatoriamente **3 sugestões de título**, **3 descrições curtas** e **3 descrições longas** em PT-BR humano.',
  },
  planning_m1_identity: {
    kind: 'planning_m1_identity',
    topicId: 'schema_planning_m1_identity',
    varName: '{{SCHEMA_PLANNING_M1}}',
    label: 'Schema JSON · M1 Identidade & Estratégia (Nyx)',
    desc: 'Micro-trabalho M1 da Etapa 1: título, ideia, formato narrativo, briefing base e estratégia.',
    commands: '- Retorne APENAS JSON válido com title, idea, narrativeFormat, briefing e strategy.',
  },
  planning_m2_narration: {
    kind: 'planning_m2_narration',
    topicId: 'schema_planning_m2_narration',
    varName: '{{SCHEMA_PLANNING_M2}}',
    label: 'Schema JSON · M2 Narração & Locução (Lyra)',
    desc: 'Micro-trabalho M2 da Etapa 1: fullNarration PT-BR contínua, voz/ritmo/tom e mensagem central.',
    commands: '- Retorne APENAS JSON válido com fullNarration, narration e briefing (mainMessage, ctaText).',
  },
  planning_m3_style_look: {
    kind: 'planning_m3_style_look',
    topicId: 'schema_planning_m3_style_look',
    varName: '{{SCHEMA_PLANNING_M3}}',
    label: 'Schema JSON · M3 Estilo, Paleta & Tipografia (Prism)',
    desc: 'Micro-trabalho M3 da Etapa 1: styleId real do catálogo, modelId, captionThemeId, typography e paleta visual.',
    commands: '- Retorne APENAS JSON válido com styleId real do enum, captionThemeId, typography e visual.',
  },
  planning_m4_format_pacing: {
    kind: 'planning_m4_format_pacing',
    topicId: 'schema_planning_m4_format_pacing',
    varName: '{{SCHEMA_PLANNING_M4}}',
    label: 'Schema JSON · M4 Formato & Cadência (Atlas)',
    desc: 'Micro-trabalho M4 da Etapa 1: aspectRatio, platform, fps, durationSec, sceneDurationSec, hookStyle e cutPacing.',
    commands: '- Retorne APENAS JSON válido com o bloco format completo.',
  },
  planning_m5_motion_visual_rules: {
    kind: 'planning_m5_motion_visual_rules',
    topicId: 'schema_planning_m5_motion_visual_rules',
    varName: '{{SCHEMA_PLANNING_M5}}',
    label: 'Schema JSON · M5 Motion & Regras Visuais (Kael)',
    desc: 'Micro-trabalho M5 da Etapa 1: motionIntensity, transitions, syncSubtitles, endCard e regras visuais.',
    commands: '- Retorne APENAS JSON válido com format (motion/transitions) e visual.',
  },
  planning_m6_audio_design: {
    kind: 'planning_m6_audio_design',
    topicId: 'schema_planning_m6_audio_design',
    varName: '{{SCHEMA_PLANNING_M6}}',
    label: 'Schema JSON · M6 Arquitetura Sonora & BGM (Sonic)',
    desc: 'Micro-trabalho M6 da Etapa 1: includeBgm, bgmType, bgmStyle, bgmRoute (sem SFX), sfxLevel e bgmDucking.',
    commands: '- Retorne APENAS JSON válido com o bloco audio (apenas BGM, sem SFX em bgmRoute).',
  },
  planning_m7_global_assets: {
    kind: 'planning_m7_global_assets',
    topicId: 'schema_planning_m7_global_assets',
    varName: '{{SCHEMA_PLANNING_M7}}',
    label: 'Schema JSON · M7 Ativos Globais Etapa 5 (Nova)',
    desc: 'Micro-trabalho M7 da Etapa 1: plannedGlobalAssets (reusedAssets + assets), brandAssets e heróis visuais.',
    commands: '- Retorne APENAS JSON válido com plannedGlobalAssets, brandAssets e visual.',
  },
  planning_m8_social_delivery_qa: {
    kind: 'planning_m8_social_delivery_qa',
    topicId: 'schema_planning_m8_social_delivery_qa',
    varName: '{{SCHEMA_PLANNING_M8}}',
    label: 'Schema JSON · M8 Social, Produção & Entrega (Aegis)',
    desc: 'Micro-trabalho M8 da Etapa 1: socialPublication (3 títulos, 3 curtas, 3 longas, hashtags), production e delivery.',
    commands: '- Retorne APENAS JSON válido com socialPublication, production e delivery.',
  },
  procedural_generation_envelope: {
    kind: 'procedural_generation_envelope',
    topicId: 'schema_procedural_generation_envelope',
    varName: '{{SCHEMA_PROCEDURAL_ENVELOPE}}',
    label: 'Schema JSON · Envelope Procedural 2D/2.5D (Terra/Kira/Bolt)',
    desc: 'Empacota geração procedural de ambientes, personagens e objetos 2D/2.5D.',
    commands: '- Retorne APENAS JSON válido seguindo o schema procedural solicitado.',
  },
  planning_scenes_batch: {
    kind: 'planning_scenes_batch',
    topicId: 'schema_planning_scenes',
    varName: '{{SCHEMA_PLANNING_SCENES}}',
    label: 'Schema JSON · Lote de Cenas (Etapa 2)',
    desc: 'Injeta a tipagem oficial do array de cenas planejadas (`scenes[]`) já com `enrichmentPlan` (variáveis de texto PT-BR e `mediaBindings` em inglês por slot visual para a Etapa 6).',
    commands:
      '- Retorne **APENAS JSON válido** contendo o objeto raiz `{ "scenes": [...] }`.\n- **LEI DO TEMPO MÍNIMO DO EFEITO (OBRIGATÓRIA)**: antes de definir `startSec` e `endSec` de cada cena, consulte o tempo mínimo (`min Xs`) do `effectId` escolhido no catálogo. **NUNCA** coloque um efeito com tempo mínimo maior que a duração da cena.\n- **PREENCHIMENTO 100% OBRIGATÓRIO DE `enrichmentPlan` COM PROMPTS PROFISSIONAIS**: cada efeito lista `Vars(N)` e `slots`. Preencha `enrichmentPlan.variablesOverride` em PT-BR (dentro de `min..max` chars, headlines de impacto sem cortar preposição) e `enrichmentPlan.mediaBindings` para **TODOS os slots visuais** com `"prompt"` em **inglês detalhado (50–80 palavras por slot)** contendo obrigatoriamente: (1) sujeito exato, ação e elementos obrigatórios ligados ao `spoken` da cena; (2) câmera, ângulo, lente em mm e profundidade de campo (e movimento de câmera 24fps se `video`); (3) iluminação completa (key light, rim light, sombras e atmosfera); (4) detalhes concretos do estilo travado, materiais e texturas; (5) composição por papel do slot (`bg`: plano amplo com espaço negativo central/superior para tipografia; `hero`: sujeito focal ocupando 45–60% com separação nítida; `environment`/`character`/`object`: plano de chão/camadas/silhueta/peças para código procedural); (6) paleta da marca em palavras, zero `#HEX`, zero texto na imagem.\n- Garanta **100% de cobertura de `effectId` ativos** sem repetir efeito consecutivo e mantenha `startSec`/`endSec` contínuos.',
  },
  worker_job: {
    kind: 'worker_job',
    topicId: 'schema_worker_job',
    varName: '{{SCHEMA_WORKER_JOB}}',
    label: 'Schema JSON · Trabalho de Render (Worker)',
    desc: 'Injeta a tipagem oficial da fila de execução de cenas (`scenes_queue[]`) e `renderChecklist` para o motor local/cloud.',
    commands:
      '- Retorne **APENAS JSON válido** com `scenes_queue[]` e `renderChecklist`.\n- Todos os `effectId` e `sfxAssetId` devem existir no catálogo ativo da nuvem e obedecer à Lei Narrativa-Primeiro.',
  },
  scene_enrichment: {
    kind: 'scene_enrichment',
    topicId: 'schema_scene_enrichment',
    varName: '{{SCHEMA_SCENE_ENRICHMENT}}',
    label: 'Schema JSON · Enriquecimento de Cenas',
    desc: 'Injeta a tipagem oficial de enriquecimento de micro-lotes de cenas (variáveis, slots, textos animados, ações e `polishManifest`).',
    commands:
      '- Retorne **APENAS JSON válido** preenchendo `variablesOverride`, `slotAssignments`, `colorPaletteApplied`, `preferredVisualTypes`, `animatedTextLayers` e `polishManifest`.\n- Respeite rigorosamente a **Cor de Entrada** (`brand`, `style`, `neutral` ou `auto`), as **Preferências Visuais** (`image`, `video`, `object`) e os limites de caracteres (`headline <= 28c`, `subtitle <= 48c`).',
  },
  queue_dispatch: {
    kind: 'queue_dispatch',
    topicId: 'schema_queue_dispatch',
    varName: '{{SCHEMA_QUEUE_DISPATCH}}',
    label: 'Schema JSON · Despacho de Fila',
    desc: 'Injeta a tipagem oficial de resposta do despacho sequencial de trabalhos na fila.',
    commands:
      '- Retorne **APENAS JSON válido** informando `queueStatus`, `currentJobId`, `nextJobId` e `renderedOutputs[]`.',
  },
  effect_create_edit: {
    kind: 'effect_create_edit',
    topicId: 'schema_effect',
    varName: '{{SCHEMA_EFFECT}}',
    label: 'Schema JSON · Efeito Visual (360×640)',
    desc: 'Injeta a tipagem oficial de criação/edição de Efeito Visual (HTML, CSS com tokens `--st-*`, GSAP timeline, slots e SFX cues).',
    commands:
      '- Retorne **APENAS JSON válido** com `summary`, `changedFields` e `proposedPatch`.\n- No `cssTemplate`, utilize **exclusivamente tokens `var(--st-*)`** sem cores hardcoded e preserve os `[data-media-slot]` reais.',
  },
  model_create_edit: {
    kind: 'model_create_edit',
    topicId: 'schema_model',
    varName: '{{SCHEMA_MODEL}}',
    label: 'Schema JSON · Modelo de Vídeo',
    desc: 'Injeta a tipagem oficial de criação/edição de Modelo de Vídeo composto (metadados + array `scenes[]` completo).',
    commands:
      '- Retorne **APENAS JSON válido** com `summary`, `changedFields` e `proposedPatch`.\n- Defina sempre `previewTopic: "Geração de Vídeos com IA"` e garanta cenas contínuas sem repetir `effectId` consecutivo.',
  },
  world_create_edit: {
    kind: 'world_create_edit',
    topicId: 'schema_world',
    varName: '{{SCHEMA_WORLD}}',
    label: 'Schema JSON · Ambiente Multi-Camada (Parallax Scene-Graph)',
    desc: 'Injeta a tipagem oficial de Ambiente 2D/2.5D por camadas declarativas (`sceneGraph`: `sky`, `parallaxLayers[]`, `groundPlane`, `lighting`, `atmosphere`).',
    commands:
      '- Retorne **APENAS JSON válido** com `summary`, `changedFields` e `proposedPatch.sceneGraph`.\n- Crie **3 a 5 camadas em `parallaxLayers[]`** (profundidade `0.2` a `0.95`) com 2 a 5 formas arquitetônicas/orgânicas concretas por camada (`shapes[]`) alinhadas ao conceito e à paleta real da marca.\n- Calibre `groundPlane.groundY` (72–84%), `lighting` e `atmosphere` (PROIBIDO clonar presets prontos ou devolver SVG cru quebrado).',
  },
  character_create_edit: {
    kind: 'character_create_edit',
    topicId: 'schema_character',
    varName: '{{SCHEMA_CHARACTER}}',
    label: 'Schema JSON · Personagem Modular 2D',
    desc: 'Injeta a tipagem oficial de Personagem 2D modular (`modularRig`: `proportions`, `anatomy`, `outfit`, `framing`).',
    commands:
      '- Retorne **APENAS JSON válido** com `summary`, `changedFields` e `proposedPatch.modularRig`.\n- Defina anatomia natural fiel (`skinTone`, `hairStyle`, `hairColor`, `eyeStyle`, `expression`) e vestuário harmonizado à paleta da marca (`topKind`, `topColor`, `accentColor`, `accessory`), com `transparentBackground: true`.',
  },
  object_create_edit: {
    kind: 'object_create_edit',
    topicId: 'schema_object',
    varName: '{{SCHEMA_OBJECT}}',
    label: 'Schema JSON · Objeto Composto (Primitivas Declarativas)',
    desc: 'Injeta a tipagem oficial de Objeto 2D/3D composto por peças geométricas declarativas (`compositeSpec.parts[]`, materiais e animações).',
    commands:
      '- Retorne **APENAS JSON válido** com `summary`, `changedFields` e `proposedPatch.compositeSpec`.\n- Monte o objeto com **4 a 12 peças (`parts[]`)** no viewBox `240x240` usando formas declarativas (`screen-frame`, `rounded-rect`, `circle`, `lens`, `bar-chart`, `line-wave`, `ring`, `star`, `badge`, etc.), materiais (`metal`, `glass`, `emissive`, `brand-accent`) e `transparentBackground: true`.',
  },
  style_create_edit: {
    kind: 'style_create_edit',
    topicId: 'schema_style',
    varName: '{{SCHEMA_STYLE}}',
    label: 'Schema JSON · Tema & Estilo Visual',
    desc: 'Injeta a tipagem oficial de criação/edição de Tema & Estilo (`tokens`, `surfaceFx`, `aiDirectives` e `cssSkinOverride`).',
    commands:
      '- Retorne **APENAS JSON válido** com `summary`, `changedFields` e `proposedPatch`.\n- Mantenha contraste AA+ entre `surfaceBg` e `textPrimary` e nunca deforme proporções dos efeitos base.',
  },
  animated_text_create_edit: {
    kind: 'animated_text_create_edit',
    topicId: 'schema_animated_text',
    varName: '{{SCHEMA_ANIMATED_TEXT}}',
    label: 'Schema JSON · Texto Animado & Legenda',
    desc: 'Injeta a tipagem oficial de criação/edição de Texto Animado (tema de legenda, animações de entrada/saída, posição e sincronia TTS).',
    commands:
      '- Retorne **APENAS JSON válido** com `summary`, `changedFields` e `proposedPatch`.\n- Utilize exclusivamente um dos 10 `themeId` oficiais e mantenha `syncWithTts: true` quando aplicável.',
  },
  temporary_model_audio: {
    kind: 'temporary_model_audio',
    topicId: 'schema_temporary_model_audio',
    varName: '{{SCHEMA_TEMPORARY_MODEL_AUDIO}}',
    label: 'Schema JSON · Modelo Temporário & Áudio',
    desc: 'Injeta a tipagem oficial do Modelo Temporário enriquecido + seleção de BGM e `sfxCues[]` base.',
    commands:
      '- Retorne **APENAS JSON válido** com `temporaryModel`, `bgmTrack` (com volume e ducking) e `sfxCues[]` sincronizados.',
  },
  noble_assets: {
    kind: 'noble_assets',
    topicId: 'schema_noble_assets',
    varName: '{{SCHEMA_NOBLE_ASSETS}}',
    label: 'Schema JSON · Planejamento Estratégico (Reutilizar vs Gerar)',
    desc: 'Injeta a tipagem oficial da Etapa 5 separando ativos reutilizados da biblioteca da marca (`reusedAssets[]`) dos ativos inéditos que precisam ser gerados pela IA (`assets[]`).',
    commands:
      '- Retorne **APENAS JSON válido** com `colorPaletteApplied`, `reusedAssets[]` (apenas IDs reais presentes na biblioteca da marca informada) e `assets[]` (apenas ativos inéditos realmente necessários).\n- Respeite rigorosamente a **Cor de Entrada** (`brand`, `style`, `neutral` ou `auto`) e as **Preferências Visuais** (`image`, `video`, `object`) solicitadas; nunca invente `assetId` inexistente e nunca use placeholders como `<NAME>`.',
  },
  polish_qa: {
    kind: 'polish_qa',
    topicId: 'schema_polish_qa',
    varName: '{{SCHEMA_POLISH_QA}}',
    label: 'Schema JSON · Polimento & QA Final',
    desc: 'Injeta a tipagem oficial do relatório de auditoria visual (`qaPassed`, `issuesFound[]`) e patches de correção (`polishedScenesPatch[]`).',
    commands:
      '- Retorne **APENAS JSON válido** avaliando ritmo, contraste, anti-repetição de efeitos e sincronia sonora, propondo correções objetivas em `polishedScenesPatch[]`.',
  },
  reference_extract_8in1: {
    kind: 'reference_extract_8in1',
    topicId: 'schema_reference_8in1',
    varName: '{{SCHEMA_REFERENCE_8IN1}}',
    label: 'Schema JSON · Extrator 8-em-1 de Referência',
    desc: 'Injeta a tipagem oficial dos 8 ativos desacoplados extraídos de um vídeo de referência.',
    commands:
      '- Retorne **APENAS JSON válido** preenchendo os 8 ativos desacoplados (`style`, `effects`, `sfx`, `animatedTexts`, `worlds`, `objects`, `characters`, `videoModel`).\n- Em `videoModel`, mantenha sempre `previewTopic: "Geração de Vídeos com IA"`.',
  },
  brand_enrich: {
    kind: 'brand_enrich',
    topicId: 'schema_brand_enrich',
    varName: '{{SCHEMA_BRAND_ENRICH}}',
    label: 'Schema JSON · Enriquecimento de Marca',
    desc: 'Injeta a tipagem oficial completa do Brand Kit (paleta, tipografia, voz, preferências de vídeo e `brandDossier`).',
    commands:
      '- Retorne **APENAS JSON válido** preenchendo 100% da paleta em hexadecimal válido (`#RRGGBB`), pronúncia TTS e `brandDossier` completo em PT-BR.',
  },
  narration_expand: {
    kind: 'narration_expand',
    topicId: 'schema_narration_expand',
    varName: '{{SCHEMA_NARRATION_EXPAND}}',
    label: 'Schema JSON · Expansão de Narração PT-BR',
    desc: 'Injeta a tipagem oficial do retorno de expansão de narração contínua (`fullNarration`, contagem de palavras e duração estimada).',
    commands:
      '- Retorne **APENAS JSON válido** contendo `fullNarration` em texto contínuo PT-BR natural (~2,5 palavras/segundo), sem clichês de IA e sem marcações de cena.',
  },
  bgm_selection: {
    kind: 'bgm_selection',
    topicId: 'schema_bgm_selection',
    varName: '{{SCHEMA_BGM_SELECTION}}',
    label: 'Schema JSON · Seleção de Trilha Sonora (BGM)',
    desc: 'Injeta a tipagem oficial de seleção de trilha sonora (`bgmAssetId`, `bgmMood`, `volume`, `duckingDb` e justificativa).',
    commands:
      '- Retorne **APENAS JSON válido** escolhendo **obrigatoriamente** um `bgmAssetId` existente na lista fornecida no prompt.',
  },
  image_generation_envelope: {
    kind: 'image_generation_envelope',
    topicId: 'schema_image_generation_envelope',
    varName: '{{SCHEMA_IMAGE_GENERATION_ENVELOPE}}',
    label: 'Envelope · Motor de Imagem / Overlay (GPU)',
    desc: 'Template vivo que encapa todo conceito de imagem/overlay antes de enviar à GPU (SDXL-Turbo / FLUX). Variáveis: {{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{COMPOSICAO}}, {{OPTICA}}.',
    commands:
      '- Edite o **System Preamble** para alterar a estrutura do envelope enviado à GPU.\n- Use **Instruções Extras** para acrescentar diretrizes fixas de iluminação/qualidade.\n- Use **Regras Negativas** (1 termo por linha) para higienizar palavras proibidas antes do envio.',
  },
  video_generation_envelope: {
    kind: 'video_generation_envelope',
    topicId: 'schema_video_generation_envelope',
    varName: '{{SCHEMA_VIDEO_GENERATION_ENVELOPE}}',
    label: 'Envelope · Motor de Vídeo (GPU)',
    desc: 'Template vivo que encapa todo conceito de vídeo generativo antes de enviar à GPU (Wan / LTX). Variáveis: {{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{MOVIMENTO}}, {{OPTICA}}.',
    commands:
      '- Edite o **System Preamble** para controlar a cinematografia, física de câmera e ritmo de movimento enviados ao motor de vídeo.',
  },
};

export const SCHEMA_VAR_TO_KIND: Record<string, UniversalPromptKind> = Object.values(
  PROMPT_SCHEMA_TOPICS_META
).reduce(
  (acc, item) => {
    acc[item.varName] = item.kind;
    return acc;
  },
  {} as Record<string, UniversalPromptKind>
);

export const SCHEMA_TOPIC_ID_TO_KIND: Record<string, UniversalPromptKind> = Object.values(
  PROMPT_SCHEMA_TOPICS_META
).reduce(
  (acc, item) => {
    acc[item.topicId] = item.kind;
    return acc;
  },
  {} as Record<string, UniversalPromptKind>
);

/**
 * Schemas JSON enxutos (modo `compact`): preservam 100% das chaves obrigatórias
 * sem textos descritivos longos, reduzindo ~65% dos tokens de schema.
 */
export const PROMPT_RESPONSE_SCHEMAS_COMPACT: Record<UniversalPromptKind, string> = {
  planning: `{"title":"","idea":"","styleId":"","modelId":null,"narrativeFormat":"viral-short","captionThemeId":"hormozi-pop","typography":"","fullNarration":"","briefing":{"brandOrTopic":"","mainMessage":"","audience":"","region":"","objective":"","ctaText":"","pronunciation":""},"format":{"aspectRatio":"9:16","platform":"","fps":30,"durationSec":60,"sceneDurationSec":5,"hookStyle":"","cutPacing":"","motionIntensity":"Média","transitions":[""],"syncSubtitles":true,"endCard":true},"visual":{"primaryColor":"","secondaryColor":"","sceneBg":"","imageType":"","logoPath":"","heroCharacterId":null,"heroAction":"","heroEnvironmentId":null,"searchArchiveOrg":true,"allowPolymorphicCreativeSlots":true,"allowDynamicEffectExtension":true},"narration":{"voice":"","rate":"1.0x","tone":""},"audio":{"includeBgm":true,"bgmType":"","bgmStyle":"","bgmRoute":null,"sfxLevel":"","bgmDucking":"-12dB"},"strategy":{"pillar":"","persona":"","funnel_stage":"","storyboardStrategy":""},"socialPublication":{"titleSuggestions":["","",""],"shortDescriptionSuggestions":["","",""],"longDescriptionSuggestions":["","",""],"hashtags":[""]},"production":{"renderEngine":"HyperFrames","visualQa":true,"extraNotes":""},"delivery":{"priority":"high","outputFilename":"","scheduledFor":""},"brandAssets":[],"plannedGlobalAssets":{"colorPaletteApplied":"auto","reusedAssets":[],"assets":[{"label":"","kind":"environment","prompt":""}]}}`,
  planning_m1_identity: `{"title":"","idea":"","narrativeFormat":"viral-short","briefing":{"brandOrTopic":"","audience":"","region":"","objective":"","pronunciation":""},"strategy":{"pillar":"","persona":"","funnel_stage":"topo","storyboardStrategy":""}}`,
  planning_m2_narration: `{"fullNarration":"","narration":{"voice":"","rate":"1.0x","tone":""},"briefing":{"mainMessage":"","ctaText":""}}`,
  planning_m3_style_look: `{"styleId":"","modelId":null,"captionThemeId":"hormozi-pop","typography":"","visual":{"primaryColor":"","secondaryColor":"","sceneBg":""}}`,
  planning_m4_format_pacing: `{"format":{"aspectRatio":"9:16","platform":"reels","fps":30,"durationSec":60,"sceneDurationSec":5,"hookStyle":"","cutPacing":"medio"}}`,
  planning_m5_motion_visual_rules: `{"format":{"motionIntensity":"Média","transitions":[""],"syncSubtitles":true,"endCard":true},"visual":{"imageType":"","heroAction":"","allowPolymorphicCreativeSlots":true}}`,
  planning_m6_audio_design: `{"audio":{"includeBgm":true,"bgmType":"","bgmStyle":"","bgmRoute":null,"sfxLevel":"Equilibrado","bgmDucking":"-12 dB durante a fala"}}`,
  planning_m7_global_assets: `{"plannedGlobalAssets":{"colorPaletteApplied":"auto","reusedAssets":[],"assets":[{"label":"","kind":"environment","prompt":""}]},"brandAssets":[],"visual":{"heroCharacterId":null,"heroEnvironmentId":null}}`,
  planning_m8_social_delivery_qa: `{"socialPublication":{"titleSuggestions":["","",""],"shortDescriptionSuggestions":["","",""],"longDescriptionSuggestions":["","",""],"hashtags":[""]},"production":{"renderEngine":"HyperFrames","visualQa":true,"extraNotes":""},"delivery":{"priority":"high","outputFilename":"","scheduledFor":""}}`,
  planning_scenes_batch: `{"scenes":[{"order":1,"title":"","act":"hook","startSec":0,"endSec":5,"sceneSpeed":"normal","effectId":"","worldId":null,"characterIds":[],"propIds":[],"sfxRoles":["whoosh"],"cameraMove":"dolly-in","transitionIn":"cross-zoom","transitionDurationSec":0.45,"spoken":"","onScreenText":"","visualIntent":"","enrichmentPlan":{"variablesOverride":{"headline":"","subtitle":""},"mediaBindings":{"bg":{"type":"image","source":"generate","prompt":""},"hero":{"type":"image","source":"generate","prompt":""}},"colorContrast":{"contrastBoost":1.08,"brightness":1.02,"overlayOpacity":0.35},"appliedGlobalAssets":[]}}]}`,
  worker_job: `{"scenes_queue":[{"sceneIndex":1,"act":"hook","effectId":"id","worldId":"id|null","characterIds":[],"propIds":[],"startSec":0,"endSec":4.5,"durationSec":4.5,"spoken":"str","onScreenText":"str","transitionIn":"whip-up","transitionDurationSec":0.45,"variablesOverride":{},"slotAssignments":{},"sfxCues":[{"sfxAssetId":"id","role":"whoosh","offsetSec":0.2,"vol":0.9}]}],"renderChecklist":{"narrationFirst":true,"aspectRatio":"9:16","targetLufs":-14,"brandPaletteLocked":true,"zeroConsecutiveEffectRepeat":true}}`,
  scene_enrichment: `{"soundtrackRoute":"str","temporaryModel":{"name":"str","styleId":"id","totalDurationSec":45},"generatedCustomAssets":[],"scenes":[{"sceneIndex":1,"effectId":"id","worldId":"id|null","characterIds":[],"propIds":[],"variablesOverride":{},"slotAssignments":{},"extendedItems":[],"animatedTextLayers":[],"proceduralAction":"talk-gesture"}],"polishManifest":{"transitions":[],"microFxCues":[],"extraSfxCues":[]}}`,
  queue_dispatch: `{"queueStatus":"dispatched|idle|waiting_approval","currentJobId":"id","nextJobId":"id|null","executionMode":"turbo|manual","renderedOutputs":[]}`,
  bgm_selection: `{"bgmAssetId":"id_real","bgmMood":"str","volume":0.18,"duckingDb":-12,"rationale":"str"}`,
  narration_expand: `{"fullNarration":"PT-BR contínuo","estimatedWordCount":75,"estimatedDurationSec":30,"toneApplied":"str"}`,
  brand_enrich: `{"segment":"str","tagline":"str","ttsPronunciation":"str","defaultVoice":"str","defaultFormat":"1080x1920 (9:16)","defaultFps":30,"accentColor":"#hex","primaryColor":"#hex","secondaryColor":"#hex","colors":{"brand":[],"semantic":[],"surfaces":[]},"typography":{"display":"str","editorial":"str","body":"str","mono":"str"},"videoPrefs":{"pacing":"str","approvedStyle":"id","subtitles":"str","bgm":"str","sfx":"str","forbidden":"str"},"communication":{"tone":"str","channels":"str","defaultCta":"str","audience":"str"},"brandDossier":{"summary":"str","targetAudience":"str","toneOfVoice":"str","keyDifferentials":"str","visualGuidelines":"str","ctaDefault":"str"}}`,
  effect_create_edit: `{"summary":"str","changedFields":[],"proposedPatch":{"name":"str","category":"str","durationSec":4.5,"whenToUse":"str","variablesSchema":{},"mediaSlots":[],"htmlTemplate":"str","cssTemplate":"str","gsapTimeline":"str","audio":{"sfxCues":[]}}}`,
  model_create_edit: `{"summary":"str","changedFields":[],"proposedPatch":{"name":"str","tagline":"str","pacingLabel":"str","defaultStyleId":"id","narrativeFormat":"viral-short","previewTopic":"Geração de Vídeos com IA","totalDurationSec":30,"scenes":[]}}`,
  world_create_edit: `{"summary":"str","changedFields":[],"proposedPatch":{"name":"str","description":"str","category":"studio","groundPlane":{"groundY":78,"horizonY":52,"perspectiveScale":1},"lighting":{"keyColor":"#FFF3D6","shadowColor":"#5B5173","ambientIntensity":0.72,"mood":"warm-studio"},"renderPipeline":{},"aiPrompt":"str","sfxAmbientId":null}}`,
  character_create_edit: `{"summary":"str","changedFields":[],"proposedPatch":{"name":"str","archetype":"narrator","expression":"happy","defaultAction":"talk-gesture","transparentBackground":true,"traits":{},"dualColorLock":{"preserveNaturalColors":["skin","hair"],"inheritBrandColors":["outfit"]},"visemeProfile":"pt-br-6-visemes"}}`,
  object_create_edit: `{"summary":"str","changedFields":[],"proposedPatch":{"name":"str","kind":"tech","category":"str","motionPreset":"float","transparentBackground":true,"propConfig":{},"dualColorSlots":{},"svgMarkup":"str","sfxRole":"pop"}}`,
  style_create_edit: `{"summary":"str","changedFields":[],"proposedPatch":{"name":"str","family":"editorial","whenToUse":"str","tokens":{},"surfaceFx":{},"aiDirectives":{},"cssSkinOverride":""}}`,
  animated_text_create_edit: `{"summary":"str","changedFields":[],"proposedPatch":{"name":"str","layer":{"text":"str","themeId":"hormozi-pop","position":"center","fontSize":48,"entranceAnim":"pop-scale","exitAnim":"fade-out","syncWithTts":true},"sfxRole":"pop"}}`,
  temporary_model_audio: `{"temporaryModel":{"name":"str","styleId":"id","totalDurationSec":30,"scenes":[]},"bgmTrack":{"assetId":"id","mood":"str","volume":0.18,"duckingDb":-12},"sfxCues":[]}`,
  noble_assets: `{"generatedAssets":[{"type":"world|character|object","id":"id","name":"str","usedInScenes":[1],"aiPrompt":"str","payload":{}}]}`,
  polish_qa: `{"qaPassed":true,"overallScore":95,"issuesFound":[],"polishedScenesPatch":[]}`,
  reference_extract_8in1: `{"style":{},"effects":[],"sfx":[],"animatedTexts":[],"worlds":[],"objects":[],"characters":[],"videoModel":{"id":"id","name":"str","previewTopic":"Geração de Vídeos com IA","defaultStyleId":"id","scenes":[]}}`,
  image_generation_envelope: `{"prompt":"cinematic single-frame English image prompt, no hex codes, no grid/collage","negativePrompt":"text, watermark, collage, grid, hex codes","aspectRatio":"9:16|16:9|1:1"}`,
  video_generation_envelope: `{"prompt":"cinematic single-shot English video prompt, smooth camera motion, no hex codes, no collage","negativePrompt":"text, watermark, collage, grid, flicker","aspectRatio":"9:16|16:9|1:1","durationSec":5}`,
  procedural_generation_envelope: `{"prompt":"2D/2.5D procedural blueprint description","styleId":"","colorMode":"auto"}`,
};

