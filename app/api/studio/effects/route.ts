import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import { classifyAudioRole } from '@/lib/server/favorite-audio-resolver';

export interface EffectVariableDef {
  key: string;
  label: string;
  type: 'text' | 'number' | 'color' | 'image' | 'sticker' | 'list';
  required?: boolean;
  defaultValue?: unknown;
}

export interface VisualEffectRecord {
  id: string;
  schemaVersion: string;
  name: string;
  category: string;
  subcategory?: string;
  description: string;
  whenToUse: string;
  durationSec: number;
  energyLevel: 'low' | 'medium' | 'high';
  supportsMedia: boolean;
  tags: string[];
  camera: {
    movement: string;
    perspectivePx?: number;
    zoomRange?: [number, number];
    rotationDeg?: { x?: number; y?: number; z?: number };
    easing?: string;
  };
  lighting: {
    style: string;
    direction?: string;
    glowToken?: string;
    shadowStyle?: string;
    specularSweep?: boolean;
  };
  environment: {
    backdropType: string;
    polarity?: 'dark' | 'light' | 'auto';
    texture?: string;
    ambientFx?: string;
    backdropBlurPx?: number;
  };
  subject: {
    type: string;
    behavior?: string;
    framing?: string;
    depthSandwich?: boolean;
    requiresTransparentCutout?: boolean;
  };
  motion: {
    enterSec: number;
    exitSec: number;
    easing: string;
    transitionIn?: string;
    transitionOut?: string;
    zLayers: string[];
  };
  audio: {
    suggestedSfx: string;
    sfxTriggerOffsetSec?: number;
    volumeRange?: [number, number];
    beatSync?: boolean;
    bgmCategory?: string;
    sfxCues?: Array<{
      offsetSec: number;
      sfxRole: string;
      sfxAssetId?: string;
      label?: string;
      vol?: number;
      maxDurationSec?: number;
    }>;
  };
  timelineLayers?: Array<{
    id: string;
    label: string;
    kind: 'camera' | 'backdrop' | 'lighting' | 'subject' | 'typography' | 'overlay' | 'audio';
    startSec: number;
    endSec: number;
    color?: string;
    detail?: string;
  }>;
  typography?: {
    fontRole?: string;
    weight?: number;
    tracking?: string;
    textTransform?: 'none' | 'uppercase' | 'capitalize';
    highlightMode?: 'color' | 'pill' | 'underline' | 'glow';
  };
  physics?: {
    springStiffness?: number;
    springDamping?: number;
    staggerSec?: number;
    particleBurst?: 'none' | 'confetti' | 'sparks' | 'bokeh';
  };
  colorGrading?: {
    contrast?: number;
    saturation?: number;
    vignetteStrength?: number;
    lutPreset?: string;
  };
  variablesSchema: EffectVariableDef[];
  htmlTemplate: string;
  cssTemplate: string;
  gsapTimeline: string;
  source: 'builtin' | 'extracted' | 'runtime_ai';
  sourceVideoUrl?: string;
}

