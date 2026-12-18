import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  BUILTIN_PROCEDURAL_CHARACTERS,
  type CharacterBlueprint,
} from '@/lib/procedural-world/characters';

export const dynamic = 'force-dynamic';

/**
 * GET /api/studio/characters
 * Retorna o catálogo completo de Personagens (2D Vector Rig, 3D Procedural Rig, 3D GLTF Avatar, Ultra-Realista Foto/Vídeo).
 */
export async function GET() {
  try {
    const snap = await adminDb.collection('procedural_characters').get();
    const byId = new Map<string, CharacterBlueprint>();

    for (const c of BUILTIN_PROCEDURAL_CHARACTERS) {
      byId.set(c.id, c);
    }
    snap.docs.forEach((docSnap) => {
      const data = docSnap.data() as Partial<CharacterBlueprint>;
      if (data && data.archetype) {
        byId.set(docSnap.id, {
          ...(data as CharacterBlueprint),
          id: docSnap.id,
        });
      }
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

/**
 * POST /api/studio/characters
 * - { action: 'seed_builtin' }: sincroniza os 10 personagens no Firestore `procedural_characters`.
 * - { character: CharacterBlueprint }: cria ou atualiza um personagem customizado (usuário/IA).
 */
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
      };
      await adminDb.collection('procedural_characters').doc(id).set(
        {
          ...record,
          schemaVersion: '1.0.0',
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
