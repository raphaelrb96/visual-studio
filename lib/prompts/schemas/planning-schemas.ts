/**
 * JSON Schemas formais (Draft-07 sem $ref recursivos) para Structured Outputs (`guided_json` / `xgrammar`)
 * no vLLM (`ai-llm-worker`) e Gemini API.
 */

export type JsonSchemaObject = Record<string, unknown>;

export const CLOUD_ORCHESTRATOR_BLUEPRINT_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    bgmRoute: { type: 'string' },
    captionThemeId: { type: 'string' },
    narrativeFormat: { type: 'string' },
    fullNarration: { type: 'string' },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sceneIndex: { type: 'integer' },
          act: { type: 'string', enum: ['hook', 'tension', 'demo', 'proof', 'climax', 'cta'] },
          effectId: { type: 'string' },
          worldId: { type: 'string' },
          cameraMove: { type: 'string' },
          transitionIn: { type: 'string' },
          transitionDurationSec: { type: 'number' },
          transitionAccentWord: { type: 'string' },
          spoken: { type: 'string' },
        },
        required: ['act', 'effectId', 'spoken'],
      },
    },
  },
  required: ['fullNarration', 'scenes'],
};

export const STAGE1_GENERAL_PLAN_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    idea: { type: 'string' },
    styleId: { type: 'string' },
    modelId: { type: 'string' },
    narrativeFormat: { type: 'string' },
    captionThemeId: { type: 'string' },
    typography: { type: 'string' },
    fullNarration: { type: 'string' },
    briefing: { type: 'object' },
    format: { type: 'object' },
    visual: { type: 'object' },
    narration: { type: 'object' },
    audio: { type: 'object' },
    strategy: { type: 'object' },
    socialPublication: { type: 'object' },
    production: { type: 'object' },
    delivery: { type: 'object' },
    brandAssets: { type: 'array', items: { type: 'string' } },
    plannedGlobalAssets: {
      type: 'object',
      properties: {
        colorPaletteApplied: { type: 'string', enum: ['auto', 'brand', 'style', 'neutral'] },
        reusedAssets: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              assetId: { type: 'string' },
              label: { type: 'string' },
              kind: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['assetId', 'label', 'kind'],
          },
        },
        assets: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              kind: { type: 'string', enum: ['environment', 'character', 'object', 'image', 'video', 'overlay'] },
              prompt: { type: 'string' },
            },
            required: ['label', 'kind', 'prompt'],
          },
        },
      },
      required: ['colorPaletteApplied', 'assets'],
    },
  },
  required: ['title', 'idea', 'styleId', 'fullNarration', 'plannedGlobalAssets'],
};

export const NARRATION_EXPAND_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    fullNarration: { type: 'string' },
  },
  required: ['fullNarration'],
};

export const NARRATION_CONTINUATION_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    continuation: { type: 'string' },
  },
  required: ['continuation'],
};

export const STAGE2_SCENES_BATCH_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          order: { type: 'integer' },
          title: { type: 'string' },
          act: { type: 'string', enum: ['hook', 'tension', 'demo', 'proof', 'climax', 'cta'] },
          sceneSpeed: { type: 'string', enum: ['normal', 'fast', 'slow'] },
          effectId: { type: 'string' },
          worldId: { type: 'string' },
          characterIds: { type: 'array', items: { type: 'string' } },
          propIds: { type: 'array', items: { type: 'string' } },
          sfxRoles: { type: 'array', items: { type: 'string' } },
          cameraMove: { type: 'string' },
          transitionIn: { type: 'string' },
          spoken: { type: 'string' },
          onScreenText: { type: 'string' },
          visualIntent: { type: 'string' },
          enrichmentPlan: {
            type: 'object',
            properties: {
              variablesOverride: {
                type: 'object',
                properties: {
                  headline: { type: 'string' },
                  subtitle: { type: 'string' },
                  badge: { type: 'string' },
                },
                required: ['headline'],
              },
              mediaBindings: {
                type: 'object',
                properties: {
                  bg: {
                    type: 'object',
                    properties: {
                      type: { type: 'string', enum: ['image', 'video', 'environment'] },
                      source: { type: 'string', enum: ['generate', 'library'] },
                      prompt: { type: 'string' },
                    },
                    required: ['type', 'source', 'prompt'],
                  },
                  hero: {
                    type: 'object',
                    properties: {
                      type: { type: 'string', enum: ['image', 'video', 'object', 'character'] },
                      source: { type: 'string', enum: ['generate', 'library'] },
                      prompt: { type: 'string' },
                    },
                    required: ['type', 'source', 'prompt'],
                  },
                },
                required: ['bg', 'hero'],
              },
              colorContrast: { type: 'object' },
              appliedGlobalAssets: { type: 'array', items: { type: 'string' } },
            },
            required: ['variablesOverride', 'mediaBindings'],
          },
        },
        required: ['order', 'title', 'act', 'effectId', 'spoken', 'onScreenText', 'visualIntent', 'enrichmentPlan'],
      },
    },
  },
  required: ['scenes'],
};

