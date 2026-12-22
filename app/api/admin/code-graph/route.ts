import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export type LayerId =
  | 'cloud'
  | 'narration'
  | 'engine2d'
  | 'stage'
  | 'admin'
  | 'render'
  | 'api'
  | 'types'
  | 'other';

export interface CodeGraphNode {
  id: string;
  label: string;
  path: string;
  layer: LayerId;
  summary: string;
  lines: number;
  inDegree: number;
  outDegree: number;
  isCore: boolean;
}

export interface CodeGraphEdge {
  source: string;
  target: string;
}

export interface CodeGraphLayer {
  id: LayerId;
  name: string;
  description: string;
  color: string;
  count: number;
}

const LAYERS_META: Record<LayerId, Omit<CodeGraphLayer, 'count'>> = {
  cloud: {
    id: 'cloud',
    name: '1. Nuvem & Dados',
    description: 'Firebase Admin, Firestore, Storage e Cofre AES-256-GCM (única fonte da verdade).',
    color: '#38bdf8',
  },
  narration: {
    id: 'narration',
    name: '2. Narração & IA',
    description: 'Motor Cloud de Narração (Narrativa-Primeiro), orquestrador de IA e resolvedor de modelos.',
    color: '#a855f7',
  },
  engine2d: {
    id: 'engine2d',
    name: '3. Motor 2D/2.5D & 8 Camadas',
    description: 'Ambientes, pipeline de 8 camadas, personagens, objetos e 33+ estilos estruturais.',
    color: '#10b981',
  },
  stage: {
    id: 'stage',
    name: '4. Palco & Compositor',
    description: 'Compositor de cena (9:16, 16:9, 1:1), canvas virtual, modal fullscreen e inspetor 1→8.',
    color: '#f59e0b',
  },
  admin: {
    id: 'admin',
    name: '5. Admin Manager Studio',
    description: '7 editores imersivos, Super Timeline bidirecional, Storage Explorer e métricas.',
    color: '#F5B800',
  },
  render: {
    id: 'render',
    name: '6. Render Determinístico',
    description: 'Renderizador offline, stage-render e worker HyperFrames.',
    color: '#f43f5e',
  },
  api: {
    id: 'api',
    name: 'APIs & Rotas',
    description: 'Endpoints Next.js App Router para estúdio, catálogo, mídia e admin.',
    color: '#6366f1',
  },
  types: {
    id: 'types',
    name: 'Contratos & Tipos',
    description: 'Interfaces TypeScript compartilhadas entre front, back e pipeline.',
    color: '#64748b',
  },
  other: {
    id: 'other',
    name: 'Utilitários & App',
    description: 'Páginas de usuário, hooks e componentes auxiliares.',
    color: '#71717a',
  },
};

const CORE_SUMMARIES: Record<string, { summary: string; layer?: LayerId }> = {
  'lib/server/model-narration-cloud.ts': {
    summary: 'Motor Cloud de Narração: calcula hash sha1(voice|text) e sincroniza .mp3 no Firebase Storage.',
    layer: 'narration',
  },
  'lib/server/cloud-ai-orchestrator.ts': {
    summary: 'Orquestrador de IA na nuvem para gerar roteiros, cenas e blueprints.',
    layer: 'narration',
  },
  'lib/ai-telemetry/modelResolver.ts': {
    summary: 'Resolve qual modelo de IA padrão usar com base nas integrações configuradas.',
    layer: 'narration',
  },
  'lib/video-models.ts': {
    summary: 'Define modelos de vídeo e resolve gatilhos de SFX coerentes por cena.',
    layer: 'narration',
  },
  'lib/procedural-world/environments.ts': {
    summary: 'Configuração dos 6 palcos minimalistas + 1 cenário 2.5D com plano de chão calibrado.',
    layer: 'engine2d',
  },
  'lib/procedural-world/environment-pipeline.ts': {
    summary: 'Pipeline cinematográfico de 8 camadas independentes (model → post-processing).',
    layer: 'engine2d',
  },
  'lib/procedural-world/characters.ts': {
    summary: 'Runtime de personagens 2D: contorno plum, piscada em 4 estágios e luz da cena.',
    layer: 'engine2d',
  },
  'lib/procedural-world/objects.ts': {
    summary: 'Runtime de objetos 2D com integração de luz da cena.',
    layer: 'engine2d',
  },
  'lib/studio-2d/style-shader-2d.ts': {
    summary: 'Motor de imersão 2D: mapeia 33+ estilos para modos estruturais e FPS.',
    layer: 'engine2d',
  },
  'components/studio/SceneMasterCompositor.tsx': {
    summary: 'Compositor principal do palco: une ambiente, personagens, objetos, textos e luz.',
    layer: 'stage',
  },
  'components/studio/VirtualStageCanvas.tsx': {
    summary: 'Canvas responsivo com resolução nativa (9:16, 16:9, 1:1) e reflow horizontal.',
    layer: 'stage',
  },
  'components/studio/StudioFullscreenPreviewModal.tsx': {
    summary: 'Modal 100vw×100vh full-bleed com seletor de formato e Super Timeline.',
    layer: 'stage',
  },
  'components/studio/EnvironmentPipelineInspector.tsx': {
    summary: 'Inspetor 1→8 com presets de look, DoF e slider de comparação.',
    layer: 'stage',
  },
  'components/admin/AdminSidebar.tsx': {
    summary: 'Navegação lateral do Admin Manager Studio v12.0.',
    layer: 'admin',
  },
  'app/lib/firebase-admin.ts': {
    summary: 'Inicialização do Firebase Admin SDK (Firestore + Storage) no servidor.',
    layer: 'cloud',
  },
  'types/pipeline-contracts.ts': {
    summary: 'Contratos de QA visual e estrutura de dados do pipeline.',
    layer: 'types',
  },
};

