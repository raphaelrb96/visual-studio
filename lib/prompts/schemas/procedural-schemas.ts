import type { JsonSchemaObject } from './planning-schemas';

/**
 * Schemas JSON Estritos (response_format) para geração 100% por código de:
 * - Ambiente Multi-Camada (`world_create_edit`) → `proposedPatch.sceneGraph`
 * - Personagem Modular (`character_create_edit`) → `proposedPatch.modularRig`
 * - Objeto Composto (`object_create_edit`)       → `proposedPatch.compositeSpec`
 */

export const WORLD_SCENE_GRAPH_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  additionalProperties: true,
  required: ['summary', 'proposedPatch'],
  properties: {
    summary: { type: 'string' },
    changedFields: { type: 'array', items: { type: 'string' } },
    proposedPatch: {
      type: 'object',
      additionalProperties: true,
      required: ['name', 'description', 'sceneGraph'],
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        sceneGraph: {
          type: 'object',
          additionalProperties: true,
          required: ['sky', 'parallaxLayers', 'groundPlane', 'lighting', 'atmosphere'],
          properties: {
            sky: {
              type: 'object',
              additionalProperties: true,
              required: ['topColor', 'bottomColor'],
              properties: {
                topColor: { type: 'string' },
                midColor: { type: 'string' },
                bottomColor: { type: 'string' },
                radialGlow: {
                  type: 'object',
                  additionalProperties: true,
                  properties: {
                    x: { type: 'number' },
                    y: { type: 'number' },
                    radius: { type: 'number' },
                    color: { type: 'string' },
                    intensity: { type: 'number' },
                  },
                },
              },
            },
            parallaxLayers: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: true,
                required: ['name', 'depth', 'shapes'],
                properties: {
                  name: { type: 'string' },
                  depth: { type: 'number' },
                  blurPx: { type: 'number' },
                  opacity: { type: 'number' },
                  shapes: {
                    type: 'array',
                    items: {
                      type: 'object',
                      additionalProperties: true,
                      required: ['kind', 'x', 'y', 'w', 'h', 'fill'],
                      properties: {
                        kind: {
                          type: 'string',
                          enum: [
                            'skyline', 'arch', 'column', 'window-grid', 'mountain-ridge',
                            'hills', 'trees', 'studio-desk', 'monitor-wall', 'led-strip',
                            'curtain', 'bookshelf', 'clouds', 'panel', 'beam', 'ring', 'orb', 'spotlight',
                          ],
                        },
                        x: { type: 'number' },
                        y: { type: 'number' },
                        w: { type: 'number' },
                        h: { type: 'number' },
                        fill: { type: 'string' },
                        gradientTo: { type: 'string' },
                        stroke: { type: 'string' },
                        opacity: { type: 'number' },
                        glow: { type: 'number' },
                        rotation: { type: 'number' },
                        materialRole: {
                          type: 'string',
                          enum: ['surface', 'accent', 'emissive', 'glass', 'metal', 'shadow'],
                        },
                      },
                    },
                  },
                },
              },
            },
            groundPlane: {
              type: 'object',
              additionalProperties: true,
              required: ['groundY', 'horizonY', 'floorColor'],
              properties: {
                groundY: { type: 'number' },
                horizonY: { type: 'number' },
                floorColor: { type: 'string' },
                surfaceTexture: { type: 'string' },
                reflectivity: { type: 'number' },
                perspectiveGrid: { type: 'boolean' },
              },
            },
            lighting: {
              type: 'object',
              additionalProperties: true,
              required: ['direction', 'keyColor', 'rimColor', 'ambientIntensity'],
              properties: {
                direction: {
                  type: 'string',
                  enum: ['top-center', 'top-left', 'top-right', 'backlight', 'side-dramatic'],
                },
                keyColor: { type: 'string' },
                rimColor: { type: 'string' },
                ambientIntensity: { type: 'number' },
                volumetricBeams: { type: 'boolean' },
              },
            },
            atmosphere: {
              type: 'object',
              additionalProperties: true,
              properties: {
                fogDensity: { type: 'number' },
                fogColor: { type: 'string' },
                weather: {
                  type: 'string',
                  enum: ['none', 'dust', 'bokeh', 'rain', 'sparks', 'stars', 'fireflies'],
                },
                vignetteStrength: { type: 'number' },
                grainOpacity: { type: 'number' },
              },
            },
          },
        },
      },
    },
  },
};

