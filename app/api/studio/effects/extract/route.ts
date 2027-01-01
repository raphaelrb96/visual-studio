import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { resolveGeminiApiKey } from '@/lib/admin/ai-integrations';
import { AdminAuthError, requireAdmin } from '@/lib/admin/rbac';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  DEFAULT_GEMINI_API_MODEL,
  runGeminiInteraction,
} from '@/lib/server/gemini-interactions';
import { safeParseJsonObject } from '@/lib/server/oss-llm-client';

const VALID_WORLD_PRESETS = new Set([
  'studio-editorial',
  'podcast-stage',
  'modern-office',
  'night-city-parallax',
  'low-poly-mountains',
  'cartoon-forest',
  'cyber-grid-lab',
  'deep-space-nebula',
  'noir-rain-alley',
  'documentary-desert',
]);

const VALID_OBJECT_KINDS = new Set([
  'prop-cinema-camera',
  'prop-microphone',
  'prop-clapperboard',
  'prop-ai-brain',
  'prop-smartphone',
  'prop-laptop',
  'prop-chart-card',
  'prop-timeline-bar',
  'prop-soundwave',
  'prop-trophy',
  'prop-rocket',
  'prop-lightbulb',
  'prop-coin-stack',
  'prop-megaphone',
  'prop-play-cube',
]);

const VALID_CHARACTER_ARCHETYPES = new Set([
  'narrator-pro',
  'cartoon-creator',
  'doc-investigator',
  'robot-ai',
  'fox-mascot',
  'cat-mascot',
  'studio-hostess',
  'podcast-guest',
]);

const VALID_CAPTION_THEMES = new Set([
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
]);

function slugifyId(raw: string, fallbackPrefix: string): string {
  const clean = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44);
  return clean || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

/**
 * POST /api/studio/effects/extract — Extrator Completo 8-em-1 v11.2
 *
 * Extrai de qualquer vídeo ou URL de referência TODOS os 8 ativos desacoplados
 * e salva cada um separadamente em sua respectiva coleção no Firestore:
 * 1. Tema & Estilo Visual (`styles/{id}`)
 * 2. Efeitos Visuais (`effects/{id}`)
 * 3. Efeitos Sonoros / SFX (`global_audio_assets/{id}` se Admin | `users/{uid}/brands/{brandId}/assets/{id}` se Usuário/Marca)
 * 4. Textos Animados & Legendas (`animated_texts/{id}`)
 * 5. Ambientes 2D (`procedural_worlds/{id}`)
 * 6. Objetos 2D (`procedural_objects/{id}`)
 * 7. Personagens 2D (`procedural_characters/{id}`)
 * 8. Modelo de Vídeo Composto (`video_models/{id}` com `previewTopic: "Geração de Vídeos com IA"`)
 *
 * Regra de Escopo:
 * - Admin (`targetScope: 'global'`, validado via `requireAdmin`): salva tudo como global (`scope: 'global', uid: null, brandId: null`).
 * - Usuário/Marca (`targetScope: 'brand'`, exige `uid` + `brandId`): salva tudo isolado no escopo da marca (`scope: 'brand', uid, brandId`).
 */
