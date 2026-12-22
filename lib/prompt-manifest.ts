import { JobManifestAsset } from '@/types/job-queue';
import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import { BUILTIN_VISUAL_STYLES, getVisualStyleById } from '@/lib/visual-styles';
import { BUILTIN_VIDEO_MODELS } from '@/lib/video-models';
import { formatCompactEffectsForPrompt } from '@/lib/compact-effects-index';
import { formatCompactAnimatedTextsForPrompt } from '@/lib/animated-text';
import { formatMotionCraftPromptBlock } from '@/lib/studio-2d/motion-transitions';
import {
  formatCompactCharactersForPrompt,
  formatCompactObjectsForPrompt,
  formatCompactWorldsForPrompt,
} from '@/lib/procedural-world';
import {
  resolveBrandLogoUrl,
  type BrandFavoriteAsset,
  type ResolvedFavoriteAudio,
  type UserBrandKit,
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
            const windowLabel =
              typeof b.startSec === 'number' && typeof b.endSec === 'number'
                ? `${b.startSec}s→${b.endSec}s (${(b.endSec - b.startSec).toFixed(1)}s)`
                : `${b.duration_hint_sec || 5}s`;
            const strategyLabel =
              b.effectStrategy === 'custom_new'
                ? ' [EFEITO PERSONALIZADO NOVO]'
                : b.effectStrategy === 'extend_catalog'
                  ? ' [EFEITO ESTENDIDO]'
                  : '';

            let customBlock = '';
            const chosenOpt = Array.isArray(b.customEffectOptions)
              ? b.customEffectOptions.find((o) => o.id === b.selectedCustomOptionId) ||
                b.customEffectOptions.find((o) => o.recommended) ||
                b.customEffectOptions[0]
              : undefined;
            if (chosenOpt) {
              customBlock = `\n  Opção Escolhida (${chosenOpt.title}): Conceito="${chosenOpt.visualConcept}" | Movimento="${chosenOpt.motionAndCamera}" | SFX="${chosenOpt.sfxPlan}"`;
            } else if (b.customEffectSpec) {
              customBlock = `\n  Especificação Custom (${b.customEffectSpec.title}): Layout="${b.customEffectSpec.layoutText}" | Movimento="${b.customEffectSpec.motionText}" | SFX="${b.customEffectSpec.sfxText}"`;
            }

            const extraStr = extraParts.length > 0 ? `\n  Variáveis/Elementos: ${extraParts.join(' | ')}` : '';
            return `- **[Bloco ${idx + 1} — ${b.act || b.id || 'Cena'} (${windowLabel})${strategyLabel}]**
  Fala (PT-BR): ${b.spoken || ''}${extraStr}${customBlock}`;
          })
          .join('\n')
      : plan.idea;

  const brandName = brand?.name || plan.brandId;
  const brandLogo = resolveBrandLogoUrl(brand);
  const ttsName = brand?.ttsPronunciation || brandName;
  const brandPaletteVals = brand?.palette
    ? Object.values(brand.palette).filter(Boolean).join(', ')
    : '';
  const paletteLock = Array.isArray(cfg.palette_lock)
    ? (cfg.palette_lock as string[]).join(', ')
    : brandPaletteVals || brand?.accentColor || '#E4E4E7, #A1A1AA, #52525B, #18181B, #FAFAFA';

  const resolvedStyle = getVisualStyleById(plan.styleId) || BUILTIN_VISUAL_STYLES[0];

  return `# BRIEFING COMPILADO v11.8 (DB LIVE · 2D/2.5D · NARRATIVA-PRIMEIRO · 8 CAMADAS DE AMBIENTE)
- **Lei Narrativa-Primeiro**: A duração real da narração (fala) SEMPRE comanda a duração de cada cena, o ritmo dos efeitos, os textos animados, os objetos, os personagens e os SFX — jamais encurtar ou cortar a fala para caber num efeito.
- **Marca**: ${brandName} (\`${plan.brandId}\`) | **Pronúncia TTS**: \`${ttsName}\`${brandLogo ? ` | **Logomarca Oficial**: ${brandLogo}` : ''}
- **Tema & Estilo Visual (Capa Design System 2D Estrutural)**: \`${resolvedStyle.id}\` — **${resolvedStyle.name}** (${resolvedStyle.family} · material \`${resolvedStyle.surfaceFx.material}\` · motion \`${resolvedStyle.surfaceFx.motionFeel}\`)
- **Ambientes 2D/2.5D (\`ProceduralWorldRuntime.tsx\` + \`environments.ts\` + \`environment-pipeline.ts\`)**: 6 Palcos Minimalistas + Cenário 2.5D IA com chão calibrado (\`groundPlane.groundY\`) e Pipeline de 8 Camadas (\`1 model → 8 post-processing\`).
- **Brand Palette Lock (Dual-Color v11.8)**: ${paletteLock} — *Aplica prioridade à cor da marca + tons neutros limpos em Efeitos, Textos, Palcos e Modelos com contraste automático de texto; personagens e objetos mantêm partes naturais fiéis e adaptam roupas/detalhes sem logomarca automática.*
- **Título**: ${plan.title}
- **Ideia / Objetivo**: ${plan.idea}
- **Estratégia**: Pilar=\`${plan.strategy?.pillar || 'Geral'}\` | Persona=\`${plan.strategy?.persona || 'Público-alvo'}\` | Funil=\`${plan.strategy?.funnel_stage || 'Topo'}\`
- **Produção**: ${cfg.duration_sec || 60}s | ${cfg.resolution || '1080x1920'} (${cfg.aspect_ratio || '9:16'}) @ ${cfg.fps || 30}fps | Cena-alvo: ${cfg.scene_duration_sec || 5}s
- **Voz Neural**: \`${cfg.narration?.voice || brand?.defaultVoice || 'pt-BR-ThalitaMultilingualNeural'}\` (${cfg.narration?.rate || '+0%'}) | **Master**: \`-14 LUFS\` | **Tema de Legenda**: \`${plan.captionThemeId || cfg.captionThemeId || 'hormozi-pop'}\` | **Formato Narrativo**: \`${plan.narrativeFormat || cfg.narrativeFormat || 'viral-short'}\`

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
  const brandLogoUrl = resolveBrandLogoUrl(params.brand);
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
    schemaVersion: '7.0.0',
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
      logoUrl: brandLogoUrl || null,
      ttsPronunciation,
      voice: params.plan?.production_config?.narration?.voice || params.brand?.defaultVoice || 'pt-BR-ThalitaMultilingualNeural',
      brandPaletteLock: brandPaletteObj,
      inheritanceMatrix: {
        inheritBrandColors: ['animated_texts', 'effects', 'objects_2d', 'styles', 'video_models'],
        preserveOwnColors: ['worlds_environments', 'characters_skin_hair'],
        transparentOverlayLayers: ['objects_2d', 'characters_2d'],
        compositionRule:
          'Objetos 2D e Personagens 2D possuem fundo 100% transparente (transparentBackground: true) e NUNCA devem trazer retângulo ou backdrop próprio ao sobrepor cenas; priorize a cor da marca + tons neutros com texto sempre na cor oposta de contraste.',
      },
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
      allowPolymorphicCreativeSlots: ['image', 'gif', 'video', 'ai_image', 'html_gsap', 'json_lottie', 'svg_iconify_cc0'],
      allowDynamicEffectExtension: true,
    },
    endpoints: {
      telemetry: telemetryUrl,
      approve: approveUrl,
      effectsCatalog: effectsEndpoint,
      styleDoc: `${stylesEndpoint}?id=${resolvedStyle.id}`,
      sfxStreamBase: audioStreamBase,
      assets2dCc0Search: `${baseUrl}/api/studio/assets-2d/search`,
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
  const compactNarrativeAssets = [
    formatCompactAnimatedTextsForPrompt(),
    `\nAMBIENTES 2D PARALAXE & FOTO 2.5D (DUAL-COLOR: natureza fiel + telões/LEDs/logo da marca):\n${formatCompactWorldsForPrompt()}`,
    `\nOBJETOS 2D EDITORIAIS & CUTOUTS (DUAL-COLOR: materiais fiéis + telas/faixas/logo da marca):\n${formatCompactObjectsForPrompt()}`,
    `\nPERSONAGENS 2D CONTÍNUOS + 6 VISEMAS PT-BR (DUAL-COLOR: pele/cabelo fiéis + roupa/crachá da marca):\n${formatCompactCharactersForPrompt()}`,
  ].join('\n');

  return `# VIDEO TURBO v12.0 — PROMPT DE EXECUÇÃO ENXUTO & CLOUD-READY (JOB ${params.jobId})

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
curl.exe -s -X POST "${telemetryUrl}" -H "Content-Type: application/json" -d "{\\"uid\\":\\"${params.uid}\\",\\"brandId\\":\\"${params.brandId}\\",\\"jobToken\\":\\"${params.jobToken}\\",\\"status\\":\\"script_generation\\",\\"progress\\":5,\\"step\\":\\"Etapa 1: Motor v12.0 conectado\\",\\"modelUsed\\":\\"<NOME_EXATO_DO_MODELO_IA>\\",\\"level\\":\\"INFO\\",\\"message\\":\\"Motor v12.0 conectado (Estilo: ${resolvedStyle.id} | Storage Público)\\"}"
\`\`\`
${manualBlock}
## [2. BRIEFING & DIREÇÃO DE CONTEÚDO]
${planBriefingBlock}

## [2.1 CATÁLOGO NARRATIVO v9.0 (100% 2D DE ALTA SOFISTICAÇÃO · DUAL-COLOR · ICONIFY CC0)]
> **MATRIZ OFICIAL DUAL-COLOR & ESTILOS v9.0 (OBRIGATÓRIA)**:
> - **DUAL-COLOR EM TODAS AS CAMADAS 2D**:
>   - **Ambientes 2D**: céu, árvores, madeira e arquitetura mantêm cores naturais fiéis; telões, LEDs, outdoors e neon herdam a paleta + logomarca (\`brand.logoUrl\`) da Marca Ativa.
>   - **Objetos 2D**: alumínio, papel, madeira e vidro mantêm cores fiéis; telas, gráficos, botões e placas herdam a paleta + logomarca.
>   - **Personagens 2D**: pele, cabelo, olhos e boca mantêm cores naturais fiéis; blazers, camisetas, gravatas, capas, headsets e crachá herdam a paleta + logomarca.
>   - **Textos Animados, Efeitos Visuais e Modelos de Vídeo**: herdam paleta da marca + acabamento dos 27 Temas & Estilos.
> - **BUSCADOR 2D CC0 GRATUITO (0 API KEY)**: use \`GET ${baseUrl}/api/studio/assets-2d/search?query=<termo>\` (Iconify: 200.000+ vetores open source CC0/MIT) para importar novos ícones/objetos 2D sob demanda.

${compactNarrativeAssets}
${modelSection}
${formatMotionCraftPromptBlock('detailed')}

## [3. MANIFESTO JSON v12.0 (MAPA DE ROTAS PÚBLICAS — ZERO URL ASSINADA)]
\`\`\`json
${JSON.stringify(executionManifestJson, null, 2)}
\`\`\`

## [4. ÍNDICE COMPACTO DOS 45 EFEITOS v4.2 (SEM HTML/CSS)]
${compactEffectsList}

## [5. FILA OFICIAL DE EXECUÇÃO v12.0 (8 ETAPAS ESCALÁVEIS)]

### PRÉ-REQUISITOS DO MOTOR LOCAL (PLAYWRIGHT + CHROMIUM + /stage-render)
- **Instalação obrigatória (1x por máquina)**: garanta \`node\` (v20+), \`ffmpeg\`/\`ffprobe\` no PATH e execute:
  \`\`\`powershell
  npm install playwright; npx playwright install chromium
  \`\`\`
- **Renderização Fiel ao Editor**: utilize \`node render-engine/v8_deterministic_renderer.js --manifest render_manifest.json --out output.mp4 --appUrl ${baseUrl}\` conectado à rota \`/stage-render\` (que aplica os 33+ estilos reais, 64 efeitos, ambientes em 8 camadas, personagens 2D e transições \`SceneTransitionStage\`).
- **Sincronia Automática de SFX × GSAP (OBRIGATÓRIO)**: importe \`render-engine/lib/sync_sfx_cues.js\` (\`buildSyncedSceneSfxEvents\`) ao montar \`audio.sfxCues[]\`. Ele dispara o SFX de transição em \`startSec + 0.04s\`, lê \`effect.audio.sfxCues[]\` de \`/api/studio/effects\` (e, quando vazio, extrai automaticamente os timestamps reais do \`effect.gsapTimeline\`) e compensa \`transitionDurationSec * 0.5\` para cada pop/click/impact bater no frame exato da animação.
- **Equilíbrio de Áudio (-14 LUFS)**: normalize a BGM para \`-20 LUFS\` com ducking suave (\`ratio=2.5\`, \`threshold=0.03\`) e mantenha o barramento \`sfx_bus\` em \`volume=1.15\` (\`normalize=0\`) para SFX nítidos e táteis.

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
  includeBgm?: boolean;
  allowPolymorphicCreativeSlots?: boolean;
  allowDynamicEffectExtension?: boolean;
  preferredStyleId?: string;
  preferredModelId?: string;
  preferredEffectIds?: string[];
  aspectRatio?: string;
  fps?: number;
  voice?: string;
  extraBriefingBlock?: string;
  appUrl?: string;
}

export function buildPlanningAgentPrompt(params: PlanningAgentPromptParams): string {
  const sceneDur = Math.min(10, Math.max(1, Number(params.sceneDurationSec || 5)));
  const totalScenes = Math.max(1, Math.ceil(params.durationSec / sceneDur));
  const includeBgm = params.includeBgm !== false;
  const allowPolymorphic = params.allowPolymorphicCreativeSlots !== false;
  const allowExtension = params.allowDynamicEffectExtension !== false;
  const aspectRatio = params.aspectRatio || '9:16';
  const fps = params.fps || 30;
  const baseUrl =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const endpointUrl = `${baseUrl}/api/studio/plans`;
  const brandLogoUrl = resolveBrandLogoUrl(params.brand);
  const paletteVals = params.brand.palette
    ? Object.values(params.brand.palette).filter(Boolean)
    : params.brand.accentColor
      ? [params.brand.accentColor]
      : ['#E4E4E7', '#A1A1AA', '#52525B'];

  const essentialList = params.brand.essentialAssets || [];
  const favoriteList = params.brand.favoriteAssets || [];
  const favoriteAudioList = params.brand.favoriteAudioIds || [];
  const officialCharId = params.brand.officialCharacterId || '';
  const favCharIds = params.brand.favoriteCharacterIds || [];
  const essentialManifestSample = essentialList.map((e) => ({
    name: e.filename,
    storageUrl: e.url || e.storage_path || '',
    localPath: e.relative_path || `brands/${params.brand.id}/assets/${e.filename}`,
    required: true,
  }));

  const brandAssetsCatalogBlock = [
    `- **Personagem Oficial Obrigatório da Marca (Prioridade Absoluta)**: ${officialCharId ? `\`${officialCharId}\` (usar obrigatoriamente quando a cena pedir personagem)` : 'Nenhum fixado'}`,
    `- **Personagens Favoritos Exclusivos da Marca (${favCharIds.length})**: ${favCharIds.length > 0 ? favCharIds.map((id) => `\`${id}\``).join(', ') : 'Nenhum marcado'}`,
    `- **Mídias Essenciais Obrigatórias (Prioridade 1 — ${essentialList.length})**: ${essentialList.length > 0 ? essentialList.map((e) => `\`${e.filename}\``).join(', ') : 'Nenhuma marcada'}`,
    `- **Mídias Favoritas da Marca (Prioridade 2 — ${favoriteList.length})**: ${favoriteList.length > 0 ? favoriteList.map((f) => `\`${f.filename}\``).join(', ') : 'Nenhuma marcada'}`,
    `- **Áudios/SFX Favoritos da Marca (${favoriteAudioList.length})**: ${favoriteAudioList.length > 0 ? favoriteAudioList.map((id) => `\`${id}\``).join(', ') : 'Nenhum marcado'}`,
  ].join('\n');

  const charactersCatalog = formatCompactCharactersForPrompt();
  const worldsCatalog = formatCompactWorldsForPrompt();
  const objectsCatalog = formatCompactObjectsForPrompt();
  const sfxRolesCatalog = [
    '- `whoosh` / `swoosh`: Transições rápidas de entrada e saída de elementos',
    '- `impact` / `slam`: Batidas fortes de título, virada de gancho ou números gigantes',
    '- `pop` / `click`: Aparição de cards, tópicos de lista, badges e cliques de interface',
    '- `confirm` / `ding`: Conclusão de checklist, selo de aprovação e CTA final',
    '- `camera`: Flash, recorte fotográfico e congelamento de quadro',
    '- `paper`: Recortes editoriais, documentos e colagens',
    '- `riser`: Construção de tensão antes do clímax',
  ].join('\n');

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

  const chosenStyleId =
    params.preferredStyleId && params.preferredStyleId !== 'automatico'
      ? params.preferredStyleId
      : 'neon-line';
  const chosenModelId = params.preferredModelId || 'model-60s-ai-video-explainer';
  const chosenPresets =
    params.preferredEffectIds && params.preferredEffectIds.length > 0
      ? params.preferredEffectIds
      : ['cover-star', 'ig-02-ui-world', 'ig-06-checklist', 'ig-09-chart-grow', 'ig-15-follow-cta-pill'];

  const sampleJson = JSON.stringify(
    {
      uid: params.uid,
      brandId: params.brand.id,
      plans: [
        {
          schema_version: '5.0.0',
          brandId: params.brand.id,
          fullNarration:
            'Texto completo e contínuo da locução em PT-BR (sem cortes artificiais), dimensionado para a duração-alvo do vídeo.',
          styleId: chosenStyleId,
          modelId: params.preferredModelId || undefined,
          videoModelId: chosenModelId,
          selectedEffectIds: chosenPresets,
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
            aspect_ratio: aspectRatio,
            resolution: aspectRatio === '16:9' ? '1920x1080' : aspectRatio === '1:1' ? '1080x1080' : '1080x1920',
            fps,
            pace: 'dynamic_1s_microcuts',
            palette_lock: paletteVals,
            allow_polymorphic_creative_slots: allowPolymorphic,
            allow_dynamic_effect_extension: allowExtension,
            narration: {
              voice: params.voice || params.brand.defaultVoice || 'pt-BR-ThalitaMultilingualNeural',
              rate: '+0%',
            },
            audio: {
              include_bgm: includeBgm,
              bgm_track_id: includeBgm ? 'favorites_bgm' : 'none',
              sfx_profile: 'native_effect_sfx_sync',
              lufs: -14,
            },
          },
          vault_refs: {
            presets: chosenPresets,
          },
          manifestAssets: essentialManifestSample,
          scenes: [
            {
              id: 'scene_01',
              act: 'Hook',
              effectId: chosenPresets[0] || 'cover-star',
              characterIds: [],
              worldId: 'world-minimal-dark-studio',
              propIds: [],
              sfxRoles: ['whoosh', 'impact'],
              visual_archetype: chosenPresets[0] || 'cover-star',
              transitionIn: 'cut',
              duration_hint_sec: sceneDur,
              headline: 'TÍTULO DE IMPACTO (MÁX 4 PALAVRAS)',
              spoken: `Trecho da narração contínua correspondente a esta cena (~${sceneDur}s).`,
              caption: 'Legenda curta de apoio',
              variablesOverride: { headline: 'TÍTULO DE IMPACTO', badge: 'NOVO MÉTODO' },
              slotAssignments: allowPolymorphic
                ? {
                    hero: {
                      type: 'ai_image',
                      prompt: 'Apenas se a cena precisar de imagem IA — seguindo o prefixo do styleId escolhido.',
                    },
                  }
                : undefined,
            },
            {
              id: 'scene_02',
              act: 'Prova Visual',
              startSec: sceneDur,
              endSec: sceneDur * 2,
              duration_hint_sec: sceneDur,
              effectId: chosenPresets[1] || 'ig-06-checklist',
              visual_archetype: chosenPresets[1] || 'ig-06-checklist',
              transitionIn: 'whip-up',
              transitionDurationSec: 0.46,
              effectStrategy: 'extend_catalog',
              selectedCustomOptionId: 'opt_1',
              headline: 'LISTA COMPLETA DE BENEFÍCIOS',
              spoken: 'Explicação direta dos itens sincronizados com a animação em tela.',
              checklist_items: ['Passo 1 real', 'Passo 2 real', 'Passo 3 real'],
              variablesOverride: { items: ['Passo 1 real', 'Passo 2 real', 'Passo 3 real'] },
              customEffectOptions: [
                {
                  id: 'opt_1',
                  title: 'Opção 1 — Carrossel Vertical Paginado (Recomendada)',
                  recommended: true,
                  approach: 'extend_catalog',
                  visualConcept: 'Estender ig-06-checklist em blocos de 4 itens por página com destaque ativo na cor da marca.',
                  motionAndCamera: 'Entrada em cascata (stagger 0.12s) + micro-scroll suave a cada bloco sem cortes bruscos.',
                  sfxPlan: 'Pop limpo a cada item destacado + whoosh curto na troca de página.',
                  narrativeReason: 'Mantém leitura confortável mesmo quando o roteiro exige 10 a 20 itens.',
                },
                {
                  id: 'opt_2',
                  title: 'Opção 2 — Grade Bento Dinâmica',
                  recommended: false,
                  approach: 'custom_new',
                  visualConcept: 'Grade 2x3 responsiva exibindo ícones, preços e miniaturas reais em sequência rápida.',
                  motionAndCamera: 'Zoom-in leve de câmera sobre cada célula ativa com brilho especular.',
                  sfxPlan: 'Click tátil na seleção de cada card.',
                  narrativeReason: 'Ideal para catálogos visuais com fotos de produtos.',
                },
                {
                  id: 'opt_3',
                  title: 'Opção 3 — Esteira Contínua de Alta Velocidade',
                  recommended: false,
                  approach: 'custom_new',
                  visualConcept: 'Faixa contínua horizontal/vertical exibindo todos os itens com contador numérico no topo.',
                  motionAndCamera: 'Deslocamento linear constante sincronizado com a batida da fala.',
                  sfxPlan: 'Tick sutil rítmico por item.',
                  narrativeReason: 'Maximiza retenção quando há muitos itens em poucos segundos.',
                },
              ],
            },
          ],
        },
      ],
    },
    null,
    2
  );

  const preselectedHints: string[] = [];
  if (params.preferredModelId) preselectedHints.push(`- **Modelo Pré-Selecionado**: \`${params.preferredModelId}\``);
  if (params.preferredStyleId && params.preferredStyleId !== 'automatico') {
    preselectedHints.push(`- **Tema & Estilo Pré-Selecionado**: \`${params.preferredStyleId}\``);
  }
  if (params.preferredEffectIds && params.preferredEffectIds.length > 0) {
    preselectedHints.push(`- **Efeitos Visuais Pré-Selecionados (${params.preferredEffectIds.length})**: ${params.preferredEffectIds.map((id) => `\`${id}\``).join(', ')}`);
  }

  return `# VIDEO TURBO v12.0 — GERADOR DE PLANEJAMENTO ESTRATÉGICO ULTRA-DETALHADO

