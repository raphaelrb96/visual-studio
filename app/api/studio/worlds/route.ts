import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  BUILTIN_PROCEDURAL_WORLDS,
  type EnvironmentBlueprint,
} from '@/lib/procedural-world/environments';

export const dynamic = 'force-dynamic';

/**
 * GET /api/studio/worlds
 * Retorna o catálogo completo de Ambientes 2D Paralaxe Dual-Color (Globais da Plataforma + Customizados por Marca).
 */
export async function GET() {
  try {
    const snap = await adminDb.collection('procedural_worlds').get();
    const byId = new Map<string, EnvironmentBlueprint>();
    const builtinIds = new Set(BUILTIN_PROCEDURAL_WORLDS.map((w) => w.id));

    for (const w of BUILTIN_PROCEDURAL_WORLDS) {
      byId.set(w.id, w);
    }

    snap.docs.forEach((docSnap) => {
      const data = docSnap.data() as Partial<EnvironmentBlueprint> & {
        source?: string;
        schemaVersion?: string;
      };
      if (!data || !data.preset) return;

      // Mantém definições v9.0 2D atualizadas sobre documentos legados v7/v8 3D builtin
      if (builtinIds.has(docSnap.id) && data.source === 'builtin' && data.schemaVersion !== '9.0.0') {
        return;
      }

      const normalizedMode =
        data.renderMode === 'ultrarealistic-photo-2.5d' ||
        data.renderMode === 'ultrarealistic-video-bg' ||
        data.renderMode === 'fictional-stylized'
          ? data.renderMode
          : '2d-parallax';

      byId.set(docSnap.id, {
        ...(data as EnvironmentBlueprint),
        id: docSnap.id,
        mode: '2d',
        renderMode: normalizedMode,
        scope: data.scope || (data.brandId ? 'brand' : 'global'),
      });
    });

    return NextResponse.json({
      ok: true,
      worlds: Array.from(byId.values()),
      count: byId.size,
    });
  } catch (err) {
    console.error('[GET /api/studio/worlds] fallback builtin:', err);
    return NextResponse.json({
      ok: true,
      worlds: BUILTIN_PROCEDURAL_WORLDS,
      count: BUILTIN_PROCEDURAL_WORLDS.length,
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      world?: EnvironmentBlueprint;
    };

    if (body?.action === 'seed_builtin') {
      const batch = adminDb.batch();
      for (const w of BUILTIN_PROCEDURAL_WORLDS) {
        batch.set(
          adminDb.collection('procedural_worlds').doc(w.id),
          {
            ...w,
            schemaVersion: '9.0.0',
            source: 'builtin',
            scope: 'global',
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: false }
        );
      }
      await batch.commit();
      return NextResponse.json({
        ok: true,
        seeded: BUILTIN_PROCEDURAL_WORLDS.length,
      });
    }

    if (body?.world && body.world.preset) {
      const id = (body.world.id || `world-custom-${Date.now()}`)
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .slice(0, 64);
      const record: EnvironmentBlueprint = {
        ...body.world,
        id,
        mode: '2d',
        scope: body.world.scope || (body.world.brandId ? 'brand' : 'global'),
      };
      await adminDb.collection('procedural_worlds').doc(id).set(
        {
          ...record,
          schemaVersion: '9.0.0',
          source: 'custom',
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      return NextResponse.json({ ok: true, id, world: record });
    }

    return NextResponse.json(
      { ok: false, error: 'Informe action="seed_builtin" ou world válido.' },
      { status: 400 }
    );
  } catch (err) {
    console.error('[POST /api/studio/worlds] Erro:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro interno' },
      { status: 500 }
    );
  }
}
