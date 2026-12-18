/**
 * Visual Studio v7.0 — Motor Cinematográfico PBR / HDRI / Sombras / Shader por Estilo
 *
 * Responsável por elevar todo render 3D Three.js para qualidade de estúdio:
 * - ACESFilmicToneMapping + SRGBColorSpace + PCFSoftShadowMap
 * - IBL instantâneo (RoomEnvironment via PMREMGenerator) + HDRIs 360° reais da Poly Haven (CC0)
 * - Gerador procedural de mapas PBR em Canvas (Albedo + Bump/Normal + Roughness) com cache
 * - Tradutor automático dos 27 Temas & Estilos (VisualStyleRecord) para shaders 3D (PBR, Toon/Anime, Clay, Wireframe, Retro)
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import type { VisualStyleRecord } from '@/lib/visual-styles';

export type ProceduralPbrPreset =
  | 'brushed-metal'
  | 'anodized-carbon'
  | 'concrete'
  | 'wood-studio'
  | 'rock-mountain'
  | 'sand-dunes'
  | 'asphalt-wet'
  | 'clay-matte'
  | 'fabric-weave'
  | 'cyber-circuit';

export type ThreeShaderStyleMode =
  | 'pbr-realistic'
  | 'toon-cel'
  | 'clay-matte'
  | 'wireframe-neon'
  | 'retro-pixel';

export interface ThreeStyleProfile {
  styleId: string;
  shaderMode: ThreeShaderStyleMode;
  cssFilter: string;
  exposure: number;
  roughnessBoost: number;
  metalnessScale: number;
  pixelRatioCap: number;
  accentHex?: string;
}

const pbrMapCache = new Map<
  string,
  { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }
>();

const remoteTextureCache = new Map<string, THREE.Texture>();

/**
 * Texturas PBR fotográficas reais 1K da Poly Haven (CC0, CORS *, 0 API key)
 * usadas como upgrade assíncrono automático sobre os mapas procedurais instantâneos.
 */
export const POLY_HAVEN_PBR_TEXTURES: Partial<
  Record<ProceduralPbrPreset, { diff: string; nor: string; rough: string }>
> = {
  'asphalt-wet': {
    diff: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_diff_1k.jpg',
    nor: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_nor_gl_1k.jpg',
    rough: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/asphalt_02/asphalt_02_rough_1k.jpg',
  },
  'sand-dunes': {
    diff: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_rocks_02/coast_sand_rocks_02_diff_1k.jpg',
    nor: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_rocks_02/coast_sand_rocks_02_nor_gl_1k.jpg',
    rough: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_rocks_02/coast_sand_rocks_02_rough_1k.jpg',
  },
  'rock-mountain': {
    diff: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_rocks_02/coast_sand_rocks_02_diff_1k.jpg',
    nor: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_rocks_02/coast_sand_rocks_02_nor_gl_1k.jpg',
    rough: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/coast_sand_rocks_02/coast_sand_rocks_02_rough_1k.jpg',
  },
  concrete: {
    diff: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_diff_1k.jpg',
    nor: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_nor_gl_1k.jpg',
    rough: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/concrete_floor_worn_001/concrete_floor_worn_001_rough_1k.jpg',
  },
  'wood-studio': {
    diff: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plywood/plywood_diff_1k.jpg',
    nor: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plywood/plywood_nor_gl_1k.jpg',
    rough: 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/plywood/plywood_rough_1k.jpg',
  },
};

function loadCachedRemoteTexture(
  url: string,
  repeat: number,
  isColor: boolean,
  onReady?: () => void
): THREE.Texture {
  const key = `${url}:${repeat}:${isColor ? 'c' : 'd'}`;
  const hit = remoteTextureCache.get(key);
  if (hit) return hit;

  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  const tex = loader.load(url, () => {
    tex.needsUpdate = true;
    onReady?.();
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  remoteTextureCache.set(key, tex);
  return tex;
}

let cachedToonGradient: THREE.DataTexture | null = null;
const hdriRawCache = new Map<string, Promise<THREE.DataTexture>>();

/**
 * Configura qualquer WebGLRenderer Three.js no padrão cinematográfico v7.0.
 */
export function configureCinematicRenderer(
  renderer: THREE.WebGLRenderer,
  exposure = 1.12,
  pixelRatioCap = 2
) {
  renderer.setPixelRatio(Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, pixelRatioCap));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
}

/**
 * Carrega e faz cache de um HDRI 360° da Poly Haven via RGBELoader.
 */
function loadHdriTextureCached(url: string): Promise<THREE.DataTexture> {
  const existing = hdriRawCache.get(url);
  if (existing) return existing;
  const loader = new RGBELoader();
  loader.setCrossOrigin('anonymous');
  const p = new Promise<THREE.DataTexture>((resolve, reject) => {
    loader.load(
      url,
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        resolve(tex);
      },
      undefined,
      (err) => {
        hdriRawCache.delete(url);
        reject(err);
      }
    );
  });
  hdriRawCache.set(url, p);
  return p;
}

