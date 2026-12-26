#!/usr/bin/env node
/**
 * Varredura & Calibração de Tempo Exato de TODOS os Efeitos Visuais (`effects` no Firestore)
 *
 * O que este script faz:
 * 1. Lê todos os documentos da coleção `effects` no Firestore;
 * 2. Analisa a `gsapTimeline` (tweens, durations, delays, staggers, posições absolutas e relativas)
 *    e os `audio.sfxCues[]` de cada efeito;
 * 3. Detecta espaço em branco / tela morta no COMEÇO (`firstMotionSec > 0.25s`) e calcula o corte exato
 *    para iniciar limpo em `0.05s`;
 * 4. Detecta o FIM real da última animação (`lastMotionSec`) e elimina sobras mortas no final ou
 *    durações curtas demais que cortariam o efeito no meio;
 * 5. Atualiza `durationSec`, `minDurationSec`, `timingAudit` (e `gsapTimeline`/`sfxCues` se houver trim inicial)
 *    diretamente no Firestore e grava relatório em `scripts/effects_timing_report.json`.
 *
 * Uso:
 *   node scripts/audit_effects_timing.js            (aplica no Firestore)
 *   node scripts/audit_effects_timing.js --dry-run  (apenas simula e imprime relatório)
 */

const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

const ROOT = path.resolve(__dirname, '..');
const DRY_RUN = process.argv.includes('--dry-run');

// Carrega .env.local
const envPath = path.join(ROOT, '.env.local');
if (fs.existsSync(envPath)) {
  const envLines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of envLines) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    const key = m[1];
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const BUCKET_NAME =
  process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'videoturbobr.firebasestorage.app';

if (!admin.apps.length) {
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : undefined;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const gacPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ||
    'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';

  if (privateKey && clientEmail && privateKey !== 'YOUR_PRIVATE_KEY') {
    admin.initializeApp({
      credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
      storageBucket: BUCKET_NAME,
    });
  } else if (gacPath && fs.existsSync(gacPath)) {
    const sa = JSON.parse(fs.readFileSync(gacPath, 'utf8'));
    admin.initializeApp({
      credential: admin.credential.cert(sa),
      storageBucket: BUCKET_NAME,
    });
  } else {
    console.error('Credenciais Firebase Admin não encontradas (.env.local ou GOOGLE_APPLICATION_CREDENTIALS).');
    process.exit(1);
  }
}

const db = admin.firestore();

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

/**
 * Extrai intervalos [startSec, endSec] de cada chamada GSAP na string `gsapTimeline`.
 */
