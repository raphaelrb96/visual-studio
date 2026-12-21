import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const target = typeof body?.target === 'string' ? body.target : 'all';

    if (target === 'catalog' || target === 'all') {
      revalidatePath('/effects');
      revalidatePath('/worlds');
      revalidatePath('/characters');
      revalidatePath('/objects');
      revalidatePath('/styles');
      revalidatePath('/templates');
      revalidatePath('/animated-texts');
    }
    if (target === 'prompts' || target === 'all') {
      revalidatePath('/create');
      revalidatePath('/admin/prompts');
    }

    return NextResponse.json({
      ok: true,
      target,
      revalidatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Erro ao revalidar cache' },
      { status: 500 }
    );
  }
}
