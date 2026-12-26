import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { formatCompactEffectsForPrompt, getCompactEffectsIndex } from '@/lib/compact-effects-index';
import { EFFECT_NATURAL_DURATION } from '@/lib/video-models';
import {
  formatMotionCraftPromptBlock,
  normalizeSceneTransitionId,
  pickSmartSceneTransition,
  type SceneTransitionId,
} from '@/lib/studio-2d/motion-transitions';
import { validateTextReadingDuration } from '@/lib/animated-text';
import { resolveGeminiApiKey } from '@/lib/admin/ai-integrations';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';
import {
  formatCompactCharactersForPrompt,
  formatCompactObjectsForPrompt,
  formatCompactWorldsForPrompt,
} from '@/lib/procedural-world';

const DEFAULT_GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

async function callGeminiStepJson(prompt: string, feature = 'cloud_ai_step', model = DEFAULT_GEMINI_MODEL) {
  const apiKey = (await resolveGeminiApiKey()) || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no Cofre do ADM nem no ambiente.');
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const t0 = Date.now();
  try {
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
      throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 280)}`);
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const usage = data?.usageMetadata || {};
    const durationMs = Date.now() - t0;
    const inputTokens = Number(usage.promptTokenCount || 0);
    const outputTokens = Number(usage.candidatesTokenCount || 0);
    const cachedTokens = Number(usage.cachedContentTokenCount || 0);
    const tokensUsed = Number(usage.totalTokenCount || inputTokens + outputTokens);
    const parsed = JSON.parse(rawText);

    void recordAiUsage({
      provider: 'gemini',
      model,
      category: 'text',
      feature,
      status: 'success',
      latencyMs: durationMs,
      tokens: {
        input: inputTokens,
        output: outputTokens,
        cached: cachedTokens,
        total: tokensUsed,
      },
      inputSummary: prompt.slice(0, 180),
      outputSummary: rawText.slice(0, 180),
    });

    return {
      parsed,
      durationMs,
      inputTokens,
      outputTokens,
      tokensUsed,
      modelUsed: model,
    };
  } catch (err) {
    void recordAiUsage({
      provider: 'gemini',
      model,
      category: 'text',
      feature,
      status: 'error',
      latencyMs: Date.now() - t0,
      tokens: {},
      inputSummary: prompt.slice(0, 180),
      outputSummary: 'error',
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

function clampStr(val: unknown, maxLen: number): string {
  const s = String(val || '').trim().replace(/\s+/g, ' ');
  if (s.length <= maxLen) return s;
  const sliced = s.slice(0, maxLen - 1).trim();
  const idx = sliced.lastIndexOf(' ');
  return (idx > maxLen * 0.55 ? sliced.slice(0, idx) : sliced) + '…';
}

/**
 * POST /api/studio/cloud-ai/step
 * Executa individualmente qualquer etapa da Arquitetura v5.2 via Gemini API (ou Porteiro Determinístico na 2.2)
 * para testes graduais passo-a-passo no Laboratório do Dashboard.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, any>;
    const stepId = String(body.stepId || '').trim();

    if (!stepId) {
      return NextResponse.json({ ok: false, error: 'stepId é obrigatório.' }, { status: 400 });
    }

    const brandName = String(body.brandName || 'Sua Marca');
    const ttsPronunciation = String(body.ttsPronunciation || brandName);
    const styleId = String(body.styleId || 'neon-line');
    const durationSec = Number(body.durationSec || 45);
    const idea = String(body.idea || 'Apresentar solução com clareza e impacto visual');
    const essentialAssets = Array.isArray(body.essentialAssets) ? body.essentialAssets : [];
    const customPrompt = typeof body.customPrompt === 'string' && body.customPrompt.trim() ? body.customPrompt.trim() : '';

    // ------------------------------------------------------------------
    // ETAPA 0.3 — Chamada Única de Planejamento (Narração + Cenas + Catálogo Completo)
    // ------------------------------------------------------------------
    if (stepId === 'step-0-3-plan') {
      const compactIndex = formatCompactEffectsForPrompt();
      const charsIndex = formatCompactCharactersForPrompt();
      const worldsIndex = formatCompactWorldsForPrompt();
      const objectsIndex = formatCompactObjectsForPrompt();
      const prompt =
        customPrompt ||
        `Você é o Estrategista de Planejamento do Visual Studio (Cloud-First).
