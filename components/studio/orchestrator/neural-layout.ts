import type { Edge, Node } from '@xyflow/react';
import {
  buildCanonicalAgentId,
  normalizeVoiceMotor,
  STEP_EXECUTION_META,
  type MicrojobAgentBranch,
  type MicrojobArtifactRecord,
  type MicrojobExecutionNature,
  type MicrojobGraphState,
  type MicrojobNode,
  type MicrojobNodeStatus,
  type TempModelArtifact,
} from '@/lib/microjobs/types';
import { resolveSpecialistForMicrojob } from '@/lib/agents/specialists-registry';

export interface CoreMetaInput {
  jobTitle: string;
  jobId: string;
  brandId: string;
  styleId: string;
  aspectRatio: '9:16' | '16:9' | '1:1';
  providerLabel: string;
  narrationBrief: string;
  createdAtMs: number;
  finishedAtMs: number | null;
  executionMode: 'auto' | 'manual';
  onToggleExecutionMode: (mode: 'auto' | 'manual') => void;
}

export interface CoreNodeData extends CoreMetaInput, Record<string, unknown> {
  isSelected?: boolean;
  fixedWidth: number;
  portCount: number;
  totalSteps: number;
  completedSteps: number;
  totalAgents: number;
  totalArtifacts: number;
  totalExecutionMs: number;
  state: MicrojobGraphState['state'];
  activeLabel: string;
  officialNarrationLabel: string | null;
  officialBgmLabel: string | null;
  officialTempModelLabel: string | null;
}

export interface SubcoreNodeData extends Record<string, unknown> {
  node: MicrojobNode;
  stepNumber: number;
  executionNature: MicrojobExecutionNature;
  natureBadgeLabel: string;
  shortPurpose: string;
  isSelected: boolean;
  isBusy: boolean;
  isScalable: boolean;
  agentCount: number;
  artifactCount: number;
  activeEngineModel: string;
  officialArtifactSummary: string | null;
}

export interface AgentBranchNodeData extends Record<string, unknown> {
  agent: MicrojobAgentBranch;
  parentNode: MicrojobNode;
  artifactCount: number;
  hasOfficialArtifact: boolean;
  isSelected: boolean;
  isBusy: boolean;
  isExecutableSubtask?: boolean;
  subtaskNode?: MicrojobNode;
}

export interface ArtifactOctagonNodeData extends Record<string, unknown> {
  artifact: MicrojobArtifactRecord;
  parentNode: MicrojobNode;
  isSelectedInInspector: boolean;
}

export interface NeuralEdgeData extends Record<string, unknown> {
  variant: 'core' | 'agent' | 'artifact';
  status: MicrojobNodeStatus | 'active_focus' | 'official';
  animatedPulse: boolean;
  /** Índice do irmão da esquerda para a direita (para alocação matemática de trilha sem cruzamento) */
  siblingIndex: number;
  /** Total de irmãos saindo do mesmo nó pai */
  siblingCount: number;
}

export type NeuralLayoutMode = 'radial' | 'tree';

export const SCALABLE_SUBCORE_IDS = new Set([
  'step_3_temp_model',
  'step_5_assets',
  'step_6_enrich',
  'step_7_validate',
  'step_8_render',
  'step_11_mix_deliver',
]);

export const ORDERED_11_IDS = [
  'step_1_init',
  'step_2_tts',
  'step_3_temp_model',
  'step_4_checkpoint_1',
  'step_5_assets',
  'step_6_enrich',
  'step_7_validate',
  'step_8_render',
  'step_9_polish',
  'step_10_checkpoint_2',
  'step_11_mix_deliver',
];

function resolveEdgeStatus(
  targetStatus?: MicrojobNodeStatus,
  isSelected?: boolean,
  isOfficial?: boolean
): MicrojobNodeStatus | 'active_focus' | 'official' {
  if (targetStatus === 'running') return 'running';
  if (targetStatus === 'error') return 'error';
  if (isSelected) return 'active_focus';
  if (isOfficial) return 'official';
  if (targetStatus === 'done') return 'done';
  if (targetStatus === 'waiting_approval') return 'waiting_approval';
  return 'pending';
}

