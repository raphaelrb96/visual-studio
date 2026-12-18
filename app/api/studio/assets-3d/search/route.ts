import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const POLYHAVEN_HEADERS = {
  'User-Agent': 'VisualStudioAI/7.0 (https://videoturbo.app)',
  Accept: 'application/json',
};

type PolyHavenType = 'hdris' | 'models' | 'textures';

interface PolyHavenRawAsset {
  name?: string;
  categories?: string[];
  tags?: string[];
  download_count?: number;
}

const polyCache = new Map<
  PolyHavenType,
  { ts: number; data: Record<string, PolyHavenRawAsset> }
>();

const CACHE_TTL_MS = 30 * 60 * 1000;

async function getPolyHavenCatalog(type: PolyHavenType) {
  const cached = polyCache.get(type);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }
  const res = await fetch(`https://api.polyhaven.com/assets?type=${type}`, {
    headers: POLYHAVEN_HEADERS,
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`Poly Haven HTTP ${res.status}`);
  }
  const data = (await res.json()) as Record<string, PolyHavenRawAsset>;
  polyCache.set(type, { ts: Date.now(), data });
  return data;
}

/**
 * GET /api/studio/assets-3d/search
 * Conector gratuito e sem API key para assets 3D CC0:
 * - source=polyhaven (default): type=hdris | models | textures, query=..., limit=16
 *   - resolveId=<id>: resolve URLs exatas via api.polyhaven.com/files/{id}
 * - source=ambientcg: busca materiais PBR CC0 via ambientcg.com/api/v2/full_json
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const source = (searchParams.get('source') || 'polyhaven').toLowerCase();
    const resolveId = (searchParams.get('resolveId') || '').trim();

    if (source === 'polyhaven' && resolveId) {
      const filesRes = await fetch(
        `https://api.polyhaven.com/files/${encodeURIComponent(resolveId)}`,
        { headers: POLYHAVEN_HEADERS, cache: 'no-store' }
      );
      if (!filesRes.ok) {
        return NextResponse.json(
          { ok: false, error: `Asset ${resolveId} não encontrado na Poly Haven.` },
          { status: 404 }
        );
      }
      const filesJson = (await filesRes.json()) as Record<string, Record<string, Record<string, { url?: string }>>>;
      const hdri1kUrl = filesJson?.hdri?.['1k']?.hdr?.url || null;
      const gltf1kUrl = filesJson?.gltf?.['1k']?.gltf?.url || null;
      const diffuse1kUrl =
        filesJson?.Diffuse?.['1k']?.jpg?.url ||
        filesJson?.diff?.['1k']?.jpg?.url ||
        null;
      const normal1kUrl =
        filesJson?.nor_gl?.['1k']?.jpg?.url ||
        filesJson?.Normal?.['1k']?.jpg?.url ||
        null;
      const rough1kUrl =
        filesJson?.Rough?.['1k']?.jpg?.url ||
        filesJson?.arm?.['1k']?.jpg?.url ||
        null;

      return NextResponse.json({
        ok: true,
        id: resolveId,
        hdri1kUrl,
        gltf1kUrl,
        pbrMaps: {
          diffuse: diffuse1kUrl,
          normal: normal1kUrl,
          roughness: rough1kUrl,
        },
      });
    }

    if (source === 'ambientcg') {
      const query = (searchParams.get('query') || searchParams.get('q') || '').trim();
      const limit = Math.min(24, Math.max(4, Number(searchParams.get('limit') || 12)));
      const url = `https://ambientcg.com/api/v2/full_json?type=Material&limit=${limit}${
        query ? `&q=${encodeURIComponent(query)}` : ''
      }`;
      const res = await fetch(url, { headers: POLYHAVEN_HEADERS, cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`ambientCG HTTP ${res.status}`);
      }
      const json = (await res.json()) as {
        foundAssets?: Array<{
          assetId: string;
          displayName?: string;
          category?: string;
          tags?: string[];
          previewImage?: Record<string, string>;
        }>;
      };
      const items = (json.foundAssets || []).map((a) => ({
        id: a.assetId,
        name: a.displayName || a.assetId,
        source: 'ambientcg',
        license: 'CC0',
        categories: a.category ? [a.category] : [],
        tags: a.tags || [],
        thumbUrl:
          a.previewImage?.['256-PNG'] ||
          a.previewImage?.['256-JPG-242424'] ||
          Object.values(a.previewImage || {})[0] ||
          '',
      }));
      return NextResponse.json({ ok: true, source: 'ambientcg', results: items, count: items.length });
    }

    // Default: Poly Haven (hdris, models, textures)
    const rawType = (searchParams.get('type') || 'models').toLowerCase();
    const type: PolyHavenType =
      rawType === 'hdris' || rawType === 'textures' ? rawType : 'models';
    const query = (searchParams.get('query') || searchParams.get('q') || '').trim().toLowerCase();
    const limit = Math.min(36, Math.max(4, Number(searchParams.get('limit') || 16)));

    const catalog = await getPolyHavenCatalog(type);
    const entries = Object.entries(catalog)
      .filter(([id, meta]) => {
        if (!query) return true;
        const haystack = `${id} ${meta.name || ''} ${(meta.categories || []).join(' ')} ${(meta.tags || []).join(' ')}`.toLowerCase();
        return query.split(/\s+/).every((token) => haystack.includes(token));
      })
      .sort((a, b) => (b[1].download_count || 0) - (a[1].download_count || 0))
      .slice(0, limit);

    const results = entries.map(([id, meta]) => ({
      id,
      name: meta.name || id.replace(/_/g, ' '),
      type,
      source: 'polyhaven',
      license: 'CC0',
      categories: meta.categories || [],
      tags: (meta.tags || []).slice(0, 6),
      thumbUrl: `https://cdn.polyhaven.com/asset_img/thumbs/${encodeURIComponent(id)}.png?height=240`,
      hdriUrl:
        type === 'hdris'
          ? `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/${encodeURIComponent(id)}_1k.hdr`
          : undefined,
      gltfUrl:
        type === 'models'
          ? `https://dl.polyhaven.org/file/ph-assets/Models/gltf/1k/${encodeURIComponent(id)}/${encodeURIComponent(id)}_1k.gltf`
          : undefined,
    }));

    return NextResponse.json({
      ok: true,
      source: 'polyhaven',
      credit: 'Powered by Poly Haven (CC0)',
      type,
      results,
      count: results.length,
    });
  } catch (err) {
    console.error('[GET /api/studio/assets-3d/search] Erro:', err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro ao buscar assets 3D CC0' },
      { status: 500 }
    );
  }
}
