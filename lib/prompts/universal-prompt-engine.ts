import {
  formatSnapshotAnimatedTexts,
  formatSnapshotAudioBgm,
  formatSnapshotAudioSfx,
  formatSnapshotAudioSfxOnly,
  formatSnapshotCharacters,
  formatSnapshotEffects,
  formatSnapshotModels,
  formatSnapshotObjects,
  formatSnapshotStyles,
  formatSnapshotWorlds,
  formatTopKSnapshotTopic,
  type LiveCloudCatalogSnapshot,
} from '@/lib/server/cloud-catalog-snapshot';
import { formatMotionCraftPromptBlock } from '@/lib/studio-2d/motion-transitions';
import {
  PROMPT_RESPONSE_SCHEMAS,
  PROMPT_RESPONSE_SCHEMAS_COMPACT,
  PROMPT_SCHEMA_TOPICS_META,
  SCHEMA_VAR_TO_KIND,
  type CompiledPromptCatalogCoverage,
  type CompiledPromptMetadata,
  type PromptDensity,
  type PromptExecutionTarget,
  type UniversalPromptKind,
} from '@/types/prompt-schemas';

export type {
  CompiledPromptCatalogCoverage,
  CompiledPromptMetadata,
  PromptDensity,
  PromptExecutionTarget,
  UniversalPromptKind,
};

/**
 * Hash determinístico pure-JS (12 hex chars) para impressão digital do `systemPrompt` congelado.
 * Compatível com Node.js e bundle de browser (Prompt Studio UI), sem depender de `node:crypto`.
 */
export function computePrefixCacheHash(text: string): string {
  const input = text || '';
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + ((i & 0xff) << 3);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = ((h2 ^ (h1 >>> 16)) >>> 0).toString(16).padStart(8, '0');
  return (part1 + part2).slice(0, 12);
}

/** Cabeçalho compacto de identidade da marca Vídeo Turbo (~35 tokens) */
export const COMPACT_BRAND_IDENTITY_HEADER =
  'Marca: Vídeo Turbo — plataforma e agência de criação de vídeos cinematográficos com IA. Escreva em PT-BR natural, focado em retenção e direção visual.';

/** Diretrizes canônicas enxutas das skills (modo `compact`, sem regras repetidas) */
export const COMPACT_SKILLS_DEFAULTS: Record<string, string> = {
  hyperframes: 'HTML/CSS/GSAP/Canvas determinístico quadro a quadro, sem flicker e sincronizado à narração.',
  'hyperframes-cli': 'Use comandos padronizados de scaffold, check frames, timeline JSON e render.',
  'video-script-architect': 'Roteiro Gancho→Tensão→Prova→Clímax→CTA guiado pela fala + BGM.',
  'humanizer-copy': 'PT-BR humano e concreto, sem clichês de IA.',
  'cinema-director-opus': 'Ritmo cinematográfico, readcheck e transições fluidas.',
  'cartoon-world-director': 'Arte 2D/2.5D em 8 camadas, tinta ameixa #241726, luz quente + sombra azul-violeta #5B5173.',
  'motion-style-replicator': 'Aplique tokens de estilo sem deformar o design system.',
  'impeccable-visual-qa': 'Contraste AA+, tempo legível, sem repetição consecutiva de efeitos.',
  'design-system-extractor': 'Extraia 8 ativos desacoplados no Firestore com previewTopic "Geração de Vídeos com IA".',
  'studio-assets-craftsman': 'Palco 360×640, tokens var(--st-*), [data-media-slot] reais e limites maxChars.',
  'roto-cutout-compositor': 'Recorte alfa limpo em camadas Z (fundo→texto→sujeito→contorno).',
  'archive-org-visual-db': 'Busque B-rolls e texturas CC0 coerentes via API pública do archive.org.',
};

