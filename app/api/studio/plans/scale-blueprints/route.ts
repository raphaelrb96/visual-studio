import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import type { ScaleVariableAxes, UserLockedPlanSpecs } from '@/lib/studio/plan-generation-client';
import type { AiProviderProfile } from '@/types/ai';

export const dynamic = 'force-dynamic';

function sanitizePlain(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.map((item) => sanitizePlain(item)).filter((item) => item !== undefined);
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (!k.trim() || v === undefined) continue;
    const cleaned = sanitizePlain(v);
    if (cleaned !== undefined) out[k] = cleaned;
  }
  return out;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const uid = String(searchParams.get('uid') || '').trim();
    const brandId = String(searchParams.get('brandId') || '').trim();
    const blueprintId = String(searchParams.get('blueprintId') || '').trim();

    if (!uid || !brandId) {
      return NextResponse.json(
        { ok: false, error: 'Parâmetros uid e brandId são obrigatórios.' },
        { status: 400 }
      );
    }

    const colRef = adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection('scale_blueprints');

    if (blueprintId) {
      const snap = await colRef.doc(blueprintId).get();
      if (!snap.exists) {
        return NextResponse.json({ ok: false, error: 'Receita de escala não encontrada.' }, { status: 404 });
      }
      return NextResponse.json({
        ok: true,
        blueprint: { id: snap.id, ...(snap.data() as Record<string, unknown>) },
      });
    }

    const snap = await colRef.orderBy('updatedAtMs', 'desc').limit(60).get().catch(async () => colRef.limit(60).get());
    const blueprints = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }))
      .sort((a, b) => Number((b as Record<string, unknown>).updatedAtMs || 0) - Number((a as Record<string, unknown>).updatedAtMs || 0));

    return NextResponse.json({ ok: true, count: blueprints.length, blueprints });
  } catch (err) {
    console.error('[GET /api/studio/plans/scale-blueprints] Erro:', err);
    return NextResponse.json({ ok: false, error: 'Erro ao carregar receitas de escala.' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      id?: string;
      uid?: string;
      brandId?: string;
      name?: string;
      description?: string;
      combinationMode?: 'zip_cycle' | 'cartesian';
      targetCount?: number;
      macroTheme?: string;
      defaultTopics?: string[];
      baseDraftSnapshot?: UserLockedPlanSpecs;
      variableAxes?: Partial<ScaleVariableAxes>;
      executionOptions?: {
        providerProfile?: AiProviderProfile;
        llmModel?: string;
        autoDispatchVideos?: boolean;
        videoExecutionMode?: 'auto' | 'manual';
      };
    };

    const uid = String(body.uid || '').trim();
    const brandId = String(body.brandId || '').trim();
    const name = String(body.name || '').trim();

    if (!uid || !brandId || !name) {
      return NextResponse.json(
        { ok: false, error: 'uid, brandId e nome da receita são obrigatórios.' },
        { status: 400 }
      );
    }

    const colRef = adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection('scale_blueprints');

    const axes = body.variableAxes || {};
    const normalizedAxes: ScaleVariableAxes = {
      styleIds: Array.isArray(axes.styleIds) ? axes.styleIds.map(String).filter(Boolean) : [],
      modelIds: Array.isArray(axes.modelIds) ? axes.modelIds.map(String).filter(Boolean) : [],
      effectGroups: Array.isArray(axes.effectGroups)
        ? axes.effectGroups
            .filter((g) => Array.isArray(g) && g.length > 0)
            .map((g) => g.map(String).filter(Boolean))
        : [],
      visualGenerationModes:
        Array.isArray(axes.visualGenerationModes) && axes.visualGenerationModes.length > 0
          ? axes.visualGenerationModes.filter((m): m is 'code' | 'generative' => m === 'code' || m === 'generative')
          : ['code'],
      durationsSec:
        Array.isArray(axes.durationsSec) && axes.durationsSec.length > 0
          ? axes.durationsSec.map(Number).filter((n) => Number.isFinite(n) && n >= 10)
          : [30],
      objectives: Array.isArray(axes.objectives) ? axes.objectives.map(String).filter(Boolean) : [],
      narrationTones: Array.isArray(axes.narrationTones) ? axes.narrationTones.map(String).filter(Boolean) : [],
      bgmTypes: Array.isArray(axes.bgmTypes) ? axes.bgmTypes.map(String).filter(Boolean) : [],
      bgmTrackIds: Array.isArray(axes.bgmTrackIds) ? axes.bgmTrackIds.map(String).filter(Boolean) : [],
    };

    const nowMs = Date.now();
    const docData = sanitizePlain({
      uid,
      brandId,
      name: name.slice(0, 90),
      description: String(body.description || '').trim().slice(0, 240),
      combinationMode: body.combinationMode === 'cartesian' ? 'cartesian' : 'zip_cycle',
      targetCount: Math.max(2, Math.min(200, Number(body.targetCount || 10))),
      macroTheme: String(body.macroTheme || '').trim(),
      defaultTopics: Array.isArray(body.defaultTopics)
        ? body.defaultTopics.map((t) => String(t).trim()).filter(Boolean).slice(0, 200)
        : [],
      baseDraftSnapshot: body.baseDraftSnapshot || {},
      variableAxes: normalizedAxes,
      executionOptions: {
        providerProfile: body.executionOptions?.providerProfile || 'self_hosted_oss',
        llmModel: String(body.executionOptions?.llmModel || 'qwen2.5-7b-instruct'),
        autoDispatchVideos: Boolean(body.executionOptions?.autoDispatchVideos),
        videoExecutionMode: body.executionOptions?.videoExecutionMode === 'manual' ? 'manual' : 'auto',
      },
      updatedAtMs: nowMs,
    }) as Record<string, unknown>;

    const existingId = String(body.id || '').trim();
    if (existingId) {
      await colRef.doc(existingId).set(
        {
          ...docData,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      const updatedSnap = await colRef.doc(existingId).get();
      return NextResponse.json({
        ok: true,
        blueprintId: existingId,
        blueprint: { id: existingId, ...(updatedSnap.data() as Record<string, unknown>) },
      });
    }

    const createdRef = await colRef.add({
      ...docData,
      runsCount: 0,
      lastRunBatchId: null,
      createdAtMs: nowMs,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
    return NextResponse.json({
      ok: true,
      blueprintId: createdRef.id,
      blueprint: { id: createdRef.id, ...docData, runsCount: 0, lastRunBatchId: null },
    });
  } catch (err) {
    console.error('[POST /api/studio/plans/scale-blueprints] Erro:', err);
    return NextResponse.json({ ok: false, error: 'Erro ao salvar receita de escala.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const uid = String(searchParams.get('uid') || '').trim();
    const brandId = String(searchParams.get('brandId') || '').trim();
    const blueprintId = String(searchParams.get('blueprintId') || '').trim();

    if (!uid || !brandId || !blueprintId) {
      return NextResponse.json(
        { ok: false, error: 'uid, brandId e blueprintId são obrigatórios.' },
        { status: 400 }
      );
    }

    await adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection('scale_blueprints')
      .doc(blueprintId)
      .delete();

    return NextResponse.json({ ok: true, deletedId: blueprintId });
  } catch (err) {
    console.error('[DELETE /api/studio/plans/scale-blueprints] Erro:', err);
    return NextResponse.json({ ok: false, error: 'Erro ao excluir receita de escala.' }, { status: 500 });
  }
}
