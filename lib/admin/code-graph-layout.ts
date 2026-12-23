import type { GalaxyNode } from '@/app/api/admin/code-graph/route';

/**
 * Computes a Data Galaxy cluster geometry:
 * - Level 0 (Core): center (0, 0)
 * - Level 1 (6 Conceptual Domains): ring at R=420
 * - Level 2 (Logical Sub-modules): outer ring at R=820 within their parent's angular sector
 * - Level 3 (File Stars): tight phyllotaxis spiral cluster around their parent sub-module
 */
export function computeGalaxyLayout(
  nodes: GalaxyNode[]
): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  if (nodes.length === 0) return positions;

  const core = nodes.find((n) => n.level === 0);
  if (core) positions.set(core.id, { x: 0, y: 0 });

  const domains = nodes.filter((n) => n.level === 1);
  const submodules = nodes.filter((n) => n.level === 2);
  const files = nodes.filter((n) => n.level === 3);

  const domainAngleMap = new Map<string, number>();
  const domainStep = (Math.PI * 2) / Math.max(1, domains.length);

  domains.forEach((dom, idx) => {
    const angle = idx * domainStep - Math.PI / 2;
    domainAngleMap.set(dom.id, angle);
    positions.set(dom.id, {
      x: Math.cos(angle) * 420,
      y: Math.sin(angle) * 420,
    });
  });

  // Group submodules by parent domain
  const subsByDomain = new Map<string, GalaxyNode[]>();
  submodules.forEach((sub) => {
    if (!sub.parentId) return;
    const list = subsByDomain.get(sub.parentId) || [];
    list.push(sub);
    subsByDomain.set(sub.parentId, list);
  });

  const subPosMap = new Map<string, { x: number; y: number; angle: number }>();
  subsByDomain.forEach((subs, domId) => {
    const baseAngle = domainAngleMap.get(domId) ?? 0;
    const sectorSpan = domainStep * 0.72;
    subs.forEach((sub, idx) => {
      const offset =
        subs.length === 1
          ? 0
          : -sectorSpan / 2 + (idx / (subs.length - 1)) * sectorSpan;
      const angle = baseAngle + offset;
      const x = Math.cos(angle) * 840;
      const y = Math.sin(angle) * 840;
      positions.set(sub.id, { x, y });
      subPosMap.set(sub.id, { x, y, angle });
    });
  });

  // Group files by parent submodule and arrange in tight galaxy spiral clusters
  const filesBySub = new Map<string, GalaxyNode[]>();
  files.forEach((f) => {
    if (!f.parentId) return;
    const list = filesBySub.get(f.parentId) || [];
    list.push(f);
    filesBySub.set(f.parentId, list);
  });

  const GOLDEN_ANGLE = 2.399963229728653; // ~137.5 deg for natural galaxy packing

  filesBySub.forEach((list, subId) => {
    const parent = subPosMap.get(subId);
    if (!parent) return;

    // Sort core/most-connected stars closer to the center of the cluster
    list.sort((a, b) => b.inDegree + b.outDegree - (a.inDegree + a.outDegree));

    // Push cluster center slightly outward from the submodule dot
    const clusterCenterX = parent.x + Math.cos(parent.angle) * 145;
    const clusterCenterY = parent.y + Math.sin(parent.angle) * 145;

    list.forEach((file, i) => {
      const r = 24 + Math.sqrt(i + 1) * 18;
      const theta = i * GOLDEN_ANGLE;
      positions.set(file.id, {
        x: clusterCenterX + Math.cos(theta) * r,
        y: clusterCenterY + Math.sin(theta) * r,
      });
    });
  });

  return positions;
}
