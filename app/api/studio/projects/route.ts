import { NextRequest, NextResponse } from 'next/server';
import { setDocument, getDocument } from '@/app/lib/firestore';
import { GenerativeMotionProject } from '@/types/generative-motion';

/**
 * POST /api/studio/projects
 * Salva automaticamente o projeto generativo 100% IA no Firestore
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { project, userId = 'anonymous' } = body as {
      project: GenerativeMotionProject;
      userId: string;
    };

    if (!project || !project.id) {
      return NextResponse.json({ error: 'Projeto inválido para salvamento.' }, { status: 400 });
    }

    const payload = {
      ...project,
      userId,
      status: 'ready',
      updatedAt: new Date().toISOString(),
    };

    await setDocument('projects', project.id, payload);

    return NextResponse.json({ success: true, projectId: project.id }, { status: 200 });
  } catch (error) {
    console.error('Erro ao salvar projeto:', error);
    return NextResponse.json({ error: 'Falha ao salvar projeto no banco de dados.' }, { status: 500 });
  }
}

/**
 * GET /api/studio/projects?id=...
 * Carrega um projeto existente do Firestore para o editor
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID do projeto obrigatório.' }, { status: 400 });
    }

    const doc = await getDocument<GenerativeMotionProject>('projects', id);
    if (!doc) {
      return NextResponse.json({ error: 'Projeto não encontrado.' }, { status: 404 });
    }

    return NextResponse.json({ project: doc }, { status: 200 });
  } catch (error) {
    console.error('Erro ao buscar projeto:', error);
    return NextResponse.json({ error: 'Falha ao carregar projeto.' }, { status: 500 });
  }
}