const SCAN_ROOTS = ['app', 'components', 'lib', 'types', 'render-engine', 'worker'];
const VALID_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx']);
const IGNORE_DIRS = new Set(['node_modules', '.next', '.git', 'dist', 'build']);

function walkFiles(dir: string, rootDir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, rootDir, out);
    } else if (VALID_EXTS.has(path.extname(entry.name))) {
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');
      out.push(rel);
    }
  }
  return out;
}

function classifyLayer(relPath: string): LayerId {
  if (CORE_SUMMARIES[relPath]?.layer) return CORE_SUMMARIES[relPath].layer!;
  if (relPath.startsWith('types/')) return 'types';
  if (relPath.startsWith('app/api/')) return 'api';
  if (relPath.startsWith('render-engine/') || relPath.startsWith('worker/') || relPath.includes('stage-render')) return 'render';
  if (relPath.includes('firebase') || relPath.includes('storage') || relPath.includes('vault') || relPath.includes('firestore')) return 'cloud';
  if (relPath.includes('narration') || relPath.includes('ai-') || relPath.includes('orchestrator') || relPath.includes('video-models')) return 'narration';
  if (relPath.startsWith('lib/procedural-world/') || relPath.startsWith('lib/studio-2d/')) return 'engine2d';
  if (relPath.startsWith('components/studio/') || relPath.startsWith('components/effects/')) return 'stage';
  if (relPath.startsWith('app/(admin)/') || relPath.startsWith('components/admin/') || relPath.startsWith('lib/admin/')) return 'admin';
  return 'other';
}

function resolveImport(specifier: string, fromFile: string, fileSet: Set<string>): string | null {
  let candidateBase = '';
  if (specifier.startsWith('@/')) {
    candidateBase = specifier.slice(2);
  } else if (specifier.startsWith('.')) {
    const dir = path.posix.dirname(fromFile);
    candidateBase = path.posix.normalize(path.posix.join(dir, specifier));
  } else {
    return null;
  }

  const attempts = [
    candidateBase,
    `${candidateBase}.ts`,
    `${candidateBase}.tsx`,
    `${candidateBase}.js`,
    `${candidateBase}.jsx`,
    `${candidateBase}/index.ts`,
    `${candidateBase}/index.tsx`,
    `${candidateBase}/index.js`,
  ];

  for (const attempt of attempts) {
    if (fileSet.has(attempt)) return attempt;
  }
  return null;
}

export async function GET() {
  try {
    const rootDir = process.cwd();
    const allFiles: string[] = [];
    for (const sub of SCAN_ROOTS) {
      walkFiles(path.join(rootDir, sub), rootDir, allFiles);
    }

    const fileSet = new Set(allFiles);
    const edges: CodeGraphEdge[] = [];
    const edgeKeys = new Set<string>();
    const inDegree = new Map<string, number>();
    const outDegree = new Map<string, number>();
    const lineCounts = new Map<string, number>();

    const importRegex = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/g;

    for (const rel of allFiles) {
      const full = path.join(rootDir, rel);
      let content = '';
      try {
        content = fs.readFileSync(full, 'utf8');
      } catch {
        continue;
      }
      lineCounts.set(rel, content.split('\n').length);

      let match: RegExpExecArray | null;
      importRegex.lastIndex = 0;
      while ((match = importRegex.exec(content)) !== null) {
        const spec = match[1] || match[2];
        if (!spec) continue;
        const target = resolveImport(spec, rel, fileSet);
        if (target && target !== rel) {
          const key = `${rel}->${target}`;
          if (!edgeKeys.has(key)) {
            edgeKeys.add(key);
            edges.push({ source: rel, target });
            outDegree.set(rel, (outDegree.get(rel) || 0) + 1);
            inDegree.set(target, (inDegree.get(target) || 0) + 1);
          }
        }
      }
    }

    const layerCounts = new Map<LayerId, number>();
    const nodes: CodeGraphNode[] = allFiles.map((rel) => {
      const layer = classifyLayer(rel);
      layerCounts.set(layer, (layerCounts.get(layer) || 0) + 1);
      const inDeg = inDegree.get(rel) || 0;
      const outDeg = outDegree.get(rel) || 0;
      const coreInfo = CORE_SUMMARIES[rel];
      const isCore = Boolean(coreInfo) || inDeg >= 5 || outDeg >= 8;

      return {
        id: rel,
        label: path.posix.basename(rel),
        path: rel,
        layer,
        summary:
          coreInfo?.summary ||
          `Módulo da camada ${LAYERS_META[layer].name} (${inDeg} dependentes, ${outDeg} imports).`,
        lines: lineCounts.get(rel) || 0,
        inDegree: inDeg,
        outDegree: outDeg,
        isCore,
      };
    });

    const layers: CodeGraphLayer[] = (Object.keys(LAYERS_META) as LayerId[]).map((id) => ({
      ...LAYERS_META[id],
      count: layerCounts.get(id) || 0,
    }));

    return NextResponse.json({
      nodes,
      edges,
      layers,
      stats: {
        totalFiles: nodes.length,
        totalEdges: edges.length,
        coreFiles: nodes.filter((n) => n.isCore).length,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao gerar Code Graph' },
      { status: 500 }
    );
  }
}
