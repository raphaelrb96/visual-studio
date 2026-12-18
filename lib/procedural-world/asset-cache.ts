/**
 * Visual Studio v8.0 — Etapa 15: Cache Persistente de Assets 3D (Cache API + Deduplicação em Memória)
 *
 * Acelera o carregamento de HDRIs 360° (.hdr), modelos 3D (.glb/.gltf) e avatares (.vrm):
 * - Deduplica downloads simultâneos no mesmo frame (ex.: 6 cards usando poly_haven_studio_1k.hdr)
 * - Persiste os binários no Cache Storage do navegador (`visual-studio-3d-cache-v8`)
 * - Reabertura instantânea (< 20ms) sem baixar os arquivos novamente
 */
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

const CACHE_NAME = 'visual-studio-3d-cache-v8';
const inflightBuffers = new Map<string, Promise<ArrayBuffer>>();
const hdriTextureCache = new Map<string, Promise<THREE.DataTexture>>();

/**
 * Baixa (ou lê do Cache API persistente) qualquer asset 3D como ArrayBuffer com deduplicação.
 */
export async function fetchCachedArrayBuffer(url: string): Promise<ArrayBuffer> {
  const cleanUrl = url.trim();
  const existing = inflightBuffers.get(cleanUrl);
  if (existing) {
    // Retorna uma cópia se o buffer puder ser transferido, ou o mesmo buffer somente leitura
    return existing.then((buf) => buf.slice(0));
  }

  const promise = (async () => {
    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const cache = await window.caches.open(CACHE_NAME);
        const cached = await cache.match(cleanUrl);
        if (cached && cached.ok) {
          return await cached.arrayBuffer();
        }
        const res = await fetch(cleanUrl, { mode: 'cors', credentials: 'omit' });
        if (!res.ok) throw new Error(`HTTP ${res.status} ao carregar ${cleanUrl}`);
        // Armazena clone no Cache API para carregamentos instantâneos futuros
        try {
          await cache.put(cleanUrl, res.clone());
        } catch {
          // Quota ou modo privado — segue sem erro
        }
        return await res.arrayBuffer();
      }
    } catch {
      // Fallback para fetch direto abaixo
    }

    const res = await fetch(cleanUrl, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) throw new Error(`HTTP ${res.status} ao carregar ${cleanUrl}`);
    return await res.arrayBuffer();
  })();

  inflightBuffers.set(cleanUrl, promise);
  promise.catch(() => inflightBuffers.delete(cleanUrl));
  return promise.then((buf) => buf.slice(0));
}

/**
 * Carrega e decodifica um HDRI 360° (.hdr) com cache persistente + singleton Texture.
 */
export function loadCachedHdriTexture(url: string): Promise<THREE.DataTexture> {
  const cleanUrl = url.trim();
  const hit = hdriTextureCache.get(cleanUrl);
  if (hit) return hit;

  const p = fetchCachedArrayBuffer(cleanUrl).then((buffer) => {
    const loader = new RGBELoader();
    const parsed = loader.parse(buffer);
    const tex = new THREE.DataTexture(
      parsed.data,
      parsed.width,
      parsed.height,
      THREE.RGBAFormat,
      parsed.type
    );
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.flipY = true;
    tex.needsUpdate = true;
    return tex;
  });

  hdriTextureCache.set(cleanUrl, p);
  p.catch(() => hdriTextureCache.delete(cleanUrl));
  return p;
}

/**
 * Carrega um modelo .GLB, .GLTF ou .VRM aproveitando o Cache API persistente
 * e preservando o diretório base (resourcePath) para arquivos externos (.bin / textures/*.jpg).
 */
export async function loadCachedGltfWithLoader<TLoader extends {
  setCrossOrigin: (v: string) => unknown;
  parse: (
    data: ArrayBuffer | string,
    path: string,
    onLoad: (gltf: any) => void,
    onError?: (err: unknown) => void
  ) => void;
}>(
  loader: TLoader,
  url: string,
  onLoad: (gltf: any) => void,
  onError?: (err: unknown) => void
): Promise<void> {
  const cleanUrl = url.trim();
  const basePath = cleanUrl.slice(0, cleanUrl.lastIndexOf('/') + 1);
  loader.setCrossOrigin('anonymous');

  try {
    const buffer = await fetchCachedArrayBuffer(cleanUrl);
    // Se for JSON (.gltf textual), converte para string para o GLTFLoader.parse
    const isTextGltf = cleanUrl.toLowerCase().endsWith('.gltf');
    const payload: ArrayBuffer | string = isTextGltf
      ? new TextDecoder().decode(buffer)
      : buffer;
    loader.parse(payload, basePath, onLoad, onError);
  } catch (err) {
    onError?.(err);
  }
}

export function getAssetCacheStats() {
  return {
    memoryBufferedAssets: inflightBuffers.size,
    decodedHdris: hdriTextureCache.size,
    cacheStorageName: CACHE_NAME,
  };
}
