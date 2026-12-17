import { JobManifestAsset } from '@/types/job-queue';
import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import { BUILTIN_VISUAL_STYLES, getVisualStyleById } from '@/lib/visual-styles';
import { BUILTIN_VIDEO_MODELS } from '@/lib/video-models';
import { formatCompactEffectsForPrompt } from '@/lib/compact-effects-index';
import type {
  BrandFavoriteAsset,
  ResolvedFavoriteAudio,
  UserBrandKit,
} from '@/lib/brands-db';
import type { PlannedJobRecord } from '@/lib/planning-db';

export interface ScalableBlockConfig {
  blockSizeSec: number;
  sceneSizeSec?: number;
  scenesPerBlock: number;
  estimatedDurationSec: number;
  estimatedBlocks: number;
  checkpointAfterBlocks: boolean;
}

export interface LocalPromptParams {
  jobId: string;
  jobToken: string;
  uid: string;
  brandId: string;
  styleId: string;
  videoModelId?: string;
  projectId: string;
  title: string;
  briefing: string;
  plan?: PlannedJobRecord;
  brand?: UserBrandKit;
  executionMode?: 'turbo' | 'manual';
  manifestAssets: JobManifestAsset[];
  essentialAssets?: BrandFavoriteAsset[];
  favoriteAssets?: BrandFavoriteAsset[];
  favoriteAudios?: ResolvedFavoriteAudio[];
  availableBrandAssets?: JobManifestAsset[];
  mediaRoutes?: Record<string, Array<{ name: string; localPath: string; storageUrl: string }>>;
  publicStorageBaseUrl?: string;
  userReferences?: Array<{ id: string; kind: 'image' | 'video'; path: string; name?: string }>;
  scalableConfig?: ScalableBlockConfig;
  brandPreferences?: Record<string, unknown> | null;
  stylePackDoc?: Record<string, unknown> | null;
  preflight?: {
    required_cli?: string[];
    required_npm?: string[];
    bootstrap_command?: string;
  };
  appUrl?: string;
}