function analyzeGsapTimeline(code, fallbackDurationSec) {
  const src = String(code || '');
  if (!src.trim()) {
    return {
      tweenCount: 0,
      firstMotionSec: 0,
      lastMotionSec: fallbackDurationSec || 4,
      absolutePositions: [],
    };
  }

  // Captura chamadas tl.from(...), tl.to(...), tl.fromTo(...), tl.set(...)
  const callRegex = /\b(?:tl|timeline)\.(fromTo|from|to|set)\s*\(/g;
  let match;
  let cursorEnd = 0;
  let prevStart = 0;
  let firstMotionSec = Infinity;
  let lastMotionSec = 0;
  let tweenCount = 0;
  const absolutePositions = [];

  while ((match = callRegex.exec(src)) !== null) {
    const method = match[1];
    const startIdx = match.index + match[0].length;

    // Encontra o parêntese de fechamento balanceado
    let depth = 1;
    let i = startIdx;
    let inStr = null;
    while (i < src.length && depth > 0) {
      const ch = src[i];
      if (inStr) {
        if (ch === '\\') {
          i += 2;
          continue;
        }
        if (ch === inStr) inStr = null;
      } else {
        if (ch === '"' || ch === "'" || ch === '`') inStr = ch;
        else if (ch === '(') depth++;
        else if (ch === ')') depth--;
      }
      i++;
    }

    const argsStr = src.slice(startIdx, Math.max(startIdx, i - 1));
    tweenCount++;

    // Extrai duration, delay, stagger, repeat
    const durMatch = argsStr.match(/\bduration\s*:\s*([0-9]*\.?[0-9]+)/);
    const delayMatch = argsStr.match(/\bdelay\s*:\s*([0-9]*\.?[0-9]+)/);
    const staggerMatch = argsStr.match(/\bstagger\s*:\s*(?:\{[^}]*each\s*:\s*([0-9]*\.?[0-9]+)|([0-9]*\.?[0-9]+))/);
    const repeatMatch = argsStr.match(/\brepeat\s*:\s*([0-9]+)/);

    const dur = method === 'set' ? 0 : durMatch ? parseFloat(durMatch[1]) : 0.5;
    const delay = delayMatch ? parseFloat(delayMatch[1]) : 0;
    const staggerEach = staggerMatch ? parseFloat(staggerMatch[1] || staggerMatch[2] || '0') : 0;
    // Estimativa conservadora de 3 itens para stagger quando não sabemos a contagem exata do DOM
    const staggerExtra = staggerEach > 0 ? staggerEach * 2.5 : 0;
    const repeatCount = repeatMatch ? Math.min(3, parseInt(repeatMatch[1], 10)) : 0;
    const effectiveDur = dur * (1 + repeatCount) + staggerExtra;

    // Verifica o último argumento de posição (após o último `}` do objeto de props)
    const lastBrace = argsStr.lastIndexOf('}');
    const tail = lastBrace >= 0 ? argsStr.slice(lastBrace + 1).trim() : '';
    let startSec = cursorEnd;

    const absPosMatch = tail.match(/^,\s*([0-9]*\.?[0-9]+)\s*$/);
    const relPosMatch = tail.match(/^,\s*['"`]([+-]=|<|>)([0-9]*\.?[0-9]*)['"`]\s*$/);

    if (absPosMatch) {
      startSec = parseFloat(absPosMatch[1]);
      absolutePositions.push(startSec);
    } else if (relPosMatch) {
      const op = relPosMatch[1];
      const val = relPosMatch[2] ? parseFloat(relPosMatch[2]) : 0;
      if (op === '+=') startSec = cursorEnd + val;
      else if (op === '-=') startSec = Math.max(0, cursorEnd - val);
      else if (op === '<') startSec = prevStart + val;
      else if (op === '>') startSec = cursorEnd + val;
    }

    const actualStart = Math.max(0, startSec + delay);
    const actualEnd = actualStart + effectiveDur;

    if (method !== 'set' || effectiveDur > 0) {
      if (actualStart < firstMotionSec) firstMotionSec = actualStart;
    }
    if (actualEnd > lastMotionSec) lastMotionSec = actualEnd;

    prevStart = actualStart;
    cursorEnd = Math.max(cursorEnd, actualEnd);
  }

  if (firstMotionSec === Infinity) firstMotionSec = 0;
  if (lastMotionSec <= 0) lastMotionSec = fallbackDurationSec || 4;

  return {
    tweenCount,
    firstMotionSec: round2(firstMotionSec),
    lastMotionSec: round2(lastMotionSec),
    absolutePositions,
  };
}

/**
 * Desloca posições absolutas na `gsapTimeline` quando há espaço morto no início.
 */
function shiftGsapAbsolutePositions(code, shiftSec) {
  if (!code || shiftSec <= 0) return code;
  return code.replace(/(,\s*)([0-9]*\.?[0-9]+)(\s*\))/g, (full, prefix, numStr, suffix) => {
    const val = parseFloat(numStr);
    if (Number.isNaN(val) || val < shiftSec) return full;
    const nextVal = Math.max(0.05, round2(val - shiftSec));
    return `${prefix}${nextVal}${suffix}`;
  });
}

async function main() {
  console.log(`\n[audit_effects_timing] Iniciando varredura de todos os efeitos visuais (${DRY_RUN ? 'DRY-RUN' : 'MODO GRAVAÇÃO FIRESTORE'})...\n`);

  const snap = await db.collection('effects').get();
  if (snap.empty) {
    console.log('Nenhum documento encontrado na coleção `effects`.');
    return;
  }

  const report = [];
  let updatedCount = 0;
  let trimmedStartCount = 0;
  let adjustedDurationCount = 0;

  for (const doc of snap.docs) {
    const data = doc.data() || {};
    const id = doc.id;
    const prevDur = Number(data.durationSec || 4.5);
    const gsapTimeline = String(data.gsapTimeline || '');
    const sfxCues = Array.isArray(data.audio?.sfxCues) ? data.audio.sfxCues : [];

    const analysis = analyzeGsapTimeline(gsapTimeline, prevDur);

    // Verifica espaço morto no começo (> 0.25s sem nenhuma animação)
    const leadingDeadSpaceSec =
      analysis.firstMotionSec > 0.25 ? round2(analysis.firstMotionSec - 0.05) : 0;

    let nextGsap = gsapTimeline;
    let nextSfxCues = sfxCues;
    let adjustedLastMotion = analysis.lastMotionSec;

    if (leadingDeadSpaceSec > 0) {
      trimmedStartCount++;
      nextGsap = shiftGsapAbsolutePositions(gsapTimeline, leadingDeadSpaceSec);
      nextSfxCues = sfxCues.map((c) => ({
        ...c,
        offsetSec: Math.max(0.02, round2(Number(c.offsetSec || 0) - leadingDeadSpaceSec)),
      }));
      adjustedLastMotion = Math.max(0.5, round2(analysis.lastMotionSec - leadingDeadSpaceSec));
    }

    // Maior offset de SFX após trim
    const maxSfxSec = nextSfxCues.reduce(
      (max, c) => Math.max(max, Number(c.offsetSec || 0) + 0.25),
      0
    );

    // Duração exata real: fim da última animação + 0.35s de respiro legível (mínimo 2.0s, máximo 15.0s)
    const rawExact = Math.max(adjustedLastMotion, maxSfxSec) + 0.35;
    const exactDurationSec = Math.min(15, Math.max(2.0, round1(rawExact)));
    const trailingDiffSec = round2(prevDur - exactDurationSec);
    const needsDurationUpdate = Math.abs(prevDur - exactDurationSec) >= 0.2 || data.minDurationSec !== exactDurationSec;

    if (needsDurationUpdate) adjustedDurationCount++;

    const auditEntry = {
      id,
      name: data.name || id,
      tweens: analysis.tweenCount,
      prevDurationSec: prevDur,
      firstMotionSec: analysis.firstMotionSec,
      lastMotionSec: analysis.lastMotionSec,
      leadingTrimmedSec: leadingDeadSpaceSec,
      exactDurationSec,
      trailingDiffSec,
      status:
        leadingDeadSpaceSec > 0
          ? 'TRIM_START+CALIBRATED'
          : Math.abs(trailingDiffSec) >= 0.2
            ? trailingDiffSec > 0
              ? 'TRIM_END'
              : 'EXTENDED_TO_FIT'
            : 'OK',
    };
    report.push(auditEntry);

    if (!DRY_RUN) {
      const updatePayload = {
        durationSec: exactDurationSec,
        minDurationSec: exactDurationSec,
        timingAudit: {
          firstMotionSec: analysis.firstMotionSec,
          lastMotionSec: analysis.lastMotionSec,
          exactDurationSec,
          leadingTrimmedSec: leadingDeadSpaceSec,
          trailingDiffSec,
          tweenCount: analysis.tweenCount,
          auditedAtIso: new Date().toISOString(),
        },
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      if (leadingDeadSpaceSec > 0) {
        updatePayload.gsapTimeline = nextGsap;
        if (sfxCues.length > 0) {
          updatePayload.audio = {
            ...(data.audio || {}),
            sfxCues: nextSfxCues,
          };
        }
      }

      await doc.ref.set(updatePayload, { merge: true });
      updatedCount++;
    }
  }

  // Ordena por maior diferença para facilitar inspeção
  report.sort((a, b) => Math.abs(b.trailingDiffSec) - Math.abs(a.trailingDiffSec));

  const outPath = path.join(ROOT, 'scripts', 'effects_timing_report.json');
  fs.writeFileSync(outPath, JSON.stringify({ auditedAtIso: new Date().toISOString(), total: report.length, report }, null, 2), 'utf8');

  console.log(`Total de efeitos varridos: ${report.length}`);
  console.log(`- Com espaço morto cortado no início: ${trimmedStartCount}`);
  console.log(`- Com duração recalibrada (antes → exata): ${adjustedDurationCount}`);
  console.log(`- Atualizados no Firestore: ${DRY_RUN ? 0 : updatedCount}`);
  console.log(`\nTop 15 maiores ajustes de duração:\n`);
  for (const r of report.slice(0, 15)) {
    console.log(
      `  ${r.id.padEnd(32)} | ${String(r.prevDurationSec).padStart(4)}s → ${String(r.exactDurationSec).padStart(4)}s | start=${r.firstMotionSec}s end=${r.lastMotionSec}s | ${r.status}`
    );
  }
  console.log(`\nRelatório completo salvo em: ${outPath}\n`);
}

main().catch((err) => {
  console.error('[audit_effects_timing] Erro:', err);
  process.exit(1);
});
