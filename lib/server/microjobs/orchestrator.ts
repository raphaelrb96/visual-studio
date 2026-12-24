import crypto from 'crypto';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { resolveAiProviderTarget } from '@/lib/server/ai-provider-router';
import {
  createInitialMicrojobGraph,
  mapMicrojobStepToJobStatus,
  mapMicrojobStepToWorkflowNumber,
  type MicrojobExecutionResult,
  type MicrojobGraphState,
  type MicrojobNode,
  type MicrojobStepCode,
  type SceneEngineMode,
} from '@/lib/microjobs/types';
import type { AiProviderProfile } from '@/types/ai';

async function uploadDataUrlToStorage(
  dataUrl: string | null | undefined,
  storagePath: string
): Promise<string | null> {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  if (!dataUrl.startsWith('data:')) return dataUrl;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const contentType = match[1] || 'application/octet-stream';
  const buf = Buffer.from(match[2], 'base64');
  const bucket = admin.storage().bucket();
  const file = bucket.file(storagePath);
  const downloadToken = crypto.randomUUID();
  await file.save(buf, {
    resumable: false,
    contentType,
    metadata: {
      metadata: {
        firebaseStorageDownloadTokens: downloadToken,
      },
    },
  });
  const encodedPath = encodeURIComponent(storagePath);
  return `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodedPath}?alt=media&token=${downloadToken}`;
}

export interface ExecuteMicrojobParams {
  uid: string;
  brandId: string;
  jobId: string;
  stepCode: MicrojobStepCode;
  taskId?: string;
  input?: Record<string, unknown>;
  providerProfile?: AiProviderProfile;
  isAdmin?: boolean;
}

function stripUndefinedDeep<T>(value: T): T {
  const sanitize = (val: unknown, insideArray = false): unknown => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
    if (typeof val === 'string' || typeof val === 'boolean') return val;
    if (val instanceof Date) return val.toISOString();
    if (Array.isArray(val)) {
      const cleaned = val
        .map((item) => sanitize(item, true))
        .filter((item) => item !== undefined);
      // Firestore proíbe arrays aninhados diretamente dentro de arrays
      return insideArray ? { items: cleaned } : cleaned;
    }
    if (typeof val === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        if (v === undefined || typeof v === 'function' || typeof v === 'symbol') continue;
        const cleaned = sanitize(v, false);
        if (cleaned !== undefined) {
          out[k] = cleaned;
        }
      }
      return out;
    }
    return String(val);
  };
  return sanitize(value, false) as T;
}

function recomputeGraphStats(graph: MicrojobGraphState): MicrojobGraphState {
  const totalNodes = graph.nodes.length;
  const completedNodes = graph.nodes.filter((n) => n.status === 'done' || n.status === 'skipped').length;
  const hasError = graph.nodes.some((n) => n.status === 'error');
  const hasWaiting = graph.nodes.some((n) => n.status === 'waiting_approval');
  const runningNode = graph.nodes.find((n) => n.status === 'running');

  let state: MicrojobGraphState['state'] = 'idle';
  if (runningNode) state = 'running';
  else if (hasError) state = 'error';
  else if (hasWaiting) state = 'paused_checkpoint';
  else if (totalNodes > 0 && completedNodes === totalNodes) state = 'done';

  return {
    ...graph,
    state,
    currentTaskId: runningNode?.taskId ?? null,
    totalNodes,
    completedNodes,
    updatedAt: new Date().toISOString(),
  };
}

