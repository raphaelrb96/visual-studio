import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  BUILTIN_ANIMATED_TEXT_PRESETS,
  CAPTION_THEMES,
  type AnimatedTextPresetRecord,
} from '@/lib/animated-text';

export const dynamic = 'force-dynamic';

/**
 * GET /api/studio/animated-texts
 * Retorna o catálogo unificado (Firestore `animated_texts` + built-ins) e os 10 temas de legenda.
 */
export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const brandIdFilter = url.searchParams.get('brandId')?.trim() || '';
    const includeInactive = url.searchParams.get('includeInactive') === '1';
    const snap = await adminDb.collection('animated_texts').get();
    const byId = new Map<string, AnimatedTextPresetRecord>();

    for (const preset of BUILTIN_ANIMATED_TEXT_PRESETS) {
      byId.set(preset.id, preset);
    }
    snap.docs.forEach((docSnap) => {
      const data = docSnap.data() as Partial<AnimatedTextPresetRecord> & {
        scope?: string;
        brandId?: string | null;
        isActive?: boolean;
      };
      if (!includeInactive && data?.isActive === false) {
        byId.delete(docSnap.id);
        return;
      }
      if (data.scope === 'brand' && (!brandIdFilter || data.brandId !== brandIdFilter)) {
        return;
      }
      if (data && data.layer) {
        byId.set(docSnap.id, {
          ...(byId.get(docSnap.id) || ({} as AnimatedTextPresetRecord)),
          ...(data as AnimatedTextPresetRecord),
          id: docSnap.id,
        });
      }
    });

    return NextResponse.json({
      ok: true,
      presets: Array.from(byId.values()),
      themes: Object.values(CAPTION_THEMES),
      count: byId.size,
    });
  } catch (err) {
    console.error('[GET /api/studio/animated-texts] fallback builtin:', err);
    return NextResponse.json({
      ok: true,
      presets: BUILTIN_ANIMATED_TEXT_PRESETS,
      themes: Object.values(CAPTION_THEMES),
      count: BUILTIN_ANIMATED_TEXT_PRESETS.length,
    });
  }
}

/**
 * POST /api/studio/animated-texts
 * - { action: 'seed_builtin' }: sincroniza os 14 presets no Firestore `animated_texts`.
 * - { preset: AnimatedTextPresetRecord }: cria ou atualiza um preset customizado.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      preset?: AnimatedTextPresetRecord;
    };

    if (body?.action === 'seed_builtin') {
      const batch = adminDb.batch();
      for (const preset of BUILTIN_ANIMATED_TEXT_PRESETS) {
        batch.set(
          adminDb.collection('animated_texts').doc(preset.id),
          {
            ...preset,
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
        seeded: BUILTIN_ANIMATED_TEXT_PRESETS.length,
      });
    }

    if (body?.preset && body.preset.layer) {
      const id =
        (body.preset.id || `txt-custom-${Date.now()}`)
          .toLowerCase()
          .replace(/[^a-z0-9-_]/g, '-')
          .slice(0, 64);
      const record: AnimatedTextPresetRecord = {
        ...body.preset,
        id,
      };
      await adminDb.collection('animated_texts').doc(id).set(
        {
          ...record,
          schemaVersion: '1.0.0',
          source: 'custom',
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      return NextResponse.json({ ok: true, id, preset: record });
    }

    return NextResponse.json(
      { ok: false, error: 'Informe action="seed_builtin" ou preset válido.' },
      { status: 400 }
    );
  } catch (err) {
    console.error('[POST /api/studio/animated-texts] Erro:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro interno' },
      { status: 500 }
    );
  }
}
