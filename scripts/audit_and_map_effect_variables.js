#!/usr/bin/env node
/**
 * Varredura Global de Efeitos Visuais (Builtin + Cloud Firestore `effects`):
 * 1. Mapeia TODAS as variáveis de cada efeito com limites exatos `minChars` e `maxChars` (+ `mediaSlots`);
 * 2. Remove TODAS as cores cromáticas fixas (`#hex`, `rgb()`, `rgba()`) em `cssTemplate` e `htmlTemplate`,
 *    substituindo por `var(--st-primary)` e `var(--st-accent)` (100% dinâmico pela paleta da marca);
 * 3. Persiste `variableSchema`, `cssTemplate` e `htmlTemplate` higienizados diretamente no Firestore `effects/{id}`
 *    e gera o mapa local `scripts/effect_variables_map.json`.
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
const ts = require('../node_modules/typescript');

const ROOT = path.resolve(__dirname, '..');

// Carrega .env.local
const envPath = path.join(ROOT, '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

const tsCache = new Map();
function loadTsModule(relOrAbsPath) {
  const fullPath = path.isAbsolute(relOrAbsPath) ? relOrAbsPath : path.join(ROOT, relOrAbsPath);
  if (tsCache.has(fullPath)) return tsCache.get(fullPath);
  const src = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = { exports: {} };
  tsCache.set(fullPath, mod.exports);
  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', transpiled);
  fn(
    (id) => {
      if (id.startsWith('@/')) {
        const candidate = path.join(ROOT, `${id.slice(2)}.ts`);
        if (fs.existsSync(candidate)) return loadTsModule(candidate);
      }
      if (id.startsWith('./') || id.startsWith('../')) {
        const base = path.resolve(path.dirname(fullPath), id);
        if (fs.existsSync(`${base}.ts`)) return loadTsModule(`${base}.ts`);
        if (fs.existsSync(path.join(base, 'index.ts'))) return loadTsModule(path.join(base, 'index.ts'));
      }
      return require(id);
    },
    mod,
    mod.exports,
    fullPath,
    path.dirname(fullPath)
  );
  tsCache.set(fullPath, mod.exports);
  return mod.exports;
}

if (!admin.apps.length) {
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : undefined;
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && privateKey) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey,
      }),
    });
  } else {
    admin.initializeApp();
  }
}

const adminDb = admin.firestore();

async function main() {
  const { extractEffectVariableSchema, formatEffectSchemaForPrompt } = loadTsModule(
    'lib/studio-2d/effect-variable-schema.ts'
  );
  const { sanitizeEffectCssToBrandTokens, sanitizeEffectHtmlToBrandTokens } = loadTsModule(
    'lib/studio-2d/brand-color-sanitizer.ts'
  );
  const { BUILTIN_EFFECTS } = loadTsModule('lib/builtin-effects.ts');

  console.log(`Carregados ${BUILTIN_EFFECTS.length} efeitos builtin. Consultando Firestore...`);
  const snap = await adminDb.collection('effects').get();
  const cloudById = new Map();
  for (const docSnap of snap.docs) {
    cloudById.set(docSnap.id, { id: docSnap.id, ...(docSnap.data() || {}) });
  }
  console.log(`Encontrados ${cloudById.size} documentos em Firestore \`effects\`.`);

  const allById = new Map();
  for (const ef of BUILTIN_EFFECTS) {
    allById.set(ef.id, {
      ...ef,
      ...(cloudById.get(ef.id) || {}),
      id: ef.id,
    });
  }
  for (const [id, data] of cloudById.entries()) {
    if (!allById.has(id)) allById.set(id, data);
  }

  const report = [];
  let updatedCount = 0;
  let colorsCleanedCount = 0;
  const batchSize = 40;
  const entries = Array.from(allById.values());

  for (let i = 0; i < entries.length; i += batchSize) {
    const chunk = entries.slice(i, i + batchSize);
    const batch = adminDb.batch();

    for (const ef of chunk) {
      const rawHtml = String(ef.htmlTemplate || '');
      const rawCss = String(ef.cssTemplate || '');
      const schema = extractEffectVariableSchema(rawHtml, rawCss);
      const cleanCss = sanitizeEffectCssToBrandTokens(rawCss);
      const cleanHtml = sanitizeEffectHtmlToBrandTokens(rawHtml);
      const hadFixedColors = cleanCss !== rawCss || cleanHtml !== rawHtml;
      if (hadFixedColors) colorsCleanedCount++;

      const docRef = adminDb.collection('effects').doc(ef.id);
      batch.set(
        docRef,
        {
          id: ef.id,
          name: ef.name || ef.id,
          category: ef.category || 'motion',
          durationSec: Number(ef.durationSec || 4),
          htmlTemplate: cleanHtml,
          cssTemplate: cleanCss,
          variableSchema: schema,
          visualSlots: schema.visualSlots || [],
          variableSummary: formatEffectSchemaForPrompt(schema),
          brandColorSanitizedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      updatedCount++;

      report.push({
        id: ef.id,
        name: ef.name || ef.id,
        category: ef.category || 'motion',
        hadFixedColors,
        variableSummary: formatEffectSchemaForPrompt(schema),
        slots: schema.slots,
        mediaSlots: schema.mediaSlots,
        visualSlots: schema.visualSlots || [],
      });
    }

    await batch.commit();
  }

  const outPath = path.join(ROOT, 'scripts', 'effect_variables_map.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify(
      {
        auditedAt: new Date().toISOString(),
        totalEffects: report.length,
        effectsWithFixedColorsCleaned: colorsCleanedCount,
        effects: report,
      },
      null,
      2
    ),
    'utf8'
  );

  console.log(`\n✅ Varredura concluída!`);
  console.log(`- Total de efeitos mapeados e salvos no Firestore: ${updatedCount}`);
  console.log(`- Efeitos com cores fixas convertidas para tokens da marca: ${colorsCleanedCount}`);
  console.log(`- Mapa completo salvo em: ${outPath}`);
}

main().catch((err) => {
  console.error('❌ Erro na varredura de efeitos:', err);
  process.exit(1);
});
