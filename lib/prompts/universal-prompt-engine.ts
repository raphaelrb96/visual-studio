import {
  formatSnapshotAnimatedTexts,
  formatSnapshotAudioSfx,
  formatSnapshotCharacters,
  formatSnapshotEffects,
  formatSnapshotModels,
  formatSnapshotObjects,
  formatSnapshotStyles,
  formatSnapshotWorlds,
  type LiveCloudCatalogSnapshot,
} from '@/lib/server/cloud-catalog-snapshot';
import { formatMotionCraftPromptBlock } from '@/lib/studio-2d/motion-transitions';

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
  | 'queue_dispatch';

export const STUDIO_SKILLS_CATALOG = [
  { id: 'hyperframes', label: 'HyperFrames', desc: 'Renderização HTML → vídeo, timeline e preview.' },
  { id: 'hyperframes-cli', label: 'HyperFrames CLI', desc: 'Scaffold, check frames, render e timeline JSON.' },
  { id: 'video-script-architect', label: 'Video Script Architect', desc: 'Roteiro beat-by-beat + síntese TTS + mixagem BGM/SFX.' },
  { id: 'humanizer-copy', label: 'Humanizer Copy', desc: 'Reescreve hooks, títulos e narração sem clichês de IA.' },
  { id: 'cinema-director-opus', label: 'Cinema Director Opus', desc: 'Ritmo cinematográfico, transições nativas e readcheck.' },
  { id: 'cartoon-world-director', label: 'Cartoon World Director', desc: 'Direção 2D/2.5D, 8 camadas, tinta plum e luz de cena.' },
  { id: 'motion-style-replicator', label: 'Motion Style Replicator', desc: 'Compilação para HyperFrames, Remotion e FFmpeg.' },
  { id: 'impeccable-visual-qa', label: 'Impeccable Visual QA', desc: 'QA visual por contact-sheet, anti-repetição e ritmo.' },
  { id: 'design-system-extractor', label: 'Design System Extractor', desc: 'Engenharia reversa de vídeo de referência em 8 ativos.' },
  { id: 'studio-assets-craftsman', label: 'Studio Assets Craftsman', desc: 'Refinamento de efeitos 360×640, estilos e modelos.' },
  { id: 'roto-cutout-compositor', label: 'Roto Cutout Compositor', desc: 'Recorte alfa, Z-layers e composição em profundidade.' },
  { id: 'archive-org-visual-db', label: 'Archive.org Visual DB', desc: 'Busca de B-roll, texturas e loops CC0 no Internet Archive.' },
] as const;

export interface PromptKindMeta {
  kind: UniversalPromptKind;
  label: string;
  description: string;
  defaultTopics: string[];
  defaultSkills?: string[];
  responseSchemaJson: string;
}

export interface PromptTemplateOverride {
  kind: UniversalPromptKind;
  systemPreamble?: string;
  extraInstructions?: string;
  negativeRules?: string;
  enabledTopics?: string[];
  enabledSkills?: string[];
  topicOverrides?: Record<string, string>;
  updatedAtIso?: string;
  updatedByAdminUid?: string;
}

export interface UniversalPromptParams {
  brandName?: string;
  ttsPronunciation?: string;
  title?: string;
  idea?: string;
  styleId?: string;
  durationSec?: number;
  sceneDurationSec?: number;
  aspectRatio?: '9:16' | '16:9' | '1:1';
  bgmRoutes?: string[];
  brandAssetRoutes?: string[];
  referenceNotes?: string;
  currentItem?: Record<string, unknown>;
  instruction?: string;
  scenesBatch?: unknown[];
  /** Define se o prompt vai para chamada interna de API (sem comandos HTTP) ou cópia manual (com comandos HTTP de callback) */
  deliveryMode?: 'internal_api' | 'manual_copy';
  appUrl?: string;
  uid?: string;
  brandId?: string;
  jobId?: string;
  jobToken?: string;
  planId?: string;
  resolvedSkillsContent?: Record<string, string>;
  targetId?: string;
  targetCollection?: string;
}

export const ALL_PROMPT_TOPICS = [
  { id: 'brand_identity', label: '1. Identidade & Marca (Zero Logo Automática)' },
  { id: 'approved_planning', label: 'Planejamento Aprovado & Cenas Planejadas' },
  { id: 'narration_first', label: '2. Lei Narrativa-Primeiro (PT-BR)' },
  { id: 'video_models', label: '3. Catálogo Vivo de Modelos de Vídeo' },
  { id: 'effects', label: '4. Catálogo Vivo de Efeitos Visuais' },
  { id: 'styles', label: '5. Catálogo Vivo de Temas & Estilos (41)' },
  { id: 'worlds', label: '6. Ambientes 2D/2.5D & Pipeline 8 Camadas' },
  { id: 'characters', label: '7. Personagens 2D (Rig + Visemas + Dual-Color)' },
  { id: 'objects', label: '8. Objetos 2D (SVG + propConfig)' },
  { id: 'animated_texts', label: '9. Textos Animados & 10 Temas de Legenda' },
  { id: 'transitions', label: '10. Transições Cinematográficas Nativas (16)' },
  { id: 'sound_design', label: '11. Design Sonoro: SFX & Trilhas (Cloud)' },
  { id: 'reference_analysis', label: '12. Análise de Referência Visual' },
  { id: 'external_media', label: '13. Mídias da Marca & Busca Externa CC0' },
  { id: 'ondemand_assets', label: '14. Geração Sob Demanda (2.5D IA / SVG)' },
  { id: 'bootstrap_setup', label: '15. Manual de Instalação (Bibliotecas & Repositórios)' },
  { id: 'response_schema', label: '16. Schema JSON Estrito de Retorno (Obrigatório)' },
] as const;

