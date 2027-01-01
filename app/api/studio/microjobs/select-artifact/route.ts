import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { verifyStudioBearerAuth } from '@/lib/server/verify-auth';
import {
  realignScenesToNarration,
  resolveOfficialWordTimingsForNarration,
} from '@/lib/studio-2d/narration-sync';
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

    let resyncSummary: {
      resynced: boolean;
      previousTotalSec: number;
      newTotalSec: number;
      scaleFactor: number;
      captionMode: string;
      invalidatedRenderBlocks: number;
    } | null = null;

    if (targetArtifact.kind === 'narration') {
      const targetDurSec = Number(targetArtifact.durationSec || prevPreview.durationSec || 0);
      const artifactMeta = (targetArtifact.meta || null) as Record<string, unknown> | null;
      const officialWordTimings = resolveOfficialWordTimingsForNarration({
        selectedArtifactMeta: artifactMeta,
        selectedDurationSec: targetDurSec,
        nodeOutputWordTimings: (node.output as Record<string, unknown> | undefined)?.wordTimings,
        nodeOutputDurationSec: Number((node.output as Record<string, unknown> | undefined)?.durationSec || 0),
      });

      prevPreview.audioUrl = targetArtifact.audioUrl || null;
      prevPreview.narrationText = targetArtifact.narrationText || null;
      prevPreview.durationSec = targetDurSec || prevPreview.durationSec;
      prevPreview.voiceEngine = targetArtifact.specs?.motor || prevPreview.voiceEngine;
      prevPreview.voice = targetArtifact.specs?.voz || prevPreview.voice;
      prevPreview.speed = targetArtifact.specs?.velocidade || prevPreview.speed;
      prevPreview.wordTimingsCount = officialWordTimings.length;
      prevPreview.selectedArtifactId = artifactId;

      // Sincroniza também node.output (incluindo wordTimings exatos da voz selecionada, sem vazar timestamps da voz anterior!)
      node.output = {
        ...(node.output || {}),
        ...(targetArtifact.audioUrl ? { audioUrl: targetArtifact.audioUrl } : {}),
        ...(targetDurSec > 0 ? { durationSec: targetDurSec } : {}),
        ...(targetArtifact.narrationText ? { narrationText: targetArtifact.narrationText } : {}),
        ...(targetArtifact.specs?.voz ? { voice: targetArtifact.specs.voz } : {}),
        ...(targetArtifact.specs?.motor ? { voiceEngine: targetArtifact.specs.motor } : {}),
        wordTimings: officialWordTimings,
        wordTimingsCount: officialWordTimings.length,
      };

      if (targetArtifact.audioUrl) jobPatch.narrationAudioUrl = targetArtifact.audioUrl;
      if (targetDurSec > 0) {
        jobPatch.narrationDurationSec = targetDurSec;
        jobPatch.durationSec = targetDurSec;
      }
      if (targetArtifact.narrationText) {
        jobPatch.fullNarration = targetArtifact.narrationText;
      }
      if (targetArtifact.specs?.voz) {
        jobPatch.voice = targetArtifact.specs.voz;
      }

      // NARRATIVA-PRIMEIRO: re-sincroniza automaticamente TODAS as cenas e legendas do Modelo Temporário
      // quando a nova narração tiver ritmo/duração diferente!
      if (targetDurSec > 0.5) {
        const step3Node = graph.nodes.find((n) => n.stepCode === 'step_3_temp_model');
        const selTmArt =
          (step3Node?.artifacts || []).find((a) => a.kind === 'temp_model' && a.isSelected) ||
          (step3Node?.artifacts || []).filter((a) => a.kind === 'temp_model').slice(-1)[0] ||
          null;
        const activeTm = (
          selTmArt?.tempModel ||
          step3Node?.previewData?.tempModel ||
          (step3Node?.output as Record<string, unknown> | undefined)?.tempModel ||
          jobData.tempModel
        ) as TempModelArtifact | undefined;

        if (activeTm && Array.isArray(activeTm.scenes) && activeTm.scenes.length > 0) {
          const syncOut = realignScenesToNarration({
            scenes: activeTm.scenes as unknown as Array<Record<string, unknown>>,
            targetDurationSec: targetDurSec,
            globalWordTimings: officialWordTimings,
            forceResync: true,
          });
          const updatedTm: TempModelArtifact = {
            ...activeTm,
            totalDurationSec: syncOut.newTotalSec,
            ...(targetArtifact.audioUrl ? { narrationAudioUrl: targetArtifact.audioUrl } : {}),
            scenes: syncOut.scenes as unknown as TempModelArtifact['scenes'],
          };

          if (step3Node) {
            step3Node.previewData = {
              ...(step3Node.previewData || {}),
              tempModel: updatedTm,
              totalDurationSec: updatedTm.totalDurationSec,
            };
            step3Node.output = {
              ...(step3Node.output || {}),
              tempModel: updatedTm,
              totalDurationSec: updatedTm.totalDurationSec,
            };
            if (selTmArt) {
              selTmArt.tempModel = updatedTm;
              selTmArt.durationSec = updatedTm.totalDurationSec;
            }
          }
          jobPatch.tempModel = updatedTm;
          jobPatch.scenes = updatedTm.scenes;

          // Se a duração mudou significativamente (> 0.35s) e já havia blocos MP4 pré-renderizados,
          // sinaliza os blocos desatualizados como `pending` para evitar dessincronia no MP4 final
          let invalidatedBlocks = 0;
          const durDelta = Math.abs(syncOut.previousTotalSec - syncOut.newTotalSec);
          if (durDelta > 0.35) {
            for (const gn of graph.nodes) {
              if (gn.stepCode === 'step_8_render_scene' && gn.status === 'done') {
                const blkIdx = Number(gn.sceneIndex ?? gn.input?.sceneIndex ?? -1);
                const newSc = updatedTm.scenes[blkIdx];
                const prevBlkDur = Number((gn.output as Record<string, unknown> | undefined)?.durationSec || 0);
                if (newSc && Math.abs(prevBlkDur - newSc.durationSec) > 0.15) {
                  gn.status = 'pending';
                  gn.summaryLog = `Re-sincronizado para nova narração (${prevBlkDur.toFixed(1)}s → ${newSc.durationSec.toFixed(1)}s · fator ${syncOut.scaleFactor}x). Pronto para renderizar.`;
                  invalidatedBlocks += 1;
                }
              }
            }
            if (invalidatedBlocks > 0) {
              for (const gn of graph.nodes) {
                if (
                  (gn.stepCode === 'step_8_render' ||
                    gn.stepCode === 'step_11_mix_deliver' ||
                    gn.stepCode === 'step_11_concat' ||
                    gn.stepCode === 'step_11_audio_mix' ||
                    gn.stepCode === 'step_11_publish') &&
                  gn.status === 'done'
                ) {
                  gn.status = 'pending';
                  gn.summaryLog = `Aguardando re-renderização após troca da narração (${syncOut.previousTotalSec}s → ${syncOut.newTotalSec}s).`;
                }
              }
            }
          }

          resyncSummary = {
            resynced: syncOut.scaled,
            previousTotalSec: syncOut.previousTotalSec,
            newTotalSec: syncOut.newTotalSec,
            scaleFactor: syncOut.scaleFactor,
            captionMode: syncOut.captionMode,
            invalidatedRenderBlocks: invalidatedBlocks,
          };
        }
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
      ...(resyncSummary ? { resyncSummary } : {}),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro ao definir artefato oficial.';
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