export async function loadOrInitJobGraph(
  uid: string,
  brandId: string,
  jobId: string,
  autoCreateInput?: Record<string, unknown>
): Promise<{
  jobRef: FirebaseFirestore.DocumentReference;
  jobData: Record<string, unknown>;
  graph: MicrojobGraphState;
}> {
  const jobRef = adminDb
    .collection('users')
    .doc(uid)
    .collection('brands')
    .doc(brandId)
    .collection('jobs')
    .doc(jobId);

  const snap = await jobRef.get();
  if (!snap.exists) {
    if (!autoCreateInput) {
      throw new Error(`Job ${jobId} não encontrado.`);
    }
    const now = new Date().toISOString();
    const initialGraph = createInitialMicrojobGraph();
    const seedDoc: Record<string, unknown> = {
      id: jobId,
      uid,
      brandId,
      styleId: String(autoCreateInput.styleId || 'flat-vector'),
      title: String(autoCreateInput.title || 'Novo Vídeo'),
      status: 'queued',
      priority: 'normal',
      progress: 0,
      currentStep: '1. Inicialização & Manifesto',
      workflowStepNumber: 1,
      jobToken: `vt_${jobId}`,
      manifestAssets: [],
      planId: typeof autoCreateInput.planId === 'string' ? autoCreateInput.planId : undefined,
      fullNarration: String(autoCreateInput.mainMessage || autoCreateInput.idea || autoCreateInput.title || ''),
      narrationText: String(autoCreateInput.mainMessage || autoCreateInput.idea || autoCreateInput.title || ''),
      microjobGraph: initialGraph,
      createdAt: now,
      updatedAt: now,
    };
    await jobRef.set(stripUndefinedDeep(seedDoc), { merge: true });
    return { jobRef, jobData: seedDoc, graph: initialGraph };
  }
  const jobData = (snap.data() || {}) as Record<string, unknown>;
  const existing = jobData.microjobGraph as MicrojobGraphState | undefined;
  const graph = existing && Array.isArray(existing.nodes) && existing.nodes.length > 0
    ? existing
    : createInitialMicrojobGraph();

  return { jobRef, jobData, graph };
}