export const PROMPT_KIND_REGISTRY: Record<UniversalPromptKind, PromptKindMeta> = {
  planning: {
    kind: 'planning',
    label: 'Planejamento Geral (Etapa 1 · Atributos & Narrativa)',
    description: 'Etapa 1 fixa do planejamento: preenche briefing, narrativa completa, estilo, tipografia, legenda, narração, trilha, estratégia e mídias da marca (SEM gerar cenas).',
    defaultSkills: [
      'video-script-architect',
      'humanizer-copy',
      'cinema-director-opus',
    ],
    defaultTopics: [
      'brand_identity',
      'narration_first',
      'styles',
      'animated_texts',
      'sound_design',
      'reference_analysis',
      'external_media',
    ],
    responseSchemaJson: `{
  "title": "Título curto e forte do vídeo",
  "styleId": "id_unico_do_estilo_para_o_video_inteiro",
  "narrativeFormat": "viral-short | cartoon-story | documentary | short-film | explainer",
  "captionThemeId": "hormozi-pop | vox-editorial | neon-outline | glass-minimal | kinetic-stamp | mono-terminal | cinema-subtitle | comic-burst | editorial-serif | minimal-bar",
  "typography": "Nome da tipografia ou Seguir o modelo",
  "fullNarration": "Narração contínua natural em PT-BR sem cortes e sem clichês de IA",
  "briefing": {
    "brandOrTopic": "Assunto principal",
    "audience": "Público-alvo específico",
    "region": "Brasil (Nacional)",
    "objective": "Vender / gerar conversão",
    "ctaText": "Chamada para ação final"
  },
  "format": {
    "aspectRatio": "9:16 | 16:9 | 1:1",
    "durationSec": 30,
    "sceneDurationSec": 5,
    "hookStyle": "Pergunta Direta | Dado Chocante | Dor + Promessa",
    "cutPacing": "Dinâmico (Reels) | Frenético (TikTok) | Equilibrado (Editorial)"
  },
  "narration": {
    "voice": "pt-BR-AntonioNeural",
    "rate": "1.0x",
    "tone": "Energético | Persuasivo | Didático | Cinematográfico"
  },
  "audio": {
    "includeBgm": true,
    "bgmRoute": "string ou null",
    "sfxLevel": "Equilibrado | Impacto Viral | Sutil"
  },
  "strategy": {
    "pillar": "Educação & Tutorial | Prova Social & Cases | Oferta Direta & Conversão",
    "persona": "Decisor / Empreendedor",
    "funnel_stage": "Topo (Atração) | Meio (Consideração) | Fundo (Conversão)",
    "storyboardStrategy": "Resumo da linha narrativa e ritmo visual para guiar a Etapa 2 (Lotes de Cenas)"
  },
  "brandAssets": ["brandRoute:..."]
}`,
  },
  planning_scenes_batch: {
    kind: 'planning_scenes_batch',
    label: 'Planejamento de Cenas em Lote (Etapa 2 · Escalável)',
    description: 'Etapa 2 escalável do planejamento (Plano de Cenas): recebe a narrativa e estratégia da Etapa 1 + catálogo completo de cena (efeitos, mundos, personagens, objetos, transições) e gera exatamente N cenas inéditas por lote, garantindo cobertura de efeitos >= número de cenas.',
    defaultSkills: [
      'cinema-director-opus',
      'cartoon-world-director',
      'impeccable-visual-qa',
    ],
    defaultTopics: [
      'narration_first',
      'effects',
      'worlds',
      'characters',
      'objects',
      'transitions',
      'sound_design',
      'ondemand_assets',
    ],
    responseSchemaJson: `{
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
  },
  worker_job: {
    kind: 'worker_job',
    label: 'Prompt de Trabalho (Render / Worker)',
    description: 'Usado na execução de trabalhos na fila local ou cloud.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: [
      'brand_identity',
      'approved_planning',
      'narration_first',
      'bootstrap_setup',
    ],
    responseSchemaJson: `{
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
  },
  scene_enrichment: {
    kind: 'scene_enrichment',
    label: 'Enriquecimento de Cenas (Micro-Lotes)',
    description: 'Preenche variáveis, slots de mídia, textos animados e ações por lote de cenas.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: [
      'brand_identity',
      'animated_texts',
      'characters',
      'objects',
      'external_media',
      'ondemand_assets',
      'response_schema',
    ],
    responseSchemaJson: `{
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
  },
  queue_dispatch: {
    kind: 'queue_dispatch',
    label: 'Despacho de Fila de Trabalhos',
    description: 'Orquestra a fila sequencial de trabalhos pendentes e puxa o próximo job automaticamente.',
    defaultSkills: ['hyperframes', 'hyperframes-cli', 'motion-style-replicator', 'impeccable-visual-qa'],
    defaultTopics: ['narration_first', 'video_models', 'effects', 'sound_design', 'bootstrap_setup'],
    responseSchemaJson: `{
  "queueStatus": "dispatched",
  "nextJobId": "...",
  "renderedOutputs": []
}`,
  },
  effect_create_edit: {
    kind: 'effect_create_edit',
    label: 'Editor de Efeitos Visuais',
    description: 'Edição assistida por IA de HTML/CSS/GSAP, slots e SFX de um efeito.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: ['brand_identity', 'sound_design', 'transitions', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["campo1"],
  "proposedPatch": { "durationSec": 4.5, "htmlTemplate": "...", "cssTemplate": "...", "gsapTimeline": "...", "audio": { "sfxCues": [] } }
}`,
  },
  model_create_edit: {
    kind: 'model_create_edit',
    label: 'Editor de Modelos de Vídeo',
    description: 'Edição assistida de cenas, roteiro, narração, objetos e SFX de um modelo.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: [
      'narration_first',
      'effects',
      'styles',
      'worlds',
      'characters',
      'objects',
      'animated_texts',
      'transitions',
      'sound_design',
      'response_schema',
    ],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["scenes"],
  "proposedPatch": { "tagline": "...", "defaultStyleId": "...", "scenes": [] }
}`,
  },
  world_create_edit: {
    kind: 'world_create_edit',
    label: 'Editor de Ambientes 2D/2.5D',
    description: 'Edição de Pipeline de 8 Camadas, chão calibrado e atmosfera.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: ['worlds', 'sound_design', 'ondemand_assets', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["renderPipeline", "groundPlane"],
  "proposedPatch": { "groundPlane": { "groundY": 78 }, "renderPipeline": {}, "aiPrompt": "..." }
}`,
  },
  character_create_edit: {
    kind: 'character_create_edit',
    label: 'Editor de Personagens 2D',
    description: 'Edição de rig, traits anatômicos, cores fiéis vs uniforme e SFX.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: ['brand_identity', 'characters', 'sound_design', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["traits", "expression"],
  "proposedPatch": { "expression": "happy", "traits": { "headScale": 1.0, "outlineWeight": 1.0 } }
}`,
  },
  object_create_edit: {
    kind: 'object_create_edit',
    label: 'Editor de Objetos 2D',
    description: 'Edição de motionPreset, propConfig, cores e SVG.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: ['brand_identity', 'objects', 'sound_design', 'ondemand_assets', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["motionPreset", "propConfig"],
  "proposedPatch": { "motionPreset": "float", "propConfig": { "strokeScale": 1.0, "motionSpeed": 1.0 } }
}`,
  },
  style_create_edit: {
    kind: 'style_create_edit',
    label: 'Editor de Temas & Estilos',
    description: 'Edição de Design Tokens, surfaceFx, fontes e diretrizes de IA.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: ['styles', 'sound_design', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["tokens", "surfaceFx"],
  "proposedPatch": { "tokens": {}, "surfaceFx": {}, "cssSkinOverride": "" }
}`,
  },
  animated_text_create_edit: {
    kind: 'animated_text_create_edit',
    label: 'Editor de Textos Animados',
    description: 'Edição de tema de legenda, animações de entrada/saída e sincronia.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: ['animated_texts', 'sound_design', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["layer"],
  "proposedPatch": { "layer": { "themeId": "hormozi-pop", "text": "..." } }
}`,
  },
  temporary_model_audio: {
    kind: 'temporary_model_audio',
    label: 'Modelo Temporário & Trilha Sonora',
    description: 'Gera modelo temporário enriquecido de cenas, narração e trilha sonora/SFX base.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: [
      'narration_first',
      'video_models',
      'sound_design',
      'effects',
      'response_schema',
    ],
    responseSchemaJson: `{
  "temporaryModel": { "name": "...", "scenes": [] },
  "bgmTrack": { "assetId": "...", "volume": 0.18 },
  "sfxCues": []
}`,
  },
  noble_assets: {
    kind: 'noble_assets',
    label: 'Geração de Ativos Nobres (2D/2.5D)',
    description: 'Gera ativos nobres inéditos (ambientes 2.5D, personagens, objetos e cenas) sob demanda.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: [
      'brand_identity',
      'styles',
      'worlds',
      'characters',
      'objects',
      'ondemand_assets',
      'response_schema',
    ],
    responseSchemaJson: `{
  "generatedAssets": [
    { "type": "world | character | object", "id": "...", "payload": {} }
  ]
}`,
  },
  polish_qa: {
    kind: 'polish_qa',
    label: 'Polimento & Check-up Final',
    description: 'Auditoria visual final, ritmo, transições cinematográficas, anti-repetição e mixagem.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: [
      'narration_first',
      'effects',
      'animated_texts',
      'transitions',
      'sound_design',
      'response_schema',
    ],
    responseSchemaJson: `{
  "qaPassed": true,
  "issuesFound": [],
  "polishedScenesPatch": []
}`,
  },
  reference_extract_8in1: {
    kind: 'reference_extract_8in1',
    label: 'Extrator 8-em-1 de Referência',
    description: 'Engenharia reversa de vídeo de referência em 8 ativos desacoplados.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: [
      'brand_identity',
      'narration_first',
      'effects',
      'styles',
      'worlds',
      'characters',
      'objects',
      'animated_texts',
      'transitions',
      'sound_design',
      'reference_analysis',
      'response_schema',
    ],
    responseSchemaJson: `{
  "style": {},
  "effects": [],
  "sfx": [],
  "animatedTexts": [],
  "worlds": [],
  "objects": [],
  "characters": [],
  "videoModel": { "previewTopic": "Geração de Vídeos com IA", "scenes": [] }
}`,
  },
};

