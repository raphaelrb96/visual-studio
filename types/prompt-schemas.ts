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
  | 'brand_enrich'
  | 'narration_expand'
  | 'bgm_selection'
  | 'image_generation_envelope'
  | 'video_generation_envelope';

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
// 4. REGISTRO UNIFICADO DE SCHEMAS JSON ENRIQUECIDOS PARA TODOS OS 19 PROMPTS
// ============================================================================

export const PROMPT_RESPONSE_SCHEMAS: Record<UniversalPromptKind, string> = {
  planning: buildPlanningGeneralSchemaJson(),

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
    desc: 'Injeta a tipagem oficial completa do objeto de Planejamento Geral (briefing, formato, visual, narração, áudio, estratégia, copy social com 3 variações e entrega).',
    commands:
      '- Retorne **APENAS JSON válido** sem markdown extra ou comentários.\n- **PROIBIDO** incluir o array `"scenes"` nesta etapa.\n- Preencha **100% dos blocos** (`briefing`, `format`, `visual`, `narration`, `audio`, `strategy`, `socialPublication`, `production`, `delivery`).\n- Em `socialPublication`, gere obrigatoriamente **3 sugestões de título**, **3 descrições curtas** e **3 descrições longas** em PT-BR humano.',
  },
  planning_scenes_batch: {
    kind: 'planning_scenes_batch',
    topicId: 'schema_planning_scenes',
    varName: '{{SCHEMA_PLANNING_SCENES}}',
    label: 'Schema JSON · Lote de Cenas (Etapa 2)',
    desc: 'Injeta a tipagem oficial do array de cenas planejadas (`scenes[]`) com efeito, mundo, personagens, objetos, transições, câmera, falas e slots.',
    commands:
      '- Retorne **APENAS JSON válido** contendo o objeto raiz `{ "scenes": [...] }`.\n- **LEI DO TEMPO MÍNIMO DO EFEITO (OBRIGATÓRIA)**: antes de definir `startSec` e `endSec` de cada cena, consulte o tempo mínimo (`min Xs`) do `effectId` escolhido no catálogo. **NUNCA** coloque um efeito com tempo mínimo maior que a duração da cena (ex.: efeito de 8s em cena de 2s = catástrofe visual). Sempre defina `endSec - startSec >= tempo mínimo do efeito` ou escolha um efeito compatível com a duração desejada.\n- **PREENCHIMENTO 100% OBRIGATÓRIO DE VARIÁVEIS (SEM EXCEÇÃO)**: cada efeito no catálogo lista `Vars(N): chave[tipo min..max c]`. Preencha **TODAS** as variáveis declaradas do `effectId` escolhido — variáveis de `text`/`metric`/`list` em `variablesOverride` respeitando rigorosamente `min..max` caracteres, e variáveis de `image`/`video`/`media`/`element_3d`/`world`/`character` em `slotAssignments` (ou `worldId`/`characterIds`). Nenhuma variável pode ficar vazia ou passar batido.\n- Garanta **100% de cobertura de `effectId` ativos** do catálogo sem repetir o mesmo efeito em cenas consecutivas.\n- Mantenha `startSec` e `endSec` contínuos sem lacunas.',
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

