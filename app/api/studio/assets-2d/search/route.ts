import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface IconifySearchResponse {
  icons?: string[];
  total?: number;
  collections?: Record<string, { name?: string; license?: { title?: string; spdx?: string } }>;
}

const ICONIFY_API = 'https://api.iconify.design';

const FEATURED_FALLBACK_ICONS = [
  'lucide:clapperboard',
  'lucide:sparkles',
  'lucide:rocket',
  'lucide:video',
  'lucide:mic',
  'lucide:camera',
  'lucide:laptop',
  'lucide:smartphone',
  'lucide:trending-up',
  'lucide:trophy',
  'lucide:lightbulb',
  'lucide:megaphone',
  'lucide:book-open',
  'lucide:check-circle-2',
  'lucide:layers',
  'lucide:zap',
  'lucide:globe',
  'lucide:play-circle',
  'lucide:cpu',
  'lucide:palette',
  'lucide:music',
  'lucide:award',
  'lucide:target',
  'lucide:shield-check',
];

function sanitizeIconifySvg(raw: string): string {
  // Remove scripts/event handlers for safe SVG embedding inside our 2D runtime
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '')
    .trim();
}

/**
 * GET /api/studio/assets-2d/search?query=camera&limit=24
 * GET /api/studio/assets-2d/search?resolveIcon=lucide:rocket
 *
 * Buscador 100% gratuito, sem API Key, conectado à Iconify API (200.000+ vetores CC0/MIT).
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const resolveIcon = (searchParams.get('resolveIcon') || '').trim();

    if (resolveIcon) {
      if (!/^[a-z0-9-]+:[a-z0-9-]+$/i.test(resolveIcon)) {
        return NextResponse.json({ error: 'Identificador de ícone inválido.' }, { status: 400 });
      }
      const [prefix, name] = resolveIcon.split(':');
      const svgUrl = `${ICONIFY_API}/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg?width=128&height=128`;
      const res = await fetch(svgUrl, {
        headers: { Accept: 'image/svg+xml' },
        next: { revalidate: 3600 },
      });
      if (!res.ok) {
        return NextResponse.json({ error: 'Não foi possível carregar o SVG no Iconify.' }, { status: 502 });
      }
      const svgMarkup = sanitizeIconifySvg(await res.text());
      return NextResponse.json({
        iconId: resolveIcon,
        prefix,
        name,
        svgUrl,
        svgMarkup,
        sourceCredit: `Iconify (${prefix}) · Open Source CC0/MIT`,
      });
    }

    const query = (searchParams.get('query') || '').trim();
    const limit = Math.max(6, Math.min(48, Number(searchParams.get('limit') || 24)));

    if (!query) {
      return NextResponse.json({
        query: '',
        total: FEATURED_FALLBACK_ICONS.length,
        items: FEATURED_FALLBACK_ICONS.slice(0, limit).map((id) => {
          const [prefix, name] = id.split(':');
          return {
            id,
            prefix,
            name,
            label: name.replace(/-/g, ' '),
            collectionName: 'Lucide Open Source',
            license: 'ISC / MIT',
            previewUrl: `${ICONIFY_API}/${prefix}/${name}.svg?color=%23E4E4E7&width=64&height=64`,
          };
        }),
      });
    }

    const url = `${ICONIFY_API}/search?query=${encodeURIComponent(query)}&limit=${limit}`;
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 1800 },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Falha ao consultar o catálogo Iconify CC0.', items: [] },
        { status: 502 }
      );
    }

    const data = (await res.json()) as IconifySearchResponse;
    const collections = data.collections || {};
    const icons = Array.isArray(data.icons) ? data.icons : [];

    const items = icons.map((id) => {
      const [prefix = 'lucide', name = id] = id.split(':');
      const col = collections[prefix];
      return {
        id,
        prefix,
        name,
        label: name.replace(/[-_]/g, ' '),
        collectionName: col?.name || prefix,
        license: col?.license?.spdx || col?.license?.title || 'Open Source',
        previewUrl: `${ICONIFY_API}/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg?color=%23E4E4E7&width=64&height=64`,
      };
    });

    return NextResponse.json({
      query,
      total: data.total ?? items.length,
      items,
    });
  } catch (err) {
    console.error('[assets-2d/search] error:', err);
    return NextResponse.json(
      { error: 'Erro ao buscar vetores 2D gratuitos.', items: [] },
      { status: 500 }
    );
  }
}
