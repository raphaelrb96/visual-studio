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
  | 'reference_extract_8in1';

export interface PromptKindMeta {
  kind: UniversalPromptKind;
  label: string;
  description: string;
  defaultTopics: string[];
  responseSchemaJson: string;
}

export interface PromptTemplateOverride {
  kind: UniversalPromptKind;
  systemPreamble?: string;
  extraInstructions?: string;
  negativeRules?: string;
  enabledTopics?: string[];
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
  { id: 'response_schema', label: '15. Schema JSON Estrito de Retorno (Obrigatório)' },
  { id: 'bootstrap_setup', label: '16. Manual de Instalação (Bibliotecas & Repositórios)' },
] as const;

export const PROMPT_KIND_REGISTRY: Record<UniversalPromptKind, PromptKindMeta> = {
  planning: {
    kind: 'planning',
    label: 'Planejamento de Vídeo (Roteiro + Blueprint)',
    description: 'Usado na criação de novos vídeos via API Gemini e via Colagem Manual.',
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
  "enriched": [
    {
      "sceneIndex": 1,
      "variablesOverride": { "headline": "<=28c", "subtitle": "<=48c", "items": ["..."] },
      "slotAssignments": { "hero": "brandRoute:... ou publicSearch:..." },
      "extendedItems": [],
      "animatedTextLayers": [],
      "proceduralAction": "talk-gesture | walk-cycle | wave-hand | point-to-target | idle-breathe"
    }
  ]
}`,
  },
  effect_create_edit: {
    kind: 'effect_create_edit',
    label: 'Criar / Editar Efeito Visual (ADM)',
    description: 'Edição assistida por IA de HTML/CSS/GSAP, slots e SFX de um efeito.',
    defaultTopics: ['brand_identity', 'sound_design', 'transitions', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["campo1"],
  "proposedPatch": { "durationSec": 4.5, "htmlTemplate": "...", "cssTemplate": "...", "gsapTimeline": "...", "audio": { "sfxCues": [] } }
}`,
  },
  model_create_edit: {
    kind: 'model_create_edit',
    label: 'Criar / Editar Modelo de Vídeo (ADM)',
    description: 'Edição assistida de cenas, roteiro, narração, objetos e SFX de um modelo.',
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
    label: 'Criar / Editar Ambiente 2D/2.5D (ADM)',
    description: 'Edição de Pipeline de 8 Camadas, chão calibrado e atmosfera.',
    defaultTopics: ['worlds', 'sound_design', 'ondemand_assets', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["renderPipeline", "groundPlane"],
  "proposedPatch": { "groundPlane": { "groundY": 78 }, "renderPipeline": {}, "aiPrompt": "..." }
}`,
  },
  character_create_edit: {
    kind: 'character_create_edit',
    label: 'Criar / Editar Personagem 2D (ADM)',
    description: 'Edição de rig, traits anatômicos, cores fiéis vs uniforme e SFX.',
    defaultTopics: ['brand_identity', 'characters', 'sound_design', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["traits", "expression"],
  "proposedPatch": { "expression": "happy", "traits": { "headScale": 1.0, "outlineWeight": 1.0 } }
}`,
  },
  object_create_edit: {
    kind: 'object_create_edit',
    label: 'Criar / Editar Objeto 2D (ADM)',
    description: 'Edição de motionPreset, propConfig, cores e SVG.',
    defaultTopics: ['brand_identity', 'objects', 'sound_design', 'ondemand_assets', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["motionPreset", "propConfig"],
  "proposedPatch": { "motionPreset": "float", "propConfig": { "strokeScale": 1.0, "motionSpeed": 1.0 } }
}`,
  },
  style_create_edit: {
    kind: 'style_create_edit',
    label: 'Criar / Editar Tema & Estilo (ADM)',
    description: 'Edição de Design Tokens, surfaceFx, fontes e diretrizes de IA.',
    defaultTopics: ['styles', 'sound_design', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["tokens", "surfaceFx"],
  "proposedPatch": { "tokens": {}, "surfaceFx": {}, "cssSkinOverride": "" }
}`,
  },
  animated_text_create_edit: {
    kind: 'animated_text_create_edit',
    label: 'Criar / Editar Texto Animado (ADM)',
    description: 'Edição de tema de legenda, animações de entrada/saída e sincronia.',
    defaultTopics: ['animated_texts', 'sound_design', 'response_schema'],
    responseSchemaJson: `{
  "summary": "Resumo curto em PT-BR",
  "changedFields": ["layer"],
  "proposedPatch": { "layer": { "themeId": "hormozi-pop", "text": "..." } }
}`,
  },
  reference_extract_8in1: {
    kind: 'reference_extract_8in1',
    label: 'Extração 8-em-1 de Vídeo de Referência',
    description: 'Engenharia reversa de vídeo de referência em 8 ativos desacoplados.',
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
      '### 16. MANUAL DE INSTALAÇÃO (AMBIENTE ZERADO — BIBLIOTECAS & REPOSITÓRIOS)\nSe estiver rodando em um projeto/máquina 100% zerada, verifique e instale antes de iniciar o Passo 1:\n- **CLI obrigatórias**: `node` (v20+), `ffmpeg` e `ffprobe` no PATH (composição, transições e mixagem -14 LUFS).\n- **Pacotes Node/Render**: `npm install` (garante `gsap`, `firebase-admin`, `edge-tts-universal`, `@hyperframes/core`, `@revideo/core`) e `npx playwright install chromium` (render determinístico 30fps do palco HTML/GSAP).\n- **Repositórios & Mídias**: acesse rotas públicas do Firebase Storage (`global/...`), Google Fonts e acervos CC0 (Openverse, Wikimedia Commons, Iconify) sem chaves extras.',
    response_schema: `### 15. CONTRATO / SCHEMA JSON ESTRITO DE RETORNO (OBRIGATÓRIO)\nRetorne APENAS JSON válido seguindo exatamente esta estrutura:\n${meta.responseSchemaJson}`,
  };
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

  // 15. Schema JSON Estrito de Retorno (SEMPRE no final)
  renderTopic('response_schema');

  const prompt = sections.join('\n\n');
  return {
    prompt,
    estimatedTokens: estimateTokens(prompt),
    activeTopics,
    snapshotFetchedAtIso: snapshot.fetchedAtIso,
  };
}
