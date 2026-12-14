import { NextRequest, NextResponse } from 'next/server';
import {
  buildProductionBundleFromGenerativeProject,
  buildProductionBundleFromProject,
  validateProductionBundle,
} from '@/lib/bundle-generator';
import { GenerativeMotionProject } from '@/types/generative-motion';
import { VideoProject } from '@/types/studio';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const project = body?.project as (VideoProject | GenerativeMotionProject) | undefined;
    const fps = typeof body?.fps === 'number' ? body.fps : 30;

    if (!project || !project.id) {
      return NextResponse.json(
        { error: 'Payload inválido: "project" com "id" é obrigatório.' },
        { status: 400 }
      );
    }

    const isGenerative = 'styleId' in project && 'clips' in project;
    const bundle = isGenerative
      ? buildProductionBundleFromGenerativeProject(project as GenerativeMotionProject)
      : buildProductionBundleFromProject(project as VideoProject, fps);
    const validation = validateProductionBundle(bundle);

    if (!validation.valid) {
      return NextResponse.json(
        {
          error: 'Bundle falhou na validação determinística.',
          details: validation.errors,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({ bundle }, { status: 200 });
  } catch (error) {
    console.error('[export-bundle] Erro ao gerar ProductionBundle:', error);
    return NextResponse.json(
      { error: 'Erro interno ao gerar ProductionBundle.' },
      { status: 500 }
    );
  }
}