export function estimateTokens(text: string): number {
  return Math.ceil((text || '').length / 3.8);
}

function resolveTopicCloudData(
  topicId: string,
  params: UniversalPromptParams,
  snapshot: LiveCloudCatalogSnapshot
): string {
  switch (topicId) {
    case 'video_models':
      return snapshot.models.length > 0 ? formatSnapshotModels(snapshot) : '(nenhum modelo ativo)';
    case 'effects':
      return snapshot.effects.length > 0 ? formatSnapshotEffects(snapshot) : '(nenhum efeito ativo)';
    case 'styles':
      return snapshot.styles.length > 0 ? formatSnapshotStyles(snapshot) : '(nenhum estilo ativo)';
    case 'worlds':
      return snapshot.worlds.length > 0 ? formatSnapshotWorlds(snapshot) : '(nenhum ambiente ativo)';
    case 'characters':
      return snapshot.characters.length > 0 ? formatSnapshotCharacters(snapshot) : '(nenhum personagem ativo)';
    case 'objects':
      return snapshot.objects.length > 0 ? formatSnapshotObjects(snapshot) : '(nenhum objeto ativo)';
    case 'animated_texts':
      return snapshot.animatedTexts.length > 0 ? formatSnapshotAnimatedTexts(snapshot) : '(nenhum texto ativo)';
    case 'transitions':
      return formatMotionCraftPromptBlock();
    case 'sound_design': {
      // Se o usuário tiver áudios/trilhas favoritos, envia SOMENTE os favoritos; caso contrário, envia o catálogo global.
      if (params.bgmRoutes && params.bgmRoutes.length > 0) {
        return `TRILHAS & ÁUDIOS FAVORITOS DA MARCA: ${JSON.stringify(params.bgmRoutes)}`;
      }
      return snapshot.audioAssets.length > 0
        ? formatSnapshotAudioSfx(snapshot, 40)
        : 'Use os SFX nativos sincronizados dos efeitos/modelos.';
    }
    case 'reference_analysis':
      return params.referenceNotes || '';
    case 'external_media':
      return params.brandAssetRoutes?.length
        ? `MÍDIAS PRIVADAS DA MARCA: ${JSON.stringify(params.brandAssetRoutes)}`
        : '';
    default:
      return '';
  }
}