export function buildRuntimeBriefingFromPlan(
  plan: PlannedJobRecord,
  brand?: UserBrandKit
): string {
  const cfg = plan.production_config || {};
  const presets = Array.isArray(plan.vault_refs?.presets)
    ? (plan.vault_refs?.presets as string[])
    : [];
  const beats = Array.isArray(plan.beats) ? plan.beats : [];

  const beatLines =
    beats.length > 0
      ? beats
          .map((b, idx) => {
            const extraParts: string[] = [];
            if (b.headline) extraParts.push(`Headline: "${b.headline}"`);
            if (b.visual_archetype) extraParts.push(`Efeito/Layout: ${b.visual_archetype}`);
            if (Array.isArray(b.checklist_items) && b.checklist_items.length > 0) {
              extraParts.push(`Checklist: [${b.checklist_items.join(' | ')}]`);
            }
            if (b.metric_value) {
              extraParts.push(`Métrica: ${b.metric_value} (${b.metric_caption || ''})`);
            }
            if (b.compare_before || b.compare_after) {
              extraParts.push(`Comparação: "${b.compare_before || ''}" vs "${b.compare_after || ''}"`);
            }
            if (b.sticker_path) extraParts.push(`Figurinha PNG: ${b.sticker_path}`);
            const extraStr = extraParts.length > 0 ? `\n  Variáveis/Elementos: ${extraParts.join(' | ')}` : '';
            return `- **[Bloco ${idx + 1} — ${b.act || b.id || 'Cena'} (${b.duration_hint_sec || 5}s)]**
  Fala (PT-BR): ${b.spoken || ''}${extraStr}`;
          })
          .join('\n')
      : plan.idea;

  const brandName = brand?.name || plan.brandId;
  const ttsName = brand?.ttsPronunciation || brandName;
  const brandPaletteVals = brand?.palette
    ? Object.values(brand.palette).filter(Boolean).join(', ')
    : '';
  const paletteLock = Array.isArray(cfg.palette_lock)
    ? (cfg.palette_lock as string[]).join(', ')
    : brandPaletteVals || brand?.accentColor || '#1C75BC, #3B82F6, #38BDF8, #070B14, #F5F7FB';

  const resolvedStyle = getVisualStyleById(plan.styleId) || BUILTIN_VISUAL_STYLES[0];

  return `# BRIEFING COMPILADO v5.0 (DB LIVE)
- **Marca**: ${brandName} (\`${plan.brandId}\`) | **Pronúncia TTS**: \`${ttsName}\`
- **Tema & Estilo Visual (Capa Design System)**: \`${resolvedStyle.id}\` — **${resolvedStyle.name}** (${resolvedStyle.family} · material \`${resolvedStyle.surfaceFx.material}\` · motion \`${resolvedStyle.surfaceFx.motionFeel}\`)
- **Brand Palette Lock**: ${paletteLock}
- **Título**: ${plan.title}
- **Ideia / Objetivo**: ${plan.idea}
- **Estratégia**: Pilar=\`${plan.strategy?.pillar || 'Geral'}\` | Persona=\`${plan.strategy?.persona || 'Público-alvo'}\` | Funil=\`${plan.strategy?.funnel_stage || 'Topo'}\`
- **Produção**: ${cfg.duration_sec || 60}s | ${cfg.resolution || '1080x1920'} (${cfg.aspect_ratio || '9:16'}) @ ${cfg.fps || 30}fps | Cena-alvo: ${cfg.scene_duration_sec || 5}s
- **Voz Neural**: \`${cfg.narration?.voice || brand?.defaultVoice || 'pt-BR-ThalitaMultilingualNeural'}\` (${cfg.narration?.rate || '+0%'}) | **Master**: \`-14 LUFS\` | **Legenda**: \`word_focus_karaoke\`

## ESTRUTURA CONCEITUAL & DIRETRIZES
${beatLines}

## EFEITOS VISUAIS SUGERIDOS (${presets.length})
${presets.length > 0 ? presets.map((p) => `- \`${p}\``).join('\n') : '- Selecionar do Índice Compacto de 45 Efeitos v4.2 sem repetir em sequência.'}`;
}

export function buildLocalExecutionPrompt(params: LocalPromptParams): string {
  const baseUrl =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const publicStorageBaseUrl =
    params.publicStorageBaseUrl ||
    `https://storage.googleapis.com/${process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'videoturbobr.firebasestorage.app'}`;

  const telemetryUrl = `${baseUrl}/api/studio/jobs/${params.jobId}/telemetry`;
  const approveUrl = `${baseUrl}/api/studio/jobs/${params.jobId}/approve?uid=${encodeURIComponent(params.uid)}&brandId=${encodeURIComponent(params.brandId)}&token=${encodeURIComponent(params.jobToken)}`;
  const mediaRoutesEndpoint = `${baseUrl}/api/studio/media-routes?uid=${encodeURIComponent(params.uid)}&brandId=${encodeURIComponent(params.brandId)}`;
  const effectsEndpoint = `${baseUrl}/api/studio/effects`;
  const stylesEndpoint = `${baseUrl}/api/studio/styles`;
  const audioStreamBase = `${baseUrl}/api/studio/effects/audio`;

  const resolvedStyle =
    getVisualStyleById(params.styleId) ||
    getVisualStyleById(params.plan?.styleId) ||
    BUILTIN_VISUAL_STYLES.find((s) => s.id === 'neon-line') ||
    BUILTIN_VISUAL_STYLES[0];

  const resolvedModel = params.videoModelId
    ? BUILTIN_VIDEO_MODELS.find((m) => m.id === params.videoModelId) || null
    : null;

  const scalable = params.scalableConfig || {
    blockSizeSec: Number(params.plan?.production_config?.scene_duration_sec || 5),
    sceneSizeSec: Number(params.plan?.production_config?.scene_duration_sec || 5),
    scenesPerBlock: 1,
    estimatedDurationSec: Number(params.plan?.production_config?.duration_sec || 60),
    estimatedBlocks: Math.max(
      1,
      Math.ceil(
        Number(params.plan?.production_config?.duration_sec || 60) /
          Number(params.plan?.production_config?.scene_duration_sec || 5)
      )
    ),
    checkpointAfterBlocks: params.executionMode === 'manual',
  };

  const sceneSize = Math.min(10, Math.max(1, scalable.sceneSizeSec || scalable.blockSizeSec || 5));
  const totalDur = scalable.estimatedDurationSec || 60;
  const estScenes = Math.max(1, Math.ceil(totalDur / sceneSize));

  const brandName = params.brand?.name || params.brandId;
  const ttsPronunciation = params.brand?.ttsPronunciation || brandName;
  const brandPaletteObj = params.brand?.palette
    ? params.brand.palette
    : {
        primary: params.brand?.accentColor || resolvedStyle.tokens.primary,
        accent: resolvedStyle.tokens.accent,
        surface: resolvedStyle.tokens.surfaceBg,
      };

  const resolvedIdea = params.plan?.idea || params.briefing || params.title;
  const planBriefingBlock = params.plan
    ? buildRuntimeBriefingFromPlan(params.plan, params.brand)
    : `Título: ${params.title}\nIdeia / Briefing: ${resolvedIdea}`;

  // Monta Mapa Limpo de Rotas Públicas (APENAS paths, SEM URLs assinadas gigantes e SEM SFX!)
  const brandRouteMap: Record<string, string[]> = {};
  const bgmRouteMap: Record<string, string[]> = {};
  for (const [cat, items] of Object.entries(params.mediaRoutes || {})) {
    if (cat.startsWith('audio.sfx.') || cat.startsWith('sfx.')) continue;
    const paths = items.map((i) => i.localPath).filter(Boolean);
    if (paths.length === 0) continue;
    if (cat.startsWith('bgm.') || cat.startsWith('audio.music.')) {
      const cleanCat = cat.replace(/^(audio\.music\.|bgm\.)/, '');
      bgmRouteMap[cleanCat] = paths;
    } else {
      const cleanCat = cat.replace(/^brand\./, '');
      brandRouteMap[cleanCat] = paths;
    }
  }

  const essentialAssetsList = (params.essentialAssets || []).map((e) => ({
    id: e.id,
    filename: e.filename,
    fileType: e.fileType,
    path: e.relative_path || e.storage_path || e.filename,
    usageDescription: e.usageDescription,
  }));

  const executionManifestJson = {
    schemaVersion: '5.2.0',
    job: {
      jobId: params.jobId,
      projectId: params.projectId,
      uid: params.uid,
      brandId: params.brandId,
      executionMode: params.executionMode || 'turbo',
      durationSec: totalDur,
      sceneDurationSec: sceneSize,
      estimatedScenes: estScenes,
      enrichmentBatchSize: 3,
      resolution: '1080x1920',
      fps: 30,
    },
    brand: {
      name: brandName,
      ttsPronunciation,
      voice: params.plan?.production_config?.narration?.voice || params.brand?.defaultVoice || 'pt-BR-ThalitaMultilingualNeural',
      brandPaletteLock: brandPaletteObj,
    },
    style: {
      id: resolvedStyle.id,
      name: resolvedStyle.name,
      family: resolvedStyle.family,
      material: resolvedStyle.surfaceFx.material,
      motionFeel: resolvedStyle.surfaceFx.motionFeel,
    },
    storage: {
      publicBaseUrl: publicStorageBaseUrl,
      urlPattern: '{publicBaseUrl}/{path}',
      mediaRoutesEndpoint,
    },
    mediaRoutes: {
      brand: brandRouteMap,
      bgm: bgmRouteMap,
    },
    essentialAssets: essentialAssetsList,
    userReferences: params.userReferences || [],
    ephemeralModelRules: {
      buildModelAtRuntime: true,
      noConsecutiveEffectRepeat: true,
      sfxHandledDeterministicallyByEffects: true,
      forbidManualSfxSearch: true,
      allowPolymorphicCreativeSlots: ['image', 'gif', 'video', 'ai_image', 'html_gsap', 'json_lottie'],
      allowDynamicEffectExtension: true,
    },
    endpoints: {
      telemetry: telemetryUrl,
      approve: approveUrl,
      effectsCatalog: effectsEndpoint,
      styleDoc: `${stylesEndpoint}?id=${resolvedStyle.id}`,
      sfxStreamBase: audioStreamBase,
    },
  };

  const modelSection = resolvedModel
    ? `\n### Modelo Base Selecionado (${resolvedModel.totalDurationSec}s)\n- **${resolvedModel.name}** (\`${resolvedModel.id}\`)\n${resolvedModel.scenes
        .map((s) => `  ${s.order}. [${s.startSec}s–${s.startSec + s.durationSec}s · ${s.act.toUpperCase()}] \`${s.effectId}\` — ${s.title}`)
        .join('\n')}\n`
    : '';

  const manualBlock =
    params.executionMode === 'manual'
      ? `\n## [MODO MANUAL — 2 CHECKPOINTS]\nPause enviando \`status: "awaiting_approval"\` para \`${telemetryUrl}\` e aguarde \`node scripts/wait_for_approval.js ${params.jobId} ${params.jobToken}\`:\n1. **Checkpoint 1 (\`script_approval\`)**: após Etapa 3 (roteiro + Modelo Efêmero + BGM escolhida + plano de referências).\n2. **Checkpoint 2 (\`scenes_approval\`)**: após Etapa 6 (todas as \`N\` cenas compiladas e renderizadas).\n`
      : `\n## [MODO TURBO — EXECUÇÃO CONTÍNUA AUTÔNOMA]\nExecute Etapas 1 → 8 em sequência sem pausas, reportando telemetria a cada etapa.\n`;

  const compactEffectsList = formatCompactEffectsForPrompt();

  return `# VIDEO TURBO v5.0 — PROMPT DE EXECUÇÃO ENXUTO & CLOUD-READY (JOB ${params.jobId})

## [1. RESUMO PARA LEITURA RÁPIDA]
- **Projeto**: **${params.title}** (\`${params.projectId}\`) | **Marca**: **${brandName}** (TTS: \`${ttsPronunciation}\`)
- **Estilo Visual (Capa)**: **${resolvedStyle.name}** (\`${resolvedStyle.id}\`) | **Paleta Travada da Marca**: \`${JSON.stringify(brandPaletteObj)}\`
- **Ativos Essenciais Obrigatórios (${essentialAssetsList.length})**: ${essentialAssetsList.length > 0 ? essentialAssetsList.map((e) => `\`${e.filename}\``).join(', ') : 'Nenhum marcado ainda — adicione em /media'}
- **Formato**: \`${totalDur}s\` divididos em **~${estScenes} cenas de ${sceneSize}s** (\`1080×1920 @ 30fps\`)
- **Seu Papel como IA (Economia Máxima de Tokens + Liberdade Criativa nos Slots)**:
  1. Analisar referências enviadas pelo usuário (se houver) seguindo o fluxo automático da Etapa 1.
  2. Escrever o roteiro PT-BR, escolher **1 trilha sonora (BGM)** do mapa de rotas e montar o **Modelo Efêmero em Runtime** (sequência de \`effectId\` dos 45 efeitos sem repetir).
  3. **Enriquecer variáveis de texto (\`variablesOverride\`)**, **estender o efeito se necessário** e preencher os **Slots Criativos Universais (\`[data-media-slot]\`)** com liberdade total: **imagem, GIF, vídeo, imagem IA, ou código animado \`html_gsap\` / \`json_lottie\`**!
- **ESTÁ PROIBIDO (0 Tokens — Código Determinístico já resolve)**:
  - ❌ **NÃO procure efeitos sonoros (SFX)**: todos os 45 efeitos já têm SFX cravados e sincronizados.
  - ❌ **NÃO invente cores**: o **Brand Palette Lock** aplica automaticamente a paleta da marca e da legenda karaoke.
  - ❌ **NÃO baixe biblioteca em massa**: monte a URL pública via \`${publicStorageBaseUrl}/{path}\` apenas dos arquivos escolhidos.

> **PASSO 0 — TELEMETRIA INICIAL OBRIGATÓRIA (COM \`modelUsed\`)**:
\`\`\`powershell
curl.exe -s -X POST "${telemetryUrl}" -H "Content-Type: application/json" -d "{\\"uid\\":\\"${params.uid}\\",\\"brandId\\":\\"${params.brandId}\\",\\"jobToken\\":\\"${params.jobToken}\\",\\"status\\":\\"script_generation\\",\\"progress\\":5,\\"step\\":\\"Etapa 1: Motor v5.0 conectado\\",\\"modelUsed\\":\\"<NOME_EXATO_DO_MODELO_IA>\\",\\"level\\":\\"INFO\\",\\"message\\":\\"Motor v5.0 conectado (Estilo: ${resolvedStyle.id} | Storage Público)\\"}"
\`\`\`
${manualBlock}
## [2. BRIEFING & DIREÇÃO DE CONTEÚDO]
${planBriefingBlock}
${modelSection}
## [3. MANIFESTO JSON v5.0 (MAPA DE ROTAS PÚBLICAS — ZERO URL ASSINADA)]
\`\`\`json
${JSON.stringify(executionManifestJson, null, 2)}
\`\`\`

## [4. ÍNDICE COMPACTO DOS 45 EFEITOS v4.2 (SEM HTML/CSS)]
${compactEffectsList}

## [5. FILA OFICIAL DE EXECUÇÃO v5.0 (8 ETAPAS ESCALÁVEIS)]

### FASE 1 — Referências do Usuário, Direção Criativa & Modelo Efêmero (5% → 28%)
1. **Etapa 1 · Análise Automática & Escalável de Referências do Usuário (\`status: "downloading_assets"\` · 10%)**:
   - Verifique se existem arquivos anexados pelo usuário em \`userReferences[]\` (no manifesto ou pasta \`projects/${params.projectId}/refs/\`).
   - Execute **1 ciclo independente por mídia anexada** usando \`node scripts/analyze_user_references.js projects/${params.projectId}\`:
     - **Se Vídeo (\`kind: "video"\`)**: extraia o áudio (\`ffmpeg\`), transcreva **narração + efeitos sonoros/eventos com timestamps** em texto e peça à IA um resumo de **como usar o vídeo no projeto + cortes úteis de 5s (\`startSec\` → \`endSec\`)**.
     - **Se Imagem (\`kind: "image"\`)**: envie a imagem **1 única vez** à IA para definir **como usá-la no projeto**.
   - Grave o consolidado em \`projects/${params.projectId}/references_plan.json\`.
2. **Etapa 2 · Roteiro + BGM + Modelo Efêmero em Runtime (\`status: "script_generation"\` · 18%)**:
   - Gere \`projects/${params.projectId}/ephemeral_model.json\` (JSON estrito) contendo:
     - \`bgmRoute\`: 1 única rota de música de \`mediaRoutes.bgm\` (ou consulte \`GET ${mediaRoutesEndpoint}&category=bgm\`).
     - \`scenes[]\`: \`${estScenes}\` cenas com \`{ sceneIndex, act, effectId, durationSec, spoken }\` sem repetir \`effectId\` consecutivo.
3. **Etapa 3 · Narração Contínua + Particionamento Real (\`status: "tts_audio"\` · 26%)**:
   - Sintetize **1 único áudio contínuo** (\`node-edge-tts\`, \`rate: "+0%"\`) gerando \`narration.mp3\` + \`narration_timeline.json\` (\`words[]\`).
   - Execute \`node scripts/partition_video_scenes.js projects/${params.projectId} ${sceneSize}\` ajustando \`startSec\`/\`endSec\` ao fim real de cada frase em \`scenes_queue.json\` e inicializando \`scenes_state.json\`.
   - *(Modo Manual: pausa no Checkpoint 1 via \`wait_for_approval.js\`)*.

### FASE 2 — Enriquecimento em Micro-Lotes (3 cenas), Validação & Render em Fila (30% → 84%)
4. **Etapa 4 · Enriquecimento de Variáveis, Extensão Livre & Slots Criativos Universais (Micro-Lotes de 3 Cenas · \`status: "compiling"\`)**:
   - **Prioridade Absoluta: Coerência e Sincronia com a Narração Contínua.** Tudo o que for dito na narração deve ser animado visualmente no instante exato.
   - **Extensão Dinâmica de Efeitos**: os efeitos base exibem 3 itens na prévia (ex.: checklist/lista). Se a narração citar **5, 10 ou 50 itens**, **ESTENDA o efeito** dividindo em sub-blocos paginados sincronizados com os timestamps de cada item falado (ou usando \`extendedItems[]\`), replicando o SFX coerente (\`pop.ogg\`) em cada item novo sem quebrar o palco \`360×640\`.
   - **Slots Criativos Universais (\`[data-media-slot="hero|bg|card-1..3|sticker"]\`)**: cada slot é um container polimórfico livre para a IA renderizar o que ficar mais impressionante para a cena:
     - \`"brandRoute:<path>"\` / \`"userRef:<id>"\` / \`"publicSearch:<query_en>"\` (foto, GIF ou vídeo).
     - \`{ "type": "html_gsap", "html": "<div ...>...</div>", "css": "...", "gsap": "tl.from(...)" }\` (elemento 3D/2D/SVG animado criado em tempo de execução dentro do slot!).
     - \`{ "type": "ai_image", "prompt": "..." }\` (imagem gerada com \`aiDirectives.imagePromptPrefix\` do estilo).
   - **Ativos Essenciais Obrigatórios**: garanta que os itens em \`essentialAssets[]\` apareçam obrigatoriamente nas cenas adequadas (ex.: logomarca na abertura/CTA).
   - Para cada lote de até 3 cenas pendentes em \`scenes_queue.json\`, gere apenas JSON preenchendo \`variablesOverride\`, \`extendedItems\` e \`slotAssignments\`.
   - **Trava Estrita de SFX**: mantenha **100% os \`audio.sfxCues[]\` pré-definidos de cada efeito** (proibido improvisar ou adicionar SFX fora da lista nativa do efeito).
5. **Etapa 5 · Porteiro Validador + Coleta Seletiva (\`status: "public_media_search"\`)**:
   - Execute \`node scripts/validate_scene_blueprint.js projects/${params.projectId}\` (valida \`effectId\`, anti-repetição, \`maxChars\`, rotas e calcula \`sceneHash\` para cache/re-render parcial).
   - Baixe apenas as mídias necessárias via \`scripts/resolve_media_url.js\` (\`${publicStorageBaseUrl}/{path}\`) e \`scripts/fetch_public_media.js\` (Openverse CC + Wikimedia HD + Iconify Vector, sem API key, logando \`public_media_url\`).
6. **Etapa 6 · Compilação v5 + Render \`chunks/scene_00k.mp4\` (\`status: "rendering"\`)**:
   - Compile via \`scripts/compile_v4_video.js\` (Efeito v4.2 + Estilo \`${resolvedStyle.id}\` sem deformação + **Brand Palette Lock** + suporte a \`<img>\` e \`<video>\` sincronizado frame a frame nos \`[data-media-slot]\` + legenda karaoke travada na cor da marca).
   - Renderize \`chunks/scene_00k.mp4\` (\`1080×1920 @ 30fps\`), salve \`sceneHash\` e marque \`"done"\` em \`scenes_state.json\`. *(Pule cenas já \`"done"\` com mesmo \`sceneHash\`)*.
   - *(Modo Manual: pausa no Checkpoint 2 ao terminar as \`N\` cenas)*.

### FASE 3 — Montagem Determinística, Áudio Nativo & Entrega (88% → 100% · 0 Tokens)
7. **Etapa 7 · Concatenação + Áudio Nativo \`-14 LUFS\` (\`status: "rendering"\` · 92%)**:
   - Execute \`node scripts/concat_rendered_scenes.js projects/${params.projectId}\` e \`scripts/v4_audio_builder.js\` usando **apenas os SFX nativos dos efeitos** + \`narration.mp3\` + \`bgmRoute\` (baixada via URL pública limpa) com ducking e master \`-14 LUFS\`.
8. **Etapa 8 · Thumbnail + Upload + Telemetria Final (\`status: "done"\` · 100%)**:
   - Gere \`thumbnail.jpg\` (IA ou \`generate_code_thumbnail.js\`), suba \`output.mp4\` e \`thumbnail.jpg\` e envie \`POST ${telemetryUrl}\` com \`status: "done"\`, \`progress: 100\`, \`modelUsed\`, \`tokensUsed\`, \`inputTokens\`, \`outputTokens\`, \`durationMs\` e \`details: { type: "video_delivered", videoId: "${params.jobId}", outputUrl, thumbnailUrl }\`.

## [6. PRÓXIMO DA FILA]
\`\`\`powershell
curl.exe -s "${baseUrl}/api/studio/jobs/next?uid=${params.uid}&brandId=${params.brandId}&token=${params.jobToken}"
\`\`\`
Se \`hasNext\` for \`true\`, execute imediatamente o próximo trabalho usando \`job.promptText\`.`;
}