MARCA: ${brandName}
ESTILO ÚNICO SUGERIDO PARA O VÍDEO TODO: ${styleId}
DURAÇÃO ALVO: ${durationSec}s
IDEIA DO VÍDEO: ${idea}
ATIVOS ESSENCIAIS OBRIGATÓRIOS (PRIORIDADE 1): ${JSON.stringify(essentialAssets)}

CATÁLOGO DE EFEITOS VISUAIS:
${compactIndex}

CATÁLOGO DE PERSONAGENS 2D:
${charsIndex}

CATÁLOGO DE AMBIENTES 2D/2.5D:
${worldsIndex}

CATÁLOGO DE OBJETOS 2D:
${objectsIndex}

REGRAS OBRIGATÓRIAS:
1. Prioridade: 1º Essencial da Marca → 2º Favorito da Marca → 3º IA escolhe.
2. Retorne APENAS 1 styleId para o vídeo inteiro (nunca por cena).
3. Escreva PRIMEIRO fullNarration (locução contínua em PT-BR sem cortes) e estruture scenes[] com durações livres (3s, 7s, 10s, 15s...) mapeando effectId, characterIds, worldId, propIds e sfxRoles por cena.
4. Em customOptions, você pode sugerir até 3 criações novas em tempo de execução por categoria (effects, sfx, objects, worlds, characters) quando o catálogo atual não atender.

Retorne APENAS JSON:
{
  "title": "Título curto e magnético",
  "idea": "Resumo enriquecido da ideia",
  "fullNarration": "Locução completa contínua em PT-BR sem cortes...",
  "styleId": "${styleId}",
  "strategy": { "pillar": "...", "persona": "...", "funnel_stage": "Topo|Meio|Fundo" },
  "selectedEffectIds": ["effect-1", "effect-2"],
  "customOptions": { "effects": [], "sfx": [], "objects": [], "worlds": [], "characters": [] },
  "scenes": [
    { "id": "scene-1", "act": "Hook|Tensão|Demo|Prova|Clímax|CTA", "duration_hint_sec": 4.2, "effectId": "effectId_valido", "worldId": "world-minimal-dark-studio", "characterIds": [], "propIds": [], "sfxRoles": ["whoosh", "impact"], "headline": "até 28 chars", "spoken": "Trecho da narração correspondente" }
  ]
}`;

      const res = await callGeminiStepJson(prompt, `cloud_ai_step_${stepId}`);
      return NextResponse.json({
        ok: true,
        stepId,
        modelUsed: res.modelUsed,
        durationMs: res.durationMs,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        tokensUsed: res.tokensUsed,
        promptSent: prompt,
        output: res.parsed,
      });
    }

    // ------------------------------------------------------------------
    // ETAPA 1.1 — Análise Escalável de Referência do Usuário (1 ciclo/mídia)
    // ------------------------------------------------------------------
    if (stepId === 'step-1-1-refs') {
      const refKind = body.referenceKind === 'image' ? 'image' : 'video';
      const refName = String(body.referenceName || (refKind === 'video' ? 'referencia_video.mp4' : 'referencia_foto.jpg'));
      const rawNotes = String(
        body.rawNotesOrTranscript ||
          (refKind === 'video'
            ? '[00:01] Som de clique; [00:02-00:06] Voz: "Olha como o painel funciona em tempo real."'
            : 'Print/foto real do produto em uso no estúdio.')
      );

      const prompt =
        customPrompt ||
        (refKind === 'video'
          ? `Você está executando a ETAPA 1.1 (Ciclo Individual de Vídeo de Referência) do Visual Studio v5.2.
