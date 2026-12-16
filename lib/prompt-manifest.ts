import { JobManifestAsset } from '@/types/job-queue';
import { STUDIO_EFFECT_PRESETS } from '@/lib/effect-presets';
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
  projectId: string;
  title: string;
  briefing: string;
  plan?: PlannedJobRecord;
  brand?: UserBrandKit;
  executionMode?: 'turbo' | 'manual';
  manifestAssets: JobManifestAsset[];
  favoriteAssets?: BrandFavoriteAsset[];
  favoriteAudios?: ResolvedFavoriteAudio[];
  availableBrandAssets?: JobManifestAsset[];
  mediaRoutes?: Record<string, Array<{ name: string; localPath: string; storageUrl: string }>>;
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
            const micro1s = Array.isArray(b.micro_scenes_1s) ? b.micro_scenes_1s : [];
            const rawCuts = b.visual_cuts_2s;
            const cutsStr =
              micro1s.length > 0
                ? '\nMicro-cenas (1.0s):\n' +
                  micro1s
                    .map(
                      (m) =>
                        `   • [+${m.offsetSec.toFixed(1)}s | ${m.duration_sec}s] ${m.visual_intent} | FX: ${m.motion_fx} | Trans: ${m.transition} | SFX: ${m.sfxRole} (vol ${m.sfxVolume ?? 0.38})${m.on_screen_label ? ` | Label: "${m.on_screen_label}"` : ''}`
                    )
                    .join('\n')
                : Array.isArray(rawCuts)
                ? '\nPlanos (~1.0s):\n' + rawCuts.map((c) => `   • [${c.t}s] ${c.shot}`).join('\n')
                : '';
            const archStr = b.visual_archetype ? ` | Layout: ${b.visual_archetype}` : '';
            const extraParts: string[] = [];
            if (b.headline) extraParts.push(`Headline: "${b.headline}"`);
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
            const extraStr = extraParts.length > 0 ? `\nElementos: ${extraParts.join(' | ')}` : '';
            return `[Bloco ${idx + 1} — ${b.act || b.id || 'Cena'} (${b.duration_hint_sec || 6}s)${archStr}]
Narração (PT-BR): ${b.spoken || ''}${extraStr}${cutsStr}`;
          })
          .join('\n\n')
      : plan.idea;

  const brandName = brand?.name || plan.brandId;
  const ttsName = brand?.ttsPronunciation || brandName;
  const brandPaletteVals = brand?.palette
    ? Object.values(brand.palette).filter(Boolean).join(', ')
    : '';
  const paletteLock = Array.isArray(cfg.palette_lock)
    ? (cfg.palette_lock as string[]).join(', ')
    : brandPaletteVals || brand?.accentColor || '#1C75BC, #3B82F6, #38BDF8, #070B14, #F5F7FB';

  return `/motion-style-replicator /archive-org-visual-db /roto-cutout-compositor /video-script-architect /humanizer-copy /impeccable-visual-qa

# BRIEFING COMPILADO EM TEMPO DE EXECUÇÃO (DB LIVE)
- Marca: ${brandName} (${plan.brandId}) | Pronúncia TTS: ${ttsName}
- Paleta Travada (Brand Kit DB): ${paletteLock}
- Título: ${plan.title}
- Ideia / Objetivo: ${plan.idea}
- Estratégia: Pilar=${plan.strategy?.pillar || 'Geral'} | Persona=${plan.strategy?.persona || 'Público-alvo'} | Funil=${plan.strategy?.funnel_stage || 'Reels/Shorts'}
- Produção: ${cfg.duration_sec || 60}s | ${cfg.resolution || '1080x1920'} (${cfg.aspect_ratio || '9:16'}) @ ${cfg.fps || 30}fps | Ritmo: ${cfg.pace || 'dynamic_1s_microcuts'} (target ${cfg.target_cut_sec || 1.0}s)
- Legenda: word_focus_karaoke (palavra por palavra em destaque dinâmico na paleta da marca)
- Voz: ${cfg.narration?.voice || brand?.defaultVoice || 'pt-BR-ThalitaMultilingualNeural'} (${cfg.narration?.rate || '+0%'}) | BGM: ${cfg.audio?.bgm_track_id || 'favorites_bgm'} | SFX: ${cfg.audio?.sfx_profile || 'favorites_1s_sync'} (0.32–0.45)

## ROTEIRO & DECUPAGEM ESTRUTURADA
${beatLines}

## PRESETS DE EFEITOS (${presets.length})
${presets.length > 0 ? presets.map((p) => `- Preset /${p}`).join('\n') : '- Seguir padrão do Style Pack'}`;
}