export function getDefaultTopicTemplates(
  kind: UniversalPromptKind
): Record<string, string> {
  const meta = PROMPT_KIND_REGISTRY[kind];
  return {
    brand_identity:
      '### 1. IDENTIDADE & PALETA DA MARCA (BRAND PALETTE LOCK TOTAL)\n- **Adaptação 100% à Marca**: Aplique a paleta oficial da marca em **TUDO o que tiver cor de componente** (cards, badges, headlines, gráficos, efeitos, objetos, bordas, fundos e destaques), sempre com contraste oposto garantido (`dual-palette.ts`).\n- **Proibição de Desvio**: NUNCA use cores pré-definidas (ex: roxo/verde/azul genérico) que conflitem ou quebrem o contraste com a paleta do cliente.\n- ZERO logomarca automática em ativos globais.',
    approved_planning:
      '### PLANEJAMENTO APROVADO (100% DO DOCUMENTO & CENAS)\n- Utilize integralmente o documento do planejamento aprovado (`{{PLANNING_DOCUMENT}}`) e todas as cenas planejadas (`{{PLANNED_SCENES}}`) enviadas no contexto da execução, preservando falas, headlines, efeitos e ordem.',
    narration_first:
      '### 2. LEI NARRATIVA-PRIMEIRO (NARRATION-FIRST)\n- Escreva narração contínua em PT-BR natural, humana e rítmica (sem clichês de IA).\n- A duração real da fala na nuvem sempre comanda durationSec, startSec, textos e gatilhos de SFX.',
    video_models: '### 3. CATÁLOGO VIVO DE MODELOS DE VÍDEO\n{{CLOUD_MODELS}}',
    effects:
      '### 4. CATÁLOGO VIVO DE EFEITOS VISUAIS (não repita effectId consecutivo)\n{{CLOUD_EFFECTS}}',
    styles: '### 5. CATÁLOGO VIVO DE TEMAS & ESTILOS\n{{CLOUD_STYLES}}',
    worlds: '### 6. AMBIENTES 2D/2.5D & PIPELINE 8 CAMADAS\n{{CLOUD_WORLDS}}',
    characters: '### 7. PERSONAGENS 2D\n{{CLOUD_CHARACTERS}}',
    objects: '### 8. OBJETOS 2D\n{{CLOUD_OBJECTS}}',
    animated_texts: '### 9. TEXTOS ANIMADOS & 10 TEMAS DE LEGENDA\n{{CLOUD_TEXTS}}',
    transitions: '### 10. TRANSIÇÕES CINEMATOGRÁFICAS NATIVAS\n{{CLOUD_TRANSITIONS}}',
    sound_design:
      '### 11. DESIGN SONORO: SFX & TRILHAS (SINCRONIA PADRÃO PRÉVIA + ANTI-MONOTONIA)\n{{CLOUD_AUDIO}}\n- **Regra de Favoritos**: priorize sempre as trilhas (BGM) e SFX favoritos da marca. Se houver mais de um favorito, varie entre eles.\n- **Padronização da Sincronia Sonora**: siga exatamente o mesmo padrão de sincronia exibido na prévia dos Efeitos e Modelos (`effect.audio.sfxCues[]` escalado proporcionalmente: `offsetSec * (sceneDur / effectDur)`).\n- **Anti-Monotonia Sonora**: NUNCA repita o mesmo SFX consecutivo entre cenas e NUNCA deixe cenas sem SFX interno.',
    reference_analysis: '### 12. ANÁLISE DE REFERÊNCIA VISUAL\n{{CLOUD_REFERENCE}}',
    external_media:
      '### 13. MÍDIAS DA MARCA & BUSCA EXTERNA COERENTE\n{{CLOUD_BRAND_MEDIA}}\n- Use `"brandRoute:<path>"` para ativos da marca ou `"publicSearch:<query_especifica_em_ingles>"` para mídia externa/CC0.\n- **Coerência Narrativa Obrigatória**: a query de busca externa DEVE descrever exatamente a ação, objeto ou cenário falado naquela cena específica (ex: `"delivery driver handing package to customer"` em vez de `"abstract blue background"`). Nunca busque imagens genéricas ou abstratas desconexas da narração.',
    ondemand_assets:
      '### 14. GERAÇÃO SOB DEMANDA (2.5D IA / Three.js + GSAP / SVG CC0)\n- Quando a cena precisar de cenário inédito, preencha aiPrompt com plano de chão limpo para ancoragem de avatar.\n- **Interfaces Visuais & Objetos 2.5D**: na fase de geração de interfaces visuais, utilize **Three.js + GSAP** (junto a HTML/SVG) para criar elementos 2.5D com profundidade, iluminação de estúdio e animações fluidas.',
    bootstrap_setup:
      '### 15. FLUXO OFICIAL DE EXECUÇÃO (11 PASSOS · NARRATIVA-PRIMEIRO)\n**Regra Absoluta**: Narrativa-Primeiro — a locução inteira comanda o relógio do vídeo. Cenas, textos, imagens e sons se encaixam nela, nunca o contrário. NÃO pare apenas gerando JSON!\n\n**Regras de Qualidade Visual & Sonora (Obrigatórias)**:\n- **SFX dentro de CADA cena**: preserve 100% os `sfxCues` nativos do efeito em todas as cenas (nunca deixe cena sem SFX interno sincronizado).\n- **Transições suaves**: proíba flashes ou cortes secos que pareçam erro de frame; use transições limpas com easing (`power2.out`).\n- **Textos curtos em Progress Bar Circular / KPIs**: máximo de 14 caracteres em anéis circulares para não quebrar a interface.\n- **Fotos Reais / B-Roll Obrigatórios (PROIBIDO SVG geométrico tampando buraco)**: para todo efeito com `[data-media-slot]` (`hero`, `card1..3`, `bg`), **busque fotos reais** via `render-engine/lib/fetch_public_media.js` (`fetchPublicMediaAsDataUri(query, cacheDir)`) com query específica em inglês descrevendo a cena falada, ou gere imagem realista com IA. **NUNCA** crie SVGs geométricos genéricos para substituir fotos.\n- **Curadoria de Avatar (Favoritos & Essenciais primeiro)**: priorize sempre os avatares favoritos/essenciais da marca (`char-narrator-pro`, `char-executive-host`, `char-cartoon-creator`). **PROIBIDO** usar `char-minimal-mascot-3d` em VSLs comerciais/SaaS; se não houver avatar adequado à persona, use `characterIds: []`. Use personagem em no máximo 30%–40% das cenas (abertura, viradas e CTA), deixando cenas de UI, gráficos e fotos 100% full-screen limpas.\n- **Objetos 2D (`propBindings`) Obrigatórios**: sempre que a cena citar ferramenta, produto ou ação (câmera, laptop, gráfico, smartphone, foguete, troféu), mapeie `propIds` coerentes (`obj-cinema-camera`, `obj-laptop-studio`, `obj-chart-card`, `obj-smartphone-916`, `obj-rocket-orbital`, etc.).\n- **Anti-Engessamento de Efeitos**: nunca repita a mesma espinha dorsal de efeitos entre vídeos — rotacione entre todos os 64 efeitos do catálogo e nunca repita `effectId` consecutivo.\n- **Sincronia Real de SFX (Regra Matemática Obrigatória)**: importe `render-engine/lib/sync_sfx_cues.js` (`buildSyncedSceneSfxEvents`) ao montar os eventos sonoros. Ele dispara o SFX de transição em `startSec + 0.04s`, lê `effect.audio.sfxCues[]` de `/api/studio/effects` (ou extrai automaticamente os timestamps reais do `effect.gsapTimeline` quando vazio) e compensa `transitionDurationSec * 0.5` para cada som bater no frame exato da animação. Na mixagem final (`ffmpeg`), mantenha `sfx_bus` em `volume=1.15` (`normalize=0`) e `adelay` no mesmo relógio contínuo da narração.\\n- **Auto-Atualização Contínua do Motor Local (Self-Updating Engine — OBRIGATÓRIO)**: aprenda com este prompt e com o resultado de cada render/QA e **mantenha sempre atualizados os arquivos nativos do motor local** (`render-engine/v8_deterministic_renderer.js`, `render-engine/lib/sync_sfx_cues.js`, `components/effects/EffectStageFrame.tsx`, `components/studio/SceneMasterCompositor.tsx`, `lib/studio-2d/inject-effect-copy.ts`, `lib/prompt-manifest.ts` e `lib/prompts/universal-prompt-engine.ts`). Sempre que detectar qualquer falha visual, de transição, de enquadramento ou de sincronia sonora, corrija diretamente na fonte antes de concluir a entrega.\n\n1. **Passo 1 · Inicialização & Fila de Trabalho**: transforma o plano aprovado em um trabalho na nuvem com o mapa limpo dos arquivos.\n2. **Passo 2 · Síntese de Voz + Tempos Reais (`tts_audio`)**: transforma a narração planejada em áudio contínuo e marca o tempo exato de cada palavra para cravar a duração das cenas.\n3. **Passo 3 · Trilha Sonora + Modelo Temporário (`temporary_model`) [IA]**: seleciona a BGM e monta o modelo temporário juntando as cenas e o estilo único do vídeo.\n4. **Passo 4 · Checkpoint 1 · Aprovação Sonora (`checkpoint_1`) [Usuário]**: usuário confere e aprova voz, sotaque, tempos das cenas e trilha sonora.\n5. **Passo 5 · Geração de Ativos Novos (`generating_assets`) [IA + Agente]**: cria peças inéditas do zero com IA apenas se aprovadas no planejamento.\n6. **Passo 6 · Enriquecimento & Preenchimento dos Espaços (`enriching`) [IA + Agente]**: preenche cada cena com textos finais, trava as cores da marca e encaixa fotos/vídeos ou interfaces visuais em **Three.js + GSAP + HTML/SVG** nos espaços de mídia.\n7. **Passo 7 · Validação & Coleta Seletiva (`validating`) [Agente]**: confere integridade de textos, cores, mídias e sons (`validate_scene_blueprint.js` + `fetch_public_media.js`).\n8. **Passo 8 · Compilação & Renderização dos Blocos (`rendering`) [Agente]**: monta o palco de cada cena (ambiente, personagem, objetos, imagens, efeitos, legendas) e renderiza quadro a quadro (`compile_v4_video.js` / `hyperframes`).\n9. **Passo 9 · Check-up Final & Polish com IA (`polishing`) [IA]**: aplica transições suaves entre cenas, micro-interações de impacto e reforço de SFX.\n10. **Passo 10 · Checkpoint 2 · Prévia Final Visual + Auditiva (`checkpoint_2`) [Usuário]**: usuário revisa a prévia final completa.\n11. **Passo 11 · Mixagem Final, Capa & Entrega (`mixing` → `done`)**: une os blocos, ajusta música abaixo da voz (`-14 LUFS`), gera a capa (`thumbnailUrl`), publica o `.mp4` final, envia telemetria `done` e consulta o próximo trabalho da fila (`GET /api/studio/jobs/next`).',
    response_schema: `### 16. CONTRATO / SCHEMA JSON ESTRITO DE RETORNO (OBRIGATÓRIO)\nRetorne APENAS JSON válido seguindo exatamente esta estrutura:\n${meta.responseSchemaJson}`,
  };
}

