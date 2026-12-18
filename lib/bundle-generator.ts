import {
  AspectRatio,
  AudioDirectorPlan,
  BrandVariables,
  LookDevFx,
  MotionSpec,
  ProductionBundle,
  SceneGraphLogic,
  SceneNode,
  secToFrame,
} from '@/types/pipeline-contracts';
import { GenerativeMotionProject } from '@/types/generative-motion';
import { ScriptScene, VideoProject } from '@/types/studio';

const RESOLUTION_MAP: Record<AspectRatio, { width: number; height: number }> = {
  '9:16': { width: 1080, height: 1920 },
  '16:9': { width: 1920, height: 1080 },
  '1:1': { width: 1080, height: 1080 },
};

/**
 * Converte um VideoProject (formato atual da UI/DB) em um ProductionBundle determinístico
 * pronto para ser exportado ou consumido pelo Motor de Renderização.
 */
export function buildProductionBundleFromProject(
  project: VideoProject,
  fps = 30
): ProductionBundle {
  const aspectRatio: AspectRatio = project.aspectRatio || '9:16';
  const resolution = RESOLUTION_MAP[aspectRatio] ?? RESOLUTION_MAP['9:16'];

  let cursorFrame = 0;
  const scenes: SceneNode[] = (project.scenes || []).map((scene: ScriptScene, idx: number) => {
    const durationFrames = Math.max(90, secToFrame(scene.durationSec || 3, fps));
    const startFrame = cursorFrame;
    const endFrame = startFrame + durationFrames;
    cursorFrame = endFrame;

    const zLayers: SceneNode['z_layers'] = [
      { layer: 'L0', type: 'solid', token: 'surface.primary' },
      {
        layer: 'L1',
        type: 'kinetic_text',
        var: scene.text,
        props: {
          captionThemeId:
            (scene.componentProps?.captionThemeId as string | undefined) || 'hormozi-pop',
          animatedTextLayers: scene.componentProps?.animatedTextLayers,
          worldId: scene.componentProps?.worldId,
          characterBindings: scene.componentProps?.characterBindings,
          propBindings: scene.componentProps?.propBindings,
        },
      },
    ];

    if (scene.brollImageUrl || scene.brollVideoUrl) {
      zLayers.push({
        layer: 'L2',
        type: 'broll',
        props: {
          imageUrl: scene.brollImageUrl,
          videoUrl: scene.brollVideoUrl,
        },
      });
    }

    return {
      id: scene.id || `scene_${idx}`,
      start_frame: startFrame,
      end_frame: endFrame,
      transition_overlap_frames: 8,
      z_layers: zLayers,
    };
  });

  const variables: BrandVariables = {
    hook_headline: project.scenes?.[0]?.text || project.title || 'Título do Vídeo',
  };

  const logic: SceneGraphLogic = {
    fps,
    scenes,
  };

  const motion: MotionSpec = {
    presets: {
      hero_enter: { type: 'spring', mass: 1, stiffness: 220, damping: 18 },
      text_slide: { type: 'cubic-bezier', points: [0.16, 1, 0.3, 1], duration_frames: 18 },
    },
    beat_triggers: [],
  };

  const fx: LookDevFx = {
    film_grain: { enabled: true, opacity: 0.08, blend_mode: 'overlay' },
    vignette: { intensity: 0.25, softness: 0.6 },
  };

  const audio: AudioDirectorPlan = {
    tts_script: project.fullNarration || project.scenes?.map((s) => s.text).join(' [pause:250ms] ') || '',
    sfx_events: [],
    bgm_ducking_db: -12,
  };

  return {
    meta: {
      project_id: project.id,
      fps,
      aspect_ratio: aspectRatio,
      resolution,
      style_id: project.videoType || 'editorial-vox',
      preset_id: project.presetId,
    },
    assets: [],
    variables,
    logic,
    motion,
    fx,
    audio,
  };
}

