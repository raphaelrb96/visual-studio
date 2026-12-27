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

  // Geometrias e materiais compartilhados da Mesa / Painel de Comando Futurista
  public readonly cmdBaseSlab: THREE.BufferGeometry;
  public readonly cmdPedestalLeg: THREE.BufferGeometry;
  public readonly cmdMainDeck: THREE.BufferGeometry;
  public readonly cmdSlantedPanel: THREE.BufferGeometry;
  public readonly cmdKeyboardBase: THREE.BufferGeometry;
  public readonly cmdKeyCap: THREE.BufferGeometry;
  public readonly cmdSpaceBar: THREE.BufferGeometry;
  public readonly cmdRoundButton: THREE.BufferGeometry;
  public readonly cmdSquareButton: THREE.BufferGeometry;
  public readonly cmdSliderTrack: THREE.BufferGeometry;
  public readonly cmdSliderKnob: THREE.BufferGeometry;
  public readonly cmdMiniScreen: THREE.BufferGeometry;
  public readonly cmdBtnMats: {
    emerald: THREE.MeshStandardMaterial;
    amber: THREE.MeshStandardMaterial;
    cyan: THREE.MeshStandardMaterial;
    rose: THREE.MeshStandardMaterial;
    keycap: THREE.MeshStandardMaterial;
  };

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

    // Painel de Comando Futurista (reutilizado em todos os containers e Orquestrador)
    this.cmdBaseSlab = this.trackGeo(new RoundedBoxGeometry(4.3, 0.12, 1.35, 2, 0.04));
    this.cmdPedestalLeg = this.trackGeo(new RoundedBoxGeometry(0.56, 1.28, 0.96, 2, 0.06));
    this.cmdMainDeck = this.trackGeo(new RoundedBoxGeometry(4.5, 0.16, 1.48, 3, 0.05));
    this.cmdSlantedPanel = this.trackGeo(new RoundedBoxGeometry(4.2, 0.1, 1.08, 2, 0.03));
    this.cmdKeyboardBase = this.trackGeo(new RoundedBoxGeometry(1.36, 0.04, 0.52, 2, 0.012));
    this.cmdKeyCap = this.trackGeo(new THREE.BoxGeometry(0.085, 0.028, 0.085));
    this.cmdSpaceBar = this.trackGeo(new THREE.BoxGeometry(0.48, 0.028, 0.085));
    this.cmdRoundButton = this.trackGeo(new THREE.CylinderGeometry(0.052, 0.058, 0.035, 14));
    this.cmdSquareButton = this.trackGeo(new THREE.BoxGeometry(0.11, 0.032, 0.085));
    this.cmdSliderTrack = this.trackGeo(new THREE.BoxGeometry(0.035, 0.02, 0.34));
    this.cmdSliderKnob = this.trackGeo(new THREE.BoxGeometry(0.085, 0.045, 0.065));
    this.cmdMiniScreen = this.trackGeo(new THREE.PlaneGeometry(0.92, 0.32));

    const mkBtnMat = (hex: number, emissiveInt = 0.85) =>
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: emissiveInt,
          roughness: 0.3,
          metalness: 0.1,
          toneMapped: true,
        })
      );
    this.cmdBtnMats = {
      emerald: mkBtnMat(0x10b981),
      amber: mkBtnMat(0xf5b800),
      cyan: mkBtnMat(0x38bdf8),
      rose: mkBtnMat(0xf43f5e),
      keycap: this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.22,
          roughness: 0.45,
          metalness: 0.15,
        })
      ),
    };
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

/**
 * MESA / PAINEL DE COMANDO FUTURISTA COM TECLADO E VÁRIOS BOTÕES LUMINOSOS
 * - Frente operacional voltada para `+Z` local (de frente para o Robô!).
 */
