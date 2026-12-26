import * as THREE from 'three';

/**
 * Biblioteca PBR Realista (v2 — Texturas Fotográficas 1K Poly Haven CC0 + Armadura Tony Stark)
 *
 * - Usa mapas fotográficos reais (`diff.jpg` sRGB + `nor.jpg` + `arm.jpg` AO/Roughness/Metalness)
 *   para asfalto das avenidas, concreto brutalista dos bairros e aço corrugado dos galpões.
 * - Elimina excesso de brilho: placas e superfícies são calibradas com `toneMapped: true` e
 *   emissive baixo para 100% de legibilidade.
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
  public readonly corrugatedWallMat: THREE.MeshStandardMaterial;

  // Aço estrutural, vidro arquitetônico e materiais da armadura Tony Stark
  public readonly heavySteelBeam: THREE.MeshStandardMaterial;
  public readonly gunmetalArmor: THREE.MeshStandardMaterial;
  public readonly titaniumHighlight: THREE.MeshStandardMaterial;
  public readonly starkArmorObsidian: THREE.MeshPhysicalMaterial;
  public readonly starkArmorGold: THREE.MeshPhysicalMaterial;
  public readonly starkJointCarbon: THREE.MeshStandardMaterial;
  public readonly industrialDeckGrate: THREE.MeshStandardMaterial;
  public readonly rubberJointMat: THREE.MeshStandardMaterial;
  public readonly tensionGlass: THREE.MeshPhysicalMaterial;
  public readonly opticalConduitShell: THREE.MeshStandardMaterial;
  public readonly hazardStripeMat: THREE.MeshStandardMaterial;

  constructor(maxAnisotropy = 8) {
    this.maxAnisotropy = Math.min(16, Math.max(1, maxAnisotropy));

    // 1. Asfalto noturno escuro realista (alto contraste para atmosfera industrial)
    this.asphaltRoadMat = this.loadPolyHavenPbr('asphalt_04', {
      repeat: [22, 22],
      tint: 0x333a47,
      roughness: 0.8,
      metalness: 0.08,
      normalScale: 1.0,
      envMapIntensity: 0.65,
    });

    // 2. Placas de concreto arquitetônico escuro para os 4 bairros e praça central
    this.concreteDistrictMat = this.loadPolyHavenPbr('concrete_panels', {
      repeat: [8, 6],
      tint: 0x323946,
      roughness: 0.88,
      metalness: 0.05,
      normalScale: 0.95,
      envMapIntensity: 0.55,
    });

    // 3. Chapa metálica corrugada escura para paredes laterais/traseiras dos galpões
    this.corrugatedWallMat = this.loadPolyHavenPbr('box_profile_metal_sheet', {
      repeat: [3, 2],
      tint: 0x2c3442,
      roughness: 0.68,
      metalness: 0.72,
      normalScale: 1.1,
      envMapIntensity: 0.75,
    });

    // 4. Vigas e telhados de aço estrutural escuro fosco (zero reflexo branco estourado!)
    this.heavySteelBeam = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x121620,
        metalness: 0.58,
        roughness: 0.72,
        envMapIntensity: 0.55,
      })
    );

    this.gunmetalArmor = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x262f3e,
        metalness: 0.84,
        roughness: 0.36,
        envMapIntensity: 1.05,
      })
    );

    this.titaniumHighlight = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.9,
        roughness: 0.28,
        envMapIntensity: 1.15,
      })
    );

    // 5. Armadura Tony Stark (Obsidian Clearcoat + Brushed Aerospace Gold)
    this.starkArmorObsidian = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e2433,
        metalness: 0.92,
        roughness: 0.2,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.45,
      })
    );

    this.starkArmorGold = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd49c1e,
        metalness: 0.95,
        roughness: 0.2,
        clearcoat: 0.85,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.5,
      })
    );

    this.starkJointCarbon = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0e121a,
        metalness: 0.78,
        roughness: 0.48,
        envMapIntensity: 0.8,
      })
    );

    // 6. Piso interno industrial de aço escuro
    this.industrialDeckGrate = this.loadPolyHavenPbr('concrete_panels', {
      repeat: [3, 2],
      tint: 0x2a3140,
      roughness: 0.62,
      metalness: 0.45,
      normalScale: 0.85,
      envMapIntensity: 0.85,
    });

    this.rubberJointMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b0e14,
        metalness: 0.15,
        roughness: 0.84,
      })
    );

    // 7. Vidro arquitetônico cristalino 360° (transparente nos 4 lados do pavilhão, sem reflexo ofuscante)
    this.tensionGlass = this.trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x9cc9ea,
        metalness: 0.04,
        roughness: 0.08,
        clearcoat: 0.45,
        clearcoatRoughness: 0.12,
        ior: 1.48,
        reflectivity: 0.6,
        envMapIntensity: 0.55,
        transparent: true,
        opacity: 0.13,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    this.opticalConduitShell = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x151a24,
        metalness: 0.78,
        roughness: 0.45,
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
    ctx.fillStyle = '#b48212';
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
        roughness: 0.72,
        metalness: 0.15,
      })
    );
  }

  /**
   * Material emissivo calibrado (controlado! Só ultrapassa 1.45 quando realmente desejado para bloom sutil)
   */
  public createEmissiveMaterial(
    colorHex: number,
    intensity = 1.15,
    roughness = 0.25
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
   * Placa Arquitetônica Industrial 100% LEGÍVEL (Zero estouramento de brilho!)
   * Fundo chumbo fosco, tipografia nítida 1024×256, sem halo ofuscante.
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

    // Fundo escuro sólido industrial de alto contraste
    ctx.fillStyle = '#0a0e16';
    ctx.fillRect(0, 0, c.width, c.height);

    // Moldura fina discreta
    ctx.strokeStyle = '#243044';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

    // Faixa lateral limpa de cor do setor
    ctx.fillStyle = accentCss;
    ctx.fillRect(24, 28, 16, 200);

    // Código do setor
    ctx.font = '800 34px monospace';
    ctx.fillStyle = accentCss;
    ctx.fillText(code.toUpperCase(), 64, 72);

    // Título grande ultra-legível
    ctx.font = '900 56px Inter, system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#f1f5f9';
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
