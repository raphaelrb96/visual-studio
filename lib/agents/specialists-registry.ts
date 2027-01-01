import type { EdgeTaskSubType } from '@/lib/ai/vturbo-core-types';
import type { AgentLayer, MicrojobStepCode, SpecialistIdentityRef } from '@/lib/microjobs/types';
import type { UniversalPromptKind } from '@/types/prompt-schemas';

export interface SpecialistAgentDefinition {
  slot: number;
  id: string;
  code: string;
  displayName: string;
  layer: AgentLayer;
  district: string;
  accentColor: string;
  avatarFile: string;
  specialtyTags: string[];
  defaultSkills: string[];
  promptKinds: UniversalPromptKind[];
  subTypes: EdgeTaskSubType[];
}

export const SPECIALIST_AGENTS_REGISTRY: readonly SpecialistAgentDefinition[] = [
  // ── Camada 1: Esteira de Produção de Vídeo (9 Agentes) ──
  {
    slot: 1,
    id: 'vturbo-core',
    code: 'Vex',
    displayName: 'Vex · Orquestração DAG, Roteamento & Merge',
    layer: 'pipeline',
    district: 'core',
    accentColor: '#FDE68A',
    avatarFile: 'agent-01.jpg',
    specialtyTags: ['orchestrator', 'dag_merge', 'step1_manifest', 'scene_fanout', 'render_fanout'],
    defaultSkills: ['narration-first'],
    promptKinds: ['queue_dispatch'],
    subTypes: ['orchestrator'],
  },
  {
    slot: 2,
    id: 'plan-architect',
    code: 'Atlas',
    displayName: 'Atlas · Planos, Formato, Cadência & Lotes de Cenas',
    layer: 'pipeline',
    district: 'narrative',
    accentColor: '#E5BE45',
    avatarFile: 'agent-21.jpg',
    specialtyTags: ['plan_m4_format_pacing', 'scenes_batch', 'plan_queue'],
    defaultSkills: ['plano-lotes', 'narration-first', 'cinema-director-opus'],
    promptKinds: ['planning_m4_format_pacing', 'planning_scenes_batch', 'planning'],
    subTypes: ['plan_architect'],
  },
  {
    slot: 3,
    id: 'script-director',
    code: 'Lyra',
    displayName: 'Lyra · Roteiro, Copy, Narração & Voz Neural',
    layer: 'pipeline',
    district: 'narrative',
    accentColor: '#D4AF37',
    avatarFile: 'agent-05.jpg',
    specialtyTags: ['plan_m2_narration', 'narration_expand', 'narration_tts', 'hook_copy'],
    defaultSkills: ['copy-retencao', 'narration-first', 'humanizer-copy', 'video-script-architect'],
    promptKinds: ['planning_m2_narration', 'narration_expand'],
    subTypes: ['script_director'],
  },
  {
    slot: 4,
    id: 'temp-builder',
    code: 'Echo',
    displayName: 'Echo · Base Temporária, Modelos & Legendas SRT',
    layer: 'pipeline',
    district: 'audio',
    accentColor: '#FDE68A',
    avatarFile: 'agent-08.jpg',
    specialtyTags: ['temp_model', 'model_edit', 'srt_sync'],
    defaultSkills: ['narration-first', 'hyperframes'],
    promptKinds: ['temporary_model_audio', 'model_create_edit'],
    subTypes: ['temp_builder'],
  },
  {
    slot: 5,
    id: 'noble-curator',
    code: 'Nova',
    displayName: 'Nova · Curadoria de Ativos Nobres & Imagem Visual',
    layer: 'pipeline',
    district: 'visual',
    accentColor: '#E5BE45',
    avatarFile: 'agent-28.jpg',
    specialtyTags: ['plan_m7_global_assets', 'noble_plan', 'image', 'overlay', 'image_code'],
    defaultSkills: ['biblioteca-favoritos', 'imagem-html-svg', 'studio-assets-craftsman', 'impeccable-visual-qa'],
    promptKinds: ['planning_m7_global_assets', 'noble_assets', 'image_generation_envelope'],
    subTypes: ['noble_curator', 'image_code'],
  },
  {
    slot: 6,
    id: 'scene-enricher',
    code: 'Kael',
    displayName: 'Kael · Direção de Cena, Motion & Slots Visuais',
    layer: 'pipeline',
    district: 'visual',
    accentColor: '#D4AF37',
    avatarFile: 'agent-13.jpg',
    specialtyTags: ['plan_m5_motion_visual_rules', 'scene_enrich', 'visual_slots'],
    defaultSkills: ['visual-slots', 'biblioteca-favoritos', 'cinema-director-opus', 'impeccable-visual-qa'],
    promptKinds: ['planning_m5_motion_visual_rules', 'scene_enrichment'],
    subTypes: ['scene_enricher'],
  },
  {
    slot: 12,
    id: 'system-qa',
    code: 'Aegis',
    displayName: 'Aegis · Validação, Polimento QA & Entrega Final',
    layer: 'pipeline',
    district: 'production',
    accentColor: '#9A7B20',
    avatarFile: 'agent-22.jpg',
    specialtyTags: ['plan_m8_social_delivery_qa', 'validate_scene', 'polish_qa', 'mix_deliver', 'checkpoint_audio', 'worker_health'],
    defaultSkills: ['impeccable-visual-qa', 'visual-slots', 'bgm-sem-sfx'],
    promptKinds: ['planning_m8_social_delivery_qa', 'polish_qa', 'worker_job'],
    subTypes: ['system_qa'],
  },
  {
    slot: 14,
    id: 'timeline-surgeon',
    code: 'Pulse',
    displayName: 'Pulse · Cirurgia de Timeline, Keyframes & Escudo userLocked',
    layer: 'pipeline',
    district: 'production',
    accentColor: '#E5BE45',
    avatarFile: 'agent-30.jpg',
    specialtyTags: ['timeline_patch', 'rewrite_hook', 'swap_sfx_fav', 'keyframe_surgery', 'checkpoint_preview'],
    defaultSkills: ['timeline-json-surgeon', 'escudo-humano', 'edge-json-strict'],
    promptKinds: [],
    subTypes: ['timeline_surgeon'],
  },
  {
    slot: 18,
    id: 'sound-designer',
    code: 'Sonic',
    displayName: 'Sonic · Trilha BGM, Gatilhos SFX & Mix -14 LUFS',
    layer: 'pipeline',
    district: 'audio',
    accentColor: '#D4AF37',
    avatarFile: 'agent-34.jpg',
    specialtyTags: ['plan_m6_audio_design', 'bgm', 'sfx_cues', 'audio_master_lufs14'],
    defaultSkills: ['sound-ducking-mix', 'bgm-sem-sfx', 'video-script-architect'],
    promptKinds: ['planning_m6_audio_design', 'bgm_selection'],
    subTypes: ['sound_designer'],
  },

  // ── Camada 2: Fábrica de Ativos Procedurais & Visuais (5 Agentes) ──
  {
    slot: 7,
    id: 'world-code',
    code: 'Terra',
    displayName: 'Terra · Ambientes 2D/2.5D, Paralaxe & Iluminação',
    layer: 'asset_factory',
    district: 'worlds3d',
    accentColor: '#D4D4D8',
    avatarFile: 'agent-09.jpg',
    specialtyTags: ['environment', 'world_scene_graph', 'scene_lighting'],
    defaultSkills: ['codigo-procedural-2d', 'cartoon-world-director'],
    promptKinds: ['world_create_edit', 'procedural_generation_envelope'],
    subTypes: ['world_code'],
  },
  {
    slot: 8,
    id: 'character-code',
    code: 'Kira',
    displayName: 'Kira · Personagens 2D/2.5D, Rig Modular & Visemas',
    layer: 'asset_factory',
    district: 'worlds3d',
    accentColor: '#D4D4D8',
    avatarFile: 'agent-10.jpg',
    specialtyTags: ['character', 'modular_rig', 'visemes_dual_color'],
    defaultSkills: ['codigo-procedural-2d', 'cartoon-world-director'],
    promptKinds: ['character_create_edit'],
    subTypes: ['character_code'],
  },
  {
    slot: 9,
    id: 'object-code',
    code: 'Bolt',
    displayName: 'Bolt · Objetos, Props 2D/SVG & propConfig',
    layer: 'asset_factory',
    district: 'worlds3d',
    accentColor: '#E5BE45',
    avatarFile: 'agent-11.jpg',
    specialtyTags: ['object', 'composite_prop', 'svg_asset'],
    defaultSkills: ['codigo-procedural-2d', 'imagem-html-svg', 'studio-assets-craftsman'],
    promptKinds: ['object_create_edit'],
    subTypes: ['object_code'],
  },
  {
    slot: 10,
    id: 'vfx-gsap',
    code: 'Flux',
    displayName: 'Flux · Vídeo Generativo, VFX, GSAP & Render 60fps',
    layer: 'asset_factory',
    district: 'visual',
    accentColor: '#FDE68A',
    avatarFile: 'agent-25.jpg',
    specialtyTags: ['video', 'vfx_gsap', 'render_block', 'motion_code', 'transitions'],
    defaultSkills: ['video-gsap', 'hyperframes', 'roto-cutout-compositor', 'studio-assets-craftsman'],
    promptKinds: ['effect_create_edit', 'video_generation_envelope'],
    subTypes: ['vfx_gsap_code', 'video_code'],
  },
  {
    slot: 15,
    id: 'style-foundry',
    code: 'Prism',
    displayName: 'Prism · Estilos (--st-*), Shaders 2D & Tipografia Cinética',
    layer: 'asset_factory',
    district: 'visual',
    accentColor: '#D4AF37',
    avatarFile: 'agent-31.jpg',
    specialtyTags: ['plan_m3_style_look', 'style_tokens', 'animated_text', 'caption_theme'],
    defaultSkills: ['kinetic-typography-css', 'motion-style-replicator', 'edge-json-strict'],
    promptKinds: ['planning_m3_style_look', 'style_create_edit', 'animated_text_create_edit'],
    subTypes: ['style_foundry'],
  },

  // ── Camada 3: Gestão, Inteligência & Operações (6 Agentes) ──
  {
    slot: 11,
    id: 'code-auditor',
    code: 'Cipher',
    displayName: 'Cipher · Auditoria de Código, Debug & Contratos',
    layer: 'admin_ops',
    district: 'core',
    accentColor: '#D4D4D8',
    avatarFile: 'agent-02.jpg',
    specialtyTags: ['code_audit', 'contract_sync', 'debug_refactor'],
    defaultSkills: ['auditoria-codigo'],
    promptKinds: [],
    subTypes: ['code_auditor'],
  },
  {
    slot: 13,
    id: 'prompt-engineer',
    code: 'Soren',
    displayName: 'Soren · Engenharia do Prompt Studio, Comandos & Skills',
    layer: 'admin_ops',
    district: 'core',
    accentColor: '#FDE68A',
    avatarFile: 'agent-29.jpg',
    specialtyTags: ['prompt_compile', 'compact_budget', 'kv_prefix_hash'],
    defaultSkills: ['prompt-architect', 'edge-json-strict'],
    promptKinds: [],
    subTypes: ['prompt_engineer'],
  },
  {
    slot: 16,
    id: 'brand-strategist',
    code: 'Nyx',
    displayName: 'Nyx · Identidade, DNA de Marca, Estratégia & Pronúncia TTS',
    layer: 'admin_ops',
    district: 'narrative',
    accentColor: '#FDE68A',
    avatarFile: 'agent-32.jpg',
    specialtyTags: ['plan_m1_identity', 'brand_kit', 'brand_dossier', 'tts_pronunciation'],
    defaultSkills: ['brand-voice-dna', 'copy-retencao', 'edge-json-strict'],
    promptKinds: ['planning_m1_identity', 'brand_enrich'],
    subTypes: ['brand_strategist'],
  },
  {
    slot: 17,
    id: 'reference-decoder',
    code: 'Vortex',
    displayName: 'Vortex · Extração 8-em-1 de Referências Audiovisuais',
    layer: 'admin_ops',
    district: 'visual',
    accentColor: '#E5BE45',
    avatarFile: 'agent-33.jpg',
    specialtyTags: ['extract_8in1', 'design_system_reverse'],
    defaultSkills: ['design-system-extractor', 'edge-json-strict'],
    promptKinds: ['reference_extract_8in1'],
    subTypes: ['reference_decoder'],
  },
  {
    slot: 19,
    id: 'catalog-curator',
    code: 'Axis',
    displayName: 'Axis · Curadoria de Catálogo, Reuso Biblioteca (0ms) & CC0',
    layer: 'admin_ops',
    district: 'worlds3d',
    accentColor: '#D4D4D8',
    avatarFile: 'agent-35.jpg',
    specialtyTags: ['reused_bundle', 'catalog_hygiene', 'favorites_filter', 'archive_cc0'],
    defaultSkills: ['catalog-hygiene-audit', 'archive-org-visual-db', 'biblioteca-favoritos'],
    promptKinds: [],
    subTypes: ['catalog_curator'],
  },
  {
    slot: 20,
    id: 'finops-sentinel',
    code: 'Aurelius',
    displayName: 'Aurelius · FinOps, Telemetria de Custos & API White-Label',
    layer: 'admin_ops',
    district: 'core',
    accentColor: '#FDE68A',
    avatarFile: 'agent-36.jpg',
    specialtyTags: ['finops_telemetry', 'cost_savings_brl', 'public_api_v1'],
    defaultSkills: ['finops-ledger-analyst'],
    promptKinds: [],
    subTypes: ['finops_sentinel'],
  },
] as const;