ARQUIVO: ${refName}
IDEIA DO PROJETO: ${idea}
TRANSCRIÇÃO EXTRAÍDA (Narração + Sons): ${rawNotes}

Resuma como aproveitar este vídeo na construção do projeto e recomende os melhores cortes de até 5 segundos para exibir dentro dos [data-media-slot].
Retorne APENAS JSON:
{
  "refName": "${refName}",
  "kind": "video",
  "usageSummary": "...",
  "targetAct": "demo|proof|hook",
  "recommendedCuts": [
    { "startSec": 1.0, "endSec": 5.5, "reason": "..." }
  ]
}`
          : `Você está executando a ETAPA 1.1 (Ciclo Individual de Imagem de Referência) do Visual Studio v5.2.
ARQUIVO: ${refName}
IDEIA DO PROJETO: ${idea}
DESCRIÇÃO/CONTEXTO DA IMAGEM: ${rawNotes}

Informe em 1 chamada objetiva como usar esta imagem no projeto.
Retorne APENAS JSON:
{
  "refName": "${refName}",
  "kind": "image",
  "usageSummary": "...",
  "targetAct": "hook|demo|proof|cta",
  "targetSlot": "hero|bg|card-1"
}`);

      const res = await callGeminiStepJson(prompt, `cloud_ai_step_${stepId}`);
      return NextResponse.json({
        ok: true,
        stepId,
        modelUsed: res.modelUsed,
        durationMs: res.durationMs,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        tokensUsed: res.tokensUsed,
        promptSent: prompt,
        output: res.parsed,
      });
    }

    // ------------------------------------------------------------------
    // PASSO 3 — Trilha Sonora + Modelo Temporário (Sem Reescrever Narração)
    // ------------------------------------------------------------------
    if (stepId === 'step-1-2-ephemeral') {
      const compactIndex = formatCompactEffectsForPrompt();
      const soundtrackRoutes = Array.isArray(body.bgmRoutes) && body.bgmRoutes.length > 0
        ? body.bgmRoutes
        : ['global/audio/bgm/corporate/clean-modern-01.mp3', 'global/audio/bgm/high-energy/upbeat-pulse-02.mp3'];
      const plannedNarration = String(body.fullNarration || '').trim();
      const plannedScenes = Array.isArray(body.scenes) ? body.scenes : [];
      const estScenes = plannedScenes.length > 0 ? plannedScenes.length : Math.max(3, Math.round(durationSec / 4.3));

      const prompt =
        customPrompt ||
        `Você é o Diretor Musical e Montador do Visual Studio (Passo 3 — Trilha Sonora + Modelo Temporário).
MARCA: ${brandName} (TTS: ${ttsPronunciation})
IDEIA: ${idea}
ESTILO ÚNICO: ${styleId}
DURAÇÃO ALVO: ~${durationSec}s (${estScenes} cenas)
NARRAÇÃO JÁ APROVADA NO PLANEJAMENTO (NÃO REESCREVA): ${plannedNarration || 'Use as cenas planejadas abaixo'}
CENAS APROVADAS: ${JSON.stringify(plannedScenes)}
TRILHAS SONORAS DISPONÍVEIS: ${JSON.stringify(soundtrackRoutes)}

CATÁLOGO DE EFEITOS (proibido repetir effectId consecutivo):
${compactIndex}

REGRAS:
1. Preserve a narração já pronta do Planejamento sem reescrevê-la.
2. Escolha 1 soundtrackRoute (trilha sonora) coerente com o tom da narração.
3. Monte o Modelo Temporário confirmando effectId válido por cena (sem repetir consecutivo).