/** Normalização automática de texto standard -> compact quando compactContent não foi informado */
export function normalizeToCompact(text: string): string {
  if (!text) return '';
  return text
    .replace(/^#{1,4}\s+[^\n]+\n?/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

export interface StudioSkillMeta {
  id: string;
  label: string;
  style: string;
  desc: string;
}

export const STUDIO_SKILLS_CATALOG: readonly StudioSkillMeta[] = [
  {
    id: 'hyperframes',
    label: 'HyperFrames · Motor de Vídeo HTML',
    style: 'Renderização Determinística HTML → MP4',
    desc: 'Define o contrato de renderização quadro a quadro (HTML/CSS/GSAP/Canvas para vídeo), estrutura de timeline determinística, preview e entrega sem flicker.',
  },
  {
    id: 'hyperframes-cli',
    label: 'HyperFrames CLI · Operação de Linha de Comando',
    style: 'Automação de Build & Checagem de Frames',
    desc: 'Padroniza comandos de scaffold, inspeção de frames, edição de timeline JSON, renderização local/nuvem e recuperação automática de falhas.',
  },
  {
    id: 'video-script-architect',
    label: 'Arquiteto de Roteiro & Áudio',
    style: 'Narrativa Beat-by-Beat + Mixagem Sonora',
    desc: 'Estrutura qualquer tema em roteiro rítmico (Gancho → Tensão → Prova Visual → Clímax → CTA) sincronizado com síntese de voz TTS, BGM leve e SFX táteis.',
  },
  {
    id: 'humanizer-copy',
    label: 'Copywriting Humanizado (Anti-Clichê)',
    style: 'Escrita Natural, Direta e Persuasiva em PT-BR',
    desc: 'Elimina clichês robóticos de IA ("descubra o futuro", "revolucione") e reescreve ganchos, headlines e locuções com ritmo humano, concretude e impacto.',
  },
  {
    id: 'cinema-director-opus',
    label: 'Direção Cinematográfica Opus',
    style: 'Ritmo de Cinema, Transições & Readcheck',
    desc: 'Aplica gramática de direção cinematográfica, tempo real de leitura em tela (readcheck), 16 transições nativas fluidas e matemática determinística de cena.',
  },
  {
    id: 'cartoon-world-director',
    label: 'Diretor de Mundos 2D/2.5D',
    style: 'Animação de Estúdio (8 Camadas + Paleta da Marca)',
    desc: 'Guia direção de arte 2D/2.5D em camadas declarativas (parallax, iluminação coerente à paleta da marca ativa, profundidade óptica DoF e cenários vivos).',
  },
  {
    id: 'motion-style-replicator',
    label: 'Replicador de Estilo de Motion',
    style: 'Compilação Multi-Engine & Tokens de Estilo',
    desc: 'Instancia pacotes de estilo (tokens visuais, tipografia, movimento) para novos temas e marcas compilando para HyperFrames, Remotion e FFmpeg.',
  },
  {
    id: 'impeccable-visual-qa',
    label: 'QA Visual Impecável',
    style: 'Auditoria de Ritmo, Legibilidade & Anti-Repetição',
    desc: 'Impõe acabamento de agência: tempo mínimo legível de cena, proibição de repetição consecutiva de efeitos, clareza tipográfica e inspeção por contact-sheet.',
  },
  {
    id: 'design-system-extractor',
    label: 'Extrator de Design System (8-em-1)',
    style: 'Engenharia Reversa de Vídeo de Referência',
    desc: 'Decompõe qualquer vídeo de referência quadro a quadro em 8 ativos desacoplados no Firestore (estilo, efeitos, SFX, textos, ambientes, objetos, personagens e modelo).',
  },
  {
    id: 'studio-assets-craftsman',
    label: 'Artesão de Ativos do Estúdio',
    style: 'Lapidação Técnica 360×640 & Tokens --st-*',
    desc: 'Refina efeitos atômicos (palco 360×640 com [data-media-slot] e sincronia exata de SFX), skins CSS sem deformação e modelos de vídeo padronizados.',
  },
  {
    id: 'roto-cutout-compositor',
    label: 'Compositor de Recorte & Profundidade (Roto)',
    style: 'Recorte Alfa, Z-Layers & Sanduíche Tipográfico',
    desc: 'Isola sujeitos em primeiro plano com recorte limpo, cria camadas Z (texto atrás + contorno na frente), rastros eco e sobreposições 3D saindo da moldura.',
  },
  {
    id: 'archive-org-visual-db',
    label: 'Curadoria Visual Archive.org (CC0)',
    style: 'B-Roll Público, Texturas Analógicas & Loops',
    desc: 'Consulta o Internet Archive via API pública gratuita para obter B-rolls reais, granulação de filme, texturas CRT/VHS e referências visuais sem API key.',
  },
] as const;

export interface PlatformCustomTopic {
  id: string;
  label: string;
  section?: string;
  description?: string;
  content: string;
  compactContent?: string;
  updatedAtIso?: string;
  updatedByAdminUid?: string;
}

export interface GlobalSkillOverride {
  id: string;
  label?: string;
  style?: string;
  desc?: string;
  content?: string;
  compactContent?: string;
  updatedAtIso?: string;
  updatedByAdminUid?: string;
}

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
  promptDensity?: PromptDensity;
  systemPreamble?: string;
  extraInstructions?: string;
  negativeRules?: string;
  enabledTopics?: string[];
  enabledSkills?: string[];
  topicOverrides?: Record<string, string>;
  topicCompactOverrides?: Record<string, string>;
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
  favoriteAssetIds?: string[];
  essentialAssetIds?: string[];
  catalogTopK?: number;
  promptDensity?: PromptDensity;
  referenceNotes?: string;
  currentItem?: Record<string, unknown>;
  instruction?: string;
  scenesBatch?: unknown[];
  /** Define se o prompt vai para chamada interna de API (sem comandos HTTP) ou cópia manual (com comandos HTTP de callback) */
  deliveryMode?: 'internal_api' | 'manual_copy';
  /** Alvo de execução: `vllm_guided_json` omite schema textual redundante quando o servidor impõe xgrammar/json_schema */
  executionTarget?: PromptExecutionTarget;
  appUrl?: string;
  uid?: string;
  brandId?: string;
  jobId?: string;
  jobToken?: string;
  planId?: string;
  resolvedSkillsContent?: Record<string, string>;
  resolvedCompactSkillsContent?: Record<string, string>;
  targetId?: string;
  targetCollection?: string;
  /** Variáveis dinâmicas de geração ({{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{MOVIMENTO}}, {{OPTICA}}, {{EXTRA_INSTRUCTIONS}}) */
  generationVars?: Record<string, string>;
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
  { id: 'sound_design', label: '11. Design Sonoro: SFX & Trilhas (Completo)' },
  { id: 'sound_design_bgm', label: '11A. Catálogo de Trilhas Sonoras (BGM)' },
  { id: 'sound_design_sfx', label: '11B. Catálogo de Efeitos Sonoros (SFX)' },
  { id: 'reference_analysis', label: '12. Análise de Referência Visual' },
  { id: 'external_media', label: '13. Mídias da Marca & Busca Externa CC0' },
  { id: 'ondemand_assets', label: '14. Geração Sob Demanda (2.5D IA / SVG)' },
  { id: 'bootstrap_setup', label: '15. Manual de Instalação (Bibliotecas & Repositórios)' },
  ...Object.values(PROMPT_SCHEMA_TOPICS_META).map((s) => ({
    id: s.topicId,
    label: s.label,
  })),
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
      'schema_planning',
    ],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.planning,
  },
  planning_m1_identity: {
    kind: 'planning_m1_identity',
    label: 'Etapa 1 · M1 Identidade & Estratégia (Nyx)',
    description: 'Micro-trabalho M1 da Etapa 1: título, ideia, formato narrativo, briefing base e estratégia.',
    defaultSkills: ['humanizer-copy'],
    defaultTopics: ['brand_identity', 'schema_planning_m1_identity'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.planning_m1_identity,
  },
  planning_m2_narration: {
    kind: 'planning_m2_narration',
    label: 'Etapa 1 · M2 Narração & Locução (Lyra)',
    description: 'Micro-trabalho M2 da Etapa 1: narração contínua PT-BR, voz, ritmo, tom e mensagem central.',
    defaultSkills: ['video-script-architect', 'humanizer-copy'],
    defaultTopics: ['brand_identity', 'narration_first', 'schema_planning_m2_narration'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.planning_m2_narration,
  },
  planning_m3_style_look: {
    kind: 'planning_m3_style_look',
    label: 'Etapa 1 · M3 Estilo, Paleta & Tipografia (Prism)',
    description: 'Micro-trabalho M3 da Etapa 1: escolha de estilo (Top-6 RAG), modelo, tema de legenda e paleta.',
    defaultSkills: ['motion-style-replicator'],
    defaultTopics: ['brand_identity', 'styles', 'animated_texts', 'schema_planning_m3_style_look'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.planning_m3_style_look,
  },
  planning_m4_format_pacing: {
    kind: 'planning_m4_format_pacing',
    label: 'Etapa 1 · M4 Formato & Cadência (Atlas)',
    description: 'Micro-trabalho M4 da Etapa 1: proporção, plataforma, fps, duração total, duração por cena e ritmo.',
    defaultSkills: ['cinema-director-opus'],
    defaultTopics: ['narration_first', 'schema_planning_m4_format_pacing'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.planning_m4_format_pacing,
  },
  planning_m5_motion_visual_rules: {
    kind: 'planning_m5_motion_visual_rules',
    label: 'Etapa 1 · M5 Motion & Regras Visuais (Kael)',
    description: 'Micro-trabalho M5 da Etapa 1: intensidade de motion, transições, legendas e regras visuais.',
    defaultSkills: ['cinema-director-opus', 'impeccable-visual-qa'],
    defaultTopics: ['transitions', 'schema_planning_m5_motion_visual_rules'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.planning_m5_motion_visual_rules,
  },
  planning_m6_audio_design: {
    kind: 'planning_m6_audio_design',
    label: 'Etapa 1 · M6 Arquitetura Sonora & BGM (Sonic)',
    description: 'Micro-trabalho M6 da Etapa 1: seleção de BGM (sem SFX), nível de SFX e auto-ducking.',
    defaultSkills: ['video-script-architect'],
    defaultTopics: ['sound_design_bgm', 'schema_planning_m6_audio_design'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.planning_m6_audio_design,
  },
  planning_m7_global_assets: {
    kind: 'planning_m7_global_assets',
    label: 'Etapa 1 · M7 Ativos Globais Etapa 5 (Nova)',
    description: 'Micro-trabalho M7 da Etapa 1: reuso de Favoritos/Essenciais e ativos globais inéditos.',
    defaultSkills: ['studio-assets-craftsman', 'impeccable-visual-qa'],
    defaultTopics: ['brand_identity', 'ondemand_assets', 'schema_planning_m7_global_assets'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.planning_m7_global_assets,
  },
  planning_m8_social_delivery_qa: {
    kind: 'planning_m8_social_delivery_qa',
    label: 'Etapa 1 · M8 Social, Produção & Entrega (Aegis)',
    description: 'Micro-trabalho M8 da Etapa 1: copy social (3 variações), engine de render, QA e entrega.',
    defaultSkills: ['impeccable-visual-qa', 'humanizer-copy'],
    defaultTopics: ['brand_identity', 'schema_planning_m8_social_delivery_qa'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.planning_m8_social_delivery_qa,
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
      'schema_planning_scenes',
    ],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.planning_scenes_batch,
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
      'schema_worker_job',
    ],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.worker_job,
  },
  scene_enrichment: {
    kind: 'scene_enrichment',
    label: 'Enriquecimento de Cenas (Etapa 6 · Diretor por Cena)',
    description: 'Preenche variáveis de texto do efeito e planeja os slots visuais de cada cena alinhados à narração real, estilo conceitual e paleta da marca.',
    defaultSkills: ['impeccable-visual-qa'],
    defaultTopics: [
      'brand_identity',
      'ondemand_assets',
      'schema_scene_enrichment',
    ],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.scene_enrichment,
  },
  queue_dispatch: {
    kind: 'queue_dispatch',
    label: 'Despacho de Fila de Trabalhos',
    description: 'Orquestra a fila sequencial de trabalhos pendentes e puxa o próximo job automaticamente.',
    defaultSkills: ['hyperframes', 'hyperframes-cli', 'motion-style-replicator', 'impeccable-visual-qa'],
    defaultTopics: ['narration_first', 'video_models', 'effects', 'sound_design', 'bootstrap_setup', 'schema_queue_dispatch'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.queue_dispatch,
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
    defaultTopics: ['brand_identity', 'sound_design', 'transitions', 'schema_effect'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.effect_create_edit,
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
      'schema_model',
    ],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.model_create_edit,
  },
  world_create_edit: {
    kind: 'world_create_edit',
    label: 'Editor de Ambientes 2D/2.5D',
    description: 'Criação/edição 100% original de Ambientes 2D/2.5D com svgMarkup, chão calibrado e atmosfera.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: ['brand_identity', 'ondemand_assets', 'schema_world'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.world_create_edit,
  },
  character_create_edit: {
    kind: 'character_create_edit',
    label: 'Editor de Personagens 2D',
    description: 'Criação/edição 100% original de Personagens 2D com svgMarkup, cores fiéis vs uniforme e expressão.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: ['brand_identity', 'schema_character'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.character_create_edit,
  },
  object_create_edit: {
    kind: 'object_create_edit',
    label: 'Editor de Objetos 2D',
    description: 'Criação/edição 100% original de Objetos 2D com svgMarkup, motionPreset, propConfig e paleta.',
    defaultSkills: [
      'hyperframes',
      'hyperframes-cli',
      'motion-style-replicator',
      'video-script-architect',
      'impeccable-visual-qa',
    ],
    defaultTopics: ['brand_identity', 'ondemand_assets', 'schema_object'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.object_create_edit,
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
    defaultTopics: ['styles', 'sound_design', 'schema_style'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.style_create_edit,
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
    defaultTopics: ['animated_texts', 'sound_design', 'schema_animated_text'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.animated_text_create_edit,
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
      'sound_design_sfx',
      'effects',
      'schema_temporary_model_audio',
    ],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.temporary_model_audio,
  },
  noble_assets: {
    kind: 'noble_assets',
    label: 'Geração de Ativos Nobres (2D/2.5D)',
    description: 'Planeja e gera ativos nobres inéditos (imagens, vídeos, ambientes 2.5D, personagens e objetos) 100% ancorados na narração real das cenas.',
    defaultSkills: ['impeccable-visual-qa'],
    defaultTopics: [
      'brand_identity',
      'ondemand_assets',
      'schema_noble_assets',
    ],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.noble_assets,
  },
  bgm_selection: {
    kind: 'bgm_selection',
    label: 'Seleção de Trilha Sonora BGM (Etapa 3)',
    description: 'Seleciona a trilha sonora (BGM) ideal da biblioteca na nuvem com base na narrativa e clima do vídeo.',
    defaultSkills: ['video-script-architect'],
    defaultTopics: ['brand_identity', 'sound_design_bgm', 'schema_bgm_selection'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.bgm_selection,
  },
  image_generation_envelope: {
    kind: 'image_generation_envelope',
    label: 'Encapador de Geração · Imagem & Overlay (GPU)',
    description:
      'Empacota todo conceito visual de imagem/overlay nas Etapas 5 e 6 com estilo conceitual, paleta real da marca, enquadramento, quadro único (anti-grid) e óptica de estúdio antes de enviar à GPU.',
    defaultSkills: ['impeccable-visual-qa'],
    defaultTopics: ['brand_identity', 'schema_image_generation_envelope'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.image_generation_envelope,
  },
  video_generation_envelope: {
    kind: 'video_generation_envelope',
    label: 'Encapador de Geração · Vídeo (GPU)',
    description:
      'Empacota todo conceito de vídeo generativo nas Etapas 5 e 6 com estilo conceitual, paleta da marca, enquadramento, movimento de câmera 24fps e física cinematográfica antes de enviar à GPU.',
    defaultSkills: ['impeccable-visual-qa'],
    defaultTopics: ['brand_identity', 'schema_video_generation_envelope'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.video_generation_envelope,
  },
  narration_expand: {
    kind: 'narration_expand',
    label: 'Expansão de Narração Contínua (Etapa 2)',
    description: 'Expande narrações curtas em um único bloco contínuo PT-BR proporcional à duração alvo do vídeo.',
    defaultSkills: ['video-script-architect', 'humanizer-copy'],
    defaultTopics: ['brand_identity', 'narration_first', 'schema_narration_expand'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.narration_expand,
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
      'schema_polish_qa',
    ],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.polish_qa,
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
      'schema_reference_8in1',
    ],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.reference_extract_8in1,
  },
  brand_enrich: {
    kind: 'brand_enrich',
    label: 'Enriquecimento de Marca (Brand Kit + Dossiê)',
    description: 'Preenche automaticamente todo o schema da marca (paleta, tipografia, voz, preferências de vídeo e mini-dossiê) a partir de logo e informações básicas.',
    defaultSkills: ['humanizer-copy', 'studio-assets-craftsman'],
    defaultTopics: ['brand_identity', 'schema_brand_enrich'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.brand_enrich,
  },
  procedural_generation_envelope: {
    kind: 'procedural_generation_envelope',
    label: 'Encapador Procedural 2D/2.5D (Terra/Kira/Bolt)',
    description: 'Empacota geração procedural de ambientes, personagens e objetos 2D/2.5D.',
    defaultSkills: ['cartoon-world-director', 'studio-assets-craftsman'],
    defaultTopics: ['brand_identity', 'ondemand_assets', 'schema_procedural_generation_envelope'],
    responseSchemaJson: PROMPT_RESPONSE_SCHEMAS.procedural_generation_envelope,
  },
};

export function estimateTokens(text: string): number {
  return Math.ceil((text || '').length / 4);
}

/**
 * Redações canônicas enxutas (`compactContent`) deduplicadas por tópico.
 * Mantêm 100% das regras de negócio com redução de 50% a 65% em tokens.
 */
export function getDefaultCompactTopicTemplates(
  kind: UniversalPromptKind
): Record<string, string> {
  return {
    brand_identity:
      'Paleta da marca (#040406/#D4AF37/#D4D4D8) em modelos, efeitos, objetos e textos; ambientes e personagens preservam cor natural + shader do estilo. Nunca inserir logomarca automaticamente em ativos globais.',
    approved_planning:
      'Preservar integralmente `{{PLANNING_DOCUMENT}}` e `{{PLANNED_SCENES}}` (falas, headlines, efeitos e ordem).',
    narration_first:
      'PT-BR natural (~2.5 palavras/s). durationSec é duração mínima; excedente gera cenas extras mantendo sceneDurationSec fixo.',
    video_models: 'Modelos: {{CLOUD_MODELS}}',
    effects:
      'Respeite min Xs de cada efeito (endSec-startSec >= min Xs) e preencha todas as Vars(); sem repetir effectId consecutivo.\nEfeitos:\n{{CLOUD_EFFECTS}}',
    styles: 'Estilos: {{CLOUD_STYLES}}',
    worlds: 'Ambientes: {{CLOUD_WORLDS}}',
    characters: 'Personagens: {{CLOUD_CHARACTERS}}',
    objects: 'Objetos: {{CLOUD_OBJECTS}}',
    animated_texts: 'Legendas: {{CLOUD_TEXTS}}',
    transitions: 'Transições: cross-zoom, whip-pan, whip-up, fade-black, track-matte-zoom, slide-left.',
    sound_design_bgm:
      'Etapa 3 recebe exclusivamente catálogo de BGM; SFX permanecem desacoplados. BGM: {{CLOUD_AUDIO_BGM}}',
    sound_design_sfx:
      'SFX nativos sincronizados sem repetição consecutiva. SFX: {{CLOUD_AUDIO_SFX}}',
    sound_design:
      'Priorize favoritos da marca; SFX nativos sem repetição consecutiva. Áudio: {{CLOUD_AUDIO}}',
    reference_analysis: 'Referência: {{CLOUD_REFERENCE}}',
    external_media:
      'Considerar somente ativos marcados como Favorito ou Essencial; se vazia, retornar reusedAssets: []. {{CLOUD_BRAND_MEDIA}}',
    ondemand_assets:
      'Prompt visual em inglês cinematográfico, quadro único, sem códigos hex e sem grid/collage. Chão limpo para avatar.',
    bootstrap_setup:
      'Narrativa-Primeiro (11 passos): voz comanda relógio; preserve sfxCues nativos; fotos reais em [data-media-slot]; master -14 LUFS.',
    ...Object.values(PROMPT_SCHEMA_TOPICS_META).reduce(
      (acc, s) => {
        const compactNote =
          s.kind === 'planning'
            ? 'JSON (sem "scenes"; socialPublication: 3 títulos, 3 curtas, 3 longas):'
            : s.kind === 'planning_scenes_batch'
              ? 'JSON (endSec-startSec >= min Xs; preencha todas Vars()):'
              : 'JSON:';
        acc[s.topicId] = `${compactNote}\n${s.varName}`;
        return acc;
      },
      {} as Record<string, string>
    ),
    response_schema: `Retorne APENAS JSON válido:\n${PROMPT_SCHEMA_TOPICS_META[kind].varName}`,
  };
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
    case 'sound_design_bgm':
      if (params.bgmRoutes && params.bgmRoutes.length > 0) {
        return `### TRILHAS SONORAS (BGM) FAVORITAS DA MARCA:\n${params.bgmRoutes.map((b) => `- ${b}`).join('\n')}`;
      }
      return formatSnapshotAudioBgm(snapshot, 50);
    case 'sound_design_sfx':
      return formatSnapshotAudioSfxOnly(snapshot, 60);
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
      '### 2. LEI NARRATIVA-PRIMEIRO + DURAÇÃO MÍNIMA & CENAS EXTRAS\n- Escreva narração contínua em PT-BR natural, humana e rítmica (sem clichês de IA).\n- **Duração Mínima + Cadência Fixa**: a duração definida pelo usuário (`durationSec`) é uma **duração mínima** (nunca teto rígido). Mantenha sempre a cadência uniforme `sceneDurationSec` por cena (~2,5 palavras por segundo).\n- **Regra de Fala Longa**: se a narração natural ultrapassar a quantidade mínima de cenas, **NÃO comprima a fala nem estique cenas para tempos aleatórios** — **adicione cenas extras no final** mantendo `sceneDurationSec` fixo e preenchendo cada cena extra com efeito visual inédito (sem repetição consecutiva) e SFX sincronizados.',
    video_models: '### 3. CATÁLOGO VIVO DE MODELOS DE VÍDEO\n{{CLOUD_MODELS}}',
    effects:
      '### 4. CATÁLOGO VIVO DE EFEITOS VISUAIS (TEMPO MÍNIMO OBRIGATÓRIO + ANTI-REPETIÇÃO)\n- **REGRA CRÍTICA — ANALISE OS EFEITOS E SEU TEMPO MÍNIMO ANTES DE DEFINIR O TEMPO DA CENA**:\n  1. Consulte primeiro a lista completa de efeitos abaixo e verifique o **tempo mínimo / duração natural (`Xs`)** de cada `effectId`.\n  2. **Defina a duração da cena (`endSec - startSec`) A PARTIR do tempo mínimo do efeito escolhido**: a cena DEVE ter `endSec - startSec >= durationSec` do efeito (com tolerância máxima de -0.5s apenas em cortes rápidos compatíveis).\n  3. **PROIBIDO COLOCAR EFEITO LONGO EM CENA CURTA**: jamais empurre um efeito de 6s–8s em uma cena de 2s–3s (isso corta a animação no meio e gera catástrofe visual). Se a cena precisar ser curta (2s–3s), escolha exclusivamente um efeito cujo tempo mínimo caiba nessa janela; se escolher um efeito de 6s–8s, dê à cena no mínimo 6s–8s de duração e ajuste o trecho `spoken` proporcionalmente.\n  4. **Anti-Repetição**: NUNCA repita o mesmo `effectId` em cenas consecutivas.\n{{CLOUD_EFFECTS}}',
    styles: '### 5. CATÁLOGO VIVO DE TEMAS & ESTILOS\n{{CLOUD_STYLES}}',
    worlds: '### 6. AMBIENTES 2D/2.5D & PIPELINE 8 CAMADAS\n{{CLOUD_WORLDS}}',
    characters: '### 7. PERSONAGENS 2D\n{{CLOUD_CHARACTERS}}',
    objects: '### 8. OBJETOS 2D\n{{CLOUD_OBJECTS}}',
    animated_texts: '### 9. TEXTOS ANIMADOS & 10 TEMAS DE LEGENDA\n{{CLOUD_TEXTS}}',
    transitions: '### 10. TRANSIÇÕES CINEMATOGRÁFICAS NATIVAS\n{{CLOUD_TRANSITIONS}}',
    sound_design_bgm:
      '### 11A. CATÁLOGO DE TRILHAS SONORAS (BGM)\n{{CLOUD_AUDIO_BGM}}\n- **Regra de Seleção Musical**: escolha EXCLUSIVAMENTE uma trilha sonora (BGM) desta lista coerente com o clima, ritmo e narrativa do vídeo (não inclua efeitos sonoros SFX).',
    sound_design_sfx:
      '### 11B. CATÁLOGO DE EFEITOS SONOROS (SFX)\n{{CLOUD_AUDIO_SFX}}\n- **Padronização da Sincronia Sonora**: respeite os SFX nativos de cada efeito (`effect.audio.sfxCues[]`) e nunca repita o mesmo SFX consecutivo entre cenas.',
    sound_design:
      '### 11. DESIGN SONORO: SFX & TRILHAS (SINCRONIA PADRÃO PRÉVIA + ANTI-MONOTONIA)\n{{CLOUD_AUDIO}}\n- **Regra de Favoritos**: priorize sempre as trilhas (BGM) e SFX favoritos da marca. Se houver mais de um favorito, varie entre eles.\n- **Padronização da Sincronia Sonora**: siga exatamente o mesmo padrão de sincronia exibido na prévia dos Efeitos e Modelos (`effect.audio.sfxCues[]` escalado proporcionalmente: `offsetSec * (sceneDur / effectDur)`).\n- **Anti-Monotonia Sonora**: NUNCA repita o mesmo SFX consecutivo entre cenas e NUNCA deixe cenas sem SFX interno.',
    reference_analysis: '### 12. ANÁLISE DE REFERÊNCIA VISUAL\n{{CLOUD_REFERENCE}}',
    external_media:
      '### 13. MÍDIAS DA MARCA & BUSCA EXTERNA COERENTE\n{{CLOUD_BRAND_MEDIA}}\n- Use `"brandRoute:<path>"` para ativos da marca ou `"publicSearch:<query_especifica_em_ingles>"` para mídia externa/CC0.\n- **Coerência Narrativa Obrigatória**: a query de busca externa DEVE descrever exatamente a ação, objeto ou cenário falado naquela cena específica (ex: `"delivery driver handing package to customer"` em vez de `"abstract blue background"`). Nunca busque imagens genéricas ou abstratas desconexas da narração.',
    ondemand_assets:
      '### 14. GERAÇÃO SOB DEMANDA (2.5D IA / Three.js + GSAP / SVG CC0)\n- Quando a cena precisar de cenário inédito, preencha aiPrompt com plano de chão limpo para ancoragem de avatar.\n- **Interfaces Visuais & Objetos 2.5D**: na fase de geração de interfaces visuais, utilize **Three.js + GSAP** (junto a HTML/SVG) para criar elementos 2.5D com profundidade, iluminação de estúdio e animações fluidas.',
    bootstrap_setup:
      '### 15. FLUXO OFICIAL DE EXECUÇÃO (11 PASSOS · NARRATIVA-PRIMEIRO)\n**Regra Absoluta**: Narrativa-Primeiro — a locução inteira comanda o relógio do vídeo. Cenas, textos, imagens e sons se encaixam nela, nunca o contrário. NÃO pare apenas gerando JSON!\n\n**Regras de Qualidade Visual & Sonora (Obrigatórias)**:\n- **SFX dentro de CADA cena**: preserve 100% os `sfxCues` nativos do efeito em todas as cenas (nunca deixe cena sem SFX interno sincronizado).\n- **Transições suaves**: proíba flashes ou cortes secos que pareçam erro de frame; use transições limpas com easing (`power2.out`).\n- **Textos curtos em Progress Bar Circular / KPIs**: máximo de 14 caracteres em anéis circulares para não quebrar a interface.\n- **Fotos Reais / B-Roll Obrigatórios (PROIBIDO SVG geométrico tampando buraco)**: para todo efeito com `[data-media-slot]` (`hero`, `card1..3`, `bg`), **busque fotos reais** via `render-engine/lib/fetch_public_media.js` (`fetchPublicMediaAsDataUri(query, cacheDir)`) com query específica em inglês descrevendo a cena falada, ou gere imagem realista com IA. **NUNCA** crie SVGs geométricos genéricos para substituir fotos.\n- **Curadoria de Avatar (Favoritos & Essenciais primeiro)**: priorize sempre os avatares favoritos/essenciais da marca (`char-narrator-pro`, `char-executive-host`, `char-cartoon-creator`). **PROIBIDO** usar `char-minimal-mascot-3d` em VSLs comerciais/SaaS; se não houver avatar adequado à persona, use `characterIds: []`. Use personagem em no máximo 30%–40% das cenas (abertura, viradas e CTA), deixando cenas de UI, gráficos e fotos 100% full-screen limpas.\n- **Objetos 2D (`propBindings`) Obrigatórios**: sempre que a cena citar ferramenta, produto ou ação (câmera, laptop, gráfico, smartphone, foguete, troféu), mapeie `propIds` coerentes (`obj-cinema-camera`, `obj-laptop-studio`, `obj-chart-card`, `obj-smartphone-916`, `obj-rocket-orbital`, etc.).\n- **Anti-Engessamento de Efeitos**: nunca repita a mesma espinha dorsal de efeitos entre vídeos — rotacione entre todos os 64 efeitos do catálogo e nunca repita `effectId` consecutivo.\n- **Sincronia Real de SFX (Regra Matemática Obrigatória)**: importe `render-engine/lib/sync_sfx_cues.js` (`buildSyncedSceneSfxEvents`) ao montar os eventos sonoros. Ele dispara o SFX de transição em `startSec + 0.04s`, lê `effect.audio.sfxCues[]` de `/api/studio/effects` (ou extrai automaticamente os timestamps reais do `effect.gsapTimeline` quando vazio) e compensa `transitionDurationSec * 0.5` para cada som bater no frame exato da animação. Na mixagem final (`ffmpeg`), mantenha `sfx_bus` em `volume=1.15` (`normalize=0`) e `adelay` no mesmo relógio contínuo da narração.\\n- **Auto-Atualização Contínua do Motor Local (Self-Updating Engine — OBRIGATÓRIO)**: aprenda com este prompt e com o resultado de cada render/QA e **mantenha sempre atualizados os arquivos nativos do motor local** (`render-engine/v8_deterministic_renderer.js`, `render-engine/lib/sync_sfx_cues.js`, `components/effects/EffectStageFrame.tsx`, `components/studio/SceneMasterCompositor.tsx`, `lib/studio-2d/inject-effect-copy.ts`, `lib/prompt-manifest.ts` e `lib/prompts/universal-prompt-engine.ts`). Sempre que detectar qualquer falha visual, de transição, de enquadramento ou de sincronia sonora, corrija diretamente na fonte antes de concluir a entrega.\n\n1. **Passo 1 · Inicialização & Fila de Trabalho**: transforma o plano aprovado em um trabalho na nuvem com o mapa limpo dos arquivos.\n2. **Passo 2 · Síntese de Voz + Tempos Reais (`tts_audio`)**: transforma a narração planejada em áudio contínuo e marca o tempo exato de cada palavra para cravar a duração das cenas.\n3. **Passo 3 · Trilha Sonora + Modelo Temporário (`temporary_model`) [IA]**: seleciona a BGM e monta o modelo temporário juntando as cenas e o estilo único do vídeo.\n4. **Passo 4 · Checkpoint 1 · Aprovação Sonora (`checkpoint_1`) [Usuário]**: usuário confere e aprova voz, sotaque, tempos das cenas e trilha sonora.\n5. **Passo 5 · Geração de Ativos Novos (`generating_assets`) [IA + Agente]**: cria peças inéditas do zero com IA apenas se aprovadas no planejamento.\n6. **Passo 6 · Enriquecimento & Preenchimento dos Espaços (`enriching`) [IA + Agente]**: preenche cada cena com textos finais, trava as cores da marca e encaixa fotos/vídeos ou interfaces visuais em **Three.js + GSAP + HTML/SVG** nos espaços de mídia.\n7. **Passo 7 · Validação & Coleta Seletiva (`validating`) [Agente]**: confere integridade de textos, cores, mídias e sons (`validate_scene_blueprint.js` + `fetch_public_media.js`).\n8. **Passo 8 · Compilação & Renderização dos Blocos (`rendering`) [Agente]**: monta o palco de cada cena (ambiente, personagem, objetos, imagens, efeitos, legendas) e renderiza quadro a quadro (`compile_v4_video.js` / `hyperframes`).\n9. **Passo 9 · Check-up Final & Polish com IA (`polishing`) [IA]**: aplica transições suaves entre cenas, micro-interações de impacto e reforço de SFX.\n10. **Passo 10 · Checkpoint 2 · Prévia Final Visual + Auditiva (`checkpoint_2`) [Usuário]**: usuário revisa a prévia final completa.\n11. **Passo 11 · Mixagem Final, Capa & Entrega (`mixing` → `done`)**: une os blocos, ajusta música abaixo da voz (`-14 LUFS`), gera a capa (`thumbnailUrl`), publica o `.mp4` final, envia telemetria `done` e consulta o próximo trabalho da fila (`GET /api/studio/jobs/next`).',
    // Tópicos dedicados de Schema JSON por objeto (sempre usando a variável de tipagem {{SCHEMA_*}})
    ...Object.values(PROMPT_SCHEMA_TOPICS_META).reduce(
      (acc, s) => {
        acc[s.topicId] = `### CONTRATO DE RETORNO · ${s.label.toUpperCase()} (OBRIGATÓRIO)\n${s.commands}\n\n\`\`\`json\n${s.varName}\n\`\`\``;
        return acc;
      },
      {} as Record<string, string>
    ),
    // Fallback retrocompatível para overrides legados que ainda referenciem "response_schema"
    response_schema: `### 16. CONTRATO / SCHEMA JSON ESTRITO DE RETORNO (OBRIGATÓRIO)\n${PROMPT_SCHEMA_TOPICS_META[kind].commands}\n\n\`\`\`json\n${PROMPT_SCHEMA_TOPICS_META[kind].varName}\n\`\`\``,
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
  systemPrompt: string;
  userPrompt: string;
  estimatedTokens: number;
  activeTopics: string[];
  snapshotFetchedAtIso: string;
  metadata: CompiledPromptMetadata;
} {
  const { kind, params, snapshot, override } = args;
  const meta = PROMPT_KIND_REGISTRY[kind];
  const promptDensity: PromptDensity =
    params.promptDensity || override?.promptDensity || 'standard';
  const isCompact = promptDensity === 'compact';
  const executionTarget: PromptExecutionTarget =
    params.executionTarget ||
    (params.deliveryMode === 'manual_copy' ? 'manual_copy' : 'gemini_json');

  const activeTopics =
    Array.isArray(override?.enabledTopics) && override.enabledTopics.length > 0
      ? override.enabledTopics
      : meta.defaultTopics;
  const has = (topicId: string) => activeTopics.includes(topicId);

  const systemSections: string[] = [];
  const userSections: string[] = [];

  // Rastreamento de telemetria, cobertura 100% do catálogo e deduplicação canônica
  let catalogItemsInjected = 0;
  let deduplicatedTopicsCount = 0;
  let stylesInjected = 0;
  let effectsInjected = 0;
  const emittedCanonicalKeys = new Set<string>();

  const SHORT_IDENTITY_KINDS = new Set<UniversalPromptKind>([
    'narration_expand',
    'bgm_selection',
    'brand_enrich',
  ]);

  // Header / System Preamble (100% estático; modo compact ou tarefas curtas usa cabeçalho compacto ~35 tokens)
  if (override?.systemPreamble?.trim()) {
    systemSections.push(
      isCompact
        ? normalizeToCompact(override.systemPreamble.trim())
        : override.systemPreamble.trim()
    );
  } else if (isCompact || SHORT_IDENTITY_KINDS.has(kind)) {
    systemSections.push(COMPACT_BRAND_IDENTITY_HEADER);
  } else {
    systemSections.push(
      `Você é o Diretor Criativo & Orquestrador Técnico da Vídeo Turbo v13.0 (${meta.label}).\nArquitetura 100% Cloud-First, Híbrida 2D/2.5D + Three.js/WebGL + GSAP (suporte a SVG, HTML/CSS, GSAP e Three.js/WebGL para interfaces e efeitos visuais 2.5D), paleta fiel à identidade da marca ativa e Narrativa-Primeiro.`
    );
  }

  // Contexto imediato da chamada (dinâmico -> userPrompt)
  const ctxLines: string[] = [];
  if (isCompact) {
    const inlineCtx: string[] = [];
    if (params.brandName) inlineCtx.push(`Marca:${params.brandName}`);
    if (params.title) inlineCtx.push(`Título:${params.title}`);
    if (params.idea) inlineCtx.push(`Briefing:${params.idea}`);
    if (params.styleId) inlineCtx.push(`Estilo:${params.styleId}`);
    if (params.aspectRatio) inlineCtx.push(`Formato:${params.aspectRatio}`);
    if (params.durationSec) inlineCtx.push(`Min:${params.durationSec}s`);
    if (inlineCtx.length > 0) userSections.push(inlineCtx.join(' | '));
    if (params.instruction) userSections.push(`Instrução: ${params.instruction}`);
  } else {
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
      userSections.push(`## CONTEXTO DA EXECUÇÃO\n${ctxLines.join('\n')}`);
    }
  }

  // Documento completo do Planejamento Aprovado (dinâmico -> userPrompt)
  if (params.currentItem && Object.keys(params.currentItem).length > 0) {
    userSections.push(
      `## PLANEJAMENTO APROVADO (100% DO DOCUMENTO)\n\`\`\`json\n${JSON.stringify(params.currentItem, null, 2).slice(0, 16000)}\n\`\`\``
    );
  }
  if (params.scenesBatch && params.scenesBatch.length > 0) {
    userSections.push(
      `## CENAS PLANEJADAS PARA EXECUÇÃO (${params.scenesBatch.length} cenas)\n\`\`\`json\n${JSON.stringify(params.scenesBatch, null, 2)}\n\`\`\``
    );
  }

  // Tópicos Modulares alimentados 100% pelo Snapshot Cloud + Overrides + Top-K em modo compact
  const defaultTemplates = getDefaultTopicTemplates(kind);
  const defaultCompactTemplates = getDefaultCompactTopicTemplates(kind);
  const topicOverrides = override?.topicOverrides || {};
  const topicCompactOverrides = override?.topicCompactOverrides || {};
  const builtinTopicIds = new Set<string>(ALL_PROMPT_TOPICS.map((t) => t.id));
  const briefingQuery = [params.title, params.idea, params.styleId, params.instruction]
    .filter(Boolean)
    .join(' ');

  const CLOUD_VAR_TO_TOPIC: Record<string, string> = {
    '{{CLOUD_MODELS}}': 'video_models',
    '{{CLOUD_EFFECTS}}': 'effects',
    '{{CLOUD_STYLES}}': 'styles',
    '{{CLOUD_WORLDS}}': 'worlds',
    '{{CLOUD_CHARACTERS}}': 'characters',
    '{{CLOUD_OBJECTS}}': 'objects',
    '{{CLOUD_TEXTS}}': 'animated_texts',
    '{{CLOUD_TRANSITIONS}}': 'transitions',
    '{{CLOUD_AUDIO}}': 'sound_design',
    '{{CLOUD_AUDIO_BGM}}': 'sound_design_bgm',
    '{{CLOUD_AUDIO_SFX}}': 'sound_design_sfx',
    '{{CLOUD_REFERENCE}}': 'reference_analysis',
    '{{CLOUD_BRAND_MEDIA}}': 'external_media',
  };

  const countStandardCatalogItems = (mappedTopic: string): number => {
    switch (mappedTopic) {
      case 'video_models': return snapshot.models.length;
      case 'effects': return snapshot.effects.length;
      case 'styles': return snapshot.styles.length;
      case 'worlds': return snapshot.worlds.length;
      case 'characters': return snapshot.characters.length;
      case 'objects': return snapshot.objects.length;
      case 'animated_texts': return snapshot.animatedTexts.length;
      case 'sound_design':
      case 'sound_design_bgm':
      case 'sound_design_sfx':
        return params.bgmRoutes?.length || Math.min(snapshot.audioAssets.length, 50);
      default: return 0;
    }
  };

  const isSchemaTopic = (topicId: string) =>
    topicId === 'response_schema' || topicId.startsWith('schema_');

  const isRequestSpecificTopic = (topicId: string) => {
    if (topicId === 'reference_analysis' && Boolean(params.referenceNotes)) return true;
    if (topicId === 'external_media' && Boolean(params.brandAssetRoutes?.length)) return true;
    if (topicId === 'sound_design' && Boolean(params.bgmRoutes?.length)) return true;
    return false;
  };

  const renderTopic = (topicId: string) => {
    // Deduplicação canônica: impede emitir o mesmo tópico mais de uma vez
    if (emittedCanonicalKeys.has(topicId)) {
      deduplicatedTopicsCount++;
      return;
    }

    let rawTemplate = '';
    if (isCompact) {
      rawTemplate =
        topicCompactOverrides[topicId]?.trim() ||
        defaultCompactTemplates[topicId] ||
        normalizeToCompact(topicOverrides[topicId]?.trim() || defaultTemplates[topicId] || '');
    } else {
      rawTemplate = topicOverrides[topicId]?.trim() || defaultTemplates[topicId] || '';
    }
    if (!rawTemplate) return;
    if (
      topicId === 'reference_analysis' &&
      !params.referenceNotes &&
      !topicOverrides[topicId] &&
      !topicCompactOverrides[topicId]
    ) {
      return;
    }

    const withCloud = rawTemplate.replace(/\{\{CLOUD_[A-Z0-9_]+\}\}/g, (match) => {
      const mappedTopic = CLOUD_VAR_TO_TOPIC[match] || topicId;
      if (
        isCompact &&
        mappedTopic !== 'reference_analysis' &&
        mappedTopic !== 'external_media' &&
        mappedTopic !== 'transitions'
      ) {
        if (
          (mappedTopic === 'sound_design' || mappedTopic === 'sound_design_bgm') &&
          params.bgmRoutes &&
          params.bgmRoutes.length > 0
        ) {
          catalogItemsInjected += params.bgmRoutes.length;
          return params.bgmRoutes.join(', ');
        }
        const topKRes = formatTopKSnapshotTopic(mappedTopic, snapshot, {
          query: briefingQuery,
          topK: params.catalogTopK ?? 4,
          favoriteIds: params.favoriteAssetIds,
          essentialIds: params.essentialAssetIds,
          preferredId: mappedTopic === 'styles' ? params.styleId : undefined,
        });
        catalogItemsInjected += topKRes.count;
        if (mappedTopic === 'styles') stylesInjected = Math.max(stylesInjected, topKRes.count);
        if (mappedTopic === 'effects') effectsInjected = Math.max(effectsInjected, topKRes.count);
        return topKRes.text;
      }
      const stdCount = countStandardCatalogItems(mappedTopic);
      catalogItemsInjected += stdCount;
      if (mappedTopic === 'styles') stylesInjected = Math.max(stylesInjected, stdCount);
      if (mappedTopic === 'effects') effectsInjected = Math.max(effectsInjected, stdCount);
      return resolveTopicCloudData(mappedTopic, params, snapshot);
    });

    const compiled = withCloud.replace(/\{\{SCHEMA_[A-Z0-9_]+\}\}/g, (match) => {
      if (executionTarget === 'vllm_guided_json') {
        return '(Contrato JSON imposto nativamente pelo servidor GPU via guided decoding — retorne APENAS JSON válido em PT-BR sem markdown.)';
      }
      const schemaKind = SCHEMA_VAR_TO_KIND[match] || kind;
      if (isCompact) {
        return PROMPT_RESPONSE_SCHEMAS_COMPACT[schemaKind] || PROMPT_RESPONSE_SCHEMAS[schemaKind] || meta.responseSchemaJson;
      }
      return PROMPT_RESPONSE_SCHEMAS[schemaKind] || meta.responseSchemaJson;
    });

    if (compiled.trim()) {
      emittedCanonicalKeys.add(topicId);
      if (isRequestSpecificTopic(topicId)) {
        userSections.push(compiled.trim());
      } else {
        systemSections.push(compiled.trim());
      }
    }
  };

  for (const topic of ALL_PROMPT_TOPICS) {
    if (isSchemaTopic(topic.id)) continue; // tópicos de schema sempre vão por último
    if (has(topic.id)) renderTopic(topic.id);
  }

  // Renderiza também quaisquer tópicos customizados da plataforma ativados neste prompt
  for (const topicId of activeTopics) {
    if (isSchemaTopic(topicId) || builtinTopicIds.has(topicId)) continue;
    renderTopic(topicId);
  }

  // Skills exclusivas ativadas para este prompt (estáticas -> systemPrompt)
  const activeSkills = override?.enabledSkills ?? meta.defaultSkills ?? [];
  if (activeSkills.length > 0) {
    if (isCompact) {
      const compactLines = activeSkills.map((sid) => {
        const customCompact = params.resolvedCompactSkillsContent?.[sid]?.trim();
        const fallbackCompact =
          COMPACT_SKILLS_DEFAULTS[sid] ||
          normalizeToCompact(params.resolvedSkillsContent?.[sid] || '').slice(0, 120);
        return customCompact || fallbackCompact;
      });
      systemSections.push(`Skills: ${compactLines.join(' ')}`);
    } else {
      const skillBlocks = activeSkills.map((sid) => {
        const sk = STUDIO_SKILLS_CATALOG.find((s) => s.id === sid);
        const fullContent = params.resolvedSkillsContent?.[sid]?.trim();
        if (fullContent) {
          return `#### SKILL: ${sk?.label || sid} (\`${sid}\`)\n${fullContent}`;
        }
        return `- \`.agents/skills/${sid}/SKILL.md\`${sk ? ` — ${sk.desc}` : ''}`;
      });
      systemSections.push(`### SKILLS ATIVAS PARA ESTE PROMPT (POR EXTENSO)\n${skillBlocks.join('\n\n')}`);
    }
  }

  // Dados específicos de edição ou lote (dinâmicos -> userPrompt)
  if (params.scenesBatch && params.scenesBatch.length > 0) {
    userSections.push(`## LOTE DE CENAS PARA ENRIQUECIMENTO\n${JSON.stringify(params.scenesBatch, null, 2)}`);
  }
  if (params.currentItem) {
    userSections.push(`## JSON ATUAL DO ATIVO\n${JSON.stringify(params.currentItem, null, 2).slice(0, 16000)}`);
  }

  // Diretrizes Extras & Regras Negativas editadas manualmente no ADM (evita duplicar se já injetada via {{EXTRA_INSTRUCTIONS}})
  const preambleHasExtraVar = Boolean(override?.systemPreamble?.includes('{{EXTRA_INSTRUCTIONS}}'));
  if (override?.extraInstructions?.trim() && !preambleHasExtraVar) {
    systemSections.push(`## DIRETRIZES GLOBAIS ADICIONAIS DO ADM\n${override.extraInstructions.trim()}`);
  }
  if (override?.negativeRules?.trim()) {
    systemSections.push(`## REGRAS NEGATIVAS / PROIBIÇÕES DO ADM\n${override.negativeRules.trim()}`);
  }

  // 16. Contratos / Schemas JSON Estritos de Retorno por Objeto (estáticos -> systemPrompt)
  for (const topicId of activeTopics) {
    if (isSchemaTopic(topicId)) {
      renderTopic(topicId);
    }
  }

  // 17. Comandos HTTP de Callback (SOMENTE quando deliveryMode === 'manual_copy' -> userPrompt)
  const manualHttpBlock = buildManualHttpCallbackBlock(kind, params);
  if (manualHttpBlock) {
    userSections.push(manualHttpBlock);
  }

  const rawSystemPrompt = systemSections.join(isCompact ? '\n' : '\n\n');
  const rawUserPrompt = userSections.join(isCompact ? '\n' : '\n\n');

  // Interpola variáveis de geração ({{CONCEITO_IA}}, {{ESTILO_CONCEITUAL}}, {{PALETA_MARCA}}, {{ENQUADRAMENTO}}, {{MOVIMENTO}}, {{OPTICA}}, {{EXTRA_INSTRUCTIONS}})
  const matchedStyle = params.styleId
    ? snapshot.styles.find((s) => s.id === params.styleId)
    : undefined;
  const aspectLabel =
    params.aspectRatio === '16:9'
      ? '16:9 horizontal widescreen cinematic framing'
      : params.aspectRatio === '1:1'
        ? '1:1 square balanced editorial framing'
        : '9:16 vertical full-bleed portrait framing';
  const genVars: Record<string, string> = {
    CONCEITO_IA:
      params.generationVars?.CONCEITO_IA ||
      params.idea ||
      params.title ||
      'Conceito visual original do vídeo',
    ESTILO_CONCEITUAL:
      params.generationVars?.ESTILO_CONCEITUAL ||
      (matchedStyle ? `${matchedStyle.name}${matchedStyle.description ? ` — ${matchedStyle.description}` : ''}` : params.styleId || 'editorial cinematográfico'),
    PALETA_MARCA:
      params.generationVars?.PALETA_MARCA ||
      'paleta oficial da marca ativa',
    ENQUADRAMENTO:
      params.generationVars?.ENQUADRAMENTO ||
      aspectLabel,
    MOVIMENTO:
      params.generationVars?.MOVIMENTO ||
      'parallax suave em camadas com movimento sutil de câmera 24fps',
    OPTICA:
      params.generationVars?.OPTICA ||
      'lente 35mm, profundidade de campo óptica (DoF), luz principal de estúdio e silhuetas nítidas',
    EXTRA_INSTRUCTIONS:
      params.generationVars?.EXTRA_INSTRUCTIONS ||
      override?.extraInstructions?.trim() ||
      '',
  };
  const applyGenVars = (text: string): string => {
    let out = text;
    for (const [k, v] of Object.entries(genVars)) {
      out = out.split(`{{${k}}}`).join(v);
    }
    return out.replace(/,\s*,+/g, ', ').trim();
  };

  // REGRA DE PREFIX CACHE (VRAM):
  // Para todos os prompts de planejamento/execução LLM, `systemPrompt` é 100% CONGELADO
  // (interpola apenas {{EXTRA_INSTRUCTIONS}} estático do ADM — NUNCA variáveis por vídeo!).
  // Se um override legado do Firestore contiver {{CONCEITO_IA}} etc. no systemPreamble,
  // limpamos os placeholders do `systemPrompt` e injetamos os valores resolvidos no `userPrompt`.
  const isMediaEnvelopeKind =
    kind === 'image_generation_envelope' || kind === 'video_generation_envelope';
  const staticExtraInstructions = override?.extraInstructions?.trim() || '';
  const DYNAMIC_GEN_VAR_KEYS = [
    'CONCEITO_IA',
    'ESTILO_CONCEITUAL',
    'PALETA_MARCA',
    'ENQUADRAMENTO',
    'MOVIMENTO',
    'OPTICA',
  ] as const;

  let systemPrompt: string;
  let extraDynamicUserLine = '';
  if (isMediaEnvelopeKind) {
    systemPrompt = applyGenVars(rawSystemPrompt);
  } else {
    let cleanedSys = rawSystemPrompt.split('{{EXTRA_INSTRUCTIONS}}').join(staticExtraInstructions);
    let hadLegacyDynamicPlaceholder = false;
    for (const dk of DYNAMIC_GEN_VAR_KEYS) {
      const token = `{{${dk}}}`;
      if (cleanedSys.includes(token)) {
        hadLegacyDynamicPlaceholder = true;
        cleanedSys = cleanedSys.split(token).join('');
      }
    }
    systemPrompt = cleanedSys
      .replace(/,\s*(?:,\s*)+/g, ', ')
      .replace(/:\s*(?:,\s*)+/g, ':\n')
      .replace(/(?:^|\n)[ \t]*(?:,\s*)+/gm, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();

    if (hadLegacyDynamicPlaceholder || params.generationVars) {
      const gvParts = [
        genVars.CONCEITO_IA ? `Conceito:${genVars.CONCEITO_IA}` : '',
        genVars.ESTILO_CONCEITUAL ? `Estilo:${genVars.ESTILO_CONCEITUAL}` : '',
        genVars.PALETA_MARCA ? `Paleta:${genVars.PALETA_MARCA}` : '',
        genVars.ENQUADRAMENTO ? `Enquadramento:${genVars.ENQUADRAMENTO}` : '',
      ].filter(Boolean);
      if (gvParts.length > 0) {
        extraDynamicUserLine = `Especificação: ${gvParts.join(' | ')}`;
      }
    }
  }
  const userPrompt = [applyGenVars(rawUserPrompt), extraDynamicUserLine]
    .filter(Boolean)
    .join('\n')
    .trim();
  const prompt = [systemPrompt, userPrompt].filter(Boolean).join('\n\n');
  const systemTokensEstimate = estimateTokens(systemPrompt);
  const userTokensEstimate = estimateTokens(userPrompt);
  const estimatedTokens = estimateTokens(prompt);
  const prefixCacheHash = computePrefixCacheHash(systemPrompt);
  return {
    prompt,
    systemPrompt,
    userPrompt,
    estimatedTokens,
    activeTopics,
    snapshotFetchedAtIso: snapshot.fetchedAtIso,
    metadata: {
      promptKind: kind,
      promptDensity,
      executionTarget,
      estimatedTokensIn: estimatedTokens,
      systemTokensEstimate,
      userTokensEstimate,
      prefixCacheHash,
      catalogItemsInjected,
      deduplicatedTopicsCount,
      catalogCoverage: {
        stylesTotal: snapshot.styles.length,
        stylesInjected,
        effectsTotal: snapshot.effects.length,
        effectsInjected,
      },
    },
  };
}
