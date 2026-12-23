import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

export type DomainId =
  | 'core'
  | 'app-admin'
  | 'app-user'
  | 'digital-artifacts'
  | 'ai-prompts'
  | 'api-docs'
  | 'cloud-infra';

export type NodeLevel = 0 | 1 | 2 | 3;

export interface GalaxyNode {
  id: string;
  parentId: string | null;
  level: NodeLevel;
  domain: DomainId;
  label: string;
  techLabel: string;
  path: string;
  summary: string;
  lines: number;
  childrenCount: number;
  inDegree: number;
  outDegree: number;
  isCore: boolean;
}

export interface GalaxyEdge {
  source: string;
  target: string;
  kind: 'structure' | 'synapse';
}

export interface GalaxyDomainMeta {
  id: DomainId;
  name: string;
  subtitle: string;
  color: string;
  count: number;
}

const DOMAINS: Record<DomainId, Omit<GalaxyDomainMeta, 'count'>> = {
  core: {
    id: 'core',
    name: 'Video Turbo',
    subtitle: 'Núcleo central que une toda a plataforma.',
    color: '#F5B800',
  },
  'app-admin': {
    id: 'app-admin',
    name: 'App Admin',
    subtitle: 'Painel de gestão, usuários, financeiro, métricas e governança.',
    color: '#F5B800',
  },
  'app-user': {
    id: 'app-user',
    name: 'App Usuário & Super Editor',
    subtitle: 'Onde o criador edita vídeos na timeline 60fps, ajusta áudio e exporta.',
    color: '#38bdf8',
  },
  'digital-artifacts': {
    id: 'digital-artifacts',
    name: 'Artefatos Digitais',
    subtitle: 'Modelos de vídeo, ambientes 2D/2.5D, personagens, objetos, efeitos e estilos.',
    color: '#10b981',
  },
  'ai-prompts': {
    id: 'ai-prompts',
    name: 'IA, Prompts & Narração',
    subtitle: 'Prompt Studio, roteamento de IA, telemetria e motor de narração na nuvem.',
    color: '#a855f7',
  },
  'api-docs': {
    id: 'api-docs',
    name: 'API Pública & Docs',
    subtitle: 'Endpoints /api/v1/*, portal /api-docs, API Keys e webhooks.',
    color: '#f97316',
  },
  'cloud-infra': {
    id: 'cloud-infra',
    name: 'Infra, Nuvem & Render',
    subtitle: 'Firebase, Storage, Render Worker CPU, GPU L4 e contratos de dados.',
    color: '#f43f5e',
  },
};

interface SubmoduleDef {
  id: string;
  domain: DomainId;
  label: string;
  summary: string;
}

const SUBMODULES: SubmoduleDef[] = [
  // App Admin
  { id: 'sub:admin-ui', domain: 'app-admin', label: 'Telas & Navegação Admin', summary: 'Páginas e menus do painel administrativo (/admin).' },
  { id: 'sub:admin-finance', domain: 'app-admin', label: 'Financeiro, Planos & Contas', summary: 'Controle de caixa, usuários, planos e feature flags.' },
  { id: 'sub:admin-api', domain: 'app-admin', label: 'APIs Administrativas', summary: 'Rotas internas protegidas de gestão do catálogo e sistema.' },

  // App User
  { id: 'sub:user-editor', domain: 'app-user', label: 'Super Editor & Timeline', summary: 'Timeline 60fps, keyframes, áudio WebAudio e gizmo de palco.' },
  { id: 'sub:user-stage', domain: 'app-user', label: 'Palco & Compositor', summary: 'Renderização interativa do vídeo em 9:16, 16:9 e 1:1.' },
  { id: 'sub:user-pages', domain: 'app-user', label: 'Dashboard & Páginas', summary: 'Área logada do criador, projetos, marcas e configurações.' },

  // Digital Artifacts
  { id: 'sub:art-worlds', domain: 'digital-artifacts', label: 'Ambientes 2D/2.5D (8 Camadas)', summary: 'Cenários procedurais e pipeline cinematográfico de 8 camadas.' },
  { id: 'sub:art-chars', domain: 'digital-artifacts', label: 'Personagens & Objetos 2D', summary: 'Runtimes de personagens, objetos e integração de luz da cena.' },
  { id: 'sub:art-styles', domain: 'digital-artifacts', label: 'Estilos, Efeitos & Modelos', summary: '33+ estilos visuais, efeitos atômicos e catálogo de modelos de vídeo.' },

  // AI & Prompts
  { id: 'sub:ai-narration', domain: 'ai-prompts', label: 'Motor de Narração Cloud', summary: 'Sintetização de voz na nuvem que comanda o tempo de cada cena.' },
  { id: 'sub:ai-prompts', domain: 'ai-prompts', label: 'Prompt Studio & Orquestrador', summary: 'Criação de roteiros, blueprints e cirurgia granular com IA.' },
  { id: 'sub:ai-telemetry', domain: 'ai-prompts', label: 'Roteamento & Telemetria IA', summary: 'Escolha de provedor (ADM / BYOK / GPU) e registro de custos.' },

  // API & Docs
  { id: 'sub:api-public', domain: 'api-docs', label: 'Endpoints Públicos (v1)', summary: 'Rotas /api/v1/* autenticadas por API Key para integrações externas.' },
  { id: 'sub:api-portal', domain: 'api-docs', label: 'Portal /api-docs & Webhooks', summary: 'Documentação interativa white-label e alertas de eventos.' },

  // Cloud & Infra
  { id: 'sub:infra-firebase', domain: 'cloud-infra', label: 'Nuvem (Firestore & Storage)', summary: 'Banco de dados em tempo real, cofre criptografado e mídia.' },
  { id: 'sub:infra-render', domain: 'cloud-infra', label: 'Fábrica de Render & Workers', summary: 'Render determinístico offline, stage-render e workers Cloud Run.' },
  { id: 'sub:infra-types', domain: 'cloud-infra', label: 'Contratos & Moldes (Types)', summary: 'Regras de formato compartilhadas entre front, API e workers.' },
];

