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

export type UniversalPromptKind =
  | 'planning'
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
  | 'brand_enrich';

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
  const esc = (v?: string, fallback = '') => (v ?? fallback).replace(/"/g, '\\"');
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
  "brandAssets": ["brandRoute:..."]
}`;
}

// ============================================================================
// 4. REGISTRO UNIFICADO DE SCHEMAS JSON PARA OS 16 PROMPTS
// ============================================================================

export const PROMPT_RESPONSE_SCHEMAS: Record<UniversalPromptKind, string> = {
  planning: buildPlanningGeneralSchemaJson(),

  planning_scenes_batch: `{
  "scenes": [
    {
      "order": 1,
      "title": "Título curto da cena",
      "act": "hook | tension | demo | proof | climax | cta",
      "startSec": 0,
      "endSec": 5,
      "sceneSpeed": "normal | fast | slow",
      "effectId": "id_ativo_do_catalogo_cloud",
      "worldId": "id_ambiente_ativo_ou_opcional",
      "characterIds": [],
      "propIds": [],
      "sfxRoles": ["whoosh", "pop"],
      "cameraMove": "dolly-in | pan-right | ken-burns | static",
      "transitionIn": "cross-zoom | whip-pan | fade-black | track-matte-zoom",
      "spoken": "trecho exato falado nesta cena",
      "onScreenText": "TEXTO CURTO NA TELA",
      "visualIntent": "Descrição visual clara da cena"
    }
  ]
}`,

  worker_job: `{
  "scenes_queue": [
    {
      "sceneIndex": 1,
      "effectId": "id_valido",
      "durationSec": 4.5,
      "spoken": "fala exata",
      "variablesOverride": { "headline": "...", "subtitle": "..." },
      "slotAssignments": { "hero": "brandRoute:... ou publicSearch:..." },
      "sfxCues": [{ "sfxAssetId": "id_sfx", "offsetSec": 0.2, "vol": 0.9 }]
    }
  ],
  "renderChecklist": { "narrationFirst": true, "aspectRatio": "9:16" }
}`,

  scene_enrichment: `{
  "soundtrackRoute": "global/audio/bgm/...",
  "temporaryModel": { "styleId": "id_unico", "totalDurationSec": 45 },
  "generatedCustomAssets": [],
  "scenes": [
    {
      "sceneIndex": 1,
      "effectId": "id_ativo_do_catalogo",
      "worldId": "id_ambiente_opcional",
      "characterIds": [],
      "propIds": [],
      "variablesOverride": { "headline": "<=28c", "subtitle": "<=48c", "items": ["..."] },
      "slotAssignments": { "hero": "brandRoute:... ou publicSearch:..." },
      "extendedItems": [],
      "animatedTextLayers": [],
      "proceduralAction": "talk-gesture | walk-cycle | wave-hand | point-to-target | idle-breathe"
    }
  ],
  "polishManifest": {
    "transitions": [{ "fromScene": 1, "toScene": 2, "transitionId": "whip-up", "durationSec": 0.45 }],
    "microFxCues": [{ "atSec": 1.2, "kind": "zoom-punch", "intensity": 0.7 }],
    "extraSfxCues": [{ "atSec": 1.2, "sfxRole": "impact", "vol": 0.36 }]
  }
}`,

  queue_dispatch: `{
  "queueStatus": "dispatched",
  "nextJobId": "...",
  "renderedOutputs": []
}`,
  brand_enrich: `{
  "segment": "string",
  "tagline": "string",
  "ttsPronunciation": "string",
  "defaultVoice": "pt-BR-AntonioNeural | pt-BR-ThalitaMultilingualNeural | pt-BR-FranciscaNeural",
  "defaultFormat": "1080x1920 (9:16)",
  "defaultFps": 30,
  "accentColor": "#hex",
  "primaryColor": "#hex",
  "secondaryColor": "#hex",
  "colors": {
    "brand": [{"hex": "#hex", "label": "string"}],
    "semantic": [{"hex": "#hex", "label": "string"}],
    "surfaces": [{"hex": "#hex", "label": "string"}]
  },
  "typography": { "display": "string", "editorial": "string", "body": "string", "mono": "string" },
  "videoPrefs": { "pacing": "string", "approvedStyle": "string", "subtitles": "string", "bgm": "string", "sfx": "string", "forbidden": "string" },
  "communication": { "tone": "string", "channels": "string", "defaultCta": "string", "audience": "string" },
  "brandDossier": { "summary": "string", "targetAudience": "string", "toneOfVoice": "string", "keyDifferentials": "string", "visualGuidelines": "string", "ctaDefault": "string" }
}`,

  effect_create_edit: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["campo1"],
  "proposedPatch": { "durationSec": 4.5, "htmlTemplate": "...", "cssTemplate": "...", "gsapTimeline": "...", "audio": { "sfxCues": [] } }
}`,

  model_create_edit: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["scenes"],
  "proposedPatch": { "tagline": "...", "defaultStyleId": "...", "scenes": [] }
}`,

  world_create_edit: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["renderPipeline", "groundPlane"],
  "proposedPatch": { "groundPlane": { "groundY": 78 }, "renderPipeline": {}, "aiPrompt": "..." }
}`,

  character_create_edit: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["traits", "expression"],
  "proposedPatch": { "expression": "happy", "traits": { "headScale": 1.0, "outlineWeight": 1.0 } }
}`,

  object_create_edit: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["motionPreset", "propConfig"],
  "proposedPatch": { "motionPreset": "float", "propConfig": { "strokeScale": 1.0, "motionSpeed": 1.0 } }
}`,

  style_create_edit: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["tokens", "surfaceFx"],
  "proposedPatch": { "tokens": {}, "surfaceFx": {}, "cssSkinOverride": "" }
}`,

  animated_text_create_edit: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["layer"],
  "proposedPatch": { "layer": { "themeId": "hormozi-pop", "text": "..." } }
}`,

  temporary_model_audio: `{
  "temporaryModel": { "name": "...", "scenes": [] },
  "bgmTrack": { "assetId": "...", "volume": 0.18 },
  "sfxCues": []
}`,

  noble_assets: `{
  "generatedAssets": [
    { "type": "world | character | object", "id": "...", "payload": {} }
  ]
}`,

  polish_qa: `{
  "qaPassed": true,
  "issuesFound": [],
  "polishedScenesPatch": []
}`,

  reference_extract_8in1: `{
  "style": {},
  "effects": [],
  "sfx": [],
  "animatedTexts": [],
  "worlds": [],
  "objects": [],
  "characters": [],
  "videoModel": { "previewTopic": "Geração de Vídeos com IA", "scenes": [] }
}`,
};
