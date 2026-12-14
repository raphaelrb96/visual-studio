import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { signStoragePath } from '@/lib/server/favorite-audio-resolver';

interface BootstrapCoreFile {
  type: string;
  localPath: string;
  storagePath: string;
  storageUrl?: string;
  sha256?: string;
  required?: boolean;
}

export async function GET(req: NextRequest) {
  try {
    const reqUrl = new URL(req.url);
    const { searchParams } = reqUrl;
    const uid = searchParams.get('uid');
    const token =
      searchParams.get('token') ||
      req.headers.get('x-bootstrap-token') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim() ||
      '';

    if (!uid || !token) {
      return NextResponse.json(
        { error: 'uid e token são obrigatórios' },
        { status: 400 }
      );
    }

    const userSnap = await adminDb.collection('users').doc(uid).get();
    if (!userSnap.exists) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 });
    }

    const userData = userSnap.data() || {};
    if (!userData.bootstrapToken || userData.bootstrapToken !== token) {
      return NextResponse.json({ error: 'bootstrapToken inválido' }, { status: 401 });
    }

    const bootSnap = await adminDb
      .collection('platform_config')
      .doc('studio_bootstrap')
      .get();

    if (!bootSnap.exists) {
      return NextResponse.json(
        { error: 'platform_config/studio_bootstrap não encontrado' },
        { status: 404 }
      );
    }

    const bootData = bootSnap.data() || {};
    const rawCoreFiles = Array.isArray(bootData.coreFiles)
      ? (bootData.coreFiles as BootstrapCoreFile[])
      : [];

    const coreFiles = await Promise.all(
      rawCoreFiles.map(async (f) => ({
        ...f,
        storageUrl: f.storagePath
          ? await signStoragePath(f.storagePath)
          : f.storageUrl || '',
      }))
    );

    const downloadLines = coreFiles
      .map(
        (f) =>
          `curl.exe -sL "${f.storageUrl}" -o "${f.localPath}"`
      )
      .join('\n');

    const ackUrl = `${reqUrl.origin}/api/studio/bootstrap/ack`;
    const version = String(bootData.version || '2.0.0');

    const promptText = `# VIDEO TURBO — INICIALIZAÇÃO DE AMBIENTE LOCAL (${version})

1. Execute o preflight de CLIs e pacotes NPM em \`preflight.bootstrapCommand\`.
2. Baixe os ${coreFiles.length} arquivos base para seus \`localPath\` exatos (criando diretórios com \`mkdir -p\` / \`New-Item -ItemType Directory -Force\`):
\`\`\`powershell
${downloadLines}
\`\`\`
3. Após gravar os arquivos, confirme a instalação enviando:
\`\`\`powershell
curl.exe -s -X POST "${ackUrl}" -H "Content-Type: application/json" -d "{\\"uid\\":\\"${uid}\\",\\"bootstrapToken\\":\\"${token}\\",\\"version\\":\\"${version}\\",\\"installedFilesCount\\":${coreFiles.length},\\"status\\":\\"ready\\"}"
\`\`\`
`;

    return NextResponse.json({
      protocol: bootData.protocol || 'video-turbo-bootstrap/v1',
      version,
      agentsMd: bootData.agentsMd || null,
      preflight: bootData.preflight || null,
      defaultVariables: bootData.defaultVariables || null,
      coreFiles,
      promptText,
    });
  } catch (err) {
    console.error('[GET /api/studio/bootstrap] error:', err);
    return NextResponse.json(
      { error: 'Erro ao carregar manifesto de bootstrap' },
      { status: 500 }
    );
  }
}
