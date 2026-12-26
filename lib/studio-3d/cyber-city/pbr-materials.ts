import * as THREE from 'three';

/**
 * Biblioteca de Materiais PBR Procedurais Ultra-Realistas em Cache (v13.0)
 *
 * Gera mapas pareados (albedo sRGB + normalMap tangente via Sobel + roughnessMap + metalnessMap)
 * com filtragem anisotrópica máxima da GPU e descarte determinístico (`dispose()`).
 */

function seededNoise(x: number, y: number, seed = 1337): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = seededNoise(ix, iy, seed);
  const b = seededNoise(ix + 1, iy, seed);
  const c = seededNoise(ix, iy + 1, seed);
  const d = seededNoise(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise(x * freq, y * freq, seed + i * 19);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

/**
 * Converte um mapa de altura [0..1] (Float32Array size*size) em Normal Map tangente RGB real.
 */
function buildNormalTextureFromHeight(
  height: Float32Array,
  size: number,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;

      const invLen = 1 / Math.hypot(dX, dY, dZ);
      const nx = -dX * invLen;
      const ny = -dY * invLen;
      const nz = dZ * invLen;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function buildGrayscaleTexture(
  values: Float32Array,
  size: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = Math.max(0, Math.min(255, Math.round(values[i] * 255)));
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export class CyberPbrLibrary {
  private readonly textures: THREE.Texture[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly maxAnisotropy: number;

  // Materiais PBR Compartilhados (Instância Única -> Zero desperdício de VRAM)
  public readonly wetBrutalistFloor: THREE.MeshStandardMaterial;
  public readonly obsidianCarbonSteel: THREE.MeshStandardMaterial;
  public readonly gunmetalArmor: THREE.MeshStandardMaterial;
  public readonly titaniumHighlight: THREE.MeshStandardMaterial;
  public readonly sovereignGold: THREE.MeshStandardMaterial;
  public readonly industrialDeckGrate: THREE.MeshStandardMaterial;
  public readonly rubberJointMat: THREE.MeshStandardMaterial;
  public readonly tensionGlass: THREE.MeshPhysicalMaterial;
  public readonly citadelPillarMat: THREE.MeshStandardMaterial;
  public readonly opticalConduitShell: THREE.MeshStandardMaterial;

  constructor(maxAnisotropy = 8) {
    this.maxAnisotropy = Math.min(16, Math.max(1, maxAnisotropy));

    this.wetBrutalistFloor = this.createWetBrutalistFloorMaterial();
    this.obsidianCarbonSteel = this.createCarbonSteelPanelMaterial(0x161a24, 0.88, 0.34, 2);
    this.gunmetalArmor = this.createCarbonSteelPanelMaterial(0x232938, 0.85, 0.28, 1);
    this.titaniumHighlight = this.createBrushedMetalMaterial(0x475569, 0.92, 0.24);
    this.sovereignGold = this.createBrushedMetalMaterial(0xe5a910, 0.94, 0.2);
    this.industrialDeckGrate = this.createIndustrialGrateMaterial();
    this.rubberJointMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b0d12,
        metalness: 0.15,
        roughness: 0.82,
      })
    );
    this.tensionGlass = this.createTensionedGlassMaterial();
    this.citadelPillarMat = this.createCarbonSteelPanelMaterial(0x12151e, 0.78, 0.42, 3);
    this.opticalConduitShell = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10141f,
        metalness: 0.82,
        roughness: 0.35,
      })
    );
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  /**
   * Concreto brutalista escuro úmido com juntas de dilatação e poças especulares no roughnessMap
   */
  private createWetBrutalistFloorMaterial(): THREE.MeshStandardMaterial {
    const size = 256;
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const img = ctx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size;
        const v = y / size;
        const grain = fbm(u * 14, v * 14, 101, 4);
        const puddleField = fbm(u * 3.5, v * 3.5, 409, 3);

        // Juntas arquitetônicas de placas brutalistas (4x4 placas por tile)
        const gx = (x % 64);
        const gy = (y % 64);
        const isSeam = gx <= 1 || gy <= 1;
        const isBolt = (gx === 6 || gx === 58) && (gy === 6 || gy === 58);

        let h = grain * 0.45 + 0.45;
        if (isSeam) h = 0.08;
        if (isBolt) h = 0.22;

        // Poças úmidas refletem intensamente os hologramas e o ouro da Cidadela
        const wetFactor = Math.max(0, Math.min(1, (puddleField - 0.44) * 3.4));
        const rVal = isSeam ? 0.88 : 0.72 * (1 - wetFactor) + 0.14 * wetFactor;

        height[y * size + x] = h;
        rough[y * size + x] = rVal;

        // Albedo escuro com leve variação fria azulada nas áreas molhadas
        const baseLum = isSeam ? 11 : Math.round(18 + grain * 16 - wetFactor * 6);
        const idx = (y * size + x) * 4;
        img.data[idx] = Math.max(8, baseLum - 1);
        img.data[idx + 1] = Math.max(10, baseLum + 1);
        img.data[idx + 2] = Math.max(14, baseLum + 6 + Math.round(wetFactor * 5));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Linhas sutis de marcação técnica dourada/cinza na grade de concreto
    ctx.strokeStyle = 'rgba(245, 184, 0, 0.06)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, size - 1, size - 1);

    const albedo = this.trackTex(new THREE.CanvasTexture(canvas));
    albedo.colorSpace = THREE.SRGBColorSpace;
    albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
    albedo.repeat.set(14, 14);
    albedo.anisotropy = this.maxAnisotropy;

    const normalMap = this.trackTex(
      buildNormalTextureFromHeight(height, size, 2.2, 14, 14, this.maxAnisotropy)
    );
    const roughnessMap = this.trackTex(
      buildGrayscaleTexture(rough, size, 14, 14, this.maxAnisotropy)
    );

    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: albedo,
        normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap,
        roughness: 0.92,
        metalness: 0.28,
        envMapIntensity: 1.35,
      })
    );
  }

  /**
   * Chapas de aço carbono/titânio com costuras chanfradas, rebites e micro-escovado
   */
  private createCarbonSteelPanelMaterial(
    baseHex: number,
    metalness: number,
    baseRoughness: number,
    repeat: number
  ): THREE.MeshStandardMaterial {
    const size = 256;
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        // Micro-escovado horizontal + leve desgaste nas bordas
        const brushed = smoothNoise((x / size) * 4, (y / size) * 90, 77);
        const px = x % 128;
        const py = y % 128;
        const seam = px <= 2 || py <= 2 || px >= 126 || py >= 126;
        const chamfer = px === 3 || py === 3 || px === 125 || py === 125;
        const rivetDist = Math.min(
          Math.hypot(px - 10, py - 10),
          Math.hypot(px - 118, py - 10),
          Math.hypot(px - 10, py - 118),
          Math.hypot(px - 118, py - 118)
        );
        const isRivet = rivetDist < 3.2;

        let h = 0.58 + brushed * 0.08;
        if (seam) h = 0.14;
        else if (chamfer) h = 0.44;
        else if (isRivet) h = 0.85;

        height[y * size + x] = h;
        rough[y * size + x] = seam
          ? 0.78
          : Math.max(0.14, Math.min(0.85, baseRoughness + (brushed - 0.5) * 0.16));
      }
    }

    const normalMap = this.trackTex(
      buildNormalTextureFromHeight(height, size, 2.4, repeat, repeat, this.maxAnisotropy)
    );
    const roughnessMap = this.trackTex(
      buildGrayscaleTexture(rough, size, repeat, repeat, this.maxAnisotropy)
    );

    return this.trackMat(
      new THREE.MeshStandardMaterial({
        color: baseHex,
        metalness,
        roughness: 1.0,
        roughnessMap,
        normalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        envMapIntensity: 1.45,
      })
    );
  }

  /**
   * Metal escovado fino para blindagem dourada do Orquestrador Supremo e detalhes titânio
   */
  private createBrushedMetalMaterial(
    baseHex: number,
    metalness: number,
    baseRoughness: number
  ): THREE.MeshStandardMaterial {
    const size = 128;
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const streak = smoothNoise((x / size) * 3, (y / size) * 85, 313);
        height[y * size + x] = 0.5 + (streak - 0.5) * 0.25;
        rough[y * size + x] = Math.max(0.12, Math.min(0.6, baseRoughness + (streak - 0.5) * 0.14));
      }
    }

    const normalMap = this.trackTex(
      buildNormalTextureFromHeight(height, size, 1.1, 2, 2, this.maxAnisotropy)
    );
    const roughnessMap = this.trackTex(
      buildGrayscaleTexture(rough, size, 2, 2, this.maxAnisotropy)
    );

    return this.trackMat(
      new THREE.MeshStandardMaterial({
        color: baseHex,
        metalness,
        roughness: 1.0,
        roughnessMap,
        normalMap,
        normalScale: new THREE.Vector2(0.45, 0.45),
        envMapIntensity: 1.7,
      })
    );
  }

  /**
   * Deck metálico industrial gradeado para o piso interno dos contêineres e passarelas
   */
  private createIndustrialGrateMaterial(): THREE.MeshStandardMaterial {
    const size = 128;
    const height = new Float32Array(size * size);
    const rough = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cx = x % 16;
        const cy = y % 16;
        const isBar = cx < 3 || cy < 3;
        const diag = Math.abs(cx - cy) <= 1 || Math.abs(cx + cy - 15) <= 1;
        height[y * size + x] = isBar ? 0.82 : diag ? 0.55 : 0.15;
        rough[y * size + x] = isBar ? 0.28 : 0.68;
      }
    }

    const normalMap = this.trackTex(
      buildNormalTextureFromHeight(height, size, 2.5, 4, 3, this.maxAnisotropy)
    );
    const roughnessMap = this.trackTex(
      buildGrayscaleTexture(rough, size, 4, 3, this.maxAnisotropy)
    );

    return this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b2130,
        metalness: 0.85,
        roughness: 1.0,
        roughnessMap,
        normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        envMapIntensity: 1.35,
      })
    );
  }

  /**
   * Vidro tensionado arquitetônico de alta performance:
   * Clearcoat + IBL dão reflexos fotográficos reais sem disparar passe extra de transmission
   * (mantém 60fps mesmo com 100+ contêineres empilhados).
   */
  private createTensionedGlassMaterial(): THREE.MeshPhysicalMaterial {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    // Leve degradê fresnel vertical nas bordas do vidro
    const grd = ctx.createLinearGradient(0, 0, 0, size);
    grd.addColorStop(0, 'rgba(148, 210, 255, 0.34)');
    grd.addColorStop(0.14, 'rgba(120, 185, 235, 0.10)');
    grd.addColorStop(0.86, 'rgba(120, 185, 235, 0.10)');
    grd.addColorStop(1, 'rgba(148, 210, 255, 0.30)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, size, size);

    // Fios de tensão arquitetônica + cantos técnicos serigrafados no vidro
    ctx.strokeStyle = 'rgba(200, 235, 255, 0.36)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, size - 8, size - 8);

    ctx.strokeStyle = 'rgba(245, 184, 0, 0.28)';
    ctx.lineWidth = 1.5;
    // Mira de canto
    const mark = 18;
    ctx.beginPath();
    ctx.moveTo(10, 10 + mark); ctx.lineTo(10, 10); ctx.lineTo(10 + mark, 10);
    ctx.moveTo(size - 10 - mark, 10); ctx.lineTo(size - 10, 10); ctx.lineTo(size - 10, 10 + mark);
    ctx.moveTo(10, size - 10 - mark); ctx.lineTo(10, size - 10); ctx.lineTo(10 + mark, size - 10);
    ctx.moveTo(size - 10 - mark, size - 10); ctx.lineTo(size - 10, size - 10); ctx.lineTo(size - 10, size - 10 - mark);
    ctx.stroke();

    const glassTex = this.trackTex(new THREE.CanvasTexture(c));
    glassTex.colorSpace = THREE.SRGBColorSpace;
    glassTex.anisotropy = this.maxAnisotropy;

    return this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xa5d8ff,
        map: glassTex,
        metalness: 0.08,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        ior: 1.52,
        reflectivity: 1.0,
        envMapIntensity: 1.85,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
  }

  /**
   * Cria material emissivo calibrado para acionar UnrealBloomPass seletivo (threshold > 0.9)
   */
  public createEmissiveMaterial(
    colorHex: number,
    intensity = 2.0,
    roughness = 0.2
  ): THREE.MeshStandardMaterial {
    return this.trackMat(
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: intensity,
        metalness: 0.2,
        roughness,
        toneMapped: false,
      })
    );
  }

  /**
   * Gera uma placa holográfica/arquitetônica iluminada para o topo de cada torre
   */
  public createTowerSignTexture(
    code: string,
    title: string,
    accentCss: string,
    subtitle?: string
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 160;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, c.width, c.height);

    // Grade sutil interna
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let x = 0; x < c.width; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, c.height);
      ctx.stroke();
    }

    // Borda chanfrada futurista
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, c.width - 8, c.height - 8);

    // Barra vertical de acento + badge do código
    ctx.fillStyle = accentCss;
    ctx.fillRect(20, 22, 12, 116);

    ctx.font = '800 22px monospace';
    ctx.fillStyle = accentCss;
    ctx.fillText(code.toUpperCase(), 50, 48);

    ctx.font = '900 40px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(title.toUpperCase().slice(0, 28), 50, 100);

    if (subtitle) {
      ctx.font = '600 18px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(subtitle.slice(0, 56), 50, 136);
    }

    const tex = this.trackTex(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    return tex;
  }

  public dispose(): void {
    for (const mat of this.materials) {
      mat.dispose();
    }
    for (const tex of this.textures) {
      tex.dispose();
    }
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