const AGENT_BY_ID = new Map<string, SpecialistAgentDefinition>(
  SPECIALIST_AGENTS_REGISTRY.map((a) => [a.id, a])
);

export function resolveSpecialistById(id: string): SpecialistAgentDefinition {
  return AGENT_BY_ID.get(id) || SPECIALIST_AGENTS_REGISTRY[0];
}

function toIdentityRef(
  agent: SpecialistAgentDefinition,
  specialtyTag: string,
  subType: EdgeTaskSubType,
  promptKind?: UniversalPromptKind
): SpecialistIdentityRef {
  return {
    specialistId: agent.id,
    specialistCode: agent.code,
    specialistDisplayName: agent.displayName,
    specialistLayer: agent.layer,
    specialtyTag,
    subType,
    ...(promptKind ? { promptKind } : {}),
    accentColor: agent.accentColor,
    avatarFile: agent.avatarFile,
  };
}

/**
 * Mapeia deterministicamente qualquer micro-trabalho do DAG (`MicrojobStepCode` + `subjobRole` + `kind` + `mode`)
 * para 1 Agente Especialista Nomeado (equiparação 1:1 agente ↔ micro-tarefa atômica).
 */
export function resolveSpecialistForMicrojob(params: {
  stepCode: MicrojobStepCode;
  subjobRole?: 'bgm' | 'temp_model' | string;
  kind?: string;
  mode?: string;
}): SpecialistIdentityRef {
  const { stepCode, subjobRole, kind, mode } = params;
  const normKind = String(kind || '').toLowerCase();
  const normMode = String(mode || '').toLowerCase();

  if (normMode === 'reused_bundle' || normKind === 'reused_bundle') {
    return toIdentityRef(resolveSpecialistById('catalog-curator'), 'reused_bundle', 'catalog_curator');
  }

  switch (stepCode) {
    case 'step_1_init':
      return toIdentityRef(resolveSpecialistById('vturbo-core'), 'step1_manifest', 'orchestrator');
    case 'step_2_tts':
      return toIdentityRef(resolveSpecialistById('script-director'), 'narration_tts', 'script_director', 'narration_expand');
    case 'step_3_temp_model':
      if (subjobRole === 'bgm') {
        return toIdentityRef(resolveSpecialistById('sound-designer'), 'bgm', 'sound_designer', 'bgm_selection');
      }
      if (subjobRole === 'temp_scene') {
        return toIdentityRef(resolveSpecialistById('temp-builder'), 'temp_scene_effect', 'temp_builder', 'temporary_model_audio');
      }
      return toIdentityRef(resolveSpecialistById('temp-builder'), 'temp_model_assemble', 'temp_builder', 'temporary_model_audio');
    case 'step_4_checkpoint_1':
      return toIdentityRef(resolveSpecialistById('system-qa'), 'checkpoint_audio', 'system_qa');
    case 'step_5_assets':
      return toIdentityRef(resolveSpecialistById('noble-curator'), 'noble_plan', 'noble_curator', 'noble_assets');
    case 'step_6_enrich':
      return toIdentityRef(resolveSpecialistById('vturbo-core'), 'scene_fanout', 'orchestrator');
    case 'step_6_enrich_scene':
      return toIdentityRef(resolveSpecialistById('scene-enricher'), 'scene_enrich', 'scene_enricher', 'scene_enrichment');
    case 'step_5_asset_item':
    case 'step_6_specialist': {
      if (normKind === 'environment') {
        return toIdentityRef(resolveSpecialistById('world-code'), 'environment', 'world_code', 'world_create_edit');
      }
      if (normKind === 'character') {
        return toIdentityRef(resolveSpecialistById('character-code'), 'character', 'character_code', 'character_create_edit');
      }
      if (normKind === 'object') {
        return toIdentityRef(resolveSpecialistById('object-code'), 'object', 'object_code', 'object_create_edit');
      }
      if (normKind === 'video') {
        return toIdentityRef(resolveSpecialistById('vfx-gsap'), 'video', 'video_code', 'video_generation_envelope');
      }
      return toIdentityRef(
        resolveSpecialistById('noble-curator'),
        normKind === 'overlay' ? 'overlay' : 'image',
        'image_code',
        'image_generation_envelope'
      );
    }
    case 'step_7_validate':
    case 'step_7_validate_scene':
      return toIdentityRef(resolveSpecialistById('system-qa'), 'validate_scene', 'system_qa');
    case 'step_8_render':
      return toIdentityRef(resolveSpecialistById('vturbo-core'), 'render_fanout', 'orchestrator');
    case 'step_8_render_scene':
      return toIdentityRef(resolveSpecialistById('vfx-gsap'), 'render_block', 'vfx_gsap_code');
    case 'step_9_polish':
      return toIdentityRef(resolveSpecialistById('system-qa'), 'polish_qa', 'system_qa', 'polish_qa');
    case 'step_10_checkpoint_2':
      return toIdentityRef(resolveSpecialistById('timeline-surgeon'), 'checkpoint_preview', 'timeline_surgeon');
    case 'step_11_mix_deliver':
      return toIdentityRef(resolveSpecialistById('vturbo-core'), 'mix_deliver_orchestrator', 'orchestrator', 'worker_job');
    case 'step_11_concat':
      return toIdentityRef(resolveSpecialistById('vfx-gsap'), 'video_concat', 'vfx_gsap_code', 'worker_job');
    case 'step_11_audio_mix':
      return toIdentityRef(resolveSpecialistById('sound-designer'), 'audio_mix_lufs', 'sound_designer', 'worker_job');
    case 'step_11_publish':
      return toIdentityRef(resolveSpecialistById('system-qa'), 'publish_final_mp4', 'system_qa', 'worker_job');
    default:
      return toIdentityRef(resolveSpecialistById('vturbo-core'), 'orchestrator', 'orchestrator');
  }
}
