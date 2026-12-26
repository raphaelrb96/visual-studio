#!/usr/bin/env node
/**
 * Varredura Completa de Variáveis Tipadas (minChars/maxChars/type) e Contagem de SFX
 * em TODOS os Efeitos Visuais (`effects` no Firestore).
 *
 * Para cada efeito:
 * 1. Inspeciona `variablesSchema`, `mediaSlots`, `htmlTemplate` (`{{var}}`, `data-var`, `data-media-slot`)
 *    e `audio.sfxCues[]`;
 * 2. Classifica cada variável com `type` ('text' | 'list' | 'image' | 'video' | 'media' | 'element_3d' | 'world' | 'character' | 'metric'),
 *    `minChars` e `maxChars` compatíveis com o palco 360×640;
 * 3. Grava `mappedVariables[]`, `variablesCount`, `mediaSlotsCount`, `sfxCount` e `variablesSchema` enriquecido
 *    diretamente em `effects/{id}` no Firestore + relatório em `scripts/effects_variables_sfx_report.json`.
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
    console.error('Credenciais Firebase Admin não encontradas.');
    process.exit(1);
  }
}

const db = admin.firestore();

function inferVarSpec(key, existingMeta = {}, isMediaSlot = false) {
  const k = String(key || '').toLowerCase();
  const explicitType = existingMeta.type ? String(existingMeta.type).toLowerCase() : '';

  if (isMediaSlot || /slot|hero|bg|background|cover|thumb|photo|img|image|avatar|logo|sticker|card\d|media/.test(k)) {
    let type = 'image';
    if (/video|clip|broll|reel/.test(k)) type = 'video';
    else if (/3d|model|gltf|mesh|orbit/.test(k)) type = 'element_3d';
    else if (/world|env|scene_bg|backdrop/.test(k)) type = 'world';
    else if (/char|avatar|host|person/.test(k)) type = 'character';
    else if (/hero|bg|card/.test(k)) type = 'media'; // aceita imagem ou vídeo
    return {
      key,
      type,
      minChars: 0,
      maxChars: 0,
      required: true,
      label: existingMeta.label || `Slot de mídia (${key})`,
    };
  }

  let type = explicitType || 'text';
  let minChars = Number(existingMeta.minChars || 0);
  let maxChars = Number(existingMeta.maxChars || 0);

  if (/items|list|steps|bullets|cards|points|checklist|tags/.test(k)) {
    type = 'list';
    if (!minChars) minChars = 6;
    if (!maxChars) maxChars = 36;
  } else if (/metric|number|value|percent|price|stat|kpi|count|score|amount/.test(k)) {
    type = 'metric';
    if (!minChars) minChars = 2;
    if (!maxChars) maxChars = 12;
  } else if (/badge|tag|pill|eyebrow|kicker|label|chip/.test(k)) {
    type = 'text';
    if (!minChars) minChars = 3;
    if (!maxChars) maxChars = 16;
  } else if (/title|headline|heading|h1|word|hook|cta/.test(k)) {
    type = 'text';
    if (!minChars) minChars = 5;
    if (!maxChars) maxChars = 28;
  } else if (/sub|desc|caption|body|copy|note|quote|text/.test(k)) {
    type = 'text';
    if (!minChars) minChars = 10;
    if (!maxChars) maxChars = 52;
  } else {
    if (!minChars) minChars = 4;
    if (!maxChars) maxChars = 32;
  }

  return {
    key,
    type,
    minChars,
    maxChars,
    required: true,
    label: existingMeta.label || key,
  };
}

function extractSlotName(item) {
  if (typeof item === 'string') return item.trim();
  if (item && typeof item === 'object') {
    return String(item.slot || item.id || item.key || item.name || '').trim();
  }
  return '';
}

function extractVariablesFromEffect(data) {
  const html = String(data.htmlTemplate || '');
  const rawSchema = data.variablesSchema;
  const mediaSlotsArr = Array.isArray(data.mediaSlots)
    ? data.mediaSlots.map(extractSlotName).filter((s) => s && s !== '[object Object]')
    : [];

  const foundMap = new Map();

  // 1. Variáveis já declaradas em variablesSchema (suporta Array ou Record)
  if (Array.isArray(rawSchema)) {
    for (const item of rawSchema) {
      if (!item || typeof item !== 'object') continue;
      const key = String(item.key || item.id || item.name || '').trim();
      if (!key || /^\d+$/.test(key) || key === '[object Object]') continue;
      foundMap.set(key, inferVarSpec(key, item, false));
    }
  } else if (rawSchema && typeof rawSchema === 'object') {
    for (const [key, meta] of Object.entries(rawSchema)) {
      if (!key || /^\d+$/.test(key) || key === '[object Object]') continue;
      foundMap.set(key, inferVarSpec(key, typeof meta === 'object' && meta ? meta : {}, false));
    }
  }

  // 2. Placeholders {{var}} no HTML
  const mustacheRe = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;
  let m;
  while ((m = mustacheRe.exec(html)) !== null) {
    const key = m[1];
    if (!foundMap.has(key)) {
      foundMap.set(key, inferVarSpec(key, {}, false));
    }
  }

  // 3. Atributos data-var="..." ou data-bind="..." no HTML
  const dataVarRe = /data-(?:var|bind|field)=["']([a-zA-Z0-9_.-]+)["']/g;
  while ((m = dataVarRe.exec(html)) !== null) {
    const key = m[1];
    if (!foundMap.has(key)) {
      foundMap.set(key, inferVarSpec(key, {}, false));
    }
  }

  // 4. Slots de mídia [data-media-slot="..."] no HTML + mediaSlots[]
  const slotRe = /data-media-slot=["']([a-zA-Z0-9_.-]+)["']/g;
  const allSlots = new Set(mediaSlotsArr);
  while ((m = slotRe.exec(html)) !== null) {
    allSlots.add(m[1]);
  }
  const existingRecord =
    rawSchema && !Array.isArray(rawSchema) && typeof rawSchema === 'object' ? rawSchema : {};
  for (const slot of allSlots) {
    if (!slot || slot === '[object Object]') continue;
    foundMap.set(slot, inferVarSpec(slot, existingRecord[slot] || {}, true));
  }

  // 5. Fallback caso o efeito tenha texto fixo no HTML sem placeholder explícito
  if (foundMap.size === 0) {
    foundMap.set('headline', inferVarSpec('headline', {}, false));
    foundMap.set('subtitle', inferVarSpec('subtitle', {}, false));
  }

  return {
    mappedVariables: Array.from(foundMap.values()),
    mediaSlots: Array.from(allSlots),
  };
}

async function main() {
  console.log(`\n[audit_effects_variables_sfx] Varrendo variáveis, limites e SFX de todos os efeitos (${DRY_RUN ? 'DRY-RUN' : 'GRAVAÇÃO FIRESTORE'})...\n`);

  const snap = await db.collection('effects').get();
  const report = [];
  let totalVars = 0;
  let totalSfx = 0;
  let effectsWithoutSfx = 0;

  for (const doc of snap.docs) {
    const data = doc.data() || {};
    const id = doc.id;
    const sfxCues = Array.isArray(data.audio?.sfxCues) ? data.audio.sfxCues : [];
    const sfxCount = sfxCues.length;
    if (sfxCount === 0) effectsWithoutSfx++;
    totalSfx += sfxCount;

    const { mappedVariables, mediaSlots } = extractVariablesFromEffect(data);
    totalVars += mappedVariables.length;

    // Reconstrói variablesSchema enriquecido preservando defaults existentes
    const enrichedSchema = {};
    const prevSchema =
      data.variablesSchema && typeof data.variablesSchema === 'object' ? data.variablesSchema : {};
    for (const v of mappedVariables) {
      const prev = prevSchema[v.key] && typeof prevSchema[v.key] === 'object' ? prevSchema[v.key] : {};
      enrichedSchema[v.key] = {
        ...prev,
        label: v.label,
        type: v.type,
        minChars: v.minChars,
        maxChars: v.maxChars,
        required: true,
      };
    }

    report.push({
      id,
      durationSec: Number(data.durationSec || data.minDurationSec || 4),
      sfxCount,
      variablesCount: mappedVariables.length,
      mediaSlotsCount: mediaSlots.length,
      variables: mappedVariables.map((v) =>
        v.maxChars > 0 ? `${v.key}[${v.type} ${v.minChars}..${v.maxChars}c]` : `${v.key}[${v.type}]`
      ),
    });

    if (!DRY_RUN) {
      await doc.ref.set(
        {
          mappedVariables,
          variablesCount: mappedVariables.length,
          mediaSlots,
          mediaSlotsCount: mediaSlots.length,
          sfxCount,
          variablesSchema: enrichedSchema,
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
  }

  const outPath = path.join(ROOT, 'scripts', 'effects_variables_sfx_report.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        auditedAtIso: new Date().toISOString(),
        totalEffects: report.length,
        totalVariablesMapped: totalVars,
        totalSfxCues: totalSfx,
        effectsWithoutSfx,
        report,
      },
      null,
      2
    ),
    'utf8'
  );

  console.log(`Total de efeitos auditados: ${report.length}`);
  console.log(`- Total de variáveis mapeadas: ${totalVars} (média ${(totalVars / Math.max(1, report.length)).toFixed(1)}/efeito)`);
  console.log(`- Total de SFX cues: ${totalSfx} (efeitos sem SFX: ${effectsWithoutSfx})`);
  console.log(`\nAmostra (10 primeiros efeitos):\n`);
  for (const r of report.slice(0, 10)) {
    console.log(
      `  ${r.id.padEnd(28)} | ${r.durationSec}s | SFX=${r.sfxCount} | Vars=${r.variablesCount} -> ${r.variables.join(', ')}`
    );
  }
  console.log(`\nRelatório salvo em: ${outPath}\n`);
}

main().catch((err) => {
  console.error('[audit_effects_variables_sfx] Erro:', err);
  process.exit(1);
});
