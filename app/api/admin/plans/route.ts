import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';

export const dynamic = 'force-dynamic';

const DOC_REF_PATH = 'platform_config/plans_and_flags';

const DEFAULT_CONFIG = {
  plans: [
    { id: 'free', name: 'Free', videosPerMonth: 5, ttsMinutes: 5, maxResolution: '9:16', aiEnabled: true },
    { id: 'pro', name: 'Pro', videosPerMonth: 50, ttsMinutes: 60, maxResolution: '16:9', aiEnabled: true },
    { id: 'enterprise', name: 'Enterprise', videosPerMonth: 500, ttsMinutes: 600, maxResolution: '16:9', aiEnabled: true },
  ],
  flags: {
    enable25dWorlds: true,
    enableBatchRender: true,
    enableUniversalPromptStudio: true,
    maintenanceMode: false,
  },
};

export async function GET() {
  try {
    const snap = await adminDb.doc(DOC_REF_PATH).get();
    if (!snap.exists) {
      return NextResponse.json(DEFAULT_CONFIG);
    }
    return NextResponse.json({ ...DEFAULT_CONFIG, ...snap.data() });
  } catch {
    return NextResponse.json(DEFAULT_CONFIG);
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    await adminDb.doc(DOC_REF_PATH).set(
      {
        plans: body.plans || DEFAULT_CONFIG.plans,
        flags: body.flags || DEFAULT_CONFIG.flags,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro ao salvar planos' },
      { status: 500 }
    );
  }
}
