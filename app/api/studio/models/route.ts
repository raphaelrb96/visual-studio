import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { BUILTIN_VIDEO_MODELS, type VideoModelRecord } from '@/lib/video-models';

const BUILTIN_MODELS_CATALOG_REVISION = 'v11.6';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const modelId = searchParams.get('id')?.trim();
    const brandIdFilter = searchParams.get('brandId')?.trim() || '';

    const builtinMap = new Map<string, VideoModelRecord>(
      BUILTIN_VIDEO_MODELS.map((m) => [m.id, m])
    );

    if (modelId) {
      const builtin = builtinMap.get(modelId);
      const docSnap = await adminDb.collection('video_models').doc(modelId).get();
      if (docSnap.exists) {
        const data = docSnap.data() as Partial<VideoModelRecord> & { catalogRevision?: string };
        // Para modelos nativos da plataforma, sempre garante a revisão v11.4 reconstruída se o documento no banco for legado
        if (builtin && data.catalogRevision !== BUILTIN_MODELS_CATALOG_REVISION) {
          return NextResponse.json({ ok: true, model: builtin });
        }
        return NextResponse.json({
          ok: true,
          model: { ...(builtin || {}), ...data, id: docSnap.id },
        });
      }
      if (builtin) return NextResponse.json({ ok: true, model: builtin });
      return NextResponse.json({ error: 'Modelo de vídeo não encontrado.' }, { status: 404 });
    }

    const snap = await adminDb.collection('video_models').get();
    const merged = new Map<string, VideoModelRecord>();
    for (const m of BUILTIN_VIDEO_MODELS) merged.set(m.id, m);
    for (const d of snap.docs) {
      const data = d.data() as Partial<VideoModelRecord> & {
        scope?: string;
        brandId?: string | null;
        catalogRevision?: string;
      };
      if (data.scope === 'brand' && (!brandIdFilter || data.brandId !== brandIdFilter)) {
        continue;
      }
      const builtin = builtinMap.get(d.id);
      if (builtin && data.catalogRevision !== BUILTIN_MODELS_CATALOG_REVISION) {
        merged.set(d.id, builtin);
        continue;
      }
      merged.set(d.id, { ...(builtin || ({} as VideoModelRecord)), ...data, id: d.id } as VideoModelRecord);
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
          schemaVersion: m.schemaVersion || '2.0.0',
          catalogRevision: BUILTIN_MODELS_CATALOG_REVISION,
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
