import crypto from 'node:crypto';
import admin, { adminDb } from '@/app/lib/firebase-admin';

export const AI_TRAINING_SAMPLES_COLLECTION = 'ai_training_samples';

export type TrainingTaskKind =
  | 'planning_general'
  | 'planning_scenes_batch'
  | 'scene_enrichment'
  | 'granular_rewrite';

export type TrainingQualitySignal =
  | 'gemini_distillation'
  | 'human_approved'
  | 'human_exported';

export interface TrainingSampleInput {
  taskKind: TrainingTaskKind;
  systemPrompt: string;
  userPrompt: string;
  outputJson: Record<string, unknown>;
  sourceModel: string;
  qualitySignal: TrainingQualitySignal;
  qualityScore: number;
  schemaVersion?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Mascara PII (e-mail, CPF/CNPJ, telefone BR) e segredos (API keys, Bearer tokens)
 * antes de gravar qualquer amostra no Gold Dataset.
 */
export function sanitizePiiAndSecrets(text: string): string {
  return String(text || '')
    .replace(/\b(vt_live_[A-Za-z0-9_-]{6,}|AIza[A-Za-z0-9_-]{12,}|sk-[A-Za-z0-9_-]{12,})\b/g, '[SECRET]')
    .replace(/Bearer\s+[A-Za-z0-9._-]{10,}/gi, 'Bearer [SECRET]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL]')
    .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[DOC]')
    .replace(/\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/g, '[DOC]')
    .replace(/\b(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9?\d{4}[-.\s]?\d{4})\b/g, '[PHONE]');
}

export function sanitizeTrainingObject(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('data:') && value.length > 300) {
      return `[base64_omitted len=${value.length}]`;
    }
    const sanitized = sanitizePiiAndSecrets(value);
    if (sanitized.length > 20_000) {
      return `${sanitized.slice(0, 20_000)}... [truncated len=${sanitized.length}]`;
    }
    return sanitized;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeTrainingObject(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeTrainingObject(v);
    }
    return out;
  }
  return value;
}

/**
 * Grava amostra deduplicada no Gold Dataset (`ai_training_samples`) de forma fail-safe.
 * Nunca lança exceção para não impactar fluxos de produção.
 */
export async function recordTrainingSample(
  input: TrainingSampleInput
): Promise<{ saved: boolean; sampleHash: string }> {
  const sanitizedSystem = sanitizePiiAndSecrets(input.systemPrompt);
  const sanitizedUser = sanitizePiiAndSecrets(input.userPrompt);
  const sanitizedOutput = sanitizeTrainingObject(input.outputJson) as Record<string, unknown>;

  const sampleHash = crypto
    .createHash('sha1')
    .update(`${input.taskKind}|${sanitizedUser}|${JSON.stringify(sanitizedOutput)}`)
    .digest('hex');

  try {
    await adminDb
      .collection(AI_TRAINING_SAMPLES_COLLECTION)
      .doc(sampleHash)
      .set(
        {
          sampleHash,
          taskKind: input.taskKind,
          systemPrompt: sanitizedSystem,
          userPrompt: sanitizedUser,
          outputJson: sanitizedOutput,
          sourceModel: String(input.sourceModel || 'unknown'),
          qualitySignal: input.qualitySignal,
          qualityScore: Math.max(0, Math.min(1, Number(input.qualityScore || 0))),
          schemaVersion: input.schemaVersion || 'v13.0',
          metadata: sanitizeTrainingObject(input.metadata || {}) as Record<string, unknown>,
          updatedAtIso: new Date().toISOString(),
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    return { saved: true, sampleHash };
  } catch {
    return { saved: false, sampleHash };
  }
}
