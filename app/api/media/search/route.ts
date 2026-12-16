import { NextRequest, NextResponse } from 'next/server';

export interface PublicMediaResult {
  id: string;
  title: string;
  type: 'image' | 'sticker' | 'video';
  kind: 'photo' | 'sticker' | 'broll';
  thumb: string;
  url: string;
  width?: number;
  height?: number;
  source: string;
  license?: string;
  creator?: string;
}

const PT_TO_EN_MAP: Array<[RegExp, string]> = [
  [/\b(vídeo|video|edição|edicao|gravação|gravacao)\b/gi, 'video production studio'],
  [/\b(inteligência artificial|inteligencia artificial|\bia\b)\b/gi, 'artificial intelligence futuristic technology'],
  [/\b(dinheiro|pix|lucro|faturamento|vendas|financeiro|comissão)\b/gi, 'finance business growth chart money'],
  [/\b(celular|smartphone|aplicativo|app|notificação)\b/gi, 'smartphone app screen modern'],
  [/\b(computador|notebook|tela|sistema|dashboard|painel)\b/gi, 'modern laptop workspace screen'],
  [/\b(equipe|trabalho|escritório|escritorio|reunião)\b/gi, 'modern creative office team'],
  [/\b(gráfico|grafico|métrica|metrica|crescimento|escala)\b/gi, 'business analytics dashboard growth'],
  [/\b(entrega|mapa|rota|frete|logística)\b/gi, 'delivery logistics map route'],
  [/\b(estúdio|estudio|câmera|camera|cinema|luz)\b/gi, 'cinema studio camera lighting'],
  [/\b(rotina|relógio|relogio|tempo|produtividade)\b/gi, 'minimal workspace clock productivity'],
  [/\b(redes sociais|reels|tiktok|shorts|conteúdo|conteudo)\b/gi, 'content creator filming smartphone'],
  [/\b(sucesso|troféu|vitoria|vitória|meta|resultado)\b/gi, 'celebration success trophy milestone'],
];

function enrichVisualQuery(raw: string): string {
  let q = raw.trim();
  for (const [re, replacement] of PT_TO_EN_MAP) {
    if (re.test(q)) {
      q = `${q.replace(re, '')} ${replacement}`;
    }
  }
  return q.replace(/\s+/g, ' ').trim() || 'modern creative studio';
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, ms = 6500): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function searchOpenverse(query: string, orientation: string, limit: number): Promise<PublicMediaResult[]> {
  const aspectParam =
    orientation === 'portrait'
      ? 'tall,square'
      : orientation === 'landscape'
        ? 'wide,square'
        : 'tall,wide,square';

  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
    query
  )}&license_type=commercial&page_size=${Math.min(12, limit + 4)}&aspect_ratio=${aspectParam}`;

  const res = await fetchWithTimeout(url, {
    headers: { 'User-Agent': 'VisualStudioPro/4.2 (keyless-public-media)' },
    next: { revalidate: 300 },
  });
  if (!res.ok) return [];
  const data = await res.json();
  const items = Array.isArray(data?.results) ? data.results : [];
  const out: PublicMediaResult[] = [];
  for (const item of items) {
    const imgUrl = typeof item.url === 'string' ? item.url : '';
    const thumb = typeof item.thumbnail === 'string' ? item.thumbnail : imgUrl;
    if (!imgUrl.startsWith('http')) continue;
    if (/\.(svg|tif|tiff|pdf|gif)(\?|$)/i.test(imgUrl)) continue;
    out.push({
      id: `ov-${item.id || Math.random().toString(36).slice(2, 8)}`,
      title: String(item.title || query).slice(0, 60),
      type: 'image',
      kind: 'photo',
      thumb,
      url: imgUrl,
      width: Number(item.width) || undefined,
      height: Number(item.height) || undefined,
      source: 'Openverse CC',
      license: item.license ? String(item.license).toUpperCase() : 'CC-BY',
      creator: item.creator ? String(item.creator) : undefined,
    });
    if (out.length >= limit) break;
  }
  return out;
}

async function searchWikimedia(query: string, limit: number): Promise<PublicMediaResult[]> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=filetype:bitmap%20${encodeURIComponent(
    query
  )}&gsrlimit=${Math.min(12, limit + 4)}&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1080&format=json`;

  const res = await fetchWithTimeout(url, {
    headers: { 'User-Agent': 'VisualStudioPro/4.2 (https://visualstudio.app)' },
  });
  if (!res.ok) return [];
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {}) as Array<Record<string, any>>;
  const out: PublicMediaResult[] = [];
  for (const p of pages) {
    const info = p?.imageinfo?.[0];
    const mime = String(info?.mime || '');
    const imgUrl = String(info?.thumburl || info?.url || '');
    if (!imgUrl.startsWith('http')) continue;
    if (!/^image\/(jpeg|png|webp)$/i.test(mime) && /\.(svg|gif|tif|tiff|pdf|webm|ogv)(\?|$)/i.test(imgUrl)) {
      continue;
    }
    out.push({
      id: `wiki-${p.pageid}`,
      title: String(p.title || query).replace(/^File:/i, '').replace(/\.[^.]+$/, '').slice(0, 60),
      type: 'image',
      kind: 'photo',
      thumb: imgUrl,
      url: imgUrl,
      width: Number(info?.thumbwidth || info?.width) || undefined,
      height: Number(info?.thumbheight || info?.height) || undefined,
      source: 'Wikimedia Commons HD',
      license: 'Wikimedia Public/CC',
    });
    if (out.length >= limit) break;
  }
  return out;
}