function slugifyId(raw: string): string {
  return (
    String(raw || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || `fx-${Date.now()}`
  );
}

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category')?.toLowerCase().trim() || '';
    const brandIdFilter = searchParams.get('brandId')?.trim() || '';
    const includeInactive = searchParams.get('includeInactive') === '1';

    const [snap, audioSnap] = await Promise.all([
      adminDb.collection('effects').get(),
      adminDb.collection('global_audio_assets').where('type', '==', 'sfx').get(),
    ]);
    const builtinMap = new Map(BUILTIN_EFFECTS.map((b) => [b.id, b]));
    const mergedMap = new Map<string, Record<string, unknown>>();

    for (const b of BUILTIN_EFFECTS) {
      mergedMap.set(b.id, b as unknown as Record<string, unknown>);
    }

    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (!includeInactive && data.isActive === false) {
        mergedMap.delete(d.id);
        continue;
      }
      if (data.scope === 'brand' && (!brandIdFilter || data.brandId !== brandIdFilter)) {
        continue;
      }
      const fallback = builtinMap.get(d.id);
      mergedMap.set(d.id, {
        ...(fallback ? (fallback as unknown as Record<string, unknown>) : {}),
        ...data,
        id: d.id,
        htmlTemplate: String(data.htmlTemplate || fallback?.htmlTemplate || ''),
        cssTemplate: String(data.cssTemplate || fallback?.cssTemplate || ''),
        gsapTimeline: String(data.gsapTimeline || fallback?.gsapTimeline || ''),
      });
    }

    // Resolve ALL global SFX assets via same-origin cached audio route (zero CORS, zero latency)
    const globalAudioById: Record<string, { id: string; filename: string; role: string; category: string; url: string }> = {};
    const globalAudioByRole: Record<string, { id: string; filename: string; role: string; category: string; url: string }> = {};

    for (const d of audioSnap.docs) {
      const data = d.data() || {};
      const filename = String(data.filename || d.id);
      const category = String(data.category || 'sfx');
      const gsUrl = String(data.gs_url || data.storage_path || '');
      if (!gsUrl) continue;
      const { role } = classifyAudioRole(filename, String(data.relative_path || ''), category, String(data.type || 'sfx'));
      const url = `/api/studio/effects/audio/${encodeURIComponent(d.id)}`;
      const entry = { id: d.id, filename, role, category, url };
      globalAudioById[d.id] = entry;
      if (!globalAudioByRole[role]) {
        globalAudioByRole[role] = entry;
      }
      if (category && !globalAudioByRole[category.toLowerCase()]) {
        globalAudioByRole[category.toLowerCase()] = entry;
      }
    }

    let items: Array<Record<string, unknown>> = Array.from(mergedMap.values());

    if (category) {
      items = items.filter((item) =>
        String(item.category || '').toLowerCase().includes(category)
      );
    }

    return NextResponse.json({
      ok: true,
      count: items.length,
      effects: items,
      globalAudioById,
      globalAudioByRole,
    });
  } catch (err) {
    console.error('[GET /api/studio/effects] error:', err);
    return NextResponse.json({ error: 'Erro ao listar efeitos visuais' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      effect?: Partial<VisualEffectRecord>;
      effects?: Array<Partial<VisualEffectRecord>>;
    };

    const list =
      body.action === 'seed_builtin'
        ? (BUILTIN_EFFECTS as unknown as Array<Partial<VisualEffectRecord>>)
        : Array.isArray(body.effects)
          ? body.effects
          : body.effect && typeof body.effect === 'object'
            ? [body.effect]
            : [];

    if (list.length === 0) {
      return NextResponse.json(
        { error: 'Envie "effect" (objeto) ou "effects" (array)' },
        { status: 400 }
      );
    }

    const savedIds: string[] = [];
    const now = admin.firestore.FieldValue.serverTimestamp();

    for (const raw of list) {
      const id = slugifyId(raw.id || raw.name || '');
      const docData = {
        id,
        schemaVersion: '3.0.0',
        name: String(raw.name || id).trim(),
        category: String(raw.category || 'motion').trim(),
        subcategory: raw.subcategory ? String(raw.subcategory).trim() : null,
        description: String(raw.description || '').trim(),
        whenToUse: String(raw.whenToUse || '').trim(),
        durationSec: typeof raw.durationSec === 'number' ? raw.durationSec : 5,
        energyLevel:
          raw.energyLevel === 'low' || raw.energyLevel === 'high'
            ? raw.energyLevel
            : 'medium',
        supportsMedia: Boolean(raw.supportsMedia),
        tags: Array.isArray(raw.tags) ? raw.tags.map((t) => String(t).trim()).filter(Boolean) : [],
        camera: {
          movement: raw.camera?.movement || 'subtle-parallax',
          perspectivePx: raw.camera?.perspectivePx ?? 1200,
          zoomRange: raw.camera?.zoomRange || [1.0, 1.08],
          rotationDeg: raw.camera?.rotationDeg || { x: 0, y: 0, z: 0 },
          easing: raw.camera?.easing || 'power3.out',
        },
        lighting: {
          style: raw.lighting?.style || 'studio-softbox',
          direction: raw.lighting?.direction || 'top-left',
          glowToken: raw.lighting?.glowToken || 'palette.highlight',
          shadowStyle: raw.lighting?.shadowStyle || '0 28px 64px rgba(0,0,0,0.45)',
          specularSweep: Boolean(raw.lighting?.specularSweep),
        },
        environment: {
          backdropType: raw.environment?.backdropType || 'dark-studio',
          polarity: raw.environment?.polarity || 'auto',
          texture: raw.environment?.texture || 'none',
          ambientFx: raw.environment?.ambientFx || 'none',
          backdropBlurPx: raw.environment?.backdropBlurPx ?? 12,
        },
        subject: {
          type: raw.subject?.type || 'ui-card',
          behavior: raw.subject?.behavior || 'spring-pop',
          framing: raw.subject?.framing || 'center-hero',
          depthSandwich: Boolean(raw.subject?.depthSandwich),
          requiresTransparentCutout: Boolean(raw.subject?.requiresTransparentCutout),
        },
        motion: {
          enterSec: raw.motion?.enterSec ?? 0.4,
          exitSec: raw.motion?.exitSec ?? 0.25,
          easing: raw.motion?.easing || 'back.out(1.4)',
          transitionIn: raw.motion?.transitionIn || 'wipe-up',
          transitionOut: raw.motion?.transitionOut || 'fade-out',
          zLayers: Array.isArray(raw.motion?.zLayers)
            ? raw.motion.zLayers
            : ['L0:backdrop', 'L1:lighting', 'L2:subject', 'L3:fx-overlay'],
        },
        audio: {
          suggestedSfx: raw.audio?.suggestedSfx || 'pop',
          sfxTriggerOffsetSec: raw.audio?.sfxTriggerOffsetSec ?? 0.15,
          volumeRange: raw.audio?.volumeRange || [0.34, 0.42],
          beatSync: raw.audio?.beatSync ?? true,
          sfxCues: Array.isArray(raw.audio?.sfxCues)
            ? raw.audio.sfxCues
            : [
                {
                  offsetSec: raw.audio?.sfxTriggerOffsetSec ?? 0.15,
                  sfxRole: raw.audio?.suggestedSfx || 'pop',
                  vol: 0.38,
                },
              ],
        },
        variablesSchema: Array.isArray(raw.variablesSchema) ? raw.variablesSchema : [],
        typography: {
          fontRole: raw.typography?.fontRole || 'display',
          weight: raw.typography?.weight ?? 800,
          tracking: raw.typography?.tracking || '-0.02em',
          textTransform: raw.typography?.textTransform || 'none',
          highlightMode: raw.typography?.highlightMode || 'color',
        },
        physics: {
          springStiffness: raw.physics?.springStiffness ?? 180,
          springDamping: raw.physics?.springDamping ?? 18,
          staggerSec: raw.physics?.staggerSec ?? 0.25,
          particleBurst: raw.physics?.particleBurst || 'none',
        },
        colorGrading: {
          contrast: raw.colorGrading?.contrast ?? 1.04,
          saturation: raw.colorGrading?.saturation ?? 1.06,
          vignetteStrength: raw.colorGrading?.vignetteStrength ?? 0.25,
          lutPreset: raw.colorGrading?.lutPreset || 'clean-editorial',
        },
        htmlTemplate: String(raw.htmlTemplate || ''),
        cssTemplate: String(raw.cssTemplate || ''),
        gsapTimeline: String(raw.gsapTimeline || ''),
        source:
          raw.source === 'extracted' || raw.source === 'runtime_ai'
            ? raw.source
            : 'builtin',
        sourceVideoUrl: raw.sourceVideoUrl ? String(raw.sourceVideoUrl) : null,
        updatedAt: now,
      };

      await adminDb.collection('effects').doc(id).set(
        { ...docData, createdAt: now },
        { merge: true }
      );
      savedIds.push(id);
    }

    return NextResponse.json({
      ok: true,
      savedCount: savedIds.length,
      effectIds: savedIds,
    });
  } catch (err) {
    console.error('[POST /api/studio/effects] error:', err);
    return NextResponse.json({ error: 'Erro ao salvar efeito(s) visual(is)' }, { status: 500 });
  }
}