/**
 * Aplica IBL instantâneo (RoomEnvironment) no frame 0 e, se `hdriUrl` for informado,
 * faz upgrade assíncrono para o HDRI 360° real (Poly Haven CC0) com background opcional.
 */
export function setupStudioEnvironment(
  renderer: THREE.WebGLRenderer,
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
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const roomEnv = new RoomEnvironment();
  const roomRT = pmrem.fromScene(roomEnv, 0.04);
  roomEnv.dispose();
  scene.environment = roomRT.texture;
  if ('environmentIntensity' in scene) {
    (scene as unknown as { environmentIntensity: number }).environmentIntensity =
      opts.environmentIntensity ?? 1.05;
  }

  let disposed = false;
  let hdriRT: THREE.WebGLRenderTarget | null = null;

  if (opts.hdriUrl) {
    loadHdriTextureCached(opts.hdriUrl)
      .then((hdrTex) => {
        if (disposed) return;
        hdriRT = pmrem.fromEquirectangular(hdrTex);
        scene.environment = hdriRT.texture;
        if (opts.asBackground) {
          scene.background = hdrTex;
          if ('backgroundBlurriness' in scene) {
            (scene as unknown as { backgroundBlurriness: number }).backgroundBlurriness =
              opts.backgroundBlurriness ?? 0.08;
          }
          if ('backgroundIntensity' in scene) {
            (scene as unknown as { backgroundIntensity: number }).backgroundIntensity =
              opts.backgroundIntensity ?? 0.78;
          }
        }
        opts.onLoaded?.();
      })
      .catch(() => {
        // Mantém RoomEnvironment IBL sem erro
      });
  }

  return () => {
    disposed = true;
    roomRT.dispose();
    hdriRT?.dispose();
    pmrem.dispose();
  };
}

/**
 * Gera texturas PBR procedurais ricas em Canvas (Albedo + Bump + Roughness)
 * para eliminar superfícies lisas/plásticas em qualquer malha 3D.
 */
