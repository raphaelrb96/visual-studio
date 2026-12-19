import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { EdgeTTS } from 'node-edge-tts';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import {
  buildFallbackSyncedWords,
  extractPtBrVisemes,
  type SyncedWordTiming,
} from '@/lib/tts-viseme-sync';
import {
  buildGuaranteedSceneSfxCues,
  type VideoModelRecord,
  type VideoModelScene,
} from '@/lib/video-models';

const DEFAULT_BUCKET =
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
  'videoturbobr.firebasestorage.app';

// Polyfill defensivo para compatibilidade Webpack/bufferutil
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const bu = require('bufferutil');
  if (bu && typeof bu.mask !== 'function') {
    bu.mask = function (source: Uint8Array, mask: Uint8Array, output: Uint8Array, offset: number, length: number) {
      for (let i = 0; i < length; i++) output[offset + i] = source[i] ^ mask[i & 3];
    };
    bu.unmask = function (buffer: Uint8Array, mask: Uint8Array) {
      for (let i = 0; i < buffer.length; i++) buffer[i] ^= mask[i & 3];
    };
  }
} catch {
  // bufferutil ausente
}

export const DEFAULT_NARRATION_VOICE = 'pt-BR-FranciscaNeural';

export function computeNarrationHash(text: string, voice: string): string {
  return crypto
    .createHash('sha1')
    .update(`${voice.trim().toLowerCase()}|${text.trim()}`)
    .digest('hex')
    .slice(0, 10);
}

function probeDurationSec(mp3Path: string): number {
  try {
    const out = execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration',
        '-of',
        'default=noprint_wrappers=1:nokey=1',
        mp3Path,
      ],
      { encoding: 'utf8', timeout: 8000 }
    ).trim();
    const n = parseFloat(out);
    if (Number.isFinite(n) && n > 0.2) return Number(n.toFixed(3));
  } catch {
    // ffprobe opcional em serverless
  }
  return 0;
}

async function synthesizeAndUploadSceneNarration(params: {
  modelId: string;
  sceneOrder: number;
  text: string;
  voice: string;
  hash: string;
}): Promise<{
  assetId: string;
  audioUrl: string;
  storagePath: string;
  durationSec: number;
  words: SyncedWordTiming[];
}> {
  const { modelId, sceneOrder, text, voice, hash } = params;
  const safeModelId = modelId.replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
  const assetId = `narration_${safeModelId}_s${sceneOrder}_${hash}`;
  const storagePath = `global/model-narrations/${safeModelId}/s${sceneOrder}-${hash}.mp3`;
  const gsUrl = `gs://${DEFAULT_BUCKET}/${storagePath}`;
  const audioUrl = `/api/studio/narrations/${encodeURIComponent(assetId)}`;

  const tempMp3 = path.join(os.tmpdir(), `${assetId}_${Date.now()}.mp3`);
  const tempSub = `${tempMp3}.json`;

  try {
    const tts = new EdgeTTS({
      voice,
      lang: 'pt-BR',
      rate: '+4%',
      saveSubtitles: true,
      timeout: 15000,
    });
    await tts.ttsPromise(text, tempMp3);

    if (!fs.existsSync(tempMp3) || fs.statSync(tempMp3).size < 400) {
      throw new Error(`Falha ao sintetizar áudio MP3 para ${modelId} cena ${sceneOrder}`);
    }

    const audioBuffer = fs.readFileSync(tempMp3);
    let words: SyncedWordTiming[] = [];
    if (fs.existsSync(tempSub)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(tempSub, 'utf8')) as Array<{
          part?: string;
          start?: number;
          end?: number;
        }>;
        words = parsed.reduce<SyncedWordTiming[]>((acc, item) => {
          const word = String(item.part || '').trim();
          if (!word) return acc;
          const startSec = Number(((Number(item.start) || 0) / 1000).toFixed(3));
          const endSec = Math.max(startSec + 0.06, Number(((Number(item.end) || 0) / 1000).toFixed(3)));
          const visemeTrack = extractPtBrVisemes(word);
          acc.push({
            word,
            startSec,
            endSec,
            viseme: visemeTrack[0] || 'aa',
            visemeTrack,
          });
          return acc;
        }, []);
      } catch {
        words = [];
      }
    }

    const fb = buildFallbackSyncedWords(text);
    const finalWords = words.length > 0 ? words : fb.words;
    const probed = probeDurationSec(tempMp3);
    const lastEnd = finalWords.length > 0 ? finalWords[finalWords.length - 1].endSec : fb.durationSec;
    const durationSec = Number(Math.max(probed, lastEnd + 0.14, 1.8).toFixed(3));

    // Upload para Firebase Storage
    const bucket = admin.storage().bucket(DEFAULT_BUCKET);
    await bucket.file(storagePath).save(audioBuffer, {
      contentType: 'audio/mpeg',
      resumable: false,
      metadata: {
        cacheControl: 'public, max-age=31536000, immutable',
        metadata: {
          modelId: safeModelId,
          sceneOrder: String(sceneOrder),
          narrationTextHash: hash,
          voice,
        },
      },
    });

    // Registra metadados na nuvem em global_audio_assets
    await adminDb.collection('global_audio_assets').doc(assetId).set(
      {
        id: assetId,
        type: 'narration',
        category: 'model-narration',
        scope: 'global',
        filename: `s${sceneOrder}-${hash}.mp3`,
        gs_url: gsUrl,
        storage_path: storagePath,
        modelId: safeModelId,
        sceneOrder,
        voice,
        durationSec,
        narrationTextHash: hash,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return {
      assetId,
      audioUrl,
      storagePath,
      durationSec,
      words: finalWords,
    };
  } finally {
    try {
      if (fs.existsSync(tempMp3)) fs.unlinkSync(tempMp3);
    } catch {
      // ignore
    }
    try {
      if (fs.existsSync(tempSub)) fs.unlinkSync(tempSub);
    } catch {
      // ignore
    }
  }
}

