import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { verifyStudioBearerAuth } from '@/lib/server/verify-auth';
import type {
  MicrojobArtifactRecord,
  MicrojobGraphState,
  TempModelArtifact,
} from '@/lib/microjobs/types';

export const dynamic = 'force-dynamic';

/**
 * POST /api/studio/microjobs/select-artifact
 * Define um artefato digital específico (ex.: Narração #4, Trilha BGM #2, Modelo Temporário #3)
 * como a Escolha Oficial global deste Trabalho para todas as etapas seguintes + Editor NLE.
 * Opcionalmente salva a voz escolhida como padrão global da Marca (defaultVoice).
 */
export async function POST(req: NextRequest) {
  try {
    const auth = await verifyStudioBearerAuth(req);
    const body = (await req.json().catch(() => ({}))) as {
      uid?: string;
      brandId?: string;
      jobId?: string;
      taskId?: string;
      artifactId?: string;
      saveAsBrandDefaultVoice?: boolean;
    };

    const isAdmin = auth.email === 'super@admin.com';
    const uid = (isAdmin && body.uid) || auth.uid || body.uid || '';
    const brandId = String(body.brandId || '').trim();
    const jobId = String(body.jobId || '').trim();
    const taskId = String(body.taskId || '').trim();
    const artifactId = String(body.artifactId || '').trim();

    if (!uid || !brandId || !jobId || !taskId || !artifactId) {
      return NextResponse.json(
        { ok: false, error: 'Parâmetros obrigatórios: uid, brandId, jobId, taskId e artifactId.' },
        { status: 400 }
      );
    }

    const jobRef = adminDb
      .collection('users')
      .doc(uid)
      .collection('brands')
      .doc(brandId)
      .collection('jobs')
      .doc(jobId);

    const snap = await jobRef.get();
    if (!snap.exists) {
      return NextResponse.json({ ok: false, error: 'Trabalho não encontrado.' }, { status: 404 });
    }

    const jobData = (snap.data() || {}) as Record<string, unknown>;
    const graph = jobData.microjobGraph as MicrojobGraphState | undefined;
    if (!graph || !Array.isArray(graph.nodes)) {
      return NextResponse.json({ ok: false, error: 'Grafo do trabalho não inicializado.' }, { status: 400 });
    }

    const node = graph.nodes.find((n) => n.taskId === taskId);
    if (!node || !Array.isArray(node.artifacts)) {
      return NextResponse.json({ ok: false, error: 'Nó ou lista de artefatos não encontrado.' }, { status: 404 });
    }

    const targetArtifact = node.artifacts.find((a) => a.artifactId === artifactId);
    if (!targetArtifact) {
      return NextResponse.json({ ok: false, error: 'Artefato não encontrado.' }, { status: 404 });
    }

    // Marca apenas este artefato como oficial dentro do mesmo `kind` neste nó
    node.artifacts = node.artifacts.map((art): MicrojobArtifactRecord => {
      if (art.kind !== targetArtifact.kind) return art;
      return { ...art, isSelected: art.artifactId === artifactId };
    });

    node.selectedArtifactsByKind = {
      ...(node.selectedArtifactsByKind || {}),
      [targetArtifact.kind]: artifactId,
    };
    node.selectedArtifactId = artifactId;

    // Atualiza o previewData do nó pai para refletir imediatamente a escolha oficial
    const prevPreview = { ...(node.previewData || {}) };
    const jobPatch: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    const selectedGlobalKey = `${node.stepCode}:${targetArtifact.kind}`;
    graph.selectedArtifacts = {
      ...(graph.selectedArtifacts || {}),
      [selectedGlobalKey]: artifactId,
    };

    if (targetArtifact.kind === 'narration') {
      prevPreview.audioUrl = targetArtifact.audioUrl || null;
      prevPreview.narrationText = targetArtifact.narrationText || null;
      prevPreview.durationSec = targetArtifact.durationSec || prevPreview.durationSec;
      prevPreview.voiceEngine = targetArtifact.specs?.motor || prevPreview.voiceEngine;
      prevPreview.voice = targetArtifact.specs?.voz || prevPreview.voice;
      prevPreview.speed = targetArtifact.specs?.velocidade || prevPreview.speed;
      prevPreview.selectedArtifactId = artifactId;

      if (targetArtifact.audioUrl) jobPatch.narrationAudioUrl = targetArtifact.audioUrl;
      if (typeof targetArtifact.durationSec === 'number') {
        jobPatch.narrationDurationSec = targetArtifact.durationSec;
      }
      if (targetArtifact.narrationText) {
        jobPatch.fullNarration = targetArtifact.narrationText;
      }
      if (targetArtifact.specs?.voz) {
        jobPatch.voice = targetArtifact.specs.voz;
      }
    } else if (targetArtifact.kind === 'bgm') {
      prevPreview.bgmUrl = targetArtifact.bgmUrl || null;
      prevPreview.bgmName = targetArtifact.bgmName || targetArtifact.label;
      prevPreview.bgmMood = targetArtifact.bgmMood || null;
      prevPreview.bgmVolume = targetArtifact.bgmVolume ?? prevPreview.bgmVolume ?? 0.18;

      if (targetArtifact.bgmUrl) jobPatch.bgmAudioUrl = targetArtifact.bgmUrl;
      if (targetArtifact.bgmName) jobPatch.bgmName = targetArtifact.bgmName;
    } else if (targetArtifact.kind === 'temp_model' && targetArtifact.tempModel) {
      const tm = targetArtifact.tempModel as TempModelArtifact;
      prevPreview.tempModel = tm;
      prevPreview.styleId = tm.styleId;
      prevPreview.scenesCount = tm.scenes.length;
      prevPreview.totalDurationSec = tm.totalDurationSec;

      jobPatch.tempModel = tm;
      jobPatch.styleId = tm.styleId;
      jobPatch.scenes = tm.scenes;
    } else if (targetArtifact.kind === 'image' && targetArtifact.imageUrl) {
      prevPreview.imageUrl = targetArtifact.imageUrl;
    } else if (targetArtifact.kind === 'video' && targetArtifact.videoUrl) {
      prevPreview.videoUrl = targetArtifact.videoUrl;
    }

    node.previewData = prevPreview;
    graph.updatedAt = new Date().toISOString();
    jobPatch.microjobGraph = graph;
    jobPatch.selectedArtifacts = graph.selectedArtifacts;

    await jobRef.set(jobPatch, { merge: true });

    // Opcionalmente persiste a voz escolhida como Padrão Global da Marca
    let brandDefaultSaved = false;
    if (body.saveAsBrandDefaultVoice && targetArtifact.kind === 'narration') {
      const voiceVal = targetArtifact.specs?.voz || '';
      const voiceLibVal = targetArtifact.specs?.motor || '';
      const speedVal = targetArtifact.specs?.velocidade || '';
      if (voiceVal) {
        await adminDb
          .collection('users')
          .doc(uid)
          .collection('brands')
          .doc(brandId)
          .set(
            {
              defaultVoice: voiceVal,
              ...(voiceLibVal ? { defaultVoiceLib: voiceLibVal } : {}),
              ...(speedVal ? { defaultVoiceSpeed: speedVal } : {}),
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        brandDefaultSaved = true;
      }
    }

    return NextResponse.json({
      ok: true,
      graph,
      selectedArtifact: targetArtifact,
      brandDefaultSaved,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao definir artefato oficial.';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
