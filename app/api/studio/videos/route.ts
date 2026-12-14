import { NextResponse } from 'next/server';

export interface RenderedVideoItem {
  id: string;
  title: string;
  styleId: string | null;
  styleLabel: string;
  videoUrl: string;
  sizeBytes: number;
  sizeLabel: string;
  aspectRatio: string;
  updatedAt: string;
}

// Endpoint legado desativado para garantir isolamento multi-tenant.
// Os vídeos renderizados devem ser lidos exclusivamente do Firestore (render_jobs) por uid.
export async function GET() {
  return NextResponse.json({ videos: [] }, { status: 200 });
}
