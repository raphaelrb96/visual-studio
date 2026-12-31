import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';
import { invalidateCloudCatalogCache } from '@/lib/server/cloud-catalog-snapshot';
import { bumpAiEngineCacheRevision } from '@/lib/server/ai-engine-cache';
import { syncModelNarrationsToCloud } from '@/lib/server/model-narration-cloud';
import { BUILTIN_VIDEO_MODELS, type VideoModelRecord } from '@/lib/video-models';
import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import { BUILTIN_VISUAL_STYLES } from '@/lib/visual-styles';
import { BUILTIN_ANIMATED_TEXT_PRESETS } from '@/lib/animated-text';
import { BUILTIN_PROCEDURAL_WORLDS } from '@/lib/procedural-world/environments';
import { BUILTIN_PROCEDURAL_OBJECTS } from '@/lib/procedural-world/objects';
import { BUILTIN_PROCEDURAL_CHARACTERS } from '@/lib/procedural-world/characters';

export const dynamic = 'force-dynamic';

const DEPRECATED_3D_BUILTIN_CHAR_IDS = new Set([
  'char-xbot-cyber',
  'char-soldier-doc',
  'char-michelle-host',
  'char-vrm-anime-avatar',
  'char-3d-avatar-gltf',
]);

const DEPRECATED_3D_BUILTIN_OBJECT_IDS = new Set([
  'obj-retro-tv-3d',
  'obj-vintage-radio-3d',
  'obj-cinema-lantern-3d',
  'obj-scifi-helmet-3d',
]);

const LEGACY_RETIRED_BUILTIN_WORLD_IDS = new Set<string>([
  'world-studio-editorial',
  'world-podcast-stage',
  'world-modern-office',
  'world-night-city-parallax',
  'world-low-poly-mountains',
  'world-cartoon-forest',
  'world-cyber-grid-lab',
  'world-deep-space-nebula',
  'world-noir-rain-alley',
  'world-documentary-desert',
  'world-ultrareal-photo-25d',
  'world-ultrareal-video-bg',
]);

function shouldSkipLegacyDoc(
  col: CatalogCollection,
  docId: string,
  data: Record<string, unknown>
): boolean {
  if (col === 'procedural_characters') {
    if (!data.archetype) return true;
    if (DEPRECATED_3D_BUILTIN_CHAR_IDS.has(docId) && data.source === 'builtin') return true;
  }
  if (col === 'procedural_objects') {
    if (!data.kind) return true;
    if (DEPRECATED_3D_BUILTIN_OBJECT_IDS.has(docId) && data.source === 'builtin') return true;
  }
  if (col === 'procedural_worlds') {
    if (!data.preset) return true;
    if (LEGACY_RETIRED_BUILTIN_WORLD_IDS.has(docId) && !data.brandId && data.source !== 'custom') {
      return true;
    }
  }
  return false;
}

const ALLOWED_COLLECTIONS = [
  'effects',
  'styles',
  'video_models',
  'animated_texts',
  'procedural_objects',
  'procedural_characters',
  'procedural_worlds',
  'global_audio_assets',
] as const;
export type CatalogCollection = (typeof ALLOWED_COLLECTIONS)[number];

function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function getBuiltinList(col: CatalogCollection): Array<Record<string, unknown>> {
  switch (col) {
    case 'effects':
      return BUILTIN_EFFECTS as unknown as Array<Record<string, unknown>>;
    case 'styles':
      return BUILTIN_VISUAL_STYLES as unknown as Array<Record<string, unknown>>;
    case 'video_models':
      return BUILTIN_VIDEO_MODELS as unknown as Array<Record<string, unknown>>;
    case 'animated_texts':
      return BUILTIN_ANIMATED_TEXT_PRESETS as unknown as Array<Record<string, unknown>>;
    case 'procedural_worlds':
      return BUILTIN_PROCEDURAL_WORLDS as unknown as Array<Record<string, unknown>>;
    case 'procedural_objects':
      return BUILTIN_PROCEDURAL_OBJECTS as unknown as Array<Record<string, unknown>>;
    case 'procedural_characters':
      return BUILTIN_PROCEDURAL_CHARACTERS as unknown as Array<Record<string, unknown>>;
    default:
      return [];
  }
}

function toIso(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return '';
    }
  }
  return '';
}

