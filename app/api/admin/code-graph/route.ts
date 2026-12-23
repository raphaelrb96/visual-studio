import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export type LayerId =
  | 'root'
  | 'app'
  | 'components'
  | 'lib'
  | 'render'
  | 'types'
  | 'other';

export type NodeKind = 'root' | 'folder' | 'file';

export interface CodeGraphNode {
  id: string;
  parentId: string | null;
  kind: NodeKind;
  depth: number;
  label: string;
  simpleLabel: string;
  path: string;
  layer: LayerId;
  summary: string;
  simpleSummary: string;
  lines: number;
  childrenCount: number;
  inDegree: number;
  outDegree: number;
  isCore: boolean;
}

export interface CodeGraphEdge {
  source: string;
  target: string;
  kind: 'hierarchy' | 'synapse';
}

export interface CodeGraphLayer {
  id: LayerId;
  name: string;
  simpleName: string;
  description: string;
  color: string;
  count: number;
}

const LAYERS_META: Record<LayerId, Omit<CodeGraphLayer, 'count'>> = {
  root: {
    id: 'root',
    name: 'Raiz do Projeto',
    simpleName: 'Cérebro Central',
    description: 'O ponto de partida que conecta todas as áreas do Visual Studio.',
    color: '#F5B800',
  },
  app: {
    id: 'app',
    name: 'Telas & Rotas (app)',
    simpleName: 'Telas & Portas',
    description: 'Onde as pessoas entram, clicam e onde ficam as portas de entrada (APIs).',
    color: '#38bdf8',
  },
  components: {
    id: 'components',
    name: 'Componentes (components)',
    simpleName: 'Peças de Montar (LEGO)',
    description: 'Blocos visuais reutilizáveis como botões, palcos, timelines e painéis.',
    color: '#10b981',
  },
  lib: {
    id: 'lib',
    name: 'Motores & Regras (lib)',
    simpleName: 'Motores & Cérebro',
    description: 'Onde as decisões, cálculos, IA, narração e desenhos 2D acontecem.',
    color: '#a855f7',
  },
  render: {
    id: 'render',
    name: 'Render & Worker',
    simpleName: 'Fábrica de Vídeos',
    description: 'Onde o vídeo final é montado e gravado quadro a quadro.',
    color: '#f43f5e',
  },
  types: {
    id: 'types',
    name: 'Tipos & Contratos (types)',
    simpleName: 'Moldes & Regras',
    description: 'O formato exato que cada peça precisa seguir para se encaixar.',
    color: '#64748b',
  },
  other: {
    id: 'other',
    name: 'Outros',
    simpleName: 'Apoio',
    description: 'Arquivos auxiliares do sistema.',
    color: '#71717a',
  },
};

