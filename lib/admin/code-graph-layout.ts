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

const COL_GAP_X = 360;
const ROW_GAP_Y = 185;

/**
 * Computes a clean, linear left-to-right sub-leveled grid/tree layout.
 * - Depth 0 (root) at column 0
 * - Depth 1 at column 1, Depth 2 at column 2, etc. (always growing to the right)
 * - Each parent is vertically centered over its visible children band,
 *   keeping every sub-level grouped right next to its parent without overlaps.
 */
export function computeNeuralRadialLayout(
  visibleNodes: CodeGraphNode[]
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  if (visibleNodes.length === 0) return positions;

  const childrenByParent = new Map<string, CodeGraphNode[]>();
  for (const n of visibleNodes) {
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

  const root = visibleNodes.find((n) => n.kind === 'root') || visibleNodes[0];

  let nextLeafRow = 0;

  function placeSubtree(nodeId: string, depth: number): number {
    const kids = childrenByParent.get(nodeId) || [];
    const x = depth * COL_GAP_X;

    if (kids.length === 0) {
      const y = nextLeafRow * ROW_GAP_Y;
      nextLeafRow += 1;
      positions.set(nodeId, { x, y });
      return y;
    }

    const childYs: number[] = [];
    for (const kid of kids) {
      childYs.push(placeSubtree(kid.id, depth + 1));
    }

    const minY = childYs[0];
    const maxY = childYs[childYs.length - 1];
    const centerY = (minY + maxY) / 2;
    positions.set(nodeId, { x, y: centerY });
    return centerY;
  }

  placeSubtree(root.id, 0);
  return positions;
}
