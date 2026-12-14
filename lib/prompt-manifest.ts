import { JobManifestAsset } from '@/types/job-queue';
import type {
  BrandFavoriteAsset,
  ResolvedFavoriteAudio,
  UserBrandKit,
} from '@/lib/brands-db';
import type { PlannedJobRecord } from '@/lib/planning-db';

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
            return `[Bloco ${idx + 1} — ${b.act || b.id || 'Cena'} (${b.duration_hint_sec || 6}s)]
Narração (PT-BR): ${b.spoken || ''}${cutsStr}`;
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

  const approveUrl = `${baseUrl}/api/studio/jobs/${params.jobId}/approve?uid=${encodeURIComponent(params.uid)}&brandId=${encodeURIComponent(params.brandId)}&token=${encodeURIComponent(params.jobToken)}`;
  const manualBlock =
    params.executionMode === 'manual'
      ? `\n## [MODO MANUAL ATIVO — WORKFLOW DE 10 ETAPAS COM 3 CHECKPOINTS]\nVocê DEVE pausar nos Checkpoints 1, 2 e 3 usando \`status: "awaiting_approval"\` e aguardar \`node scripts/wait_for_approval.js ${params.jobId} ${params.jobToken}\` (ou \`GET ${approveUrl}\`) antes de prosseguir:\n- **Etapa 3 (Checkpoint 1 — \`script_approval\`)**: Envie apenas o **roteiro narrativo remodelado** (AINDA SEM LEGENDAS). Se \`decision === "changes_requested"\`, volte à Etapa 2 e regenere o roteiro com o \`feedback\`; se \`approved\`, aplique \`editedContent\` e só então gere as legendas semânticas.\n- **Etapa 6 (Checkpoint 2 — \`media_approval\`)**: Envie a lista das **>=3 imagens geradas por IA** (Etapa 4) + **referências públicas** (Etapa 5). Se \`changes_requested\`, volte à Etapa 5 (nova busca pública/regeneração); se \`approved\`, avance para a Etapa 7.\n- **Etapa 8 (Checkpoint 3 — \`sound_approval\`)**: Exiba a trilha sonora + todos os SFX selecionados na Etapa 7. Se \`changes_requested\`, volte à Etapa 7; se \`approved\`, avance para a Etapa 9.\n`
      : `\n## [MODO DE EXECUÇÃO: TURBO]\nExecute todas as 10 etapas em sequência automática sem pausar nos checkpoints.\n`;

  return `# VIDEO TURBO — EXECUÇÃO LOCAL (JOB ${params.jobId})

## [JOB_TRACKING]
- JOB_ID: ${params.jobId}
- UID: ${params.uid}
- BRAND_ID: ${params.brandId}
- STYLE_ID: ${params.styleId}
- PROJECT_ID: ${params.projectId}
- LOG_ENDPOINT: ${telemetryUrl}
- JOB_TOKEN: ${params.jobToken}

> **PASSO 0 — NOTIFICAÇÃO INICIAL OBRIGATÓRIA**: Assim que ler este prompt, dispare imediatamente o comando abaixo para avisar a plataforma que o trabalho saiu da Fase Zero e começou:
\`\`\`powershell
curl.exe -s -X POST "${telemetryUrl}" -H "Content-Type: application/json" -d "{\\"uid\\":\\"${params.uid}\\",\\"brandId\\":\\"${params.brandId}\\",\\"jobToken\\":\\"${params.jobToken}\\",\\"status\\":\\"downloading_assets\\",\\"progress\\":5,\\"step\\":\\"Trabalho iniciado pela IA local\\",\\"level\\":\\"INFO\\",\\"message\\":\\"Agente local conectado e iniciando execução\\"}"
\`\`\`

> **Regra de Telemetria Contínua**: A cada etapa (\`downloading_assets\`, \`tts_audio\`, \`compiling\`, \`rendering\`, \`qa_check\`, \`done\`, \`failed\`), envie um POST JSON para \`LOG_ENDPOINT\` com \`jobToken\`:
\`\`\`powershell
curl.exe -s -X POST "${telemetryUrl}" -H "Content-Type: application/json" -d "{\\"uid\\":\\"${params.uid}\\",\\"brandId\\":\\"${params.brandId}\\",\\"jobToken\\":\\"${params.jobToken}\\",\\"status\\":\\"rendering\\",\\"progress\\":50,\\"step\\":\\"Renderizando frames\\",\\"level\\":\\"CMD\\",\\"command\\":\\"npx hyperframes render\\"}"
\`\`\`

${preflightBlock}${manualBlock}
## [ASSETS FAVORITOS GLOBAIS & DESCRIÇÕES DE USO]
> **Regra Estrita de Mídias**:
> - **Mídias Privadas/Exclusivas da Marca** (\`users/{uid}/brands/${params.brandId}/assets\`): **TODAS** são enviadas no \`[MANIFEST]\` abaixo para a IA decidir qual usar em cada cena.
> - **Mídias Globais/Públicas** (\`assets/...\` / \`global_audio_assets\`): **SOMENTE** as marcadas como **favoritas** entram neste prompt. Nunca utilize URLs de assets globais não favoritados.
${favLines}

## [FAVORITE_AUDIO_MANIFEST — SFX & BGM OBRIGATÓRIOS]
Baixe e sincronize os áudios favoritos da marca (\`favoriteAudioIds\`) para \`c:\\Users\\Vaio\\Desktop\\Motions\` antes de mixar (SFX audível em \`0.32–0.45\`, BGM contínua em \`0.16\`):
${favAudioLines}

## [MANIFEST / ASSETS NECESSÁRIOS]
Baixe apenas os arquivos abaixo sob demanda para \`c:\\Users\\Vaio\\Desktop\\Motions\` antes de compilar:
${assetLines}

## [BRIEFING DO VÍDEO]
- **Título**: ${params.title}
- **Descrição / Roteiro**:
${resolvedBriefing}

## [DIRETRIZES UNIVERSAIS DO MOTOR — MICRO-CENAS 1.0s & KARAOKE NA PALETA DA MARCA]
- **Paleta Dinâmica da Marca (\`brands/${params.brandId}/palette.json\`)**: Leia dinamicamente as cores da marca (\`primary\`, \`accent\`, \`highlight\`, \`surfaces\`) sem hardcodar valores de outra marca.
- **Regra Universal \`dynamic_1s_microcuts\` ("1 Segundo = 1 Acontecimento" — ZERO SLIDESHOW DE FOTOS)**:
  - **Proibido fazer slideshow estático trocando fotos em tela cheia a cada 1s!**
  - Use **Cena Base + Camadas Animadas** aplicando obrigatoriamente o Style Pack \`styles/${params.styleId}\` e presets de movimento: mantenha o cenário base por \`3.0s–4.0s\` com movimento de câmera contínuo (\`ken burns\` / \`parallax\`) enquanto **a cada \`1.0s\` entram novos elementos animados em camadas** (cards UI, badges, tipografia cinética, contadores, recortes, light sweeps) + **1 SFX favorito sincronizado** (\`0.32–0.45\`).
- **Acentos & UTF-8 Impecáveis**: Use \`<meta charset="UTF-8" />\` e fontes com suporte completo a acentuação PT-BR (\`á, é, í, ó, ú, ã, õ, ç\`) em todo HTML/SVG/ASS — **proibido deformar palavras com acento**.
- **Narração em Velocidade Natural**: Use \`rate: "+0%"\` ou \`"+2%"\` (nunca acelerada/corrida).
- **Legenda Animada Interativa (\`word_focus_karaoke\`)**:
  - Extraia \`words[]\` com timestamps do \`node-edge-tts\` (\`saveSubtitles: true\`) e renderize legenda palavra por palavra (\`is-active\` com destaque de cor + escala) usando dinamicamente as cores de \`brand.palette\`.
- **Autonomia Criativa + Telemetria Rica**:
  1. **Remodele a Narrativa** (\`humanizer-copy\` / \`video-script-architect\`) em micro-blocos com marcações explícitas de \`visual_intent\`, \`motion_fx\`, \`transition\` e \`sfxRole\`.
  2. **Sound Design**: 1 BGM favorita contínua (\`volume ~0.16\`, sidechain ducking) + **1 SFX favorito por micro-cena de 1s** (\`volume 0.32–0.45\`), normalizado a \`-14 LUFS\`.
  3. **Telemetria Rica**: Em cada imagem IA (\`1/3\`, \`2/3\`, \`3/3\`) envie \`details: { type: "ai_image_input", index, total, prompt, visualIntent, localPath }\`; em cada URL pública avaliada envie \`details: { type: "public_media_url", query, url, accepted, reason, localPath }\`.

## [REGRAS ESTRITAS DE CONTEXTUALIZAÇÃO DE MÍDIA (ETAPAS 4 E 5)]
- **Etapa 4 (\`image-generator\`)**: Cada imagem gerada deve ilustrar **literalmente** o \`visual_intent\` da micro-cena no universo real do negócio/marca, mantendo a paleta da marca na direção de arte/iluminação — **proibido gerar imagens 3D sci-fi/abstratas desconexas**.
- **Etapa 5 (\`archive-org-visual-db\`)**: Só aceite mídias públicas modernas e 100% aderentes ao contexto comercial. **Proibido usar clipes vintage/aleatórios fora de contexto**; descarte e complete com fotos reais da marca ou \`image-generator\` contextual.
- **Checkpoint 2 (\`media_approval\`)**: No Modo Manual, exiba obrigatoriamente a tabela \`[Micro-cena / Segundo | Fala | Mídia Escolhida | Justificativa de Contexto]\`.

## [PIPELINE DE EXECUÇÃO LOCAL — 10 ETAPAS]
1. **Etapa 1 — Início & Fila**: Reporte \`downloading_assets\` (5%) e baixe os ativos do \`[MANIFEST]\` + \`[FAVORITE_AUDIO_MANIFEST]\`.
2. **Etapa 2 — Geração de Roteiro (1s Micro-cuts)**: Reporte \`script_generation\` (15%) e remodele a copy narrativa com \`micro_scenes_1s[]\` (ainda sem gerar legendas).
3. **Etapa 3 — Checkpoint 1 (Roteiro)**: No Modo Manual, reporte \`awaiting_approval\` (\`script_approval\`). Se rejeitado, volte à Etapa 2. Após aprovado, gere as legendas word-focus karaoke.
4. **Etapa 4 — Geração de Mídias com IA**: Reporte \`ai_media_generation\` (30%) e gere **pelo menos 3 imagens contextuais inéditas** registrando \`details.type = "ai_image_input"\` com o prompt exato de cada uma.
5. **Etapa 5 — Busca de Referências Públicas**: Reporte \`public_media_search\` (40%) e busque B-rolls modernos/aderentes registrando cada URL avaliada em \`details.type = "public_media_url"\` (\`accepted\`, \`reason\`).
6. **Etapa 6 — Checkpoint 2 (Mídias)**: No Modo Manual, reporte \`awaiting_approval\` (\`media_approval\`) exibindo a tabela \`[Micro-cena / Segundo | Fala | Mídia Escolhida | Justificativa de Contexto]\`.
7. **Etapa 7 — Buscador de Sons & Trilhas**: Reporte \`sound_search\` (55%) e sincronize os \`favoriteAudioIds\` da marca (\`scripts/sync_favorite_audio.js\` + \`details.type = "favorite_audio_sync"\`).
8. **Etapa 8 — Checkpoint 3 (Sons & Efeitos)**: No Modo Manual, reporte \`awaiting_approval\` (\`sound_approval\`) exibindo a trilha BGM e o mapa de SFX por micro-cena de \`1.0s\`.
9. **Etapa 9 — Síntese, Compilação & Render**: Reporte \`tts_audio\` (65%) → \`compiling\` (75%) → \`rendering\` (85%) → \`qa_check\` (95%), compile com \`scripts/microscene_audio_builder.js\` + \`scripts/compile_microscene_video.js\` em \`1080x1920\` com micro-cenas de \`1.0s\` e legenda karaoke na paleta da marca, gere \`thumbnail.jpg\` + contact sheet.
10. **Etapa 10 — Entrega Pronta**: Suba MP4 + \`thumbnail.jpg\` (Signed URLs), envie \`done\` (100%) e consulte o próximo da fila.

## [PASSO FINAL — VERIFICAR PRÓXIMO DA FILA]
Imediatamente após finalizar este vídeo (\`status: "done"\`), consulte a fila para ver se há outro trabalho aguardando e execute o \`promptText\` retornado automaticamente em sequência:
\`\`\`powershell
curl.exe -s "${baseUrl}/api/studio/jobs/next?uid=${params.uid}&brandId=${params.brandId}&token=${params.jobToken}"
\`\`\`
Se \`hasNext\` for \`true\`, execute o próximo trabalho usando o \`job.promptText\` retornado (disparando o PASSO 0 dele primeiro). Se \`hasNext\` for \`false\`, encerre o lote.
`;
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