const FRIENDLY_NAMES: Record<string, { simpleLabel: string; simpleSummary: string; techSummary?: string }> = {
  'root': {
    simpleLabel: 'Cérebro do Visual Studio',
    simpleSummary: 'Tudo começa aqui. Clique em qualquer área ao redor para abrir e explorar por dentro.',
  },
  'app': {
    simpleLabel: 'Telas & Portas',
    simpleSummary: 'Todas as páginas que o usuário vê e as portas secretas (APIs) que conversam com a nuvem.',
  },
  'components': {
    simpleLabel: 'Peças de Montar (LEGO)',
    simpleSummary: 'Pedaços visuais prontos (palco, timeline, botões) que se encaixam nas telas.',
  },
  'lib': {
    simpleLabel: 'Motores & Cérebro',
    simpleSummary: 'Os motores invisíveis que desenham cenários, geram voz e organizam a IA.',
  },
  'render-engine': {
    simpleLabel: 'Fábrica de Vídeos',
    simpleSummary: 'Máquina que transforma as cenas em um arquivo de vídeo final.',
  },
  'worker': {
    simpleLabel: 'Operários em Segundo Plano',
    simpleSummary: 'Trabalhadores que gravam vídeos pesados sem travar a tela do usuário.',
  },
  'types': {
    simpleLabel: 'Moldes & Regras',
    simpleSummary: 'Desenhos de como cada informação deve ser organizada para não dar erro.',
  },
  'lib/server/model-narration-cloud.ts': {
    simpleLabel: 'Motor de Voz na Nuvem',
    simpleSummary: 'Transforma texto em voz (.mp3), salva na nuvem e avisa quanto tempo a cena deve durar.',
    techSummary: 'Calcula hash sha1(voice|text) e sincroniza narrações no Firebase Storage.',
  },
  'lib/server/cloud-ai-orchestrator.ts': {
    simpleLabel: 'Maestro da Inteligência Artificial',
    simpleSummary: 'Pede para a IA criar roteiros, cenas e ideias de vídeo completas.',
    techSummary: 'Orquestrador de IA na nuvem para gerar roteiros, cenas e blueprints.',
  },
  'lib/ai-telemetry/modelResolver.ts': {
    simpleLabel: 'Escolhedor de IA',
    simpleSummary: 'Decide qual inteligência artificial está disponível e pronta para trabalhar.',
    techSummary: 'Resolve qual modelo de IA padrão usar com base nas integrações configuradas.',
  },
  'lib/video-models.ts': {
    simpleLabel: 'Catálogo de Modelos & Sons',
    simpleSummary: 'Guarda os modelos de vídeo e escolhe os efeitos sonoros certos para cada momento.',
    techSummary: 'Define modelos de vídeo e resolve gatilhos de SFX coerentes por cena.',
  },
  'lib/procedural-world/environments.ts': {
    simpleLabel: 'Construtor de Cenários',
    simpleSummary: 'Cria os palcos e fundos onde os personagens e objetos aparecem.',
    techSummary: 'Configuração dos 6 palcos minimalistas + 1 cenário 2.5D com plano de chão.',
  },
  'lib/procedural-world/environment-pipeline.ts': {
    simpleLabel: 'Pintor em 8 Camadas',
    simpleSummary: 'Pinta o cenário passo a passo: contorno, cor, textura, sombra, sol, neblina, chuva e acabamento.',
    techSummary: 'Pipeline cinematográfico de 8 camadas independentes (model → post-processing).',
  },
  'lib/procedural-world/characters.ts': {
    simpleLabel: 'Criador de Personagens',
    simpleSummary: 'Desenha os personagens 2D, faz eles piscarem e receberem a luz do cenário.',
    techSummary: 'Runtime de personagens 2D com contorno plum, piscada e integração de luz.',
  },
  'lib/procedural-world/objects.ts': {
    simpleLabel: 'Criador de Objetos',
    simpleSummary: 'Desenha móveis, ícones e objetos que combinam com a luz da cena.',
    techSummary: 'Runtime de objetos 2D com integração de luz da cena.',
  },
  'lib/studio-2d/style-shader-2d.ts': {
    simpleLabel: 'Trocador de Estilo Visual',
    simpleSummary: 'Muda o visual de tudo (estilo desenho, neon, papel, retrô) com um clique.',
    techSummary: 'Motor de imersão 2D: mapeia 33+ estilos para modos estruturais e FPS.',
  },
  'components/studio/SceneMasterCompositor.tsx': {
    simpleLabel: 'Diretor do Palco',
    simpleSummary: 'Junta cenário, personagem, objeto e texto na mesma tela, como um diretor de cinema.',
    techSummary: 'Compositor principal do palco: une ambiente, personagens, objetos, textos e luz.',
  },
  'components/studio/VirtualStageCanvas.tsx': {
    simpleLabel: 'Tela Elástica (9:16 / 16:9)',
    simpleSummary: 'Ajusta o vídeo para celular em pé, TV deitada ou quadrado sem cortar nada.',
    techSummary: 'Canvas responsivo com resolução nativa e reflow horizontal.',
  },
  'components/studio/StudioFullscreenPreviewModal.tsx': {
    simpleLabel: 'Cinema em Tela Cheia',
    simpleSummary: 'Abre o vídeo grande na tela inteira junto com a linha do tempo embaixo.',
    techSummary: 'Modal 100vw×100vh full-bleed com seletor de formato e Super Timeline.',
  },
  'components/studio/EnvironmentPipelineInspector.tsx': {
    simpleLabel: 'Mesa de Luz (1 a 8)',
    simpleSummary: 'Permite ligar e desligar cada uma das 8 camadas de pintura do cenário.',
    techSummary: 'Inspetor 1→8 com presets de look, DoF e slider de comparação.',
  },
  'components/admin/AdminSidebar.tsx': {
    simpleLabel: 'Menu Lateral do Admin',
    simpleSummary: 'A barra de botões à esquerda que leva para cada ferramenta do painel.',
    techSummary: 'Navegação lateral do Admin Manager Studio v12.0.',
  },
  'app/lib/firebase-admin.ts': {
    simpleLabel: 'Cofre da Nuvem',
    simpleSummary: 'Conecta o sistema ao banco de dados e ao depósito de arquivos na nuvem.',
    techSummary: 'Inicialização do Firebase Admin SDK (Firestore + Storage) no servidor.',
  },
  'types/pipeline-contracts.ts': {
    simpleLabel: 'Regras de Qualidade',
    simpleSummary: 'Lista de verificação para garantir que o vídeo não tenha erros visuais.',
    techSummary: 'Contratos de QA visual e estrutura de dados do pipeline.',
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
  if (relPath === 'root') return 'root';
  const top = relPath.split('/')[0];
  if (top === 'app') return 'app';
  if (top === 'components') return 'components';
  if (top === 'lib') return 'lib';
  if (top === 'types') return 'types';
  if (top === 'render-engine' || top === 'worker') return 'render';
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
    const synapseEdges: CodeGraphEdge[] = [];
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
            synapseEdges.push({ source: rel, target, kind: 'synapse' });
            outDegree.set(rel, (outDegree.get(rel) || 0) + 1);
            inDegree.set(target, (inDegree.get(target) || 0) + 1);
          }
        }
      }
    }

    // Build directory hierarchy (root -> folders -> files)
    const folderSet = new Set<string>();
    for (const rel of allFiles) {
      const parts = rel.split('/');
      for (let i = 1; i < parts.length; i++) {
        folderSet.add(parts.slice(0, i).join('/'));
      }
    }

    const childrenCountMap = new Map<string, number>();
    const hierarchyEdges: CodeGraphEdge[] = [];

    // Root node
    const rootNode: CodeGraphNode = {
      id: 'root',
      parentId: null,
      kind: 'root',
      depth: 0,
      label: 'visual-studio',
      simpleLabel: FRIENDLY_NAMES['root'].simpleLabel,
      path: '/',
      layer: 'root',
      summary: 'Raiz do repositório Visual Studio.',
      simpleSummary: FRIENDLY_NAMES['root'].simpleSummary,
      lines: 0,
      childrenCount: 0,
      inDegree: 0,
      outDegree: 0,
      isCore: true,
    };

    const folderNodes: CodeGraphNode[] = Array.from(folderSet).map((folderPath) => {
      const parts = folderPath.split('/');
      const parentId = parts.length === 1 ? 'root' : parts.slice(0, -1).join('/');
      childrenCountMap.set(parentId, (childrenCountMap.get(parentId) || 0) + 1);
      hierarchyEdges.push({ source: parentId, target: folderPath, kind: 'hierarchy' });

      const layer = classifyLayer(folderPath);
      const friendly = FRIENDLY_NAMES[folderPath];
      const baseName = parts[parts.length - 1];

      return {
        id: folderPath,
        parentId,
        kind: 'folder',
        depth: parts.length,
        label: baseName,
        simpleLabel: friendly?.simpleLabel || `Pasta ${baseName}`,
        path: folderPath,
        layer,
        summary: `Diretório ${folderPath}`,
        simpleSummary:
          friendly?.simpleSummary || `Guarda os arquivos e subpastas de "${baseName}".`,
        lines: 0,
        childrenCount: 0,
        inDegree: 0,
        outDegree: 0,
        isCore: parts.length <= 2,
      };
    });

    const fileNodes: CodeGraphNode[] = allFiles.map((rel) => {
      const parts = rel.split('/');
      const parentId = parts.length === 1 ? 'root' : parts.slice(0, -1).join('/');
      childrenCountMap.set(parentId, (childrenCountMap.get(parentId) || 0) + 1);
      hierarchyEdges.push({ source: parentId, target: rel, kind: 'hierarchy' });

      const layer = classifyLayer(rel);
      const inDeg = inDegree.get(rel) || 0;
      const outDeg = outDegree.get(rel) || 0;
      const friendly = FRIENDLY_NAMES[rel];
      const isCore = Boolean(friendly) || inDeg >= 5 || outDeg >= 8;
      const baseName = path.posix.basename(rel);

      return {
        id: rel,
        parentId,
        kind: 'file',
        depth: parts.length,
        label: baseName,
        simpleLabel: friendly?.simpleLabel || baseName.replace(/\.(tsx?|jsx?)$/, ''),
        path: rel,
        layer,
        summary:
          friendly?.techSummary ||
          `Módulo ${LAYERS_META[layer].name} (${inDeg} dependentes, ${outDeg} imports).`,
        simpleSummary:
          friendly?.simpleSummary ||
          `Peça que faz parte de "${LAYERS_META[layer].simpleName}". Conversa com ${inDeg + outDeg} outras peças.`,
        lines: lineCounts.get(rel) || 0,
        childrenCount: 0,
        inDegree: inDeg,
        outDegree: outDeg,
        isCore,
      };
    });

    const allNodes = [rootNode, ...folderNodes, ...fileNodes].map((n) => ({
      ...n,
      childrenCount: childrenCountMap.get(n.id) || 0,
    }));

    const layerCounts = new Map<LayerId, number>();
    fileNodes.forEach((n) => {
      layerCounts.set(n.layer, (layerCounts.get(n.layer) || 0) + 1);
    });

    const layers: CodeGraphLayer[] = (Object.keys(LAYERS_META) as LayerId[]).map((id) => ({
      ...LAYERS_META[id],
      count: layerCounts.get(id) || 0,
    }));

    return NextResponse.json({
      nodes: allNodes,
      hierarchyEdges,
      synapseEdges,
      layers,
      stats: {
        totalFiles: fileNodes.length,
        totalFolders: folderNodes.length,
        totalSynapses: synapseEdges.length,
        coreFiles: fileNodes.filter((n) => n.isCore).length,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao gerar Code Graph' },
      { status: 500 }
    );
  }
}