## [1. CONTEXTO DA MARCA (BRAND LOCK v7.0)]
- **UID**: \`${params.uid}\` | **BRAND_ID**: \`${params.brand.id}\`
- **Marca**: **${params.brand.name}** (${params.brand.segment || 'Geral'})${brandLogoUrl ? `\n- **Logomarca Oficial**: ${brandLogoUrl}` : ''}
- **Tagline / Proposta**: ${params.brand.tagline || 'N/A'}
- **Pronúncia TTS**: \`${params.brand.ttsPronunciation || params.brand.name}\`
- **CTA Padrão**: ${params.brand.communication?.defaultCta || 'Definir CTA direto e acionável'}
- **Paleta Oficial**: \`${paletteVals.join(', ')}\` *(herdam: Textos Animados, Efeitos, Objetos 2D/3D, Estilos e Modelos; preservam cores próprias: Mundos/Ambientes e Personagens)*
- **Mídias Essenciais Obrigatórias (${essentialList.length})**: ${essentialList.length > 0 ? essentialList.map((e) => `\`${e.filename}\``).join(', ') : 'Nenhuma marcada'}

## [2. MISSÃO]
Crie **${params.count} planejamento(s) inédito(s) e ultra-detalhado(s)** no padrão **Arquitetura v12.0** com duração-alvo de **${params.durationSec}s** e **${totalScenes} cenas de ${sceneDur}s** cada (${aspectRatio} · ${fps}fps)${params.campaignTopic ? `, focados na ideia:\n> **${params.campaignTopic}**` : ', propondo ângulos estratégicos originais para a marca'}.
- **Trilha Sonora (BGM)**: ${includeBgm ? 'ATIVADA (incluir BGM coerente com ducking sob a narração)' : 'DESATIVADA (`include_bgm: false` — apenas narração + SFX nativo dos efeitos)'}
- **Liberdade Visual nos Espaços de Mídia**: ${allowPolymorphic ? 'ATIVADA (`slotAssignments` pode usar `image`, `gif`, `video`, `ai_image`, `html_gsap` ou `json_lottie`)' : 'Somente fotos e vídeos tradicionais'}
- **Adaptação de Duração/Itens**: ${allowExtension ? 'ATIVADA (estender listas/cards se o roteiro exigir)' : 'Duração fixa padrão'}
${preselectedHints.length > 0 ? `${preselectedHints.join('\n')}` : ''}
${params.extraBriefingBlock ? `\n## [2.1. DIRETRIZES ADICIONAIS DO USUÁRIO]\n${params.extraBriefingBlock}` : ''}

