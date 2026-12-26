import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CyberPbrLibrary } from './pbr-materials';

/**
 * ESTAÇÕES DE COMPUTADOR FUTURISTAS COM FRENTE E VERSO REAIS (1024×512)
 *
 * - As telas luminosas apontam SEMPRE para `+Z` local (onde ficam o teclado, o touchpad
 *   holográfico e o tapete tático do operador), enquanto a carcaça metálica escura fica em `-Z`.
 * - Assim o Robô NPC posicionado em `z = +0.66` com `rotation.y = Math.PI` fica SEMPRE
 *   NA FRENTE DO COMPUTADOR olhando diretamente para as telas e digitando no teclado!
 */

export class SharedOfficePropsPool {
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];

  public readonly deskTop: THREE.BufferGeometry;
  public readonly deskPedestal: THREE.BufferGeometry;
  public readonly deskPad: THREE.BufferGeometry;
  public readonly deskKeyboard: THREE.BufferGeometry;
  public readonly operatorFloorMat: THREE.BufferGeometry;
  public readonly monitorPole: THREE.BufferGeometry;
  public readonly monitorCenterBack: THREE.BufferGeometry;
  public readonly monitorCenterFace: THREE.BufferGeometry;
  public readonly monitorSideBack: THREE.BufferGeometry;
  public readonly monitorSideFace: THREE.BufferGeometry;

  public readonly consoleMat: THREE.MeshStandardMaterial;
  public readonly accentTrimMat: THREE.MeshStandardMaterial;
  public readonly tealPadMat: THREE.MeshStandardMaterial;
  public readonly operatorMatSurface: THREE.MeshStandardMaterial;

  constructor() {
    this.deskTop = this.trackGeo(new RoundedBoxGeometry(4.2, 0.14, 1.38, 3, 0.05));
    this.deskPedestal = this.trackGeo(new RoundedBoxGeometry(0.64, 0.78, 1.12, 2, 0.05));
    this.deskPad = this.trackGeo(new RoundedBoxGeometry(2.05, 0.03, 0.88, 2, 0.015));
    this.deskKeyboard = this.trackGeo(new RoundedBoxGeometry(0.58, 0.04, 0.28, 2, 0.012));
    this.operatorFloorMat = this.trackGeo(new RoundedBoxGeometry(1.75, 0.025, 1.15, 2, 0.01));

    this.monitorPole = this.trackGeo(new THREE.CylinderGeometry(0.048, 0.058, 0.92, 10));
    this.monitorCenterBack = this.trackGeo(new RoundedBoxGeometry(2.04, 1.1, 0.075, 2, 0.02));
    this.monitorCenterFace = this.trackGeo(new THREE.PlaneGeometry(1.94, 1.0));
    this.monitorSideBack = this.trackGeo(new RoundedBoxGeometry(1.18, 0.76, 0.065, 2, 0.02));
    this.monitorSideFace = this.trackGeo(new THREE.PlaneGeometry(1.1, 0.68));

    this.consoleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x192030, roughness: 0.42, metalness: 0.62 })
    );
    this.accentTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd99b16, roughness: 0.34, metalness: 0.55 })
    );
    this.tealPadMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f2c3d,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.18,
        roughness: 0.55,
        metalness: 0.2,
      })
    );
    this.operatorMatSurface = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111724, roughness: 0.85, metalness: 0.15 })
    );
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }
  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }
  public trackTex<T extends THREE.Texture>(t: T): T {
    this.texs.push(t);
    return t;
  }

  /**
   * Telas de alta resolução (1024×512) em Português com tipografia grande, alto contraste e ZERO ofuscamento.
   */
  public createLabelScreenMaterial(
    title: string,
    subtitle: string,
    accentCss: string
  ): THREE.MeshStandardMaterial {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, 1024, 512);
    ctx.strokeStyle = accentCss;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 1008, 496);

    ctx.fillStyle = accentCss;
    ctx.fillRect(0, 0, 1024, 88);
    ctx.fillStyle = '#060a12';
    ctx.font = '900 44px Inter, system-ui, sans-serif';
    ctx.fillText(title.toUpperCase().slice(0, 22), 36, 60);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 50px Inter, system-ui, sans-serif';
    ctx.fillText(subtitle.slice(0, 25), 40, 215);

    // Barras de telemetria nítidas
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(40, 286, 944, 28);
    ctx.fillRect(40, 346, 944, 28);
    ctx.fillStyle = accentCss;
    ctx.fillRect(40, 286, 640, 28);
    ctx.fillRect(40, 346, 820, 28);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 28px monospace';
    ctx.fillText('TERMINAL ATIVO · TEMPO REAL', 40, 445);

    const tex = this.trackTex(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.28,
        roughness: 0.82,
        metalness: 0.0,
        toneMapped: true,
      })
    );
  }

  public dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
    this.geos.length = 0;
    this.mats.length = 0;
    this.texs.length = 0;
  }
}