export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const apiKey = await resolveGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY não configurada no servidor.' },
        { status: 400 }
      );
    }

    const body = (await req.json()) as {
      referenceUrl?: string;
      notes?: string;
      promptText?: string;
      targetScope?: 'global' | 'brand';
      uid?: string;
      brandId?: string;
      brandName?: string;
    };

    const referenceUrl = String(body.referenceUrl || '').trim();
    const promptText = String(body.promptText || '').trim();
    const targetScope: 'global' | 'brand' = body.targetScope === 'global' ? 'global' : 'brand';
    const uid = String(body.uid || '').trim();
    const brandId = String(body.brandId || '').trim();

    if (!referenceUrl && !promptText) {
      return NextResponse.json(
        { error: 'Informe a URL do vídeo de referência.' },
        { status: 400 }
      );
    }

    // Validação rigorosa de escopo: Admin Global vs Usuário/Marca
    let adminUid: string | null = null;
    if (targetScope === 'global') {
      try {
        const session = await requireAdmin(req);
        adminUid = session.uid;
      } catch (err) {
        if (err instanceof AdminAuthError) {
          return NextResponse.json(
            { error: `Apenas administradores podem salvar extração em escopo global (${err.message}).` },
            { status: err.status }
          );
        }
        return NextResponse.json(
          { error: 'Sessão administrativa necessária para salvar como mídia global.' },
          { status: 401 }
        );
      }
    } else if (!uid || !brandId) {
      return NextResponse.json(
        { error: 'Selecione uma marca ativa e faça login para salvar a extração a nível de usuário e marca.' },
        { status: 400 }
      );
    }

    const isGlobal = targetScope === 'global';
    const idPrefix = isGlobal
      ? ''
      : `b-${slugifyId(brandId, 'brand').slice(0, 10)}-`;

    const scopeFields = isGlobal
      ? {
          scope: 'global' as const,
          uid: null,
          ownerUid: null,
          brandId: null,
          extractedByAdminUid: adminUid,
        }
      : {
          scope: 'brand' as const,
          uid,
          ownerUid: uid,
          brandId,
        };

    const modelId = DEFAULT_GEMINI_API_MODEL;

    const prompt = `${promptText || `Analise o vídeo de referência ${referenceUrl} (${body.notes || ''}).`}

---
INSTRUÇÃO DE SAÍDA DIRETA (API EXTRATOR COMPLETO 8-EM-1 v11.2 — 100% 2D):
Retorne APENAS um JSON válido com TODOS os 8 blocos desacoplados abaixo (ZERO logomarca automática em ambientes/objetos/personagens; ZERO 3D/Three.js; prévia do Modelo de Vídeo SEMPRE sobre "Geração de Vídeos com IA"):
{
  "style": {
    "id": "slug-estilo",
    "schemaVersion": "4.0.0",
    "name": "Nome do Estilo Visual",
    "family": "Ilustração & Anime",
    "tagline": "Frase curta do estilo",
    "description": "Descrição técnica da estética, contornos, materiais e iluminação",
    "whenToUse": "Quando usar este estilo",
    "tags": ["2d", "extraido"],
    "tokens": {
      "canvasBg": "#09090B",
      "surfaceBg": "#141418",
      "surfaceAlt": "#1F1F26",
      "primary": "#F4F4F5",
      "secondary": "#A1A1AA",
      "accent": "#F59E0B",
      "textPrimary": "#FAFAFA",
      "textMuted": "#A1A1AA",
      "borderColor": "#27272A",
      "borderWidthPx": 2,
      "borderStyle": "solid",
      "radiusPx": 16,
      "shadowStyle": "0 18px 40px rgba(0,0,0,0.45)",
      "fontDisplay": "'Inter', sans-serif",
      "fontBody": "'Inter', sans-serif",
      "letterSpacing": "-0.02em",
      "textShadow": "none"
    },
    "surfaceFx": {
      "material": "matte-paper",
      "textureOverlay": "none",
      "cssFilter": "none",
      "vignetteStrength": 0.25,
      "grainOpacity": 0.08,
      "motionFeel": "smooth-60fps"
    },
    "aiDirectives": {
      "imagePromptPrefix": "Diretriz visual do estilo...",
      "imagePromptNegative": "blurry, deformed, watermark",
      "lightingDirective": "studio softbox",
      "colorGradingLut": "clean-editorial"
    },
    "variablesSchema": [],
    "cssSkinOverride": ""
  },
  "effects": [
    {
      "id": "slug-efeito-1",
      "schemaVersion": "3.1.0",
      "name": "Nome do Efeito",
      "category": "Na tela",
      "description": "O que o efeito anima no palco 360x640",
      "whenToUse": "Momento narrativo ideal",
      "durationSec": 5,
      "energyLevel": "medium",
      "supportsMedia": true,
      "tags": ["extraido"],
      "camera": { "movement": "subtle-parallax", "perspectivePx": 1200, "easing": "power3.out" },
      "lighting": { "style": "studio-softbox", "direction": "top-left" },
      "environment": { "backdropType": "dark-studio", "polarity": "dark" },
      "motion": { "enterSec": 0.4, "exitSec": 0.25, "easing": "back.out(1.4)", "zLayers": ["L0:backdrop", "L1:subject", "L2:typography"] },
      "audio": {
        "suggestedSfx": "whoosh",
        "bgmCategory": "corporate-uplifting",
        "sfxCues": [
          { "offsetSec": 0.16, "sfxRole": "whoosh", "label": "Entrada principal", "vol": 0.4 }
        ]
      },
      "timelineLayers": [
        { "id": "bg", "label": "Fundo 360x640", "kind": "backdrop", "startSec": 0, "endSec": 5 },
        { "id": "main", "label": "Card Principal", "kind": "subject", "startSec": 0.16, "endSec": 5 }
      ],
      "htmlTemplate": "<div class=\\"fx-stage\\"><div class=\\"fx-card\\"><h1>Geração de Vídeos com IA</h1><p>Extraído da referência</p></div></div>",
      "cssTemplate": ".fx-stage{width:360px;height:640px;display:flex;align-items:center;justify-content:center;padding:24px;background:#09090B;color:#FFF}.fx-card{padding:20px;border-radius:18px;border:1px solid #27272A;background:#141418;text-align:center}",
      "gsapTimeline": "tl.from(el.querySelector('.fx-card'),{y:28,opacity:0,duration:0.55,ease:'back.out(1.5)'},0.16);"
    }
  ],
  "sfxAssets": [
    {
      "id": "sfx-whoosh-ref",
      "filename": "whoosh-entrada-ref.ogg",
      "role": "whoosh",
      "category": "transition",
      "description": "Swoosh curto de transição na entrada do card",
      "offsetSec": 0.16,
      "maxDurationSec": 0.45
    }
  ],
  "animatedTexts": [
    {
      "id": "txt-headline-ref",
      "name": "Headline Cinética da Referência",
      "category": "Headline",
      "description": "Texto animado extraído do vídeo de referência",
      "defaultDurationSec": 4.5,
      "layer": {
        "id": "layer-headline-ref",
        "kind": "headline",
        "text": "CRIE VÍDEOS COM IA EM SEGUNDOS",
        "themeId": "hormozi-pop",
        "fontSizePx": 24,
        "position": { "anchor": "center", "xPct": 50, "yPct": 50, "maxWidthPct": 86 },
        "timing": { "startSec": 0.1, "endSec": 4.2 },
        "animation": { "enterFx": "pop-spring", "emphasisFx": "word-pop", "exitFx": "fade-out" },
        "sync": { "mode": "speech-word" }
      }
    }
  ],
  "worlds": [
    {
      "id": "world-ref-2d",
      "name": "Ambiente 2D da Referência",
      "category": "Extraído",
      "description": "Cenário 2D paralaxe extraído da referência",
      "preset": "infinity-cyclorama",
      "mode": "2d",
      "renderMode": "2d-parallax",
      "cameraMove": "dolly-in",
      "particleKind": "dust",
      "groundPlane": { "groundY": 79, "contactShadowOpacity": 0.56, "perspectiveScale": 1.0, "hasFixedFloor": true },
      "tags": ["extraido", "2d"]
    }
  ],
  "objects": [
    {
      "id": "obj-ref-2d",
      "name": "Objeto 2D da Referência",
      "label": "Objeto 2D",
      "category": "Extraído",
      "description": "Elemento gráfico 2D extraído da referência",
      "kind": "prop-chart-card",
      "renderMode": "2d-vector",
      "motionBehavior": "animated",
      "motionPreset": "float",
      "scale": 1,
      "tags": ["extraido", "2d"]
    }
  ],
  "characters": [
    {
      "id": "char-ref-2d",
      "name": "Personagem 2D da Referência",
      "category": "Extraído",
      "description": "Apresentador ou mascote 2D extraído da referência",
      "archetype": "narrator-pro",
      "renderMode": "2d-vector-rig",
      "framing": "full-body-rig",
      "defaultAction": "talk-gesture",
      "expression": "happy",
      "accessory": "none",
      "skinColor": "#E5B897",
      "hairColor": "#261D18",
      "traits": { "headScale": 1, "shoulderWidth": 1, "eyeScale": 1, "outlineWeight": 1, "proportionPreset": "editorial" },
      "tags": ["extraido", "2d"]
    }
  ],
  "videoModel": {
    "id": "model-ref-ai-video",
    "name": "Modelo Extraído · Geração de Vídeos com IA",
    "tagline": "Estrutura narrativa extraída do vídeo de referência",
    "description": "Modelo composto unindo estilo, efeitos, texto animado, ambiente, objeto e personagem 2D extraídos.",
    "pacingLabel": "30s · Ritmo Extraído",
    "totalDurationSec": 30,
    "previewTopic": "Geração de Vídeos com IA",
    "scenes": [
      {
        "order": 1,
        "act": "hook",
        "title": "Abertura com IA",
        "headline": "Geração de Vídeos com IA",
        "caption": "Produção automática em minutos",
        "narrationText": "Descubra como a geração de vídeos com IA transforma qualquer roteiro em produção profissional.",
        "startSec": 0,
        "durationSec": 5,
        "effectId": "slug-efeito-1"
      }
    ]
  }
}`;

    const result = await runGeminiInteraction({
      apiKey,
      model: modelId,
      prompt,
      jsonMode: true,
      timeoutMs: 180_000,
    });
    const usage = result.usage;
    const parsed = (safeParseJsonObject(result.rawText) || {}) as {
      style?: Record<string, unknown>;
      effects?: Array<Record<string, unknown>>;
      sfxAssets?: Array<Record<string, unknown>>;
      animatedTexts?: Array<Record<string, unknown>>;
      worlds?: Array<Record<string, unknown>>;
      objects?: Array<Record<string, unknown>>;
      characters?: Array<Record<string, unknown>>;
      videoModel?: Record<string, unknown>;
    };

    const batch = adminDb.batch();
    const now = admin.firestore.FieldValue.serverTimestamp();

    let savedStyleId: string | null = null;
    const savedEffectIds: string[] = [];
    const savedSfxIds: string[] = [];
    const savedAnimatedTextIds: string[] = [];
    const savedWorldIds: string[] = [];
    const savedObjectIds: string[] = [];
    const savedCharacterIds: string[] = [];
    let savedModelId: string | null = null;

    // 1. Tema & Estilo Visual -> styles/{id}
    if (parsed.style && typeof parsed.style === 'object') {
      const baseId = slugifyId(
        String(parsed.style.id || parsed.style.name || 'style-extracted'),
        'style'
      );
      savedStyleId = `${idPrefix}${baseId}`;
      batch.set(
        adminDb.collection('styles').doc(savedStyleId),
        {
          ...parsed.style,
          id: savedStyleId,
          schemaVersion: '4.0.0',
          source: 'extracted',
          sourceVideoUrl: referenceUrl || null,
          ...scopeFields,
          updatedAt: now,
        },
        { merge: true }
      );
    }

    // 2. Efeitos Visuais -> effects/{id}
    const effectIdMap = new Map<string, string>();
    if (Array.isArray(parsed.effects)) {
      for (const ef of parsed.effects) {
        if (!ef || typeof ef !== 'object') continue;
        const rawId = String(ef.id || ef.name || '').trim();
        const finalId = `${idPrefix}${slugifyId(rawId, 'fx')}`;
        if (rawId) effectIdMap.set(rawId, finalId);
        batch.set(
          adminDb.collection('effects').doc(finalId),
          {
            ...ef,
            id: finalId,
            schemaVersion: '3.1.0',
            source: 'extracted',
            sourceVideoUrl: referenceUrl || null,
            ...scopeFields,
            updatedAt: now,
          },
          { merge: true }
        );
        savedEffectIds.push(finalId);
      }
    }

    // 3. Efeitos Sonoros / SFX -> global_audio_assets (Admin) OU users/{uid}/brands/{brandId}/assets (Usuário/Marca)
    if (Array.isArray(parsed.sfxAssets)) {
      for (const sfx of parsed.sfxAssets) {
        if (!sfx || typeof sfx !== 'object') continue;
        const sfxId = `${idPrefix}${slugifyId(String(sfx.id || sfx.filename || 'sfx'), 'sfx')}`;
        const filename = String(sfx.filename || `${sfxId}.ogg`);
        const role = String(sfx.role || 'whoosh');
        const category = String(sfx.category || 'sfx');
        if (isGlobal) {
          batch.set(
            adminDb.collection('global_audio_assets').doc(sfxId),
            {
              id: sfxId,
              filename,
              role,
              category,
              type: 'sfx',
              description: String(sfx.description || ''),
              offsetSec: Number(sfx.offsetSec || 0),
              maxDurationSec: Number(sfx.maxDurationSec || 0.5),
              source: 'extracted',
              sourceVideoUrl: referenceUrl || null,
              ...scopeFields,
              updatedAt: now,
            },
            { merge: true }
          );
        } else {
          batch.set(
            adminDb
              .collection('users')
              .doc(uid)
              .collection('brands')
              .doc(brandId)
              .collection('assets')
              .doc(sfxId),
            {
              id: sfxId,
              filename,
              fileType: 'audio',
              type: 'sfx',
              role,
              category: `sfx_${category}`,
              description: String(sfx.description || ''),
              offsetSec: Number(sfx.offsetSec || 0),
              maxDurationSec: Number(sfx.maxDurationSec || 0.5),
              source: 'extracted',
              sourceVideoUrl: referenceUrl || null,
              ...scopeFields,
              updatedAt: now,
            },
            { merge: true }
          );
        }
        savedSfxIds.push(sfxId);
      }
    }

    // 4. Textos Animados & Legendas -> animated_texts/{id}
    if (Array.isArray(parsed.animatedTexts)) {
      for (const txt of parsed.animatedTexts) {
        if (!txt || typeof txt !== 'object') continue;
        const txtId = `${idPrefix}${slugifyId(String(txt.id || txt.name || 'txt'), 'txt')}`;
        const rawLayer = (txt.layer && typeof txt.layer === 'object'
          ? txt.layer
          : {}) as Record<string, unknown>;
        const rawTheme = String(rawLayer.themeId || 'hormozi-pop');
        const safeTheme = VALID_CAPTION_THEMES.has(rawTheme) ? rawTheme : 'hormozi-pop';
        batch.set(
          adminDb.collection('animated_texts').doc(txtId),
          {
            ...txt,
            id: txtId,
            name: String(txt.name || 'Texto Extraído'),
            category: String(txt.category || 'Extraído'),
            defaultDurationSec: Number(txt.defaultDurationSec || 4.5),
            layer: {
              id: String(rawLayer.id || `layer-${txtId}`),
              kind: String(rawLayer.kind || 'headline'),
              text: String(rawLayer.text || 'Geração de Vídeos com IA'),
              themeId: safeTheme,
              fontSizePx: Number(rawLayer.fontSizePx || 22),
              position: rawLayer.position || { anchor: 'center', xPct: 50, yPct: 50, maxWidthPct: 86 },
              timing: rawLayer.timing || { startSec: 0.1, endSec: 4.2 },
              animation: rawLayer.animation || { enterFx: 'pop-spring', emphasisFx: 'word-pop', exitFx: 'fade-out' },
              sync: rawLayer.sync || { mode: 'speech-word' },
            },
            schemaVersion: '1.0.0',
            source: 'extracted',
            sourceVideoUrl: referenceUrl || null,
            ...scopeFields,
            updatedAt: now,
          },
          { merge: true }
        );
        savedAnimatedTextIds.push(txtId);
      }
    }

    // 5. Ambientes 2D -> procedural_worlds/{id}
    if (Array.isArray(parsed.worlds)) {
      for (const w of parsed.worlds) {
        if (!w || typeof w !== 'object') continue;
        const worldId = `${idPrefix}${slugifyId(String(w.id || w.name || 'world'), 'world')}`;
        const rawPreset = String(w.preset || 'studio-editorial');
        const safePreset = VALID_WORLD_PRESETS.has(rawPreset) ? rawPreset : 'studio-editorial';
        batch.set(
          adminDb.collection('procedural_worlds').doc(worldId),
          {
            ...w,
            id: worldId,
            name: String(w.name || 'Ambiente 2D Extraído'),
            category: String(w.category || 'Extraído'),
            preset: safePreset,
            mode: '2d',
            renderMode: w.renderMode === 'fictional-stylized' ? 'fictional-stylized' : '2d-parallax',
            cameraMove: String(w.cameraMove || 'dolly-in'),
            particleKind: String(w.particleKind || 'dust'),
            schemaVersion: '9.0.0',
            source: 'extracted',
            sourceVideoUrl: referenceUrl || null,
            ...scopeFields,
            updatedAt: now,
          },
          { merge: true }
        );
        savedWorldIds.push(worldId);
      }
    }

    // 6. Objetos 2D -> procedural_objects/{id}
    if (Array.isArray(parsed.objects)) {
      for (const obj of parsed.objects) {
        if (!obj || typeof obj !== 'object') continue;
        const objId = `${idPrefix}${slugifyId(String(obj.id || obj.name || 'obj'), 'obj')}`;
        const rawKind = String(obj.kind || 'prop-chart-card');
        const safeKind = VALID_OBJECT_KINDS.has(rawKind) ? rawKind : 'prop-chart-card';
        batch.set(
          adminDb.collection('procedural_objects').doc(objId),
          {
            ...obj,
            id: objId,
            name: String(obj.name || 'Objeto 2D Extraído'),
            label: String(obj.label || obj.name || 'Objeto 2D').slice(0, 22),
            category: String(obj.category || 'Extraído'),
            kind: safeKind,
            renderMode: '2d-vector',
            motionBehavior: obj.motionBehavior === 'static' ? 'static' : 'animated',
            motionPreset: String(obj.motionPreset || 'float'),
            scale: Number(obj.scale || 1),
            schemaVersion: '9.0.0',
            source: 'extracted',
            sourceVideoUrl: referenceUrl || null,
            ...scopeFields,
            updatedAt: now,
          },
          { merge: true }
        );
        savedObjectIds.push(objId);
      }
    }

    // 7. Personagens 2D -> procedural_characters/{id}
    if (Array.isArray(parsed.characters)) {
      for (const ch of parsed.characters) {
        if (!ch || typeof ch !== 'object') continue;
        const charId = `${idPrefix}${slugifyId(String(ch.id || ch.name || 'char'), 'char')}`;
        const rawArch = String(ch.archetype || 'narrator-pro');
        const safeArch = VALID_CHARACTER_ARCHETYPES.has(rawArch) ? rawArch : 'narrator-pro';
        batch.set(
          adminDb.collection('procedural_characters').doc(charId),
          {
            ...ch,
            id: charId,
            name: String(ch.name || 'Personagem 2D Extraído'),
            category: String(ch.category || 'Extraído'),
            archetype: safeArch,
            renderMode: '2d-vector-rig',
            framing: ch.framing === 'editorial-bust' ? 'editorial-bust' : 'full-body-rig',
            defaultAction: String(ch.defaultAction || 'talk-gesture'),
            expression: String(ch.expression || 'happy'),
            accessory: String(ch.accessory || 'none'),
            schemaVersion: '9.0.0',
            source: 'extracted',
            sourceVideoUrl: referenceUrl || null,
            ...scopeFields,
            updatedAt: now,
          },
          { merge: true }
        );
        savedCharacterIds.push(charId);
      }
    }

    // 8. Modelo de Vídeo Composto -> video_models/{id}
    if (parsed.videoModel && typeof parsed.videoModel === 'object') {
      const vm = parsed.videoModel;
      savedModelId = `${idPrefix}${slugifyId(String(vm.id || vm.name || 'model-extracted'), 'model')}`;
      const rawScenes = Array.isArray(vm.scenes) ? (vm.scenes as Array<Record<string, unknown>>) : [];
      const normalizedScenes =
        rawScenes.length > 0
          ? rawScenes.map((sc, idx) => {
              const rawFxId = String(sc.effectId || '');
              const mappedFxId = effectIdMap.get(rawFxId) || savedEffectIds[idx % Math.max(1, savedEffectIds.length)] || rawFxId || 'ig-01-orbit';
              const dur = Math.max(2, Number(sc.durationSec || 5));
              return {
                ...sc,
                order: idx + 1,
                act: String(sc.act || (idx === 0 ? 'hook' : 'demo')),
                title: String(sc.title || `Cena ${idx + 1} · Geração de Vídeos com IA`),
                headline: String(sc.headline || 'Geração de Vídeos com IA'),
                narrationText: String(
                  sc.narrationText ||
                    'A geração de vídeos com IA transforma ideias em cenas sincronizadas automaticamente.'
                ),
                startSec: typeof sc.startSec === 'number' ? sc.startSec : idx * dur,
                durationSec: dur,
                effectId: mappedFxId,
                ...(savedWorldIds[0] && !sc.worldId ? { worldId: savedWorldIds[0] } : {}),
                ...(savedCharacterIds[0] && !sc.characterBindings
                  ? {
                      characterBindings: [
                        {
                          characterId: savedCharacterIds[0],
                          action: 'talk-gesture',
                          posX: 28,
                          posY: 66,
                          scale: 0.78,
                        },
                      ],
                    }
                  : {}),
                ...(savedObjectIds[0] && !sc.propBindings
                  ? {
                      propBindings: [
                        {
                          propId: savedObjectIds[0],
                          motionPreset: 'float',
                          posX: 74,
                          posY: 32,
                          scale: 0.65,
                        },
                      ],
                    }
                  : {}),
              };
            })
          : savedEffectIds.map((fxId, idx) => ({
              order: idx + 1,
              act: idx === 0 ? 'hook' : idx === savedEffectIds.length - 1 ? 'cta' : 'demo',
              title: `Cena ${idx + 1} · Geração de Vídeos com IA`,
              headline: 'Geração de Vídeos com IA',
              narrationText:
                'Crie vídeos completos com inteligência artificial sincronizando estilo, efeitos e narração.',
              startSec: idx * 5,
              durationSec: 5,
              effectId: fxId,
              ...(savedWorldIds[0] ? { worldId: savedWorldIds[0] } : {}),
            }));

      const totalDurationSec = normalizedScenes.reduce(
        (acc, s) => acc + Number(s.durationSec || 5),
        0
      );

      batch.set(
        adminDb.collection('video_models').doc(savedModelId),
        {
          ...vm,
          id: savedModelId,
          schemaVersion: '2.0.0',
          defaultStyleId: savedStyleId || String(vm.defaultStyleId || 'neon-line'),
          defaultCaptionThemeId: String(vm.defaultCaptionThemeId || 'hormozi-pop'),
          previewTopic: 'Geração de Vídeos com IA',
          totalDurationSec: Math.max(5, totalDurationSec),
          pacingLabel: String(vm.pacingLabel || `${Math.max(5, totalDurationSec)}s · Extraído`),
          scenes: normalizedScenes,
          source: 'extracted',
          sourceVideoUrl: referenceUrl || null,
          ...scopeFields,
          updatedAt: now,
        },
        { merge: true }
      );
    }

    await batch.commit();

    await recordAiUsage({
      provider: 'gemini',
      model: result.modelUsed,
      category: 'video',
      feature: 'effects/extract-8in1',
      mode: 'standard',
      status: 'success',
      latencyMs: Date.now() - startedAt,
      tokens: {
        input: usage.promptTokens,
        output: usage.completionTokens,
        thinking: usage.thinkingTokens,
        cached: usage.cachedTokens,
        total: usage.totalTokens,
      },
      inputSummary: `scope=${targetScope} ref=${referenceUrl || 'prompt'}`,
      outputSummary: `style=${savedStyleId || '-'} fx=${savedEffectIds.length} sfx=${savedSfxIds.length} txt=${savedAnimatedTextIds.length} w=${savedWorldIds.length} ob=${savedObjectIds.length} ch=${savedCharacterIds.length} model=${savedModelId || '-'}`,
    });

    return NextResponse.json({
      ok: true,
      scope: targetScope,
      brandId: isGlobal ? null : brandId,
      uid: isGlobal ? null : uid,
      styleId: savedStyleId,
      modelId: savedModelId,
      savedEffects: savedEffectIds.length,
      saved: {
        styles: savedStyleId ? 1 : 0,
        effects: savedEffectIds.length,
        sfxAssets: savedSfxIds.length,
        animatedTexts: savedAnimatedTextIds.length,
        worlds: savedWorldIds.length,
        objects: savedObjectIds.length,
        characters: savedCharacterIds.length,
        videoModels: savedModelId ? 1 : 0,
      },
      ids: {
        styleId: savedStyleId,
        effectIds: savedEffectIds,
        sfxIds: savedSfxIds,
        animatedTextIds: savedAnimatedTextIds,
        worldIds: savedWorldIds,
        objectIds: savedObjectIds,
        characterIds: savedCharacterIds,
        modelId: savedModelId,
      },
    });
  } catch (error) {
    console.error('[POST /api/studio/effects/extract] Erro:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Erro ao extrair ativos completos com a API Gemini.',
      },
      { status: 500 }
    );
  }
}