export const CHARACTER_MODULAR_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  additionalProperties: true,
  required: ['summary', 'proposedPatch'],
  properties: {
    summary: { type: 'string' },
    changedFields: { type: 'array', items: { type: 'string' } },
    proposedPatch: {
      type: 'object',
      additionalProperties: true,
      required: ['name', 'description', 'modularRig'],
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        transparentBackground: { type: 'boolean' },
        defaultAction: { type: 'string' },
        modularRig: {
          type: 'object',
          additionalProperties: true,
          required: ['proportions', 'anatomy', 'outfit'],
          properties: {
            framing: { type: 'string', enum: ['full-body-rig', 'editorial-bust'] },
            proportions: {
              type: 'object',
              additionalProperties: true,
              properties: {
                style: { type: 'string', enum: ['editorial', 'chibi', 'tall-anime', 'stylized'] },
                headScale: { type: 'number' },
                shoulderWidth: { type: 'number' },
                eyeScale: { type: 'number' },
                outlineWeight: { type: 'number' },
              },
            },
            anatomy: {
              type: 'object',
              additionalProperties: true,
              required: ['skinTone', 'faceShape', 'hairStyle', 'hairColor', 'eyeStyle', 'eyeColor', 'expression'],
              properties: {
                skinTone: { type: 'string' },
                faceShape: { type: 'string', enum: ['oval', 'round', 'angular'] },
                hairStyle: {
                  type: 'string',
                  enum: ['short-fade', 'wavy', 'bun', 'spiky', 'bob', 'hood', 'robot-dome', 'animal-ears'],
                },
                hairColor: { type: 'string' },
                eyeStyle: {
                  type: 'string',
                  enum: ['expressive', 'minimal', 'visor', 'glasses', 'cyber-ring'],
                },
                eyeColor: { type: 'string' },
                expression: {
                  type: 'string',
                  enum: ['happy', 'confident', 'focused', 'surprised', 'neutral'],
                },
                beardOrDetail: {
                  type: 'string',
                  enum: ['none', 'stubble', 'beard', 'freckles', 'blush'],
                },
              },
            },
            outfit: {
              type: 'object',
              additionalProperties: true,
              required: ['topKind', 'topColor', 'accentColor', 'accessory'],
              properties: {
                topKind: {
                  type: 'string',
                  enum: ['blazer', 'hoodie', 'tshirt', 'turtleneck', 'cape', 'armor'],
                },
                topColor: { type: 'string' },
                accentColor: { type: 'string' },
                bottomColor: { type: 'string' },
                accessory: {
                  type: 'string',
                  enum: ['none', 'headset', 'glasses', 'tie', 'scarf', 'badge', 'crown'],
                },
              },
            },
          },
        },
      },
    },
  },
};

export const OBJECT_COMPOSITE_JSON_SCHEMA: JsonSchemaObject = {
  type: 'object',
  additionalProperties: true,
  required: ['summary', 'proposedPatch'],
  properties: {
    summary: { type: 'string' },
    changedFields: { type: 'array', items: { type: 'string' } },
    proposedPatch: {
      type: 'object',
      additionalProperties: true,
      required: ['name', 'description', 'compositeSpec'],
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        category: { type: 'string' },
        motionPreset: {
          type: 'string',
          enum: ['none', 'float', 'spin-3d', 'orbit-pulse', 'bounce-pop', 'pendulum'],
        },
        transparentBackground: { type: 'boolean' },
        compositeSpec: {
          type: 'object',
          additionalProperties: true,
          required: ['parts'],
          properties: {
            glowColor: { type: 'string' },
            outlineColor: { type: 'string' },
            parts: {
              type: 'array',
              items: {
                type: 'object',
                additionalProperties: true,
                required: ['shape', 'x', 'y', 'w', 'h', 'fill'],
                properties: {
                  id: { type: 'string' },
                  shape: {
                    type: 'string',
                    enum: [
                      'rounded-rect', 'circle', 'ellipse', 'capsule', 'ring', 'arc',
                      'polygon', 'star', 'bar-chart', 'line-wave', 'screen-frame', 'lens', 'badge',
                    ],
                  },
                  x: { type: 'number' },
                  y: { type: 'number' },
                  w: { type: 'number' },
                  h: { type: 'number' },
                  z: { type: 'number' },
                  rotation: { type: 'number' },
                  rx: { type: 'number' },
                  fill: { type: 'string' },
                  gradientTo: { type: 'string' },
                  stroke: { type: 'string' },
                  strokeWidth: { type: 'number' },
                  opacity: { type: 'number' },
                  material: {
                    type: 'string',
                    enum: ['metal', 'glass', 'matte', 'emissive', 'brand-accent'],
                  },
                  shadow: { type: 'boolean' },
                  animation: {
                    type: 'string',
                    enum: ['none', 'pulse', 'spin', 'float', 'blink'],
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};
