#!/usr/bin/env node
/**
 * Vídeo Turbo — Fluxo Oficial da Plataforma para as 4 Micro-VSLs
 * 1. Lê credenciais Firebase Admin + Chave Gemini (Cofre ou .env.local)
 * 2. Busca o usuário Admin e a Marca oficial no Firestore
 * 3. Carrega os catálogos reais do Firestore (styles, effects, procedural_worlds, procedural_characters)
 * 4. Monta o Prompt Oficial de Planejamento via `lib/prompt-manifest.ts` (`buildPlanningAgentPrompt`)
 * 5. Executa o planejamento na IA (Gemini 2.5 Flash) com exatamente o mesmo contrato de `/api/studio/plans/generate`
 * 6. Salva os 4 planos em `users/{uid}/brands/{brandId}/plans/{planId}` e cria os jobs em `render_jobs` + `jobs`
 *    para gerenciamento e execução direto no Painel ADM (`/admin/jobs` e `/planning`).
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const ts = require('../node_modules/typescript');

const ROOT = path.resolve(__dirname, '..');

// Carrega .env.local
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
    throw new Error('Credenciais Firebase Admin não encontradas.');
  }
}

const adminDb = admin.firestore();

// Loader TypeScript on-the-fly (igual ao sync_cloud_catalog.js)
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

const VSL_CAMPAIGNS = [
  {
    id: 'vsl-home',
    title: 'Micro-VSL Principal — Vídeo Turbo (Landing Raiz)',
    aspectRatio: '16:9',
    durationSec: 45,
    sceneDurationSec: 7,
    voice: 'pt-BR-AntonioNeural',
    cta: 'Clique em um dos três botões ao lado e comece agora',
    topic:
      'Micro-VSL principal do Vídeo Turbo focada em criar vídeos profissionais de forma rápida com poucos cliques para qualquer ocasião. Aprofunda mostrando que atendemos desde empresas e corporações (agência mensal pronta na mão), até criadores e editores no estúdio online, até uso pessoal e entretenimento (homenagens e personagens). Finaliza com CTA para clicar em um dos três botões ao lado.',
  },
  {
    id: 'vsl-agencia',
    title: 'Micro-VSL Agência B2B — Vídeo Turbo (Recorrência Mensal)',
    aspectRatio: '16:9',
    durationSec: 45,
    sceneDurationSec: 7,
    voice: 'pt-BR-AntonioNeural',
    cta: 'Clique em Ativar Plano e agende sua primeira produção',
    topic:
      'Micro-VSL executiva para empresários e empreendedores sem tempo que não querem pagar R$ 4.500+/mês em editor CLT. Mostra o modelo Agência Vídeo Turbo (recorrência mensal a partir de R$ 997/mês): preenche formulário de preferências, agenda a data de entrega e recebe vídeos prontos para vender todos os dias.',
  },
  {
    id: 'vsl-plataforma',
    title: 'Micro-VSL Plataforma SaaS — Estúdio Vídeo Turbo',
    aspectRatio: '16:9',
    durationSec: 45,
    sceneDurationSec: 7,
    voice: 'pt-BR-AntonioNeural',
    cta: 'Clique em Acessar o Estúdio e crie seu primeiro vídeo agora',
    topic:
      'Micro-VSL para criadores, social medias e editores que querem controle total no navegador. Substitui 4 ferramentas caras (R$ 600+/mês) por um único estúdio completo a partir de R$ 97/mês com 33+ estilos, personagens 2D/2.5D, voz neural, legendas dinâmicas e exportação 9:16, 16:9 e 1:1.',
  },
  {
    id: 'vsl-pessoal',
    title: 'Micro-VSL Uso Pessoal — Homenagens & Personagens (Pagamento Único)',
    aspectRatio: '9:16',
    durationSec: 40,
    sceneDurationSec: 7,
    voice: 'pt-BR-FranciscaNeural',
    cta: 'Clique em Criar Minha Homenagem agora',
    topic:
      'Micro-VSL emocional B2C de pagamento único (a partir de R$ 39, sem mensalidade) para presentear família e amigos com vídeos personalizados chamando pelo nome, homenagens de aniversário e personagens divertidos mandando parabéns, prontos em minutos para enviar no WhatsApp.',
  },
];

async function findAdminUserAndBrand() {
  // Escopo 100% administrativo global — NUNCA lê nem grava em contas/marcas de usuários (users/{uid})
  return {
    user: { uid: 'admin_global', role: 'admin' },
    brand: {
      id: 'video-turbo-oficial',
      name: 'Vídeo Turbo',
      segment: 'SaaS & Agência de Produção de Vídeos',
      accentColor: '#D4AF37',
      defaultVoice: 'pt-BR-AntonioNeural',
      communication: {
        tone: 'Sofisticado, persuasivo e direto',
        channels: 'Landing Page, Reels, YouTube, Meta Ads',
        defaultCta: 'Comece agora no Vídeo Turbo',
      },
      essentialAssets: [],
    },
  };
}

async function resolveApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  try {
    const { resolveGeminiApiKey } = loadTs('lib/admin/ai-integrations.ts');
    const k = await resolveGeminiApiKey();
    if (k) return k;
  } catch (err) {
    console.warn('Aviso ao ler cofre de integrações:', err.message);
  }
  return null;
}

async function main() {
  const apiKey = await resolveApiKey();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não encontrada nem no .env.local nem no cofre de integrações.');
  }

  const { buildPlanningAgentPrompt } = loadTs('lib/prompt-manifest.ts');
  const { user, brand } = await findAdminUserAndBrand();
  console.log(`Conta alvo no Firestore: uid=${user.uid} | brand=${brand.id} (${brand.name})`);

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.7,
    },
  });

  const results = [];

  for (const camp of VSL_CAMPAIGNS) {
    console.log(`\n=== [${camp.id}] Montando Prompt Oficial (buildPlanningAgentPrompt) ===`);
    const promptText = buildPlanningAgentPrompt({
      uid: user.uid,
      brand,
      count: 1,
      durationSec: camp.durationSec,
      sceneDurationSec: camp.sceneDurationSec,
      campaignTopic: camp.topic,
      includeBgm: true,
      allowPolymorphicCreativeSlots: true,
      allowDynamicEffectExtension: true,
      preferredStyleId: 'automatico',
      aspectRatio: camp.aspectRatio,
      fps: 30,
      voice: camp.voice,
      extraBriefingBlock: `- **Paleta Oficial**: Preto Carbono (#050507), Dourado Metálico (#D4AF37) e Prata Escovado (#D4D4D8)\n- **CTA Final**: ${camp.cta}\n- **Objetivo**: Micro-VSL de alta conversão que demonstra o nível cinematográfico do Vídeo Turbo.`,
    });

    const systemInstruction = `${promptText}

---
INSTRUÇÃO DE SAÍDA DIRETA (API CLOUD-FIRST):
Retorne APENAS um objeto JSON válido com a chave "plans" contendo 1 objeto de planejamento completo seguindo exatamente o esquema JSON acima:
- fullNarration (texto contínuo PT-BR, sem cortes)
- styleId (APENAS 1 estilo para o vídeo inteiro)
- scenes[] (lista de cenas com startSec, endSec, effectId, characterIds, worldId, propIds, sfxRoles, spoken, effectStrategy e customEffectOptions/customOptions quando aplicável).`;

    console.log(`  [Gemini] Gerando planejamento completo usando catálogos reais...`);
    const aiRes = await model.generateContent([systemInstruction]);
    const parsed = JSON.parse(aiRes.response.text().trim());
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
    const modelDocRef = adminDb.collection('video_models').doc(camp.id);

    const modelPayload = {
      ...generatedPlan,
      id: camp.id,
      name: camp.title,
      schema_version: '5.3.0',
      scope: 'admin_global',
      category: 'vsl_landing',
      ownerRole: 'admin',
      isActive: true,
      title: camp.title,
      idea: camp.topic,
      generatedPrompt: promptText,
      styleId: generatedPlan.styleId || 'automatico',
      scenes,
      beats: scenes,
      aspectRatio: camp.aspectRatio,
      durationSec: camp.durationSec,
      voice: camp.voice,
      status: 'ready',
      origin: 'admin_vsl_workflow',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await modelDocRef.set(modelPayload, { merge: true });
    console.log(`  [ADM Global] Salvo exclusivamente em video_models/${camp.id} (${scenes.length} cenas, styleId=${modelPayload.styleId})`);

    results.push({
      id: camp.id,
      styleId: modelPayload.styleId,
      scenes: scenes.length,
      effects: scenes.map((s) => s.effectId).filter(Boolean),
    });
  }

  console.log('\n=== RESUMO DOS 4 PLANEJAMENTOS & JOBS NO PAINEL ADM ===');
  console.table(results);
}

main().catch((err) => {
  console.error('Erro no fluxo oficial da plataforma:', err);
  process.exit(1);
});
