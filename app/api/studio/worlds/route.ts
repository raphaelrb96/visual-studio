import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  BUILTIN_PROCEDURAL_WORLDS,
  type EnvironmentBlueprint,
} from '@/lib/procedural-world/environments';

export const dynamic = 'force-dynamic';

const WORLD_CATALOG_VERSION = '11.7.0';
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

/**
 * GET /api/studio/worlds
 * Cloud-First (v11.9): Firestore `procedural_worlds` tem prioridade total sobre fallbacks locais,
 * garantindo que qualquer edição feita pelo Aplicativo do ADM surta efeito imediato.
 */
export async function GET(req: NextRequest) {
  try {
    const includeInactive = new URL(req.url).searchParams.get('includeInactive') === '1';
    const snap = await adminDb.collection('procedural_worlds').get();
    const byId = new Map<string, EnvironmentBlueprint>();

    for (const w of BUILTIN_PROCEDURAL_WORLDS) {
      byId.set(w.id, w);
    }

    snap.docs.forEach((docSnap) => {
      const data = docSnap.data() as Partial<EnvironmentBlueprint> & {
        source?: string;
        schemaVersion?: string;
        isActive?: boolean;
      };
      if (!includeInactive && data?.isActive === false) {
        byId.delete(docSnap.id);
        return;
      }
      if (!data || !data.preset) return;

      // Ignora apenas documentos legados aposentados (clip-art v7/v8/v9) que não sejam customizados
      if (LEGACY_RETIRED_BUILTIN_WORLD_IDS.has(docSnap.id) && !data.brandId && data.source !== 'custom') {
        return;
      }

      const normalizedMode =
        data.renderMode === 'ultrarealistic-photo-2.5d' ||
        data.renderMode === 'ultrarealistic-video-bg' ||
        data.renderMode === 'fictional-stylized'
          ? data.renderMode
          : '2d-parallax';

      byId.set(docSnap.id, {
        ...(byId.get(docSnap.id) || ({} as EnvironmentBlueprint)),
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
            schemaVersion: WORLD_CATALOG_VERSION,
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
          schemaVersion: WORLD_CATALOG_VERSION,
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