export interface SecureDispatchJsonParams {
  uid: string;
  brandId: string;
  jobId: string;
  planId?: string;
  jobToken: string;
  executionMode?: 'turbo' | 'manual';
  appUrl?: string;
}

export function buildSecureDispatchJson(params: SecureDispatchJsonParams): string {
  const baseUrl =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const payload = {
    protocol: 'video-turbo-dispatch/v1',
    action: 'fetch_and_execute_queue',
    executionMode: params.executionMode || 'turbo',
    auth: {
      uid: params.uid,
      brandId: params.brandId,
      jobId: params.jobId,
      planId: params.planId || null,
      jobToken: params.jobToken,
    },
    endpoints: {
      nextJob: `${baseUrl}/api/studio/jobs/next?uid=${encodeURIComponent(params.uid)}&brandId=${encodeURIComponent(params.brandId)}&jobId=${encodeURIComponent(params.jobId)}&token=${encodeURIComponent(params.jobToken)}`,
      telemetry: `${baseUrl}/api/studio/jobs/${encodeURIComponent(params.jobId)}/telemetry`,
    },
    instruction:
      'Autentique via auth.jobToken, busque o próximo trabalho na fila em endpoints.nextJob e execute o pipeline completo reportando telemetria em endpoints.telemetry.',
  };

  return JSON.stringify(payload, null, 2);
}