export const STAGE4_ENRICHMENT_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    enriched: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sceneIndex: { type: 'integer' },
          variablesOverride: { type: 'object' },
          slotAssignments: { type: 'object' },
          extendedItems: { type: 'array', items: { type: 'string' } },
          animatedTextLayers: { type: 'array', items: { type: 'object' } },
          proceduralAction: { type: 'string' },
        },
        required: ['sceneIndex', 'variablesOverride', 'slotAssignments'],
      },
    },
  },
  required: ['enriched'],
};

export const GRANULAR_REWRITE_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    variations: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['variations'],
};

export const MICROJOB_BGM_SELECTION_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    bgmAssetId: { type: 'string' },
    bgmMood: { type: 'string' },
  },
  required: ['bgmAssetId', 'bgmMood'],
};

export const MICROJOB_NOBLE_ASSETS_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    colorPaletteApplied: { type: 'string' },
    reusedAssets: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          assetId: { type: 'string' },
          label: { type: 'string' },
          kind: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['assetId', 'label', 'kind'],
      },
    },
    assets: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string' },
          kind: { type: 'string' },
          model: { type: 'string' },
          prompt: { type: 'string' },
        },
        required: ['label', 'kind', 'prompt'],
      },
    },
  },
  required: ['reusedAssets', 'assets'],
};

export const MICROJOB_TEMP_MODEL_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    bgmAssetId: { type: 'string' },
    bgmMood: { type: 'string' },
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          order: { type: 'integer' },
          act: { type: 'string', enum: ['hook', 'tension', 'demo', 'proof', 'climax', 'cta'] },
          headline: { type: 'string' },
          caption: { type: 'string' },
          effectId: { type: 'string' },
          variablesOverride: { type: 'object' },
        },
        required: ['order', 'act', 'effectId'],
      },
    },
  },
  required: ['scenes'],
};

export const MICROJOB_SCENE_ENRICHMENT_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    variablesOverride: { type: 'object' },
    mediaBindings: { type: 'object' },
    colorContrast: {
      type: 'object',
      properties: {
        contrastBoost: { type: 'number' },
        brightness: { type: 'number' },
        overlayOpacity: { type: 'number' },
      },
    },
  },
  required: ['variablesOverride', 'mediaBindings'],
};

export const MICROJOB_POLISH_QA_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    qaPassed: { type: 'boolean' },
    overallScore: { type: 'number' },
    issuesFound: { type: 'array', items: { type: 'string' } },
    polishedScenesPatch: { type: 'array', items: { type: 'object' } },
  },
  required: ['qaPassed', 'overallScore'],
};

export const PLANNING_M1_IDENTITY_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    title: { type: 'string', minLength: 3 },
    idea: { type: 'string', minLength: 10 },
    narrativeFormat: {
      type: 'string',
      enum: ['viral-short', 'micro-vsl', 'storytelling', 'editorial-hook', 'demo-proof', 'lista-rapida', 'documentario'],
    },
    briefing: {
      type: 'object',
      properties: {
        brandOrTopic: { type: 'string', minLength: 2 },
        audience: { type: 'string', minLength: 3 },
        region: { type: 'string', minLength: 2 },
        objective: { type: 'string', minLength: 3 },
        pronunciation: { type: 'string' },
      },
      required: ['brandOrTopic', 'audience', 'region', 'objective'],
    },
    strategy: {
      type: 'object',
      properties: {
        pillar: { type: 'string', minLength: 2 },
        persona: { type: 'string', minLength: 3 },
        funnel_stage: { type: 'string', enum: ['topo', 'meio', 'fundo'] },
        storyboardStrategy: { type: 'string', minLength: 5 },
      },
      required: ['pillar', 'persona', 'funnel_stage', 'storyboardStrategy'],
    },
  },
  required: ['title', 'idea', 'narrativeFormat', 'briefing', 'strategy'],
};

export const PLANNING_M2_NARRATION_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    fullNarration: { type: 'string', minLength: 25 },
    narration: {
      type: 'object',
      properties: {
        voice: { type: 'string', minLength: 2 },
        rate: { type: 'string', enum: ['0.9x', '0.95x', '1.0x', '1.05x', '1.1x'] },
        tone: { type: 'string', minLength: 3 },
      },
      required: ['voice', 'rate', 'tone'],
    },
    briefing: {
      type: 'object',
      properties: {
        mainMessage: { type: 'string', minLength: 8 },
        ctaText: { type: 'string', minLength: 3 },
      },
      required: ['mainMessage', 'ctaText'],
    },
  },
  required: ['fullNarration', 'narration', 'briefing'],
};

