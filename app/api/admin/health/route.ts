import { NextResponse } from 'next/server';
import { adminDb, adminStorage } from '@/app/lib/firebase-admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const checks: Array<{
    id: string;
    name: string;
    status: 'operational' | 'degraded' | 'offline';
    latencyMs: number;
    detail: string;
  }> = [];

  // 1. Firestore check
  const fsStart = Date.now();
  try {
    await adminDb.collection('platform_config').limit(1).get();
    checks.push({
      id: 'firestore',
      name: 'Cloud Firestore',
      status: 'operational',
      latencyMs: Date.now() - fsStart,
      detail: 'Leitura e conexão Admin SDK operacionais.',
    });
  } catch (err) {
    checks.push({
      id: 'firestore',
      name: 'Cloud Firestore',
      status: 'offline',
      latencyMs: Date.now() - fsStart,
      detail: err instanceof Error ? err.message : 'Falha ao conectar no Firestore',
    });
  }

  // 2. Firebase Storage check
  const stStart = Date.now();
  try {
    const bucket = adminStorage.bucket();
    const [exists] = await bucket.exists();
    checks.push({
      id: 'storage',
      name: 'Firebase Storage',
      status: exists ? 'operational' : 'degraded',
      latencyMs: Date.now() - stStart,
      detail: exists ? `Bucket ${bucket.name} acessível.` : 'Bucket não encontrado.',
    });
  } catch (err) {
    checks.push({
      id: 'storage',
      name: 'Firebase Storage',
      status: 'offline',
      latencyMs: Date.now() - stStart,
      detail: err instanceof Error ? err.message : 'Falha ao acessar Storage',
    });
  }

  // 3. Gemini API Key check
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY);
  checks.push({
    id: 'gemini',
    name: 'Gemini API',
    status: hasGeminiKey ? 'operational' : 'degraded',
    latencyMs: 1,
    detail: hasGeminiKey
      ? 'Chave de API configurada no ambiente.'
      : 'GEMINI_API_KEY não detectada no env (verifique o Cofre de Integrações).',
  });

  // 4. Render Engine / Next.js Runtime
  checks.push({
    id: 'runtime',
    name: 'Next.js Runtime & Render Engine',
    status: 'operational',
    latencyMs: 1,
    detail: `Node ${process.version} · Memória RSS ${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`,
  });

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    checks,
  });
}
