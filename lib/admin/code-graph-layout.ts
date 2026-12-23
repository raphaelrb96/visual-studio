import type { CodeGraphNode } from '@/app/api/admin/code-graph/route';

export interface LearningTrail {
  id: string;
  title: string;
  subtitle: string;
  color: string;
  /** Folders that should be expanded to reveal the trail nodes */
  expandIds: string[];
  /** Target file/folder IDs that form the story */
  focusNodeIds: string[];
}

export const LEARNING_TRAILS: LearningTrail[] = [
  {
    id: 'narration-first',
    title: '1. Como a voz comanda o vídeo',
    subtitle: 'Veja como o texto vira áudio na nuvem e define o tempo de cada cena.',
    color: '#a855f7',
    expandIds: ['root', 'lib', 'lib/server', 'app', 'app/api'],
    focusNodeIds: [
      'lib/server/model-narration-cloud.ts',
      'lib/video-models.ts',
      'lib/server/cloud-ai-orchestrator.ts',
    ],
  },
  {
    id: 'eight-layers',
    title: '2. Pintura em 8 camadas',
    subtitle: 'Descubra como o cenário é pintado passo a passo: contorno, cor, luz e clima.',
    color: '#10b981',
    expandIds: ['root', 'lib', 'lib/procedural-world', 'components', 'components/studio'],
    focusNodeIds: [
      'lib/procedural-world/environments.ts',
      'lib/procedural-world/environment-pipeline.ts',
      'lib/procedural-world/characters.ts',
      'components/studio/EnvironmentPipelineInspector.tsx',
    ],
  },
  {
    id: 'stage-director',
    title: '3. O Diretor do Palco',
    subtitle: 'Como cenário, personagem e texto se juntam na tela em 9:16, 16:9 ou 1:1.',
    color: '#38bdf8',
    expandIds: ['root', 'components', 'components/studio', 'lib', 'lib/studio-2d'],
    focusNodeIds: [
      'components/studio/SceneMasterCompositor.tsx',
      'components/studio/VirtualStageCanvas.tsx',
      'components/studio/StudioFullscreenPreviewModal.tsx',
      'lib/studio-2d/style-shader-2d.ts',
    ],
  },
];

/**
 * Computes a clean, non-overlapping radial tree layout for currently visible nodes.
 * Each expanded branch fans outward along its parent's angle so parent->child
 * relationships look like an organized neural tree.
 */
export function computeNeuralRadialLayout(
  visibleNodes: CodeGraphNode[]
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  if (visibleNodes.length === 0) return positions;

  const childrenByParent = new Map<string, CodeGraphNode[]>();
  const nodeMap = new Map<string, CodeGraphNode>();

  for (const n of visibleNodes) {
    nodeMap.set(n.id, n);
    if (n.parentId) {
      const list = childrenByParent.get(n.parentId) || [];
      list.push(n);
      childrenByParent.set(n.parentId, list);
    }
  }

  // Sort children: folders first, then core files, then alphabetical
  for (const [, list] of childrenByParent) {
    list.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'folder' ? -1 : 1;
      if (a.isCore !== b.isCore) return a.isCore ? -1 : 1;
      return a.label.localeCompare(b.label);
    });
  }

  // Calculate subtree weight (number of visible leaves) for proportional angular space
  const weightCache = new Map<string, number>();
  function getWeight(id: string): number {
    if (weightCache.has(id)) return weightCache.get(id)!;
    const kids = childrenByParent.get(id) || [];
    if (kids.length === 0) {
      weightCache.set(id, 1);
      return 1;
    }
    const sum = kids.reduce((acc, k) => acc + getWeight(k.id), 0);
    weightCache.set(id, Math.max(1, sum));
    return Math.max(1, sum);
  }

  const root = visibleNodes.find((n) => n.kind === 'root') || visibleNodes[0];
  positions.set(root.id, { x: 0, y: 0 });

  function placeChildren(
    parentId: string,
    startAngle: number,
    endAngle: number,
    depth: number
  ) {
    const kids = childrenByParent.get(parentId) || [];
    if (kids.length === 0) return;

    const totalWeight = kids.reduce((acc, k) => acc + getWeight(k.id), 0);
    // Generous radius per depth level so cards never collide
    const radius = depth === 1 ? 420 : 420 + (depth - 1) * 360;

    let currentAngle = startAngle;
    for (const kid of kids) {
      const w = getWeight(kid.id);
      const span = ((endAngle - startAngle) * w) / Math.max(1, totalWeight);
      const midAngle = currentAngle + span / 2;

      positions.set(kid.id, {
        x: Math.cos(midAngle) * radius,
        y: Math.sin(midAngle) * radius,
      });

      placeChildren(kid.id, currentAngle, currentAngle + span, depth + 1);
      currentAngle += span;
    }
  }

  placeChildren(root.id, -Math.PI, Math.PI, 1);
  return positions;
}
