import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { BUILTIN_VIDEO_MODELS, type VideoModelRecord } from '@/lib/video-models';
import { syncModelNarrationsToCloud } from '@/lib/server/model-narration-cloud';

export const dynamic = 'force-dynamic';

/**
 * GET /api/studio/models
 * Cloud-First (v11.9): Firestore `video_models` é a fonte da verdade em tempo real.
 * Qualquer edição feita no Aplicativo do ADM (texto, cena, narração, estilo, status isActive)
 * surte efeito imediato em toda a plataforma; BUILTIN_VIDEO_MODELS atua apenas como fallback de seed inicial.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const modelId = searchParams.get('id')?.trim();
    const brandIdFilter = searchParams.get('brandId')?.trim() || '';
    const includeInactive = searchParams.get('includeInactive') === '1';

    const builtinMap = new Map<string, VideoModelRecord>(
      BUILTIN_VIDEO_MODELS.map((m) => [m.id, m])
    );

    if (modelId) {
      const builtin = builtinMap.get(modelId);
      const docSnap = await adminDb.collection('video_models').doc(modelId).get();
      if (docSnap.exists) {
        const data = docSnap.data() as Partial<VideoModelRecord> & { isActive?: boolean };
        if (!includeInactive && data.isActive === false) {
          return NextResponse.json({ error: 'Modelo de vídeo desativado.' }, { status: 404 });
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
        isActive?: boolean;
      };
      if (!includeInactive && data.isActive === false) {
        merged.delete(d.id);
        continue;
      }
      if (data.scope === 'brand' && (!brandIdFilter || data.brandId !== brandIdFilter)) {
        continue;
      }
      const builtin = builtinMap.get(d.id);
      merged.set(d.id, { ...(builtin || ({} as VideoModelRecord)), ...data, id: d.id } as VideoModelRecord);
    }

    const models = Array.from(merged.values());
    return NextResponse.json({ ok: true, count: models.length, models });
  } catch (error) {
    console.error('[GET /api/studio/models] fallback builtin:', error);
    return NextResponse.json({
      ok: true,
      count: BUILTIN_VIDEO_MODELS.length,
      models: BUILTIN_VIDEO_MODELS,
    });
  }
}

/**
 * POST /api/studio/models
 * Salva/atualiza modelos no Cloud Firestore sincronizando automaticamente qualquer narração
 * alterada para o Firebase Storage (`syncModelNarrationsToCloud` — Narrativa-Primeiro).
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      models?: VideoModelRecord[];
      model?: VideoModelRecord;
      forceRegenerateNarration?: boolean;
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

    const savedModels: VideoModelRecord[] = [];
    for (const rawModel of list) {
      const synced = await syncModelNarrationsToCloud(rawModel, {
        forceRegenerate: Boolean(body.forceRegenerateNarration),
      });
      await adminDb
        .collection('video_models')
        .doc(synced.id)
        .set(
          {
            ...synced,
            schemaVersion: synced.schemaVersion || '2.0.0',
            isActive: true,
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      savedModels.push(synced);
    }

    return NextResponse.json({ ok: true, saved: savedModels.length, models: savedModels });
  } catch (error) {
    console.error('[POST /api/studio/models] Erro:', error);
    return NextResponse.json({ error: 'Erro ao salvar modelos de vídeo.' }, { status: 500 });
  }
}