function classifyToSubmodule(relPath: string): SubmoduleDef {
  const p = relPath.toLowerCase();

  // API & Docs
  if (p.includes('api/v1/') || p.includes('api-key')) return SUBMODULES.find((s) => s.id === 'sub:api-public')!;
  if (p.includes('api-docs') || p.includes('webhook')) return SUBMODULES.find((s) => s.id === 'sub:api-portal')!;

  // AI & Prompts
  if (p.includes('narration') || p.includes('tts') || p.includes('voice')) return SUBMODULES.find((s) => s.id === 'sub:ai-narration')!;
  if (p.includes('prompt') || p.includes('orchestrator') || p.includes('granular-ai')) return SUBMODULES.find((s) => s.id === 'sub:ai-prompts')!;
  if (p.includes('ai-telemetry') || p.includes('ai-provider') || p.includes('modelresolver') || p.includes('/ia/')) return SUBMODULES.find((s) => s.id === 'sub:ai-telemetry')!;

  // Digital Artifacts
  if (p.includes('procedural-world/environment') || p.includes('environment-pipeline') || p.includes('catalog/worlds')) return SUBMODULES.find((s) => s.id === 'sub:art-worlds')!;
  if (p.includes('procedural-world/character') || p.includes('procedural-world/object') || p.includes('catalog/characters') || p.includes('catalog/objects')) return SUBMODULES.find((s) => s.id === 'sub:art-chars')!;
  if (p.includes('studio-2d') || p.includes('video-models') || p.includes('effects/') || p.includes('catalog/')) return SUBMODULES.find((s) => s.id === 'sub:art-styles')!;

  // App User & Super Editor
  if (p.includes('studio-editor') || p.includes('studio-audio') || p.includes('supervideo') || p.includes('video-editor') || p.includes('timeline')) return SUBMODULES.find((s) => s.id === 'sub:user-editor')!;
  if (p.includes('components/studio/') || p.includes('stage') && !p.includes('stage-render')) return SUBMODULES.find((s) => s.id === 'sub:user-stage')!;

  // App Admin
  if (p.startsWith('app/api/admin/')) return SUBMODULES.find((s) => s.id === 'sub:admin-api')!;
  if (p.includes('financeiro') || p.includes('cash-control') || p.includes('plans') || p.includes('users')) return SUBMODULES.find((s) => s.id === 'sub:admin-finance')!;
  if (p.startsWith('app/(admin)/') || p.startsWith('components/admin/') || p.startsWith('lib/admin/')) return SUBMODULES.find((s) => s.id === 'sub:admin-ui')!;

  // Cloud & Infra
  if (p.startsWith('types/')) return SUBMODULES.find((s) => s.id === 'sub:infra-types')!;
  if (p.startsWith('render-engine/') || p.startsWith('worker/') || p.includes('stage-render')) return SUBMODULES.find((s) => s.id === 'sub:infra-render')!;
  if (p.includes('firebase') || p.includes('storage') || p.includes('vault') || p.includes('firestore') || p.startsWith('app/api/')) return SUBMODULES.find((s) => s.id === 'sub:infra-firebase')!;

  return SUBMODULES.find((s) => s.id === 'sub:user-pages')!;
}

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
      out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
  return out;
}

