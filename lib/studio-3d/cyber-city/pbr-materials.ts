import * as THREE from 'three';

/**
 * Biblioteca PBR Cinematográfica v4 — Cimento Rústico Industrial + Pilares Verdes + Brilho Calibrado
 *
 * - Paredes da megaestrutura em CIMENTO RÚSTICO fotográfico (`concrete_panels` com normalScale alto e roughness 0.94).
 * - Materiais estruturais de conclusão (`doneGreenPillarMat`) em verde esmeralda metálico para pilares e borda do teto.
 * - Calibração de brilho confortável (sem ofuscamento nem reflexos brancos agressivos).
 */

const TEX_BASE = '/3d/cyber-city/textures';

export class CyberPbrLibrary {
  private readonly textures: THREE.Texture[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly maxAnisotropy: number;
  private readonly loader = new THREE.TextureLoader();

  // Superfícies industriais fotográficas (Poly Haven CC0)
  public readonly asphaltRoadMat: THREE.MeshStandardMaterial;
  public readonly concreteDistrictMat: THREE.MeshStandardMaterial;
  public readonly rusticCementWallMat: THREE.MeshStandardMaterial;
  public readonly corrugatedWallMat: THREE.MeshStandardMaterial;

  // Aço estrutural, vidro cristalino e acabamentos dos containers hexagonais
  public readonly heavySteelBeam: THREE.MeshStandardMaterial;
  public readonly doneGreenPillarMat: THREE.MeshStandardMaterial;
  public readonly doneGreenTopTrimMat: THREE.MeshStandardMaterial;
  public readonly gunmetalArmor: THREE.MeshStandardMaterial;
  public readonly titaniumHighlight: THREE.MeshStandardMaterial;
  public readonly starkArmorObsidian: THREE.MeshPhysicalMaterial;
  public readonly starkArmorGold: THREE.MeshPhysicalMaterial;
  public readonly starkJointCarbon: THREE.MeshStandardMaterial;
  public readonly industrialDeckGrate: THREE.MeshStandardMaterial;
  public readonly rubberJointMat: THREE.MeshStandardMaterial;
  public readonly tensionGlass: THREE.MeshPhysicalMaterial;
  public readonly brainCapsuleGlass: THREE.MeshPhysicalMaterial;
  public readonly opticalConduitShell: THREE.MeshStandardMaterial;
  public readonly hazardStripeMat: THREE.MeshStandardMaterial;

  constructor(maxAnisotropy = 8) {
    this.maxAnisotropy = Math.min(16, Math.max(1, maxAnisotropy));

    // 1. Asfalto escuro fosco
    this.asphaltRoadMat = this.loadPolyHavenPbr('asphalt_04', {
      repeat: [24, 24],
      tint: 0x262b34,
      roughness: 0.88,
      metalness: 0.05,
      normalScale: 1.0,
      envMapIntensity: 0.35,
    });

    // 2. Piso de concreto industrial escuro fosco (confortável aos olhos)
    this.concreteDistrictMat = this.loadPolyHavenPbr('concrete_panels', {
      repeat: [16, 16],
      tint: 0x2a2f38,
      roughness: 0.92,
      metalness: 0.04,
      normalScale: 1.05,
      envMapIntensity: 0.32,
    });

    // 3. PAREDES DA FÁBRICA EM CIMENTO RÚSTICO BRUTALISTA (textura fotográfica de concreto bruto!)
    this.rusticCementWallMat = this.loadPolyHavenPbr('concrete_panels', {
      repeat: [14, 6],
      tint: 0x454a52,
      roughness: 0.96,
      metalness: 0.03,
      normalScale: 1.55,
      envMapIntensity: 0.28,
    });

    // 4. Chapa metálica escura para detalhes técnicos/portões
    this.corrugatedWallMat = this.loadPolyHavenPbr('box_profile_metal_sheet', {
      repeat: [4, 2],
      tint: 0x252b36,
      roughness: 0.74,
      metalness: 0.62,
      normalScale: 1.0,
      envMapIntensity: 0.45,
    });

    // 5. Vigas e pilares de aço estrutural escuro fosco
    this.heavySteelBeam = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x161b26,
        metalness: 0.52,
        roughness: 0.68,
        envMapIntensity: 0.42,
      })
    );

    // 6. PILARES & BORDA DA PLACA SUPERIOR VERDES (Containers concluídos / executados!)
    this.doneGreenPillarMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.42,
        metalness: 0.55,
        roughness: 0.36,
        envMapIntensity: 0.65,
        toneMapped: true,
      })
    );

    this.doneGreenTopTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.58,
        metalness: 0.42,
        roughness: 0.3,
        envMapIntensity: 0.7,
        toneMapped: true,
      })
    );

    this.gunmetalArmor = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x222a38,
        metalness: 0.78,
        roughness: 0.4,
        envMapIntensity: 0.68,
      })
    );

    this.titaniumHighlight = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x566478,
        metalness: 0.85,
        roughness: 0.34,
        envMapIntensity: 0.75,
      })
    );

    // Acabamentos nobres para o Cérebro Orquestrador & Cápsulas
    this.starkArmorObsidian = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x181e2b,
        metalness: 0.86,
        roughness: 0.28,
        clearcoat: 0.7,
        clearcoatRoughness: 0.16,
        envMapIntensity: 0.85,
      })
    );

    this.starkArmorGold = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xc9941c,
        metalness: 0.9,
        roughness: 0.26,
        clearcoat: 0.65,
        clearcoatRoughness: 0.15,
        envMapIntensity: 0.9,
      })
    );

    this.starkJointCarbon = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f131c,
        metalness: 0.72,
        roughness: 0.54,
        envMapIntensity: 0.5,
      })
    );

    // Piso interno dos hexágonos
    this.industrialDeckGrate = this.loadPolyHavenPbr('concrete_panels', {
      repeat: [2, 2],
      tint: 0x252b38,
      roughness: 0.78,
      metalness: 0.32,
      normalScale: 0.8,
      envMapIntensity: 0.45,
    });

    this.rubberJointMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0c0f16,
        metalness: 0.12,
        roughness: 0.88,
      })
    );

    // Vidro arquitetônico cristalino espelhado (máxima transparência e zero clarão branco)
    this.tensionGlass = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xcbe4fa,
        metalness: 0.06,
        roughness: 0.12,
        clearcoat: 0.28,
        clearcoatRoughness: 0.18,
        ior: 1.46,
        reflectivity: 0.48,
        envMapIntensity: 0.45,
        transparent: true,
        opacity: 0.045,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    // Vidro óptico da cápsula do cérebro artificial
    this.brainCapsuleGlass = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xa5d8ff,
        metalness: 0.08,
        roughness: 0.08,
        clearcoat: 0.6,
        clearcoatRoughness: 0.1,
        ior: 1.5,
        reflectivity: 0.7,
        envMapIntensity: 0.65,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    this.opticalConduitShell = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x151a24,
        metalness: 0.72,
        roughness: 0.52,
      })
    );

    this.hazardStripeMat = this.createHazardStripeMaterial();
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.textures.push(t);
    return t;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private loadPolyHavenPbr(
    id: string,
    opts: {
      repeat: [number, number];
      tint: number;
      roughness: number;
      metalness: number;
      normalScale: number;
      envMapIntensity: number;
    }
  ): THREE.MeshStandardMaterial {
    const setup = (tex: THREE.Texture, isColor: boolean) => {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(opts.repeat[0], opts.repeat[1]);
      tex.anisotropy = this.maxAnisotropy;
      if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
      return this.trackTex(tex);
    };

    const map = setup(this.loader.load(`${TEX_BASE}/${id}/diff.jpg`), true);
    const normalMap = setup(this.loader.load(`${TEX_BASE}/${id}/nor.jpg`), false);
    const armMap = setup(this.loader.load(`${TEX_BASE}/${id}/arm.jpg`), false);

    return this.trackMat(
      new THREE.MeshStandardMaterial({
        color: opts.tint,
        map,
        normalMap,
        normalScale: new THREE.Vector2(opts.normalScale, opts.normalScale),
        aoMap: armMap,
        aoMapIntensity: 0.85,
        roughnessMap: armMap,
        roughness: opts.roughness,
        metalnessMap: armMap,
        metalness: opts.metalness,
        envMapIntensity: opts.envMapIntensity,
      })
    );
  }

  private createHazardStripeMaterial(): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#14171f';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#9c7212';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 64);
      ctx.lineTo(x + 22, 64);
      ctx.lineTo(x + 54, 0);
      ctx.lineTo(x + 32, 0);
      ctx.closePath();
      ctx.fill();
    }
    const tex = this.trackTex(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 1);
    tex.anisotropy = this.maxAnisotropy;

    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.78,
        metalness: 0.12,
      })
    );
  }

  public createEmissiveMaterial(
    colorHex: number,
    intensity = 0.85,
    roughness = 0.28
  ): THREE.MeshStandardMaterial {
    return this.trackMat(
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: intensity,
        metalness: 0.15,
        roughness,
        toneMapped: true,
      })
    );
  }

  /**
   * Placa Arquitetônica Industrial 100% Legível com contraste confortável
   */
  public createIndustrialSignTexture(
    code: string,
    title: string,
    accentCss: string,
    subtitle?: string
  ): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.strokeStyle = '#243044';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

    ctx.fillStyle = accentCss;
    ctx.fillRect(24, 28, 16, 200);

    ctx.font = '800 34px monospace';
    ctx.fillStyle = accentCss;
    ctx.fillText(code.toUpperCase(), 64, 72);

    ctx.font = '900 54px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(title.toUpperCase().slice(0, 28), 64, 152);

    if (subtitle) {
      ctx.font = '600 28px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(subtitle.slice(0, 52), 64, 212);
    }

    const tex = this.trackTex(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    return tex;
  }

  public dispose(): void {
    for (const mat of this.materials) mat.dispose();
    for (const tex of this.textures) tex.dispose();
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