Retorne APENAS JSON:
{
  "soundtrackRoute": "${soundtrackRoutes[0]}",
  "bgmRoute": "${soundtrackRoutes[0]}",
  "scenes": [
    { "sceneIndex": 1, "act": "hook|tension|demo|proof|climax|cta", "effectId": "id_valido", "durationSec": 4.2, "spoken": "trecho original" }
  ]
}`;

      const res = await callGeminiStepJson(prompt, `cloud_ai_step_${stepId}`);
      if (Array.isArray(res.parsed?.scenes)) {
        res.parsed.scenes = res.parsed.scenes.map((sc: any, idx: number) => ({
          ...sc,
          sceneIndex: sc.sceneIndex || idx + 1,
          durationSec: EFFECT_NATURAL_DURATION[sc.effectId] || Number(sc.durationSec) || 4.0,
        }));
      }
      return NextResponse.json({
        ok: true,
        stepId,
        modelUsed: res.modelUsed,
        durationMs: res.durationMs,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        tokensUsed: res.tokensUsed,
        promptSent: prompt,
        output: res.parsed,
      });
    }

    // ------------------------------------------------------------------
    // ETAPA 2.1 — Enriquecimento, Extensão Dinâmica & Slots Criativos Livres
    // ------------------------------------------------------------------
    if (stepId === 'step-2-1-enrich') {
      const scenesBatch = Array.isArray(body.scenesBatch) && body.scenesBatch.length > 0
        ? body.scenesBatch.slice(0, 3)
        : [
            {
              sceneIndex: 1,
              act: 'hook',
              effectId: 'cover-star',
              spoken: 'Veja como escalar seus vídeos com IA mantendo a identidade da marca.',
            },
          ];
      const brandAssetRoutes = Array.isArray(body.brandAssetRoutes) ? body.brandAssetRoutes : [];

      const prompt =
        customPrompt ||
        `Você é o Diretor de Arte do Visual Studio v5.2 (ETAPA 2.1 — Micro-Lote de até 3 Cenas).
MARCA: ${brandName} | ESTILO: ${styleId}
ATIVOS ESSENCIAIS OBRIGATÓRIOS: ${JSON.stringify(essentialAssets)}
ROTAS PRIVADAS DA MARCA: ${JSON.stringify(brandAssetRoutes)}

CENAS DO LOTE:
${JSON.stringify(scenesBatch, null, 2)}

LIBERDADE CRIATIVA NOS SLOTS [data-media-slot="hero|bg|card-1..3|sticker"]:
Em cada slot visual que NÃO é texto, você pode escolher livremente o que ficar mais impressionante:
- "brandRoute:<path>" (ativo da marca / essencial)
- "publicSearch:<query_em_ingles>" (foto, GIF ou sticker público)
- { "type": "ai_image", "prompt": "..." } (imagem gerada com IA no estilo ${styleId})
- { "type": "html_gsap", "html": "<div class='...'>...</div>", "css": "...", "gsap": "tl.from(...)" } (elemento HTML/SVG/3D animado dentro do container!)

EXTENSÃO DINÂMICA DE EFEITOS:
- Se a fala citar mais de 3 itens (ex.: lista de 5 ou 10 passos), preencha extendedItems[] para estender o efeito mantendo sincronia com a narração.
- Respeite maxChars: headline <= 28, subtitle <= 48, kpiValue <= 12.
- Mantenha os SFX nativos do efeito (não invente SFX).

