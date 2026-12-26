#!/usr/bin/env node
/**
 * Curadoria, Validação e Exportação do Gold Dataset (`ai_training_samples`)
 * para formato ChatML Qwen 2.5 (`train.jsonl`, `val.jsonl`, `dataset_stats.json`).
 *
 * Uso:
 *   node scripts/export_finetune_dataset.js --seed-sample --out-dir training/datasets
 *   node scripts/export_finetune_dataset.js --min-score 0.85 --val-ratio 0.1
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const args = {
    outDir: path.resolve(process.cwd(), 'training/datasets'),
    valRatio: 0.1,
    minScore: 0.8,
    seedSample: false,
    dryRun: false,
  };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--seed-sample') args.seedSample = true;
    else if (a === '--dry-run') args.dryRun = true;
    else if (a === '--out-dir' && argv[i + 1]) args.outDir = path.resolve(process.cwd(), argv[++i]);
    else if (a === '--val-ratio' && argv[i + 1]) args.valRatio = Math.max(0.05, Math.min(0.5, parseFloat(argv[++i]) || 0.1));
    else if (a === '--min-score' && argv[i + 1]) args.minScore = Math.max(0, Math.min(1, parseFloat(argv[++i]) || 0.8));
  }
  return args;
}

const REQUIRED_BY_KIND = {
  planning_general: ['title', 'idea', 'styleId', 'fullNarration'],
  planning_scenes_batch: ['scenes'],
  scene_enrichment: ['enriched'],
  granular_rewrite: ['variations'],
};

function hasRawPii(str) {
  if (/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(str)) return true;
  if (/\b(vt_live_[A-Za-z0-9_-]{6,}|AIza[A-Za-z0-9_-]{12,})\b/.test(str)) return true;
  return false;
}

function validateSample(sample, minScore) {
  if (!sample || typeof sample !== 'object') return { ok: false, reason: 'invalid_object' };
  const score = Number(sample.qualityScore ?? 0);
  if (score < minScore) return { ok: false, reason: 'low_quality_score' };

  const kind = String(sample.taskKind || '');
  const reqFields = REQUIRED_BY_KIND[kind];
  if (!reqFields) return { ok: false, reason: 'unknown_task_kind' };

  const out = sample.outputJson;
  if (!out || typeof out !== 'object' || Array.isArray(out)) {
    return { ok: false, reason: 'missing_output_json' };
  }
  for (const field of reqFields) {
    if (out[field] === undefined || out[field] === null || out[field] === '') {
      return { ok: false, reason: `missing_required_${field}` };
    }
  }

  const serialized = JSON.stringify({ sys: sample.systemPrompt, usr: sample.userPrompt, out });
  if (hasRawPii(serialized)) return { ok: false, reason: 'raw_pii_detected' };

  if (kind === 'planning_general') {
    const words = String(out.fullNarration || '').trim().split(/\s+/).filter(Boolean).length;
    if (words < 10) return { ok: false, reason: 'narration_too_short' };
  }

  if (kind === 'planning_scenes_batch') {
    if (!Array.isArray(out.scenes) || out.scenes.length === 0) {
      return { ok: false, reason: 'empty_scenes' };
    }
    let prevEff = null;
    for (const sc of out.scenes) {
      const eff = String(sc?.effectId || '').trim();
      if (!eff) return { ok: false, reason: 'missing_effectId' };
      if (prevEff !== null && eff === prevEff) {
        return { ok: false, reason: 'consecutive_effect_repeat' };
      }
      prevEff = eff;
    }
  }

  if (kind === 'scene_enrichment') {
    if (!Array.isArray(out.enriched) || out.enriched.length === 0) {
      return { ok: false, reason: 'empty_enriched' };
    }
    for (const item of out.enriched) {
      const hl = item?.variablesOverride?.headline;
      if (typeof hl === 'string' && hl.length > 28) {
        return { ok: false, reason: 'headline_exceeds_28_chars' };
      }
    }
  }

  return { ok: true };
}

function buildSeedSamples() {
  const niches = [
    ['SaaS B2B', 'flat-vector', 'cover-star', 'spotlight'],
    ['E-commerce Moda', 'neon-line', 'kinetic-kpi', 'split-compare'],
    ['Clínica Odontológica', 'clean-editorial', 'spotlight', 'cover-star'],
    ['Finanças Pessoais', 'vox-journal', 'split-compare', 'kinetic-kpi'],
    ['Infoproduto IA', 'cyber-grid', 'cover-star', 'kinetic-kpi'],
  ];
  const samples = [];
  for (let i = 0; i < 20; i++) {
    const [niche, styleId, eff1, eff2] = niches[i % niches.length];
    if (i % 3 === 0) {
      samples.push({
        taskKind: 'planning_general',
        systemPrompt: 'Diretor Criativo Visual Studio · Retorne JSON válido.',
        userPrompt: `Crie planejamento para ${niche} caso #${i + 1} (30s, 9:16).`,
        outputJson: {
          title: `${niche} em Alta Performance #${i + 1}`,
          idea: `Mostrar como automatizar resultados em ${niche} sem perder qualidade visual.`,
          styleId,
          fullNarration: `Você já percebeu quanto tempo sua equipe perde tentando escalar ${niche} no braço? Com a automação certa de vídeo curto você transforma uma ideia simples em roteiro, voz natural e edição pronta em poucos minutos.`,
        },
        sourceModel: 'gemini-2.5-pro',
        qualitySignal: 'gemini_distillation',
        qualityScore: 0.9,
      });
    } else if (i % 3 === 1) {
      samples.push({
        taskKind: 'planning_scenes_batch',
        systemPrompt: 'Diretor de Cenas Visual Studio · Sem repetição consecutiva de effectId.',
        userPrompt: `Gere 2 cenas para ${niche} lote #${i + 1}.`,
        outputJson: {
          scenes: [
            {
              order: 1,
              title: 'Gancho Direto',
              act: 'hook',
              effectId: eff1,
              spoken: `Pare de perder vendas em ${niche}.`,
              onScreenText: 'PARE DE PERDER',
              visualIntent: 'Abertura com foco no problema principal',
            },
            {
              order: 2,
              title: 'Prova Prática',
              act: 'proof',
              effectId: eff2,
              spoken: 'Veja o fluxo rodando em tempo real.',
              onScreenText: 'FLUXO EM AÇÃO',
              visualIntent: 'Comparação visual de resultado',
            },
          ],
        },
        sourceModel: 'human_exported_editor',
        qualitySignal: 'human_exported',
        qualityScore: 1.0,
      });
    } else {
      samples.push({
        taskKind: 'granular_rewrite',
        systemPrompt: 'Copywriter PT-BR Visual Studio · Máximo 8 palavras por variação.',
        userPrompt: `Reescreva gancho para ${niche} #${i + 1}.`,
        outputJson: {
          variations: [
            `O erro silencioso em ${niche}`,
            `Como dobrar resultados em ${niche}`,
            `A virada prática para ${niche}`,
          ],
        },
        sourceModel: 'gemini-2.5-flash',
        qualitySignal: 'human_approved',
        qualityScore: 0.95,
      });
    }
  }

  // 2 amostras propositalmente inválidas para validar o filtro de curadoria
  samples.push({
    taskKind: 'planning_scenes_batch',
    systemPrompt: 'Sys',
    userPrompt: 'Bad repeat',
    outputJson: {
      scenes: [
        { order: 1, effectId: 'cover-star', spoken: 'A' },
        { order: 2, effectId: 'cover-star', spoken: 'B' },
      ],
    },
    qualityScore: 0.95,
  });
  samples.push({
    taskKind: 'planning_general',
    systemPrompt: 'Sys',
    userPrompt: 'Contato cliente@empresa.com',
    outputJson: {
      title: 'T',
      idea: 'I',
      styleId: 'neon-line',
      fullNarration: 'Uma narração longa o suficiente para passar no tamanho mínimo de palavras.',
    },
    qualityScore: 0.95,
  });

  return samples;
}

async function fetchFirestoreSamples() {
  const admin = require('firebase-admin');
  if (!admin.apps.length) {
    const saRaw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    if (saRaw) {
      admin.initializeApp({ credential: admin.credential.cert(JSON.parse(saRaw)) });
    } else if (process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
        }),
      });
    } else {
      throw new Error('Credenciais Firebase não configuradas. Use --seed-sample para teste offline.');
    }
  }
  const snap = await admin.firestore().collection('ai_training_samples').limit(5000).get();
  return snap.docs.map((d) => d.data());
}

async function main() {
  const args = parseArgs(process.argv);
  const rawSamples = args.seedSample ? buildSeedSamples() : await fetchFirestoreSamples();

  const seenHashes = new Set();
  const accepted = [];
  const rejectedReasons = {};

  for (const s of rawSamples) {
    const check = validateSample(s, args.minScore);
    if (!check.ok) {
      rejectedReasons[check.reason] = (rejectedReasons[check.reason] || 0) + 1;
      continue;
    }
    const dedupHash = crypto
      .createHash('sha1')
      .update(`${s.taskKind}|${s.userPrompt}|${JSON.stringify(s.outputJson)}`)
      .digest('hex');
    if (seenHashes.has(dedupHash)) {
      rejectedReasons.duplicate = (rejectedReasons.duplicate || 0) + 1;
      continue;
    }
    seenHashes.add(dedupHash);

    accepted.push({
      hash: dedupHash,
      record: {
        messages: [
          { role: 'system', content: String(s.systemPrompt || '') },
          { role: 'user', content: String(s.userPrompt || '') },
          { role: 'assistant', content: JSON.stringify(s.outputJson) },
        ],
        meta: {
          taskKind: s.taskKind,
          qualitySignal: s.qualitySignal || 'unknown',
          qualityScore: Number(s.qualityScore || 0),
          sourceModel: s.sourceModel || 'unknown',
        },
      },
    });
  }

  // Split determinístico por hash
  accepted.sort((a, b) => a.hash.localeCompare(b.hash));
  const valCount =
    accepted.length >= 2 ? Math.max(1, Math.round(accepted.length * args.valRatio)) : 0;
  const valSet = accepted.slice(0, valCount).map((x) => x.record);
  const trainSet = accepted.slice(valCount).map((x) => x.record);

  const stats = {
    totalScanned: rawSamples.length,
    acceptedCount: accepted.length,
    trainCount: trainSet.length,
    valCount: valSet.length,
    rejectedCount: rawSamples.length - accepted.length,
    rejectedReasons,
    minScore: args.minScore,
    valRatio: args.valRatio,
    generatedAtIso: new Date().toISOString(),
  };

  if (!args.dryRun) {
    fs.mkdirSync(args.outDir, { recursive: true });
    fs.writeFileSync(
      path.join(args.outDir, 'train.jsonl'),
      trainSet.map((r) => JSON.stringify(r)).join('\n') + (trainSet.length ? '\n' : ''),
      'utf8'
    );
    fs.writeFileSync(
      path.join(args.outDir, 'val.jsonl'),
      valSet.map((r) => JSON.stringify(r)).join('\n') + (valSet.length ? '\n' : ''),
      'utf8'
    );
    fs.writeFileSync(path.join(args.outDir, 'dataset_stats.json'), JSON.stringify(stats, null, 2), 'utf8');
  }

  console.log(JSON.stringify(stats, null, 2));
  console.log('EXPORT_FINETUNE_DATASET_OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
