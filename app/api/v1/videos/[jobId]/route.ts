import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { PublicApiAuthError, requirePublicApiKey } from '@/lib/server/public-api-auth';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  context: { params: { jobId: string } }
) {
  try {
    const auth = await requirePublicApiKey(request, { requiredScope: 'videos:read' });
    const jobId = context.params.jobId;
    const { searchParams } = new URL(request.url);
    const brandId = searchParams.get('brandId')?.trim() || 'default';

    const snap = await adminDb
      .collection('users')
      .doc(auth.ownerUid)
      .collection('brands')
      .doc(brandId)
      .collection('jobs')
      .doc(jobId)
      .get();

    if (!snap.exists) {
      return NextResponse.json({ error: 'Job não encontrado.' }, { status: 404 });
    }

    const d = snap.data() || {};
    return NextResponse.json({
      jobId: snap.id,
      status: d.status || 'queued',
      progress: Number(d.progress || 0),
      currentStep: d.currentStep || '',
      outputUrl: d.outputUrl || null,
      thumbnailUrl: d.thumbnailUrl || null,
    });
  } catch (err) {
    if (err instanceof PublicApiAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro ao consultar status do vídeo.' }, { status: 500 });
  }
}