async function searchIconifyStickers(query: string, limit: number): Promise<PublicMediaResult[]> {
  const url = `https://api.iconify.design/search?query=${encodeURIComponent(query)}&limit=${Math.min(12, limit + 4)}`;
  const res = await fetchWithTimeout(url, {
    headers: { 'User-Agent': 'VisualStudioPro/4.2' },
  });
  if (!res.ok) return [];
  const data = await res.json();
  const icons = Array.isArray(data?.icons) ? (data.icons as string[]) : [];
  // Prefer colorful 3D/emoji/illustration packs first
  const preferred = [
    ...icons.filter((i) => /^(fluent-emoji|noto|twemoji|streamline-emojis|flat-color-icons|openmoji):/.test(i)),
    ...icons.filter((i) => !/^(fluent-emoji|noto|twemoji|streamline-emojis|flat-color-icons|openmoji):/.test(i)),
  ];
  return preferred.slice(0, limit).map((iconId) => {
    const [prefix, name] = iconId.split(':');
    const svgUrl = `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg?height=256`;
    return {
      id: `ico-${iconId.replace(/[^a-z0-9]/gi, '-')}`,
      title: `${name} (${prefix})`,
      type: 'sticker' as const,
      kind: 'sticker' as const,
      thumb: svgUrl,
      url: svgUrl,
      width: 256,
      height: 256,
      source: 'Iconify Vector',
      license: 'Open Source Icon',
    };
  });
}

async function searchArchiveBroll(query: string, limit: number): Promise<PublicMediaResult[]> {
  const q = `(${query}) AND mediatype:movies`;
  const url = `https://archive.org/advancedsearch.php?q=${encodeURIComponent(
    q
  )}&fl[]=identifier&fl[]=title&rows=${limit}&page=1&output=json`;
  const res = await fetchWithTimeout(url, {
    headers: { 'User-Agent': 'VisualStudioPro/4.2' },
  });
  if (!res.ok) return [];
  const data = await res.json();
  const docs = Array.isArray(data?.response?.docs) ? data.response.docs : [];
  return docs.slice(0, limit).map((d: { identifier: string; title?: string }) => ({
    id: `arc-${d.identifier}`,
    title: String(d.title || d.identifier).slice(0, 60),
    type: 'video' as const,
    kind: 'broll' as const,
    thumb: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`,
    url: `https://archive.org/details/${encodeURIComponent(d.identifier)}`,
    source: 'Internet Archive',
    license: 'Public Domain / CC',
  }));
}