export function resolveEffectiveBranchesAndArtifacts(node: MicrojobNode): {
  branches: MicrojobAgentBranch[];
  artifacts: MicrojobArtifactRecord[];
} {
  const existingBranches = Array.isArray(node.agentBranches) ? node.agentBranches : [];
  const existingArtifacts = Array.isArray(node.artifacts) ? node.artifacts : [];
  if (existingBranches.length > 0 || existingArtifacts.length > 0) {
    // Caso especial Etapa 3: sempre separar em 2 subtrabalhos dedicados (`bgm` e `temp_model`)
    if (node.stepCode === 'step_3_temp_model') {
      const nowIso = node.finishedAt || node.startedAt || new Date().toISOString();
      const defaultModel = String(
        node.previewData?.llmModel || node.recommendedModel || 'vTurbo Core 1.0'
      ).trim();
      const defaultStyle = String(node.previewData?.styleId || 'neon-line');
      const mergedByCanonical = new Map<string, MicrojobAgentBranch>();
      const remappedArtifacts: MicrojobArtifactRecord[] = [];

      const ensureStep3Branch = (
        role: 'bgm' | 'temp_model',
        modelName: string,
        sourceBranch?: MicrojobAgentBranch | null
      ): string => {
        const canonicalId = buildCanonicalAgentId({
          taskId: node.taskId,
          stepCode: node.stepCode,
          subjobRole: role,
          model: modelName,
        });
        if (!mergedByCanonical.has(canonicalId)) {
          const step3Specialist = resolveSpecialistForMicrojob({
            stepCode: node.stepCode,
            subjobRole: role,
          });
          mergedByCanonical.set(canonicalId, {
            agentId: canonicalId,
            parentTaskId: node.taskId,
            stepCode: node.stepCode,
            subjobRole: role,
            specialist: sourceBranch?.specialist || step3Specialist,
            label:
              role === 'bgm'
                ? `3.1 · ${step3Specialist.specialistCode} · Trilha Sonora · ${modelName}`
                : `3.3 · ${step3Specialist.specialistCode} · Montagem Final · ${modelName}`,
            executionNature: 'ai',
            engine: sourceBranch?.engine || 'vTurbo Core',
            model: modelName,
            styleId: sourceBranch?.styleId || defaultStyle,
            status: sourceBranch?.status || 'pending',
            durationMs: sourceBranch?.durationMs,
            runsCount: sourceBranch?.runsCount ?? 0,
            createdAt: sourceBranch?.createdAt || nowIso,
            lastRunAt: sourceBranch?.lastRunAt || nowIso,
            specs:
              role === 'bgm'
                ? {
                    função: 'Trilha Sonora (BGM)',
                    modelo: modelName,
                  }
                : {
                    função: 'Modelo Temporário',
                    modelo: modelName,
                    estilo: sourceBranch?.styleId || defaultStyle,
                  },
          });
        }
        return canonicalId;
      };

      for (const art of existingArtifacts) {
        const role: 'bgm' | 'temp_model' = art.kind === 'bgm' ? 'bgm' : 'temp_model';
        const srcBr = existingBranches.find((b) => b.agentId === art.agentId) || null;
        const modelName = String(
          art.specs?.llm || srcBr?.model || srcBr?.specs?.modelo || defaultModel
        ).trim();
        const canonicalId = ensureStep3Branch(role, modelName, srcBr);
        const existingBr = mergedByCanonical.get(canonicalId)!;
        if (existingBr.status === 'pending' && !srcBr) {
          existingBr.status = 'done';
          existingBr.runsCount = Math.max(1, existingBr.runsCount);
        }
        remappedArtifacts.push({ ...art, agentId: canonicalId });
      }

      const sceneBranchesMap = new Map<string, MicrojobAgentBranch>();

      for (const br of existingBranches) {
        if (br.subjobRole === 'temp_scene' || br.agentId.includes(':temp_scene:')) {
          const sceneSpec =
            br.specialist ||
            resolveSpecialistForMicrojob({
              stepCode: node.stepCode,
              subjobRole: 'temp_scene',
            });
          sceneBranchesMap.set(br.agentId, {
            ...br,
            subjobRole: 'temp_scene',
            specialist: sceneSpec,
          });
          continue;
        }
        const modelName = String(br.model || br.specs?.modelo || defaultModel).trim();
        const inferredRole: 'bgm' | 'temp_model' | 'both' =
          br.subjobRole === 'bgm' || br.agentId.includes(':bgm:')
            ? 'bgm'
            : br.subjobRole === 'temp_model' || br.subjobRole === 'temp_assemble' || br.agentId.includes(':temp_model:')
              ? 'temp_model'
              : 'both';
        if (inferredRole === 'both') {
          ensureStep3Branch('bgm', modelName, br);
          ensureStep3Branch('temp_model', modelName, br);
        } else {
          const cid = ensureStep3Branch(inferredRole, modelName, br);
          const cur = mergedByCanonical.get(cid)!;
          if (br.status === 'running') cur.status = 'running';
        }
      }

      // Se já existe um tempModel concluído (inclusive trabalhos legados) sem galhos 3.2.N, sintetiza automaticamente
      if (sceneBranchesMap.size === 0) {
        const tmFromArt =
          remappedArtifacts.find((a) => a.kind === 'temp_model' && a.isSelected)?.tempModel ||
          remappedArtifacts.find((a) => a.kind === 'temp_model')?.tempModel ||
          (node.previewData?.tempModel as TempModelArtifact | undefined);
        if (tmFromArt && Array.isArray(tmFromArt.scenes) && tmFromArt.scenes.length > 0) {
          const echoSpec = resolveSpecialistForMicrojob({
            stepCode: node.stepCode,
            subjobRole: 'temp_scene',
          });
          tmFromArt.scenes.forEach((sc, idx) => {
            const scId = buildCanonicalAgentId({
              taskId: node.taskId,
              stepCode: node.stepCode,
              subjobRole: 'temp_scene',
              sceneIndex: idx,
            });
            sceneBranchesMap.set(scId, {
              agentId: scId,
              parentTaskId: node.taskId,
              stepCode: node.stepCode,
              subjobRole: 'temp_scene',
              specialist: echoSpec,
              label: `3.2.${idx + 1} · Echo (Efeito Cena ${idx + 1})`,
              executionNature: 'ai',
              engine: 'Vturbo / Nuvem',
              model: tmFromArt.llmModel || defaultModel,
              styleId: tmFromArt.styleId || defaultStyle,
              status: 'done',
              runsCount: 1,
              createdAt: nowIso,
              lastRunAt: nowIso,
              specs: {
                função: `Efeito Cena ${idx + 1}`,
                efeito: sc.effectName || sc.effectId,
                ato: sc.act,
                duração: `${sc.durationSec}s`,
              },
            });
          });
        }
      }

      // Garante que sempre exista pelo menos 1 subtrabalho Trilha Sonora e 1 Montagem Final
      const allBranches = Array.from(mergedByCanonical.values());
      if (!allBranches.some((b) => b.subjobRole === 'bgm')) {
        ensureStep3Branch('bgm', defaultModel, null);
      }
      if (!allBranches.some((b) => b.subjobRole === 'temp_model')) {
        ensureStep3Branch('temp_model', defaultModel, null);
      }

      const sceneNum = (id: string) => {
        const m = id.match(/:temp_scene:(\d+)/);
        return m ? parseInt(m[1], 10) : 0;
      };
      const sortedBranches = [
        ...Array.from(mergedByCanonical.values()).filter((b) => b.subjobRole === 'bgm'),
        ...Array.from(sceneBranchesMap.values()).sort(
          (a, b) => sceneNum(a.agentId) - sceneNum(b.agentId)
        ),
        ...Array.from(mergedByCanonical.values()).filter((b) => b.subjobRole !== 'bgm'),
      ];

      return { branches: sortedBranches, artifacts: remappedArtifacts };
    }

    // Consolida automaticamente agentes duplicados que executam o MESMO MOTOR
    // (unifica também trabalhos já salvos antes desta regra!)
    const mergedByCanonical = new Map<string, MicrojobAgentBranch>();
    const oldToCanonical = new Map<string, string>();

    for (const br of existingBranches) {
      const canonicalId =
        node.stepCode === 'step_2_tts'
          ? buildCanonicalAgentId({
              taskId: node.taskId,
              stepCode: node.stepCode,
              motor: br.engine || br.specs?.motor || br.model,
            })
          : br.agentId;

      oldToCanonical.set(br.agentId, canonicalId);
      const prev = mergedByCanonical.get(canonicalId);
      if (!prev) {
        const motorName =
          node.stepCode === 'step_2_tts'
            ? normalizeVoiceMotor(br.engine || br.specs?.motor) === 'edge-tts'
              ? 'Edge TTS Neural'
              : normalizeVoiceMotor(br.engine || br.specs?.motor)
            : br.label;
        mergedByCanonical.set(canonicalId, {
          ...br,
          agentId: canonicalId,
          label: node.stepCode === 'step_2_tts' ? `Motor ${motorName}` : br.label,
          engine: motorName,
        });
      } else {
        mergedByCanonical.set(canonicalId, {
          ...prev,
          status: br.status === 'running' || prev.status === 'running' ? 'running' : br.status,
          runsCount: (prev.runsCount || 0) + (br.runsCount || 0),
          durationMs: br.durationMs ?? prev.durationMs,
          lastRunAt: br.lastRunAt > prev.lastRunAt ? br.lastRunAt : prev.lastRunAt,
        });
      }
    }

    const remappedArtifacts = existingArtifacts.map((art) => ({
      ...art,
      agentId: oldToCanonical.get(art.agentId) || art.agentId,
    }));

    return {
      branches: Array.from(mergedByCanonical.values()),
      artifacts: remappedArtifacts,
    };
  }

  const p = node.previewData || {};
  const now = node.finishedAt || node.startedAt || new Date().toISOString();
  const nature = STEP_EXECUTION_META[node.stepCode]?.nature || 'code';

  if (node.stepCode === 'step_5_asset_item' && node.status === 'done') {
    const subOut = (node.output || {}) as Record<string, unknown>;
    const subPrev = (node.previewData || {}) as Record<string, unknown>;
    const subKindKey = String(node.input?.kind || subOut.kind || 'image').toLowerCase();
    const isProcedural =
      subOut.format === 'procedural_code' || ['environment', 'character', 'object'].includes(subKindKey);
    const videoUrl = typeof subPrev.videoUrl === 'string' ? subPrev.videoUrl : undefined;
    const imageUrl = typeof subPrev.imageUrl === 'string' ? subPrev.imageUrl : undefined;
    const artModel = String(subOut.model || node.input?.model || node.recommendedModel || '');
    return {
      branches: [],
      artifacts: [
        {
          artifactId: `art_${node.taskId}`,
          agentId: node.taskId,
          parentTaskId: node.taskId,
          stepCode: node.stepCode,
          kind: videoUrl ? 'video' : imageUrl ? 'image' : 'manifest',
          versionIndex: 1,
          label: isProcedural
            ? `Código (${subKindKey}) · ${artModel || 'LLM'}`
            : videoUrl
              ? `Vídeo IA · ${artModel || 'GPU'}`
              : `Imagem IA · ${artModel || 'GPU'}`,
          isSelected: true,
          createdAt: now,
          durationMs: node.durationMs,
          specs: {
            tipo: subKindKey,
            modelo: artModel || (isProcedural ? 'LLM' : 'GPU'),
          },
          ...(imageUrl ? { imageUrl } : {}),
          ...(videoUrl ? { videoUrl } : {}),
        },
      ],
    };
  }

  if (node.stepCode === 'step_6_specialist' && node.status === 'done') {
    const subOut = (node.output || {}) as Record<string, unknown>;
    const subPrev = (node.previewData || {}) as Record<string, unknown>;
    const videoUrl = typeof subPrev.videoUrl === 'string' ? subPrev.videoUrl : undefined;
    const imageUrl = typeof subPrev.imageUrl === 'string' ? subPrev.imageUrl : undefined;
    const slotName = String(node.input?.slotName || subOut.slotName || 'slot');
    const artModel = String(subOut.model || node.input?.model || node.recommendedModel || 'Motor');
    if (videoUrl || imageUrl || subOut.format === 'procedural_code' || subOut.proceduralSpec) {
      return {
        branches: [],
        artifacts: [
          {
            artifactId: `art_${node.taskId}`,
            agentId: node.taskId,
            parentTaskId: node.taskId,
            stepCode: node.stepCode,
            kind: videoUrl ? 'video' : imageUrl ? 'image' : 'manifest',
            versionIndex: 1,
            label: `${slotName} · ${videoUrl ? 'Vídeo' : imageUrl ? 'Imagem' : 'Código'}`,
            isSelected: true,
            createdAt: now,
            durationMs: node.durationMs,
            specs: { slot: slotName, modelo: artModel },
            ...(imageUrl ? { imageUrl } : {}),
            ...(videoUrl ? { videoUrl } : {}),
          },
        ],
      };
    }
  }

  if (node.stepCode === 'step_8_render_scene' && node.status === 'done') {
    const subOut = (node.output || {}) as Record<string, unknown>;
    const subPrev = (node.previewData || {}) as Record<string, unknown>;
    const videoUrl = String(subPrev.videoUrl || subOut.sceneVideoUrl || '').trim();
    const durSec = Number(subPrev.durationSec || subOut.durationSec || 0);
    const effId = String(subPrev.effectId || subOut.effectId || 'efeito');
    if (videoUrl) {
      const scNum = Number(node.sceneIndex ?? node.input?.sceneIndex ?? 0) + 1;
      return {
        branches: [],
        artifacts: [
          {
            artifactId: `art_${node.taskId}`,
            agentId: node.taskId,
            parentTaskId: node.taskId,
            stepCode: node.stepCode,
            kind: 'render_block',
            versionIndex: 1,
            label: `Bloco MP4 · C${scNum}`,
            isSelected: true,
            createdAt: now,
            durationMs: node.durationMs,
            durationSec: durSec || undefined,
            videoUrl,
            specs: { efeito: effId, duração: durSec ? `${durSec.toFixed(1)}s` : '—' },
          },
        ],
      };
    }
  }

  if (node.stepCode === 'step_11_concat' && node.status === 'done') {
    const subOut = (node.output || {}) as Record<string, unknown>;
    const subPrev = (node.previewData || {}) as Record<string, unknown>;
    const videoUrl = String(subPrev.videoUrl || subOut.concatVideoUrl || '').trim();
    if (videoUrl) {
      return {
        branches: [],
        artifacts: [
          {
            artifactId: `art_${node.taskId}`,
            agentId: node.taskId,
            parentTaskId: node.taskId,
            stepCode: node.stepCode,
            kind: 'render_block',
            versionIndex: 1,
            label: 'Vídeo Concatenado',
            isSelected: true,
            createdAt: now,
            durationMs: node.durationMs,
            videoUrl,
            specs: { etapa: '11.1 Concat' },
          },
        ],
      };
    }
  }

  if (node.stepCode === 'step_11_audio_mix' && node.status === 'done') {
    const subOut = (node.output || {}) as Record<string, unknown>;
    const subPrev = (node.previewData || {}) as Record<string, unknown>;
    const audioUrl = String(subPrev.audioUrl || subOut.mixedAudioUrl || '').trim();
    if (audioUrl) {
      return {
        branches: [],
        artifacts: [
          {
            artifactId: `art_${node.taskId}`,
            agentId: node.taskId,
            parentTaskId: node.taskId,
            stepCode: node.stepCode,
            kind: 'narration',
            versionIndex: 1,
            label: 'Master -14 LUFS',
            isSelected: true,
            createdAt: now,
            durationMs: node.durationMs,
            audioUrl,
            specs: { loudness: '-14 LUFS', etapa: '11.2 Mix' },
          },
        ],
      };
    }
  }

  if (
    (node.stepCode === 'step_11_publish' || node.stepCode === 'step_11_mix_deliver') &&
    node.status === 'done'
  ) {
    const subOut = (node.output || {}) as Record<string, unknown>;
    const subPrev = (node.previewData || {}) as Record<string, unknown>;
    const videoUrl = String(subPrev.videoUrl || subOut.videoUrl || '').trim();
    if (videoUrl) {
      return {
        branches: [],
        artifacts: [
          {
            artifactId: `art_${node.taskId}`,
            agentId: node.taskId,
            parentTaskId: node.taskId,
            stepCode: node.stepCode,
            kind: 'final_video',
            versionIndex: 1,
            label: 'MP4 Final',
            isSelected: true,
            createdAt: now,
            durationMs: node.durationMs,
            videoUrl,
            specs: { formato: 'MP4', loudness: '-14 LUFS' },
          },
        ],
      };
    }
  }

  if (node.stepCode === 'step_9_polish' && node.status === 'done') {
    return {
      branches: [],
      artifacts: [
        {
          artifactId: `art_${node.taskId}`,
          agentId: node.taskId,
          parentTaskId: node.taskId,
          stepCode: node.stepCode,
          kind: 'manifest',
          versionIndex: 1,
          label: 'Relatório Polish IA',
          isSelected: true,
          createdAt: now,
          durationMs: node.durationMs,
          specs: { modelo: String(p.llmModel || node.recommendedModel || 'LLM') },
        },
      ],
    };
  }

  if (node.stepCode === 'step_7_validate' && node.status === 'done') {
    return {
      branches: [],
      artifacts: [
        {
          artifactId: `art_${node.taskId}`,
          agentId: node.taskId,
          parentTaskId: node.taskId,
          stepCode: node.stepCode,
          kind: 'manifest',
          versionIndex: 1,
          label: 'Relatório QA & SFX',
          isSelected: true,
          createdAt: now,
          durationMs: node.durationMs,
          specs: { modo: 'Determinístico' },
        },
      ],
    };
  }

  if (node.stepCode === 'step_2_tts' && typeof p.audioUrl === 'string' && p.audioUrl) {
    const engineStr = String(p.voiceEngine || 'Edge TTS Neural');
    const voiceStr = String(p.voice || 'pt-BR-AntonioNeural');
    const speedStr = String(p.speed || '1.0x');
    const durSec = Number(p.durationSec || 0);
    const agentId = `legacy_agent_${node.taskId}`;
    return {
      branches: [
        {
          agentId,
          parentTaskId: node.taskId,
          stepCode: node.stepCode,
          label: engineStr,
          executionNature: nature,
          engine: engineStr,
          voice: voiceStr,
          speed: speedStr,
          status: node.status,
          durationMs: node.durationMs,
          runsCount: Math.max(1, node.attempts || 1),
          createdAt: now,
          lastRunAt: now,
          specs: { motor: engineStr, voz: voiceStr, velocidade: speedStr },
        },
      ],
      artifacts: [
        {
          artifactId: `legacy_art_nar_${node.taskId}`,
          parentTaskId: node.taskId,
          agentId,
          stepCode: node.stepCode,
          kind: 'narration',
          label: 'Áudio #1',
          versionIndex: 1,
          isSelected: true,
          createdAt: now,
          durationMs: node.durationMs,
          audioUrl: p.audioUrl,
          narrationText: typeof p.narrationText === 'string' ? p.narrationText : null,
          durationSec: durSec,
          specs: { motor: engineStr, voz: voiceStr, velocidade: speedStr, duração: `${durSec}s` },
        },
      ],
    };
  }

  if (node.stepCode === 'step_3_temp_model') {
    const llmStr = String(p.llmModel || node.recommendedModel || 'vTurbo Core 1.0');
    const styleStr = String(p.styleId || 'neon-line');
    const bgmAgentId = buildCanonicalAgentId({
      taskId: node.taskId,
      stepCode: node.stepCode,
      subjobRole: 'bgm',
      model: llmStr,
    });
    const tmAgentId = buildCanonicalAgentId({
      taskId: node.taskId,
      stepCode: node.stepCode,
      subjobRole: 'temp_model',
      model: llmStr,
    });

    const arts: MicrojobArtifactRecord[] = [];
    if (typeof p.bgmUrl === 'string' && p.bgmUrl) {
      arts.push({
        artifactId: `legacy_art_bgm_${node.taskId}`,
        parentTaskId: node.taskId,
        agentId: bgmAgentId,
        stepCode: node.stepCode,
        kind: 'bgm',
        label: 'Trilha #1',
        versionIndex: 1,
        isSelected: true,
        createdAt: now,
        durationMs: node.durationMs,
        bgmUrl: p.bgmUrl,
        bgmName: typeof p.bgmName === 'string' ? p.bgmName : 'Trilha Sonora',
        bgmMood: typeof p.bgmMood === 'string' ? p.bgmMood : null,
        bgmVolume: Number(p.bgmVolume ?? 0.18),
        specs: { trilha: String(p.bgmName || 'BGM'), llm: llmStr },
      });
    }
    const tm = p.tempModel as TempModelArtifact | undefined;
    if (tm && Array.isArray(tm.scenes)) {
      arts.push({
        artifactId: `legacy_art_tm_${node.taskId}`,
        parentTaskId: node.taskId,
        agentId: tmAgentId,
        stepCode: node.stepCode,
        kind: 'temp_model',
        label: 'Modelo Temp. #1',
        versionIndex: 1,
        isSelected: true,
        createdAt: now,
        durationMs: node.durationMs,
        tempModel: tm,
        durationSec: tm.totalDurationSec,
        specs: { cenas: `${tm.scenes.length} cenas`, estilo: tm.styleId, llm: llmStr },
      });
    }

    const hasBgm = arts.some((a) => a.kind === 'bgm');
    const hasTm = arts.some((a) => a.kind === 'temp_model');

    return {
      branches: [
        {
          agentId: bgmAgentId,
          parentTaskId: node.taskId,
          stepCode: node.stepCode,
          subjobRole: 'bgm',
          label: `Trilha Sonora · ${llmStr}`,
          executionNature: 'ai',
          engine: 'vTurbo Core',
          model: llmStr,
          status: hasBgm ? node.status : 'pending',
          durationMs: hasBgm ? node.durationMs : undefined,
          runsCount: hasBgm ? Math.max(1, node.attempts || 1) : 0,
          createdAt: now,
          lastRunAt: now,
          specs: { função: 'Trilha Sonora (BGM)', modelo: llmStr },
        },
        {
          agentId: tmAgentId,
          parentTaskId: node.taskId,
          stepCode: node.stepCode,
          subjobRole: 'temp_model',
          label: `Modelo Temporário · ${llmStr}`,
          executionNature: 'ai',
          engine: 'vTurbo Core',
          model: llmStr,
          styleId: styleStr,
          status: hasTm ? node.status : 'pending',
          durationMs: hasTm ? node.durationMs : undefined,
          runsCount: hasTm ? Math.max(1, node.attempts || 1) : 0,
          createdAt: now,
          lastRunAt: now,
          specs: { função: 'Modelo Temporário', modelo: llmStr, estilo: styleStr },
        },
      ],
      artifacts: arts,
    };
  }

  return { branches: [], artifacts: [] };
}