export function buildLocalExecutionPrompt(params: LocalPromptParams): string {
  const resolvedBriefing = params.plan
    ? buildRuntimeBriefingFromPlan(params.plan, params.brand)
    : params.briefing;

  const baseUrl =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const telemetryUrl = `${baseUrl}/api/studio/jobs/${params.jobId}/telemetry`;

  const favorites = params.favoriteAssets || [];
  const favLines =
    favorites.length > 0
      ? favorites
          .map((f) => {
            const urlPart = f.url && /^https?:\/\//i.test(f.url) ? f.url : f.storage_path || '';
            const destPart = f.relative_path || `brands/${params.brandId}/assets/${f.filename}`;
            return `- [${f.fileType.toUpperCase()}] **${f.filename}** (Categoria: ${f.groupLabel})\n  Quando usar: ${f.usageDescription}\n  Destino local: ${destPart}${urlPart ? `\n  URL/Storage: ${urlPart}` : ''}`;
          })
          .join('\n')
      : `- Nenhum asset favoritado nesta marca ainda. (Regra estrita: nunca enviar URLs de assets públicos que não estejam marcados como favoritos.)`;

  const roleUsageGuide: Record<string, string> = {
    bgm: 'Trilha sonora contínua de fundo (volume ~0.16 com sidechain ducking). Revezar apenas ao mudar de ato/clima narrativo.',
    camera: 'Disparar quando houver flash de captura, revelação fotográfica ou corte visual seco.',
    money: 'Disparar em menções a lucro, Pix, comissão, vendas ou números financeiros.',
    notification: 'Disparar ao entrar toast/notificação de celular ou alerta na tela.',
    paper: 'Disparar em virada de página, card editorial ou checklist entrando.',
    confirm: 'Disparar em selo verde de confirmação, aprovação ou etapa concluída.',
    swipe: 'Disparar em transição lateral (slide-left / swipe) ou troca de tela de app.',
    maximize: 'Disparar em zoom punch, expansão de card ou destaque em tela cheia.',
    whoosh: 'Disparar em movimentos rápidos de câmera, wipe-up ou entrada dinâmica de camada.',
    click: 'Disparar em interação de botão, toque de cursor ou seleção de opção.',
    pop: 'Disparar na entrada elástica (spring pop) de badge, pill ou card flutuante.',
  };

  const effectsCatalogLines = STUDIO_EFFECT_PRESETS.map(
    (e) => `- \`${e.id}\` (${e.category}): ${e.summary}`
  ).join('\n');

  const favAudios = params.favoriteAudios || [];
  const favAudioLines =
    favAudios.length > 0
      ? favAudios
          .map(
            (a) =>
              `- [${a.role.toUpperCase()}] **${a.filename}** (Categoria: ${a.category} | Vol recomendado: ${a.recommendedVolume})\n  Quando usar: ${roleUsageGuide[a.role] || 'Aplicar em sincronia com a entrada do elemento correspondente.'}\n  Destino local: ${a.localPath}\n  Signed URL: ${a.storageUrl}\n  CMD: curl.exe -sL "${a.storageUrl}" -o "${a.localPath}"`
          )
          .join('\n')
      : `- Nenhum favoriteAudioIds resolvido nesta marca; execute \`node scripts/sync_favorite_audio.js --brand ${params.brandId}\`.`;

  const assetLines =
    params.manifestAssets.length > 0
      ? params.manifestAssets
          .map(
            (a) =>
              `- ${a.name}${a.required ? ' (obrigatório)' : ''}\n  URL: ${a.storageUrl}\n  Destino: ${a.localPath}\n  CMD: curl.exe -sL "${a.storageUrl}" -o "${a.localPath}"`
          )
          .join('\n')
      : `- Nenhum asset externo listado; use os arquivos locais padrão de brands/${params.brandId}/ e styles/${params.styleId}/ em c:\\Users\\Vaio\\Desktop\\Motions.`;

  const preflightBlock = params.preflight
    ? `\n## [PREFLIGHT / LIBS]\n- CLI obrigatórios: ${(params.preflight.required_cli || ['node', 'ffmpeg', 'ffprobe']).join(', ')}\n- Pacotes NPM: ${(params.preflight.required_npm || ['hyperframes', 'msedge-tts']).join(', ')}${
        params.preflight.bootstrap_command
          ? `\n- Bootstrap:\n\`\`\`powershell\n${params.preflight.bootstrap_command}\n\`\`\``
          : ''
      }\n`
    : '';

  const scalable = params.scalableConfig || {
    blockSizeSec: 10,
    scenesPerBlock: 10,
    estimatedDurationSec: Number(params.plan?.production_config?.duration_sec || 60),
    estimatedBlocks: Math.max(
      1,
      Math.ceil(Number(params.plan?.production_config?.duration_sec || 60) / 10)
    ),
    checkpointAfterBlocks: params.executionMode === 'manual',
  };

  const approveUrl = `${baseUrl}/api/studio/jobs/${params.jobId}/approve?uid=${encodeURIComponent(params.uid)}&brandId=${encodeURIComponent(params.brandId)}&token=${encodeURIComponent(params.jobToken)}`;
  const manualBlock =
    params.executionMode === 'manual'
      ? `\n## [MODO MANUAL ATIVO — WORKFLOW ESCALÁVEL COM CHECKPOINTS]\nVocê DEVE pausar nos Checkpoints usando \`status: "awaiting_approval"\` e aguardar \`node scripts/wait_for_approval.js ${params.jobId} ${params.jobToken}\` (ou \`GET ${approveUrl}\`) antes de prosseguir:\n- **Checkpoint 1 — \`script_approval\`**: Envie o **roteiro + mapa de blocos de 10s** gerado após o TTS. Se \`changes_requested\`, ajuste o roteiro e re-particione.\n- **Checkpoint 2 — \`blocks_approval\` (Final da Fase Escalável)**: Após concluir o loop dos **\`N\` blocos de 10s** (semântica, mídias IA, figurinhas, referências públicas e código 2D/3D), envie via \`telemetry.sendBlocksApprovalCheckpoint({ totalBlocks, blocksSummaryMarkdown })\` o resumo **bloco por bloco (1..N)** para o usuário aprovar cada bloco antes do render.\n- **Checkpoint 3 — \`sound_approval\`**: Exiba a trilha sonora + mapa de SFX 1:1 antes do render final.\n`
      : `\n## [MODO DE EXECUÇÃO: TURBO]\nExecute a Fase Global Inicial, todo o Loop Escalável (Blocos \`1..N\`) e a Fase Global Final em sequência automática sem pausar nos checkpoints.\n`;

  const scalableBlockSection = `
## [CONFIGURAÇÃO ESCALÁVEL POR BLOCOS DE 10s (1 CENA = 1s | 1 BLOCO = 10 CENAS)]
- \`blockSizeSec\`: **${scalable.blockSizeSec}s** (\`${scalable.scenesPerBlock}\` micro-cenas de \`1.0s\` por bloco)
- Duração estimada: \`${scalable.estimatedDurationSec}s\` (~**${scalable.estimatedBlocks} bloco(s)**; após o TTS, o total real é \`N = Math.ceil(totalSec / ${scalable.blockSizeSec})\`)
- \`checkpointAfterBlocks\`: \`${scalable.checkpointAfterBlocks}\`
`;

  const resolvedIdea =
    params.plan?.idea ||
    params.briefing ||
    params.title;

  const routesEntries = Object.entries(params.mediaRoutes || {});
  const mediaRoutesLines =
    routesEntries.length > 0
      ? routesEntries
          .map(
            ([cat, items]) =>
              `- **\`${cat}\`** (${items.length} arquivos): ${items
                .slice(0, 6)
                .map((i) => `\`${i.name}\``)
                .join(', ')}${items.length > 6 ? `, +${items.length - 6} mais` : ''}`
          )
          .join('\n')
      : `- Consulte o endpoint abaixo para listar todas as categorias disponíveis.`;

  const logoLine =
    params.manifestAssets && params.manifestAssets.length > 0
      ? `- **Logomarca (Único download obrigatório inicial)**: \`${params.manifestAssets[0].name}\` → \`${params.manifestAssets[0].localPath}\`\n  URL: ${params.manifestAssets[0].storageUrl}`
      : `- **Logomarca**: busque em \`category=logo\` via endpoint de rotas abaixo se necessária.`;

  const mediaRoutesEndpoint = `${baseUrl}/api/studio/media-routes?uid=${encodeURIComponent(params.uid)}&brandId=${encodeURIComponent(params.brandId)}`;
  const sceneSize = scalable.sceneSizeSec || scalable.blockSizeSec || 5;

  return `# VIDEO TURBO v3.0 — EXECUÇÃO LOCAL ESCALÁVEL (JOB ${params.jobId})

## [JOB_TRACKING]
- JOB_ID: ${params.jobId}
- UID: ${params.uid}
- BRAND_ID: ${params.brandId}
- STYLE_ID: ${params.styleId}
- PROJECT_ID: ${params.projectId}
- LOG_ENDPOINT: ${telemetryUrl}
- JOB_TOKEN: ${params.jobToken}

> **PASSO 0 — TELEMETRIA INICIAL OBRIGATÓRIA (COM \`modelUsed\`)**: Assim que ler este prompt, dispare o POST abaixo informando o nome real do modelo que está executando (\`modelUsed\`):
\`\`\`powershell
curl.exe -s -X POST "${telemetryUrl}" -H "Content-Type: application/json" -d "{\\"uid\\":\\"${params.uid}\\",\\"brandId\\":\\"${params.brandId}\\",\\"jobToken\\":\\"${params.jobToken}\\",\\"status\\":\\"script_generation\\",\\"progress\\":5,\\"step\\":\\"Fase 1: Motor conectado\\",\\"modelUsed\\":\\"<SEU_MODELO_ATUAL>\\",\\"level\\":\\"INFO\\",\\"message\\":\\"Agente local conectado e iniciando Fase 1\\"}"
\`\`\`

${preflightBlock}${scalableBlockSection}${manualBlock}
## [IDEIA & OBJETIVO DO VÍDEO (SEM ROTEIRO PRONTO)]
- **Título**: ${params.title}
- **Ideia / Briefing**: ${resolvedIdea}
- **Marca**: ${params.brand?.name || params.brandId} (Pronúncia TTS: ${params.brand?.ttsPronunciation || params.brand?.name || params.brandId})
- **Estilo Base**: \`styles/${params.styleId}\`
> **REGRA**: O roteiro e a divisão por cena **NÃO** vêm prontos aqui — você deve criar o roteiro natural e particionar dinamicamente em cenas de **${sceneSize}s** após gerar o áudio base.

## [MAPA DE ROTAS DE MÍDIA & ÁUDIOS (ZERO DOWNLOAD EM MASSA)]
${logoLine}

> **NÃO baixe toda a biblioteca no início.** Use o mapa de categorias abaixo e, na Fase 2 (dentro de cada cena de ${sceneSize}s), consulte a API sob demanda filtrando por \`&category=<categoria>\` ou \`&file=<nome>\` para obter a URL de download **somente** do arquivo que você realmente for usar:
- **Endpoint de Rotas**: \`GET ${mediaRoutesEndpoint}&category=<categoria>&file=<nome>\`
${mediaRoutesLines}

## [BOAS PRÁTICAS DE EDIÇÃO PRO — PADRÃO SHORT-FORM]
- **Gancho & Frame 0**: Comece com a melhor frase (\`Hook = best line\`) e garanta **Cover Frame nítido já em \`0.0s\`** (nunca frame 0 preto ou transparente).
- **Áudio & Ritmo**: Remova silêncios mortos/respirações longas, aplique **J-cut** (\`0.1s\` de antecipação de áudio nas transições), **ducking** de trilha e masterização em **\`-14 LUFS\`** com glossário de pronúncia da marca.
- **Legendas & Safe Zones**: **2–3 palavras por card** (máx. 4) com palavra-chave em destaque na cor da marca, **margens laterais >= 90px**, metade superior livre e **nunca cobrir rostos**; confira grafia exata dos nomes da marca.
- **Motion & VFX**: Use **spring easing em pops**, **micro-zoom em cada clique/toque de UI**, **um único color grade coerente** por vídeo, objetos 3D/2D (Three.js / HTML+GSAP / HyperFrames) e recortes limpos (\`make_transparent_sticker.js\` / \`rembg\`).
- **QA Inteligente**: **Renderize stills primeiro** (prévia de quadros-chave) para validar enquadramento antes do render completo de todos os frames.

## [PIPELINE ESCALÁVEL v3.0 — 3 FASES (1 CENA = ${sceneSize}s)]
### FASE 1 — Global Inicial (1x por vídeo)
1. **Materializar Marca**: Se \`brands/${params.brandId}/brand.json\` ou \`palette.json\` não existirem localmente, grave-os a partir de \`job.brandKit\`.
2. **Criar Roteiro + Narração Base (TTS + Timestamps)**: Crie o roteiro natural em PT-BR e gere a narração completa (\`node-edge-tts\`, \`saveSubtitles: true\`, \`rate: "+0%"\`) para obter \`narration_timeline.json\` com os timestamps exatos de cada palavra.
3. **Dividir em Fila de Cenas de ${sceneSize}s**: Execute \`node scripts/partition_video_scenes.js <projectDir> ${sceneSize}\` para gerar \`scenes_queue.json\` (\`N = Math.ceil(totalSec / ${sceneSize})\` cenas) e \`scenes_state.json\`.
4. **Checkpoint 1 (\`script_approval\`)**: No Modo Manual, envie roteiro + lista das \`N\` cenas para aprovação.

### FASE 2 — Loop Escalável: Fila de Cenas (\`Cena k = 1 .. N\`, ${sceneSize}s cada)
Para cada cena \`k\` em \`scenes_queue.json\` (pulando as já \`done\` em \`scenes_state.json\`):
5. **Análise Semântica da Cena \`k/N\`**: Leia os ${sceneSize}s de fala e defina o que aparece, o que se move o tempo todo na tela e quais SFX locais (\`click\`, \`notification\`, \`money\`, etc.) disparam em cada instante.
6. **Coleta Seletiva de Mídias (1–2 mídias por cena, SEM gerar imagem IA por padrão)**: Escolha do **Mapa de Rotas** da marca e/ou busque referências públicas (Archive.org / fontes públicas) para B-rolls e recortes em movimento.
7. **Código 2D/3D + Elemento Animado (Arquétipo em Tempo de Execução) da Cena \`k/N\`**:
   - Consulte efeitos já salvos em \`GET ${baseUrl}/api/studio/effects\` ou **gere automaticamente em tempo de execução** um novo elemento animado sob medida para a fala da cena usando \`visual_archetype: "custom_html_block"\` com \`custom_html\`, \`custom_css\` e \`custom_gsap\` (parâmetros disponíveis em \`custom_gsap\`: \`tl, el, t0, dur, palette, gsap\`).
   - Sempre que criar um efeito animado reutilizável inédito, salve-o automaticamente no catálogo global via \`POST ${baseUrl}/api/studio/effects\` (\`source: "runtime_ai"\`) com tokens agnósticos da marca para enriquecer os próximos vídeos!
8. **Render do Chunk \`chunks/scene_00k.mp4\`**: Renderize o chunk de ${sceneSize}s com HyperFrames, atualize \`scenes_state.json\` e reporte \`telemetry.logBlockProgress({ blockIndex: k, totalBlocks: N, blockStatus: "done", ... })\`.
9. **Checkpoint 2 (\`blocks_approval\`)**: No Modo Manual, ao concluir as \`N\` cenas, envie \`telemetry.sendBlocksApprovalCheckpoint\` para aprovação antes do encaixe final.

### FASE 3 — Global Final (Encaixe, Thumbnail & Entrega)
10. **Encaixe Final + Trilha Principal + Transições**: Execute \`node scripts/concat_rendered_scenes.js <projectDir>\` para unir \`scene_001.mp4 .. scene_00N.mp4\`, aplicar a trilha principal por baixo e os SFX de transição nas emendas de ${sceneSize}s (\`-14 LUFS\`).
11. **Thumbnail (IA com Fallback em Código)**: Tente gerar \`thumbnail.jpg\` com IA; se falhar, execute \`node scripts/generate_code_thumbnail.js <projectDir> "${params.title}" "${params.brand?.name || params.brandId}"\`.
12. **Entrega Final Obrigatória**: Suba \`output.mp4\` + \`thumbnail.jpg\` (Signed URLs) e envie \`status: "done"\` (100%) com \`modelUsed\`, \`tokensUsed\`, \`inputTokens\`, \`outputTokens\`, \`durationMs\` e \`details: { type: "video_delivered", videoId: "${params.jobId}", outputUrl, thumbnailUrl }\`.

## [PASSO FINAL — VERIFICAR PRÓXIMO DA FILA]
\`\`\`powershell
curl.exe -s "${baseUrl}/api/studio/jobs/next?uid=${params.uid}&brandId=${params.brandId}&token=${params.jobToken}"
\`\`\`
Se \`hasNext\` for \`true\`, execute o próximo trabalho usando o \`job.promptText\` retornado.`;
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
  const baseUrl =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const endpointUrl = `${baseUrl}/api/studio/plans`;
  const presetsList = STUDIO_EFFECT_PRESETS.map((p) => `"${p.id}"`).join(', ');
  const paletteVals = params.brand.palette
    ? Object.values(params.brand.palette).filter(Boolean)
    : params.brand.accentColor
      ? [params.brand.accentColor]
      : ['#1C75BC', '#3B82F6', '#38BDF8'];

  const sampleJson = JSON.stringify(
    {
      uid: params.uid,
      brandId: params.brand.id,
      plans: [
        {
          schema_version: '2.2.0',
          brandId: params.brand.id,
          styleId: 'spatial-3d-editorial-ui',
          title: 'Título curto e forte do vídeo',
          idea: 'Resumo limpo da ideia e ângulo do vídeo em texto puro (sem markdown gigante e sem roteiro por segundo).',
          priority: 'high',
          status: 'ready',
          scheduledFor: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
          outputFilename: `2026-12-16_IG_REELS_GROWTH_TemaExemplo_v01.mp4`,
          strategy: {
            pillar: 'growth_ia',
            persona: 'Revendedor Iniciante',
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
            presets: ['glass-widgets', 'todo', 'split-headline', 'orbit'],
          },
          manifestAssets: [],
          beats: [
            {
              id: 'beat_1',
              act: 'Gancho',
              headline: 'TÍTULO CURTO (MÁX 5 PALAVRAS)',
              spoken: 'Fala natural de abertura do vídeo.',
              caption: 'Legenda curta de apoio',
              visual_archetype: 'hook_punch',
              duration_hint_sec: sceneDur,
            },
            {
              id: 'beat_2',
              act: 'Prova Visual',
              headline: 'PASSO A PASSO',
              spoken: 'Explicação objetiva do benefício principal.',
              visual_archetype: 'progressive_checklist',
              items: ['Item curto 1', 'Item curto 2', 'Item curto 3'],
              duration_hint_sec: sceneDur,
            },
          ],
        },
      ],
    },
    null,
    2
  );

  return `# VIDEO TURBO — GERADOR DE PLANEJAMENTO VIA AGENTE LOCAL

## [CONTEXTO DA MARCA]
- **UID**: \`${params.uid}\`
- **BRAND_ID**: \`${params.brand.id}\`
- **Marca**: ${params.brand.name} (${params.brand.segment || 'Geral'})
- **Tagline / Proposta**: ${params.brand.tagline || 'N/A'}
- **Pronúncia TTS**: ${params.brand.ttsPronunciation || params.brand.name}
- **CTA Padrão**: ${params.brand.communication?.defaultCta || 'Definir CTA direto'}
- **Paleta Oficial**: ${paletteVals.join(', ')}

## [MISSÃO]
Crie **${params.count} planejamento(s) inédito(s)** de vídeo com duração-alvo de **${params.durationSec}s** e **velocidade de cena de ${sceneDur}s** (~**${Math.max(1, Math.ceil(params.durationSec / sceneDur))} cenas de ${sceneDur}s** cada)${params.campaignTopic ? ` focados na ideia:\n> **${params.campaignTopic}**` : ' propondo ângulos estratégicos originais para a marca'}.

### Regras Obrigatórias de Qualidade & Variedade
1. **Nunca repita \`styleId\` nem a mesma sequência de layouts entre os planos**: alterne entre \`"spatial-3d-editorial-ui"\`, \`"editorial-kinetic-cream-noir"\`, \`"industrial-kinetic-collage"\` e \`"kinetic-grid-editorial-explainer"\`.
2. **Campo \`idea\` sempre em texto limpo**: descreva o conceito/objetivo em 2–4 frases naturais (nunca coloque JSON nem markdown quebrado em \`idea\`).
3. **Sub-estilos / Arquétipos variados em \`beats[]\`**: varie entre os 17 arquétipos suportados (\`hook_punch\`, \`progressive_checklist\`, \`growth_chart_confetti\`, \`sticker_cutout_hero\`, \`spatial_3d_device\`, \`metric_ring_burst\`, \`comparison_split\`, \`live_notification_stack\`, \`chat_bubble_dialogue\`, \`map_route_pin\`, \`search_bar_typing\`, \`bento_grid_reveal\`, \`phone_fan_carousel\`, \`orbit_ecosystem\`, \`timeline_roadmap\`, \`countdown_urgency\`, \`custom_html_block\`).
4. **Valores exatos compatíveis com o editor \`/create\`**:
   - \`strategy.pillar\`: \`"fintech_open_wallet"\` | \`"logistica"\` | \`"growth_ia"\` | \`"educacao_merito"\`
   - \`strategy.persona\`: \`"Revendedor Iniciante"\` | \`"Revendedor Profissional"\` | \`"Lojista"\`
   - \`strategy.funnel_stage\`: \`"Topo"\` | \`"Meio"\` | \`"Fundo"\`
   - \`vault_refs.presets\`: escolha 3 a 5 IDs exatos desta lista: ${presetsList}

## [GUIA DETALHADO DO JSON DE ENVIO — COMO PREENCHER CADA ATRIBUTO]
Para que o editor \`/create\` e o Motor Local v3.0 interpretem 100% dos seus planejamentos sem erro, siga este contrato campo a campo:
- **\`uid\` e \`brandId\`** *(obrigatórios na raiz)*: devem ser exatamente \`"${params.uid}"\` e \`"${params.brand.id}"\`.
- **\`plans[]\`** *(array com exatamente ${params.count} objeto(s))*: cada item representa um vídeo completo.
  - **\`title\`**: título curto e magnético (máx. 65 caracteres).
  - **\`idea\`**: resumo claro da ideia/ângulo do vídeo em texto puro (sem markdown e sem dividir por segundos aqui).
  - **\`styleId\`**: um dos 4 Style Packs oficiais (variando de um plano para o outro).
  - **\`priority\`**: \`"high"\` | \`"normal"\` | \`"low"\` e **\`status\`**: \`"ready"\`.
  - **\`scheduledFor\`**: data/hora ISO (\`YYYY-MM-DDTHH:mm\`) sugerida para publicação.
  - **\`outputFilename\`**: nome padronizado \`YYYY-MM-DD_IG_REELS_PILAR_TemaCurto_v01.mp4\`.
  - **\`production_config\`**: \`duration_sec\` (${params.durationSec}), \`scene_duration_sec\` (${sceneDur}, entre 1 e 10s), \`aspect_ratio\` (\`"9:16"\`), \`resolution\` (\`"1080x1920"\`), \`fps\` (\`30\`), \`pace\` (\`"dynamic_1s_microcuts"\`), \`palette_lock\` (array de hex da marca), \`narration\` (\`voice\` e \`rate: "+0%"\`), \`audio\` (\`bgm_track_id\`, \`sfx_profile\`, \`lufs: -14\`).
  - **\`vault_refs.presets\`**: array com 3 a 5 IDs válidos (sem barra \`/\`, ex.: \`["glass-widgets", "todo", "orbit"]\`).
  - **\`beats[]\`** *(estrutura de cenas de ~5s para o editor \`/create\`)*:
    - Todo beat precisa de: \`id\`, \`act\`, \`headline\` (máx. 5 palavras), \`spoken\` (fala natural em PT-BR), \`visual_archetype\` (1 dos 17) e \`duration_hint_sec\` (\`5\`).
    - Se \`visual_archetype\` for \`progressive_checklist\`, \`live_notification_stack\`, \`chat_bubble_dialogue\`, \`search_bar_typing\`, \`bento_grid_reveal\`, \`phone_fan_carousel\`, \`orbit_ecosystem\` ou \`timeline_roadmap\` → preencha **\`items: ["...", "...", "..."]\`** (2 a 4 itens curtos de 2–4 palavras).
    - Se for \`growth_chart_confetti\`, \`metric_ring_burst\` ou \`countdown_urgency\` → preencha **\`metric_value\`** (ex.: \`"+340%"\`, \`"R$ 4.850"\`) e **\`metric_caption\`** (2–4 palavras).
    - Se for \`comparison_split\` ou \`map_route_pin\` → preencha **\`compare_before\`** e **\`compare_after\`**.
    - Se for \`sticker_cutout_hero\` → opcionalmente indique \`sticker_path\` ou deixe vazio para o motor gerar em runtime.

## [ENDPOINT DE SALVAMENTO AUTOMÁTICO]
Envie o JSON final diretamente via POST para salvar automaticamente no Firestore (os planos aparecerão instantaneamente em \`/planning\` e prontos para edição em \`/create\`):
- **URL**: \`POST ${endpointUrl}\`
- **Resposta esperada**: \`{ "ok": true, "uid": "...", "brandId": "...", "savedCount": ${params.count}, "planIds": [...] }\`

\`\`\`powershell
$payload = @'
${sampleJson}
'@
Invoke-RestMethod -Uri "${endpointUrl}" -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($payload))
\`\`\`

> Após receber \`"ok": true\`, confirme ao usuário os títulos e os \`planIds\` salvos.`;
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

  const effectsUrl = `${baseUrl}/api/studio/effects`;

  return `/design-system-extractor

# VIDEO TURBO — EXTRATOR DE EFEITOS VISUAIS ATÔMICOS

## [VÍDEO DE REFERÊNCIA]
- **Fonte / URL**: ${params.referenceUrl}
${params.notes ? `- **Observações**: ${params.notes}` : ''}

## [MISSÃO]
NÃO extraia este vídeo como um "modelo fechado". Em vez disso:
1. Baixe o vídeo e gere contact sheets quadro a quadro com \`ffmpeg\`.
2. Identifique **cada efeito visual / elemento animado individual** presente no vídeo (entradas de cards, transições, gráficos, rotoscopias, movimentos de câmera, tipografia cinética).
3. Para cada efeito detectado, faça a engenharia reversa criando um módulo **100% agnóstico de marca** no **Schema Enriquecido v2.0** contendo TODOS os blocos de direção de arte:
   - **Identidade**: \`id\` (slug), \`name\`, \`category\`, \`subcategory\`, \`description\`, \`whenToUse\`, \`durationSec\`, \`energyLevel\` (\`"low" | "medium" | "high"\`), \`supportsMedia\`, \`tags[]\`.
   - **\`camera\`**: \`movement\` (\`dolly-in\`, \`orbit\`, \`pan\`, \`zoom-punch\`, \`handheld\`, \`parallax\`), \`perspectivePx\`, \`zoomRange: [1.0, 1.12]\`, \`rotationDeg: { x, y, z }\`, \`easing\`.
   - **\`lighting\`**: \`style\` (\`gobo-diagonal\`, \`rim-neon\`, \`studio-softbox\`, \`dramatic-noir\`, \`ambient-glow\`), \`direction\`, \`glowToken\`, \`shadowStyle\`, \`specularSweep\`.
   - **\`environment\`**: \`backdropType\` (\`dark-studio\`, \`cream-editorial\`, \`grid-paper\`, \`glass-depth\`, \`broll-scrim\`), \`polarity\`, \`texture\` (\`grain\`, \`paper\`, \`grid\`, \`none\`), \`ambientFx\` (\`confetti\`, \`bokeh\`, \`particles\`, \`none\`), \`backdropBlurPx\`.
   - **\`subject\` (Personagem / Objeto / UI)**: \`type\` (\`cutout-transparent\`, \`3d-object\`, \`ui-screen\`, \`character\`, \`typography-only\`), \`behavior\` (\`float-3d\`, \`breakout-frame\`, \`rotoscope-sandwich\`, \`spring-pop\`, \`orbit\`), \`framing\`, \`depthSandwich\`, \`requiresTransparentCutout\`.
   - **\`motion\`**: \`enterSec\`, \`exitSec\`, \`easing\`, \`transitionIn\`, \`transitionOut\`, \`zLayers: ["L0:backdrop", "L1:lighting", "L2:subject", "L3:overlay"]\`.
   - **\`audio\`**: \`suggestedSfx\`, \`sfxTriggerOffsetSec\`, \`volumeRange: [0.34, 0.42]\`, \`beatSync\`.
   - **\`variablesSchema[]\`**: lista de placeholders aceitos (\`{ key, label, type: "text"|"number"|"color"|"image"|"sticker"|"list", required, defaultValue }\`).
   - **Código**: \`htmlTemplate\`, \`cssTemplate\` e \`gsapTimeline\` (usando \`tl, el, t0, dur, palette, gsap\`).
   - \`source: "extracted"\` e \`sourceVideoUrl: "${params.referenceUrl}"\`.
4. Salve todos os efeitos extraídos automaticamente na Biblioteca de Efeitos via \`POST ${effectsUrl}\`:
\`\`\`powershell
# Envie { "effects": [ ... ] } em UTF-8 para ${effectsUrl}
\`\`\`
Confirme ao final a lista de efeitos cadastrados.`;
}