/**
 * Converte um GenerativeMotionProject (estúdio V2/V3 em app/(dashboard)/create)
 * em um ProductionBundle determinístico para o Motor de Renderização.
 */
export function buildProductionBundleFromGenerativeProject(
  project: GenerativeMotionProject
): ProductionBundle {
  const fps = project.fps || 30;
  const aspectRatio: AspectRatio = project.aspectRatio || '9:16';
  const resolution = RESOLUTION_MAP[aspectRatio] ?? RESOLUTION_MAP['9:16'];

  const scenes: SceneNode[] = (project.scenes || []).map((scene, idx) => {
    const startFrame = secToFrame(scene.startSec ?? 0, fps);
    const durationFrames = Math.max(90, secToFrame(scene.durationSec || 3, fps));
    const endFrame = startFrame + durationFrames;

    const sceneClips = (project.clips || []).filter(
      (c) => c.startSec >= scene.startSec - 0.1 && c.startSec < scene.startSec + scene.durationSec
    );

    const zLayers: SceneNode['z_layers'] = [
      { layer: 'L0', type: 'solid', token: 'surface.primary' },
      { layer: 'L1', type: 'kinetic_text', var: scene.narrationText || scene.title },
    ];

    for (const clip of sceneClips) {
      if (clip.kind === 'broll-backdrop' && (clip.codePayload?.mediaConfig?.imageUrl || clip.codePayload?.mediaConfig?.videoUrl)) {
        zLayers.push({
          layer: 'L2',
          type: 'broll',
          props: {
            imageUrl: clip.codePayload.mediaConfig.imageUrl,
            videoUrl: clip.codePayload.mediaConfig.videoUrl,
          },
        });
      }
    }

    return {
      id: scene.id || `scene_${idx}`,
      start_frame: startFrame,
      end_frame: endFrame,
      transition_overlap_frames: 8,
      z_layers: zLayers,
    };
  });

  const variables: BrandVariables = {
    hook_headline: project.scenes?.[0]?.title || project.title || 'Título do Vídeo',
  };

  return {
    meta: {
      project_id: project.id,
      fps,
      aspect_ratio: aspectRatio,
      resolution,
      style_id: project.styleId || 'editorial-vox',
    },
    assets: [],
    variables,
    tokens: {
      surface: { primary: project.primaryBrandColor || '#050405' },
      accent: { hero: project.secondaryBrandColor || '#D81215' },
    },
    logic: { fps, scenes },
    motion: {
      presets: {
        hero_enter: { type: 'spring', mass: 1, stiffness: 220, damping: 18 },
        text_slide: { type: 'cubic-bezier', points: [0.16, 1, 0.3, 1], duration_frames: 18 },
      },
      beat_triggers: [],
    },
    fx: {
      film_grain: { enabled: true, opacity: 0.08, blend_mode: 'overlay' },
      vignette: { intensity: 0.25, softness: 0.6 },
    },
    audio: {
      tts_script: project.scenes?.map((s) => s.narrationText).join(' [pause:250ms] ') || '',
      sfx_events: [],
      bgm_ducking_db: -12,
    },
  };
}

/**
 * Valida regras determinísticas básicas do ProductionBundle antes da exportação.
 */
export function validateProductionBundle(bundle: ProductionBundle): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!bundle.meta?.fps || bundle.meta.fps <= 0) {
    errors.push('meta.fps deve ser maior que 0.');
  }

  if (!bundle.logic?.scenes?.length) {
    errors.push('logic.scenes deve conter ao menos uma cena.');
  } else {
    for (const scene of bundle.logic.scenes) {
      if (scene.end_frame <= scene.start_frame) {
        errors.push(`Cena "${scene.id}" possui end_frame <= start_frame.`);
      }
      if (!scene.z_layers?.length) {
        errors.push(`Cena "${scene.id}" não possui z_layers definidos.`);
      }
    }
  }

  if (bundle.fx?.film_grain && bundle.fx.film_grain.opacity > 0.15) {
    errors.push('fx.film_grain.opacity não pode ultrapassar 0.15.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
