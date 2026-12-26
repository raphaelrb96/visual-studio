import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CyberPbrLibrary } from './pbr-materials';

/**
 * CONSOLES TÉCNICOS FUTURISTAS E MONITORES DE ALTA RESOLUÇÃO (1024×512)
 * Ambiente 100% operacional de jogo/fábrica futurista (sem plantas, abajures ou sofás irrelevantes).
 */

export class SharedOfficePropsPool {
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];

  public readonly deskTop: THREE.BufferGeometry;
  public readonly deskPedestal: THREE.BufferGeometry;
  public readonly deskPad: THREE.BufferGeometry;
  public readonly deskKeyboard: THREE.BufferGeometry;
  public readonly monitorPole: THREE.BufferGeometry;
  public readonly monitorCenter: THREE.BufferGeometry;
  public readonly monitorSide: THREE.BufferGeometry;

  public readonly consoleMat: THREE.MeshStandardMaterial;
  public readonly accentTrimMat: THREE.MeshStandardMaterial;
  public readonly tealPadMat: THREE.MeshStandardMaterial;

  constructor() {
    this.deskTop = this.trackGeo(new RoundedBoxGeometry(4.0, 0.16, 1.55, 3, 0.06));
    this.deskPedestal = this.trackGeo(new RoundedBoxGeometry(0.7, 0.72, 1.2, 2, 0.05));
    this.deskPad = this.trackGeo(new RoundedBoxGeometry(2.2, 0.04, 1.05, 2, 0.02));
    this.deskKeyboard = this.trackGeo(new RoundedBoxGeometry(0.62, 0.05, 0.34, 2, 0.015));
    this.monitorPole = this.trackGeo(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 8));
    this.monitorCenter = this.trackGeo(new RoundedBoxGeometry(2.1, 1.1, 0.08, 2, 0.02));
    this.monitorSide = this.trackGeo(new RoundedBoxGeometry(1.2, 0.72, 0.07, 2, 0.02));

    this.consoleMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e2536, roughness: 0.45, metalness: 0.55 })
    );
    this.accentTrimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.45 })
    );
    this.tealPadMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x123244, roughness: 0.7, metalness: 0.15 })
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
   * Telas de alta resolução (1024×512) com tipografia grande, alto contraste e ZERO ofuscamento.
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
    ctx.font = '800 54px Inter, system-ui, sans-serif';
    ctx.fillText(subtitle.slice(0, 24), 40, 220);

    // Barras de telemetria nítidas
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(40, 290, 944, 28);
    ctx.fillRect(40, 350, 944, 28);
    ctx.fillStyle = accentCss;
    ctx.fillRect(40, 290, 620, 28);
    ctx.fillRect(40, 350, 810, 28);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 28px monospace';
    ctx.fillText('STATUS: OPERACIONAL · TEMPO REAL', 40, 445);

    const tex = this.trackTex(new THREE.CanvasTexture(c));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return this.trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.25,
        roughness: 0.85,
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
 * Console Técnico Futurista (Substitui a mesa com vasinho/caderno por estação operacional limpa)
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
  top.position.y = 0.88;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (const sx of [-1.4, 1.4]) {
    const leg = new THREE.Mesh(pool.deskPedestal, pool.accentTrimMat);
    leg.position.set(sx, 0.44, 0);
    leg.castShadow = true;
    g.add(leg);
  }

  const pad = new THREE.Mesh(pool.deskPad, pool.tealPadMat);
  pad.position.set(0, 0.97, 0.05);
  g.add(pad);

  for (const kx of [-0.52, 0.52]) {
    const kb = new THREE.Mesh(pool.deskKeyboard, pbr.heavySteelBeam);
    kb.position.set(kx, 1.0, 0.2);
    g.add(kb);
  }

  const poleC = new THREE.Mesh(pool.monitorPole, pbr.titaniumHighlight);
  poleC.position.set(0, 1.35, -0.46);
  const monC = new THREE.Mesh(
    pool.monitorCenter,
    pool.createLabelScreenMaterial(opts.leadName, opts.roleLabel, opts.accentCss)
  );
  monC.position.set(0, 1.76, -0.42);
  g.add(poleC, monC);

  if (!opts.compact) {
    const poleL = new THREE.Mesh(pool.monitorPole, pbr.titaniumHighlight);
    poleL.position.set(-1.68, 1.25, -0.22);
    const monL = new THREE.Mesh(
      pool.monitorSide,
      pool.createLabelScreenMaterial('WORK', 'Fluxo Ativo', '#38bdf8')
    );
    monL.position.set(-1.68, 1.6, -0.18);
    monL.rotation.y = 0.28;

    const poleR = new THREE.Mesh(pool.monitorPole, pbr.titaniumHighlight);
    poleR.position.set(1.68, 1.25, -0.22);
    const monR = new THREE.Mesh(
      pool.monitorSide,
      pool.createLabelScreenMaterial('TOOLS', 'Motores IA', '#a855f7')
    );
    monR.position.set(1.68, 1.6, -0.18);
    monR.rotation.y = -0.28;

    g.add(poleL, monL, poleR, monR);
  }

  if (opts.compact) {
    g.scale.setScalar(0.72);
  }
  return g;
}