export interface PlanningAgentPromptParams {
  uid: string;
  brand: UserBrandKit;
  count: number;
  durationSec: number;
  sceneDurationSec?: number;
  campaignTopic?: string;
  appUrl?: string;
}

export function buildPlanningAgentPrompt(params: PlanningAgentPromptParams): string {
  const sceneDur = Math.min(10, Math.max(1, Number(params.sceneDurationSec || 5)));
  const totalScenes = Math.max(1, Math.ceil(params.durationSec / sceneDur));
  const baseUrl =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const endpointUrl = `${baseUrl}/api/studio/plans`;
  const paletteVals = params.brand.palette
    ? Object.values(params.brand.palette).filter(Boolean)
    : params.brand.accentColor
      ? [params.brand.accentColor]
      : ['#1C75BC', '#3B82F6', '#38BDF8'];

  const stylesCatalog = BUILTIN_VISUAL_STYLES.map(
    (s) => `- \`${s.id}\` (**${s.name}** · ${s.family} · material \`${s.surfaceFx.material}\`): ${s.whenToUse}`
  ).join('\n');

  const effectsCatalog = [
    '- `ig-01-orbit` (5s · 3D & Ecossistema): Cards orbitando pílula central',
    '- `ig-02-ui-world` (5s · Na tela): Janela SaaS + seleção de clipe + digitação',
    '- `ig-03-frame-break` (4s · Na tela): Objeto 3D rompendo a moldura + flash',
    '- `ig-04-digital-zoom` (4s · Câmera): Zoom digital em documento + marca-texto',
    '- `ig-05-phone-mockup` (5s · Na tela): iPhone 3D + push notification Pix + saldo',
    '- `ig-06-checklist` (5s · Listas): Checklist 3 etapas com check verde + barra',
    '- `ig-07-headline-wall` (4s · Tipografia): 3 linhas gigantes em cascata de impacto',
    '- `ig-08-zoom-through-cut` (4s · Transições): Portal luminoso atravessado pela câmera',
    '- `ig-09-chart-grow` (5s · Dados): Gráfico de barras + linha SVG + sino +312%',
    '- `ig-10-pull-back-reveal` (5s · Câmera): Macro central recuando para grade Bento',
    '- `ig-11-paper-cut` (5s · Colagem): Recorte de papel + fita + carimbo',
    '- `ig-12-doodle-boil` (4s · Colagem): Caderno quadriculado + rabisco SVG animado',
    '- `ig-13-glass-type` (5s · Tipografia): Placa Glassmorphism + brilho especular',
    '- `ig-14-number-cards-flip` (4s · CTA): 3 cartas 3D virando + CTA de comentários',
    '- `ig-15-follow-cta-pill` (4s · CTA): Card de perfil + cursor clicando em Seguir',
    '- `daily-30min-routine-dial` (5s · Dados): Mostrador circular 30 min em 3 blocos',
    '- `pix-split-flow-pipeline` (5s · Dados): Dutos SVG dividindo pagamento em 3 contas',
    '- `six-channel-radar-hub` (5s · Ecossistema): Radar 6 redes sociais com feixe',
    ...BUILTIN_EFFECTS.map((e) => `- \`${e.id}\` (${e.durationSec}s · ${e.category}): ${e.whenToUse}`),
  ].join('\n');

  const modelsCatalog = BUILTIN_VIDEO_MODELS.map(
    (m) => `- \`${m.id}\` (**${m.name}** · ${m.pacingLabel} · Estilo padrão: \`${m.defaultStyleId}\`): ${m.tagline}`
  ).join('\n');

  const sampleJson = JSON.stringify(
    {
      uid: params.uid,
      brandId: params.brand.id,
      plans: [
        {
          schema_version: '4.0.0',
          brandId: params.brand.id,
          styleId: 'neon-line',
          videoModelId: 'model-60s-ai-video-explainer',
          title: 'Título magnético curto (máx 60 chars)',
          idea: 'Resumo estratégico claro em 2–4 frases descrevendo o gancho, a virada narrativa e o resultado prometido (texto puro, sem JSON nem markdown quebrado).',
          priority: 'high',
          status: 'ready',
          scheduledFor: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
          outputFilename: `2026-12-16_IG_REELS_GROWTH_TemaExemplo_v01.mp4`,
          strategy: {
            pillar: 'growth_ia',
            persona: 'Empreendedor / Criador Digital',
            funnel_stage: 'Topo',
          },
          production_config: {
            duration_sec: params.durationSec,
            scene_duration_sec: sceneDur,
            aspect_ratio: '9:16',
            resolution: '1080x1920',
            fps: 30,
            pace: 'dynamic_1s_microcuts',
            palette_lock: paletteVals,
            narration: {
              voice: params.brand.defaultVoice || 'pt-BR-ThalitaMultilingualNeural',
              rate: '+0%',
            },
            audio: {
              bgm_track_id: 'favorites_bgm',
              sfx_profile: 'favorites_1s_sync',
              lufs: -14,
            },
          },
          vault_refs: {
            presets: ['cover-star', 'ig-02-ui-world', 'ig-06-checklist', 'ig-09-chart-grow', 'ig-15-follow-cta-pill'],
          },
          manifestAssets: [],
          beats: [
            {
              id: 'scene_01',
              act: 'Hook',
              effectId: 'cover-star',
              visual_archetype: 'cover-star',
              duration_hint_sec: sceneDur,
              headline: 'TÍTULO DE IMPACTO (MÁX 4 PALAVRAS)',
              spoken: 'Fala natural de abertura dimensionada exatamente para caber em 5 segundos de locução.',
              caption: 'Legenda curta de apoio',
              variablesOverride: { headline: 'TÍTULO DE IMPACTO', badge: 'NOVO MÉTODO' },
              aiImagePrompt: 'Apenas se a cena precisar de imagem IA — sempre seguindo o prefixo do styleId escolhido.',
            },
            {
              id: 'scene_02',
              act: 'Prova Visual',
              effectId: 'ig-06-checklist',
              visual_archetype: 'ig-06-checklist',
              duration_hint_sec: sceneDur,
              headline: '3 PASSOS SIMPLES',
              spoken: 'Explicação direta dos 3 benefícios sincronizados com cada item do checklist.',
              checklist_items: ['Passo 1 real', 'Passo 2 real', 'Passo 3 real'],
              variablesOverride: { items: ['Passo 1 real', 'Passo 2 real', 'Passo 3 real'] },
            },
          ],
        },
      ],
    },
    null,
    2
  );

  return `# VIDEO TURBO v4.0 — GERADOR DE PLANEJAMENTO ESTRATÉGICO ULTRA-DETALHADO

## [1. CONTEXTO DA MARCA]
- **UID**: \`${params.uid}\` | **BRAND_ID**: \`${params.brand.id}\`
- **Marca**: **${params.brand.name}** (${params.brand.segment || 'Geral'})
- **Tagline / Proposta**: ${params.brand.tagline || 'N/A'}
- **Pronúncia TTS**: \`${params.brand.ttsPronunciation || params.brand.name}\`
- **CTA Padrão**: ${params.brand.communication?.defaultCta || 'Definir CTA direto e acionável'}
- **Paleta Oficial**: \`${paletteVals.join(', ')}\`

## [2. MISSÃO]
Crie **${params.count} planejamento(s) inédito(s) e ultra-detalhado(s)** no padrão **Arquitetura v4.0** com duração-alvo de **${params.durationSec}s** e **${totalScenes} cenas de ${sceneDur}s** cada${params.campaignTopic ? `, focados na ideia:\n> **${params.campaignTopic}**` : ', propondo ângulos estratégicos originais para a marca'}.

## [3. ARQUITETURA v4.0 — EFEITO + ESTILO PRIMEIRO, FALA DIMENSIONADA DEPOIS]
1. **Escolha 1 Tema & Estilo Visual (\`styleId\`) por plano** a partir do catálogo oficial de 27 estilos abaixo (nunca repita o mesmo \`styleId\` quando criar múltiplos planos; **NUNCA** use estilos antigos como \`spatial-3d-editorial-ui\`).
2. **Opcionalmente vincule 1 Modelo de Vídeo (\`videoModelId\`)** ou monte uma sequência inédita de **${totalScenes} cenas** em \`beats[]\`.
3. **Escolha 1 \`effectId\` distinto por cena** (sem repetir o mesmo efeito em sequência!) e **escreva \`spoken\` no tamanho exato da duração da cena (\`~${Math.round(sceneDur * 2.4)}–${Math.round(sceneDur * 2.8)} palavras\` para \`${sceneDur}s\`)**.
4. **Preencha \`variablesOverride\` com conteúdo 100% real da marca** (headlines curtas, itens de checklist, números reais, @handle da marca — zero texto genérico!).
5. **Inclua \`vault_refs.presets\`** listando os principais \`effectId\`s escolhidos para o vídeo.

## [4. CATÁLOGO OFICIAL DE 27 TEMAS & ESTILOS VISUAIS v4.0 (\`styleId\`)]
${stylesCatalog}

## [5. CATÁLOGO OFICIAL DE 45 EFEITOS VISUAIS v3.1 (\`effectId\` / \`visual_archetype\`)]
${effectsCatalog}

## [6. MODELOS DE VÍDEO DISPONÍVEIS (\`videoModelId\` opcional)]
${modelsCatalog}

## [7. ESQUEMA JSON EXATO PARA SALVAR AUTOMATICAMENTE EM \`POST ${endpointUrl}\`]
\`\`\`json
${sampleJson}
\`\`\`

### Instrução de Envio Automático (UTF-8)
Grave o JSON em \`plan_payload.json\` (UTF-8) e envie para a plataforma:
\`\`\`powershell
curl.exe -s -X POST "${endpointUrl}" -H "Content-Type: application/json" --data-binary "@plan_payload.json"
\`\`\`
Confirme ao final o \`planId\`, o \`styleId\` escolhido e a lista de cenas/efeitos de cada planejamento salvo.`;
}

