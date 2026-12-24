import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export interface StudioAudioCatalogItem {
  id: string;
  name: string;
  filename: string;
  category: 'bgm' | 'sfx' | 'narration';
  role: string;
  description?: string;
  url: string;
  durationSec: number;
  isFavorite: boolean;
  scope: 'global' | 'brand';
}

function inferAudioCategory(data: Record<string, unknown>): 'bgm' | 'sfx' | 'narration' {
  const rawType = String(
    data.category || data.fileType || data.kind || data.role || data.sfxRole || ''
  ).toLowerCase();
  const filename = String(data.filename || data.name || '').toLowerCase();
  const combined = `${rawType} ${filename}`;

  if (/narra|voice|voz|tts|speech/.test(combined)) return 'narration';
  if (/bgm|music|trilha|soundtrack|beat|loop|ambient/.test(combined)) return 'bgm';
  return 'sfx';
}

function inferDefaultDuration(category: 'bgm' | 'sfx' | 'narration'): number {
  if (category === 'bgm') return 30;
  if (category === 'narration') return 5;
  return 0.8;
}

/**
 * GET /api/studio/audio
 * Catálogo Cloud-First de ativos de áudio (global_audio_assets + áudios da marca opcional).
 * Usado pelo CatalogAssetDrawer do Super Editor de Vídeos e pela Cirurgia IA Granular.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const uid = searchParams.get('uid')?.trim() || '';
    const brandId = searchParams.get('brandId')?.trim() || '';
    const categoryFilter = searchParams.get('category')?.trim().toLowerCase() || '';

    const items: StudioAudioCatalogItem[] = [];
    const seenIds = new Set<string>();

    // 1. Ativos globais de áudio na nuvem (global_audio_assets)
    const globalSnap = await adminDb
      .collection('global_audio_assets')
      .limit(250)
      .get()
      .catch(() => null);

    if (globalSnap) {
      for (const docSnap of globalSnap.docs) {
        const d = (docSnap.data() || {}) as Record<string, unknown>;
        if (d.isActive === false) continue;

        const id = docSnap.id;
        const category = inferAudioCategory(d);
        const filename = String(d.filename || d.name || d.title || id);
        const name = String(d.name || d.title || filename.replace(/\.[^.]+$/, ''));
        const role = String(d.role || d.sfxRole || d.category || category);
        const rawDur = Number(d.durationSec ?? d.duration ?? 0);
        const durationSec =
          Number.isFinite(rawDur) && rawDur > 0.05
            ? Number(rawDur.toFixed(3))
            : inferDefaultDuration(category);

        const directUrl =
          typeof d.url === 'string' && d.url.startsWith('http')
            ? d.url
            : typeof d.audioUrl === 'string' && d.audioUrl.startsWith('http')
              ? d.audioUrl
              : `/api/studio/effects/audio/${encodeURIComponent(id)}`;

        seenIds.add(id);
        items.push({
          id,
          name,
          filename,
          category,
          role,
          description: typeof d.description === 'string' ? d.description : `${role} · ${durationSec.toFixed(2)}s`,
          url: directUrl,
          durationSec,
          isFavorite: Boolean(d.isFavorite || d.favorite),
          scope: 'global',
        });
      }
    }

    // 2. Ativos de áudio específicos da marca do usuário (opcional)
    if (uid && brandId) {
      const brandSnap = await adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(brandId)
        .collection('assets')
        .limit(120)
        .get()
        .catch(() => null);

      if (brandSnap) {
        for (const docSnap of brandSnap.docs) {
          if (seenIds.has(docSnap.id)) continue;
          const d = (docSnap.data() || {}) as Record<string, unknown>;
          if (d.isActive === false) continue;
          const fileType = String(d.fileType || d.type || '').toLowerCase();
          if (!/audio|music|sfx|mp3|wav|ogg/.test(fileType)) continue;

          const url = typeof d.url === 'string' ? d.url : '';
          if (!url) continue;

          const category = inferAudioCategory(d);
          const filename = String(d.filename || d.name || docSnap.id);
          const rawDur = Number(d.durationSec ?? d.duration ?? 0);
          const durationSec =
            Number.isFinite(rawDur) && rawDur > 0.05
              ? Number(rawDur.toFixed(3))
              : inferDefaultDuration(category);

          seenIds.add(docSnap.id);
          items.push({
            id: docSnap.id,
            name: String(d.name || filename.replace(/\.[^.]+$/, '')),
            filename,
            category,
            role: String(d.role || fileType || category),
            description: `Marca · ${durationSec.toFixed(2)}s`,
            url,
            durationSec,
            isFavorite: Boolean(d.isFavorite || d.favorite),
            scope: 'brand',
          });
        }
      }
    }

    const filtered = categoryFilter
      ? items.filter((item) => item.category === categoryFilter)
      : items;

    // Favoritos primeiro, depois ordem alfabética
    filtered.sort((a, b) => {
      const favDiff = Number(b.isFavorite) - Number(a.isFavorite);
      if (favDiff !== 0) return favDiff;
      return a.name.localeCompare(b.name, 'pt-BR');
    });

    return NextResponse.json({
      assets: filtered,
      items: filtered,
      total: filtered.length,
    });
  } catch (err) {
    console.error('[GET /api/studio/audio] error:', err);
    return NextResponse.json(
      { error: 'Falha ao carregar catálogo de áudio na nuvem.', assets: [], items: [] },
      { status: 500 }
    );
  }
}