/**
 * Layout Bottom-Up Anti-Sobreposição (Árvore Genealógica Real):
 * Nível 0: Núcleo Orquestrador com LARGURA FIXA (1420px) centralizado e UM ÚNICO NÚCLEO SINÁPTICO
 *          no centro inferior (`core-hub`) de onde partem TODAS as 11 conexões de base!
 * Nível 1: Todas as 11 Etapas (cards enriquecidos com telemetria completa)
 * Nível 2: Galhos de Agentes (Retângulos lado a lado com especificações completas)
 * Nível 3: Artefatos Digitais (Octógonos 3D de 8 lados lado a lado abaixo de cada Agente)
 */
export function buildNeuralGenealogyGraph(params: {
  graph: MicrojobGraphState;
  selectedSelectionId: string;
  busyTaskId: string | null;
  coreMeta: CoreMetaInput;
  layoutMode?: NeuralLayoutMode;
}): { nodes: Node[]; edges: Edge<NeuralEdgeData>[] } {
  const { graph, selectedSelectionId, busyTaskId, coreMeta, layoutMode = 'radial' } = params;

  const nodeById = new Map<string, MicrojobNode>();
  const subtasksByParent = new Map<string, MicrojobNode[]>();
  const orderedSet = new Set(ORDERED_11_IDS);
  for (const n of graph.nodes) {
    nodeById.set(n.taskId, n);
  }
  const looseRootIds: string[] = [];
  for (const n of graph.nodes) {
    if (orderedSet.has(n.taskId)) continue;
    // Qualquer nó com parentTaskId válido no grafo vira filho do seu pai (independente de category!)
    if (n.parentTaskId && n.parentTaskId !== 'core_orchestrator' && nodeById.has(n.parentTaskId)) {
      const list = subtasksByParent.get(n.parentTaskId) || [];
      list.push(n);
      subtasksByParent.set(n.parentTaskId, list);
    } else {
      // Nó avulso / órfão / etapa extra fora das 11 oficiais -> liga diretamente ao Núcleo Orquestrador!
      looseRootIds.push(n.taskId);
    }
  }

  // Geometria com folga generosa para linhas limpas e ZERO sobreposição de cards
  const CORE_FIXED_W = 1420;
  const STAGE_CARD_W = 282;
  const AGENT_CARD_W = 276;
  const ARTIFACT_W = 166;
  const ARTIFACT_GAP = 28;
  const AGENT_GAP = 42;
  const STAGE_COL_GAP = 64;

  // No modo Automático, oculta os nós de Checkpoints humanos (Etapa 4 e Etapa 10)
  const baseStageIds =
    coreMeta.executionMode === 'auto'
      ? ORDERED_11_IDS.filter(
          (id) => id !== 'step_4_checkpoint_1' && id !== 'step_10_checkpoint_2'
        )
      : ORDERED_11_IDS;
  const visibleStageIds = [...baseStageIds, ...looseRootIds];

  interface ComputedAgentSlot {
    id: string;
    branch: MicrojobAgentBranch;
    subtaskNode?: MicrojobNode;
    artifacts: MicrojobArtifactRecord[];
    specialists?: ComputedAgentSlot[];
    width: number;
  }

  interface ComputedStageColumn {
    taskId: string;
    stepNumber: number;
    node: MicrojobNode;
    agentSlots: ComputedAgentSlot[];
    /** Artefatos diretos da etapa que não estão vinculados a nenhum branch/subtask (ex.: Etapa 7, 9, 11 monolítica) */
    directArtifacts: MicrojobArtifactRecord[];
    totalArtifacts: number;
    officialSummary: string | null;
    activeEngineModel: string;
    width: number;
    centerX: number;
    startX: number;
  }

  const columns: ComputedStageColumn[] = [];
  let totalAgentsGlobal = 0;
  let totalArtifactsGlobal = 0;
  let totalExecutionMs = 0;
  let completedSteps = 0;

  let officialNarrationLabel: string | null = null;
  let officialBgmLabel: string | null = null;
  let officialTempModelLabel: string | null = null;

  // Passo 1 (Bottom-Up): mede a largura real de cada subárvore
  visibleStageIds.forEach((taskId, idx) => {
    const n = nodeById.get(taskId);
    if (!n) return;

    if (n.status === 'done' || n.status === 'skipped') completedSteps += 1;
    if (typeof n.durationMs === 'number' && n.durationMs > 0) totalExecutionMs += n.durationMs;

    const { branches, artifacts } = resolveEffectiveBranchesAndArtifacts(n);
    const dynamicSubtasks = subtasksByParent.get(taskId) || [];

    let officialSummary: string | null = null;
    if (taskId === 'step_2_tts') {
      const sel = artifacts.find((a) => a.kind === 'narration' && a.isSelected) || artifacts[artifacts.length - 1];
      if (sel) {
        officialNarrationLabel = `${sel.label}${sel.durationSec ? ` (${sel.durationSec}s)` : ''}`;
        officialSummary = officialNarrationLabel;
      }
    } else if (taskId === 'step_3_temp_model') {
      const selBgm = artifacts.find((a) => a.kind === 'bgm' && a.isSelected);
      if (selBgm) officialBgmLabel = selBgm.bgmName || selBgm.label;
      const selTm = artifacts.find((a) => a.kind === 'temp_model' && a.isSelected);
      if (selTm) officialTempModelLabel = `${selTm.label} · ${selTm.tempModel?.scenes?.length || 0} cenas`;
      if (officialBgmLabel || officialTempModelLabel) {
        officialSummary = officialBgmLabel || officialTempModelLabel;
      }
    } else {
      const selAny = artifacts.find((a) => a.isSelected);
      if (selAny) officialSummary = selAny.label;
    }

    const activeEngineModel =
      String(
        n.previewData?.voiceEngine ||
          n.previewData?.llmModel ||
          n.output?.llmModel ||
          n.output?.voiceEngine ||
          n.recommendedModel ||
          (STEP_EXECUTION_META[n.stepCode]?.nature === 'code'
            ? 'Motor Determinístico'
            : STEP_EXECUTION_META[n.stepCode]?.nature === 'human'
              ? 'Revisão Humana'
              : 'Automático')
      );

    const agentSlots: ComputedAgentSlot[] = [];
    const consumedArtifactIds = new Set<string>();

    for (const br of branches) {
      const resolvedBrSpecialist =
        br.specialist ||
        resolveSpecialistForMicrojob({
          stepCode: br.stepCode,
          subjobRole: br.subjobRole,
        });
      const enrichedBr: MicrojobAgentBranch = {
        ...br,
        specialist: resolvedBrSpecialist,
      };
      const brArts = artifacts.filter((a) => a.agentId === br.agentId);
      for (const a of brArts) consumedArtifactIds.add(a.artifactId);
      const artsRowW =
        brArts.length > 0
          ? brArts.length * ARTIFACT_W + (brArts.length - 1) * ARTIFACT_GAP
          : 0;
      const slotW = Math.max(AGENT_CARD_W, artsRowW);
      agentSlots.push({
        id: br.agentId,
        branch: enrichedBr,
        artifacts: brArts,
        width: slotW,
      });
    }

    const SUB_KIND_LABELS: Record<string, string> = {
      reused_bundle: 'Reutilizados da Biblioteca',
      environment: 'Ambiente / Background',
      character: 'Personagem',
      object: 'Objeto 2D/3D',
      overlay: 'Overlay Visual',
      video: 'Vídeo Generativo',
      image: 'Imagem Generativa',
    };

    const buildSubtaskSlot = (
      sub: MicrojobNode,
      parentId: string,
      depth: number
    ): ComputedAgentSlot => {
      if (typeof sub.durationMs === 'number' && sub.durationMs > 0) totalExecutionMs += sub.durationMs;
      const subResolved = resolveEffectiveBranchesAndArtifacts(sub);
      const subArts = [...subResolved.artifacts];
      const isReusedBundle =
        sub.input?.mode === 'reused_bundle' || sub.input?.kind === 'reused_bundle';
      const subNature: MicrojobExecutionNature = isReusedBundle
        ? 'code'
        : STEP_EXECUTION_META[sub.stepCode]?.nature || 'ai';
      const subKindKey = String(sub.input?.kind || '').toLowerCase();
      const subSpecialty =
        sub.stepCode === 'step_5_asset_item'
          ? SUB_KIND_LABELS[subKindKey] || 'Imagem Generativa'
          : sub.stepCode === 'step_6_enrich_scene'
            ? 'Enriquecimento de Cena'
            : sub.stepCode === 'step_6_specialist'
              ? SUB_KIND_LABELS[subKindKey] || 'Especialista'
              : sub.stepCode === 'step_8_render_scene'
                ? 'Renderização de Bloco MP4'
                : sub.stepCode === 'step_11_concat'
                  ? 'Concatenação de Blocos'
                  : sub.stepCode === 'step_11_audio_mix'
                    ? 'Mixagem Master -14 LUFS'
                    : sub.stepCode === 'step_11_publish'
                      ? 'Publicação MP4 Final'
                      : sub.label;
      const subInheritedModel = isReusedBundle
        ? 'Catálogo da Marca (0ms)'
        : String(sub.input?.model || sub.recommendedModel || '').trim();
      const subSpecialist =
        sub.specialist ||
        resolveSpecialistForMicrojob({
          stepCode: sub.stepCode,
          kind: subKindKey,
          mode: typeof sub.input?.mode === 'string' ? sub.input.mode : undefined,
        });

      const directChildren = depth < 4 ? subtasksByParent.get(sub.taskId) || [] : [];
      const childSlots = directChildren.map((ch) => buildSubtaskSlot(ch, sub.taskId, depth + 1));

      const artsRowW =
        subArts.length > 0
          ? subArts.length * ARTIFACT_W + (subArts.length - 1) * ARTIFACT_GAP
          : 0;
      const childrenRowW =
        childSlots.length > 0
          ? childSlots.reduce((acc, c) => acc + c.width, 0) + (childSlots.length - 1) * AGENT_GAP
          : 0;
      const slotW = Math.max(AGENT_CARD_W, artsRowW, childrenRowW);

      return {
        id: sub.taskId,
        subtaskNode: sub,
        branch: {
          agentId: sub.taskId,
          parentTaskId: parentId,
          stepCode: sub.stepCode,
          label: sub.label,
          specialist: subSpecialist,
          executionNature: subNature,
          engine: subInheritedModel || sub.engineMode || 'Worker',
          model: subInheritedModel || sub.recommendedModel,
          status: sub.status,
          durationMs: sub.durationMs,
          runsCount: sub.attempts || 0,
          createdAt: sub.startedAt || new Date().toISOString(),
          lastRunAt: sub.finishedAt || sub.startedAt || new Date().toISOString(),
          specs: {
            função: subSpecialty,
            motor: subInheritedModel || sub.engineMode || 'vTurbo Core',
          },
        },
        artifacts: subArts,
        specialists: childSlots,
        width: slotW,
      };
    };

    for (const sub of dynamicSubtasks) {
      agentSlots.push(buildSubtaskSlot(sub, taskId, 1));
    }

    // Quaisquer artefatos da própria etapa não capturados por um branch viram artefatos diretos (ZERO artefatos perdidos!)
    const directArtifacts = artifacts.filter((a) => !consumedArtifactIds.has(a.artifactId));

    const countSlotAgents = (slots: ComputedAgentSlot[]): number =>
      slots.reduce((acc, s) => acc + 1 + countSlotAgents(s.specialists || []), 0);
    const countSlotArtifacts = (slots: ComputedAgentSlot[]): number =>
      slots.reduce((acc, s) => acc + s.artifacts.length + countSlotArtifacts(s.specialists || []), 0);

    const directArtsW =
      directArtifacts.length > 0
        ? directArtifacts.length * ARTIFACT_W + (directArtifacts.length - 1) * ARTIFACT_GAP
        : 0;
    const totalAgentsW =
      agentSlots.length > 0
        ? agentSlots.reduce((acc, s) => acc + s.width, 0) + (agentSlots.length - 1) * AGENT_GAP
        : 0;
    const colW = Math.max(STAGE_CARD_W, totalAgentsW, directArtsW);
    const colAgentCount = countSlotAgents(agentSlots);
    const colArtCount = directArtifacts.length + countSlotArtifacts(agentSlots);

    totalAgentsGlobal += colAgentCount;
    totalArtifactsGlobal += colArtCount;

    columns.push({
      taskId,
      stepNumber: idx + 1,
      node: n,
      agentSlots,
      directArtifacts,
      totalArtifacts: colArtCount,
      officialSummary,
      activeEngineModel,
      width: colW,
      startX: 0,
      centerX: 0,
    });
  });

  // Passo 2 (Top-Down): distribui colunas X sem sobreposição
  let cursorX = 40;
  for (const col of columns) {
    col.startX = cursorX;
    col.centerX = cursorX + col.width / 2;
    cursorX += col.width + STAGE_COL_GAP;
  }

  const activeNode =
    graph.nodes.find((n) => n.status === 'running') ||
    graph.nodes.find((n) => n.taskId === selectedSelectionId) ||
    graph.nodes[0];

  const rfNodes: Node[] = [];
  const rfEdges: Edge<NeuralEdgeData>[] = [];

  // ── NÍVEL 0: NÚCLEO ORQUESTRADOR OCTOGONAL NO CENTRO EXATO (0, 0) ──
  const OCT_SIZE = 540;
  rfNodes.push({
    id: 'core_orchestrator',
    type: 'coreOrchestrator',
    position: { x: -OCT_SIZE / 2, y: -OCT_SIZE / 2 },
    draggable: true,
    data: {
      ...coreMeta,
      isSelected: selectedSelectionId === 'core_orchestrator',
      fixedWidth: OCT_SIZE,
      portCount: 8,
      totalSteps: columns.length,
      completedSteps,
      totalAgents: totalAgentsGlobal,
      totalArtifacts: totalArtifactsGlobal,
      totalExecutionMs,
      state: graph.state,
      activeLabel: activeNode?.label || 'Pronto',
      officialNarrationLabel,
      officialBgmLabel,
      officialTempModelLabel,
    } satisfies CoreNodeData,
  });

  // ── Linhagem Ativa (destaca o caminho completo do Nó Selecionado até o Núcleo) ──
  const selectedLineageIds = new Set<string>();
  if (selectedSelectionId) {
    selectedLineageIds.add(selectedSelectionId);
    const markSlotLineage = (slot: ComputedAgentSlot, ancestors: string[]): boolean => {
      if (slot.id === selectedSelectionId) {
        ancestors.forEach((id) => selectedLineageIds.add(id));
        for (const ch of slot.specialists || []) selectedLineageIds.add(ch.id);
        for (const ar of slot.artifacts) selectedLineageIds.add(ar.artifactId);
        return true;
      }
      for (const ar of slot.artifacts) {
        if (ar.artifactId === selectedSelectionId) {
          selectedLineageIds.add(slot.id);
          ancestors.forEach((id) => selectedLineageIds.add(id));
          return true;
        }
      }
      for (const ch of slot.specialists || []) {
        if (markSlotLineage(ch, [...ancestors, slot.id])) return true;
      }
      return false;
    };
    for (const col of columns) {
      if (col.taskId === selectedSelectionId) {
        for (const sl of col.agentSlots) selectedLineageIds.add(sl.id);
        for (const ar of col.directArtifacts) selectedLineageIds.add(ar.artifactId);
      }
      for (const ar of col.directArtifacts) {
        if (ar.artifactId === selectedSelectionId) {
          selectedLineageIds.add(col.taskId);
        }
      }
      for (const sl of col.agentSlots) {
        markSlotLineage(sl, [col.taskId]);
      }
    }
  }

  // ── NÍVEIS 1, 2, 3 e 4: LAYOUT GALÁXIA RADIAL 360° COM SETORES DISJUNTOS & MULTI-ANEL ──
  // 1. Mede carga real de folhas (subtrabalhos + especialistas) e garante fatia mínima por etapa
  const leafLoads = columns.map((col) => {
    if (col.agentSlots.length === 0) return 1;
    return col.agentSlots.reduce(
      (acc, s) =>
        acc + Math.max(1, s.specialists?.length || 0, s.artifacts.length > 1 ? 1.4 : 1),
      0
    );
  });
  const MIN_STAGE_SLICE = Math.min(0.32, (Math.PI * 0.92) / Math.max(1, columns.length));
  const freeAngle = Math.max(0, Math.PI * 2 - columns.length * MIN_STAGE_SLICE);
  const extraDemands = leafLoads.map((l) => Math.max(0, l - 1));
  const totalExtra = extraDemands.reduce((a, b) => a + b, 0);

  const stageSlices = columns.map((_, i) =>
    totalExtra > 0
      ? MIN_STAGE_SLICE + freeAngle * (extraDemands[i] / totalExtra)
      : (Math.PI * 2) / Math.max(1, columns.length)
  );

  // Centraliza a etapa mais pesada (ex.: Etapa 6) exatamente embaixo (+PI/2) para simetria perfeita
  let heaviestIdx = 0;
  for (let i = 1; i < leafLoads.length; i++) {
    if (leafLoads[i] > leafLoads[heaviestIdx]) heaviestIdx = i;
  }
  const sumBeforeHeaviest = stageSlices
    .slice(0, heaviestIdx)
    .reduce((acc, s) => acc + s, 0);
  let angleCursor = Math.PI / 2 - (sumBeforeHeaviest + (stageSlices[heaviestIdx] || 0) / 2);

  const stageAngles: Array<{ center: number; slice: number }> = [];
  for (let i = 0; i < columns.length; i++) {
    const slice = stageSlices[i];
    stageAngles.push({ center: angleCursor + slice / 2, slice });
    angleCursor += slice;
  }

  // Anel 1 coeso: todas as etapas formam um anel limpo sem sobreposição ao redor do Octógono Central
  const minSlice = Math.min(...stageAngles.map((s) => s.slice));
  const R_STAGE_RING = Math.max(980, Math.ceil(390 / Math.max(0.18, minSlice)));
  const TIER_STEP_R = 275;

  columns.forEach((col, colIdx) => {
    const meta = STEP_EXECUTION_META[col.node.stepCode];
    const { center: angle, slice: sliceAngle } = stageAngles[colIdx];
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    const stageR = R_STAGE_RING;
    const stageCenterX = cosA * stageR;
    const stageCenterY = sinA * stageR;
    const stageX = Math.round(stageCenterX - STAGE_CARD_W / 2);
    const stageY = Math.round(stageCenterY - 132);
    const isStageSelected = selectedSelectionId === col.taskId;
    const stageLineageFocus = selectedLineageIds.has(col.taskId);

    rfNodes.push({
      id: col.taskId,
      type: 'neuralSubcore',
      position: { x: stageX, y: stageY },
      draggable: true,
      data: {
        node: col.node,
        stepNumber: col.stepNumber,
        executionNature: meta?.nature || 'code',
        natureBadgeLabel: meta?.badgeLabel || 'Código',
        shortPurpose: meta?.shortPurpose || '',
        isSelected: isStageSelected,
        isBusy: busyTaskId === col.taskId,
        isScalable: SCALABLE_SUBCORE_IDS.has(col.taskId),
        agentCount: col.agentSlots.length,
        artifactCount: col.totalArtifacts,
        activeEngineModel: col.activeEngineModel,
        officialArtifactSummary: col.officialSummary,
      } satisfies SubcoreNodeData,
    });

    const normalizedAngle = ((angle + Math.PI / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const octPortIdx = Math.round(normalizedAngle / (Math.PI / 4)) % 8;
    const mappedOctPort = `oct-${octPortIdx}`;
    const stageEdgeStatus = resolveEdgeStatus(
      col.node.status,
      isStageSelected || stageLineageFocus,
      false
    );
    rfEdges.push({
      id: `e-core-${col.taskId}`,
      source: 'core_orchestrator',
      sourceHandle: mappedOctPort,
      target: col.taskId,
      type: 'neuralSynapse',
      data: {
        variant: 'core',
        status: stageEdgeStatus,
        animatedPulse:
          stageEdgeStatus === 'running' ||
          stageEdgeStatus === 'active_focus' ||
          col.node.status === 'done',
        siblingIndex: colIdx,
        siblingCount: columns.length,
      },
    });

    // Artefatos diretos da Etapa (sem branch intermediário — ex.: Etapa 7, 9, 11 monolítica ou avulso)
    if (col.directArtifacts.length > 0) {
      const directBaseR = R_STAGE_RING + 320;
      const directArc = Math.min(sliceAngle * 0.72, Math.max(0.14, col.directArtifacts.length * 0.14));
      col.directArtifacts.forEach((art, artIdx) => {
        const aAngle =
          col.directArtifacts.length === 1
            ? angle
            : angle - directArc / 2 + directArc * ((artIdx + 0.5) / col.directArtifacts.length);
        const artX = Math.round(Math.cos(aAngle) * directBaseR - ARTIFACT_W / 2);
        const artY = Math.round(Math.sin(aAngle) * directBaseR - 87);
        const isArtSelected = selectedSelectionId === art.artifactId;
        const artLineageFocus = selectedLineageIds.has(art.artifactId);
        rfNodes.push({
          id: art.artifactId,
          type: 'digitalArtifactOctagon',
          position: { x: artX, y: artY },
          draggable: true,
          data: {
            artifact: art,
            parentNode: col.node,
            isSelectedInInspector: isArtSelected,
          } satisfies ArtifactOctagonNodeData,
        });
        const artEdgeStatus = resolveEdgeStatus(
          'done',
          isArtSelected || artLineageFocus,
          art.isSelected
        );
        rfEdges.push({
          id: `e-art-stage-${col.taskId}-${art.artifactId}`,
          source: col.taskId,
          target: art.artifactId,
          type: 'neuralSynapse',
          data: {
            variant: 'artifact',
            status: artEdgeStatus,
            animatedPulse: art.isSelected || isArtSelected || artLineageFocus,
            siblingIndex: artIdx,
            siblingCount: col.directArtifacts.length,
          },
        });
      });
    }

    // Particionamento angular estritamente disjunto para Ring 2 (Subtrabalhos), Ring 3 (Especialistas) e Ring 4 (Artefatos)
    if (col.agentSlots.length > 0) {
      const slotCount = col.agentSlots.length;
      const usableArc = Math.max(0.24, sliceAngle * 0.9);
      const slotWeights = col.agentSlots.map((s) =>
        Math.max(1, s.specialists?.length || 0, s.artifacts.length > 1 ? 1.4 : 1)
      );
      const totalSlotWeight = slotWeights.reduce((a, b) => a + b, 0) || 1;

      let subCursor = angle - usableArc / 2;
      const slotSectors = col.agentSlots.map((_, i) => {
        const span = usableArc * (slotWeights[i] / totalSlotWeight);
        const sector = { start: subCursor, end: subCursor + span, center: subCursor + span / 2 };
        subCursor += span;
        return sector;
      });

      let minSlotGap = usableArc;
      for (let i = 1; i < slotSectors.length; i++) {
        minSlotGap = Math.min(minSlotGap, slotSectors[i].center - slotSectors[i - 1].center);
      }

      const rawAgentR = Math.ceil(340 / Math.max(0.02, minSlotGap));
      const agentTiers =
        slotCount <= 2
          ? 1
          : minSlotGap < 0.08 && slotCount >= 7
            ? 3
            : slotCount >= 5 && rawAgentR > R_STAGE_RING + 980
              ? 2
              : 1;
      const agentBaseR = Math.max(
        R_STAGE_RING + 450,
        Math.ceil(340 / Math.max(0.03, minSlotGap * agentTiers))
      );
      const stageAgentMaxR = agentBaseR + (agentTiers - 1) * TIER_STEP_R;

      // Calcula espaçamento angular dos Especialistas Nível 3 em toda a etapa para escalonar em 1..3 anéis
      const allSpecAngles: number[] = [];
      col.agentSlots.forEach((slot, sIdx) => {
        const specs = slot.specialists || [];
        if (specs.length === 0) return;
        const sec = slotSectors[sIdx];
        const secSpan = sec.end - sec.start;
        specs.forEach((_, k) => {
          allSpecAngles.push(sec.start + secSpan * ((k + 0.5) / specs.length));
        });
      });
      allSpecAngles.sort((a, b) => a - b);
      let minSpecGap = usableArc;
      for (let i = 1; i < allSpecAngles.length; i++) {
        minSpecGap = Math.min(minSpecGap, allSpecAngles[i] - allSpecAngles[i - 1]);
      }
      const totalSpecs = allSpecAngles.length;
      const specTiers =
        totalSpecs <= 1 ? 1 : minSpecGap < 0.065 ? 3 : minSpecGap < 0.14 ? 2 : 1;
      const specBaseR = Math.max(
        stageAgentMaxR + 370,
        Math.ceil(316 / Math.max(0.03, minSpecGap * specTiers))
      );
      const stageSpecMaxR = specBaseR + (specTiers - 1) * TIER_STEP_R;

      let globalSpecIdx = 0;

      col.agentSlots.forEach((slot, slotIdx) => {
        const sector = slotSectors[slotIdx];
        const slotAngle = sector.center;
        const slotCos = Math.cos(slotAngle);
        const slotSin = Math.sin(slotAngle);
        const agentR = agentBaseR + (slotIdx % agentTiers) * TIER_STEP_R;
        const slotCenterX = slotCos * agentR;
        const slotCenterY = slotSin * agentR;
        const agentCardX = Math.round(slotCenterX - AGENT_CARD_W / 2);
        const agentCardY = Math.round(slotCenterY - 108);
        const isAgentSelected = selectedSelectionId === slot.id;
        const agentLineageFocus = selectedLineageIds.has(slot.id);
        const hasOfficialChild = slot.artifacts.some((a) => a.isSelected);

        rfNodes.push({
          id: slot.id,
          type: 'neuralAgentBranch',
          position: { x: agentCardX, y: agentCardY },
          draggable: true,
          data: {
            agent: slot.branch,
            parentNode: col.node,
            artifactCount: slot.artifacts.length,
            hasOfficialArtifact: hasOfficialChild,
            isSelected: isAgentSelected,
            isBusy: busyTaskId === slot.id,
            isExecutableSubtask: Boolean(slot.subtaskNode),
            subtaskNode: slot.subtaskNode,
          } satisfies AgentBranchNodeData,
        });

        const agentEdgeStatus = resolveEdgeStatus(
          slot.branch.status,
          isAgentSelected || agentLineageFocus,
          hasOfficialChild
        );

        rfEdges.push({
          id: `e-agent-${col.taskId}-${slot.id}`,
          source: col.taskId,
          target: slot.id,
          type: 'neuralSynapse',
          data: {
            variant: 'agent',
            status: agentEdgeStatus,
            animatedPulse:
              agentEdgeStatus === 'running' ||
              agentEdgeStatus === 'active_focus' ||
              agentEdgeStatus === 'done' ||
              hasOfficialChild,
            siblingIndex: slotIdx,
            siblingCount: col.agentSlots.length,
          },
        });

        // Nível 3: Especialistas dentro do sub-setor angular exclusivo [sector.start, sector.end]
        if (slot.specialists && slot.specialists.length > 0) {
          const secSpan = sector.end - sector.start;
          const spCount = slot.specialists.length;

          slot.specialists.forEach((sp, spIdx) => {
            const spAngle = sector.start + secSpan * ((spIdx + 0.5) / spCount);
            const spCos = Math.cos(spAngle);
            const spSin = Math.sin(spAngle);
            const spR = specBaseR + (globalSpecIdx % specTiers) * TIER_STEP_R;
            globalSpecIdx += 1;

            const spCenterX = spCos * spR;
            const spCenterY = spSin * spR;
            const spCardX = Math.round(spCenterX - AGENT_CARD_W / 2);
            const spCardY = Math.round(spCenterY - 108);
            const isSpSelected = selectedSelectionId === sp.id;
            const spLineageFocus = selectedLineageIds.has(sp.id);
            const spHasOfficial = sp.artifacts.some((a) => a.isSelected);

            rfNodes.push({
              id: sp.id,
              type: 'neuralAgentBranch',
              position: { x: spCardX, y: spCardY },
              draggable: true,
              data: {
                agent: sp.branch,
                parentNode: slot.subtaskNode || col.node,
                artifactCount: sp.artifacts.length,
                hasOfficialArtifact: spHasOfficial,
                isSelected: isSpSelected,
                isBusy: busyTaskId === sp.id,
                isExecutableSubtask: Boolean(sp.subtaskNode),
                subtaskNode: sp.subtaskNode,
              } satisfies AgentBranchNodeData,
            });

            const spEdgeStatus = resolveEdgeStatus(
              sp.branch.status,
              isSpSelected || spLineageFocus,
              spHasOfficial
            );
            rfEdges.push({
              id: `e-spec-${slot.id}-${sp.id}`,
              source: slot.id,
              target: sp.id,
              type: 'neuralSynapse',
              data: {
                variant: 'agent',
                status: spEdgeStatus,
                animatedPulse:
                  spEdgeStatus === 'running' ||
                  spEdgeStatus === 'active_focus' ||
                  spEdgeStatus === 'done' ||
                  spHasOfficial,
                siblingIndex: spIdx,
                siblingCount: spCount,
              },
            });

            // Artefatos dos Especialistas escalonados em multi-anel além de stageSpecMaxR (evita sobreposição na Etapa 6!)
            if (sp.artifacts.length > 0) {
              const spArtTierOffset = ((globalSpecIdx - 1) % specTiers) * 195;
              sp.artifacts.forEach((art, artIdx) => {
                const artR = stageSpecMaxR + 245 + spArtTierOffset + artIdx * 195;
                const artX = Math.round(spCos * artR - ARTIFACT_W / 2);
                const artY = Math.round(spSin * artR - 87);
                const isArtSelected = selectedSelectionId === art.artifactId;
                const artLineageFocus = selectedLineageIds.has(art.artifactId);
                rfNodes.push({
                  id: art.artifactId,
                  type: 'digitalArtifactOctagon',
                  position: { x: artX, y: artY },
                  draggable: true,
                  data: {
                    artifact: art,
                    parentNode: sp.subtaskNode || col.node,
                    isSelected: art.isSelected,
                    isSelectedInInspector: isArtSelected,
                  } satisfies ArtifactOctagonNodeData,
                });
                const artEdgeStatus = resolveEdgeStatus(
                  'done',
                  isArtSelected || artLineageFocus,
                  art.isSelected
                );
                rfEdges.push({
                  id: `e-art-${sp.id}-${art.artifactId}`,
                  source: sp.id,
                  target: art.artifactId,
                  type: 'neuralSynapse',
                  data: {
                    variant: 'artifact',
                    status: artEdgeStatus,
                    animatedPulse: art.isSelected || isArtSelected || artLineageFocus,
                    siblingIndex: artIdx,
                    siblingCount: sp.artifacts.length,
                  },
                });
              });
            }

            // Nível 4 extra (bisnetos): caso um especialista tenha filhos próprios no grafo, também renderiza todos
            if (sp.specialists && sp.specialists.length > 0) {
              const ggCount = sp.specialists.length;
              const ggSpan = Math.max(0.03, secSpan / Math.max(1, spCount));
              sp.specialists.forEach((gg, ggIdx) => {
                const ggAngle = spAngle - ggSpan / 2 + ggSpan * ((ggIdx + 0.5) / ggCount);
                const ggR = stageSpecMaxR + 340;
                const ggX = Math.round(Math.cos(ggAngle) * ggR - AGENT_CARD_W / 2);
                const ggY = Math.round(Math.sin(ggAngle) * ggR - 108);
                rfNodes.push({
                  id: gg.id,
                  type: 'neuralAgentBranch',
                  position: { x: ggX, y: ggY },
                  draggable: true,
                  data: {
                    agent: gg.branch,
                    parentNode: sp.subtaskNode || col.node,
                    artifactCount: gg.artifacts.length,
                    hasOfficialArtifact: gg.artifacts.some((a) => a.isSelected),
                    isSelected: selectedSelectionId === gg.id,
                    isBusy: busyTaskId === gg.id,
                    isExecutableSubtask: Boolean(gg.subtaskNode),
                    subtaskNode: gg.subtaskNode,
                  } satisfies AgentBranchNodeData,
                });
                rfEdges.push({
                  id: `e-gg-${sp.id}-${gg.id}`,
                  source: sp.id,
                  target: gg.id,
                  type: 'neuralSynapse',
                  data: {
                    variant: 'agent',
                    status: resolveEdgeStatus(gg.branch.status, selectedSelectionId === gg.id, false),
                    animatedPulse: gg.branch.status === 'running' || gg.branch.status === 'done',
                    siblingIndex: ggIdx,
                    siblingCount: ggCount,
                  },
                });
              });
            }
          });
        }

        // Ring 4: Artefatos diretos de subtrabalhos (Etapas 2, 3, 5) fora do anel de agentes
        if (slot.artifacts.length > 0) {
          const baseArtR = stageAgentMaxR + 280;
          const secSpan = Math.max(0.04, sector.end - sector.start);
          const canFitTwoCols =
            slot.artifacts.length > 1 && baseArtR * secSpan >= (ARTIFACT_W + 24) * 2;
          const colsPerRow = canFitTwoCols ? 2 : 1;
          const rowStepR = 200;

          slot.artifacts.forEach((art, artIdx) => {
            const row = Math.floor(artIdx / colsPerRow);
            const colInRow = artIdx % colsPerRow;
            const itemsInThisRow = Math.min(colsPerRow, slot.artifacts.length - row * colsPerRow);
            const curArtR = baseArtR + row * rowStepR;
            const artAngle =
              itemsInThisRow === 1
                ? slotAngle
                : sector.start + secSpan * ((colInRow + 0.5) / itemsInThisRow);
            const artX = Math.round(Math.cos(artAngle) * curArtR - ARTIFACT_W / 2);
            const artY = Math.round(Math.sin(artAngle) * curArtR - 87);
            const isArtSelected = selectedSelectionId === art.artifactId;
            const artLineageFocus = selectedLineageIds.has(art.artifactId);
            rfNodes.push({
              id: art.artifactId,
              type: 'digitalArtifactOctagon',
              position: { x: artX, y: artY },
              draggable: true,
              data: {
                artifact: art,
                parentNode: slot.subtaskNode || col.node,
                isSelectedInInspector: isArtSelected,
              } satisfies ArtifactOctagonNodeData,
            });

            const artEdgeStatus = resolveEdgeStatus(
              'done',
              isArtSelected || artLineageFocus,
              art.isSelected
            );
            rfEdges.push({
              id: `e-art-${slot.id}-${art.artifactId}`,
              source: slot.id,
              target: art.artifactId,
              type: 'neuralSynapse',
              data: {
                variant: 'artifact',
                status: artEdgeStatus,
                animatedPulse: isArtSelected || art.isSelected || artLineageFocus,
                siblingIndex: artIdx,
                siblingCount: slot.artifacts.length,
              },
            });
          });
        }
      });
    }
  });

  // ── Modo Alternativo: Layout Hierárquico em Colunas (Árvore Top-Down 1.1 → 11.2) ──
  if (layoutMode === 'tree') {
    const TREE_COL_GAP = 72;
    const TREE_AGENT_GAP = 32;
    const TREE_SPEC_GAP = 24;
    const TREE_ART_GAP = 22;
    const TREE_Y_CORE = 0;
    const TREE_Y_STAGE = 650;
    const TREE_Y_AGENT = 1010;
    const TREE_Y_SPEC = 1360;
    const TREE_Y_ART = 1700;

    const nodeMap = new Map(rfNodes.map((n) => [n.id, n]));
    let colCursorX = 0;
    const colSpans: Array<{ col: ComputedStageColumn; startX: number; width: number }> = [];

    for (const col of columns) {
      let colContentW = STAGE_CARD_W;
      const directArtW =
        col.directArtifacts.length > 0
          ? col.directArtifacts.length * ARTIFACT_W + (col.directArtifacts.length - 1) * TREE_ART_GAP
          : 0;
      if (col.agentSlots.length > 0) {
        const slotsW = col.agentSlots.reduce((acc, sl, idx) => {
          const spW =
            sl.specialists && sl.specialists.length > 0
              ? sl.specialists.reduce((sAcc, sp, spIdx) => {
                  const spArtW =
                    sp.artifacts.length > 0
                      ? sp.artifacts.length * ARTIFACT_W + (sp.artifacts.length - 1) * TREE_ART_GAP
                      : 0;
                  return sAcc + Math.max(AGENT_CARD_W, spArtW) + (spIdx > 0 ? TREE_SPEC_GAP : 0);
                }, 0)
              : 0;
          const artW =
            sl.artifacts.length > 0
              ? sl.artifacts.length * ARTIFACT_W + (sl.artifacts.length - 1) * TREE_ART_GAP
              : 0;
          const unitW = Math.max(AGENT_CARD_W, spW, artW);
          return acc + unitW + (idx > 0 ? TREE_AGENT_GAP : 0);
        }, 0);
        colContentW = Math.max(STAGE_CARD_W, slotsW, directArtW);
      } else if (directArtW > 0) {
        colContentW = Math.max(STAGE_CARD_W, directArtW);
      }
      colSpans.push({ col, startX: colCursorX, width: colContentW });
      colCursorX += colContentW + TREE_COL_GAP;
    }

    const totalTreeW = Math.max(STAGE_CARD_W, colCursorX - TREE_COL_GAP);
    const coreNode = nodeMap.get('core_orchestrator');
    if (coreNode) {
      coreNode.position = { x: Math.round(totalTreeW / 2 - OCT_SIZE / 2), y: TREE_Y_CORE };
    }

    for (const { col, startX, width } of colSpans) {
      const stNode = nodeMap.get(col.taskId);
      if (stNode) {
        stNode.position = { x: Math.round(startX + width / 2 - STAGE_CARD_W / 2), y: TREE_Y_STAGE };
      }

      if (col.directArtifacts.length > 0) {
        const directArtW =
          col.directArtifacts.length * ARTIFACT_W + (col.directArtifacts.length - 1) * TREE_ART_GAP;
        let daX = Math.round(startX + width / 2 - directArtW / 2);
        const daY = col.agentSlots.length > 0 ? TREE_Y_ART + 220 : TREE_Y_AGENT;
        for (const art of col.directArtifacts) {
          const aNode = nodeMap.get(art.artifactId);
          if (aNode) aNode.position = { x: daX, y: daY };
          daX += ARTIFACT_W + TREE_ART_GAP;
        }
      }

      let slotCursorX = startX;
      for (const sl of col.agentSlots) {
        const spW =
          sl.specialists && sl.specialists.length > 0
            ? sl.specialists.reduce((sAcc, sp, spIdx) => {
                const spArtW =
                  sp.artifacts.length > 0
                    ? sp.artifacts.length * ARTIFACT_W + (sp.artifacts.length - 1) * TREE_ART_GAP
                    : 0;
                return sAcc + Math.max(AGENT_CARD_W, spArtW) + (spIdx > 0 ? TREE_SPEC_GAP : 0);
              }, 0)
            : 0;
        const artW =
          sl.artifacts.length > 0
            ? sl.artifacts.length * ARTIFACT_W + (sl.artifacts.length - 1) * TREE_ART_GAP
            : 0;
        const unitW = Math.max(AGENT_CARD_W, spW, artW);

        const agNode = nodeMap.get(sl.id);
        if (agNode) {
          agNode.position = {
            x: Math.round(slotCursorX + unitW / 2 - AGENT_CARD_W / 2),
            y: TREE_Y_AGENT,
          };
        }

        if (sl.specialists && sl.specialists.length > 0) {
          let spCursorX = slotCursorX + Math.round((unitW - spW) / 2);
          for (const sp of sl.specialists) {
            const spArtW =
              sp.artifacts.length > 0
                ? sp.artifacts.length * ARTIFACT_W + (sp.artifacts.length - 1) * TREE_ART_GAP
                : 0;
            const spUnitW = Math.max(AGENT_CARD_W, spArtW);
            const spNode = nodeMap.get(sp.id);
            if (spNode) {
              spNode.position = {
                x: Math.round(spCursorX + spUnitW / 2 - AGENT_CARD_W / 2),
                y: TREE_Y_SPEC,
              };
            }
            if (sp.artifacts.length > 0) {
              let spArtX = Math.round(spCursorX + spUnitW / 2 - spArtW / 2);
              sp.artifacts.forEach((art) => {
                const aNode = nodeMap.get(art.artifactId);
                if (aNode) {
                  aNode.position = { x: spArtX, y: TREE_Y_ART };
                }
                spArtX += ARTIFACT_W + TREE_ART_GAP;
              });
            }
            spCursorX += spUnitW + TREE_SPEC_GAP;
          }
        }

        if (sl.artifacts.length > 0) {
          let aCursorX = slotCursorX + Math.round((unitW - artW) / 2);
          const slArtY = sl.specialists && sl.specialists.length > 0 ? TREE_Y_ART : TREE_Y_SPEC;
          for (const art of sl.artifacts) {
            const aNode = nodeMap.get(art.artifactId);
            if (aNode) {
              aNode.position = { x: aCursorX, y: slArtY };
            }
            aCursorX += ARTIFACT_W + TREE_ART_GAP;
          }
        }

        slotCursorX += unitW + TREE_AGENT_GAP;
      }
    }

    return { nodes: rfNodes, edges: rfEdges };
  }

  // ── Passe Determinístico Anti-Sobreposição (AABB Radial Safety Net · 8 iterações) ──
  const NODE_DIMS: Record<string, { w: number; h: number }> = {
    neuralSubcore: { w: STAGE_CARD_W, h: 270 },
    neuralAgentBranch: { w: AGENT_CARD_W, h: 238 },
    digitalArtifactOctagon: { w: ARTIFACT_W, h: 174 },
  };
  const AABB_PAD = 24;

  for (let iter = 0; iter < 8; iter++) {
    let movedAny = false;
    for (let i = 0; i < rfNodes.length; i++) {
      const a = rfNodes[i];
      if (a.id === 'core_orchestrator') continue;
      const dimA = NODE_DIMS[a.type || ''] || { w: AGENT_CARD_W, h: 216 };
      for (let j = i + 1; j < rfNodes.length; j++) {
        const b = rfNodes[j];
        if (b.id === 'core_orchestrator') continue;
        const dimB = NODE_DIMS[b.type || ''] || { w: AGENT_CARD_W, h: 216 };

        const aCx = a.position.x + dimA.w / 2;
        const aCy = a.position.y + dimA.h / 2;
        const bCx = b.position.x + dimB.w / 2;
        const bCy = b.position.y + dimB.h / 2;

        const reqW = (dimA.w + dimB.w) / 2 + AABB_PAD;
        const reqH = (dimA.h + dimB.h) / 2 + AABB_PAD;
        const overlapX = reqW - Math.abs(aCx - bCx);
        const overlapY = reqH - Math.abs(aCy - bCy);

        if (overlapX > 0 && overlapY > 0) {
          const distA = Math.hypot(aCx, aCy) || 1;
          const distB = Math.hypot(bCx, bCy) || 1;
          const outer = distB >= distA ? b : a;
          const outerCx = distB >= distA ? bCx : aCx;
          const outerCy = distB >= distA ? bCy : aCy;
          const outerDist = distB >= distA ? distB : distA;
          const push = Math.min(overlapX, overlapY) + AABB_PAD;
          outer.position = {
            x: Math.round(outer.position.x + (outerCx / outerDist) * push),
            y: Math.round(outer.position.y + (outerCy / outerDist) * push),
          };
          movedAny = true;
        }
      }
    }
    if (!movedAny) break;
  }

  return { nodes: rfNodes, edges: rfEdges };
}
