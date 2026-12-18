import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { BUILTIN_VIDEO_MODELS, type VideoModelRecord } from '@/lib/video-models';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const modelId = searchParams.get('id')?.trim();
    const brandIdFilter = searchParams.get('brandId')?.trim() || '';

    const builtinMap = new Map<string, VideoModelRecord>(
      BUILTIN_VIDEO_MODELS.map((m) => [m.id, m])
    );

    if (modelId) {
      const docSnap = await adminDb.collection('video_models').doc(modelId).get();
      if (docSnap.exists) {
        return NextResponse.json({
          ok: true,
          model: { ...(builtinMap.get(modelId) || {}), ...docSnap.data(), id: docSnap.id },
        });
      }
      const fallback = builtinMap.get(modelId);
      if (fallback) return NextResponse.json({ ok: true, model: fallback });
      return NextResponse.json({ error: 'Modelo de vídeo não encontrado.' }, { status: 404 });
    }

    const snap = await adminDb.collection('video_models').get();
    const merged = new Map<string, VideoModelRecord>();
    for (const m of BUILTIN_VIDEO_MODELS) merged.set(m.id, m);
    for (const d of snap.docs) {
      const data = d.data() as Partial<VideoModelRecord> & { scope?: string; brandId?: string | null };
      if (data.scope === 'brand' && (!brandIdFilter || data.brandId !== brandIdFilter)) {
        continue;
      }
      merged.set(d.id, { ...(builtinMap.get(d.id) || ({} as VideoModelRecord)), ...data, id: d.id } as VideoModelRecord);
    }

    const models = Array.from(merged.values());
    return NextResponse.json({ ok: true, count: models.length, models });
  } catch (error) {
    console.error('[GET /api/studio/models] Erro:', error);
    return NextResponse.json({ error: 'Erro ao listar modelos de vídeo.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      models?: VideoModelRecord[];
      model?: VideoModelRecord;
    };

    const list =
      body.action === 'seed_models'
        ? BUILTIN_VIDEO_MODELS
        : Array.isArray(body.models)
          ? body.models
          : body.model
            ? [body.model]
            : [];

    if (list.length === 0) {
      return NextResponse.json({ error: 'Nenhum modelo enviado.' }, { status: 400 });
    }

    const batch = adminDb.batch();
    for (const m of list) {
      const ref = adminDb.collection('video_models').doc(m.id);
      batch.set(
        ref,
        {
          ...m,
          schemaVersion: '1.0.0',
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();

    return NextResponse.json({ ok: true, saved: list.length });
  } catch (error) {
    console.error('[POST /api/studio/models] Erro:', error);
    return NextResponse.json({ error: 'Erro ao salvar modelos de vídeo.' }, { status: 500 });
  }
}