function resolveImport(specifier: string, fromFile: string, fileSet: Set<string>): string | null {
  let candidateBase = '';
  if (specifier.startsWith('@/')) {
    candidateBase = specifier.slice(2);
  } else if (specifier.startsWith('.')) {
    candidateBase = path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), specifier));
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
    const synapseEdges: GalaxyEdge[] = [];
    const edgeKeys = new Set<string>();
    const inDegree = new Map<string, number>();
    const outDegree = new Map<string, number>();
    const lineCounts = new Map<string, number>();

    const importRegex = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\)/g;

    for (const rel of allFiles) {
      let content = '';
      try {
        content = fs.readFileSync(path.join(rootDir, rel), 'utf8');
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

    const structureEdges: GalaxyEdge[] = [];
    const childrenCount = new Map<string, number>();
    const domainFileCounts = new Map<DomainId, number>();

    // Level 0: Core
    const coreNode: GalaxyNode = {
      id: 'core',
      parentId: null,
      level: 0,
      domain: 'core',
      label: DOMAINS.core.name,
      techLabel: 'visual-studio',
      path: '/',
      summary: DOMAINS.core.subtitle,
      lines: 0,
      childrenCount: 0,
      inDegree: 0,
      outDegree: 0,
      isCore: true,
    };

    // Level 1: 6 Conceptual Domains
    const domainIds: DomainId[] = [
      'app-admin',
      'app-user',
      'digital-artifacts',
      'ai-prompts',
      'api-docs',
      'cloud-infra',
    ];

    const domainNodes: GalaxyNode[] = domainIds.map((dId) => {
      structureEdges.push({ source: 'core', target: `dom:${dId}`, kind: 'structure' });
      childrenCount.set('core', (childrenCount.get('core') || 0) + 1);
      return {
        id: `dom:${dId}`,
        parentId: 'core',
        level: 1,
        domain: dId,
        label: DOMAINS[dId].name,
        techLabel: dId,
        path: DOMAINS[dId].name,
        summary: DOMAINS[dId].subtitle,
        lines: 0,
        childrenCount: 0,
        inDegree: 0,
        outDegree: 0,
        isCore: true,
      };
    });

    // Level 2: Logical Submodules
    const submoduleNodes: GalaxyNode[] = SUBMODULES.map((sub) => {
      const parentId = `dom:${sub.domain}`;
      structureEdges.push({ source: parentId, target: sub.id, kind: 'structure' });
      childrenCount.set(parentId, (childrenCount.get(parentId) || 0) + 1);
      return {
        id: sub.id,
        parentId,
        level: 2,
        domain: sub.domain,
        label: sub.label,
        techLabel: sub.id,
        path: `${DOMAINS[sub.domain].name} / ${sub.label}`,
        summary: sub.summary,
        lines: 0,
        childrenCount: 0,
        inDegree: 0,
        outDegree: 0,
        isCore: true,
      };
    });

    // Level 3: Real files clustered into logical submodules
    const fileNodes: GalaxyNode[] = allFiles.map((rel) => {
      const sub = classifyToSubmodule(rel);
      structureEdges.push({ source: sub.id, target: rel, kind: 'structure' });
      childrenCount.set(sub.id, (childrenCount.get(sub.id) || 0) + 1);
      domainFileCounts.set(sub.domain, (domainFileCounts.get(sub.domain) || 0) + 1);

      const inDeg = inDegree.get(rel) || 0;
      const outDeg = outDegree.get(rel) || 0;
      const baseName = path.posix.basename(rel);

      return {
        id: rel,
        parentId: sub.id,
        level: 3,
        domain: sub.domain,
        label: baseName.replace(/\.(tsx?|jsx?)$/, ''),
        techLabel: baseName,
        path: rel,
        summary: `Faz parte de "${sub.label}" (${DOMAINS[sub.domain].name}). Conversa com ${inDeg + outDeg} outras peças.`,
        lines: lineCounts.get(rel) || 0,
        childrenCount: 0,
        inDegree: inDeg,
        outDegree: outDeg,
        isCore: inDeg >= 5 || outDeg >= 8,
      };
    });

    const nodes = [coreNode, ...domainNodes, ...submoduleNodes, ...fileNodes].map((n) => ({
      ...n,
      childrenCount: childrenCount.get(n.id) || 0,
    }));

    const domains: GalaxyDomainMeta[] = domainIds.map((dId) => ({
      ...DOMAINS[dId],
      count: domainFileCounts.get(dId) || 0,
    }));

    return NextResponse.json({
      nodes,
      structureEdges,
      synapseEdges,
      domains,
      stats: {
        totalFiles: fileNodes.length,
        totalSubmodules: submoduleNodes.length,
        totalDomains: domainNodes.length,
        totalSynapses: synapseEdges.length,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao gerar Galáxia de Código' },
      { status: 500 }
    );
  }
}
