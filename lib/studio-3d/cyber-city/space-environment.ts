import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CyberPbrLibrary } from './pbr-materials';

/**
 * PAVIMENTO INDUSTRIAL COMPACTO EM CIMENTO RÚSTICO (176m × 176m × 18m) + ARRANHA-CÉU DE ANDARES EM LOTE
 *
 * - Trabalho Individual: simula fielmente UM ANDAR de edifício industrial futurista com pé-direito
 *   realista (`18m`), paredes de cimento rústico próximas, vigas de concreto aparente no teto e
 *   laje fechada (nunca ultrapassada pelo zoom out!).
 * - Trabalho em Lote (`setSkyscraperFloors`): empilha ANDARES COMPLETOS da sala industrial um sobre
 *   o outro (`FLOOR_STEP_Y = 18.5m`), formando visualmente um EDIFÍCIO / ARRANHA-CÉU GIGANTE!
 */

export const BUILDING_FLOOR_SIZE = 176;
export const BUILDING_FLOOR_HEIGHT = 18.0;
export const BUILDING_FLOOR_STEP_Y = 18.5;

export interface SkyscraperFloorSpec {
  floorIndex: number;
  title: string;
  subtitle: string;
  statusHex: number;
  statusCss: string;
}

export interface SpaceEnvironmentHandle {
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly ceilingHeight: number;
  readonly floorBaseY: number;
  ensureBounds: (requiredRadius: number, requiredHeight: number) => void;
  setActiveFloorY: (baseY: number) => void;
  setSkyscraperFloors: (floors: SkyscraperFloorSpec[]) => void;
  setOverheadVisible: (visible: boolean) => void;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

export function buildOrbitalSpaceEnvironment(
  scene: THREE.Scene,
  pbr: CyberPbrLibrary,
  baseFloorWidth = BUILDING_FLOOR_SIZE,
  baseFloorDepth = BUILDING_FLOOR_SIZE,
  baseCeilingHeight = BUILDING_FLOOR_HEIGHT
): SpaceEnvironmentHandle {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const enclosureRoot = new THREE.Group();
  scene.add(enclosureRoot);

  const skyscraperGroup = new THREE.Group();
  scene.add(skyscraperGroup);
  const skyscraperDisposables: Array<{ dispose: () => void }> = [];
  let lastSkyscraperKey = '';

  const halfWBase = baseFloorWidth / 2;
  const halfDBase = baseFloorDepth / 2;
  let currentScaleXZ = 1.0;
  let activeFloorBaseY = 0;

  const ceilingDeckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161a22,
      roughness: 0.94,
      metalness: 0.1,
      envMapIntensity: 0.22,
      side: THREE.DoubleSide,
    })
  );

  const softCeilingLampMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8fa3bd,
      emissive: 0x5c7291,
      emissiveIntensity: 0.34,
      roughness: 0.65,
      toneMapped: true,
    })
  );

  const subtleVentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d2738,
      emissive: 0x18253a,
      emissiveIntensity: 0.25,
      roughness: 0.72,
      toneMapped: true,
    })
  );

  const colGeo = trackGeo(new RoundedBoxGeometry(2.0, baseCeilingHeight, 2.2, 2, 0.08));
  const signFaceGeo = trackGeo(new THREE.PlaneGeometry(15.0, 3.0));

  const buildCompactCementWall = (opts: {
    length: number;
    pos: [number, number, number];
    rotY: number;
    code: string;
    title: string;
    subtitle: string;
    accentCss: string;
  }) => {
    const group = new THREE.Group();
    group.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
    group.rotation.y = opts.rotY;

    // Parede do andar 100% em CIMENTO RÚSTICO (pé-direito realista de 18m)
    const cementWall = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.length, baseCeilingHeight, 1.8)),
      pbr.rusticCementWallMat
    );
    cementWall.position.set(0, baseCeilingHeight / 2, 0);
    cementWall.receiveShadow = true;
    group.add(cementWall);

    const curb = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(opts.length, 0.42, 2.2)),
      pbr.hazardStripeMat
    );
    curb.position.set(0, 0.21, 0.2);
    group.add(curb);

    // Faixa estreita de ventilação / janela técnica alta perto da laje (y = 14.8m)
    const ventBand = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(opts.length - 12, 1.5)),
      subtleVentMat
    );
    ventBand.position.set(0, baseCeilingHeight - 3.0, 0.94);
    group.add(ventBand);

    // Pilares estruturais de edifício a cada ~22m
    const bayCount = 8;
    for (let i = 0; i <= bayCount; i++) {
      const x = -opts.length / 2 + (i / bayCount) * opts.length;
      const col = new THREE.Mesh(colGeo, pbr.heavySteelBeam);
      col.position.set(x, baseCeilingHeight / 2, 0.8);
      group.add(col);
    }

    const signTex = pbr.createIndustrialSignTexture(
      opts.code,
      opts.title,
      opts.accentCss,
      opts.subtitle
    );
    const signMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.14,
        roughness: 0.9,
        toneMapped: true,
      })
    );
    const signMesh = new THREE.Mesh(signFaceGeo, signMat);
    signMesh.position.set(0, 11.4, 1.05);
    group.add(signMesh);

    enclosureRoot.add(group);
  };

  buildCompactCementWall({
    length: baseFloorWidth,
    pos: [0, 0, -halfDBase + 0.9],
    rotY: 0,
    code: 'PAVIMENTO NORTE · SETOR 01',
    title: 'ANDAR INDUSTRIAL NEURAL',
    subtitle: 'ARQUITETURA, VOZ & NÚCLEO DE PROCESSAMENTO',
    accentCss: '#38bdf8',
  });

  buildCompactCementWall({
    length: baseFloorWidth,
    pos: [0, 0, halfDBase - 0.9],
    rotY: Math.PI,
    code: 'PAVIMENTO SUL · ACESSO',
    title: 'ENTRADA DO ANDAR',
    subtitle: 'EXPLORAÇÃO VIRTUAL EM 1ª PESSOA',
    accentCss: '#d9a01b',
  });

  buildCompactCementWall({
    length: baseFloorDepth,
    pos: [-halfWBase + 0.9, 0, 0],
    rotY: Math.PI / 2,
    code: 'PAVIMENTO OESTE · SETOR 04',
    title: 'AUDITORIA & DATA CENTER',
    subtitle: 'QUALIDADE DETERMINÍSTICA E ARMAZENAMENTO',
    accentCss: '#10b981',
  });

  buildCompactCementWall({
    length: baseFloorDepth,
    pos: [halfWBase - 0.9, 0, 0],
    rotY: -Math.PI / 2,
    code: 'PAVIMENTO LESTE · SETORES 02 & 03',
    title: 'TRILHA, ATIVOS IA & RENDER',
    subtitle: 'CONTAINERS HEXAGONAIS DE PRODUÇÃO',
    accentCss: '#a855f7',
  });

  // ── LAJE DE TETO DO ANDAR (y = 18m) + VIGAS DE CONCRETO APARENTE + LUMINÁRIAS CALMAS ──
  const overheadGroup = new THREE.Group();
  enclosureRoot.add(overheadGroup);

  const roofSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(baseFloorWidth + 2, 0.8, baseFloorDepth + 2)),
    ceilingDeckMat
  );
  roofSlab.position.y = baseCeilingHeight + 0.4;
  overheadGroup.add(roofSlab);

  const beamGeoX = trackGeo(new THREE.BoxGeometry(baseFloorWidth - 2, 1.0, 1.1));
  const beamGeoZ = trackGeo(new THREE.BoxGeometry(1.1, 1.0, baseFloorDepth - 2));
  const lampGeo = trackGeo(new THREE.BoxGeometry(11.0, 0.16, 1.0));

  for (let z = -66; z <= 66; z += 22) {
    const beam = new THREE.Mesh(beamGeoX, pbr.heavySteelBeam);
    beam.position.set(0, baseCeilingHeight - 0.5, z);
    overheadGroup.add(beam);

    for (let x = -54; x <= 54; x += 36) {
      const lamp = new THREE.Mesh(lampGeo, softCeilingLampMat);
      lamp.position.set(x, baseCeilingHeight - 1.05, z);
      overheadGroup.add(lamp);
    }
  }

  for (const sx of [-44, 0, 44]) {
    const spine = new THREE.Mesh(beamGeoZ, pbr.heavySteelBeam);
    spine.position.set(sx, baseCeilingHeight - 0.45, 0);
    overheadGroup.add(spine);
  }

  // ── RECONSTRUTOR DO ARRANHA-CÉU DE ANDARES COMPLETOS (MODO LOTE) ──
  const clearSkyscraper = () => {
    while (skyscraperGroup.children.length > 0) {
      skyscraperGroup.remove(skyscraperGroup.children[0]);
    }
    for (const d of skyscraperDisposables) d.dispose();
    skyscraperDisposables.length = 0;
  };

  const setSkyscraperFloors = (floors: SkyscraperFloorSpec[]) => {
    const key = floors.map((f) => `${f.floorIndex}:${f.statusHex}:${f.title}`).join('|');
    if (key === lastSkyscraperKey) return;
    lastSkyscraperKey = key;
    clearSkyscraper();

    if (floors.length <= 1) return;

    const bSize = baseFloorWidth * currentScaleXZ;

    // UNIVERSO EXTERNO DO EDIFÍCIO (Praça asfaltada + horizonte industrial + cobertura/teto do arranha-céu!)
    const plazaGeo = new THREE.PlaneGeometry(bSize * 4.5, bSize * 4.5);
    const plazaMesh = new THREE.Mesh(plazaGeo, pbr.asphaltRoadMat);
    plazaMesh.rotation.x = -Math.PI / 2;
    plazaMesh.position.y = -0.35;
    plazaMesh.receiveShadow = true;
    skyscraperGroup.add(plazaMesh);

    // Prédios industriais distantes sutis no horizonte para compor o universo urbano do arranha-céu
    const horizonMat = new THREE.MeshStandardMaterial({
      color: 0x101520,
      roughness: 0.92,
      metalness: 0.15,
    });
    const horizonGeo = new THREE.BoxGeometry(44, 1, 44);
    skyscraperDisposables.push(plazaGeo, horizonMat, horizonGeo);
    const horizonCoords: Array<[number, number, number]> = [
      [-230, 85, -210],
      [220, 110, -195],
      [-245, 70, 165],
      [240, 95, 185],
      [0, 125, -260],
    ];
    for (const [hx, hh, hz] of horizonCoords) {
      const b = new THREE.Mesh(horizonGeo, horizonMat);
      b.scale.y = hh;
      b.position.set(hx, hh / 2 - 0.35, hz);
      skyscraperGroup.add(b);
    }

    const slabGeo = new THREE.BoxGeometry(bSize + 3.2, 1.4, bSize + 3.2);
    const wallBandGeo = new THREE.BoxGeometry(bSize + 1.4, BUILDING_FLOOR_HEIGHT - 6.0, bSize + 1.4);
    const glassBandGeo = new THREE.BoxGeometry(bSize + 1.8, 5.2, bSize + 1.8);
    const signBoardGeo = new THREE.PlaneGeometry(46, 7.2);
    skyscraperDisposables.push(slabGeo, wallBandGeo, glassBandGeo, signBoardGeo);

    floors.forEach((fl) => {
      // Pula o andar 0 (já representado pela sala detalhada atual!) e empilha os demais andares do edifício!
      if (fl.floorIndex === 0) return;
      const yBase = fl.floorIndex * BUILDING_FLOOR_STEP_Y;

      const floorGrp = new THREE.Group();
      floorGrp.position.y = yBase;

      // Laje de cimento rústico do andar
      const slab = new THREE.Mesh(slabGeo, pbr.rusticCementWallMat);
      slab.position.y = 0.7;
      floorGrp.add(slab);

      // Corpo de cimento rústico + faixa panorâmica de vidro do andar
      const body = new THREE.Mesh(wallBandGeo, pbr.rusticCementWallMat);
      body.position.y = 1.4 + (BUILDING_FLOOR_HEIGHT - 6.0) / 2;
      floorGrp.add(body);

      const glassBand = new THREE.Mesh(glassBandGeo, pbr.tensionGlass);
      glassBand.position.y = BUILDING_FLOOR_HEIGHT - 2.8;
      floorGrp.add(glassBand);

      // Faixa LED discreta de status na fachada do andar
      const rimMat = new THREE.MeshStandardMaterial({
        color: fl.statusHex,
        emissive: fl.statusHex,
        emissiveIntensity: 0.65,
        roughness: 0.35,
        toneMapped: true,
      });
      const rimGeo = new THREE.BoxGeometry(bSize + 3.6, 0.48, bSize + 3.6);
      skyscraperDisposables.push(rimMat, rimGeo);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = BUILDING_FLOOR_HEIGHT - 0.15;
      floorGrp.add(rim);

      // Letreiro externo gigante na fachada Sul e Norte do andar do Arranha-Céu
      const tex = pbr.createIndustrialSignTexture(
        `ANDAR ${String(fl.floorIndex + 1).padStart(2, '0')}`,
        fl.title,
        fl.statusCss,
        fl.subtitle
      );
      const sMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.18,
        roughness: 0.88,
        toneMapped: true,
      });
      skyscraperDisposables.push(tex, sMat);

      const signS = new THREE.Mesh(signBoardGeo, sMat);
      signS.position.set(0, 8.2, bSize / 2 + 1.0);
      const signN = new THREE.Mesh(signBoardGeo, sMat);
      signN.position.set(0, 8.2, -(bSize / 2 + 1.0));
      signN.rotation.y = Math.PI;
      floorGrp.add(signS, signN);

      skyscraperGroup.add(floorGrp);
    });

    // TETO / COBERTURA MONUMENTAL NO TOPO DO ARRANHA-CÉU (Simula o edifício fechado com teto previsto!)
    const topY = floors.length * BUILDING_FLOOR_STEP_Y;
    const roofCapGeo = new THREE.BoxGeometry(bSize + 4.4, 2.4, bSize + 4.4);
    const penthouseGeo = new THREE.BoxGeometry(bSize * 0.42, 7.5, bSize * 0.42);
    const antennaGeo = new THREE.CylinderGeometry(0.45, 0.9, 26, 8);
    skyscraperDisposables.push(roofCapGeo, penthouseGeo, antennaGeo);

    const roofCap = new THREE.Mesh(roofCapGeo, pbr.rusticCementWallMat);
    roofCap.position.y = topY + 1.2;
    const penthouse = new THREE.Mesh(penthouseGeo, pbr.heavySteelBeam);
    penthouse.position.y = topY + 6.1;
    const antenna = new THREE.Mesh(antennaGeo, pbr.titaniumHighlight);
    antenna.position.y = topY + 22.5;
    skyscraperGroup.add(roofCap, penthouse, antenna);
  };

  return {
    get halfWidth() {
      return halfWBase * currentScaleXZ - 2.5;
    },
    get halfDepth() {
      return halfDBase * currentScaleXZ - 2.5;
    },
    get ceilingHeight() {
      return baseCeilingHeight;
    },
    get floorBaseY() {
      return activeFloorBaseY;
    },
    ensureBounds(requiredRadius: number, _requiredHeight: number) {
      const targetScaleXZ = Math.max(1.0, (requiredRadius + 16) / halfWBase);
      if (Math.abs(targetScaleXZ - currentScaleXZ) > 0.02) {
        currentScaleXZ = targetScaleXZ;
        enclosureRoot.scale.set(currentScaleXZ, 1, currentScaleXZ);
      }
    },
    setActiveFloorY(baseY: number) {
      activeFloorBaseY = baseY;
      enclosureRoot.position.y = baseY;
    },
    setSkyscraperFloors,
    setOverheadVisible(visible: boolean) {
      if (overheadGroup.visible !== visible) {
        overheadGroup.visible = visible;
      }
    },
    update() {},
    dispose() {
      clearSkyscraper();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
