import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  BUILTIN_PROCEDURAL_CHARACTERS,
  type CharacterBlueprint,
} from '@/lib/procedural-world/characters';

export const dynamic = 'force-dynamic';

const DEPRECATED_3D_BUILTIN_CHAR_IDS = new Set([
  'char-xbot-cyber',
  'char-soldier-doc',
  'char-michelle-host',
  'char-vrm-anime-avatar',
  'char-3d-avatar-gltf',
]);

/**
 * GET /api/studio/characters
 * Retorna o catálogo completo de Personagens 2D Editorial Dual-Color (com 6 Visemas PT-BR) + Avatares Reais.
 */
export async function GET(req: NextRequest) {
  try {
    const includeInactive = new URL(req.url).searchParams.get('includeInactive') === '1';
    const snap = await adminDb.collection('procedural_characters').get();
    const byId = new Map<string, CharacterBlueprint>();

    for (const c of BUILTIN_PROCEDURAL_CHARACTERS) {
      byId.set(c.id, c);
    }

    snap.docs.forEach((docSnap) => {
      const data = docSnap.data() as Partial<CharacterBlueprint> & {
        source?: string;
        schemaVersion?: string;
        isActive?: boolean;
      };
      if (!includeInactive && data?.isActive === false) {
        byId.delete(docSnap.id);
        return;
      }
      if (!data || !data.archetype) return;
      if (DEPRECATED_3D_BUILTIN_CHAR_IDS.has(docSnap.id) && data.source === 'builtin') return;

      const normalizedMode =
        data.renderMode === 'ultrarealistic-photo-rig' ||
        data.renderMode === 'ultrarealistic-video-avatar'
          ? data.renderMode
          : '2d-vector-rig';

      byId.set(docSnap.id, {
        ...(byId.get(docSnap.id) || ({} as CharacterBlueprint)),
        ...(data as CharacterBlueprint),
        id: docSnap.id,
        renderMode: normalizedMode,
        scope: data.scope || (data.brandId ? 'brand' : 'global'),
      });
    });

    return NextResponse.json({
      ok: true,
      characters: Array.from(byId.values()),
      count: byId.size,
    });
  } catch (err) {
    console.error('[GET /api/studio/characters] fallback builtin:', err);
    return NextResponse.json({
      ok: true,
      characters: BUILTIN_PROCEDURAL_CHARACTERS,
      count: BUILTIN_PROCEDURAL_CHARACTERS.length,
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      character?: CharacterBlueprint;
    };

    if (body?.action === 'seed_builtin') {
      const batch = adminDb.batch();
      for (const ch of BUILTIN_PROCEDURAL_CHARACTERS) {
        batch.set(
          adminDb.collection('procedural_characters').doc(ch.id),
          {
            ...ch,
            schemaVersion: '9.0.0',
            source: 'builtin',
            scope: 'global',
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: false }
        );
      }
      for (const oldId of DEPRECATED_3D_BUILTIN_CHAR_IDS) {
        batch.delete(adminDb.collection('procedural_characters').doc(oldId));
      }
      await batch.commit();
      return NextResponse.json({
        ok: true,
        seeded: BUILTIN_PROCEDURAL_CHARACTERS.length,
      });
    }

    if (body?.character && body.character.archetype) {
      const id = (body.character.id || `char-custom-${Date.now()}`)
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .slice(0, 64);
      const record: CharacterBlueprint = {
        ...body.character,
        id,
        renderMode:
          body.character.renderMode === 'ultrarealistic-photo-rig' ||
          body.character.renderMode === 'ultrarealistic-video-avatar'
            ? body.character.renderMode
            : '2d-vector-rig',
        scope: body.character.scope || (body.character.brandId ? 'brand' : 'global'),
      };
      await adminDb.collection('procedural_characters').doc(id).set(
        {
          ...record,
          schemaVersion: '9.0.0',
          source: 'custom',
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      return NextResponse.json({ ok: true, id, character: record });
    }

    return NextResponse.json(
      { ok: false, error: 'Informe action="seed_builtin" ou character válido.' },
      { status: 400 }
    );
  } catch (err) {
    console.error('[POST /api/studio/characters] Erro:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro interno' },
      { status: 500 }
    );
  }
}
