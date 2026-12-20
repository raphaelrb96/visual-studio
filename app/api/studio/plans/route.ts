import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { STUDIO_EFFECT_PRESETS } from '@/lib/effect-presets';

const VALID_PRESET_IDS = new Set(STUDIO_EFFECT_PRESETS.map((p) => p.id));

const PERSONA_MAP: Record<string, string> = {
  revendedor_iniciante: 'Revendedor Iniciante',
  revendedor_profissional: 'Revendedor Profissional',
  lojista: 'Lojista',
};

const FUNNEL_MAP: Record<string, string> = {
  topo_descoberta: 'Topo',
  topo: 'Topo',
  meio_consideracao: 'Meio',
  meio: 'Meio',
  fundo_conversao: 'Fundo',
  fundo: 'Fundo',
};

function sanitizePlanPayload(raw: Record<string, unknown>, uid: string, brandId: string) {
  const strategyRaw = (raw.strategy as Record<string, unknown> | undefined) || {};
  const rawPersona = String(strategyRaw.persona || '');
  const rawFunnel = String(strategyRaw.funnel_stage || '');

  const strategy = {
    pillar: strategyRaw.pillar ? String(strategyRaw.pillar) : 'growth_ia',
    persona: PERSONA_MAP[rawPersona.toLowerCase()] || rawPersona || 'Revendedor Iniciante',
    funnel_stage: FUNNEL_MAP[rawFunnel.toLowerCase()] || rawFunnel || 'Topo',
  };

  const pcRaw = (raw.production_config as Record<string, unknown> | undefined) || {};
  const durationSec = Number(pcRaw.duration_sec || raw.durationSec || 60);
  const rawSceneDur = Number(pcRaw.scene_duration_sec || raw.sceneDurationSec || 5);
  const sceneDurationSec = Math.min(10, Math.max(1, Number.isNaN(rawSceneDur) ? 5 : rawSceneDur));
  const aspectRatio = String(pcRaw.aspect_ratio || '9:16');
  const fps = Number(pcRaw.fps || 30);

  const vaultRaw = (raw.vault_refs as Record<string, unknown> | undefined) || {};
  const rawPresets = Array.isArray(vaultRaw.presets) ? vaultRaw.presets : [];
  const validPresets = rawPresets
    .map((p) => String(p).replace(/^\//, '').trim())
    .filter((id) => VALID_PRESET_IDS.has(id));

  const scenes = Array.isArray(raw.scenes)
    ? raw.scenes
    : Array.isArray(raw.beats)
      ? raw.beats
      : [];
  const rawSelectedEffects = Array.isArray(raw.selectedEffectIds)
    ? raw.selectedEffectIds.map((x) => String(x).replace(/^\//, '').trim()).filter(Boolean)
    : [];
  const resolvedModelId = (raw.modelId || raw.videoModelId)
    ? String(raw.modelId || raw.videoModelId).trim()
    : null;

  return {
    schema_version: '5.3.0',
    uid,
    userId: uid,
    brandId: String(raw.brandId || brandId),
    styleId: String(raw.styleId || 'neon-line'),
    modelId: resolvedModelId,
    selectedEffectIds: rawSelectedEffects.length > 0 ? rawSelectedEffects : validPresets,
    title: String(raw.title || 'Novo Planejamento IA').trim(),
    idea: String(raw.idea || raw.briefing || raw.title || '').trim(),
    fullNarration: String(raw.fullNarration || '').trim(),
    generatedPrompt: String(raw.generatedPrompt || ''),
    priority: raw.priority === 'high' || raw.priority === 'low' ? raw.priority : 'normal',
    order: typeof raw.order === 'number' ? raw.order : Date.now(),
    status: raw.status === 'draft' ? 'draft' : 'ready',
    scheduledFor: raw.scheduledFor ? String(raw.scheduledFor) : null,
    outputFilename: raw.outputFilename ? String(raw.outputFilename) : null,
    strategy,
    production_config: {
      ...pcRaw,
      duration_sec: durationSec,
      scene_duration_sec: sceneDurationSec,
      aspect_ratio: aspectRatio,
      resolution: String(pcRaw.resolution || (aspectRatio === '16:9' ? '1920x1080' : '1080x1920')),
      fps,
      pace: String(pcRaw.pace || 'dynamic_1s_microcuts'),
    },
    vault_refs: {
      ...vaultRaw,
      presets: validPresets.length > 0 ? validPresets : ['glass-widgets', 'todo', 'split-headline'],
    },
    manifestAssets: Array.isArray(raw.manifestAssets) ? raw.manifestAssets : [],
    attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
    customOptions:
      raw.customOptions && typeof raw.customOptions === 'object' ? raw.customOptions : null,
    scenes,
    beats: scenes,
    sourceCollection: 'plans',
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      uid?: string;
      brandId?: string;
      plan?: Record<string, unknown>;
      plans?: Array<Record<string, unknown>>;
    };

    const uid = String(body.uid || '').trim();
    const brandId = String(body.brandId || '').trim();
    if (!uid || !brandId) {
      return NextResponse.json(
        { error: 'uid e brandId são obrigatórios' },
        { status: 400 }
      );
    }

    const brandRef = adminDb.collection('users').doc(uid).collection('brands').doc(brandId);
    const brandSnap = await brandRef.get();
    if (!brandSnap.exists) {
      return NextResponse.json(
        { error: `Marca "${brandId}" não encontrada para este uid` },
        { status: 404 }
      );
    }

    const incomingList = Array.isArray(body.plans)
      ? body.plans
      : body.plan && typeof body.plan === 'object'
        ? [body.plan]
        : [];

    if (incomingList.length === 0) {
      return NextResponse.json(
        { error: 'Envie "plan" (objeto) ou "plans" (array de objetos)' },
        { status: 400 }
      );
    }

    const plansCol = brandRef.collection('plans');
    const savedIds: string[] = [];

    for (const rawPlan of incomingList) {
      const sanitized = sanitizePlanPayload(rawPlan, uid, brandId);
      const customId = typeof rawPlan.id === 'string' && rawPlan.id.trim() ? rawPlan.id.trim() : null;
      if (customId) {
        await plansCol.doc(customId).set(
          {
            ...sanitized,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        savedIds.push(customId);
      } else {
        const ref = await plansCol.add({
          ...sanitized,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });
        savedIds.push(ref.id);
      }
    }

    return NextResponse.json({
      ok: true,
      uid,
      brandId,
      savedCount: savedIds.length,
      planIds: savedIds,
    });
  } catch (err) {
    console.error('[POST /api/studio/plans] error:', err);
    return NextResponse.json(
      { error: 'Erro ao salvar planejamento(s) no Firestore' },
      { status: 500 }
    );
  }
}
