import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import {
  GenerativeMotionProject,
  GenerativeTrack,
  GenerativeTimelineClip,
  GenerativeSceneSummary,
  WordTimestamp,
  AspectRatio,
  VideoStyleId,
} from '@/types/generative-motion';
import {
  getVideoStyleById,
  getColorPaletteById,
  VideoStyleDefinition,
  ColorPaletteDefinition,
  ColorPaletteId,
} from '@/lib/video-styles';
import { selectContextualBroll } from '@/lib/broll-library';
import { formatMotionCraftPromptBlock } from '@/lib/studio-2d/motion-transitions';

export const maxDuration = 60;

interface ScenePlan {
  index: number;
  role: 'hook' | 'body' | 'proof' | 'cta';
  title: string;
  narrationSegment: string;
  visualConcept: string; // Conceito semântico específico (ex: gráfico de barras de faturamento, comparativo antes vs depois, tweet de autoridade, cotação com aspas 3D)
  metricNumber?: string;
  metricLabel?: string;
}

interface NarrativeScriptResult {
  fullNarrationText: string;
  scenes: ScenePlan[];
}

interface VisualSceneCode {
  index: number;
  threeMode: string;
  canvasMode: string;
  tailwindHtml: string;
  svgMarkup: string;
  aiReasoning: string;
}

function buildFullWordTimestamps(fullText: string, totalDuration: number): WordTimestamp[] {
  const words = fullText.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [];

  const effectiveDuration = totalDuration * 0.94;
  const totalChars = words.reduce((acc, w) => acc + Math.max(w.length, 2), 0);

  let cursor = 0.08;
  return words.map((word) => {
    const weight = Math.max(word.length, 2) / totalChars;
    const wordDur = Math.max(0.16, effectiveDuration * weight);
    const startSec = Number(cursor.toFixed(2));
    const endSec = Number(Math.min(totalDuration, cursor + wordDur).toFixed(2));
    cursor = endSec;

    const clean = word.replace(/[^a-zA-Z0-9À-ÿ%$]/g, '');
    const isNumberOrPower = /\d|%|\$/.test(clean) || clean.length >= 8;

    return {
      word,
      startSec,
      endSec,
      emphasis: isNumberOrPower,
    };
  });
}

