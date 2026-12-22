#!/usr/bin/env node
/**
 * Gera `vsl-home-9` e `vsl-home-10` usando:
 * - Prompt real oficial (`buildPlanningAgentPrompt` de `lib/prompt-manifest.ts`)
 * - Exatamente o mesmo contrato e chamada de `/api/studio/plans/generate` (Gemini 2.5 Flash)
 * - Marca oficial `video-turbo` sob o Super ADM (`kNpdVBbIFINV1NxPQvXYHt6pA7A2`)
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const ts = require('../node_modules/typescript');

const ROOT = path.resolve(__dirname, '..');
const envPath = path.join(ROOT, '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const idx = line.indexOf('=');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

const gacPath =
  process.env.GOOGLE_APPLICATION_CREDENTIALS ||
  'C:\\Users\\Vaio\\Downloads\\videoturbobr-firebase-adminsdk-fbsvc-69b5d0c364.json';

if (!admin.apps.length) {
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : undefined;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const projectId = process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

  if (privateKey && clientEmail && privateKey !== 'YOUR_PRIVATE_KEY') {
    admin.initializeApp({
      credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
    });
  } else {
    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(fs.readFileSync(gacPath, 'utf8'))),
    });
  }
}

const adminDb = admin.firestore();
const SUPER_ADMIN_UID = 'kNpdVBbIFINV1NxPQvXYHt6pA7A2';
const BRAND_ID = 'video-turbo';

const modCache = new Map();
function loadTs(relPath) {
  const abs = path.resolve(ROOT, relPath);
  if (modCache.has(abs)) return modCache.get(abs);
  const src = fs.readFileSync(abs, 'utf8');
  const out = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  const mod = { exports: {} };
  modCache.set(abs, mod.exports);
  const req = (r) => {
    let base = null;
    if (r.startsWith('.')) base = path.resolve(path.dirname(abs), r);
    else if (r.startsWith('@/')) base = path.resolve(ROOT, r.slice(2));
    if (base) {
      for (const c of [base + '.ts', path.join(base, 'index.ts'), base + '.js', base]) {
        if (fs.existsSync(c) && fs.statSync(c).isFile()) {
          return c.endsWith('.ts') ? loadTs(path.relative(ROOT, c)) : require(c);
        }
      }
    }
    return require(r);
  };
  const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', out);
  fn(req, mod, mod.exports, abs, path.dirname(abs));
  modCache.set(abs, mod.exports);
  return mod.exports;
}

async function resolveApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  try {
    const { resolveGeminiApiKey } = loadTs('lib/admin/ai-integrations.ts');
    const k = await resolveGeminiApiKey();
    if (k) return k;
  } catch (err) {
    console.warn('Aviso ao ler cofre:', err.message);
  }
  return null;
}

async function main() {
  const apiKey = await resolveApiKey();
  if (!apiKey) throw new Error('GEMINI_API_KEY não configurada.');

  const { buildPlanningAgentPrompt } = loadTs('lib/prompt-manifest.ts');
  const brandRef = adminDb.collection('users').doc(SUPER_ADMIN_UID).collection('brands').doc(BRAND_ID);
  const brandSnap = await brandRef.get();
  const brand = brandSnap.exists
    ? { id: BRAND_ID, ...brandSnap.data() }
    : {
        id: BRAND_ID,
        name: 'Vídeo Turbo',
        segment: 'SaaS & Agência de Produção de Vídeos',
        accentColor: '#D4AF37',
        defaultVoice: 'pt-BR-AntonioNeural',
        communication: { tone: 'Sofisticado, persuasivo e direto', channels: 'Landing Page', defaultCta: 'Escolha sua opção ao lado' },
        essentialAssets: [],
      };

  const campaignTopic = [
    'VSL Principal da Página Raiz do Vídeo Turbo (90 segundos, cenas de 3 segundos, formato 16:9).',
    'DIRETRIZ DE COPY OBRIGATÓRIA:',
    '1. Narrativa 100% persuasiva e natural — NUNCA fale teoria de funil, NUNCA diga palavras como "filtro", "estratégia", "não entregamos tudo aqui" ou instruções ocultas na fala.',
    '2. Mantenha a curiosidade alta sem entregar preços ou detalhes tangíveis (nada de falar valores, parabéns ou WhatsApp).',
    '3. Cubra claramente os 3 caminhos:',
    '   - Se você quer vídeo todo dia para aumentar suas vendas, temos um serviço com pacote especialmente para você;',
    '   - Se você quer criar seus próprios vídeos com sua própria assinatura, do seu próprio jeito, a qualquer hora, temos a solução ideal para você também;',
    '   - Ou se você quer só um único vídeo para qualquer finalidade, pessoal ou comercial, sem compromisso, nós também conseguimos te atender.',
    '4. Finalize com CTA natural convidando a clicar em um dos três botões aqui ao lado para começar no Vídeo Turbo.',
    '5. Nunca mencione Visual Studio — o nome oficial é Vídeo Turbo.',
  ].join('\n');

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.7,
    },
  });

  const versions = [
    { id: 'vsl-home-9', title: 'Micro-VSL Principal — Vídeo Turbo (Prompt Real #9)', preferredStyleId: 'automatico' },
    { id: 'vsl-home-10', title: 'Micro-VSL Principal — Vídeo Turbo (Prompt Real #10)', preferredStyleId: 'automatico' },
  ];

  for (const v of versions) {
    console.log(`\n=== [${v.id}] Montando buildPlanningAgentPrompt oficial ===`);
    const promptText = buildPlanningAgentPrompt({
      uid: SUPER_ADMIN_UID,
      brand,
      count: 1,
      durationSec: 90,
      sceneDurationSec: 3,
      campaignTopic,
      includeBgm: true,
      allowPolymorphicCreativeSlots: true,
      allowDynamicEffectExtension: true,
      preferredStyleId: v.preferredStyleId,
      aspectRatio: '16:9',
      fps: 30,
      voice: 'pt-BR-AntonioNeural',
      extraBriefingBlock: `- **Visual**: Evitar visual excessivamente dark; usar boa iluminação e contraste sofisticado.\n- **Elenco**: Manter consistência de personagem ao longo do vídeo.\n- **Marca**: Vídeo Turbo (logo oficial já salva na marca).`,
    });

    const systemInstruction = `${promptText}

---
INSTRUÇÃO DE SAÍDA DIRETA (API CLOUD-FIRST):
Retorne APENAS um objeto JSON válido com a chave "plans" contendo 1 objeto de planejamento completo seguindo exatamente o esquema JSON acima:
- fullNarration (texto contínuo PT-BR, sem cortes)
- styleId (APENAS 1 estilo para o vídeo inteiro)
- scenes[] (lista de cenas com startSec, endSec, effectId, characterIds, worldId, propIds, sfxRoles, spoken, effectStrategy e customEffectOptions/customOptions quando aplicável).`;

    console.log(`  [API /plans/generate] Gerando planejamento...`);
    let result = null;
    for (let attempt = 1; attempt <= 4; attempt++) {
      try {
        result = await model.generateContent([systemInstruction]);
        break;
      } catch (err) {
        if (attempt === 4) throw err;
        const waitMs = attempt * 4000;
        console.warn(`  [Retry ${attempt}/3] API 503/erro temporário, aguardando ${waitMs / 1000}s...`);
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
    const parsed = JSON.parse(result.response.text().trim());
    const generatedPlan =
      (Array.isArray(parsed.plans) && parsed.plans[0]) ||
      parsed.plan ||
      parsed;

    const scenes = Array.isArray(generatedPlan.scenes)
      ? generatedPlan.scenes
      : Array.isArray(generatedPlan.beats)
        ? generatedPlan.beats
        : [];

    const nowIso = new Date().toISOString();
    const logoUrl = brand.logoUrl || '';

    const payload = {
      ...generatedPlan,
      id: v.id,
      schema_version: '5.3.0',
      uid: SUPER_ADMIN_UID,
      userId: SUPER_ADMIN_UID,
      brandId: BRAND_ID,
      brandName: 'Vídeo Turbo',
      logoUrl,
      logoPath: logoUrl,
      title: v.title,
      idea: campaignTopic,
      generatedPrompt: promptText,
      styleId: generatedPlan.styleId || 'automatico',
      scenes,
      beats: scenes,
      aspectRatio: '16:9',
      durationSec: 90,
      voice: 'pt-BR-AntonioNeural',
      production_config: {
        aspect_ratio: '16:9',
        duration_sec: 90,
        scene_duration_sec: 3,
        fps: 30,
        brand_logo_url: logoUrl,
        narration: { voice: 'pt-BR-AntonioNeural' },
      },
      status: 'ready',
      origin: 'official_prompt_api_v9_v10',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await brandRef.collection('plans').doc(v.id).set(payload, { merge: true });
    console.log(`  [OK] plans/${v.id} | style=${payload.styleId} | ${scenes.length} cenas`);
  }
}

main().catch((err) => {
  console.error('Erro:', err);
  process.exit(1);
});
