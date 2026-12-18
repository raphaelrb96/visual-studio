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
    return `Você é o Character Designer 2D do Visual Studio v9.0 (100% 2D Editorial + Dual-Color).
Crie ou personalize um CharacterBlueprint em JSON puro a partir do pedido: "${userPrompt}".${baseBlock}

REGRA v9.0 DUAL-COLOR:
- skinColor e hairColor são CORES FIÉIS NATURAIS (pele/cabelo reais que nunca mudam com a marca).
- Roupas, gravata, capa, headset e crachá se adaptam automaticamente à Marca Ativa (use fallback neutro #52525B / #E4E4E7).
- NUNCA use modos 3D (.glb/.vrm/Three.js).

VALORES PERMITIDOS:
- archetype: "narrator-pro" | "executive-host" | "robot-ai-assistant" | "cartoon-creator" | "detective-noir" | "astronaut-explorer" | "teacher-mentor" | "cyber-hacker" | "creative-designer" | "fox-mascot" | "minimal-mascot"
- renderMode: "2d-vector-rig" | "ultrarealistic-photo-rig" | "ultrarealistic-video-avatar"
- framing: "full-body-rig" | "editorial-bust"
- motionBehavior: "animated" | "static"
- defaultAction: "idle-breathe" | "walk-cycle" | "run-cycle" | "talk-gesture" | "wave-hand" | "point-to-target" | "sit-typing" | "jump-celebrate" | "think-chin" | "present-board"
- expression: "neutral" | "happy" | "excited" | "focused" | "surprised" | "serious"
- accessory: "none" | "glasses" | "headphones" | "hat" | "cape" | "microphone"

Retorne APENAS JSON:
{
  "name": "Nome PT-BR",
  "category": "Personalizado IA",
  "description": "Descrição curta PT-BR",
  "tags": ["ia", "2d"],
  "archetype": "narrator-pro",
  "renderMode": "2d-vector-rig",
  "framing": "editorial-bust",
  "motionBehavior": "animated",
  "defaultAction": "talk-gesture",
  "primaryColor": "#52525B",
  "accentColor": "#E4E4E7",
  "skinColor": "#E5B897",
  "hairColor": "#241B17",
  "accessory": "glasses",
  "expression": "happy"
}`;
  }

  if (assetType === 'world') {
    return `Você é o Environment Artist 2D do Visual Studio v9.0 (100% 2D Paralaxe + Dual-Color).
Crie ou personalize um EnvironmentBlueprint em JSON puro a partir do pedido: "${userPrompt}".${baseBlock}

REGRA v9.0 DUAL-COLOR:
- Céu, montanhas, vegetação e arquitetura preservam cores naturais fiéis.
- Telões, placas, LEDs e painéis herdam automaticamente a Marca Ativa + Logomarca oficial.
- mode DEVE ser sempre "2d" (ZERO 3D/WebGL).

VALORES PERMITIDOS:
- preset: "studio-editorial" | "night-city-parallax" | "cartoon-forest" | "deep-space-nebula" | "documentary-desert" | "cyber-grid-lab" | "modern-office" | "podcast-stage" | "noir-rain-alley" | "low-poly-mountains"
- mode: "2d"
- renderMode: "2d-parallax" | "fictional-stylized" | "ultrarealistic-photo-2.5d" | "ultrarealistic-video-bg"
- motionBehavior: "animated" | "static"
- cameraMove: "static" | "dolly-in" | "pan-right" | "pan-left" | "orbit" | "ken-burns"
- particleKind: "none" | "stars" | "dust" | "rain" | "snow" | "bokeh" | "fireflies"

Retorne APENAS JSON:
{
  "name": "Nome PT-BR",
  "category": "Personalizado IA",
  "description": "Descrição curta PT-BR",
  "tags": ["ia", "2d"],
  "preset": "studio-editorial",
  "mode": "2d",
  "renderMode": "2d-parallax",
  "motionBehavior": "animated",
  "cameraMove": "dolly-in",
  "particleKind": "bokeh"
}`;
  }

  if (assetType === 'object') {
    return `Você é o Prop Illustrator 2D do Visual Studio v9.0 (100% 2D Editorial + Dual-Color).
Crie ou personalize um ProceduralObjectBlueprint em JSON puro a partir do pedido: "${userPrompt}".${baseBlock}

VALORES PERMITIDOS:
- kind: "prop-laptop" | "prop-rocket" | "prop-microphone" | "prop-book" | "prop-cinema-camera" | "prop-planet-rings" | "prop-smartphone" | "prop-chart-card" | "prop-trophy" | "prop-gear-system" | "prop-spaceship" | "prop-studio-desk" | "prop-geometric-totem" | "prop-megaphone" | "prop-clapperboard" | "prop-lightbulb" | "prop-checklist" | "prop-pix-card"
- renderMode: "2d-vector" | "ultrarealistic-cutout"
- complexity: "simple" | "complex"
- motionBehavior: "animated" | "static"
- motionPreset: "none" | "float" | "spin-3d" | "orbit-pulse" | "bounce-pop" | "pendulum"

Retorne APENAS JSON:
{
  "name": "Nome PT-BR",
  "label": "Rótulo curto",
  "category": "Personalizado IA",
  "description": "Descrição curta PT-BR",
  "tags": ["ia", "2d"],
  "kind": "prop-chart-card",
  "renderMode": "2d-vector",
  "complexity": "complex",
  "motionBehavior": "animated",
  "motionPreset": "float",
  "primaryColor": "#71717A",
  "accentColor": "#E4E4E7",
  "surfaceColor": "#18181B",
  "scale": 1
}`;
  }

  return `Você é o Motion Typography Director do Visual Studio v9.0.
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
      scope?: 'global' | 'brand';
      brandId?: string | null;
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

    const scope: 'global' | 'brand' =
      body.scope === 'brand' && body.brandId ? 'brand' : 'global';
    const brandId = scope === 'brand' ? body.brandId || null : null;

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
      const lower = prompt.toLowerCase();
      if (assetType === 'character') {
        const ch: CharacterBlueprint = {
          id: `char-ai-${Date.now()}`,
          name: prompt.slice(0, 36),
          category: 'Personalizado IA',
          description: `Personagem 2D gerado a partir de: ${prompt}`,
          tags: ['ia', 'custom', '2d'],
          archetype: lower.includes('rob')
            ? 'robot-ai-assistant'
            : lower.includes('detet') || lower.includes('noir')
              ? 'detective-noir'
              : lower.includes('astro')
                ? 'astronaut-explorer'
                : lower.includes('prof') || lower.includes('mentor')
                  ? 'teacher-mentor'
                  : lower.includes('mulher') || lower.includes('apresentadora') || lower.includes('consultora')
                    ? 'executive-host'
                    : lower.includes('rapos') || lower.includes('mascot')
                      ? 'fox-mascot'
                      : 'narrator-pro',
          renderMode:
            lower.includes('foto') || lower.includes('ultra')
              ? 'ultrarealistic-photo-rig'
              : '2d-vector-rig',
          framing: lower.includes('busto') || lower.includes('close') ? 'editorial-bust' : 'full-body-rig',
          motionBehavior: lower.includes('estát') || lower.includes('estat') ? 'static' : 'animated',
          defaultAction: lower.includes('and')
            ? 'walk-cycle'
            : lower.includes('apont')
              ? 'point-to-target'
              : 'talk-gesture',
          accessory:
            lower.includes('ocul') || lower.includes('ócul')
              ? 'glasses'
              : lower.includes('fone')
                ? 'headphones'
                : lower.includes('capa')
                  ? 'cape'
                  : 'none',
          expression: 'happy',
          primaryColor: '#52525B',
          accentColor: '#E4E4E7',
          skinColor: '#E5B897',
          hairColor: '#261C18',
          scope,
          brandId,
        };
        generated = ch as unknown as Record<string, unknown>;
      } else if (assetType === 'world') {
        const w: EnvironmentBlueprint = {
          id: `world-ai-${Date.now()}`,
          name: prompt.slice(0, 36),
          category: 'Personalizado IA',
          description: `Ambiente 2D gerado a partir de: ${prompt}`,
          tags: ['ia', 'custom', '2d'],
          preset: lower.includes('cidad')
            ? 'night-city-parallax'
            : lower.includes('flor')
              ? 'cartoon-forest'
              : lower.includes('espa')
                ? 'deep-space-nebula'
                : lower.includes('deser')
                  ? 'documentary-desert'
                  : lower.includes('podcast')
                    ? 'podcast-stage'
                    : lower.includes('escrit')
                      ? 'modern-office'
                      : 'studio-editorial',
          mode: '2d',
          renderMode:
            lower.includes('foto') || lower.includes('ultra')
              ? 'ultrarealistic-photo-2.5d'
              : '2d-parallax',
          motionBehavior: 'animated',
          cameraMove: 'dolly-in',
          particleKind: lower.includes('chuv')
            ? 'rain'
            : lower.includes('estr')
              ? 'stars'
              : lower.includes('bokeh')
                ? 'bokeh'
                : 'dust',
          scope,
          brandId,
        };
        generated = w as unknown as Record<string, unknown>;
      } else if (assetType === 'object') {
        const o: ProceduralObjectBlueprint = {
          id: `obj-ai-${Date.now()}`,
          name: prompt.slice(0, 36),
          label: prompt.slice(0, 20),
          category: 'Personalizado IA',
          description: `Objeto 2D gerado a partir de: ${prompt}`,
          tags: ['ia', 'custom', '2d'],
          kind: lower.includes('foguet')
            ? 'prop-rocket'
            : lower.includes('cam') || lower.includes('câm')
              ? 'prop-cinema-camera'
              : lower.includes('mic')
                ? 'prop-microphone'
                : lower.includes('gráf') || lower.includes('graf') || lower.includes('vend')
                  ? 'prop-chart-card'
                  : lower.includes('claqu')
                    ? 'prop-clapperboard'
                    : lower.includes('ideia') || lower.includes('lâmp')
                      ? 'prop-lightbulb'
                      : lower.includes('check')
                        ? 'prop-checklist'
                        : lower.includes('pix') || lower.includes('cart')
                          ? 'prop-pix-card'
                          : 'prop-laptop',
          renderMode: lower.includes('cutout') || lower.includes('png') ? 'ultrarealistic-cutout' : '2d-vector',
          complexity: lower.includes('simpl') ? 'simple' : 'complex',
          motionBehavior: lower.includes('estát') || lower.includes('estat') ? 'static' : 'animated',
          motionPreset: 'float',
          primaryColor: '#71717A',
          accentColor: '#E4E4E7',
          surfaceColor: '#18181B',
          scope,
          brandId,
        };
        generated = o as unknown as Record<string, unknown>;
      } else {
        const t: AnimatedTextPresetRecord = {
          id: `txt-ai-${Date.now()}`,
          name: prompt.slice(0, 36),
          category: 'Personalizado IA',
          description: `Texto animado gerado a partir de: ${prompt}`,
          tags: ['ia'],
          defaultDurationSec: 4.5,
          suggestedSfxAssetId: 'assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg',
          layer: {
            id: `atl-${Date.now()}`,
            kind:
              lower.includes('cod') || lower.includes('cód')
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

    // Garante estritamente 2D e escopo salvo
    if (assetType === 'world') {
      generated.mode = '2d';
      if (generated.renderMode === '3d-procedural') generated.renderMode = '2d-parallax';
    } else if (assetType === 'object') {
      if (generated.renderMode === '3d-procedural' || generated.renderMode === '3d-model-gltf') {
        generated.renderMode = '2d-vector';
      }
    } else if (assetType === 'character') {
      if (
        generated.renderMode === '3d-procedural-rig' ||
        generated.renderMode === '3d-avatar-gltf' ||
        generated.renderMode === '3d-vrm-avatar'
      ) {
        generated.renderMode = '2d-vector-rig';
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
    const finalAsset = {
      ...generated,
      id,
      ...(assetType !== 'animated-text' ? { scope, brandId } : {}),
    };

    if (body.saveToFirestore !== false) {
      await adminDb
        .collection(COLLECTION_BY_TYPE[assetType])
        .doc(id)
        .set(
          {
            ...finalAsset,
            schemaVersion: '9.0.0',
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
