import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  BUILTIN_PROCEDURAL_OBJECTS,
  type ProceduralObjectBlueprint,
} from '@/lib/procedural-world/objects';

export const dynamic = 'force-dynamic';

/**
 * GET /api/studio/objects
 * Retorna o catálogo completo de Objetos 2D / 3D Procedural / 3D GLTF / Ultra-Realista Cutout.
 */
export async function GET() {
  try {
    const snap = await adminDb.collection('procedural_objects').get();
    const byId = new Map<string, ProceduralObjectBlueprint>();

    for (const item of BUILTIN_PROCEDURAL_OBJECTS) {
      byId.set(item.id, item);
    }
    snap.docs.forEach((docSnap) => {
      const data = docSnap.data() as Partial<ProceduralObjectBlueprint>;
      if (data && data.kind) {
        byId.set(docSnap.id, {
          ...(data as ProceduralObjectBlueprint),
          id: docSnap.id,
        });
      }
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

/**
 * POST /api/studio/objects
 * - { action: 'seed_builtin' }: sincroniza os 16 objetos no Firestore `procedural_objects`.
 * - { object: ProceduralObjectBlueprint }: cria ou atualiza um objeto customizado (usuário/IA).
 */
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
            schemaVersion: '1.0.0',
            source: 'builtin',
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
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
      };
      await adminDb.collection('procedural_objects').doc(id).set(
        {
          ...record,
          schemaVersion: '1.0.0',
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
