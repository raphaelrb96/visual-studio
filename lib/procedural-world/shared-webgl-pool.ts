/**
 * Visual Studio v8.0 — Etapa 15: Pool Único de Contexto WebGL (Shared Single-Context Engine)
 *
 * Resolve definitivamente o limite de 8–16 contextos WebGL dos navegadores:
 * - Mantém EXATAMENTE 1 único THREE.WebGLRenderer offscreen para toda a aplicação.
 * - Mantém EXATAMENTE 1 único PMREMGenerator + RoomEnvironment + cache compartilhado de HDRIs 360°.
 * - Cada card/palco 3D (Objetos, Mundos, Personagens) usa um <canvas> 2D leve (limite ilimitado)
 *   e recebe o frame renderizado via blit GPU->Canvas2D (<0.3ms), compatível com overflow:hidden,
 *   bordas arredondadas, filtros CSS, modais e renderização headless Playwright.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadCachedHdriTexture } from './asset-cache';

export interface SharedRenderOptions {
  width: number;
  height: number;
  exposure?: number;
  pixelRatioCap?: number;
  /** true para fundos transparentes (Objetos/Personagens); false para Mundos opacos */
  transparentBg?: boolean;
  /** Cor de limpeza quando transparentBg === false */
  clearColor?: string | number;
}

class SharedWebGLPool {
  private renderer: THREE.WebGLRenderer | null = null;
  private pmrem: THREE.PMREMGenerator | null = null;
  private roomEnvTexture: THREE.Texture | null = null;
  private hdriPmremCache = new Map<string, Promise<{ envTex: THREE.Texture; bgTex: THREE.DataTexture }>>();
  private currentPixelW = 0;
  private currentPixelH = 0;
  private contextLost = false;
  private pendingAssets = 0;

  public beginPendingAsset() {
    this.pendingAssets++;
    if (typeof window !== 'undefined') {
      (window as unknown as { __VT_PENDING_3D_ASSETS?: number }).__VT_PENDING_3D_ASSETS =
        this.pendingAssets;
    }
  }

  public endPendingAsset() {
    this.pendingAssets = Math.max(0, this.pendingAssets - 1);
    if (typeof window !== 'undefined') {
      (window as unknown as { __VT_PENDING_3D_ASSETS?: number }).__VT_PENDING_3D_ASSETS =
        this.pendingAssets;
    }
  }

  public getPendingAssetCount(): number {
    return this.pendingAssets;
  }

