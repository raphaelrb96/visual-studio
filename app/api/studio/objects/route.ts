import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  BUILTIN_PROCEDURAL_OBJECTS,
  type ProceduralObjectBlueprint,
} from '@/lib/procedural-world/objects';

export const dynamic = 'force-dynamic';

const DEPRECATED_3D_BUILTIN_OBJECT_IDS = new Set([
  'obj-retro-tv-3d',
  'obj-vintage-radio-3d',
  'obj-cinema-lantern-3d',
  'obj-scifi-helmet-3d',
]);

/**
 * GET /api/studio/objects
 * Retorna o catálogo completo de Objetos 2D Editorial Dual-Color + Iconify CC0 + Cutouts Reais.
 */
export async function GET(req: NextRequest) {
  try {
    const includeInactive = new URL(req.url).searchParams.get('includeInactive') === '1';
    const snap = await adminDb.collection('procedural_objects').get();
    const byId = new Map<string, ProceduralObjectBlueprint>();

    for (const item of BUILTIN_PROCEDURAL_OBJECTS) {
      byId.set(item.id, item);
    }

    snap.docs.forEach((docSnap) => {
      const data = docSnap.data() as Partial<ProceduralObjectBlueprint> & {
        source?: string;
        schemaVersion?: string;
        isActive?: boolean;
      };
      if (!includeInactive && data?.isActive === false) {
        byId.delete(docSnap.id);
        return;
      }
      if (!data || !data.kind) return;
      if (DEPRECATED_3D_BUILTIN_OBJECT_IDS.has(docSnap.id) && data.source === 'builtin') return;

      byId.set(docSnap.id, {
        ...(byId.get(docSnap.id) || ({} as ProceduralObjectBlueprint)),
        ...(data as ProceduralObjectBlueprint),
        id: docSnap.id,
        renderMode:
          data.renderMode === 'ultrarealistic-cutout' ? 'ultrarealistic-cutout' : '2d-vector',
        scope: data.scope || (data.brandId ? 'brand' : 'global'),
      });
    });

    return NextResponse.json({
      ok: true,
      objects: Array.from(byId.values()),
      count: byId.size,
    });
  } catch (err) {
    console.error('[GET /api/studio/objects] fallback builtin:', err);
    return NextResponse.json({
      ok: true,
      objects: BUILTIN_PROCEDURAL_OBJECTS,
      count: BUILTIN_PROCEDURAL_OBJECTS.length,
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      object?: ProceduralObjectBlueprint;
    };

    if (body?.action === 'seed_builtin') {
      const batch = adminDb.batch();
      for (const obj of BUILTIN_PROCEDURAL_OBJECTS) {
        batch.set(
          adminDb.collection('procedural_objects').doc(obj.id),
          {
            ...obj,
            schemaVersion: '9.0.0',
            source: 'builtin',
            scope: 'global',
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: false }
        );
      }
      for (const oldId of DEPRECATED_3D_BUILTIN_OBJECT_IDS) {
        batch.delete(adminDb.collection('procedural_objects').doc(oldId));
      }
      await batch.commit();
      return NextResponse.json({
        ok: true,
        seeded: BUILTIN_PROCEDURAL_OBJECTS.length,
      });
    }

    if (body?.object && body.object.kind) {
      const id = (body.object.id || `obj-custom-${Date.now()}`)
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .slice(0, 64);
      const record: ProceduralObjectBlueprint = {
        ...body.object,
        id,
        renderMode:
          body.object.renderMode === 'ultrarealistic-cutout'
            ? 'ultrarealistic-cutout'
            : '2d-vector',
        scope: body.object.scope || (body.object.brandId ? 'brand' : 'global'),
      };
      await adminDb.collection('procedural_objects').doc(id).set(
        {
          ...record,
          schemaVersion: '9.0.0',
          source: 'custom',
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      return NextResponse.json({ ok: true, id, object: record });
    }

    return NextResponse.json(
      { ok: false, error: 'Informe action="seed_builtin" ou object válido.' },
      { status: 400 }
    );
  } catch (err) {
    console.error('[POST /api/studio/objects] Erro:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro interno' },
      { status: 500 }
    );
  }
}