## [3. ARQUITETURA v12.0 — REGRAS DE PRIORIDADE, ESTILO ÚNICO E CENAS CONCEITUAIS]
1. **Regra de Prioridade de Assets**: Ao escolher qualquer asset ou referência, siga estritamente esta ordem: **(1º) Essencial da Marca** → **(2º) Favorito da Marca** → **(3º) Escolha livre da IA** no catálogo global.
2. **Estilo & Tema ÚNICO para o Vídeo Todo (\`styleId\`)**: Escolha **apenas 1 \`styleId\`** para o vídeo inteiro (consultando a marca para priorizar o estilo oficial da marca, se houver). **NUNCA** gere ou varie \`styleId\` por cena individual — o tema/estilo cobre o vídeo todo de forma uniforme.
3. **Lista de Cenas Conceituais (\`scenes[]\`)**: Primeiro analise frame a frame quaisquer imagens/vídeos anexados, escreva **\`fullNarration\`** (locução contínua em PT-BR, sem cortes) e monte \`scenes[]\` com durações livres e variadas (ex.: 3s, 7s, 10s, 15s). **Cada cena deve mapear**: \`effectId\` (efeito visual), \`characterIds\` (personagens 2D), \`worldId\` (ambiente 2D/2.5D), \`propIds\` (objetos 2D) e \`sfxRoles\` (efeitos sonoros) — **exceto \`styleId\`**.
4. **Sugestões de Geração em Tempo de Execução (\`customOptions\`, até 3 por categoria)**: Quando o roteiro exigir algo que o catálogo atual não cobre bem, a IA pode sugerir **até 3 opções** para gerar/criar em tempo de execução usando IA: **Efeitos Visuais** (\`customEffectOptions\` / \`customOptions.effects\`), **Efeitos Sonoros** (\`customOptions.sfx\`), **Objetos** (\`customOptions.objects\`), **Ambientes** (\`customOptions.worlds\`) e **Personagens** (\`customOptions.characters\`).
5. **Preencha \`variablesOverride\` com conteúdo 100% real da marca** e **use os SFX nativos pré-definidos** ou do catálogo abaixo.
6. **Preserve todas as Mídias Essenciais em \`manifestAssets[]\`** e inclua \`selectedEffectIds[]\` + \`vault_refs.presets[]\`.
7. **Defina \`transitionIn\` e \`transitionDurationSec\` em cada cena (a partir da Cena 2)** sem repetir transições consecutivas.

${formatMotionCraftPromptBlock('compact')}

## [3.1. CATÁLOGO DE ASSETS DA MARCA (PRIORIZAR ESSENCIAIS E FAVORITOS)]
${brandAssetsCatalogBlock}

## [4. CATÁLOGO OFICIAL DE TEMAS & ESTILOS VISUAIS (\`styleId\` — APENAS 1 PARA O VÍDEO TODO)]
${stylesCatalog}

## [4.1. CATÁLOGO DE PERSONAGENS 2D (\`characterIds\`)]
${charactersCatalog}

## [4.2. CATÁLOGO DE AMBIENTES 2D / 2.5D (\`worldId\`)]
${worldsCatalog}

## [4.3. CATÁLOGO DE OBJETOS 2D (\`propIds\`)]
${objectsCatalog}

## [4.4. CATÁLOGO DE SONS & SFX (\`sfxRoles\`)]
${sfxRolesCatalog}

## [5. CATÁLOGO OFICIAL DE 45 EFEITOS VISUAIS (\`effectId\` / \`visual_archetype\`)]
${effectsCatalog}

## [6. MODELOS DE VÍDEO DISPONÍVEIS (\`modelId\` / \`videoModelId\`)]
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
  targetScope?: 'global' | 'brand';
  uid?: string;
  brandId?: string;
  brandName?: string;
  appUrl?: string;
}

export function buildEffectExtractorPrompt(params: EffectExtractorPromptParams): string {
  const baseUrl =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const isGlobal = params.targetScope === 'global';
  const scopeLabel = isGlobal
    ? 'GLOBAL DA PLATAFORMA (Admin — mídias e arquivos globais)'
    : `USUÁRIO & MARCA ATIVA (${params.brandName || params.brandId || 'Marca Selecionada'} — uid: ${params.uid || '<uid>'}, brandId: ${params.brandId || '<brandId>'})`;

  const extractUrl = `${baseUrl}/api/studio/effects/extract`;
  const stylesUrl = `${baseUrl}/api/studio/styles`;
  const effectsUrl = `${baseUrl}/api/studio/effects`;
  const textsUrl = `${baseUrl}/api/studio/animated-texts`;
  const worldsUrl = `${baseUrl}/api/studio/worlds`;
  const objectsUrl = `${baseUrl}/api/studio/objects`;
  const charactersUrl = `${baseUrl}/api/studio/characters`;
  const modelsUrl = `${baseUrl}/api/studio/models`;
  const audioDestination = isGlobal
    ? 'Firestore `global_audio_assets/{id}` + Storage global `assets/audio/sfx/extracted/`'
    : `Firestore \`users/${params.uid || '<uid>'}/brands/${params.brandId || '<brandId>'}/assets/{id}\` + Storage da marca`;

  return `/design-system-extractor

# VIDEO TURBO v11.2 — EXTRATOR COMPLETO 8-EM-1 DE VÍDEO DE REFERÊNCIA

## [VÍDEO DE REFERÊNCIA & ESCOPO DE DESTINO]
- **Fonte / URL**: ${params.referenceUrl}
- **Escopo Obrigatório**: **${scopeLabel}** (\`targetScope: "${isGlobal ? 'global' : 'brand'}"\`)
${params.notes ? `- **Observações / Foco**: ${params.notes}` : ''}

## [REGRA DE ISOLAMENTO DE ESCOPO]
- ${isGlobal ? '**MODO ADMIN (GLOBAL)**: salve todos os 8 ativos com `scope: "global"`, `uid: null`, `brandId: null` e mídias/áudios em `global_audio_assets`.' : `**MODO USUÁRIO & MARCA**: salve todos os 8 ativos com \`scope: "brand"\`, \`uid: "${params.uid || '<uid>'}"\`, \`brandId: "${params.brandId || '<brandId>'}"\` e mídias/SFX em \`users/${params.uid || '<uid>'}/brands/${params.brandId || '<brandId>'}/assets\`.`}

