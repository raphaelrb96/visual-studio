import type { StudioLayerKind } from '@/types/studio-timeline';

export const VIDEOTURBO_ASSET_MIME = 'application/x-videoturbo-asset';

export interface DraggableEditorAsset {
  kind: StudioLayerKind | 'transition';
  id: string;
  label: string;
  durationSec?: number;
  effectId?: string;
  worldId?: string;
  characterId?: string;
  propId?: string;
  assetId?: string;
  mediaUrl?: string;
  audioUrl?: string;
  model3dUrl?: string;
  sfxRole?: string;
  transitionId?: string;
  variables?: Record<string, string | number | boolean>;
}

export function serializeEditorAsset(asset: DraggableEditorAsset): string {
  return JSON.stringify(asset);
}

export function deserializeEditorAsset(raw: string): DraggableEditorAsset | null {
  try {
    const parsed = JSON.parse(raw) as Partial<DraggableEditorAsset>;
    if (!parsed || !parsed.kind || !parsed.id || !parsed.label) return null;
    return parsed as DraggableEditorAsset;
  } catch {
    return null;
  }
}

export function attachAssetDragData(
  e: React.DragEvent,
  asset: DraggableEditorAsset
): void {
  const payload = serializeEditorAsset(asset);
  e.dataTransfer.setData(VIDEOTURBO_ASSET_MIME, payload);
  e.dataTransfer.setData('text/plain', payload);
  e.dataTransfer.effectAllowed = 'copy';
}