async function callGeminiWithFallback(
  genAI: GoogleGenerativeAI,
  requestedModelId: string,
  prompt: string,
  temperature = 0.7,
  timeoutMs = 35000
): Promise<string> {
  // Modelos ordenados com fallback resiliente: tenta o requisitado, depois modelos leves ultra velozes (<2s), depois 3.5 flash
  const modelChain = [
    requestedModelId,
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
  ];
  const uniqueModels = Array.from(new Set(modelChain.filter(Boolean)));

  let lastError: any = null;

  for (const mName of uniqueModels) {
    try {
      const model = genAI.getGenerativeModel({
        model: mName,
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
        },
      });

      // 15s para modelos lite, 35s para modelos completos
      const curTimeout = mName.includes('lite') ? 15000 : timeoutMs;
      const generatePromise = model.generateContent(prompt);
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Timeout de ${curTimeout}ms no modelo "${mName}"`)), curTimeout)
      );

      const res = await Promise.race([generatePromise, timeoutPromise]);
      const text = res.response.text();
      if (text && text.trim().length > 10) {
        return text;
      }
    } catch (err: any) {
      lastError = err;
      console.warn(`[Gemini Fallback] Modelo "${mName}" indisponível: ${err?.message || err}. Tentando próximo...`);
    }
  }

  throw new Error(`Todos os modelos de IA falharam. Último erro: ${lastError?.message || 'Indisponível'}`);
}

/**
 * ETAPA 1 DA IA: Roteiro & Decomposição em Cenas Estritas de 5 Segundos
 * Atribui para cada cena um CONCEITO VISUAL ESPECÍFICO (nunca formas genéricas soltas!)
 */
async function generateNarrativePlan(
  genAI: GoogleGenerativeAI | null,
  prompt: string,
  targetDurationSec: number,
  styleDef: VideoStyleDefinition,
  paletteDef: ColorPaletteDefinition,
  modelId: string = 'gemini-3.5-flash'
): Promise<NarrativeScriptResult> {
  const sceneCount = Math.max(3, Math.round(targetDurationSec / 5));

  if (!genAI) {
    throw new Error('Chave de API do Gemini (GEMINI_API_KEY) não configurada no servidor.');
  }

  const systemPrompt = `
Você é um Diretor de Arte e Roteirista Criativo Sênior para Vídeos de Retenção Extrema (estilo Alex Hormozi / Vox / MagnatesMedia).
Tema: "${prompt}".
Estilo de Direção de Arte: ${styleDef.name}.
Paleta de Cores: ${paletteDef.name}.

REGRAS ESTRITAS DE PRODUÇÃO:
1. O vídeo terá EXATAMENTE ${sceneCount} cenas de 5 segundos cada (duração total: ${sceneCount * 5} segundos).
2. O narrador deve falar entre 12 e 16 palavras por cena (ritmo de fala fluida e contínua).
3. Cada cena DEVE ter um componente semântico de alto impacto visual bem definido:
   - "stat-breakthrough" (Métrica gigante com indicador de tendência e badges reais)
   - "comparison-versus" (Antes vs Depois, Velho vs Novo, Falha vs Sucesso)
   - "infographic-bars" (Gráfico de colunas com dados técnicos reais sobre o tema)
   - "quote-authority" (Card de aspas ou citação de impacto com foto/avatar verificado)
   - "cta-action" (Passo prático com botão neon de alta conversão)

Retorne um JSON com esta estrutura:
{
  "fullNarrationText": "Texto contínuo sem quebras artificiais lido pelo narrador de 0s a ${sceneCount * 5}s.",
  "scenes": [
    {
      "index": 0,
      "role": "hook",
      "title": "Quebra de Padrão",
      "narrationSegment": "12 a 16 palavras faladas nesta cena de 5s",
      "visualConcept": "stat-breakthrough",
      "metricNumber": "93.4%",
      "metricLabel": "Taxa de Ineficiência"
    }
  ]
}
`;

  const rawJson = await callGeminiWithFallback(genAI, modelId, systemPrompt, 0.7, 35000);
  let parsed: NarrativeScriptResult;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    const match = rawJson.match(/\{[\s\S]*\}/);
    if (match) {
      parsed = JSON.parse(match[0]);
    } else {
      throw new Error('A resposta da IA para o roteiro não contém um JSON válido.');
    }
  }

  if (!Array.isArray(parsed?.scenes) || parsed.scenes.length === 0) {
    throw new Error('A IA não gerou cenas válidas para o roteiro.');
  }

  return parsed;
}

// Sanitiza qualquer badge falso de player ou mockup que o LLM possa alucinar
function sanitizeTailwindHtml(raw: string): string {
  if (!raw) return '';
  return raw
    // Remove wrappers de tela cheia com fundos opacos que bloqueiam a camada Three.js / Canvas 2D
    .replace(/\b(?:w-screen|h-screen|min-h-screen)\b/gi, '')
    .replace(/\b(?:bg-black|bg-gray-900|bg-slate-900|bg-zinc-900|bg-neutral-900)\b(?=.*?\b(?:flex|relative|items-center)\b)/gi, '')
    // Remove badges de FPS, WebGL, GSAP, 9:16, 16:9, ou timecodes (ex: 7.12s / 19.30s)
    .replace(/<span[^>]*>[^<]*(?:FPS|GSAP|WebGL|9:16|16:9|\d+\.\d+s\s*\/\s*\d+\.\d+s)[^<]*<\/span>/gi, '')
    .replace(/<div[^>]*class="[^"]*(?:flex\s+justify-between|flex\s+items-center)[^"]*"[^>]*>\s*<span[^>]*>[^<]*(?:FPS|GSAP|9:16|\d+\.\d+s)[^<]*<\/span>[\s\S]*?<\/div>/gi, '')
    .replace(/(?:9:16\s*•\s*60\s*FPS\s*•\s*GSAP\s*\+\s*WebGL|\d+\.\d+s\s*\/\s*\d+\.\d+s)/gi, '')
    // Substitui rounded-full por rounded-3xl em containers largos para evitar estringimento de texto
    .replace(/\brounded-full\b(?=.*?p-\d+)/gi, 'rounded-3xl');
}

function getStyleCornerSvgMarkup(styleId: string, p: string, s: string): string {
  if (styleId === 'pixel-art') {
    return `
      <rect x="40" y="40" width="36" height="10" fill="${p}"/>
      <rect x="40" y="40" width="10" height="36" fill="${p}"/>
      <rect x="724" y="40" width="36" height="10" fill="${p}"/>
      <rect x="750" y="40" width="10" height="36" fill="${p}"/>
      <rect x="40" y="750" width="36" height="10" fill="${p}"/>
      <rect x="40" y="724" width="10" height="36" fill="${p}"/>
      <rect x="724" y="750" width="36" height="10" fill="${p}"/>
      <rect x="750" y="724" width="10" height="36" fill="${p}"/>
    `;
  }
  if (styleId === 'blueprint') {
    return `
      <rect x="40" y="40" width="720" height="720" fill="none" stroke="${p}" stroke-width="2" stroke-dasharray="16 8" opacity="0.4"/>
      <line x1="40" y1="40" x2="100" y2="40" stroke="${s}" stroke-width="4"/>
      <line x1="40" y1="40" x2="40" y2="100" stroke="${s}" stroke-width="4"/>
      <line x1="760" y1="40" x2="700" y2="40" stroke="${s}" stroke-width="4"/>
      <line x1="760" y1="40" x2="760" y2="100" stroke="${s}" stroke-width="4"/>
    `;
  }
  return `
    <path d="M 60 120 L 60 60 L 120 60" fill="none" stroke="${p}" stroke-width="4" opacity="0.6"/>
    <path d="M 740 120 L 740 60 L 680 60" fill="none" stroke="${p}" stroke-width="4" opacity="0.6"/>
    <path d="M 60 680 L 60 740 L 120 740" fill="none" stroke="${p}" stroke-width="4" opacity="0.6"/>
    <path d="M 740 680 L 740 740 L 680 740" fill="none" stroke="${p}" stroke-width="4" opacity="0.6"/>
  `;
}

/**
 * ETAPA 2 DA IA: Geração do Código Visual em Lotes (3 Cenas por requisição)
 * CÓDIGO RICO DE MOTION DESIGN: Gráficos de barras reais, cards comparativos com métricas,
 * badges, sombras 3D e vetores temáticos direcionados ao assunto!
 */
async function generateVisualScenesBatch(
  genAI: GoogleGenerativeAI | null,
  sceneBatch: ScenePlan[],
  styleDef: VideoStyleDefinition,
  paletteDef: ColorPaletteDefinition,
  aspectRatio: AspectRatio,
  modelId: string = 'gemini-3.5-flash'
): Promise<VisualSceneCode[]> {
  const p = paletteDef.primaryColor;
  const s = paletteDef.secondaryColor;
  const a = paletteDef.accentColor;

  if (!genAI) {
    throw new Error('Chave de API do Gemini não configurada no servidor.');
  }

  const STYLE_DESIGN_RULES: Record<string, string> = {
    'pixel-art': `DIRETRIZ PIXEL ART 16-BIT (OBRIGATÓRIO):
- O card DEVE ser um painel de Arcade Retrô / SNES com bordas grossas pretas de 4px (border-4 border-black), cantos vivos (rounded-none), sombras duras em bloco (shadow-[10px_10px_0px_#000000]) e fundo arcade escuro.
- Fontes estritamente mono em caixa alta (font-mono uppercase font-black).
- Badges retrô de videogame: [ STAGE 01 • ALERTA ], [ BOSS FIGHT ], [ HP: 92% ], [ LEVEL UP ], [ GAME OVER ].
- Barra de vida ou de progresso com blocos segmentados em estilo 16-bit.`,

    'comic-art': `DIRETRIZ COMIC ART / HQ (OBRIGATÓRIO):
- O card DEVE ser um painel de histórias em quadrinhos (Pop Art / Marvel vintage): bordas pretas grossas (border-[5px] border-black), cantos arredondados (rounded-3xl), sombras duras de HQ (shadow-[12px_12px_0px_#000000]) e leve rotação dinâmica (-rotate-1).
- Cartelas amarelas ou vermelhas pop de destaque.
- Badges de impacto: [ POW! ], [ BOOM! ], [ ALERTA MÁXIMO! ].`,

    'cyber-3d': `DIRETRIZ CYBER 3D NEON (OBRIGATÓRIO):
- Card holográfico em glassmorphism escuro (bg-slate-950/85 backdrop-blur-2xl), bordas neon brilhantes (border-2 border-cyan-400/80), glow ciano/roxo (shadow-[0_0_60px_rgba(6,182,212,0.35)]).
- Badges de telemetria futurista: [ ● NEURAL BENCHMARK 2026 ], [ STATUS: OPTIMAL ], [ QUANTUM PROCESSING ].
- Métrica numérica gigante com brilho neon text-[100px] font-black.`,

    'editorial-vox': `DIRETRIZ EDITORIAL VOX (OBRIGATÓRIO):
- Card estilo documentário investigativo de prestígio: recortes limpos, fita marca-texto amarela (bg-amber-400 text-slate-950 px-4 py-1.5 font-black uppercase text-xs), contraste alto preto e branco com detalhes dourados.
- Rótulos jornalísticos: [ INVESTIGAÇÃO EXCLUSIVA ], [ DADOS CONFIRMADOS ], [ ESTUDO DE CASO ].`,

    'blueprint': `DIRETRIZ BLUEPRINT TÉCNICO (OBRIGATÓRIO):
- Fundo azul cobalto de planta de engenharia, bordas milimetradas ciano (border-2 border-cyan-300), tipografia mono com códigos de engenharia: [ SPEC: 01.A ], [ TOLERÂNCIA: ±0.01 ], [ REV: 2.4 ].`,

    'lego-style': `DIRETRIZ LEGO BRICK (OBRIGATÓRIO):
- Caixas plásticas modulares brilhantes com acabamento de blocos coloridos, cores primárias vivas e chanfros simulando encaixe.`,

    'claymation': `DIRETRIZ CLAYMATION (OBRIGATÓRIO):
- Formas ultra arredondadas (rounded-[40px]), sombras orgânicas táteis que parecem argila modelada à mão, cores terrosas e texturas suaves.`,
  };

  const styleRule = STYLE_DESIGN_RULES[styleDef.id] || `Use a estética: ${styleDef.name} (${styleDef.aiPromptDirective})`;

  const batchDesc = JSON.stringify(
    sceneBatch.map((sc) => ({
      index: sc.index,
      role: sc.role,
      title: sc.title,
      text: sc.narrationSegment,
      visualConcept: sc.visualConcept,
      metricNumber: sc.metricNumber,
      metricLabel: sc.metricLabel,
    }))
  );

  const promptSystem = `
Você é um Diretor de Motion Graphics de Estúdio de Elite (Vox, MagnatesMedia, Alex Hormozi).
Crie o código visual rico de 1080p para estas cenas de 5 segundos: ${batchDesc}.

DIRETRIZ DE ARTE DO PROJETO:
- Estilo Selecionado: ${styleDef.name}
- Cores: Primária ${p}, Secundária ${s}, Acento ${a}.
- Resolução Virtual: 1080px de largura x 1920px de altura (${aspectRatio}).
- REGRAS ESTÉTICAS OBRIGATÓRIAS DO ESTILO:
${styleRule}

${formatMotionCraftPromptBlock('compact')}

PROIBIÇÕES CRÍTICAS (NUNCA GERE):
1. NUNCA crie indicadores de reprodutor de vídeo, tempo decorrido (ex: "7.12s / 19.30s"), taxa de quadros ("60 FPS"), "GSAP + WebGL", aspecto ("9:16"), relógios ou botões de fechar! Isso NÃO é a interface de um app ou reprodutor, é o conteúdo visual artístico do próprio vídeo!
2. NUNCA crie caixas pequenas ou cartões minúsculos flutuando perdidos no topo! O card deve ter largura total (w-full max-w-[940px]), espaçamento interno generoso (p-8 a p-10) e presença marcante no centro da tela!
3. NUNCA crie colunas verticais estreitas ou "pills" com texto espremido que quebre palavras ao meio (ex: 'Reduç\\nde...', 'Decisõe\\nestratég...'). Se for comparação ("comparison-versus"), use 2 CARDS EMPILHADOS VERTICALMENTE (um sobre o outro, com w-full) com textos curtos e grandes números!
4. NUNCA inclua caixas de legendas ou textos corridos da narração dentro do "tailwindHtml" — as legendas dinâmicas já são geradas pelo motor cinético em outra faixa!
5. "svgMarkup" (viewBox="0 0 800 800"):
   - DEVE conter APENAS retículas de cantos (corner reticles) ou moldura decorativa externa nos 4 cantos que emolduram o card!
   - NUNCA desenhe linhas cruzadas, traços diagonais atravessando o meio da tela, textos ou rabiscos soltos!

ESTRUTURA DOS COMPONENTES NO "tailwindHtml":
- Se for "comparison-versus": Crie 2 cards empilhados:
  Top: [MÉTODO MANUAL] com número negativo "-68%" e rótulo "Lento e Manual" em fundo escuro/vermelho.
  Bottom: [NOVO FLUXO IA] com número multiplicador "+380%" ou "10.4x" e borda neon brilhante ${p}.
- Se for "stat-breakthrough": Crie um card elegante com badge no topo, número gigante (text-[96px] font-black), rótulo em caixa alta e barra de progresso em gradiente.
- Se for "infographic-bars": Crie 2 ou 3 barras de dados horizontais com títulos e porcentagens em destaque.
- Se for "cta-action": Crie um card de conversão com botão de ação neon pulsante e título forte.

Retorne um JSON com esta estrutura:
{
  "scenes": [
    {
      "index": 0,
      "aiReasoning": "Justificativa da direção de arte",
      "tailwindHtml": "<div class='w-full max-w-[940px] p-8 ...'>...</div>",
      "svgMarkup": "<path d='M 60 120 L 60 60 ...' .../>"
    }
  ]
}
`;

  const rawJson = await callGeminiWithFallback(genAI, modelId, promptSystem, 0.65, 35000);
  let parsed: any;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    const match = rawJson.match(/\{[\s\S]*\}/);
    if (match) {
      parsed = JSON.parse(match[0]);
    } else {
      throw new Error('A resposta da IA para os componentes visuais não é um JSON válido.');
    }
  }

  if (!Array.isArray(parsed?.scenes) || parsed.scenes.length === 0) {
    throw new Error('A IA não retornou as cenas visuais no formato esperado.');
  }

  return parsed.scenes.map((sc: any, idx: number) => {
    let svg = String(sc.svgMarkup || '');
    svg = svg.replace(/<svg[^>]*>/gi, '').replace(/<\/svg>/gi, '').trim();
    if (!svg || svg.length < 10) {
      svg = getStyleCornerSvgMarkup(styleDef.id, p, s);
    }

    return {
      index: sc.index ?? idx,
      threeMode: styleDef.defaultThreeMode,
      canvasMode: styleDef.defaultCanvasMode,
      aiReasoning: sc.aiReasoning || '',
      tailwindHtml: sanitizeTailwindHtml(sc.tailwindHtml || ''),
      svgMarkup: svg,
    };
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const prompt = String(body.prompt || '').trim();
    const aspectRatio: AspectRatio = body.aspectRatio || '9:16';
    const styleId: VideoStyleId = body.styleId || 'cyber-3d';
    const paletteId: ColorPaletteId = body.paletteId || 'neon-cyber';
    const voiceId = body.voiceId || 'antonio';
    const targetDurationSec = Number(body.targetDurationSec) || 20;
    const modelId = String(body.modelId || 'gemini-3.5-flash');

    if (!prompt) {
      return NextResponse.json(
        { error: 'Digite um prompt ou tema para a IA criar seu vídeo.' },
        { status: 400 }
      );
    }

    const styleDef = getVideoStyleById(styleId);
    const paletteDef = getColorPaletteById(paletteId);

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

    // ETAPA 1: IA gera o Roteiro Narrativo com componentes visuais semânticos
    const narrativePlan = await generateNarrativePlan(
      genAI,
      prompt,
      targetDurationSec,
      styleDef,
      paletteDef,
      modelId
    );

    const scenesCount = narrativePlan.scenes.length;
    const sceneExactDuration = 5.0; // REGRA: Cenas de 5s cada
    const totalVideoDuration = Number((scenesCount * sceneExactDuration).toFixed(2));

    // ETAPA 2: IA gera os componentes visuais em lotes de 3 cenas
    const batchSize = 3;
    const allVisualScenes: VisualSceneCode[] = [];

    for (let i = 0; i < narrativePlan.scenes.length; i += batchSize) {
      const batch = narrativePlan.scenes.slice(i, i + batchSize);
      const batchCodes = await generateVisualScenesBatch(
        genAI,
        batch,
        styleDef,
        paletteDef,
        aspectRatio,
        modelId
      );
      allVisualScenes.push(...batchCodes);
    }

    const visualMap = new Map<number, VisualSceneCode>();
    allVisualScenes.forEach((vc) => visualMap.set(vc.index, vc));

    // ETAPA 3: Montagem das Camadas e Timeline
    const tracks: GenerativeTrack[] = [
      {
        id: 'track-hud-dom',
        name: 'Camada HUD / Componentes IA',
        kind: 'tailwind-dom',
        color: paletteDef.primaryColor,
        muted: false,
        locked: false,
        visible: true,
        order: 1,
      },
      {
        id: 'track-subtitles',
        name: 'Legenda Cinética (Word Pop)',
        kind: 'kinetic-subtitle',
        color: paletteDef.accentColor,
        muted: false,
        locked: false,
        visible: true,
        order: 2,
      },
      {
        id: 'track-svg-vectors',
        name: 'Vetores SVG & Gráficos',
        kind: 'svg-vector',
        color: paletteDef.secondaryColor,
        muted: false,
        locked: false,
        visible: true,
        order: 3,
      },
      {
        id: 'track-three-3d',
        name: 'Cena 3D WebGL (Three.js)',
        kind: 'threejs-3d',
        color: paletteDef.primaryColor,
        muted: false,
        locked: false,
        visible: true,
        order: 4,
      },
      {
        id: 'track-canvas-fx',
        name: 'Efeitos & Partículas (Canvas 2D)',
        kind: 'canvas-2d',
        color: paletteDef.accentColor,
        muted: false,
        locked: false,
        visible: true,
        order: 5,
      },
      {
        id: 'track-broll-backdrop',
        name: 'Fundo B-Roll Cinematográfico',
        kind: 'broll-backdrop',
        color: '#8b5cf6',
        muted: false,
        locked: false,
        visible: true,
        order: 6,
      },
      {
        id: 'track-full-voice',
        name: 'Narração Neural Contínua',
        kind: 'audio-voice',
        color: '#10b981',
        muted: false,
        locked: false,
        visible: true,
        order: 7,
      },
    ];

    const scenesSummary: GenerativeSceneSummary[] = [];
    const clips: GenerativeTimelineClip[] = [];

    const allWords = buildFullWordTimestamps(narrativePlan.fullNarrationText, totalVideoDuration);

    // 1. Áudio Unificado
    clips.push({
      id: 'clip-master-voice',
      trackId: 'track-full-voice',
      sceneId: 'scene-master',
      name: `Voz Neural (${voiceId}) - Contínua`,
      kind: 'audio-voice',
      startSec: 0,
      durationSec: totalVideoDuration,
      zIndex: 1,
      opacity: 1,
      transform: { x: 0, y: 0, scale: 1, rotation: 0 },
      keyframes: { from: { opacity: 1 }, to: { opacity: 1, duration: 0.1 } },
      codePayload: {
        audioConfig: {
          voiceId,
          volume: 1.0,
        },
      },
    });

    // 2. Legenda Unificada
    clips.push({
      id: 'clip-master-subtitles',
      trackId: 'track-subtitles',
      sceneId: 'scene-master',
      name: 'Legenda Cinética Contínua',
      kind: 'kinetic-subtitle',
      startSec: 0,
      durationSec: totalVideoDuration,
      zIndex: 30,
      opacity: 1,
      transform: { x: 0, y: 0, scale: 1, rotation: 0 },
      keyframes: { from: { opacity: 1 }, to: { opacity: 1, duration: 0.1 } },
      codePayload: {
        subtitleConfig: {
          narrationText: narrativePlan.fullNarrationText,
          words: allWords,
          activeColor: paletteDef.accentColor,
          inactiveColor: 'rgba(255,255,255,0.56)',
          fontSizePx: 52,
          positionYPercent: 77,
          styleMode: styleDef.id,
        },
      },
    });

    // 3. Cenas Visuais de 5s cada com componentes semânticos
    narrativePlan.scenes.forEach((sc, idx) => {
      const sceneId = `scene-${idx + 1}`;
      const startSec = Number((idx * sceneExactDuration).toFixed(2));
      const durationSec = sceneExactDuration;
      const visualCode = visualMap.get(idx) || {
        threeMode: styleDef.defaultThreeMode,
        canvasMode: styleDef.defaultCanvasMode,
        tailwindHtml: `<div class="p-8 ${styleDef.cardClass}"><h3 class="text-5xl font-black text-white">${sc.title}</h3></div>`,
        svgMarkup: `<circle cx="400" cy="400" r="180" fill="none" stroke="${paletteDef.primaryColor}" stroke-width="8" />`,
        aiReasoning: `Cena ${idx + 1} de 5s.`,
      };

      scenesSummary.push({
        id: sceneId,
        index: idx,
        role: sc.role,
        title: sc.title,
        narrationText: sc.narrationSegment,
        startSec,
        durationSec,
        aiReasoning: visualCode.aiReasoning,
      });

      const broll = selectContextualBroll(`${prompt} ${sc.narrationSegment}`, idx);

      // B-Roll
      clips.push({
        id: `clip-broll-${idx + 1}`,
        trackId: 'track-broll-backdrop',
        sceneId,
        name: `B-Roll C${idx + 1} (5s)`,
        kind: 'broll-backdrop',
        startSec,
        durationSec,
        zIndex: 2,
        opacity: 1,
        transform: { x: 0, y: 0, scale: 1, rotation: 0 },
        keyframes: {
          from: { scale: 1.0, opacity: 0.45 },
          to: { scale: 1.12, opacity: 1, duration: durationSec, ease: 'none' },
        },
        codePayload: {
          mediaConfig: {
            videoUrl: broll.videoUrl,
            imageUrl: broll.imageUrl,
            cameraMotion: idx % 2 === 0 ? 'zoom-in' : 'pan-right',
            overlayOpacity: 0.76,
            colorGrade: styleDef.backgroundCss,
          },
        },
      });

      // Three.js
      clips.push({
        id: `clip-three-${idx + 1}`,
        trackId: 'track-three-3d',
        sceneId,
        name: `3D: ${visualCode.threeMode} (5s)`,
        kind: 'threejs-3d',
        startSec,
        durationSec,
        zIndex: 5,
        opacity: 0.85,
        transform: { x: 0, y: 0, scale: 1, rotation: 0 },
        keyframes: {
          from: { scale: 0.85, opacity: 0 },
          to: { scale: 1, opacity: 0.85, duration: 0.7, ease: 'power2.out' },
        },
        codePayload: {
          threeConfig: {
            mode: visualCode.threeMode as any,
            primaryColor: paletteDef.primaryColor,
            secondaryColor: paletteDef.secondaryColor,
            wireframe: styleDef.wireframeThree,
            flatShading: styleDef.flatShadingThree,
            speed: 1.0,
            cameraZoom: 18,
            particleCount: 90,
            rotationVelocity: [0.16, 0.38, 0.08],
          },
        },
      });

      // Canvas 2D
      clips.push({
        id: `clip-canvas-${idx + 1}`,
        trackId: 'track-canvas-fx',
        sceneId,
        name: `FX: ${visualCode.canvasMode} (5s)`,
        kind: 'canvas-2d',
        startSec,
        durationSec,
        zIndex: 8,
        opacity: 0.72,
        transform: { x: 0, y: 0, scale: 1, rotation: 0 },
        keyframes: {
          from: { opacity: 0 },
          to: { opacity: 0.72, duration: 0.5, ease: 'power1.out' },
        },
        codePayload: {
          canvasConfig: {
            mode: visualCode.canvasMode as any,
            primaryColor: paletteDef.primaryColor,
            accentColor: paletteDef.accentColor,
            density: 44,
            speed: 1.15,
            lineWidth: 2.5,
          },
        },
      });

      // SVG
      clips.push({
        id: `clip-svg-${idx + 1}`,
        trackId: 'track-svg-vectors',
        sceneId,
        name: `SVG C${idx + 1} (5s)`,
        kind: 'svg-vector',
        startSec: Number((startSec + 0.1).toFixed(2)),
        durationSec: Number((durationSec - 0.1).toFixed(2)),
        zIndex: 12,
        opacity: 0.9,
        transform: { x: 0, y: 0, scale: 1, rotation: 0 },
        keyframes: {
          from: { scale: 0.88, opacity: 0 },
          to: { scale: 1, opacity: 0.9, duration: 0.65, ease: 'back.out(1.4)' },
          exit: { scale: 1.06, opacity: 0, duration: 0.35, ease: 'power2.in' },
        },
        codePayload: {
          svgViewBox: '0 0 800 800',
          svgMarkup: visualCode.svgMarkup,
          animateStroke: true,
        },
      });

      // Tailwind HUD com Componente Semântico Denso
      clips.push({
        id: `clip-dom-${idx + 1}`,
        trackId: 'track-hud-dom',
        sceneId,
        name: `HUD C${idx + 1}: ${sc.title.slice(0, 14)}`,
        kind: 'tailwind-dom',
        startSec: Number((startSec + 0.15).toFixed(2)),
        durationSec: Number((durationSec - 0.2).toFixed(2)),
        zIndex: 20,
        opacity: 1,
        transform: { x: 0, y: 0, scale: 1, rotation: 0 },
        keyframes: {
          from: { y: 65, scale: 0.88, opacity: 0 },
          to: { y: 0, scale: 1, opacity: 1, duration: 0.58, ease: 'back.out(1.5)' },
          exit: { y: -35, scale: 0.94, opacity: 0, duration: 0.32, ease: 'power2.in' },
        },
        codePayload: {
          tailwindHtml: visualCode.tailwindHtml,
        },
      });
    });

    const project: GenerativeMotionProject = {
      id: `proj_${Date.now()}`,
      title: prompt.slice(0, 48),
      prompt,
      aspectRatio,
      styleId: styleDef.id,
      lockedConfig: true,
      fps: 60,
      totalDurationSec: totalVideoDuration,
      voiceId,
      ambientMusicId: 'cinematic_tension',
      ambientVolume: 0.14,
      primaryBrandColor: paletteDef.primaryColor,
      secondaryBrandColor: paletteDef.secondaryColor,
      scenes: scenesSummary,
      tracks,
      clips,
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json({
      project,
      fullNarrationText: narrativePlan.fullNarrationText,
      totalScenes: scenesCount,
    });
  } catch (error: any) {
    console.error('Erro na geração modular de componentes:', error);
    return NextResponse.json(
      { error: error?.message || 'Falha ao orquestrar componentes visuais ricos.' },
      { status: 500 }
    );
  }
}