async function searchOptionalPexels(query: string, orientation: string, limit: number): Promise<PublicMediaResult[]> {
  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) return [];
  const ori = orientation === 'portrait' ? 'portrait' : orientation === 'landscape' ? 'landscape' : 'square';
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&orientation=${ori}&per_page=${limit}`;
  const res = await fetchWithTimeout(url, { headers: { Authorization: apiKey } });
  if (!res.ok) return [];
  const data = await res.json();
  const photos = Array.isArray(data?.photos) ? data.photos : [];
  return photos.map((p: any) => ({
    id: `px-${p.id}`,
    title: String(p.alt || query).slice(0, 60),
    type: 'image' as const,
    kind: 'photo' as const,
    thumb: p.src?.medium || p.src?.large,
    url: p.src?.large2x || p.src?.large || p.src?.original,
    width: p.width,
    height: p.height,
    source: 'Pexels HD',
    license: 'Pexels Free',
    creator: p.photographer,
  }));
}

/**
 * GET /api/media/search?query=...&kind=photo|sticker|broll|all&orientation=portrait|landscape|square&limit=9
 * Keyless-first Public Media Search Engine (Openverse + Wikimedia Commons + Iconify + Internet Archive)
 * with optional auto-upgrade hooks if PEXELS_API_KEY is configured later.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawQuery = (searchParams.get('query') || 'cinematic studio technology').trim();
    const kind = (searchParams.get('kind') || 'photo').toLowerCase();
    const orientation = (searchParams.get('orientation') || 'any').toLowerCase();
    const limit = Math.min(18, Math.max(3, Number(searchParams.get('limit') || 9)));

    const searchQuery = enrichVisualQuery(rawQuery);
    const providersUsed: string[] = [];
    const results: PublicMediaResult[] = [];

    if (kind === 'sticker') {
      const stickers = await searchIconifyStickers(searchQuery, limit).catch(() => []);
      if (stickers.length) providersUsed.push('iconify');
      results.push(...stickers);
    } else if (kind === 'broll') {
      const brolls = await searchArchiveBroll(searchQuery, limit).catch(() => []);
      if (brolls.length) providersUsed.push('archive.org');
      results.push(...brolls);
    } else {
      // Photo (or all): run keyless Openverse + Wikimedia (+ optional Pexels if env exists) in parallel
      const [pxRes, ovRes, wkRes, icoRes] = await Promise.all([
        searchOptionalPexels(searchQuery, orientation, 4).catch(() => []),
        searchOpenverse(searchQuery, orientation, 6).catch(() => []),
        searchWikimedia(searchQuery, 6).catch(() => []),
        kind === 'all' ? searchIconifyStickers(searchQuery, 4).catch(() => []) : Promise.resolve([]),
      ]);
      if (pxRes.length) providersUsed.push('pexels');
      if (ovRes.length) providersUsed.push('openverse');
      if (wkRes.length) providersUsed.push('wikimedia');
      if (icoRes.length) providersUsed.push('iconify');

      // Interleave & deduplicate by URL
      const seen = new Set<string>();
      for (const item of [...pxRes, ...ovRes, ...wkRes, ...icoRes]) {
        if (!seen.has(item.url)) {
          seen.add(item.url);
          results.push(item);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      success: true,
      query: rawQuery,
      resolvedQuery: searchQuery,
      kind,
      keylessMode: !process.env.PEXELS_API_KEY,
      providersUsed,
      count: Math.min(limit, results.length),
      results: results.slice(0, limit),
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Erro interno na busca de mídia pública';
    return NextResponse.json({ ok: false, success: false, error: msg }, { status: 500 });
  }
}