export const PLANNING_M3_STYLE_LOOK_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    styleId: { type: 'string', minLength: 2 },
    modelId: { type: ['string', 'null'] },
    captionThemeId: {
      type: 'string',
      enum: [
        'hormozi-pop',
        'vox-editorial',
        'neon-outline',
        'glass-minimal',
        'kinetic-stamp',
        'mono-terminal',
        'cinema-subtitle',
        'comic-burst',
        'editorial-serif',
        'minimal-bar',
      ],
    },
    typography: { type: 'string', minLength: 2 },
    visual: {
      type: 'object',
      properties: {
        primaryColor: { type: 'string', minLength: 4 },
        secondaryColor: { type: 'string', minLength: 4 },
        sceneBg: { type: 'string', minLength: 4 },
      },
      required: ['primaryColor', 'secondaryColor', 'sceneBg'],
    },
  },
  required: ['styleId', 'captionThemeId', 'typography', 'visual'],
};

export const PLANNING_M4_FORMAT_PACING_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    format: {
      type: 'object',
      properties: {
        aspectRatio: { type: 'string', enum: ['9:16', '16:9', '1:1'] },
        platform: { type: 'string', enum: ['reels', 'tiktok', 'shorts', 'youtube', 'linkedin', 'vsl'] },
        fps: { type: 'integer', enum: [24, 30, 60] },
        durationSec: { type: 'integer' },
        sceneDurationSec: { type: 'number' },
        hookStyle: { type: 'string', minLength: 3 },
        cutPacing: { type: 'string', enum: ['rapido', 'medio', 'cinematografico'] },
      },
      required: ['aspectRatio', 'platform', 'fps', 'durationSec', 'sceneDurationSec', 'hookStyle', 'cutPacing'],
    },
  },
  required: ['format'],
};

export const PLANNING_M5_MOTION_VISUAL_RULES_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    format: {
      type: 'object',
      properties: {
        motionIntensity: { type: 'string', enum: ['Sutil', 'Média', 'Alta'] },
        transitions: { type: 'array', items: { type: 'string' } },
        syncSubtitles: { type: 'boolean' },
        endCard: { type: 'boolean' },
      },
      required: ['motionIntensity', 'transitions', 'syncSubtitles', 'endCard'],
    },
    visual: {
      type: 'object',
      properties: {
        imageType: { type: 'string', minLength: 3 },
        heroAction: { type: 'string', minLength: 3 },
        allowPolymorphicCreativeSlots: { type: 'boolean' },
      },
      required: ['imageType', 'heroAction', 'allowPolymorphicCreativeSlots'],
    },
  },
  required: ['format', 'visual'],
};

export const PLANNING_M6_AUDIO_DESIGN_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    audio: {
      type: 'object',
      properties: {
        includeBgm: { type: 'boolean' },
        bgmType: { type: 'string' },
        bgmStyle: { type: 'string' },
        bgmRoute: { type: ['string', 'null'] },
        sfxLevel: { type: 'string', enum: ['Sutil', 'Equilibrado', 'Impactante'] },
        bgmDucking: {
          type: 'string',
          enum: ['-10 dB durante a fala', '-12 dB durante a fala', '-14 dB durante a fala', '-16 dB durante a fala'],
        },
      },
      required: ['includeBgm', 'sfxLevel', 'bgmDucking'],
    },
  },
  required: ['audio'],
};

export const PLANNING_M7_GLOBAL_ASSETS_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    plannedGlobalAssets: {
      type: 'object',
      properties: {
        colorPaletteApplied: { type: 'string', enum: ['auto', 'brand', 'style', 'neutral'] },
        reusedAssets: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              assetId: { type: 'string' },
              label: { type: 'string' },
              kind: { type: 'string' },
              reason: { type: 'string' },
            },
            required: ['assetId', 'label', 'kind'],
          },
        },
        assets: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string', minLength: 2 },
              kind: { type: 'string', enum: ['environment', 'character', 'object', 'image', 'overlay', 'video'] },
              model: { type: 'string' },
              prompt: { type: 'string', minLength: 25 },
            },
            required: ['label', 'kind', 'prompt'],
          },
        },
      },
      required: ['colorPaletteApplied', 'reusedAssets', 'assets'],
    },
    brandAssets: { type: 'array', items: { type: 'string' } },
    visual: {
      type: 'object',
      properties: {
        heroCharacterId: { type: ['string', 'null'] },
        heroEnvironmentId: { type: ['string', 'null'] },
      },
      required: ['heroCharacterId', 'heroEnvironmentId'],
    },
  },
  required: ['plannedGlobalAssets', 'brandAssets', 'visual'],
};