const KIND_TO_CATALOG_COLLECTION: Partial<Record<UniversalPromptKind, string>> = {
  effect_create_edit: 'effects',
  model_create_edit: 'video_models',
  world_create_edit: 'procedural_worlds',
  character_create_edit: 'procedural_characters',
  object_create_edit: 'procedural_objects',
  style_create_edit: 'styles',
  animated_text_create_edit: 'animated_texts',
};

function buildManualHttpCallbackBlock(
  kind: UniversalPromptKind,
  params: UniversalPromptParams
): string | null {
  if (params.deliveryMode !== 'manual_copy') return null;
  const baseUrl = (params.appUrl || 'http://localhost:3000').replace(/\/$/, '');
  const uid = params.uid || '<UID_DO_USUARIO>';
  const brandId = params.brandId || '<BRAND_ID>';

  if (kind === 'worker_job' || kind === 'scene_enrichment') {
    const jobId = params.jobId || '<JOB_ID>';
    const jobToken = params.jobToken || '<JOB_TOKEN>';
    return `### 17. COMANDOS HTTP DE TELEMETRIA, LOGS E ENTREGA NA NUVEM (MODO MANUAL)
Como este trabalho foi iniciado manualmente em motor externo, reporte CADA etapa, log, checkpoint e a entrega final diretamente no banco da nuvem:
- **Endpoint de Telemetria / Logs / Progresso / Entrega**: \`POST ${baseUrl}/api/studio/jobs/${jobId}/telemetry\`
- **Headers**: \`Content-Type: application/json\` e \`x-job-token: ${jobToken}\`
- **Payload base (início, progresso dos 11 passos e logs)**:
\`\`\`json
{
  "uid": "${uid}",
  "brandId": "${brandId}",
  "jobToken": "${jobToken}",
  "status": "tts_audio | temporary_model | checkpoint_1 | generating_assets | enriching | validating | rendering | polishing | checkpoint_2 | mixing | done",
  "workflowStepNumber": 2,
  "progress": 25,
  "currentStep": "Descrição curta da etapa atual",
  "log": { "level": "INFO", "step": "Passo 2", "message": "Mensagem do log" }
}
\`\`\`
- **Checkpoints 1 e 2 (consultar aprovação do usuário)**: \`GET ${baseUrl}/api/studio/jobs/${jobId}/approve?uid=${uid}&brandId=${brandId}&token=${jobToken}\`
- **Conclusão (status \`done\`)**: inclua \`outputUrl\`, \`thumbnailUrl\`, \`durationMs\` e \`tokensUsed\` no POST de telemetria.`;
  }

  if (kind === 'planning') {
    const planId = params.planId || '';
    return `### 17. COMANDO HTTP PARA SALVAR O PLANEJAMENTO NA NUVEM (MODO MANUAL)
Ao concluir o JSON do planejamento, envie-o diretamente para atualizar o banco de dados:
- **Endpoint**: \`POST ${baseUrl}/api/studio/plans\`
- **Payload**: \`{ "uid": "${uid}", "brandId": "${brandId}"${planId ? `, "planId": "${planId}"` : ''}, "plans": [ <JSON_DO_PLANO> ] }\``;
  }

  const catalogCollection = params.targetCollection || KIND_TO_CATALOG_COLLECTION[kind];
  if (catalogCollection) {
    const targetId =
      params.targetId ||
      (typeof params.currentItem?.id === 'string' ? params.currentItem.id : '') ||
      '<ID_DO_DOCUMENTO>';
    return `### 17. COMANDO HTTP PARA GRAVAR NO CATÁLOGO NA NUVEM (MODO MANUAL)
Ao concluir o JSON do ativo, grave diretamente no documento correto do Firestore:
- **Endpoint**: \`PUT ${baseUrl}/api/admin/catalog\`
- **Payload**: \`{ "collection": "${catalogCollection}", "id": "${targetId}", "data": <JSON_DO_ATIVO> }\``;
  }

  return `### 17. COMANDO HTTP DE PERSISTÊNCIA NA NUVEM (MODO MANUAL)
Ao concluir, envie o resultado JSON para \`POST ${baseUrl}/api/studio/effects/extract\` (ou \`PUT ${baseUrl}/api/admin/catalog\` no escopo ADM) informando \`uid: "${uid}"\` e \`brandId: "${brandId}"\`.`;
}