export function createProceduralPbrMaps(
  preset: ProceduralPbrPreset,
  baseHex = '#52525B',
  repeat = 2
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const cacheKey = `${preset}:${baseHex}:${repeat}`;
  const hit = pbrMapCache.get(cacheKey);
  if (hit) return hit;

  const size = 256;
  const makeCanvas = () => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c;
  };

  const diffC = makeCanvas();
  const bumpC = makeCanvas();
  const roughC = makeCanvas();
  const dCtx = diffC.getContext('2d')!;
  const bCtx = bumpC.getContext('2d')!;
  const rCtx = roughC.getContext('2d')!;

  const baseColor = new THREE.Color(baseHex);
  const rBase = Math.round(baseColor.r * 255);
  const gBase = Math.round(baseColor.g * 255);
  const bBase = Math.round(baseColor.b * 255);

  dCtx.fillStyle = `rgb(${rBase},${gBase},${bBase})`;
  dCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = preset === 'brushed-metal' ? '#585858' : preset === 'clay-matte' ? '#e8e8e8' : '#a8a8a8';
  rCtx.fillRect(0, 0, size, size);

  // Pseudo-random determinístico para textura repetível
  let seed = preset.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 1337);
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (preset === 'brushed-metal') {
    for (let y = 0; y < size; y++) {
      const v = Math.round((rand() - 0.5) * 28);
      dCtx.fillStyle = `rgba(${Math.min(255, Math.max(0, rBase + v))},${Math.min(255, Math.max(0, gBase + v))},${Math.min(255, Math.max(0, bBase + v))},0.55)`;
      dCtx.fillRect(0, y, size, 1);
      const bv = 128 + v * 2;
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, size, 1);
      const rv = 70 + Math.round(rand() * 55);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(0, y, size, 1);
    }
  } else if (preset === 'anodized-carbon' || preset === 'cyber-circuit') {
    const step = preset === 'cyber-circuit' ? 32 : 16;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const alt = ((x + y) / step) % 2 === 0;
        dCtx.fillStyle = alt ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
        dCtx.fillRect(x, y, step - 1, step - 1);
        bCtx.fillStyle = alt ? '#9a9a9a' : '#686868';
        bCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
      }
    }
    if (preset === 'cyber-circuit') {
      dCtx.strokeStyle = 'rgba(255,255,255,0.22)';
      dCtx.lineWidth = 1.5;
      for (let i = 0; i < 18; i++) {
        const x = Math.floor(rand() * 8) * 32;
        const y = Math.floor(rand() * 8) * 32;
        dCtx.beginPath();
        dCtx.moveTo(x, y);
        dCtx.lineTo(x + 32, y);
        dCtx.lineTo(x + 32, y + 32);
        dCtx.stroke();
      }
    }
  } else if (preset === 'wood-studio') {
    for (let y = 0; y < size; y += 2) {
      const wave = Math.sin(y * 0.14) * 16 + (rand() - 0.5) * 12;
      const shade = Math.round(wave);
      dCtx.fillStyle = `rgba(${Math.min(255, Math.max(0, rBase + shade))},${Math.min(255, Math.max(0, gBase + shade))},${Math.min(255, Math.max(0, bBase + shade))},0.7)`;
      dCtx.fillRect(0, y, size, 2);
      const bv = Math.min(255, Math.max(0, 128 + shade * 2));
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, size, 2);
    }
  } else if (preset === 'sand-dunes') {
    for (let y = 0; y < size; y++) {
      const ripple = Math.sin(y * 0.22) * 20;
      const bv = Math.round(128 + ripple * 2);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(0, y, size, 1);
      dCtx.fillStyle = ripple > 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      dCtx.fillRect(0, y, size, 1);
    }
  } else {
    // concrete / rock-mountain / asphalt-wet / clay-matte / fabric-weave
    const dots = preset === 'clay-matte' ? 1800 : 3200;
    for (let i = 0; i < dots; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rad = 1 + rand() * (preset === 'rock-mountain' ? 6 : 3);
      const dark = rand() > 0.5;
      dCtx.fillStyle = dark ? 'rgba(0,0,0,0.11)' : 'rgba(255,255,255,0.08)';
      dCtx.beginPath();
      dCtx.arc(x, y, rad, 0, Math.PI * 2);
      dCtx.fill();

      const bv = dark ? 96 : 164;
      bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.45)`;
      bCtx.beginPath();
      bCtx.arc(x, y, rad, 0, Math.PI * 2);
      bCtx.fill();

      if (preset === 'asphalt-wet') {
        const puddle = rand() > 0.85 ? 40 : 185;
        rCtx.fillStyle = `rgba(${puddle},${puddle},${puddle},0.35)`;
        rCtx.beginPath();
        rCtx.arc(x, y, rad * 2.5, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  const wrap = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const result = {
    map: wrap(diffC, true),
    bumpMap: wrap(bumpC, false),
    roughnessMap: wrap(roughC, false),
  };
  pbrMapCache.set(cacheKey, result);
  return result;
}

/**
 * Cria um MeshPhysicalMaterial rico com mapas PBR procedurais prontos.
 */
export function createStudioPhysicalMaterial(opts: {
  color: string;
  preset: ProceduralPbrPreset;
  metalness?: number;
  roughness?: number;
  clearcoat?: number;
  bumpScale?: number;
  repeat?: number;
  wireframe?: boolean;
  flatShading?: boolean;
}): THREE.MeshPhysicalMaterial {
  const maps =
    typeof document !== 'undefined'
      ? createProceduralPbrMaps(opts.preset, opts.color, opts.repeat ?? 2)
      : null;

  const mat = new THREE.MeshPhysicalMaterial({
    color: maps ? '#ffffff' : new THREE.Color(opts.color),
    map: maps?.map ?? null,
    bumpMap: maps?.bumpMap ?? null,
    bumpScale: opts.bumpScale ?? 0.035,
    roughnessMap: maps?.roughnessMap ?? null,
    metalness: opts.metalness ?? 0.25,
    roughness: opts.roughness ?? 0.55,
    clearcoat: opts.clearcoat ?? 0.12,
    clearcoatRoughness: 0.28,
    wireframe: Boolean(opts.wireframe),
    flatShading: Boolean(opts.flatShading),
  });

  // Etapa 18 (v8.0): Upgrade automático para texturas PBR fotográficas 1K da Poly Haven (CC0)
  const polyMaps = POLY_HAVEN_PBR_TEXTURES[opts.preset];
  if (polyMaps && typeof window !== 'undefined' && !opts.wireframe) {
    const rep = opts.repeat ?? 2;
    const diffTex = loadCachedRemoteTexture(polyMaps.diff, rep, true, () => {
      mat.map = diffTex;
      mat.color = new THREE.Color(opts.color).lerp(new THREE.Color('#ffffff'), 0.65);
      mat.needsUpdate = true;
    });
    const norTex = loadCachedRemoteTexture(polyMaps.nor, rep, false, () => {
      mat.normalMap = norTex;
      mat.normalScale = new THREE.Vector2(0.75, 0.75);
      mat.needsUpdate = true;
    });
    const roughTex = loadCachedRemoteTexture(polyMaps.rough, rep, false, () => {
      mat.roughnessMap = roughTex;
      mat.needsUpdate = true;
    });
  }

  return mat;
}

function getToonGradientTexture(): THREE.DataTexture {
  if (cachedToonGradient) return cachedToonGradient;
  const data = new Uint8Array([
    52, 52, 52, 255,
    120, 120, 120, 255,
    196, 196, 196, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  cachedToonGradient = tex;
  return tex;
}

/**
 * Converte qualquer um dos 27 Temas & Estilos (VisualStyleRecord) em um perfil
 * concreto de shader 3D + filtro visual aplicável em Mundos, Objetos e Personagens.
 */
export function resolveThreeStyleProfile(style?: VisualStyleRecord | null): ThreeStyleProfile {
  if (!style) {
    return {
      styleId: 'default',
      shaderMode: 'pbr-realistic',
      cssFilter: 'none',
      exposure: 1.14,
      roughnessBoost: 0,
      metalnessScale: 1,
      pixelRatioCap: 2,
    };
  }

  const key = `${style.id} ${style.surfaceFx?.material || ''} ${style.family || ''}`.toLowerCase();
  const baseFilter =
    style.surfaceFx?.cssFilter && style.surfaceFx.cssFilter !== 'none'
      ? style.surfaceFx.cssFilter
      : 'none';

  if (key.includes('pixel') || key.includes('8bit') || key.includes('16bit') || key.includes('arcade') || key.includes('lcd') || key.includes('gameboy')) {
    return {
      styleId: style.id,
      shaderMode: 'retro-pixel',
      cssFilter: baseFilter !== 'none' ? baseFilter : 'contrast(1.14) saturate(1.15)',
      exposure: 1.1,
      roughnessBoost: 0.25,
      metalnessScale: 0.4,
      pixelRatioCap: 0.65,
      accentHex: style.tokens?.accent,
    };
  }

  if (key.includes('neon') || key.includes('wireframe') || key.includes('blueprint') || key.includes('cyber') || key.includes('hologram')) {
    return {
      styleId: style.id,
      shaderMode: 'wireframe-neon',
      cssFilter:
        baseFilter !== 'none'
          ? `${baseFilter} drop-shadow(0 0 10px ${style.tokens?.accent || '#38BDF8'})`
          : 'contrast(1.18) saturate(1.25) drop-shadow(0 0 10px rgba(228,228,231,0.45))',
      exposure: 1.24,
      roughnessBoost: -0.15,
      metalnessScale: 1.25,
      pixelRatioCap: 2,
      accentHex: style.tokens?.accent || style.tokens?.primary,
    };
  }

  if (
    key.includes('clay') ||
    key.includes('paper') ||
    key.includes('origami') ||
    key.includes('felt') ||
    key.includes('stop-motion') ||
    key.includes('pastel') ||
    key.includes('crayon') ||
    key.includes('sand') ||
    key.includes('storybook') ||
    key.includes('gouache')
  ) {
    return {
      styleId: style.id,
      shaderMode: 'clay-matte',
      cssFilter: baseFilter !== 'none' ? baseFilter : 'contrast(1.04) saturate(1.08)',
      exposure: 1.08,
      roughnessBoost: 0.45,
      metalnessScale: 0.08,
      pixelRatioCap: 2,
    };
  }

  if (
    key.includes('anime') ||
    key.includes('comic') ||
    key.includes('manga') ||
    key.includes('cartoon') ||
    key.includes('cel') ||
    key.includes('illustration') ||
    key.includes('ilustração') ||
    key.includes('sketch')
  ) {
    return {
      styleId: style.id,
      shaderMode: 'toon-cel',
      cssFilter: baseFilter !== 'none' ? baseFilter : 'contrast(1.1) saturate(1.18)',
      exposure: 1.12,
      roughnessBoost: 0.2,
      metalnessScale: 0.25,
      pixelRatioCap: 2,
    };
  }

  return {
    styleId: style.id,
    shaderMode: 'pbr-realistic',
    cssFilter: baseFilter,
    exposure: 1.16,
    roughnessBoost: 0,
    metalnessScale: 1,
    pixelRatioCap: 2,
  };
}

/**
 * Aplica dinamicamente o shader do Estilo escolhido (e opcionalmente tint da Marca para Objetos)
 * sobre qualquer malha 3D (procedural, Poly Haven .gltf ou personagem .glb/.vrm).
 */
export function applyStyleProfileToObject3D(
  root: THREE.Object3D,
  profile: ThreeStyleProfile,
  opts: {
    brandPrimaryHex?: string;
    brandAccentHex?: string;
    castShadow?: boolean;
    receiveShadow?: boolean;
  } = {}
) {
  let meshIdx = 0;
  const toonGrad = profile.shaderMode === 'toon-cel' ? getToonGradientTexture() : null;
  const toDecorate: THREE.Mesh[] = [];

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData?.__vtOutline || mesh.userData?.__vtEdgeGlow) return;

    if (opts.castShadow !== false) mesh.castShadow = true;
    if (opts.receiveShadow !== false) mesh.receiveShadow = true;

    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const updated = materials.map((mat) => {
      if (!mat) return mat;
      const std = mat as THREE.MeshStandardMaterial;

      // Tint sutil de marca APENAS quando explicitamente autorizado (Objetos)
      if (opts.brandPrimaryHex && !std.map && std.color) {
        const targetHex = meshIdx % 2 === 0 ? opts.brandPrimaryHex : opts.brandAccentHex || opts.brandPrimaryHex;
        std.color.lerp(new THREE.Color(targetHex), 0.72);
      }

      if (profile.shaderMode === 'toon-cel' && !(mat instanceof THREE.MeshToonMaterial)) {
        const toon = new THREE.MeshToonMaterial({
          color: std.color ? std.color.clone() : new THREE.Color('#e4e4e7'),
          map: std.map || null,
          gradientMap: toonGrad,
        });
        return toon;
      }

      if (profile.shaderMode === 'clay-matte' && 'roughness' in std) {
        std.roughness = Math.min(0.96, (std.roughness ?? 0.5) + profile.roughnessBoost);
        if ('metalness' in std) std.metalness = Math.max(0, (std.metalness ?? 0.2) * profile.metalnessScale);
      }

      if (profile.shaderMode === 'wireframe-neon' && 'emissive' in std) {
        std.emissive = new THREE.Color(profile.accentHex || '#E4E4E7');
        std.emissiveIntensity = 0.28;
        if ('roughness' in std) std.roughness = 0.22;
      }

      return mat;
    });

    mesh.material = Array.isArray(mesh.material) ? updated : updated[0];
    if (
      (profile.shaderMode === 'toon-cel' || profile.shaderMode === 'wireframe-neon') &&
      mesh.geometry &&
      !(mesh as THREE.SkinnedMesh).isSkinnedMesh &&
      !(mesh.material instanceof THREE.ShadowMaterial) &&
      mesh.geometry.type !== 'PlaneGeometry'
    ) {
      toDecorate.push(mesh);
    }
    meshIdx++;
  });

  // Etapa 18 (v8.0): Inverted-Hull Ink Outline (Toon/Anime/HQ) e Neon Wireframe Edge Pass
  for (const mesh of toDecorate) {
    if (profile.shaderMode === 'toon-cel') {
      const hasOutline = mesh.children.some((c) => c.userData?.__vtOutline);
      if (!hasOutline) {
        const outlineMat = new THREE.MeshBasicMaterial({
          color: '#101014',
          side: THREE.BackSide,
        });
        const outline = new THREE.Mesh(mesh.geometry, outlineMat);
        outline.scale.setScalar(1.035);
        outline.userData.__vtOutline = true;
        outline.castShadow = false;
        outline.receiveShadow = false;
        mesh.add(outline);
      }
    } else if (profile.shaderMode === 'wireframe-neon') {
      const hasEdge = mesh.children.some((c) => c.userData?.__vtEdgeGlow);
      if (!hasEdge && (mesh.geometry.attributes?.position?.count || 0) < 4000) {
        try {
          const edges = new THREE.EdgesGeometry(mesh.geometry, 24);
          const lineMat = new THREE.LineBasicMaterial({
            color: profile.accentHex || '#E4E4E7',
            transparent: true,
            opacity: 0.55,
          });
          const lines = new THREE.LineSegments(edges, lineMat);
          lines.userData.__vtEdgeGlow = true;
          mesh.add(lines);
        } catch {
          // geometria sem suporte a EdgesGeometry
        }
      }
    }
  }
}

/**
 * Helper leve para gerar uma sombra circular macia no chão de estúdio 3D (pedestal invisível).
 */
export function createStudioShadowFloor(y = -1.0, radius = 6): THREE.Mesh {
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 36),
    new THREE.ShadowMaterial({ opacity: 0.36 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  floor.receiveShadow = true;
  return floor;
}