## [MISSÃO — EXTRAÇÃO COMPLETA DE 8 ATIVOS DESACOPLADOS (100% 2D)]
Analise este vídeo frame a frame (via \`ffmpeg\` + contact sheets numerados com \`drawtext\` antes de \`tile\`) e extraia **TODOS os 8 ativos separadamente** para o Firestore:

### 1. TEMA & ESTILO VISUAL (\`POST ${stylesUrl}\` · \`styles/{id}\`)
- Extraia DNA estético macro (100% agnóstico de assunto/marca): \`tokens\`, \`surfaceFx\` (\`material\`, \`textureOverlay\`, \`cssFilter\`, \`motionFeel\`), \`aiDirectives\`, \`cssSkinOverride\` (sem deformar \`360×640\`), \`googleFontsUrl\`, \`previewHtml\` e \`previewCss\`.

### 2. EFEITOS VISUAIS ATÔMICOS (\`POST ${effectsUrl}\` · \`effects/{id}\` · Schema v3.1)
- Extraia **o máximo de efeitos visuais distintos** em palco virtual \`360×640\` (margens \`24px\`, **zero sobreposição**): \`htmlTemplate\`, \`cssTemplate\`, \`gsapTimeline\` (\`tl.time(t)\`), \`timelineLayers[]\` reais e \`audio.sfxCues[]\` sincronizados.
- **Motion Craft obrigatório**: aplique \`easing\` (\`expo.out\` / \`power4.inOut\`), motion blur direcional em trocas rápidas, \`pull-back\`/parallax em camadas e micro-movimento vivo (zero tela congelada).

### 3. EFEITOS SONOROS / SFX (${audioDestination})
- Extraia e catalogue todos os eventos sonoros da referência (whoosh, impacto, pop, clique, câmera, riser, notificação, moeda) com \`sfxRole\`, \`offsetSec\`, \`maxDurationSec\` e registro de áudio no escopo correto (${isGlobal ? 'global' : 'usuário + marca'}).

### 4. TEXTOS ANIMADOS & LEGENDAS (\`POST ${textsUrl}\` · \`animated_texts/{id}\`)
- Extraia os estilos de legenda karaoke, headlines cinéticas, tópicos, checklists ou código da referência como \`AnimatedTextPresetRecord\` (\`kind\`, \`themeId\`, \`animation\`, \`position\`, \`timing\`, \`sync\`).

### 5. AMBIENTES 2D (\`POST ${worldsUrl}\` · \`procedural_worlds/{id}\`)
- Extraia os cenários e fundos observados como \`EnvironmentBlueprint\` (\`mode: "2d"\`, \`renderMode: "2d-parallax" | "fictional-stylized"\`, \`preset\`, \`cameraMove\`, \`particleKind\`, Dual-Color sem logomarca automática).

### 6. OBJETOS 2D (\`POST ${objectsUrl}\` · \`procedural_objects/{id}\`)
- Extraia props, ícones, gráficos e dispositivos como \`ProceduralObjectBlueprint\` (\`renderMode: "2d-vector"\`, \`kind\`, \`motionBehavior\`, \`motionPreset\`, Dual-Color sem logomarca automática).

### 7. PERSONAGENS 2D (\`POST ${charactersUrl}\` · \`procedural_characters/{id}\`)
- Extraia apresentadores, avatares ou mascotes como \`CharacterBlueprint\` (\`renderMode: "2d-vector-rig"\`, \`archetype\`, \`framing\`, \`defaultAction\`, \`expression\`, \`accessory\`, \`traits\` numéricos, 6 visemas PT-BR, sem logomarca automática).

### 8. MODELO DE VÍDEO COMPOSTO (\`POST ${modelsUrl}\` · \`video_models/{id}\`)
- Combine todos os ativos acima (\`defaultStyleId\`, \`defaultCaptionThemeId\`, \`scenes[]\` conectando \`worldId\`, \`effectId\`, \`transitionIn\`, \`transitionDurationSec\`, \`characterBindings[]\`, \`propBindings[]\`, \`animatedTextLayers[]\`) com zoneamento espacial 9:16 sem sobreposição.
- **REGRA UNIVERSAL DE PRÉVIA**: \`previewTopic: "Geração de Vídeos com IA"\` — todos os títulos e \`narrationText\` DEVEM falar sobre **Geração de Vídeos com IA**.

---

## [ENVIO AUTOMÁTICO UNIFICADO (UTF-8)]
- Endpoint consolidado 8-em-1: \`POST ${extractUrl}\` com \`{ referenceUrl, targetScope: "${isGlobal ? 'global' : 'brand'}"${isGlobal ? '' : `, uid: "${params.uid || '<uid>'}", brandId: "${params.brandId || '<brandId>'}"`} }\`
- Ou envie separadamente para cada endpoint acima respeitando o escopo \`${isGlobal ? 'global' : 'brand'}\`.

Confirme ao final os IDs criados nas 8 coleções (Estilo, Efeitos, SFX, Textos Animados, Ambientes 2D, Objetos 2D, Personagens 2D e Modelo de Vídeo).`;
}
