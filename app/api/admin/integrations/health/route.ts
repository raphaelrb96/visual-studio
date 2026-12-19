import { NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { adminDb, getAdminBucket } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import {
  resolveVaultSecret,
  saveVaultTestResult,
  type IntegrationId,
} from '@/lib/admin/integrations-vault';

export const dynamic = 'force-dynamic';
const execFileAsync = promisify(execFile);

async function testSingle(id: IntegrationId): Promise<{
  id: IntegrationId;
  status: 'ok' | 'warn' | 'error';
  latencyMs: number;
  message: string;
}> {
  const started = Date.now();
  try {
    if (id === 'firebase_firestore') {
      await adminDb.collection('platform_config').limit(1).get();
      return { id, status: 'ok', latencyMs: Date.now() - started, message: 'Firestore conectado' };
    }
    if (id === 'firebase_storage') {
      const [files] = await getAdminBucket().getFiles({ maxResults: 1 });
      return {
        id,
        status: 'ok',
        latencyMs: Date.now() - started,
        message: `Bucket acessível (${files.length} amostra)`,
      };
    }
    if (id === 'gemini') {
      const { secret } = await resolveVaultSecret('gemini', 'GEMINI_API_KEY');
      if (!secret) return { id, status: 'warn', latencyMs: 0, message: 'Chave não configurada' };
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(secret)}`
      );
      return {
        id,
        status: res.ok ? 'ok' : 'error',
        latencyMs: Date.now() - started,
        message: res.ok ? 'Gemini API respondeu 200 OK' : `HTTP ${res.status}`,
      };
    }
    if (id === 'ffmpeg_runtime') {
      const { stdout } = await execFileAsync('ffmpeg', ['-version'], { timeout: 4000 });
      const firstLine = (stdout || '').split('\n')[0]?.trim() || 'FFmpeg OK';
      return { id, status: 'ok', latencyMs: Date.now() - started, message: firstLine };
    }
    if (id === 'iconify_cc0') {
      const res = await fetch('https://api.iconify.design/search?query=rocket&limit=1');
      return {
        id,
        status: res.ok ? 'ok' : 'error',
        latencyMs: Date.now() - started,
        message: res.ok ? 'Iconify CC0 API OK' : `HTTP ${res.status}`,
      };
    }
    if (id === 'archive_org') {
      const res = await fetch('https://archive.org/advancedsearch.php?q=mediatype:movies&rows=1&output=json');
      return {
        id,
        status: res.ok ? 'ok' : 'error',
        latencyMs: Date.now() - started,
        message: res.ok ? 'Internet Archive API OK' : `HTTP ${res.status}`,
      };
    }
    return { id, status: 'ok', latencyMs: Date.now() - started, message: 'Conector pronto' };
  } catch (err) {
    return {
      id,
      status: 'error',
      latencyMs: Date.now() - started,
      message: err instanceof Error ? err.message.slice(0, 140) : 'Erro de conexão',
    };
  }
}

export async function POST(request: Request) {
  try {
    await requireSuperAdmin(request);
    const body = (await request.json().catch(() => ({}))) as { id?: IntegrationId };

    const targets: IntegrationId[] = body.id
      ? [body.id]
      : ['gemini', 'firebase_firestore', 'firebase_storage', 'ffmpeg_runtime', 'iconify_cc0', 'archive_org'];

    const results = await Promise.all(targets.map((t) => testSingle(t)));
    await Promise.all(results.map((r) => saveVaultTestResult(r).catch(() => {})));

    return NextResponse.json({ ok: true, results });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Health check failed' }, { status: 500 });
  }
}