Retorne APENAS JSON:
{
  "enriched": [
    {
      "sceneIndex": 1,
      "variablesOverride": { "headline": "...", "subtitle": "...", "items": [] },
      "extendedItems": [],
      "slotAssignments": {
        "hero": "publicSearch:modern creative studio"
      }
    }
  ]
}`;

      const res = await callGeminiStepJson(prompt, `cloud_ai_step_${stepId}`);
      return NextResponse.json({
        ok: true,
        stepId,
        modelUsed: res.modelUsed,
        durationMs: res.durationMs,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        tokensUsed: res.tokensUsed,
        promptSent: prompt,
        output: res.parsed,
      });
    }

    // ------------------------------------------------------------------
    // ETAPA 2.2 — Porteiro Validador Determinístico (0 Tokens!)
    // ------------------------------------------------------------------
    if (stepId === 'step-2-2-validate') {
      const t0 = Date.now();
      const validList = getCompactEffectsIndex().map((e) => e.id);
      const validSet = new Set(validList);
      const inputScenes = Array.isArray(body.scenes) ? body.scenes : [];

      const warnings: string[] = [];
      let prevId: string | null = null;
      let prevTransition: SceneTransitionId | null = null;
      const sanitizedScenes = inputScenes.map((rawSc: any, idx: number) => {
        const sc = { ...rawSc };
        if (!sc.effectId || !validSet.has(sc.effectId)) {
          const fb = validList[idx % validList.length];
          warnings.push(`Cena ${idx + 1}: effectId inválido "${sc.effectId}" trocado por "${fb}".`);
          sc.effectId = fb;
        }
        if (sc.effectId === prevId) {
          const alt = validList.find((id) => id !== prevId) || 'spotlight';
          warnings.push(`Cena ${idx + 1}: repetição consecutiva "${sc.effectId}" trocada por "${alt}".`);
          sc.effectId = alt;
        }
        prevId = sc.effectId;

        // Valida transição sem repetição consecutiva
        const resolvedTr = pickSmartSceneTransition({
          sceneIndex: idx,
          act: sc.act,
          explicitTransition: normalizeSceneTransitionId(sc.transitionIn),
          prevTransition,
        });
        if (idx > 0 && sc.transitionIn && sc.transitionIn === prevTransition) {
          warnings.push(`Cena ${idx + 1}: transição repetida "${sc.transitionIn}" ajustada para "${resolvedTr.id}".`);
        }
        sc.transitionIn = resolvedTr.id;
        sc.transitionDurationSec =
          typeof sc.transitionDurationSec === 'number' && sc.transitionDurationSec >= 0.25 && sc.transitionDurationSec <= 0.85
            ? sc.transitionDurationSec
            : resolvedTr.durationSec;
        prevTransition = resolvedTr.id;

        // Validador readcheck (lemo-opuscar): garante tempo mínimo de leitura da headline/fala
        const headlineText = String(sc.variablesOverride?.headline || sc.headline || '');
        const sceneDur = Number(sc.durationSec || EFFECT_NATURAL_DURATION[sc.effectId] || 4.0);
        if (headlineText) {
          const readCheck = validateTextReadingDuration(headlineText, sceneDur);
          if (!readCheck.ok) {
            sc.durationSec = readCheck.minRequiredSec;
            warnings.push(
              `Cena ${idx + 1}: duração ampliada de ${sceneDur}s para ${readCheck.minRequiredSec}s para garantir leitura confortável (readcheck).`
            );
          }
        }

        if (sc.variablesOverride && typeof sc.variablesOverride === 'object') {
          const ov = { ...sc.variablesOverride };
          if (typeof ov.headline === 'string') {
            const c = clampStr(ov.headline, 28);
            if (c !== ov.headline) warnings.push(`Cena ${idx + 1}: headline ajustada para <= 28 chars.`);
            ov.headline = c;
          }
          if (typeof ov.subtitle === 'string') {
            ov.subtitle = clampStr(ov.subtitle, 52);
          }
          sc.variablesOverride = ov;
        }

        const hashPayload = JSON.stringify({
          effectId: sc.effectId,
          styleId,
          variablesOverride: sc.variablesOverride || {},
          slotAssignments: sc.slotAssignments || {},
        });
        sc.sceneHash = crypto.createHash('sha256').update(hashPayload).digest('hex').slice(0, 16);
        return sc;
      });

      return NextResponse.json({
        ok: true,
        stepId,
        modelUsed: 'deterministic-gatekeeper-v5.2 (0 tokens)',
        durationMs: Date.now() - t0,
        inputTokens: 0,
        outputTokens: 0,
        tokensUsed: 0,
        promptSent: 'Código determinístico puro (0 tokens de IA).',
        output: {
          sanitizedCount: sanitizedScenes.length,
          warnings,
          sanitizedScenes,
        },
      });
    }

    // ------------------------------------------------------------------
    // PASSO 5 — Agente de Geração de Ativos Novos (customOptions aprovados)
    // ------------------------------------------------------------------
    if (stepId === 'step-2-0-custom-assets') {
      const approvedOptions = Array.isArray(body.approvedCustomOptions) ? body.approvedCustomOptions : [];
      const prompt =
        customPrompt ||
        `Você é o Criador de Ativos Reutilizáveis do Visual Studio (Passo 5 — Geração de Ativos Novos).
