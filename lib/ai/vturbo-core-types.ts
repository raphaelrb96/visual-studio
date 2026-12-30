export type EdgeTaskType = 'text' | 'code' | 'image' | 'video' | 'plan';

export type EdgeWorkType = 'plan' | 'job' | 'microjob' | 'asset' | 'image' | 'video' | 'code' | 'text';

export type EdgeOutputFormat = 'text' | 'json' | 'html_svg' | 'html_gsap';

export type EdgeReasoningLevel = 'low' | 'medium' | 'high';

export type EdgeTaskSubType =
  | 'orchestrator'    // Vex      · Orquestração DAG, Roteamento & Merge
  | 'plan_architect'  // Atlas    · Planos, Formato, Cadência & Lotes de Cenas
  | 'script_director' // Lyra     · Roteiro, Copy, Narração & Voz Neural
  | 'temp_builder'    // Echo     · Base Temporária, Modelos & Legendas SRT
  | 'noble_curator'   // Nova     · Curadoria de Ativos Nobres & Imagem Visual
  | 'image_code'      // Nova     · Geração de Imagem em código (HTML/SVG/Canvas ou JSON)
  | 'scene_enricher'  // Kael     · Direção de Cena, Motion & Slots Visuais
  | 'world_code'      // Terra    · Ambientes 2D/2.5D, Paralaxe & Iluminação
  | 'character_code'  // Kira     · Personagens 2D/2.5D, Rig Modular & Visemas
  | 'object_code'     // Bolt     · Objetos, Props 2D/SVG & propConfig
  | 'vfx_gsap_code'   // Flux     · Código VFX, GSAP & Render 60fps
  | 'video_code'      // Flux     · Geração de Vídeo em código (HTML + GSAP ou JSON)
  | 'code_auditor'    // Cipher   · Auditoria de Código, Debug & Contratos
  | 'system_qa'       // Aegis    · Validação, Polimento QA & Entrega Final
  | 'prompt_engineer' // Soren    · Engenharia do Prompt Studio, Comandos & Skills
  | 'timeline_surgeon'// Pulse    · Cirurgia de Timeline, Keyframes & Escudo userLocked
  | 'style_foundry'   // Prism    · Estilos (--st-*), Shaders 2D & Tipografia Cinética
  | 'brand_strategist'// Nyx      · Identidade, DNA de Marca, Estratégia & Pronúncia TTS
  | 'reference_decoder'// Vortex  · Extração 8-em-1 de Referências Audiovisuais
  | 'sound_designer'  // Sonic    · Trilha BGM, Gatilhos SFX & Mix -14 LUFS
  | 'catalog_curator' // Axis     · Curadoria de Catálogo, Reuso Biblioteca (0ms) & CC0
  | 'finops_sentinel';// Aurelius · FinOps, Telemetria de Custos & API White-Label

export interface EdgeQueueJobDoc {
  jobId: string;
  uid?: string;
  brandId: string;                     // padrão: 'video-turbo'
  collectionId?: string;               // ex.: 'plans' | 'scheduled_jobs' | 'jobs' | 'assets'
  targetCollectionPath?: string;       // ex.: 'users/{uid}/brands/{brandId}/plans'
  targetDocId?: string;
  workType?: EdgeWorkType;             // ex.: 'plan' | 'job' | 'microjob' | 'asset'
  stepCode?: string;
  taskId?: string;
  slotName?: string;
  sceneIndex?: number;
  stageCode?: string;
  microGroupIndex?: number;
  microGroupTotal?: number;
  waveIndex?: number;
  agentId?: string;
  agentDisplayName?: string;
  agentLayer?: 'pipeline' | 'asset_factory' | 'admin_ops';
  specialtyTag?: string;
  requiredSkills?: string[];
  metadata?: Record<string, unknown>;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled' | 'expired';
  taskType: EdgeTaskType;
  subType: EdgeTaskSubType;
  promptKind?: string;                 // valor válido de UniversalPromptKind (ex.: 'planning', 'object_create_edit')
  promptDensity?: 'standard' | 'compact';
  prefixCacheHash?: string;            // hash determinístico do systemPrompt congelado para KV Cache no celular
  reasoningLevel?: EdgeReasoningLevel; // nível de raciocínio: 'low' | 'medium' | 'high' (sem cortes em 'high')
  provider: 'vturbo_core';
  model: 'agent-v-beta';
  responseFormat?: EdgeOutputFormat;
  jsonSchema?: Record<string, unknown>; // JSON Schema Draft-07 sem $ref recursivo para grammar no llama-server
  systemPrompt: string;
  prompt: string;
  maxTokens?: number;                  // sem corte curto: até 4096 em reasoningLevel='high'
  parentJobId?: string;                // opcional (vínculo com DAG v13)
  createdAt: string;                   // ISO-8601
  expiresAt: string;                   // ISO-8601 (agora + 600s..900s enquanto processing)
  // Preenchidos automaticamente pelo dispositivo Edge:
  agentCode?: string;
  complexId?: string;
  workerId?: string;
  outputText?: string;
  error?: string;
  claimedAt?: string;
  completedAt?: string;
  telemetry?: {
    engine: 'vturbo_core';
    model: 'agent-v-beta';
    provider: 'vturbo_core';
    durationMs: number;
    costBrl: 0;
  };
}