/**
 * Sincroniza as narrações de um VideoModelRecord na nuvem (Firebase Storage + Firestore):
 * - Reaproveita cenas cujo `narrationTextHash` já corresponde ao texto+voz atuais (0ms);
 * - Sintetiza e sobe para o Storage APENAS cenas criadas ou editadas pelo Admin/Usuário;
 * - Recalcula todas as durações em modo NARRATIVA-PRIMEIRO (`durationSec` comandado pela duração real do áudio).
 */
export async function syncModelNarrationsToCloud(
  model: VideoModelRecord,
  options?: { forceRegenerate?: boolean }
): Promise<VideoModelRecord> {
  let cursor = 0;
  const updatedScenes: VideoModelScene[] = [];

  for (const sc of model.scenes || []) {
    const cleanText = String(sc.narrationText || '').trim();
    const voice = String(sc.narrationVoice || DEFAULT_NARRATION_VOICE).trim();

    let nextScene: VideoModelScene = { ...sc };

    if (cleanText) {
      const hash = computeNarrationHash(cleanText, voice);
      const alreadySynced =
        !options?.forceRegenerate &&
        sc.narrationTextHash === hash &&
        Boolean(sc.narrationAudioUrl) &&
        Boolean(sc.narrationStoragePath) &&
        typeof sc.narrationDurationSec === 'number' &&
        sc.narrationDurationSec > 0.4 &&
        Array.isArray(sc.narrationWords) &&
        sc.narrationWords.length > 0;

      if (!alreadySynced) {
        try {
          const uploaded = await synthesizeAndUploadSceneNarration({
            modelId: model.id,
            sceneOrder: sc.order,
            text: cleanText,
            voice,
            hash,
          });
          nextScene = {
            ...nextScene,
            narrationAssetId: uploaded.assetId,
            narrationAudioUrl: uploaded.audioUrl,
            narrationStoragePath: uploaded.storagePath,
            narrationTextHash: hash,
            narrationDurationSec: uploaded.durationSec,
            narrationVoice: voice,
            narrationWords: uploaded.words,
          };
        } catch (err) {
          console.error(
            `[syncModelNarrationsToCloud] Falha na cena ${sc.order} de ${model.id}:`,
            err
          );
          const fb = buildFallbackSyncedWords(cleanText);
          nextScene = {
            ...nextScene,
            narrationVoice: voice,
            narrationDurationSec: nextScene.narrationDurationSec || fb.durationSec,
            narrationWords:
              nextScene.narrationWords && nextScene.narrationWords.length > 0
                ? nextScene.narrationWords
                : fb.words,
          };
        }
      }
    }

    // Lei Narrativa-Primeiro: a duração real da fala comanda a duração da cena e das camadas
    const baseDur = nextScene.narrationDurationSec
      ? Number(Math.max(nextScene.narrationDurationSec + 0.45, 2.8).toFixed(2))
      : Number((nextScene.durationSec || 4.2).toFixed(2));
    const startSec = Number(cursor.toFixed(2));
    cursor += baseDur;

    const syncedTextLayers = nextScene.animatedTextLayers?.map((layer) => ({
      ...layer,
      timing: {
        ...layer.timing,
        startSec: Math.min(layer.timing.startSec, Math.max(0, baseDur - 0.8)),
        endSec: Number(Math.max(1.2, baseDur - 0.14).toFixed(2)),
      },
    }));

    nextScene = {
      ...nextScene,
      startSec,
      durationSec: baseDur,
      animatedTextLayers: syncedTextLayers,
      fallbackSfxCues:
        nextScene.fallbackSfxCues && nextScene.fallbackSfxCues.length > 0
          ? nextScene.fallbackSfxCues
          : buildGuaranteedSceneSfxCues({ ...nextScene, durationSec: baseDur }, baseDur),
    };

    updatedScenes.push(nextScene);
  }

  const durs = updatedScenes.map((s) => s.durationSec);
  const minD = durs.length > 0 ? Math.min(...durs).toFixed(1) : '0.0';
  const maxD = durs.length > 0 ? Math.max(...durs).toFixed(1) : '0.0';
  const totalSec = Number(cursor.toFixed(1));

  return {
    ...model,
    totalDurationSec: Math.round(totalSec),
    pacingLabel: `${updatedScenes.length} Cenas · Narrativa (${minD}s–${maxD}s)`,
    scenes: updatedScenes,
  };
}