MARCA: ${brandName} | ESTILO ÚNICO: ${styleId}
SUGESTÕES APROVADAS PELO USUÁRIO NO PLANEJAMENTO:
${JSON.stringify(approvedOptions, null, 2)}

Gere especificações completas e reutilizáveis para cada ativo aprovado (efeito visual HTML/CSS/GSAP, objeto 2D, ambiente 2D, personagem ou diretriz sonora), respeitando a paleta e o estilo ${styleId}.
Retorne APENAS JSON:
{
  "generatedAssets": [
    {
      "id": "custom_asset_01",
      "category": "effect|object|world|character|sfx",
      "name": "Nome claro",
      "reusable": true,
      "spec": {}
    }
  ]
}`;

      const res = await callGeminiStepJson(prompt, `cloud_ai_step_${stepId}`);
      return NextResponse.json({
        ok: true,
        stepId,
        modelUsed: res.modelUsed,
        durationMs: res.durationMs,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        tokensUsed: res.tokensUsed,
        promptSent: prompt,
        output: res.parsed,
      });
    }

    // ------------------------------------------------------------------
    // PASSO 9 — Check-up Final & Polish com IA (Transições + FX + SFX antes do Checkpoint 2)
    // ------------------------------------------------------------------
    if (stepId === 'step-3-0-polish') {
      const inputScenes = Array.isArray(body.scenes) ? body.scenes : [];
      const prompt =
        customPrompt ||
        `Você é o Diretor de Pós-Produção e Polish do Visual Studio (Passo 9 — Check-up Final antes do Checkpoint 2).
MARCA: ${brandName} | ESTILO ÚNICO: ${styleId}
CENAS RENDERIZADAS COM TEMPOS REAIS:
${JSON.stringify(inputScenes, null, 2)}

${formatMotionCraftPromptBlock('compact')}

Analise o vídeo completo de ponta a ponta e retorne um manifesto leve de acabamento:
1. Transição ideal entre cada cena consecutiva (sem repetir transições seguidas).
2. Micro-interações de câmera/FX nos picos da fala (ex.: camera-shake, zoom-punch, flash-accent).
3. Reforços de efeitos sonoros sincronizados nas viradas.

Retorne APENAS JSON:
{
  "transitions": [
    { "fromScene": 1, "toScene": 2, "transitionId": "whip-up", "durationSec": 0.45, "reason": "..." }
  ],
  "microFxCues": [
    { "atSec": 1.2, "kind": "zoom-punch|camera-shake|flash-accent", "intensity": 0.7, "reason": "..." }
  ],
  "extraSfxCues": [
    { "atSec": 1.2, "sfxRole": "whoosh|impact|pop|confirm", "vol": 0.36, "reason": "..." }
  ]
}`;

      const res = await callGeminiStepJson(prompt, `cloud_ai_step_${stepId}`);
      return NextResponse.json({
        ok: true,
        stepId,
        modelUsed: res.modelUsed,
        durationMs: res.durationMs,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        tokensUsed: res.tokensUsed,
        promptSent: prompt,
        output: res.parsed,
      });
    }

    return NextResponse.json({ ok: false, error: `stepId desconhecido: ${stepId}` }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro interno ao executar etapa na API Gemini';
    return NextResponse.json({ ok: false, error: msg }, { status: 500 });
  }
}
