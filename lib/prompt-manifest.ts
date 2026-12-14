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

  return `# VIDEO TURBO — EXECUÇÃO LOCAL (JOB ${params.jobId})

## [JOB_TRACKING]
- JOB_ID: ${params.jobId}
- UID: ${params.uid}
- BRAND_ID: ${params.brandId}
- STYLE_ID: ${params.styleId}
- PROJECT_ID: ${params.projectId}
- LOG_ENDPOINT: ${telemetryUrl}
- JOB_TOKEN: ${params.jobToken}

> **Regra de Telemetria**: A cada etapa (\`downloading_assets\`, \`tts_audio\`, \`compiling\`, \`rendering\`, \`qa_check\`, \`done\`, \`failed\`), envie um POST JSON para \`LOG_ENDPOINT\` com \`jobToken\`:
\`\`\`powershell
curl.exe -s -X POST "${telemetryUrl}" -H "Content-Type: application/json" -d "{\\"uid\\":\\"${params.uid}\\",\\"brandId\\":\\"${params.brandId}\\",\\"jobToken\\":\\"${params.jobToken}\\",\\"status\\":\\"rendering\\",\\"progress\\":50,\\"step\\":\\"Renderizando frames\\",\\"level\\":\\"CMD\\",\\"command\\":\\"npx hyperframes render\\"}"
\`\`\`

## [MANIFEST / ASSETS NECESSÁRIOS]
Baixe apenas os arquivos abaixo sob demanda para \`c:\\Users\\Vaio\\Desktop\\Motions\` antes de compilar:
${assetLines}

## [BRIEFING DO VÍDEO]
- **Título**: ${params.title}
- **Descrição / Roteiro**:
${params.briefing}

## [PIPELINE DE EXECUÇÃO LOCAL]
1. Reporte \`downloading_assets\` e baixe os arquivos do \`[MANIFEST / ASSETS NECESSÁRIOS]\`.
2. Reporte \`tts_audio\` e gere a narração/áudio se aplicável.
3. Reporte \`compiling\` e monte \`projects/${params.projectId}/variables.json\` combinando \`brands/${params.brandId}/\` + \`styles/${params.styleId}/\`.
4. Reporte \`rendering\` e execute o render local (HyperFrames / Remotion / FFmpeg) enviando progresso de frames.
5. Reporte \`qa_check\`, valide o MP4 final e finalize com \`done\` (ou \`failed\` em caso de erro).
`;
}