function buildPreviewData(
  col: CatalogCollection,
  id: string,
  data: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (col === 'video_models') {
    const scenes = Array.isArray(data.scenes) ? data.scenes : [];
    const firstScene = scenes[0] || null;
    return {
      id,
      name: data.name || id,
      defaultStyleId: data.defaultStyleId || 'neon-line',
      defaultCaptionThemeId: data.defaultCaptionThemeId || 'hormozi-pop',
      totalDurationSec: data.totalDurationSec || 15,
      pacingLabel: data.pacingLabel || '',
      scenes: firstScene ? [firstScene] : [],
    };
  }
  if (col === 'effects') {
    return {
      id,
      name: data.name || id,
      durationSec: Number(data.durationSec || 5),
      htmlTemplate: data.htmlTemplate,
      cssTemplate: data.cssTemplate,
      gsapTimeline: data.gsapTimeline,
    };
  }
  if (
    col === 'procedural_worlds' ||
    col === 'procedural_characters' ||
    col === 'procedural_objects' ||
    col === 'styles' ||
    col === 'animated_texts'
  ) {
    return { ...data, id };
  }
  return undefined;
}

function buildMetaItem(
  col: CatalogCollection,
  id: string,
  data: Record<string, unknown>,
  source: 'firestore' | 'builtin_seed',
  includeMeta: boolean,
  includePreview: boolean
) {
  const base = {
    id,
    name: String(data.name || data.title || data.displayName || id),
    isActive: data.isActive !== false,
    category: String(data.category || data.family || data.archetype || data.kind || ''),
  };

  if (!includeMeta) return base;

  const scenes = Array.isArray(data.scenes) ? data.scenes : [];
  const audioObj = (data.audio && typeof data.audio === 'object' ? data.audio : null) as Record<string, unknown> | null;
  const sfxCues = Array.isArray(audioObj?.sfxCues)
    ? audioObj.sfxCues
    : Array.isArray(data.audioCues)
      ? data.audioCues
      : [];

  return {
    ...base,
    source,
    description: String(data.description || data.tagline || ''),
    tags: Array.isArray(data.tags) ? data.tags.slice(0, 6) : [],
    updatedAtIso: toIso(data.updatedAt),
    sfxCount: sfxCues.length,
    sceneCount: scenes.length,
    family: typeof data.family === 'string' ? data.family : undefined,
    renderMode: typeof data.renderMode === 'string' ? data.renderMode : undefined,
    preset: typeof data.preset === 'string' ? data.preset : undefined,
    thumbnailUrl:
      typeof data.thumbnailUrl === 'string'
        ? data.thumbnailUrl
        : typeof data.mediaUrl === 'string'
          ? data.mediaUrl
          : undefined,
    tokens: data.tokens && typeof data.tokens === 'object' ? data.tokens : undefined,
    ...(includePreview ? { previewData: buildPreviewData(col, id, data) } : {}),
  };
}

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const col = (searchParams.get('collection') || 'effects') as CatalogCollection;
    const itemId = searchParams.get('id')?.trim();
    const includeMeta = searchParams.get('includeMeta') === '1';
    const includePreview = searchParams.get('includePreview') === '1';

    if (!ALLOWED_COLLECTIONS.includes(col)) {
      return NextResponse.json({ error: 'Invalid collection' }, { status: 400 });
    }

    const builtins = getBuiltinList(col);

    if (itemId) {
      const snap = await adminDb.collection(col).doc(itemId).get();
      if (snap.exists) {
        return NextResponse.json({
          collection: col,
          source: 'firestore',
          item: { id: snap.id, ...snap.data() },
        });
      }
      const fallback = builtins.find((b) => String(b.id) === itemId);
      if (fallback) {
        return NextResponse.json({
          collection: col,
          source: 'builtin_seed',
          item: { ...fallback, id: itemId, isActive: true },
        });
      }
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    const snap = await adminDb.collection(col).limit(300).get();
    const builtinById = new Map<string, Record<string, unknown>>();
    const mergedMap = new Map<string, ReturnType<typeof buildMetaItem>>();

    for (const b of builtins) {
      const id = String(b.id || '');
      if (!id) continue;
      builtinById.set(id, b);
      mergedMap.set(id, buildMetaItem(col, id, b, 'builtin_seed', includeMeta, includePreview));
    }

    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      if (shouldSkipLegacyDoc(col, d.id, data)) continue;
      const merged = { ...(builtinById.get(d.id) || {}), ...data, id: d.id };
      mergedMap.set(d.id, buildMetaItem(col, d.id, merged, 'firestore', includeMeta, includePreview));
    }

    const items = Array.from(mergedMap.values()).sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json({ collection: col, items });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to load catalog' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      collection: CatalogCollection;
      id?: string;
      duplicateFromId?: string;
      data?: Record<string, unknown>;
    };

    if (!ALLOWED_COLLECTIONS.includes(body.collection)) {
      return NextResponse.json({ error: 'Invalid collection' }, { status: 400 });
    }

    let seedData: Record<string, unknown> = body.data ? { ...body.data } : {};

    if (body.duplicateFromId) {
      const origSnap = await adminDb.collection(body.collection).doc(body.duplicateFromId).get();
      if (origSnap.exists) {
        seedData = { ...(origSnap.data() as Record<string, unknown>), ...seedData };
      } else {
        const builtin = getBuiltinList(body.collection).find(
          (b) => String(b.id) === body.duplicateFromId
        );
        if (!builtin) {
          return NextResponse.json({ error: 'Source asset not found for duplication' }, { status: 404 });
        }
        seedData = { ...builtin, ...seedData };
      }
      if (!body.data?.name) {
        seedData.name = `${String(seedData.name || body.duplicateFromId)} (Cópia)`;
      }
    }

    const rawId =
      body.id ||
      (body.duplicateFromId
        ? `${body.duplicateFromId}-copy-${Date.now().toString(36).slice(-4)}`
        : `${body.collection.replace(/_/g, '-')}-${Date.now().toString(36)}`);
    const slugId = rawId
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    if (!slugId) {
      return NextResponse.json({ error: 'Invalid slug id' }, { status: 400 });
    }

    const docRef = adminDb.collection(body.collection).doc(slugId);
    const existing = await docRef.get();
    if (existing.exists) {
      return NextResponse.json({ error: `Asset ID "${slugId}" already exists` }, { status: 409 });
    }

    const payloadToSave = stripUndefinedDeep({
      ...seedData,
      id: slugId,
      name: String(seedData.name || slugId),
      scope: 'global',
      isActive: seedData.isActive !== false,
      createdByAdminUid: session.uid,
      updatedByAdminUid: session.uid,
    });

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: body.collection,
        entityId: slugId,
        action: 'create',
        actor: { id: session.uid, type: 'admin', label: session.role },
        after: { name: payloadToSave.name, duplicateFromId: body.duplicateFromId || null },
        idempotencyKey: `catalog:post:${body.collection}:${slugId}`,
        reason: body.duplicateFromId
          ? `Duplicação de ${body.collection}/${body.duplicateFromId} → ${slugId}`
          : `Criação de novo ativo ${body.collection}/${slugId}`,
      },
      (tx) => {
        tx.set(docRef, {
          ...payloadToSave,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      }
    );

    invalidateCloudCatalogCache();
    await bumpAiEngineCacheRevision({ reason: `catalog_create:${body.collection}:${slugId}` });
    return NextResponse.json(
      { ok: true, collection: body.collection, id: slugId, item: payloadToSave },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[POST /api/admin/catalog] error:', err);
    return NextResponse.json({ error: 'Failed to create catalog asset' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      collection: CatalogCollection;
      id: string;
      isActive: boolean;
    };

    if (!ALLOWED_COLLECTIONS.includes(body.collection) || !body.id) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const docRef = adminDb.collection(body.collection).doc(body.id);
    const snap = await docRef.get();
    const prev = snap.exists
      ? (snap.data() || {})
      : (getBuiltinList(body.collection).find((b) => String(b.id) === body.id) || null);

    if (!prev) {
      return NextResponse.json({ error: 'Asset not found' }, { status: 404 });
    }

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: body.collection,
        entityId: body.id,
        action: 'status_change',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: { isActive: prev.isActive !== false },
        after: { isActive: body.isActive },
        idempotencyKey: `catalog:${body.collection}:${body.id}:${body.isActive}:${Date.now()}`,
        reason: body.isActive ? 'Ativo publicado no catálogo' : 'Ativo despublicado do catálogo',
      },
      (tx) => {
        tx.set(
          docRef,
          {
            ...(!snap.exists ? stripUndefinedDeep(prev) : {}),
            id: body.id,
            isActive: body.isActive,
            updatedByAdminUid: session.uid,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    );

    invalidateCloudCatalogCache();
    await bumpAiEngineCacheRevision({
      reason: `catalog_status:${body.collection}:${body.id}:${body.isActive ? 'active' : 'inactive'}`,
    });
    return NextResponse.json({ id: body.id, isActive: body.isActive });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Failed to update catalog asset' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      collection: CatalogCollection;
      id: string;
      data: Record<string, unknown>;
      forceRegenerateNarration?: boolean;
      reason?: string;
    };

    if (!ALLOWED_COLLECTIONS.includes(body.collection) || !body.id || !body.data || typeof body.data !== 'object') {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const docRef = adminDb.collection(body.collection).doc(body.id);
    const prevSnap = await docRef.get();
    const prev = prevSnap.exists ? prevSnap.data() || {} : {};

    let payloadToSave: Record<string, unknown> = stripUndefinedDeep({
      ...body.data,
      id: body.id,
      scope: body.data.scope || prev.scope || 'global',
      isActive: body.data.isActive !== false,
    });

    if (body.collection === 'video_models' && Array.isArray(payloadToSave.scenes)) {
      const syncedModel = await syncModelNarrationsToCloud(
        { ...(prev as Partial<VideoModelRecord>), ...(payloadToSave as Partial<VideoModelRecord>), id: body.id } as VideoModelRecord,
        { forceRegenerate: Boolean(body.forceRegenerateNarration) }
      );
      payloadToSave = stripUndefinedDeep({
        ...syncedModel,
        isActive: body.data.isActive !== false,
        scope: body.data.scope || prev.scope || 'global',
      });
    }

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: body.collection,
        entityId: body.id,
        action: prevSnap.exists ? 'update' : 'create',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: { name: prev.name || prev.id || body.id },
        after: { name: payloadToSave.name || body.id },
        idempotencyKey: `catalog:put:${body.collection}:${body.id}:${Date.now()}`,
        reason: body.reason || `Edição direta via Admin em ${body.collection}/${body.id}`,
      },
      (tx) => {
        tx.set(
          docRef,
          {
            ...payloadToSave,
            updatedByAdminUid: session.uid,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      }
    );

    invalidateCloudCatalogCache();
    await bumpAiEngineCacheRevision({ reason: `catalog_update:${body.collection}:${body.id}` });
    return NextResponse.json({
      ok: true,
      collection: body.collection,
      id: body.id,
      item: payloadToSave,
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[PUT /api/admin/catalog] error:', err);
    return NextResponse.json({ error: 'Failed to save catalog asset' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const col = searchParams.get('collection') as CatalogCollection;
    const id = searchParams.get('id')?.trim();
    const force = searchParams.get('force') === '1';

    if (!ALLOWED_COLLECTIONS.includes(col) || !id) {
      return NextResponse.json({ error: 'Missing collection or id' }, { status: 400 });
    }

    // Cross-reference check in video_models
    if (col !== 'video_models' && !force) {
      const modelsSnap = await adminDb.collection('video_models').limit(200).get();
      const allModels: Array<Record<string, unknown>> = [
        ...(BUILTIN_VIDEO_MODELS as unknown as Array<Record<string, unknown>>),
        ...modelsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
      ];
      const usedBy = new Set<string>();
      for (const m of allModels) {
        const mId = String(m.id || '');
        if (col === 'styles' && m.defaultStyleId === id) usedBy.add(mId);
        const scenes = Array.isArray(m.scenes) ? m.scenes : [];
        for (const s of scenes as Array<Record<string, unknown>>) {
          if (col === 'effects' && s.effectId === id) usedBy.add(mId);
          if (col === 'procedural_worlds' && s.worldId === id) usedBy.add(mId);
          if (
            col === 'procedural_characters' &&
            Array.isArray(s.characterBindings) &&
            (s.characterBindings as Array<Record<string, unknown>>).some((c) => c.characterId === id)
          ) {
            usedBy.add(mId);
          }
          if (
            col === 'procedural_objects' &&
            Array.isArray(s.propBindings) &&
            (s.propBindings as Array<Record<string, unknown>>).some((p) => p.propId === id)
          ) {
            usedBy.add(mId);
          }
        }
      }
      if (usedBy.size > 0) {
        return NextResponse.json(
          {
            error: 'Asset is referenced by active video models',
            usedBy: Array.from(usedBy),
            hint: 'Use isActive: false ou envie force=1 para confirmar exclusão.',
          },
          { status: 409 }
        );
      }
    }

    const docRef = adminDb.collection(col).doc(id);
    const snap = await docRef.get();

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: col,
        entityId: id,
        action: 'delete',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: snap.exists ? { name: snap.data()?.name || id } : null,
        after: null,
        idempotencyKey: `catalog:delete:${col}:${id}:${Date.now()}`,
        reason: `Exclusão de ativo ${col}/${id}${force ? ' (force)' : ''}`,
      },
      (tx) => {
        if (snap.exists) {
          tx.delete(docRef);
        }
      }
    );

    invalidateCloudCatalogCache();
    await bumpAiEngineCacheRevision({ reason: `catalog_delete:${col}:${id}` });
    return NextResponse.json({ ok: true, deleted: id, collection: col });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[DELETE /api/admin/catalog] error:', err);
    return NextResponse.json({ error: 'Failed to delete catalog asset' }, { status: 500 });
  }
}