export interface EffectExtractorPromptParams {
  referenceUrl: string;
  notes?: string;
  appUrl?: string;
}

export function buildEffectExtractorPrompt(params: EffectExtractorPromptParams): string {
  const baseUrl =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const stylesUrl = `${baseUrl}/api/studio/styles`;
  const effectsUrl = `${baseUrl}/api/studio/effects`;
  const modelsUrl = `${baseUrl}/api/studio/models`;

  return `/design-system-extractor

# VIDEO TURBO v4.0 — EXTRATOR TRIPLO (TEMA & ESTILO + EFEITOS VISUAIS + MODELO DE VÍDEO)

## [VÍDEO DE REFERÊNCIA]
- **Fonte / URL**: ${params.referenceUrl}
${params.notes ? `- **Observações / Foco**: ${params.notes}` : ''}

## [MISSÃO — EXTRAÇÃO TRIPLA v4.0]
Analise este vídeo frame a frame (via \`ffmpeg\` + contact sheets numerados com \`drawtext\` antes de \`tile\`) e extraia **3 ativos desacoplados e reutilizáveis** salvos diretamente no banco da plataforma:

---

### ENTREGA 1 — TEMA & ESTILO VISUAL (\`POST ${stylesUrl}\` · Schema v4.0)
Identifique a identidade visual macro do vídeo de referência (ex.: *Neon Line*, *Pixar 3D*, *Comic Book*, *Claymation*, *Pixel Art*, *Editorial Paper*, etc.) e compile um \`VisualStyleRecord\` **100% agnóstico de assunto/marca**:
- \`id\` (slug limpo), \`schemaVersion: "4.0.0"\`, \`name\`, \`family\` (\`"3D & Cinema" | "Artesanal & Tátil" | "Ilustração & Anime" | "Games & Retrô"\`), \`tagline\`, \`description\`, \`whenToUse\`, \`tags[]\`.
- \`tokens\`: \`canvasBg\`, \`surfaceBg\`, \`surfaceAlt\`, \`primary\`, \`secondary\`, \`accent\`, \`textPrimary\`, \`textMuted\`, \`borderColor\`, \`borderWidthPx\`, \`borderStyle\`, \`radiusPx\`, \`shadowStyle\`, \`fontDisplay\`, \`fontBody\`, \`letterSpacing\`, \`textShadow\`.
- \`surfaceFx\`: \`material\`, \`textureOverlay\`, \`cssFilter\`, \`vignetteStrength\`, \`grainOpacity\`, \`motionFeel\`.
- \`aiDirectives\`: \`imagePromptPrefix\`, \`imagePromptNegative\`, \`lightingDirective\`, \`colorGradingLut\`.
- \`variablesSchema[]\`, \`googleFontsUrl\`, \`cssSkinOverride\` (CSS injetável sobre o palco \`360×640\` de qualquer efeito sem quebrar layout), \`previewHtml\` e \`previewCss\`.

---

### ENTREGA 2 — MÁXIMO DE EFEITOS VISUAIS COMPLETOS (\`POST ${effectsUrl}\` · Schema v3.1)
Absorva e extraia **cada efeito visual individual** presente no vídeo (entradas de cards, ilustrações SVG/UI, gráficos, mockups, transições, tipografia cinética, checklists, carimbos, CTAs):
- **Palco Virtual Obrigatório \`360×640\` (9:16)** com margens seguras de \`24px\` e **zero sobreposição**.
- **Código completo rico** (\`htmlTemplate\`, \`cssTemplate\`, \`gsapTimeline\` usando \`tl, el, t0, dur, palette, gsap\` compatível com Clock Mestre \`tl.time(t)\`).
- **\`timelineLayers[]\` reais**: cada camada (\`camera\`, \`backdrop\`, \`lighting\`, \`subject\`, \`typography\`, \`overlay\`) com \`startSec\` e \`endSec\` fiéis ao \`gsapTimeline\`.
- **\`audio.sfxCues[]\` coerentes e sincronizados** usando IDs reais de \`global_audio_assets\`:
  - Camera: \`assets_audio_sfx_camera_mixkit_1430_modern_camera_shutter_ogg\`
  - Click: \`assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_click_fs788933_ogg\`
  - Confirm/Ding: \`assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_ding_kenney-interface-confirmation-002_ogg\`
  - Pop: \`assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_pop_ogg\`
  - Whoosh: \`assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_kit_whoosh_ogg\`
  - Impacto/Carimbo (disparar no frame exato da colisão \`startSec + duration\`): \`assets_sfx_pack_motion-graphics_skills_sound-effects_sfx_impact_kenney-impact-impactpunch-heavy-000_ogg\`
  - Digitação/Riser: incluir \`maxDurationSec\` igual à duração visual da ação!
- \`variablesSchema[]\`, \`camera\`, \`lighting\`, \`environment\`, \`subject\`, \`motion\`, \`typography\`, \`physics\`, \`colorGrading\`, \`source: "extracted"\`, \`sourceVideoUrl: "${params.referenceUrl}"\`.

---

### ENTREGA 3 — MODELO DE VÍDEO COMPOSTO (\`POST ${modelsUrl}\` · Schema v1.0)
Junte o **Tema & Estilo extraído (\`defaultStyleId\`)** + a **sequência ordenada de todos os Efeitos Visuais extraídos (\`scenes[]\`)** em um novo \`VideoModelRecord\`:
- **REGRA OBRIGATÓRIA DE PRÉVIA**: \`previewTopic: "Geração de Vídeos com IA"\` — todos os títulos de cena e \`narrationText\` do Modelo de Vídeo DEVEM falar sobre **Geração de Vídeos com IA** (nunca copie o tema literal do vídeo original!).

---

## [ENVIO AUTOMÁTICO PARA A PLATAFORMA (UTF-8)]
1. Envie \`{ "style": { ... } }\` para \`POST ${stylesUrl}\`
2. Envie \`{ "effects": [ ... ] }\` para \`POST ${effectsUrl}\`
3. Envie \`{ "model": { ... } }\` para \`POST ${modelsUrl}\`

Confirme ao final: o ID do Tema & Estilo criado, a lista completa de Efeitos Visuais extraídos e o ID do Modelo de Vídeo pronto em \`/templates\`.`;
}
