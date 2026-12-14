import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import { getStylePackDetails, getStyleRegistry } from '@/lib/style-registry';

function normalizePreviewUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith('/media/')) {
    return `/api/media/${url.replace(/^\/media\//, '')}`;
  }
  return url;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const styleId = searchParams.get('id');

    if (styleId) {
      try {
        const docSnap = await adminDb.collection('styles').doc(styleId).get();
        if (docSnap.exists) {
          const data = docSnap.data() || {};
          return NextResponse.json(
            {
              entry: {
                ...data,
                id: docSnap.id,
                preview_video: normalizePreviewUrl(data.preview_video),
              },
              tokens: data.tokens || null,
              variablesSchema: data.variablesSchema || null,
            },
            { status: 200 }
          );
        }
      } catch {}

      const details = getStylePackDetails(styleId);
      if (!details) {
        return NextResponse.json(
          { error: `Estilo "${styleId}" não encontrado.` },
          { status: 404 }
        );
      }
      return NextResponse.json(details, { status: 200 });
    }

    try {
      const snap = await adminDb.collection('styles').get();
      if (!snap.empty) {
        const styles = snap.docs.map((d) => {
          const data = d.data();
          return {
            ...data,
            id: d.id,
            preview_video: normalizePreviewUrl(data.preview_video),
          };
        });
        return NextResponse.json({ source: 'firestore', styles }, { status: 200 });
      }
    } catch {}

    const registry = getStyleRegistry();
    return NextResponse.json({ source: 'local', ...registry }, { status: 200 });
  } catch (error) {
    console.error('[GET /api/studio/styles] Erro ao carregar estilos:', error);
    return NextResponse.json(
      { error: 'Erro interno ao carregar catálogo de estilos.' },
      { status: 500 }
    );
  }
}
