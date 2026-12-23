/**
 * WebGLContextPool & LRU Asset Cache (v13.0)
 *
 * Evita estourar o limite de 8-16 contextos WebGL do navegador em projetos 3D pesados:
 * - Gerencia o orçamento de instâncias WebGL ativas e descarta recursos antigos (LRU).
 * - Calcula pixelRatio adaptativo baseado no modo Proxy (1/4 | 1/2 | Full) e estado de scrub.
 */

export type StageProxyQuality = 'quarter' | 'half' | 'full';

export interface Cached3DAssetEntry {
  key: string;
  lastUsedAt: number;
  byteSizeEstimate: number;
  dispose?: () => void;
}

class WebGLContextPoolManager {
  private assetCache = new Map<string, Cached3DAssetEntry>();
  private maxCachedAssets = 18;

  registerAsset(entry: Omit<Cached3DAssetEntry, 'lastUsedAt'>): void {
    this.assetCache.set(entry.key, {
      ...entry,
      lastUsedAt: Date.now(),
    });
    this.evictIfNeeded();
  }

  touchAsset(key: string): void {
    const existing = this.assetCache.get(key);
    if (existing) {
      existing.lastUsedAt = Date.now();
    }
  }

  private evictIfNeeded(): void {
    if (this.assetCache.size <= this.maxCachedAssets) return;
    const sorted = Array.from(this.assetCache.values()).sort(
      (a, b) => a.lastUsedAt - b.lastUsedAt
    );
    while (sorted.length > this.maxCachedAssets) {
      const oldest = sorted.shift();
      if (!oldest) break;
      try {
        oldest.dispose?.();
      } catch {
        // ignore
      }
      this.assetCache.delete(oldest.key);
    }
  }

  clearAll(): void {
    for (const entry of this.assetCache.values()) {
      try {
        entry.dispose?.();
      } catch {
        // ignore
      }
    }
    this.assetCache.clear();
  }

  getStats(): { cachedAssets: number; maxCachedAssets: number } {
    return {
      cachedAssets: this.assetCache.size,
      maxCachedAssets: this.maxCachedAssets,
    };
  }
}

export const webglContextPool = new WebGLContextPoolManager();

export function resolveProxyPixelRatio(
  proxy: StageProxyQuality,
  isScrubbing = false
): number {
  const baseDpr =
    typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  if (isScrubbing) return Math.max(0.5, baseDpr * 0.5);
  if (proxy === 'quarter') return Math.max(0.4, baseDpr * 0.45);
  if (proxy === 'half') return Math.max(0.75, baseDpr * 0.75);
  return baseDpr;
}