export const PLANNING_M8_SOCIAL_DELIVERY_QA_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    socialPublication: {
      type: 'object',
      properties: {
        titleSuggestions: { type: 'array', items: { type: 'string', minLength: 3 }, minItems: 3, maxItems: 3 },
        shortDescriptionSuggestions: { type: 'array', items: { type: 'string', minLength: 10 }, minItems: 3, maxItems: 3 },
        longDescriptionSuggestions: { type: 'array', items: { type: 'string', minLength: 25 }, minItems: 3, maxItems: 3 },
        hashtags: { type: 'array', items: { type: 'string' } },
      },
      required: ['titleSuggestions', 'shortDescriptionSuggestions', 'longDescriptionSuggestions', 'hashtags'],
    },
    production: {
      type: 'object',
      properties: {
        renderEngine: { type: 'string', minLength: 3 },
        visualQa: { type: 'boolean' },
        extraNotes: { type: 'string' },
      },
      required: ['renderEngine', 'visualQa', 'extraNotes'],
    },
    delivery: {
      type: 'object',
      properties: {
        priority: { type: 'string', enum: ['high', 'medium', 'low'] },
        outputFilename: { type: 'string', minLength: 3 },
        scheduledFor: { type: 'string' },
      },
      required: ['priority', 'outputFilename'],
    },
  },
  required: ['socialPublication', 'production', 'delivery'],
};

export const MICROJOB_TEMP_SCENE_EFFECT_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    order: { type: 'integer' },
    act: { type: 'string', enum: ['hook', 'tension', 'demo', 'proof', 'climax', 'cta'] },
    effectId: { type: 'string', minLength: 2 },
    headline: { type: 'string', minLength: 2 },
    caption: { type: 'string' },
    variablesOverride: { type: 'object' },
  },
  required: ['order', 'act', 'effectId', 'headline'],
};

export const GUIDED_JSON_SCHEMAS = {
  planning_general: STAGE1_GENERAL_PLAN_JSON_SCHEMA,
  planning_m1_identity: PLANNING_M1_IDENTITY_JSON_SCHEMA,
  planning_m2_narration: PLANNING_M2_NARRATION_JSON_SCHEMA,
  planning_m3_style_look: PLANNING_M3_STYLE_LOOK_JSON_SCHEMA,
  planning_m4_format_pacing: PLANNING_M4_FORMAT_PACING_JSON_SCHEMA,
  planning_m5_motion_visual_rules: PLANNING_M5_MOTION_VISUAL_RULES_JSON_SCHEMA,
  planning_m6_audio_design: PLANNING_M6_AUDIO_DESIGN_JSON_SCHEMA,
  planning_m7_global_assets: PLANNING_M7_GLOBAL_ASSETS_JSON_SCHEMA,
  planning_m8_social_delivery_qa: PLANNING_M8_SOCIAL_DELIVERY_QA_JSON_SCHEMA,
  microjob_temp_scene_effect: MICROJOB_TEMP_SCENE_EFFECT_JSON_SCHEMA,
  cloud_orchestrator_blueprint: CLOUD_ORCHESTRATOR_BLUEPRINT_JSON_SCHEMA,
  narration_expand: NARRATION_EXPAND_JSON_SCHEMA,
  narration_continuation: NARRATION_CONTINUATION_JSON_SCHEMA,
  planning_scenes_batch: STAGE2_SCENES_BATCH_JSON_SCHEMA,
  stage4_enrichment: STAGE4_ENRICHMENT_JSON_SCHEMA,
  granular_rewrite: GRANULAR_REWRITE_JSON_SCHEMA,
  microjob_bgm_selection: MICROJOB_BGM_SELECTION_JSON_SCHEMA,
  microjob_noble_assets: MICROJOB_NOBLE_ASSETS_JSON_SCHEMA,
  microjob_temp_model: MICROJOB_TEMP_MODEL_JSON_SCHEMA,
  microjob_scene_enrichment: MICROJOB_SCENE_ENRICHMENT_JSON_SCHEMA,
  microjob_polish_qa: MICROJOB_POLISH_QA_JSON_SCHEMA,
} as const;

export function getGuidedJsonSchema(name: keyof typeof GUIDED_JSON_SCHEMAS): JsonSchemaObject {
  return GUIDED_JSON_SCHEMAS[name];
}