  private ensureRenderer(): THREE.WebGLRenderer | null {
    if (typeof window === 'undefined' || typeof document === 'undefined') return null;
    if (this.renderer && !this.contextLost) return this.renderer;

    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.14;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setPixelRatio(1); // Controlamos o tamanho exato em pixels diretamente

      renderer.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.contextLost = true;
      });
      renderer.domElement.addEventListener('webglcontextrestored', () => {
        this.contextLost = false;
        this.roomEnvTexture = null;
        this.hdriPmremCache.clear();
      });

      this.renderer = renderer;
      this.pmrem = new THREE.PMREMGenerator(renderer);
      this.pmrem.compileEquirectangularShader();

      const roomEnv = new RoomEnvironment();
      const rt = this.pmrem.fromScene(roomEnv, 0.04);
      roomEnv.dispose();
      this.roomEnvTexture = rt.texture;
      this.contextLost = false;

      return renderer;
    } catch {
      return null;
    }
  }

  /**
   * Anexa IBL compartilhado (RoomEnvironment instantâneo + HDRI 360° da Poly Haven em cache único)
   * sem criar novos PMREMGenerators nem duplicar VRAM.
   */
  public attachSharedEnvironment(
    scene: THREE.Scene,
    opts: {
      hdriUrl?: string;
      asBackground?: boolean;
      backgroundBlurriness?: number;
      backgroundIntensity?: number;
      environmentIntensity?: number;
      onLoaded?: () => void;
    } = {}
  ): () => void {
    this.ensureRenderer();
    if (this.roomEnvTexture) {
      scene.environment = this.roomEnvTexture;
    }
    if ('environmentIntensity' in scene) {
      (scene as unknown as { environmentIntensity: number }).environmentIntensity =
        opts.environmentIntensity ?? 1.08;
    }

    let cancelled = false;

    if (opts.hdriUrl && this.pmrem) {
      const cleanUrl = opts.hdriUrl.trim();
      let promise = this.hdriPmremCache.get(cleanUrl);
      if (!promise) {
        const pmremRef = this.pmrem;
        this.beginPendingAsset();
        promise = loadCachedHdriTexture(cleanUrl)
          .then((hdrTex) => {
            const rt = pmremRef.fromEquirectangular(hdrTex);
            return { envTex: rt.texture, bgTex: hdrTex };
          })
          .finally(() => {
            this.endPendingAsset();
          });
        this.hdriPmremCache.set(cleanUrl, promise);
        promise.catch(() => this.hdriPmremCache.delete(cleanUrl));
      }

      promise
        .then(({ envTex, bgTex }) => {
          if (cancelled) return;
          scene.environment = envTex;
          if (opts.asBackground) {
            scene.background = bgTex;
            if ('backgroundBlurriness' in scene) {
              (scene as unknown as { backgroundBlurriness: number }).backgroundBlurriness =
                opts.backgroundBlurriness ?? 0.08;
            }
            if ('backgroundIntensity' in scene) {
              (scene as unknown as { backgroundIntensity: number }).backgroundIntensity =
                opts.backgroundIntensity ?? 0.82;
            }
          }
          opts.onLoaded?.();
        })
        .catch(() => {
          // Mantém RoomEnvironment IBL compartilhado sem erro
        });
    }

    return () => {
      cancelled = true;
    };
  }

  /**
   * Renderiza a cena no único WebGLRenderer compartilhado e copia o resultado para o Canvas 2D alvo.
   */
  public renderToCanvas2D(
    scene: THREE.Scene,
    camera: THREE.Camera,
    targetCanvas: HTMLCanvasElement,
    opts: SharedRenderOptions
  ): boolean {
    const renderer = this.ensureRenderer();
    if (!renderer) return false;

    const dpr = Math.min(
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      opts.pixelRatioCap ?? 1.75
    );
    const pixelW = Math.max(64, Math.min(1920, Math.round(opts.width * dpr)));
    const pixelH = Math.max(64, Math.min(1920, Math.round(opts.height * dpr)));

    if (this.currentPixelW !== pixelW || this.currentPixelH !== pixelH) {
      renderer.setSize(pixelW, pixelH, false);
      this.currentPixelW = pixelW;
      this.currentPixelH = pixelH;
    }

    renderer.toneMappingExposure = opts.exposure ?? 1.14;
    if (opts.transparentBg !== false) {
      renderer.setClearColor(0x000000, 0);
    } else {
      renderer.setClearColor(opts.clearColor ?? 0x09090b, 1);
    }

    renderer.clear();
    renderer.render(scene, camera);

    if (targetCanvas.width !== pixelW || targetCanvas.height !== pixelH) {
      targetCanvas.width = pixelW;
      targetCanvas.height = pixelH;
    }

    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return false;
    ctx.clearRect(0, 0, pixelW, pixelH);
    ctx.drawImage(renderer.domElement, 0, 0, pixelW, pixelH);
    return true;
  }

  public getStats() {
    return {
      activeWebGLContexts: this.renderer && !this.contextLost ? 1 : 0,
      cachedHdriEnvironments: this.hdriPmremCache.size,
      contextLost: this.contextLost,
    };
  }
}

let singletonPool: SharedWebGLPool | null = null;

export function getSharedWebGLPool(): SharedWebGLPool {
  if (!singletonPool) {
    singletonPool = new SharedWebGLPool();
  }
  return singletonPool;
}
