import { JobManifestAsset } from '@/types/job-queue';
import { BUILTIN_EFFECTS } from '@/lib/builtin-effects';
import { BUILTIN_VISUAL_STYLES, getVisualStyleById } from '@/lib/visual-styles';
import { BUILTIN_VIDEO_MODELS } from '@/lib/video-models';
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

  return `/video-script-architect /humanizer-copy /archive-org-visual-db /roto-cutout-compositor /impeccable-visual-qa

# BRIEFING COMPILADO v4.0 (DB LIVE)
- **Marca**: ${brandName} (\`${plan.brandId}\`) | **Pronúncia TTS**: \`${ttsName}\`
- **Tema & Estilo Visual (Capa Design System)**: \`${resolvedStyle.id}\` — **${resolvedStyle.name}** (${resolvedStyle.family} · material \`${resolvedStyle.surfaceFx.material}\` · motion \`${resolvedStyle.surfaceFx.motionFeel}\`)
- **Paleta da Marca**: ${paletteLock}
- **Título**: ${plan.title}
- **Ideia / Objetivo**: ${plan.idea}
- **Estratégia**: Pilar=\`${plan.strategy?.pillar || 'Geral'}\` | Persona=\`${plan.strategy?.persona || 'Público-alvo'}\` | Funil=\`${plan.strategy?.funnel_stage || 'Topo'}\`
- **Produção**: ${cfg.duration_sec || 60}s | ${cfg.resolution || '1080x1920'} (${cfg.aspect_ratio || '9:16'}) @ ${cfg.fps || 30}fps | Cena-alvo: ${cfg.scene_duration_sec || 5}s
- **Voz Neural**: \`${cfg.narration?.voice || brand?.defaultVoice || 'pt-BR-ThalitaMultilingualNeural'}\` (${cfg.narration?.rate || '+0%'}) | **Master**: \`-14 LUFS\` | **Legenda**: \`word_focus_karaoke\`

## ESTRUTURA CONCEITUAL & BLOCOS PLANEJADOS
${beatLines}

## EFEITOS VISUAIS SUGERIDOS (${presets.length})
${presets.length > 0 ? presets.map((p) => `- \`${p}\``).join('\n') : '- Selecionar da biblioteca de 45 Efeitos Visuais sem repetir em sequência.'}`;
}

export function buildLocalExecutionPrompt(params: LocalPromptParams): string {
  const baseUrl =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const telemetryUrl = `${baseUrl}/api/studio/jobs/${params.jobId}/telemetry`;
  const approveUrl = `${baseUrl}/api/studio/jobs/${params.jobId}/approve?uid=${encodeURIComponent(params.uid)}&brandId=${encodeURIComponent(params.brandId)}&token=${encodeURIComponent(params.jobToken)}`;
  const mediaRoutesEndpoint = `${baseUrl}/api/studio/media-routes?uid=${encodeURIComponent(params.uid)}&brandId=${encodeURIComponent(params.brandId)}`;
  const effectsEndpoint = `${baseUrl}/api/studio/effects`;
  const stylesEndpoint = `${baseUrl}/api/studio/styles`;
  const modelsEndpoint = `${baseUrl}/api/studio/models`;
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
  const brandPalette = params.brand?.palette
    ? JSON.stringify(params.brand.palette)
    : JSON.stringify({
        primary: params.brand?.accentColor || resolvedStyle.tokens.primary,
        accent: resolvedStyle.tokens.accent,
        surface: resolvedStyle.tokens.surfaceBg,
      });

  const resolvedIdea = params.plan?.idea || params.briefing || params.title;
  const planBriefingBlock = params.plan
    ? buildRuntimeBriefingFromPlan(params.plan, params.brand)
    : `Título: ${params.title}\nIdeia / Briefing: ${resolvedIdea}`;

  const routesEntries = Object.entries(params.mediaRoutes || {});
  const mediaRoutesLines =
    routesEntries.length > 0
      ? routesEntries
          .map(
            ([cat, items]) =>
              `- **\`${cat}\`** (${items.length} arquivo(s)): ${items
                .slice(0, 6)
                .map((i) => `\`${i.name}\``)
                .join(', ')}${items.length > 6 ? `, +${items.length - 6} mais` : ''}`
          )
          .join('\n')
      : `- Consulte \`GET ${mediaRoutesEndpoint}\` sob demanda para listar mídias privadas da marca e favoritos.`;

  const logoLine =
    params.manifestAssets && params.manifestAssets.length > 0
      ? `- **Logomarca (Único download inicial obrigatório)**: \`${params.manifestAssets[0].name}\` → \`${params.manifestAssets[0].localPath}\`\n  URL: ${params.manifestAssets[0].storageUrl}`
      : `- **Logomarca**: consultar \`GET ${mediaRoutesEndpoint}&category=logo\` se necessário.`;

  const favAudios = params.favoriteAudios || [];
  const favAudiosSummary =
    favAudios.length > 0
      ? favAudios
          .slice(0, 12)
          .map(
            (a) =>
              `- [${a.role.toUpperCase()}] \`${a.filename}\` (vol \`${a.recommendedVolume}\` | destino \`${a.localPath}\`)`
          )
          .join('\n')
      : `- Usar os \`sfxAssetId\` nativos de cada Efeito Visual via \`GET ${audioStreamBase}/<sfxAssetId>\` (e BGM favorita via mapa de rotas).`;

  const modelSection = resolvedModel
    ? `\n## [MODELO DE VÍDEO SELECIONADO — SEQUÊNCIA BASE (${resolvedModel.totalDurationSec}s)]\n- **Modelo**: \`${resolvedModel.id}\` — **${resolvedModel.name}** (${resolvedModel.pacingLabel})\n- **Sequência Base de Efeitos**:\n${resolvedModel.scenes
        .map(
          (s) =>
            `  ${s.order}. [${s.startSec}s–${s.startSec + s.durationSec}s | ${s.act.toUpperCase()}] \`${s.effectId}\` — ${s.title}`
        )
        .join('\n')}\n> Adapte 100% dos textos e variáveis de cada cena acima para o assunto real desta marca (NUNCA mantenha textos de demonstração).\n`
    : '';

  const preflightBlock = params.preflight
    ? `\n## [PREFLIGHT / DEPENDÊNCIAS LOCAIS]\n- CLI obrigatórios: \`${(params.preflight.required_cli || ['node', 'ffmpeg', 'ffprobe', 'curl.exe']).join('`, `')}\`\n- Pacotes NPM: \`${(params.preflight.required_npm || ['hyperframes', 'node-edge-tts', 'gsap']).join('`, `')}\`${
        params.preflight.bootstrap_command
          ? `\n\`\`\`powershell\n${params.preflight.bootstrap_command}\n\`\`\``
          : ''
      }\n`
    : '';

  const manualBlock =
    params.executionMode === 'manual'
      ? `\n## [MODO MANUAL ATIVO — CHECKPOINTS OBRIGATÓRIOS]\nVocê DEVE pausar nos checkpoints enviando \`status: "awaiting_approval"\` para \`${telemetryUrl}\` e aguardar aprovação em \`GET ${approveUrl}\` antes de avançar:\n1. **Checkpoint 1 (\`script_approval\`)**: Enviar roteiro completo + mapa de cenas (\`effectId\` escolhido para cada cena de \`${sceneSize}s\` + \`variablesOverride\` + duração TTS real).\n2. **Checkpoint 2 (\`blocks_approval\`)**: Ao concluir o loop das \`N\` cenas, enviar resumo cena a cena (efeito usado, estilo aplicado, mídias/prompts IA usados, SFX sincronizados e stills QA).\n3. **Checkpoint 3 (\`sound_approval\`)**: Exibir plano de BGM + mapa final de SFX antes da concatenação e masterização \`-14 LUFS\`.\n`
      : `\n## [MODO TURBO ATIVO — EXECUÇÃO CONTÍNUA AUTÔNOMA]\nExecute Fase 1 → Loop da Fase 2 (Cenas \`1..N\`) → Fase 3 (Concatenação, Masterização, Thumbnail e Entrega) sem pausar em checkpoints, reportando telemetria detalhada a cada cena.\n`;

  return `# VIDEO TURBO v4.0 — PROMPT MESTRE DE EXECUÇÃO LOCAL (JOB ${params.jobId})

## [1. IDENTIFICAÇÃO, ENDPOINTS & TELEMETRIA OBRIGATÓRIA]
- **JOB_ID**: \`${params.jobId}\` | **PROJECT_ID**: \`${params.projectId}\`
- **UID**: \`${params.uid}\` | **BRAND_ID**: \`${params.brandId}\`
- **STYLE_ID (Capa Visual v4.0)**: \`${resolvedStyle.id}\` (${resolvedStyle.name})
- **LOG_ENDPOINT**: \`${telemetryUrl}\`
- **JOB_TOKEN**: \`${params.jobToken}\`
- **CATÁLOGO EFEITOS (45+ v3.1)**: \`GET ${effectsEndpoint}\`
- **CATÁLOGO TEMAS & ESTILOS (27+ v4.0)**: \`GET ${stylesEndpoint}?id=${resolvedStyle.id}\`
- **CATÁLOGO MODELOS DE VÍDEO**: \`GET ${modelsEndpoint}\`
- **STREAM DE ÁUDIO SFX REAL (Zero CORS)**: \`GET ${audioStreamBase}/<sfxAssetId>\`
- **MAPA DE ROTAS DA MARCA (Sob Demanda)**: \`GET ${mediaRoutesEndpoint}&category=<cat>&file=<nome>\`

> **PASSO 0 — TELEMETRIA INICIAL OBRIGATÓRIA (COM \`modelUsed\`)**: Dispare imediatamente ao iniciar:
\`\`\`powershell
curl.exe -s -X POST "${telemetryUrl}" -H "Content-Type: application/json" -d "{\\"uid\\":\\"${params.uid}\\",\\"brandId\\":\\"${params.brandId}\\",\\"jobToken\\":\\"${params.jobToken}\\",\\"status\\":\\"script_generation\\",\\"progress\\":5,\\"step\\":\\"Fase 1: Motor v4.0 conectado\\",\\"modelUsed\\":\\"<NOME_EXATO_DO_MODELO_IA>\\",\\"level\\":\\"INFO\\",\\"message\\":\\"Motor local conectado na Arquitetura v4.0 (Estilo: ${resolvedStyle.id})\\"}"
\`\`\`
${preflightBlock}${manualBlock}
## [2. CAMADA 1 — TEMA & ESTILO VISUAL v4.0 (CAPA DESIGN SYSTEM OBRIGATÓRIA)]
Todo efeito visual deste vídeo e toda imagem gerada por IA DEVEM vestir exatamente este Tema & Estilo:
- **Estilo**: **${resolvedStyle.name}** (\`${resolvedStyle.id}\` · Família: \`${resolvedStyle.family}\`)
- **Material & Textura**: \`${resolvedStyle.surfaceFx.material}\` | Overlay: \`${resolvedStyle.surfaceFx.textureOverlay}\` | Filtro CSS: \`${resolvedStyle.surfaceFx.cssFilter}\` | Sensação de Movimento: \`${resolvedStyle.surfaceFx.motionFeel}\`
- **Tokens do Design System**:
  - \`canvasBg\`: \`${resolvedStyle.tokens.canvasBg}\`
  - \`surfaceBg\`: \`${resolvedStyle.tokens.surfaceBg}\` | \`borderColor\`: \`${resolvedStyle.tokens.borderColor}\` (${resolvedStyle.tokens.borderWidthPx}px ${resolvedStyle.tokens.borderStyle}, raio \`${resolvedStyle.tokens.radiusPx}px\`)
  - \`primary\`: \`${resolvedStyle.tokens.primary}\` | \`secondary\`: \`${resolvedStyle.tokens.secondary}\` | \`accent\`: \`${resolvedStyle.tokens.accent}\`
  - \`fontDisplay\`: \`${resolvedStyle.tokens.fontDisplay}\` | Google Fonts: \`${resolvedStyle.googleFontsUrl}\`
- **Diretrizes Obrigatórias para Geração de Imagens IA (\`image-generator\`)**:
  - **Prompt Prefix**: \`${resolvedStyle.aiDirectives.imagePromptPrefix}\`
  - **Negative Prompt (Evitar)**: \`${resolvedStyle.aiDirectives.imagePromptNegative}\`
  - **Iluminação**: \`${resolvedStyle.aiDirectives.lightingDirective}\` | **LUT**: \`${resolvedStyle.aiDirectives.colorGradingLut}\`
- **Regra de Skinning**: Carregue \`cssSkinOverride\` e \`googleFontsUrl\` de \`GET ${stylesEndpoint}?id=${resolvedStyle.id}\` e injete sobre o palco \`360×640\` de **TODAS** as cenas, mantendo a identidade visual 100% coesa do segundo \`0s\` ao segundo \`${totalDur}s\`.

## [3. CAMADA 2 — MARCA, OBJETIVO & BRIEFING]
- **Marca**: **${brandName}** (\`${params.brandId}\`) | **Pronúncia TTS Obrigatória**: \`${ttsPronunciation}\`
- **Paleta da Marca**: \`${brandPalette}\`
- **Duração Alvo**: \`${totalDur}s\` | **Velocidade de Cena**: \`${sceneSize}s\` (~**${estScenes} cenas**) | **Resolução Final**: \`1080×1920\` (9:16, escala exata \`3x\` do palco virtual \`360×640\`) @ \`30fps\`

${planBriefingBlock}
${modelSection}
## [4. CAMADA 3 — MÍDIAS SOB DEMANDA & ÁUDIOS FAVORITOS (ZERO DOWNLOAD EM MASSA)]
${logoLine}
> **REGRA DE OURO**: NÃO baixe toda a biblioteca no início. Baixe cada mídia/áudio sob demanda na Fase 2 apenas quando uma cena específica realmente exigir.

### Rotas Privadas & Favoritas Disponíveis
${mediaRoutesLines}

### Guia de Áudios Favoritos da Marca
${favAudiosSummary}

## [5. CAMADA 4 — REGRAS INEGOCIÁVEIS DE QUALIDADE, SINCRONIA & PROVA VISUAL]
1. **Palco Virtual \`360×640\` → \`1080×1920\` (\`3x\`) & Zero Deformação**: Todo efeito v4.2 da coleção \`effects\` usa classes semânticas (\`.fx-stage\`, \`.fx-card\`, \`.fx-media-box\`, \`.fx-pill\`) ligadas às variáveis CSS \`--st-*\`. Nunca quebre proporções nem aplique overrides globais destrutivos.
2. **Imagens Reais Obrigatórias em Cada Cena (\`[data-media-slot]\` — Zero "Motion Lyrics")**: TODOS os 45 efeitos v4.2 possuem containers dedicados de imagem (\`data-media-slot="hero"\`, \`"bg"\`, \`"card-1..3"\`, \`"sticker"\`). É **obrigatório** preencher os slots de imagem de cada cena com foto privada da marca OU busca pública sem API key via \`scripts/fetch_public_media.js\` (Openverse CC + Wikimedia Commons HD + Iconify Vector Stickers) sem repetir URL entre cenas.
3. **Brand Palette Lock (Cores da Marca Sempre Prioritárias)**: A paleta oficial da marca (\`${brandPalette}\`) SEMPRE sobrescreve \`--st-primary\`, \`--st-accent\`, \`--st-on-primary\` e a cor ativa da legenda karaoke (\`#karaoke-bar .kw.active\`). Nunca deixe a cor de um estilo (ex.: roxo neon) sequestrar a identidade visual da marca!
4. **Efeito Primeiro → Texto Real Depois (Zero Texto Genérico)**: Nunca deixe textos placeholder dos templates (\`"Título de Exemplo"\`, \`"Taxa 0%"\`, \`"CASO REAL"\`) no vídeo final! Substitua 100% das variáveis de \`variablesSchema[]\` pela copy real da fala daquela cena.
5. **Zero Repetição Consecutiva de Efeitos**: Nunca use o mesmo \`effectId\` em duas cenas seguidas. Alterne categorias (Tipografia, 3D/UI, Dados/Gráficos, Listas, Transições, CTA).
6. **Coerência Sonora & Sincronia \`< 1ms\`**:
   - Use os \`audio.sfxCues[]\` reais de cada efeito (\`GET ${audioStreamBase}/<sfxAssetId>\`), cortando silêncio inicial dos \`.ogg\`.
   - Impactos físicos (\`power4.in\`, carimbos) disparam no frame exato da colisão (\`startSec + duration\`).
   - Sons contínuos (\`typing\`, \`riser\`) respeitam \`maxDurationSec\` igual à duração da animação visual.
   - Repetir o mesmo som coerente (\`pop.ogg\`) em itens sequenciais de checklist/gráfico é correto; nunca aplique som sem relação com o movimento.
7. **Cover Frame em \`0.0s\` & Legenda Interativa Karaoke**:
   - Frame \`0.0s\` já deve estar visualmente forte e nítido (nunca tela preta).
   - Legenda **word-focus karaoke** (\`2–4 palavras por card\`, margem lateral \`>= 90px\`, destaque palavra-por-palavra travado na cor da **Marca**, sem cobrir elementos centrais).
8. **Telemetria Rica de Transparência**:
   - Ao gerar qualquer imagem IA, envie log com \`details: { type: "ai_image_input", index, total, prompt, visualIntent, localPath }\`.
   - Ao avaliar qualquer mídia pública (Openverse/Wikimedia/Iconify), envie log com \`details: { type: "public_media_url", query, url, accepted, reason }\`.

## [6. CONTRATO OBRIGATÓRIO DA FILA DE TRABALHO ESCALÁVEL (PROIBIDO PULAR ETAPAS)]
> **PROIBIÇÃO ABSOLUTA**: É estritamente proibido gerar o vídeo inteiro de uma vez, improvisar fora da fila ou usar o antigo \`compile_microscene_video.js\`. Você DEVE executar **TODAS as 12 etapas em ordem**, persistindo o estado real em \`scenes_queue.json\` e \`scenes_state.json\` e enviando telemetria em cada etapa!

### Estrutura Obrigatória dos Arquivos da Fila Local (\`projects/${params.projectId}/\`)
- **\`scenes_queue.json\`**: fila ordenada gerada na Etapa 3 com \`N = Math.ceil(totalSec / ${sceneSize})\` objetos:
  \`{ "sceneIndex": k, "totalScenes": N, "startSec": ..., "endSec": ..., "durationSec": ${sceneSize}, "act": "...", "spoken": "...", "effectId": "<id_unico_sem_repetir>", "variablesOverride": { ... }, "needsMedia": true|false }\`
- **\`scenes_state.json\`**: rastreador de retomada por cena (\`"pending" | "in_progress" | "compiled" | "rendered" | "done"\`). Ao iniciar o loop da Fase 2, sempre pule apenas cenas já marcadas como \`"done"\` com chunk MP4 válido em disco.

---

### FASE 1 — Global Inicial (1x por vídeo · Progresso 5% → 28%)
1. **Etapa 1 — Carregar Catálogos & Materializar Marca/Estilo (\`status: "downloading_assets"\` · 8%)**:
   - Busque \`GET ${stylesEndpoint}?id=${resolvedStyle.id}\` → grave \`projects/${params.projectId}/style.json\`.
   - Busque \`GET ${effectsEndpoint}\` → grave catálogo local de referência dos 45 efeitos.
   - Baixe apenas a logomarca (se necessária). **Zero download em massa.**
2. **Etapa 2 — Roteiro Humanizado + Mapa de Efeitos (\`status: "script_generation"\` · 14%)**:
   - Escreva o roteiro final em PT-BR natural (pronúncia \`${ttsPronunciation}\`, sem acelerar voz) já atribuindo **1 \`effectId\` distinto por cena de \`${sceneSize}s\`** (nunca repetir efeito consecutivo!) e preenchendo \`variablesOverride\` com texto real curto da marca.
3. **Etapa 3 — Narração Base Contínua + Timestamps (\`status: "tts_audio"\` · 20%)**:
   - Sintetize um único áudio contínuo (\`node-edge-tts\`, \`saveSubtitles: true\`, \`rate: "+0%"\`) gerando \`narration.mp3\` + \`narration_timeline.json\` (com \`words[]\` para legenda karaoke).
4. **Etapa 4 — Particionar Fila Oficial de Cenas (\`status: "script_generation"\` · 25%)**:
   - Execute \`node scripts/partition_video_scenes.js projects/${params.projectId} ${sceneSize}\` e enriqueça \`scenes_queue.json\` com \`effectId\` + \`variablesOverride\` de cada uma das \`N\` cenas + crie \`scenes_state.json\` com todas em \`"pending"\`.
5. **Etapa 5 — Checkpoint 1 (\`status: "awaiting_approval"\` · 28%, se Modo Manual)**:
   - Envie roteiro + tabela das \`N\` cenas (\`startSec–endSec | effectId | headline | spoken\`) na telemetria e pause executando \`node scripts/wait_for_approval.js ${params.jobId} ${params.jobToken}\`.

---

### FASE 2 — Loop Escalável da Fila de Cenas (\`for k = 1 .. N\` · Progresso 30% → 84%)
**Repita rigorosamente os 5 subpassos abaixo para CADA cena \`k\` em \`scenes_queue.json\` (uma por vez, nunca em bloco único gigante):**
6. **Subpasso 2.1 — Análise Semântica & Variáveis da Cena \`k/N\` (\`status: "compiling"\`)**:
   - Marque cena \`k\` como \`"in_progress"\` em \`scenes_state.json\`. Valide que 100% das variáveis do efeito \`effectId\` foram substituídas pela fala real da cena \`k\`.
7. **Subpasso 2.2 — Coleta Seletiva de Mídias da Cena \`k/N\` (\`status: "public_media_search"\` / \`"ai_media_generation"\`)**:
   - **Obrigatório em toda cena**: consulte primeiro \`GET ${mediaRoutesEndpoint}&category=<cat>\` (mídia privada da marca) e, se precisar de fotos/stickers contextuais, execute **\`scripts/fetch_public_media.js\`** (sem API key: **Openverse CC + Wikimedia Commons HD + Iconify Vector**) para preencher os \`[data-media-slot]\` (\`hero\`, \`card-1..3\`, \`sticker\`) sem repetir URL entre cenas — logando \`details: { type: "public_media_url", query, url, accepted, reason }\` na telemetria (ou gere via \`image-generator\` com \`aiDirectives.imagePromptPrefix\` se a cena exigir ilustração exclusiva).
8. **Subpasso 2.3 — Compilação Visual v4.2 (Brand Lock + Mídia Real) + Áudio Exato da Cena \`k/N\` (\`status: "compiling"\` / \`"sound_search"\`)**:
   - Compile a cena usando **\`scripts/compile_v4_video.js\` (\`compileV4Video\`)** — ele aplica o efeito v4.2 (\`360×640 → 1080×1920\`), injeta as imagens reais nos \`[data-media-slot]\`, aplica \`cssSkinOverride\` do estilo \`${resolvedStyle.id}\` SEM deformar layouts e trava **Brand Palette Lock** (\`--st-primary\`, \`--st-accent\` e \`#karaoke-bar .kw.active\` na paleta oficial da marca).
   - Gere o áudio da cena usando **\`scripts/v4_audio_builder.js\` (\`buildV4MasterAudio\`)** com \`silenceremove\` + \`maxDurationSec\` + SFX reais do efeito via \`${audioStreamBase}/<sfxAssetId>\`.
9. **Subpasso 2.4 — Render do Chunk \`chunks/scene_00k.mp4\` + QA Still (\`status: "rendering"\` / \`"qa_check"\`)**:
   - Renderize 1–2 stills de verificação (zero sobreposição, contraste legível), renderize \`chunks/scene_00k.mp4\` em \`1080×1920 @ 30fps\`, marque cena \`k\` como \`"done"\` em \`scenes_state.json\` e envie progresso proporcional \`30 + Math.round((k / N) * 52)%\` na telemetria!
10. **Etapa 10 — Checkpoint 2 (\`status: "awaiting_approval"\` · 84%, se Modo Manual)**:
    - Após concluir TODAS as \`N\` cenas da fila, envie o resumo bloco a bloco (\`1..N\`) e aguarde \`node scripts/wait_for_approval.js ${params.jobId} ${params.jobToken}\`.

---

### FASE 3 — Montagem Final, Thumbnail & Entrega (Progresso 88% → 100%)
11. **Etapa 11 — Encaixe Final + BGM + Master \`-14 LUFS\` (\`status: "rendering"\` · 90%)**:
    - Execute \`node scripts/concat_rendered_scenes.js projects/${params.projectId}\` para unir \`chunks/scene_001.mp4 .. scene_00N.mp4\`, aplicar a BGM favorita em \`0.16\` com sidechain ducking abaixo da narração e masterizar o MP4 final em \`-14 LUFS\`.
12. **Etapa 12 — Thumbnail no Estilo + Entrega Final (\`status: "qa_check"\` → \`"done"\` · 95% → 100%)**:
    - Gere \`thumbnail.jpg\` com IA seguindo \`aiDirectives.imagePromptPrefix\` do estilo \`${resolvedStyle.name}\` (fallback: \`node scripts/generate_code_thumbnail.js projects/${params.projectId} "${params.title}" "${brandName}"\`).
    - Suba \`output.mp4\` e \`thumbnail.jpg\` no Storage (Signed URLs) e envie \`POST ${telemetryUrl}\` com \`status: "done"\`, \`progress: 100\`, \`modelUsed\`, \`tokensUsed\`, \`inputTokens\`, \`outputTokens\`, \`durationMs\` e \`details: { type: "video_delivered", videoId: "${params.jobId}", outputUrl, thumbnailUrl }\`.

## [7. PRÓXIMO DA FILA]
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