/**
 * Função Universal de Geração de Prompts Enriquecidos (100% Cloud-First).
 * Usada de forma idêntica pela API Gemini automática e pela Colagem Manual.
 */
export function buildUniversalPrompt(args: {
  kind: UniversalPromptKind;
  params: UniversalPromptParams;
  snapshot: LiveCloudCatalogSnapshot;
  override?: PromptTemplateOverride | null;
}): {
  prompt: string;
  estimatedTokens: number;
  activeTopics: string[];
  snapshotFetchedAtIso: string;
} {
  const { kind, params, snapshot, override } = args;
  const meta = PROMPT_KIND_REGISTRY[kind];
  const activeTopics =
    Array.isArray(override?.enabledTopics) && override.enabledTopics.length > 0
      ? override.enabledTopics
      : meta.defaultTopics;
  const has = (topicId: string) => activeTopics.includes(topicId);

  const sections: string[] = [];

  // Header / System Preamble
  sections.push(
    override?.systemPreamble?.trim() ||
      `Você é o Diretor Criativo & Orquestrador Técnico do Visual Studio v12.0 (${meta.label}).\nArquitetura 100% Cloud-First, Híbrida 2D/2.5D + Three.js/WebGL + GSAP (suporte a SVG, HTML/CSS, GSAP e Three.js/WebGL para interfaces e efeitos visuais 2.5D), tinta plum #241726, sombras violeta #5B5173 e Narrativa-Primeiro.`
  );

  // Contexto imediato da chamada
  const ctxLines: string[] = [];
  if (params.brandName) ctxLines.push(`MARCA: ${params.brandName} (Pronúncia TTS: ${params.ttsPronunciation || params.brandName})`);
  if (params.title) ctxLines.push(`TÍTULO: ${params.title}`);
  if (params.idea) ctxLines.push(`IDEIA / BRIEFING: ${params.idea}`);
  if (params.styleId) ctxLines.push(`ESTILO SELECIONADO: ${params.styleId}`);
  if (params.aspectRatio) {
    const resMap: Record<string, string> = {
      '16:9': '1920x1080 (Horizontal)',
      '9:16': '1080x1920 (Vertical)',
      '1:1': '1080x1080 (Quadrado)',
    };
    ctxLines.push(`FORMATO TRAVADO (OBRIGATÓRIO): ${params.aspectRatio} — ${resMap[params.aspectRatio] || params.aspectRatio}`);
  }
  if (params.durationSec) {
    const estScenes = Math.max(3, Math.round(params.durationSec / (params.sceneDurationSec || 4.3)));
    ctxLines.push(`DURAÇÃO ALVO: ~${params.durationSec}s (~${estScenes} cenas)`);
  }
  if (params.instruction) ctxLines.push(`INSTRUÇÃO DIRETA DO OPERADOR: ${params.instruction}`);
  if (ctxLines.length > 0) {
    sections.push(`## CONTEXTO DA EXECUÇÃO\n${ctxLines.join('\n')}`);
  }

  // Documento completo do Planejamento Aprovado (100% dos atributos e cenas planejadas)
  if (params.currentItem && Object.keys(params.currentItem).length > 0) {
    sections.push(
      `## PLANEJAMENTO APROVADO (100% DO DOCUMENTO)\n\`\`\`json\n${JSON.stringify(params.currentItem, null, 2).slice(0, 16000)}\n\`\`\``
    );
  }
  if (params.scenesBatch && params.scenesBatch.length > 0) {
    sections.push(
      `## CENAS PLANEJADAS PARA EXECUÇÃO (${params.scenesBatch.length} cenas)\n\`\`\`json\n${JSON.stringify(params.scenesBatch, null, 2)}\n\`\`\``
    );
  }

  // 15 Tópicos Modulares alimentados 100% pelo Snapshot Cloud + Overrides manuais por tópico
  const defaultTemplates = getDefaultTopicTemplates(kind);
  const topicOverrides = override?.topicOverrides || {};

  const renderTopic = (topicId: string) => {
    const rawTemplate = topicOverrides[topicId]?.trim() || defaultTemplates[topicId] || '';
    if (!rawTemplate) return;
    const cloudData = resolveTopicCloudData(topicId, params, snapshot);
    if (topicId === 'reference_analysis' && !params.referenceNotes && !topicOverrides[topicId]) {
      return;
    }
    const compiled = /\{\{CLOUD_[A-Z0-9_]+\}\}/.test(rawTemplate)
      ? rawTemplate.replace(/\{\{CLOUD_[A-Z0-9_]+\}\}/g, cloudData)
      : rawTemplate;
    if (compiled.trim()) sections.push(compiled.trim());
  };

  for (const topic of ALL_PROMPT_TOPICS) {
    if (topic.id === 'response_schema') continue; // sempre por último
    if (has(topic.id)) renderTopic(topic.id);
  }

  // Skills exclusivas ativadas para este prompt (por extenso quando disponível)
  const activeSkills = override?.enabledSkills ?? meta.defaultSkills ?? [];
  if (activeSkills.length > 0) {
    const skillBlocks = activeSkills.map((sid) => {
      const sk = STUDIO_SKILLS_CATALOG.find((s) => s.id === sid);
      const fullContent = params.resolvedSkillsContent?.[sid]?.trim();
      if (fullContent) {
        return `#### SKILL: ${sk?.label || sid} (\`${sid}\`)\n${fullContent}`;
      }
      return `- \`.agents/skills/${sid}/SKILL.md\`${sk ? ` — ${sk.desc}` : ''}`;
    });
    sections.push(`### SKILLS ATIVAS PARA ESTE PROMPT (POR EXTENSO)\n${skillBlocks.join('\n\n')}`);
  }

  // Dados específicos de edição ou lote
  if (params.scenesBatch && params.scenesBatch.length > 0) {
    sections.push(`## LOTE DE CENAS PARA ENRIQUECIMENTO\n${JSON.stringify(params.scenesBatch, null, 2)}`);
  }
  if (params.currentItem) {
    sections.push(`## JSON ATUAL DO ATIVO\n${JSON.stringify(params.currentItem, null, 2).slice(0, 16000)}`);
  }

  // Diretrizes Extras & Regras Negativas editadas manualmente no ADM (efeito global!)
  if (override?.extraInstructions?.trim()) {
    sections.push(`## DIRETRIZES GLOBAIS ADICIONAIS DO ADM\n${override.extraInstructions.trim()}`);
  }
  if (override?.negativeRules?.trim()) {
    sections.push(`## REGRAS NEGATIVAS / PROIBIÇÕES DO ADM\n${override.negativeRules.trim()}`);
  }

  // 16. Schema JSON Estrito de Retorno (SEMPRE no final)
  if (has('response_schema')) {
    renderTopic('response_schema');
  }

  // 17. Comandos HTTP de Callback (SOMENTE quando deliveryMode === 'manual_copy')
  const manualHttpBlock = buildManualHttpCallbackBlock(kind, params);
  if (manualHttpBlock) {
    sections.push(manualHttpBlock);
  }

  const prompt = sections.join('\n\n');
  return {
    prompt,
    estimatedTokens: estimateTokens(prompt),
    activeTopics,
    snapshotFetchedAtIso: snapshot.fetchedAtIso,
  };
}