/**
 * Estação de Trabalho Operacional (Frente do computador = `+Z` local, onde o NPC opera!)
 */
export function createOrangeWorkstationDesk(
  opts: {
    leadName: string;
    roleLabel: string;
    accentCss: string;
    compact?: boolean;
  },
  pool: SharedOfficePropsPool,
  pbr: CyberPbrLibrary
): THREE.Group {
  const g = new THREE.Group();

  const top = new THREE.Mesh(pool.deskTop, pool.consoleMat);
  top.position.y = 0.86;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (const sx of [-1.32, 1.32]) {
    const leg = new THREE.Mesh(pool.deskPedestal, pool.accentTrimMat);
    leg.position.set(sx, 0.41, 0);
    leg.castShadow = true;
    g.add(leg);
  }

  // Tapete iluminado de operação NA FRENTE DO COMPUTADOR (+Z)
  const opMat = new THREE.Mesh(pool.operatorFloorMat, pool.operatorMatSurface);
  opMat.position.set(0, 0.015, 0.92);
  opMat.receiveShadow = true;
  g.add(opMat);

  // Touchpad e teclados voltados para o operador (+Z)
  const pad = new THREE.Mesh(pool.deskPad, pool.tealPadMat);
  pad.position.set(0, 0.945, 0.14);
  g.add(pad);

  for (const kx of [-0.46, 0.46]) {
    const kb = new THREE.Mesh(pool.deskKeyboard, pbr.titaniumHighlight);
    kb.position.set(kx, 0.97, 0.28);
    g.add(kb);
  }

  // Monitor Central: Carcaça traseira sólida em -Z + Tela luminosa apenas na face frontal (+Z)!
  const poleC = new THREE.Mesh(pool.monitorPole, pbr.titaniumHighlight);
  poleC.position.set(0, 1.3, -0.44);
  const monCBack = new THREE.Mesh(pool.monitorCenterBack, pbr.heavySteelBeam);
  monCBack.position.set(0, 1.66, -0.38);
  monCBack.castShadow = true;
  const monCFace = new THREE.Mesh(
    pool.monitorCenterFace,
    pool.createLabelScreenMaterial(opts.leadName, opts.roleLabel, opts.accentCss)
  );
  monCFace.position.set(0, 1.66, -0.338);
  g.add(poleC, monCBack, monCFace);

  if (!opts.compact) {
    // Monitor Lateral Esquerdo com 22cm de folga lateral limpa (zero sobreposição com o monitor central!)
    const monLGroup = new THREE.Group();
    monLGroup.position.set(-1.78, 1.58, -0.14);
    monLGroup.rotation.y = 0.3;
    const monLBack = new THREE.Mesh(pool.monitorSideBack, pbr.heavySteelBeam);
    const monLFace = new THREE.Mesh(
      pool.monitorSideFace,
      pool.createLabelScreenMaterial('FLUXO', 'Sincronia Neural', '#38bdf8')
    );
    monLFace.position.z = 0.036;
    monLGroup.add(monLBack, monLFace);

    const poleL = new THREE.Mesh(pool.monitorPole, pbr.titaniumHighlight);
    poleL.position.set(-1.78, 1.22, -0.18);

    // Monitor Lateral Direito com 22cm de folga lateral limpa (zero sobreposição com o monitor central!)
    const monRGroup = new THREE.Group();
    monRGroup.position.set(1.78, 1.58, -0.14);
    monRGroup.rotation.y = -0.3;
    const monRBack = new THREE.Mesh(pool.monitorSideBack, pbr.heavySteelBeam);
    const monRFace = new THREE.Mesh(
      pool.monitorSideFace,
      pool.createLabelScreenMaterial('MOTORES', 'Núcleos & Filas', '#a855f7')
    );
    monRFace.position.z = 0.036;
    monRGroup.add(monRBack, monRFace);

    const poleR = new THREE.Mesh(pool.monitorPole, pbr.titaniumHighlight);
    poleR.position.set(1.78, 1.22, -0.18);

    g.add(poleL, monLGroup, poleR, monRGroup);
  }

  if (opts.compact) {
    g.scale.setScalar(0.84);
  }
  return g;
}