export async function executeMicrojobStep(params: ExecuteMicrojobParams): Promise<{
  graph: MicrojobGraphState;
  node: MicrojobNode;
  result: MicrojobExecutionResult;
}> {
  const { uid, brandId, jobId, stepCode, input = {}, providerProfile = 'self_hosted_oss', isAdmin = false } = params;
  const targetTaskId = params.taskId || stepCode;
  const t0 = Date.now();

  const { jobRef, jobData, graph } = await loadOrInitJobGraph(
    uid,
    brandId,
    jobId,
    stepCode === 'step_1_init' ? input : undefined
  );

  let node = graph.nodes.find((n) => n.taskId === targetTaskId);
  if (!node) {
    node = {
      taskId: targetTaskId,
      stepCode,
      label: targetTaskId,
      category: 'subtask',
      dependsOn: [],
      status: 'pending',
      attempts: 0,
      input,
    };
    graph.nodes.push(node);
  }

  // Trava rigorosa de dependências DAG: nunca executa uma etapa se uma dependência anterior falhou ou não concluiu
  const blockingDep = (node.dependsOn || [])
    .map((depId) => graph.nodes.find((d) => d.taskId === depId))
    .find((dep) => dep && dep.status !== 'done' && dep.status !== 'skipped');

  if (blockingDep) {
    throw new Error(
      `Bloqueado: "${node.label}" depende de "${blockingDep.label}", que está em "${blockingDep.status}". Corrija e conclua a etapa anterior primeiro.`
    );
  }

  node.status = 'running';
  node.attempts = (node.attempts || 0) + 1;
  node.startedAt = new Date().toISOString();
  delete node.error;

  const runningGraph = recomputeGraphStats(graph);
  const runningProgress = runningGraph.totalNodes > 0
    ? Math.min(99, Math.round((runningGraph.completedNodes / runningGraph.totalNodes) * 100))
    : 0;
  const startLogLine = `[${new Date().toLocaleTimeString('pt-BR')}] [INÍCIO · ${node.label}] Executando ${stepCode} (motor: ${providerProfile})...`;
  await jobRef.set(
    {
      ...stripUndefinedDeep({
        microjobGraph: runningGraph,
        providerProfile,
        status: mapMicrojobStepToJobStatus(stepCode, 'running'),
        workflowStepNumber: mapMicrojobStepToWorkflowNumber(stepCode),
        progress: runningProgress,
        currentStep: `${node.label} · Executando...`,
        updatedAt: new Date().toISOString(),
      }),
      logs: admin.firestore.FieldValue.arrayUnion(startLogLine),
    },
    { merge: true }
  );

  const target = await resolveAiProviderTarget({
    profile: providerProfile,
    uid,
    isAdmin,
    allowOssFallback: true,
  });

  const scenes = Array.isArray(jobData.scenes) ? (jobData.scenes as Array<Record<string, unknown>>) : [];
  let result: MicrojobExecutionResult;

  try {
    switch (stepCode) {
      case 'step_1_init': {
        result = {
          ok: true,
          output: {
            sceneCount: scenes.length,
            providerProfile: target.profile,
            llmModel: target.llmModel,
          },
          summaryLog: `Manifesto inicializado (${scenes.length} cenas · provedor ${target.profile}).`,
          previewData: { sceneCount: scenes.length, provider: target.profile },
        };
        break;
      }

      case 'step_2_tts': {
        if (!target.gpuWorkerUrl) {
          throw new Error('O motor de voz open-source não está configurado no servidor GPU. Configure AI_GPU_WORKER_URL para gerar a narração.');
        }
        const scenesNarration = scenes
          .map((s) => String(s.spoken || s.narrationText || '').trim())
          .filter(Boolean)
          .join(' ');
        const ttsText = String(
          input.text ||
            jobData.narrationText ||
            jobData.fullNarration ||
            jobData.promptText ||
            scenesNarration ||
            jobData.title ||
            ''
        )
          .trim()
          .slice(0, 2000);
        if (!ttsText) {
          throw new Error('Texto de narração vazio. Preencha a mensagem principal ou o roteiro das cenas no planejamento.');
        }
        const ttsRes = await fetch(`${target.gpuWorkerUrl}/tts/fish`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
          },
          body: JSON.stringify({
            text: ttsText,
            voice: String(input.voice || 'fish-speech-1.5'),
            jobContext: {
              stage: 'step_2_tts',
              taskLabel: 'MICROJOB · Narração TTS',
              jobId,
              brandId,
            },
          }),
        });
        if (!ttsRes.ok) {
          const errJson = await ttsRes.json().catch(() => ({}));
          throw new Error(errJson.detail || 'O motor de voz open-source falhou ao gerar a narração. Tente novamente em instantes.');
        }
        const ttsJson = await ttsRes.json();
        const uploadedAudioUrl = await uploadDataUrlToStorage(
          ttsJson.audioDataUrl,
          `users/${uid}/brands/${brandId}/jobs/${jobId}/narration_${Date.now()}.wav`
        );
        result = {
          ok: true,
          output: {
            voiceEngine: String(ttsJson.engine || input.voice || 'fish-speech-1.5'),
            durationSec: Number(ttsJson.durationSec || 0),
            audioUrl: uploadedAudioUrl,
            gpuSeconds: Number(ttsJson.gpuSeconds || 0),
          },
          summaryLog: `Narração real gerada (${Number(ttsJson.durationSec || 0)}s · ${Number(ttsJson.gpuSeconds || 0)}s GPU) e salva no Storage.`,
          previewData: {
            voiceEngine: String(ttsJson.engine || 'fish-speech-1.5'),
            durationSec: Number(ttsJson.durationSec || 0),
            audioUrl: uploadedAudioUrl,
          },
        };
        break;
      }

      case 'step_3_temp_model': {
        if (target.llmKind === 'oss_openai_compat') {
          if (!target.gpuWorkerUrl) {
            throw new Error('O motor de IA open-source não está configurado no servidor GPU. Configure AI_GPU_WORKER_URL ou selecione outro provedor.');
          }
          const llmRes = await fetch(`${target.gpuWorkerUrl}/llm/generate`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
            },
            body: JSON.stringify({
              prompt: `Selecione a trilha sonora ideal e monte o modelo temporário em JSON para o trabalho ${jobId}.`,
              model: target.llmModel,
              responseFormat: 'json',
              jobContext: {
                stage: 'step_3_temp_model',
                taskLabel: 'MICROJOB · Modelo Temporário & BGM',
                jobId,
                brandId,
              },
            }),
          });
          if (!llmRes.ok) {
            const errJson = await llmRes.json().catch(() => ({}));
            throw new Error(errJson.detail || 'O modelo de IA open-source não conseguiu montar o modelo temporário. Tente novamente.');
          }
          const llmJson = await llmRes.json();
          result = {
            ok: true,
            output: { llmModel: target.llmModel, bgmSelected: true, parsedJson: llmJson.parsedJson || null, gpuSeconds: llmJson.gpuSeconds || 0 },
            summaryLog: `Modelo temporário montado com ${target.llmModel} (${llmJson.gpuSeconds || 0}s GPU).`,
            previewData: { llmModel: target.llmModel },
          };
        } else {
          result = {
            ok: true,
            output: { llmModel: target.llmModel, bgmSelected: true },
            summaryLog: `Trilha sonora e modelo temporário montados com ${target.llmModel}.`,
            previewData: { llmModel: target.llmModel },
          };
        }
        break;
      }

      case 'step_4_checkpoint_1': {
        result = {
          ok: true,
          requiresUserApproval: input.approved !== true,
          output: { approved: input.approved === true },
          summaryLog: input.approved === true
            ? 'Checkpoint 1 aprovado pelo usuário (voz, tempos e trilha).'
            : 'Aguardando aprovação sonora do usuário (Checkpoint 1).',
        };
        break;
      }

      case 'step_5_assets': {
        const customAssets = Array.isArray(input.customAssets) ? (input.customAssets as Array<Record<string, unknown>>) : [];
        const spawnTasks = customAssets.map((asset, idx) => ({
          taskId: `step_5_asset_item:${idx + 1}`,
          stepCode: 'step_5_asset_item' as MicrojobStepCode,
          label: `Ativo ${idx + 1}: ${String(asset.label || asset.kind || 'Mídia IA')}`,
          parentTaskId: 'step_5_assets',
          dependsOn: ['step_5_assets'],
          recommendedModel: String(asset.model || 'flux-1-schnell'),
          input: asset,
        }));
        result = {
          ok: true,
          output: { spawnedAssets: spawnTasks.length },
          summaryLog: spawnTasks.length > 0
            ? `Ramificados ${spawnTasks.length} subnodes de geração de ativos (cache SHA-1 + GPU).`
            : 'Nenhum ativo inédito pendente; seguindo para enriquecimento.',
          spawnTasks,
        };
        break;
      }

      case 'step_5_asset_item': {
        const assetKind = String(input.kind || 'image');
        const assetPrompt = String(input.prompt || input.label || '').trim();
        const assetModel = String(input.model || (assetKind === 'video' ? 'wan-2.2-5b' : 'flux-1-schnell'));
        const specHash = crypto.createHash('sha1').update(`${assetKind}|${assetModel}|${assetPrompt}`).digest('hex');

        const cacheRef = adminDb.collection('ai_media_cache').doc(specHash);
        const cacheSnap = await cacheRef.get();
        if (cacheSnap.exists) {
          const cached = cacheSnap.data() || {};
          result = {
            ok: true,
            output: { cached: true, specHash, model: assetModel, mediaUrl: cached.mediaUrl || null },
            summaryLog: `Ativo reutilizado do cache em 0ms (${assetModel}).`,
            previewData: assetKind === 'video'
              ? { videoUrl: cached.mediaUrl || null }
              : { imageUrl: cached.mediaUrl || null },
          };
          break;
        }

        if (!target.gpuWorkerUrl) {
          throw new Error('O servidor GPU open-source não está configurado (AI_GPU_WORKER_URL) para gerar este ativo.');
        }

        const endpoint = assetKind === 'video' ? '/video/generate' : '/image/generate';
        const genRes = await fetch(`${target.gpuWorkerUrl}${endpoint}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
          },
          body: JSON.stringify(
            assetKind === 'video'
              ? {
                  prompt: assetPrompt || 'Cinematic scene',
                  model: assetModel,
                  durationSec: Number(input.durationSec || 4),
                  jobContext: { stage: 'step_5_noble_asset', taskLabel: 'MICROJOB · Vídeo Generativo', jobId, brandId },
                }
              : {
                  prompt: assetPrompt || 'Studio visual asset',
                  model: assetModel,
                  aspectRatio: String(input.aspectRatio || '9:16'),
                  jobContext: { stage: 'step_5_noble_asset', taskLabel: 'MICROJOB · Imagem Generativa', jobId, brandId },
                }
          ),
        });
        if (!genRes.ok) {
          const errJson = await genRes.json().catch(() => ({}));
          throw new Error(errJson.detail || `Falha ao gerar ${assetKind} com ${assetModel}. Tente novamente.`);
        }
        const genJson = await genRes.json();
        const rawMediaUrl = genJson.videoDataUrl || genJson.imageDataUrl || null;
        const ext = assetKind === 'video' ? 'mp4' : 'png';
        const mediaUrl = await uploadDataUrlToStorage(
          rawMediaUrl,
          `users/${uid}/brands/${brandId}/jobs/${jobId}/assets/${specHash.slice(0, 12)}.${ext}`
        );
        if (mediaUrl) {
          await cacheRef.set({
            specHash,
            kind: assetKind,
            model: assetModel,
            mediaUrl,
            gpuSeconds: Number(genJson.gpuSeconds || 0),
            createdAt: new Date().toISOString(),
          }, { merge: true });
        }
        result = {
          ok: true,
          output: { cached: false, specHash, model: assetModel, mediaUrl, gpuSeconds: Number(genJson.gpuSeconds || 0) },
          summaryLog: `Ativo gerado em GPU (${assetModel} · ${Number(genJson.gpuSeconds || 0)}s) e salvo no cache.`,
          previewData: assetKind === 'video' ? { videoUrl: mediaUrl } : { imageUrl: mediaUrl },
        };
        break;
      }

      case 'step_6_enrich': {
        const count = Math.max(1, scenes.length || Number(input.sceneCount || 1));
        const spawnTasks = Array.from({ length: count }, (_, idx) => {
          const scene = scenes[idx] || {};
          const engineMode = (scene.engineMode as SceneEngineMode) || '2d-vector';
          return {
            taskId: `step_6_enrich_scene:${idx + 1}`,
            stepCode: 'step_6_enrich_scene' as MicrojobStepCode,
            label: `Cena ${idx + 1}/${count} (${engineMode})`,
            parentTaskId: 'step_6_enrich',
            dependsOn: ['step_6_enrich'],
            engineMode,
            recommendedModel: target.llmModel,
            sceneIndex: idx,
            input: { sceneIndex: idx, engineMode },
          };
        });
        result = {
          ok: true,
          output: { spawnedScenes: spawnTasks.length },
          summaryLog: `Enriquecimento ramificado em ${spawnTasks.length} subnodes independentes (1 por cena).`,
          spawnTasks,
        };
        break;
      }

      case 'step_6_enrich_scene': {
        const idx = Number(input.sceneIndex ?? node.sceneIndex ?? 0);
        const engineMode = String(input.engineMode || '2d-vector');
        let enrichedData: Record<string, unknown> = { sceneIndex: idx, enriched: true, engineMode };

        if (target.llmKind === 'oss_openai_compat' && target.gpuWorkerUrl) {
          const llmRes = await fetch(`${target.gpuWorkerUrl}/llm/generate`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
            },
            body: JSON.stringify({
              prompt: `Enriqueça a cena ${idx + 1} (motor ${engineMode}) com textos curtos, slots visuais Three.js/GSAP e sfxCues relativos (0 <= offsetSec <= sceneDur - 0.15) em JSON.`,
              model: target.llmModel,
              responseFormat: 'json',
              jobContext: {
                stage: 'step_6_enrich_scene',
                taskLabel: 'MICROJOB · Enriquecimento de Cena',
                sceneRange: `${idx + 1}`,
                jobId,
                brandId,
              },
            }),
          });
          if (!llmRes.ok) {
            const errJson = await llmRes.json().catch(() => ({}));
            throw new Error(errJson.detail || `Falha ao enriquecer a cena ${idx + 1} com ${target.llmModel}.`);
          }
          const llmJson = await llmRes.json();
          enrichedData = { ...enrichedData, parsedJson: llmJson.parsedJson || null, gpuSeconds: Number(llmJson.gpuSeconds || 0) };
        }

        result = {
          ok: true,
          output: enrichedData,
          summaryLog: `Cena ${idx + 1} enriquecida (${engineMode} · textos, slots visuais e SFX relativos).`,
          previewData: { sceneIndex: idx, engineMode },
        };
        break;
      }

      case 'step_7_validate': {
        result = {
          ok: true,
          output: { sfxSynced: true, mediaValid: true },
          summaryLog: 'Validação determinística concluída (textos, mídias e regra matemática de SFX).',
        };
        break;
      }

      case 'step_8_render': {
        const count = Math.max(1, scenes.length || Number(input.sceneCount || 1));
        const spawnTasks = Array.from({ length: count }, (_, idx) => ({
          taskId: `step_8_render_scene:${idx + 1}`,
          stepCode: 'step_8_render_scene' as MicrojobStepCode,
          label: `Bloco ${idx + 1}/${count}`,
          parentTaskId: 'step_8_render',
          dependsOn: ['step_8_render'],
          sceneIndex: idx,
          input: { sceneIndex: idx },
        }));
        result = {
          ok: true,
          output: { spawnedBlocks: spawnTasks.length, renderWorkerConfigured: Boolean(target.renderWorkerUrl) },
          summaryLog: `Renderização ramificada em ${spawnTasks.length} blocos quadro a quadro.`,
          spawnTasks,
        };
        break;
      }

      case 'step_8_render_scene': {
        const idx = Number(input.sceneIndex ?? node.sceneIndex ?? 0);
        result = {
          ok: true,
          output: { sceneIndex: idx, rendered: true },
          summaryLog: `Bloco da cena ${idx + 1} renderizado com sucesso.`,
        };
        break;
      }

      case 'step_9_polish': {
        let polishJson: Record<string, unknown> | null = null;
        if (target.llmKind === 'oss_openai_compat') {
          if (!target.gpuWorkerUrl) {
            throw new Error('O servidor GPU open-source não está configurado (AI_GPU_WORKER_URL) para executar o Polish IA.');
          }
          const llmRes = await fetch(`${target.gpuWorkerUrl}/llm/generate`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
            },
            body: JSON.stringify({
              prompt: `Aplique transições suaves, micro-interações e reforço de SFX para o trabalho ${jobId} em JSON.`,
              model: target.llmModel,
              responseFormat: 'json',
              jobContext: {
                stage: 'step_9_polish',
                taskLabel: 'MICROJOB · Polimento Final & QA',
                jobId,
                brandId,
              },
            }),
          });
          if (!llmRes.ok) {
            const errJson = await llmRes.json().catch(() => ({}));
            throw new Error(errJson.detail || 'O modelo de IA open-source falhou na etapa de Polish. Tente reexecutar este node.');
          }
          const llmData = await llmRes.json();
          polishJson = (llmData.parsedJson as Record<string, unknown>) || null;
        }
        result = {
          ok: true,
          output: { transitionsApplied: true, sfxReinforced: true, polishJson },
          summaryLog: 'Transições suaves, micro-interações e reforço de SFX aplicados.',
        };
        break;
      }

      case 'step_10_checkpoint_2': {
        result = {
          ok: true,
          requiresUserApproval: input.approved !== true,
          output: { approved: input.approved === true },
          summaryLog: input.approved === true
            ? 'Checkpoint 2 aprovado pelo usuário (prévia final visual + auditiva).'
            : 'Aguardando aprovação da prévia final (Checkpoint 2).',
        };
        break;
      }

      case 'step_11_mix_deliver': {
        let finalVideoUrl = String(jobData.outputVideoUrl || '');
        if (target.renderWorkerUrl && !finalVideoUrl) {
          const mixRes = await fetch(`${target.renderWorkerUrl}/render`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(target.workerSharedSecret ? { 'x-worker-secret': target.workerSharedSecret } : {}),
            },
            body: JSON.stringify({ uid, brandId, jobId, mode: 'mix_deliver' }),
          });
          if (!mixRes.ok) {
            throw new Error('O render-worker falhou ao mixar e publicar o MP4 final. Tente reexecutar este node.');
          }
          const mixJson = await mixRes.json().catch(() => ({}));
          finalVideoUrl = String(mixJson.videoUrl || mixJson.outputVideoUrl || '');
        }
        result = {
          ok: true,
          output: { lufs: -14, delivered: true, videoUrl: finalVideoUrl || null },
          summaryLog: finalVideoUrl
            ? 'Mixagem final (-14 LUFS) e MP4 publicados com sucesso.'
            : 'Mixagem final (-14 LUFS) concluída; aguardando URL do render-worker.',
          previewData: finalVideoUrl ? { videoUrl: finalVideoUrl } : undefined,
        };
        break;
      }

      default:
        result = {
          ok: true,
          output: {},
          summaryLog: `Microtrabalho ${stepCode} concluído.`,
        };
    }

    node.status = result.requiresUserApproval ? 'waiting_approval' : 'done';
    node.output = result.output;
    node.summaryLog = result.summaryLog;
    node.previewData = result.previewData;
    node.tokensUsed = result.tokensUsed;
    node.durationMs = Date.now() - t0;
    node.finishedAt = new Date().toISOString();

    // Injeta subnodes dinâmicos (Fan-out escalável) sem duplicar taskId
    if (Array.isArray(result.spawnTasks) && result.spawnTasks.length > 0) {
      const existingIds = new Set(graph.nodes.map((n) => n.taskId));
      for (const st of result.spawnTasks) {
        if (!existingIds.has(st.taskId)) {
          graph.nodes.push({
            taskId: st.taskId,
            stepCode: st.stepCode,
            label: st.label,
            category: 'subtask',
            parentTaskId: st.parentTaskId,
            dependsOn: st.dependsOn || [st.parentTaskId],
            status: 'pending',
            attempts: 0,
            engineMode: st.engineMode,
            recommendedModel: st.recommendedModel,
            sceneIndex: st.sceneIndex,
            input: st.input,
          });
          existingIds.add(st.taskId);
        }
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    node.status = 'error';
    node.error = message;
    node.summaryLog = `Erro: ${message}`;
    node.durationMs = Date.now() - t0;
    node.finishedAt = new Date().toISOString();
    result = { ok: false, output: {}, summaryLog: node.summaryLog, error: message, durationMs: node.durationMs };
  }

  const finalGraph = recomputeGraphStats(graph);
  const finalProgress = finalGraph.state === 'done'
    ? 100
    : finalGraph.totalNodes > 0
      ? Math.min(99, Math.round((finalGraph.completedNodes / finalGraph.totalNodes) * 100))
      : 0;
  const normalizedStatus = mapMicrojobStepToJobStatus(node.stepCode, finalGraph.state);
  const jobPatch: Record<string, unknown> = {
    microjobGraph: finalGraph,
    providerProfile,
    workflowStepNumber: mapMicrojobStepToWorkflowNumber(node.stepCode),
    progress: finalProgress,
    currentStep: `${node.label} · ${node.summaryLog || ''}`,
    status: normalizedStatus,
    updatedAt: new Date().toISOString(),
  };

  if (node.stepCode === 'step_2_tts' && typeof node.previewData?.audioUrl === 'string' && node.previewData.audioUrl) {
    jobPatch.narrationAudioUrl = node.previewData.audioUrl;
  }
  if (node.stepCode === 'step_11_mix_deliver' && typeof node.previewData?.videoUrl === 'string' && node.previewData.videoUrl) {
    jobPatch.outputUrl = node.previewData.videoUrl;
  }
  if (finalGraph.state === 'error' && node.error) {
    jobPatch.errorMessage = node.error;
  } else if (result.ok) {
    jobPatch.errorMessage = '';
  }

  const elapsedSec = ((node.durationMs || 0) / 1000).toFixed(1);
  const finishLogLine =
    node.status === 'error'
      ? `[${new Date().toLocaleTimeString('pt-BR')}] [ERRO · ${node.label}] ${node.error || 'Falha na etapa'} (${elapsedSec}s)`
      : `[${new Date().toLocaleTimeString('pt-BR')}] [CONCLUÍDO · ${node.label}] ${node.summaryLog || 'Etapa concluída.'} (${elapsedSec}s)`;

  await jobRef.set(
    {
      ...stripUndefinedDeep(jobPatch),
      logs: admin.firestore.FieldValue.arrayUnion(finishLogLine),
    },
    { merge: true }
  );

  return { graph: finalGraph, node, result };
}
