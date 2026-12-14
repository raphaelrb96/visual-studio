import { JobManifestAsset } from '@/types/job-queue';

export interface LocalPromptParams {
  jobId: string;
  jobToken: string;
  uid: string;
  brandId: string;
  styleId: string;
  projectId: string;
  title: string;
  briefing: string;
  manifestAssets: JobManifestAsset[];
  preflight?: {
    required_cli?: string[];
    required_npm?: string[];
    bootstrap_command?: string;
  };
  appUrl?: string;
}

export function buildLocalExecutionPrompt(params: LocalPromptParams): string {
  const baseUrl =
    params.appUrl ||
    (typeof window !== 'undefined' ? window.location.origin : null) ||
    process.env.NEXT_PUBLIC_APP_URL ||
    'http://localhost:3000';

  const telemetryUrl = `${baseUrl}/api/studio/jobs/${params.jobId}/telemetry`;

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

${preflightBlock}
## [MANIFEST / ASSETS NECESSÁRIOS]
Baixe apenas os arquivos abaixo sob demanda para \`c:\\Users\\Vaio\\Desktop\\Motions\` antes de compilar:
${assetLines}

## [BRIEFING DO VÍDEO]
- **Título**: ${params.title}
- **Descrição / Roteiro**:
${params.briefing}

## [DIRETRIZES CRIATIVAS, AUDIO SUAVE, LEGENDAS & THUMBNAIL]
- **Canvas Edge-to-Edge Obrigatório**: Renderize nativamente em \`1080x1920\` (9:16) ou \`1920x1080\` (16:9) preenchendo 100% da viewport (zero bordas vazias ou recorte em 1/4 de tela).
- **Sound Design Inteligente e Suave (Voz em 1º Plano)**:
  - Narração (\`pt-BR-ThalitaMultilingualNeural\`) limpa e nítida como camada principal.
  - BGM suave e musical (\`volume ~0.16\`, filtro \`lowpass=f=7500\` para não brigar com a voz, \`sidechaincompress\` ducking \`-12 dB\` durante a fala).
  - **SFX Coerentes e Sutis (\`volume 0.12–0.22\`, nunca estridentes)**: dispare SFX apenas quando houver ação visual real correspondente (ex.: \`whoosh_clean\` na transição, \`ui_tap\` no clique, \`pix_chime\` apenas na notificação Pix), sem poluição sonora.
- **Legendas Semânticas com Destaque**: Quebre frases por sentido/pontuação (nunca deixe vírgula solta no fim da linha), máximo 4–6 palavras por bloco e destaque 1–2 palavras-chave em \`#10B981\` (Esmeralda) ou \`#FBBF24\` (Âmbar) dentro da safe zone.
- **Zero Repetição de Mídia**: Use ativos distintos por cena (Vault + \`archive-org-visual-db\` + \`image-generator\`).
- **Thumbnail Obrigatória Antes de Finalizar**: Gere \`thumbnail.jpg\` (frame herói de alto contraste ou card de capa) antes de concluir o job e suba junto com o MP4 para o Storage (\`thumbnailUrl\`).

## [PIPELINE DE EXECUÇÃO LOCAL]
1. Reporte \`downloading_assets\` e baixe os arquivos do \`[MANIFEST / ASSETS NECESSÁRIOS]\`.
2. Reporte \`tts_audio\` e gere a narração/áudio suave (voz dominante + BGM \`lowpass\` ducked + SFX sutis \`0.12–0.22\`).
3. Reporte \`compiling\` e monte \`projects/${params.projectId}/variables.json\` combinando \`brands/${params.brandId}/\` + \`styles/${params.styleId}/\` em \`1080x1920\` edge-to-edge.
4. Reporte \`rendering\` e execute o render local (HyperFrames / Remotion / FFmpeg) enviando progresso de frames.
5. Reporte \`qa_check\`, gere \`thumbnail.jpg\`, valide o MP4 final + contact sheet, faça upload do MP4 + thumbnail e finalize com \`done\` antes de puxar o próximo da fila.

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
