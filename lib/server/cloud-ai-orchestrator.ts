import { formatCompactEffectsForPrompt } from '@/lib/compact-effects-index';
import { EFFECT_NATURAL_DURATION } from '@/lib/video-models';

export interface CloudAiSceneResult {
  sceneIndex: number;
  act: 'hook' | 'tension' | 'demo' | 'proof' | 'climax' | 'cta';
  effectId: string;
  durationSec: number;
  spoken: string;
  variablesOverride: Record<string, string | string[]>;
  slotAssignments: Record<string, string>;
  extendedItems?: string[];
}

export interface CloudAiBlueprintResult {
  ok: boolean;
  modelUsed: string;
  bgmRoute: string | null;
  fullNarration: string;
  scenes: CloudAiSceneResult[];
  tokensUsed?: number;
  inputTokens?: number;
  outputTokens?: number;
  error?: string;
}

const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

async function callGeminiJson(prompt: string, model = DEFAULT_GEMINI_MODEL) {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no ambiente (.env.local).');
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 240)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  const usage = data?.usageMetadata || {};
  return {
    parsed: JSON.parse(text),
    inputTokens: Number(usage.promptTokenCount || 0),
    outputTokens: Number(usage.candidatesTokenCount || 0),
    totalTokens: Number(usage.totalTokenCount || 0),
    modelUsed: model,
  };
}

/**
 * Orquestrador IA na Nuvem v5.0:
 * Executa Etapa 2 (Roteiro + BGM + Modelo Efêmero) e Etapa 4 (Enriquecimento + Extensão Dinâmica em micro-lotes de 3 cenas)
 * usando o MESMO contrato de `scenes_queue.json` do motor local.
 */
export async function runCloudAiPlanningAndEnrichment(params: {
  brandName: string;
  ttsPronunciation?: string;
  title: string;
  idea: string;
  styleId: string;
  durationSec: number;
  sceneDurationSec?: number;
  bgmRoutes?: string[];
  brandAssetRoutes?: string[];
}): Promise<CloudAiBlueprintResult> {
  const compactIndex = formatCompactEffectsForPrompt();
  const estScenes = Math.max(3, Math.round((params.durationSec || 45) / (params.sceneDurationSec || 4.3)));

  // Chamada 1: Etapa 2 — Roteiro Contínuo + BGM + Modelo Efêmero
  const stage2Prompt = `Você é o Diretor Criativo do Visual Studio v5.0.
MARCA: ${params.brandName} (Pronúncia TTS: ${params.ttsPronunciation || params.brandName})
TÍTULO: ${params.title}
IDEIA: ${params.idea}
ESTILO VISUAL: ${params.styleId}
DURAÇÃO ALVO: ~${params.durationSec}s (~${estScenes} cenas)
TRILHAS BGM DISPONÍVEIS: ${JSON.stringify(params.bgmRoutes || [])}

CATÁLOGO COMPACTO DE 45 EFEITOS (escolha sem repetir effectId consecutivo):
${compactIndex}

REGRAS:
1. Escreva uma narração contínua natural em PT-BR (fullNarration) dividida em ${estScenes} cenas coerentes.
2. NÃO procure SFX e NÃO crie código HTML/CSS: os efeitos já possuem SFX nativos sincronizados.
3. Escolha 1 bgmRoute da lista disponível (ou null se vazia).
4. Se a fala listar mais de 3 itens (ex.: 5, 10 itens), distribua em cenas/sub-blocos ou sinalize para extensão dinâmica.

Retorne APENAS JSON:
{
  "bgmRoute": "string ou null",
  "fullNarration": "string",
  "scenes": [
    { "sceneIndex": 1, "act": "hook|tension|demo|proof|climax|cta", "effectId": "id_valido", "spoken": "trecho falado" }
  ]
}`;

  const s2 = await callGeminiJson(stage2Prompt);
  const rawScenes: Array<{ sceneIndex?: number; act?: string; effectId?: string; spoken?: string }> =
    Array.isArray(s2.parsed?.scenes) ? s2.parsed.scenes : [];

  let totalIn = s2.inputTokens;
  let totalOut = s2.outputTokens;
  let totalTok = s2.totalTokens;

  // Chamada 2+: Etapa 4 — Enriquecimento + Extensão Dinâmica em Micro-Lotes de 3 Cenas
  const enrichedScenes: CloudAiSceneResult[] = [];
  for (let start = 0; start < rawScenes.length; start += 3) {
    const batch = rawScenes.slice(start, start + 3);
    const stage4Prompt = `Você é o Diretor de Arte do Visual Studio v5.0 (Etapa 4 — Micro-Lote).
Enriqueça as variáveis e o plano de mídia das cenas abaixo com COERÊNCIA TOTAL à fala.
MÍDIAS PRIVADAS DA MARCA (rotas): ${JSON.stringify(params.brandAssetRoutes || [])}

CENAS DO LOTE:
${JSON.stringify(batch, null, 2)}

REGRAS:
1. headline <= 28 chars, subtitle <= 48 chars, kpiValue <= 12 chars.
2. Se a fala citar mais de 3 itens, preencha extendedItems[] para extensão dinâmica do efeito.
3. Em slotAssignments, use "brandRoute:<path>" ou "publicSearch:<query_em_ingles_fotografica>" para o slot "hero" (e "sticker" se aplicável).

Retorne APENAS JSON:
{
  "enriched": [
    {
      "sceneIndex": 1,
      "variablesOverride": { "headline": "...", "subtitle": "...", "items": ["..."] },
      "slotAssignments": { "hero": "publicSearch:..." },
      "extendedItems": []
    }
  ]
}`;
    const s4 = await callGeminiJson(stage4Prompt);
    totalIn += s4.inputTokens;
    totalOut += s4.outputTokens;
    totalTok += s4.totalTokens;
    const enrichedArr = Array.isArray(s4.parsed?.enriched) ? s4.parsed.enriched : [];

    batch.forEach((sc, idx) => {
      const e = enrichedArr[idx] || {};
      const effId = String(sc.effectId || 'cover-star');
      enrichedScenes.push({
        sceneIndex: start + idx + 1,
        act: (sc.act as CloudAiSceneResult['act']) || 'demo',
        effectId: effId,
        durationSec: EFFECT_NATURAL_DURATION[effId] || 4.0,
        spoken: String(sc.spoken || ''),
        variablesOverride: (e.variablesOverride && typeof e.variablesOverride === 'object' ? e.variablesOverride : {}) as Record<string, string | string[]>,
        slotAssignments: (e.slotAssignments && typeof e.slotAssignments === 'object' ? e.slotAssignments : {}) as Record<string, string>,
        extendedItems: Array.isArray(e.extendedItems) ? e.extendedItems : undefined,
      });
    });
  }

  return {
    ok: true,
    modelUsed: s2.modelUsed,
    bgmRoute: s2.parsed?.bgmRoute || (params.bgmRoutes && params.bgmRoutes[0]) || null,
    fullNarration: String(s2.parsed?.fullNarration || enrichedScenes.map((s) => s.spoken).join(' ')),
    scenes: enrichedScenes,
    inputTokens: totalIn,
    outputTokens: totalOut,
    tokensUsed: totalTok,
  };
}