export function createFuturisticCommandConsole(
  opts: {
    scale?: number;
    accentCss?: string;
    title?: string;
  },
  pool: SharedOfficePropsPool,
  pbr: CyberPbrLibrary
): THREE.Group {
  const g = new THREE.Group();

  // Base no piso + 2 pedestais sólidos + tampo amplo
  const base = new THREE.Mesh(pool.cmdBaseSlab, pbr.heavySteelBeam);
  base.position.y = 0.06;
  base.receiveShadow = true;
  g.add(base);

  for (const sx of [-1.48, 1.48]) {
    const leg = new THREE.Mesh(pool.cmdPedestalLeg, pool.consoleMat);
    leg.position.set(sx, 0.72, 0);
    leg.castShadow = true;
    g.add(leg);
  }

  const deck = new THREE.Mesh(pool.cmdMainDeck, pool.consoleMat);
  deck.position.y = 1.42;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  // Painel inclinado voltado para o robô (+Z) com teclado + botões + sliders + mini-display
  const panelPivot = new THREE.Group();
  panelPivot.position.set(0, 1.54, 0.06);
  panelPivot.rotation.x = 0.24;
  g.add(panelPivot);

  const slanted = new THREE.Mesh(pool.cmdSlantedPanel, pbr.heavySteelBeam);
  panelPivot.add(slanted);

  // Teclado Mecânico Central Iluminado
  const kbBase = new THREE.Mesh(pool.cmdKeyboardBase, pbr.starkArmorObsidian);
  kbBase.position.set(0, 0.06, 0.16);
  panelPivot.add(kbBase);

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 10; col++) {
      const key = new THREE.Mesh(pool.cmdKeyCap, pool.cmdBtnMats.keycap);
      key.position.set(-0.48 + col * 0.106, 0.088, 0.04 + row * 0.11);
      panelPivot.add(key);
    }
  }
  const spaceBar = new THREE.Mesh(pool.cmdSpaceBar, pool.cmdBtnMats.cyan);
  spaceBar.position.set(0, 0.088, 0.36);
  panelPivot.add(spaceBar);

  // Painel Esquerdo: Fileira de Botões Coloridos + Sliders Táticos
  const btnCycle = [
    pool.cmdBtnMats.emerald,
    pool.cmdBtnMats.cyan,
    pool.cmdBtnMats.amber,
    pool.cmdBtnMats.rose,
  ];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const btn = new THREE.Mesh(pool.cmdRoundButton, btnCycle[(r + c) % btnCycle.length]);
      btn.position.set(-1.68 + c * 0.18, 0.068, 0.02 + r * 0.2);
      panelPivot.add(btn);
    }
  }
  for (let s = 0; s < 3; s++) {
    const track = new THREE.Mesh(pool.cmdSliderTrack, pbr.heavySteelBeam);
    track.position.set(-1.65 + s * 0.22, 0.06, -0.26);
    const knob = new THREE.Mesh(
      pool.cmdSliderKnob,
      s === 1 ? pool.cmdBtnMats.amber : pool.cmdBtnMats.cyan
    );
    knob.position.set(-1.65 + s * 0.22, 0.08, -0.26 + (s - 1) * 0.08);
    panelPivot.add(track, knob);
  }

  // Painel Direito: Botões Quadrados de Comando + Mini Tela de Status
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      const sq = new THREE.Mesh(pool.cmdSquareButton, btnCycle[(r * 2 + c) % btnCycle.length]);
      sq.position.set(1.06 + c * 0.19, 0.068, 0.04 + r * 0.18);
      panelPivot.add(sq);
    }
  }

  const miniScreen = new THREE.Mesh(
    pool.cmdMiniScreen,
    pool.createLabelScreenMaterial(opts.title || 'PAINEL', 'COMANDO ATIVO', opts.accentCss || '#38bdf8')
  );
  miniScreen.rotation.x = -Math.PI / 2;
  miniScreen.position.set(1.36, 0.056, -0.26);
  panelPivot.add(miniScreen);

  const centerScreen = new THREE.Mesh(
    pool.cmdMiniScreen,
    pool.createLabelScreenMaterial('TERMINAL', 'CONEXÃO NEURAL', opts.accentCss || '#f5b800')
  );
  centerScreen.rotation.x = -Math.PI / 2;
  centerScreen.position.set(0, 0.056, -0.26);
  panelPivot.add(centerScreen);

  if (opts.scale && opts.scale !== 1) {
    g.scale.setScalar(opts.scale);
  }
  return g;
}
