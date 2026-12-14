import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

function sanitizeBrandId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase();
}

function getPresetPath(brandId: string): string {
  const safeId = sanitizeBrandId(brandId);
  return path.join(process.cwd(), 'brands', safeId, 'preset.json');
}

export async function GET(req: NextRequest) {
  const brandId = req.nextUrl.searchParams.get('brandId') || '';
  const safeId = sanitizeBrandId(brandId);
  if (!safeId) {
    return NextResponse.json({ error: 'brandId inválido' }, { status: 400 });
  }

  const filePath = getPresetPath(safeId);
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    const data = JSON.parse(raw);
    return NextResponse.json({ exists: true, brandId: safeId, preset: data });
  } catch {
    return NextResponse.json({ exists: false, brandId: safeId, preset: null });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const brandId = typeof body?.brandId === 'string' ? body.brandId : '';
    const preset = body?.preset;
    const safeId = sanitizeBrandId(brandId);

    if (!safeId || !preset || typeof preset !== 'object') {
      return NextResponse.json(
        { error: 'brandId e preset são obrigatórios' },
        { status: 400 }
      );
    }

    const filePath = getPresetPath(safeId);
    await fs.mkdir(path.dirname(filePath), { recursive: true });

    const payload = {
      ...preset,
      brandId: safeId,
      updatedAt: new Date().toISOString(),
    };

    await fs.writeFile(filePath, JSON.stringify(payload, null, 2), 'utf-8');

    return NextResponse.json({
      ok: true,
      brandId: safeId,
      path: `brands/${safeId}/preset.json`,
      preset: payload,
    });
  } catch (err) {
    console.error('Erro ao salvar preset da marca:', err);
    return NextResponse.json(
      { error: 'Falha ao salvar predefinição no diretório da marca' },
      { status: 500 }
    );
  }
}
