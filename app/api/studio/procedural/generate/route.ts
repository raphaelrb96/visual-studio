import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import type { AnimatedTextPresetRecord } from '@/lib/animated-text';
import type {
  CharacterBlueprint,
  EnvironmentBlueprint,
  ProceduralObjectBlueprint,
} from '@/lib/procedural-world';

type AssetType = 'animated-text' | 'world' | 'object' | 'character';

const COLLECTION_BY_TYPE: Record<AssetType, string> = {
  'animated-text': 'animated_texts',
  world: 'procedural_worlds',
  object: 'procedural_objects',
  character: 'procedural_characters',
};

function buildPromptForType(assetType: AssetType, userPrompt: string, base?: unknown): string {
  const baseBlock = base ? `\nBASE PARA PERSONALIZAR:\n${JSON.stringify(base, null, 2)}` : '';

  if (assetType === 'character') {
    return `Você é o Character Designer do Visual Studio v7.0.
Crie ou personalize um CharacterBlueprint em JSON puro a partir do pedido: "${userPrompt}".${baseBlock}

REGRA v7.0: Personagens PRESERVAM CORES PRÓPRIAS naturais (pele, roupa, cabelo autênticos — NUNCA use paleta genérica cinza).

VALORES PERMITIDOS:
- archetype: "narrator-pro" | "robot-ai-assistant" | "cartoon-creator" | "detective-noir" | "astronaut-explorer" | "teacher-mentor" | "cyber-hacker" | "minimal-mascot"
- renderMode: "2d-vector-rig" | "3d-procedural-rig" | "3d-avatar-gltf" | "3d-vrm-avatar" | "ultrarealistic-photo-rig" | "ultrarealistic-video-avatar"
- realismTier: "flat-2d" | "cartoon" | "stylized-3d" | "ultrarealistic"
- motionBehavior: "animated" | "static"
- defaultAction: "idle-breathe" | "walk-cycle" | "run-cycle" | "talk-gesture" | "wave-hand" | "point-to-target" | "sit-typing" | "jump-celebrate" | "think-chin" | "present-board"
- expression: "neutral" | "happy" | "excited" | "focused" | "surprised" | "serious"
- accessory: "none" | "glasses" | "headphones" | "hat" | "cape" | "microphone"

Retorne APENAS JSON:
{
  "name": "Nome PT-BR",
  "category": "Personalizado IA",
  "description": "Descrição curta PT-BR",
  "tags": ["ia"],
  "archetype": "robot-ai-assistant",
  "renderMode": "3d-procedural-rig",
  "realismTier": "stylized-3d",
  "motionBehavior": "animated",
  "defaultAction": "talk-gesture",
  "primaryColor": "#2E3A4D",
  "accentColor": "#D97B48",
  "skinColor": "#ECC09E",
  "hairColor": "#241B17",
  "accessory": "glasses",
  "expression": "happy",
  "aiPrompt": "Prompt fotográfico em inglês caso o usuário queira gerar versão ultra-realista"
}`;
  }

  if (assetType === 'world') {
    return `Você é o Environment Artist do Visual Studio v7.0.
Crie ou personalize um EnvironmentBlueprint em JSON puro a partir do pedido: "${userPrompt}".${baseBlock}

REGRA v7.0: Mundos & Ambientes PRESERVAM CORES PRÓPRIAS naturais (céu, vegetação, cidade, deserto, espaço autênticos).
Se renderMode for "3d-procedural", você pode incluir "hdriUrl" da Poly Haven CC0 (ex.: https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/alps_field_1k.hdr, shanghai_bund_1k.hdr, goegap_1k.hdr, neon_photostudio_1k.hdr, poly_haven_studio_1k.hdr).

VALORES PERMITIDOS:
- preset: "studio-editorial" | "night-city-parallax" | "cartoon-forest" | "deep-space-nebula" | "documentary-desert" | "cyber-grid-lab" | "modern-office" | "podcast-stage" | "noir-rain-alley" | "low-poly-mountains"
- mode: "2d" | "3d"
- renderMode: "2d-parallax" | "3d-procedural" | "ultrarealistic-photo-2.5d" | "ultrarealistic-video-bg" | "fictional-stylized"
- realismTier: "flat-2d" | "cartoon" | "stylized-3d" | "fictional" | "ultrarealistic"
- motionBehavior: "animated" | "static"
- cameraMove: "static" | "dolly-in" | "dolly-out" | "orbit" | "tracking-shot" | "crane-up" | "pan-parallax"
- particleKind: "none" | "stars" | "dust" | "rain" | "snow" | "sparks"

Retorne APENAS JSON:
{
  "name": "Nome PT-BR",
  "category": "Personalizado IA",
  "description": "Descrição curta PT-BR",
  "tags": ["ia"],
  "preset": "low-poly-mountains",
  "mode": "3d",
  "renderMode": "3d-procedural",
  "realismTier": "stylized-3d",
  "motionBehavior": "animated",
  "hdriUrl": "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/alps_field_1k.hdr",
  "bgColor": "#1A2332",
  "skyTopColor": "#1E3A5F",
  "skyBottomColor": "#7B9EBC",
  "horizonColor": "#C4D6E5",
  "accentColor": "#E5B278",
  "fogColor": "#637E96",
  "fogDensity": 0.032,
  "cameraMove": "orbit",
  "particleKind": "dust",
  "aiPrompt": "Prompt cinematográfico em inglês caso seja ultra-realista"
}`;
  }

  if (assetType === 'object') {
    return `Você é o Prop & 3D Artist do Visual Studio v6.1.
Crie ou personalize um ProceduralObjectBlueprint em JSON puro a partir do pedido: "${userPrompt}".${baseBlock}

VALORES PERMITIDOS:
- kind: "prop-laptop" | "prop-rocket" | "prop-microphone" | "prop-book" | "prop-cinema-camera" | "prop-planet-rings" | "prop-smartphone" | "prop-chart-card" | "prop-trophy" | "prop-gear-system" | "prop-spaceship" | "prop-studio-desk" | "prop-geometric-totem" | "prop-megaphone"
- renderMode: "2d-vector" | "3d-procedural" | "3d-model-gltf" | "ultrarealistic-cutout"
- realismTier: "flat-2d" | "cartoon" | "stylized-3d" | "ultrarealistic"
- complexity: "simple" | "complex"
- motionBehavior: "animated" | "static"
- motionPreset: "none" | "float" | "spin-3d" | "orbit-pulse" | "bounce-pop" | "draw-stroke" | "pendulum"

Retorne APENAS JSON:
{
  "name": "Nome PT-BR",
  "label": "Rótulo curto",
  "category": "Personalizado IA",
  "description": "Descrição curta PT-BR",
  "tags": ["ia"],
  "kind": "prop-cinema-camera",
  "renderMode": "3d-procedural",
  "realismTier": "stylized-3d",
  "complexity": "complex",
  "motionBehavior": "animated",
  "motionPreset": "float",
  "primaryColor": "#52525B",
  "accentColor": "#E4E4E7",
  "surfaceColor": "#18181B",
  "scale": 1,
  "aiPrompt": "Prompt em inglês para cutout PNG ultra-realista"
}`;
  }

  // animated-text
  return `Você é o Motion Typography Director do Visual Studio v6.1.
Crie ou personalize um AnimatedTextPresetRecord em JSON puro a partir do pedido: "${userPrompt}".${baseBlock}

VALORES PERMITIDOS:
- layer.kind: "caption" | "headline" | "description" | "text" | "topic" | "code-block" | "checklist-block"
- layer.themeId: "hormozi-pop" | "vox-editorial" | "neon-outline" | "glass-minimal" | "kinetic-stamp" | "mono-terminal" | "cinema-subtitle" | "comic-burst" | "editorial-serif" | "minimal-bar"
- layer.animation.enterFx: "pop-spring" | "slide-up" | "slide-left" | "slide-right" | "blur-in" | "typewriter" | "stamp-hit" | "clip-reveal" | "word-cascade"
- layer.animation.emphasisFx: "none" | "karaoke-fill" | "word-pop" | "pulse" | "glow-sweep" | "line-highlight"
- layer.animation.exitFx: "fade-out" | "slide-down" | "shrink" | "blur-out"
- layer.sync.mode: "speech-word" | "speech-phrase" | "sfx-cue" | "fixed"

Retorne APENAS JSON:
{
  "name": "Nome PT-BR",
  "category": "Personalizado IA",
  "description": "Descrição curta PT-BR",
  "tags": ["ia"],
  "defaultDurationSec": 4.5,
  "suggestedSfxAssetId": "assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg",
  "layer": {
    "id": "custom-layer",
    "kind": "headline",
    "badge": "DESTAQUE",
    "text": "Texto de exemplo curto e forte",
    "position": { "anchor": "center", "yPct": 50, "maxWidthPx": 316, "align": "center" },
    "timing": { "startSec": 0.15, "endSec": 4.3 },
    "animation": { "enterFx": "pop-spring", "emphasisFx": "word-pop", "exitFx": "fade-out" },
    "sync": { "mode": "sfx-cue" },
    "themeId": "hormozi-pop",
    "fontSizePx": 22
  }
}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      assetType?: AssetType;
      prompt?: string;
      baseBlueprint?: Record<string, unknown>;
      saveToFirestore?: boolean;
    };

    const assetType = body.assetType;
    const prompt = String(body.prompt || '').trim();
    if (!assetType || !COLLECTION_BY_TYPE[assetType] || !prompt) {
      return NextResponse.json(
        { ok: false, error: 'Informe assetType válido e prompt.' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    let generated: Record<string, unknown>;

    if (apiKey) {
      const genAI = new GoogleGenerativeAI(apiKey);
      const model = genAI.getGenerativeModel({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.7,
        },
      });
      const res = await model.generateContent(
        buildPromptForType(assetType, prompt, body.baseBlueprint)
      );
      generated = JSON.parse(res.response.text().trim()) as Record<string, unknown>;
    } else {
      // Fallback determinístico inteligente se sem GEMINI_API_KEY
      const lower = prompt.toLowerCase();
      if (assetType === 'character') {
        const ch: CharacterBlueprint = {
          id: `char-ai-${Date.now()}`,
          name: prompt.slice(0, 36),
          category: 'Personalizado IA',
          description: `Personagem gerado a partir de: ${prompt}`,
          tags: ['ia', 'custom'],
          archetype: lower.includes('rob')
            ? 'robot-ai-assistant'
            : lower.includes('detet') || lower.includes('noir')
              ? 'detective-noir'
              : lower.includes('astro')
                ? 'astronaut-explorer'
                : lower.includes('prof') || lower.includes('mentor')
                  ? 'teacher-mentor'
                  : 'cartoon-creator',
          renderMode: lower.includes('ultra') || lower.includes('real')
            ? 'ultrarealistic-photo-rig'
            : lower.includes('3d')
              ? '3d-procedural-rig'
              : '2d-vector-rig',
          realismTier: lower.includes('ultra') ? 'ultrarealistic' : lower.includes('3d') ? 'stylized-3d' : 'flat-2d',
          motionBehavior: lower.includes('est') ? 'static' : 'animated',
          defaultAction: lower.includes('and') ? 'walk-cycle' : lower.includes('apont') ? 'point-to-target' : 'talk-gesture',
          accessory: lower.includes('ocul') || lower.includes('ócul') ? 'glasses' : lower.includes('fone') ? 'headphones' : 'none',
          expression: 'happy',
          primaryColor: '#52525B',
          accentColor: '#E4E4E7',
          skinColor: '#D4D4D8',
        };
        generated = ch as unknown as Record<string, unknown>;
      } else if (assetType === 'world') {
        const w: EnvironmentBlueprint = {
          id: `world-ai-${Date.now()}`,
          name: prompt.slice(0, 36),
          category: 'Personalizado IA',
          description: `Ambiente gerado a partir de: ${prompt}`,
          tags: ['ia', 'custom'],
          preset: lower.includes('cidad')
            ? 'night-city-parallax'
            : lower.includes('flor')
              ? 'cartoon-forest'
              : lower.includes('espa')
                ? 'deep-space-nebula'
                : lower.includes('deser')
                  ? 'documentary-desert'
                  : 'low-poly-mountains',
          mode: lower.includes('2d') ? '2d' : '3d',
          renderMode: lower.includes('ultra') || lower.includes('real')
            ? 'ultrarealistic-photo-2.5d'
            : lower.includes('2d')
              ? '2d-parallax'
              : '3d-procedural',
          motionBehavior: 'animated',
          cameraMove: 'orbit',
          particleKind: lower.includes('chuv') ? 'rain' : lower.includes('estr') ? 'stars' : 'dust',
          fogDensity: 0.055,
        };
        generated = w as unknown as Record<string, unknown>;
      } else if (assetType === 'object') {
        const o: ProceduralObjectBlueprint = {
          id: `obj-ai-${Date.now()}`,
          name: prompt.slice(0, 36),
          label: prompt.slice(0, 20),
          category: 'Personalizado IA',
          description: `Objeto gerado a partir de: ${prompt}`,
          tags: ['ia', 'custom'],
          kind: lower.includes('foguet')
            ? 'prop-rocket'
            : lower.includes('cam') || lower.includes('câm')
              ? 'prop-cinema-camera'
              : lower.includes('mic')
                ? 'prop-microphone'
                : lower.includes('plan')
                  ? 'prop-planet-rings'
                  : 'prop-geometric-totem',
          renderMode: lower.includes('ultra')
            ? 'ultrarealistic-cutout'
            : lower.includes('2d')
              ? '2d-vector'
              : '3d-procedural',
          complexity: lower.includes('simpl') ? 'simple' : 'complex',
          motionBehavior: lower.includes('est') ? 'static' : 'animated',
          motionPreset: 'spin-3d',
          primaryColor: '#52525B',
          accentColor: '#E4E4E7',
          surfaceColor: '#18181B',
        };
        generated = o as unknown as Record<string, unknown>;
      } else {
        const t: AnimatedTextPresetRecord = {
          id: `txt-ai-${Date.now()}`,
          name: prompt.slice(0, 36),
          category: 'Personalizado IA',
          description: `Texto animado gerado a partir de: ${prompt}`,
          tags: ['ia', 'custom'],
          defaultDurationSec: 4.5,
          suggestedSfxAssetId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg',
          layer: {
            id: `atl-${Date.now()}`,
            kind: lower.includes('cod') || lower.includes('cód')
              ? 'code-block'
              : lower.includes('check')
                ? 'checklist-block'
                : lower.includes('legend')
                  ? 'caption'
                  : 'headline',
            badge: 'IA STUDIO',
            text: prompt.slice(0, 72),
            position: { anchor: 'center', yPct: 50, maxWidthPx: 316, align: 'center' },
            timing: { startSec: 0.15, endSec: 4.3 },
            animation: { enterFx: 'pop-spring', emphasisFx: 'word-pop', exitFx: 'fade-out' },
            sync: { mode: 'sfx-cue' },
            themeId: 'hormozi-pop',
            fontSizePx: 20,
          },
        };
        generated = t as unknown as Record<string, unknown>;
      }
    }

    const prefix =
      assetType === 'character'
        ? 'char-ai'
        : assetType === 'world'
          ? 'world-ai'
          : assetType === 'object'
            ? 'obj-ai'
            : 'txt-ai';
    const id = `${prefix}-${Date.now()}`;
    const finalAsset = { ...generated, id };

    if (body.saveToFirestore !== false) {
      await adminDb
        .collection(COLLECTION_BY_TYPE[assetType])
        .doc(id)
        .set(
          {
            ...finalAsset,
            schemaVersion: '1.0.0',
            source: 'ai-generated',
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
    }

    return NextResponse.json({
      ok: true,
      id,
      assetType,
      asset: finalAsset,
    });
  } catch (err) {
    console.error('[POST /api/studio/procedural/generate] Erro:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro ao gerar ativo com IA' },
      { status: 500 }
    );
  }
}
