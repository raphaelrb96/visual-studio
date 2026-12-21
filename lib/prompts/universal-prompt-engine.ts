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
  targetId?: string;
  targetCollection?: string;
}

export const ALL_PROMPT_TOPICS = [
  { id: 'brand_identity', label: '1. Identidade & Marca (Zero Logo Automática)' },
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
    label: 'Planejamento de Vídeo (Roteiro + Blueprint)',
    description: 'Usado na criação de novos vídeos via API Gemini e via Colagem Manual.',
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
      'video_models',
      'effects',
      'styles',
      'worlds',
      'characters',
      'objects',
      'animated_texts',
      'transitions',
      'sound_design',
      'reference_analysis',
      'external_media',
      'ondemand_assets',
      'bootstrap_setup',
      'response_schema',
    ],
    responseSchemaJson: `{
  "bgmRoute": "string ou null",
  "narrativeFormat": "viral-short | cartoon-story | documentary | short-film | explainer",
  "captionThemeId": "hormozi-pop | vox-editorial | neon-outline | glass-minimal | kinetic-stamp | mono-terminal | cinema-subtitle | comic-burst | editorial-serif | minimal-bar",
  "fullNarration": "Narração contínua natural em PT-BR sem clichês de IA",
  "scenes": [
    {
      "sceneIndex": 1,
      "act": "hook | tension | demo | proof | climax | cta",
      "effectId": "id_ativo_do_catalogo_cloud",
      "worldId": "id_ambiente_ativo_ou_opcional",
      "cameraMove": "dolly-in | pan-right | ken-burns | static",
      "transitionIn": "cross-zoom | whip-pan | fade-black | track-matte-zoom",
      "spoken": "trecho falado desta cena"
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
      'narration_first',
      'effects',
      'styles',
      'worlds',
      'characters',
      'objects',
      'animated_texts',
      'transitions',
      'sound_design',
      'external_media',
      'response_schema',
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
    defaultTopics: ['narration_first', 'video_models', 'effects', 'sound_design', 'bootstrap_setup', 'response_schema'],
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
      const sfxBlock =
        snapshot.audioAssets.length > 0
          ? formatSnapshotAudioSfx(snapshot, 40)
          : 'Use os SFX nativos sincronizados dos efeitos/modelos.';
      const bgmLine = params.bgmRoutes?.length
        ? `TRILHAS BGM DISPONÍVEIS: ${JSON.stringify(params.bgmRoutes)}\n`
        : '';
      return `${bgmLine}${sfxBlock}`;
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
      '### 1. IDENTIDADE & PALETA DA MARCA\n- Textos Animados, Efeitos e Objetos herdam a paleta oficial da marca.\n- Ambientes e Personagens preservam suas cores naturais (Sistema Dual-Color) e recebem o shader do estilo.\n- ZERO logomarca automática em ativos globais.',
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
    sound_design: '### 11. DESIGN SONORO: SFX & TRILHAS (CLOUD)\n{{CLOUD_AUDIO}}',
    reference_analysis: '### 12. ANÁLISE DE REFERÊNCIA VISUAL\n{{CLOUD_REFERENCE}}',
    external_media:
      '### 13. MÍDIAS DA MARCA & BUSCA EXTERNA\n{{CLOUD_BRAND_MEDIA}}\n- Use "brandRoute:<path>" para ativos da marca ou "publicSearch:<query_fotografica_em_ingles>" para mídia externa/CC0.',
    ondemand_assets:
      '### 14. GERAÇÃO SOB DEMANDA (2.5D IA / SVG CC0)\n- Quando a cena precisar de cenário inédito, preencha aiPrompt com plano de chão limpo para ancoragem de avatar.',
    bootstrap_setup:
      '### 15. SKILLS & MOTOR DETERMINÍSTICO LOCAL (EXECUÇÃO REAL)\n**Skills obrigatórias**:\n- `hyperframes` (`SKILL.md`) e `hyperframes-cli` (`SKILL.md`) — renderização HTML → vídeo, timeline e preview.\n- `motion-style-replicator` (`SKILL.md`) — instanciação de projetos e compilação para HyperFrames / Remotion / FFmpeg.\n- `video-script-architect` (`SKILL.md`) — roteiro beat-by-beat + TTS + BGM/SFX.\n- `impeccable-visual-qa` (`SKILL.md`) — revisão visual com contact sheet antes de fechar o MP4 final.\n\n**Scripts do Motor Determinístico Local**:\n- `validate_scene_blueprint.js` (validação estrita do blueprint de cenas)\n- `fetch_public_media.js` (coleta de mídias públicas/CC0)\n- `v4_audio_builder.js` (síntese TTS + mixagem de BGM/SFX)\n- `compile_v4_video.js` (compilação e encode do MP4 final)\n\n**REGRA DE EXECUÇÃO & FILA**: NÃO pare apenas gerando JSON! Execute o pipeline completo com as skills e scripts acima até entregar o `.mp4` final. **Última etapa obrigatória**: após entregar o vídeo pronto e enviar a telemetria de conclusão, consulte imediatamente o próximo vídeo da fila (`GET /api/studio/jobs/next`).',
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
      `Você é o Diretor Criativo & Orquestrador Técnico do Visual Studio v12.0 (${meta.label}).\nArquitetura 100% Cloud-First, 100% 2D/2.5D (ZERO Three.js/WebGL/GLB/VRM), tinta plum #241726, sombras violeta #5B5173 e Narrativa-Primeiro.`
  );

  // Contexto imediato da chamada
  const ctxLines: string[] = [];
  if (params.brandName) ctxLines.push(`MARCA: ${params.brandName} (Pronúncia TTS: ${params.ttsPronunciation || params.brandName})`);
  if (params.title) ctxLines.push(`TÍTULO: ${params.title}`);
  if (params.idea) ctxLines.push(`IDEIA / BRIEFING: ${params.idea}`);
  if (params.styleId) ctxLines.push(`ESTILO SELECIONADO: ${params.styleId}`);
  if (params.durationSec) {
    const estScenes = Math.max(3, Math.round(params.durationSec / (params.sceneDurationSec || 4.3)));
    ctxLines.push(`DURAÇÃO ALVO: ~${params.durationSec}s (~${estScenes} cenas)`);
  }
  if (params.instruction) ctxLines.push(`INSTRUÇÃO DIRETA DO OPERADOR: ${params.instruction}`);
  if (ctxLines.length > 0) {
    sections.push(`## CONTEXTO DA EXECUÇÃO\n${ctxLines.join('\n')}`);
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

  // Skills exclusivas ativadas para este prompt
  const activeSkills = override?.enabledSkills ?? meta.defaultSkills ?? [];
  if (activeSkills.length > 0) {
    const skillLines = activeSkills.map((sid) => {
      const sk = STUDIO_SKILLS_CATALOG.find((s) => s.id === sid);
      return `- \`.agents/skills/${sid}/SKILL.md\`${sk ? ` — ${sk.desc}` : ''}`;
    });
    sections.push(`### SKILLS ATIVAS PARA ESTE PROMPT\n${skillLines.join('\n')}`);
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
  renderTopic('response_schema');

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
