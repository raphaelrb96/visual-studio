/**
 * JSON Schemas formais (Draft-07 sem $ref recursivos) para Structured Outputs (`guided_json` / `xgrammar`)
 * no vLLM (`ai-llm-worker`) e Gemini API.
 */

export type JsonSchemaObject = Record<string, unknown>;

export const CLOUD_ORCHESTRATOR_BLUEPRINT_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  properties: {
    bgmRoute: { anyOf: [{ type: 'string' }, { type: 'null' }] },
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
    modelId: { anyOf: [{ type: 'string' }, { type: 'null' }] },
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
  },
  required: ['title', 'idea', 'styleId', 'fullNarration'],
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
        },
        required: ['order', 'title', 'act', 'effectId', 'spoken', 'onScreenText', 'visualIntent'],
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
      minItems: 1,
      maxItems: 5,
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

export const GUIDED_JSON_SCHEMAS = {
  planning_general: STAGE1_GENERAL_PLAN_JSON_SCHEMA,
  cloud_orchestrator_blueprint: CLOUD_ORCHESTRATOR_BLUEPRINT_JSON_SCHEMA,
  narration_expand: NARRATION_EXPAND_JSON_SCHEMA,
  narration_continuation: NARRATION_CONTINUATION_JSON_SCHEMA,
  planning_scenes_batch: STAGE2_SCENES_BATCH_JSON_SCHEMA,
  stage4_enrichment: STAGE4_ENRICHMENT_JSON_SCHEMA,
  granular_rewrite: GRANULAR_REWRITE_JSON_SCHEMA,
  microjob_bgm_selection: MICROJOB_BGM_SELECTION_JSON_SCHEMA,
  microjob_noble_assets: MICROJOB_NOBLE_ASSETS_JSON_SCHEMA,
} as const;

export function getGuidedJsonSchema(name: keyof typeof GUIDED_JSON_SCHEMAS): JsonSchemaObject {
  return GUIDED_JSON_SCHEMAS[name];
}
