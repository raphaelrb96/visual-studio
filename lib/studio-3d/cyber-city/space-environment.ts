import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CyberPbrLibrary } from './pbr-materials';

/**
 * ENVOLTÓRIO ARQUITETÔNICO IMERSIVO COM PAREDES DE VIDRO EM 3 LADOS (NORTE, LESTE E OESTE)
 *
 * - Sem planeta gigante, sem bancos de praça e sem estética de maquete flutuante.
 * - Céu noturno profundo com estrelas sutis ao fundo visíveis através das 3 grandes fachadas de vidro.
 */

export interface SpaceEnvironmentHandle {
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

export function buildOrbitalSpaceEnvironment(
  scene: THREE.Scene,
  pbr: CyberPbrLibrary,
  floorWidth: number,
  floorDepth: number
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

  // ── 1. CÉU NOTURNO ESPACIAL DISCRETO (Campo de estrelas sutis ao longe) ──
  const starCount = 700;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 280 + Math.random() * 140;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) - 15;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      color: 0x94a3b8,
      size: 0.75,
      transparent: true,
      opacity: 0.65,
      sizeAttenuation: true,
    })
  );
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // ── 2. TRÊS GRANDES PAREDES DE VIDRO PANORÂMICAS (NORTE, OESTE E LESTE) ──
  const wallHeight = 26;
  const buildGlassWall = (opts: {
    length: number;
    pos: [number, number, number];
    rotY: number;
    pillars: number;
  }) => {
    const group = new THREE.Group();
    group.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
    group.rotation.y = opts.rotY;

    const sill = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(opts.length, 1.3, 1.4, 2, 0.08)),
      pbr.heavySteelBeam
    );
    sill.position.y = 0.65;
    group.add(sill);

    const header = new THREE.Mesh(
      trackGeo(new RoundedBoxGeometry(opts.length, 1.6, 1.6, 2, 0.08)),
      pbr.heavySteelBeam
    );
    header.position.y = wallHeight;
    group.add(header);

    const glass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(opts.length - 2, wallHeight - 1.4)),
      pbr.tensionGlass
    );
    glass.position.y = wallHeight / 2 + 0.35;
    group.add(glass);

    const colGeo = trackGeo(new RoundedBoxGeometry(1.3, wallHeight + 0.6, 1.5, 2, 0.1));
    for (let i = 0; i < opts.pillars; i++) {
      const x = -opts.length / 2 + (i / (opts.pillars - 1)) * opts.length;
      const col = new THREE.Mesh(colGeo, pbr.heavySteelBeam);
      col.position.set(x, wallHeight / 2, 0);
      group.add(col);
    }

    scene.add(group);
  };

  // Parede Norte
  buildGlassWall({
    length: floorWidth,
    pos: [0, 0, -floorDepth / 2 + 1.2],
    rotY: 0,
    pillars: 9,
  });

  // Parede Oeste
  buildGlassWall({
    length: floorDepth,
    pos: [-floorWidth / 2 + 1.2, 0, 0],
    rotY: Math.PI / 2,
    pillars: 6,
  });

  // Parede Leste
  buildGlassWall({
    length: floorDepth,
    pos: [floorWidth / 2 - 1.2, 0, 0],
    rotY: -Math.PI / 2,
    pillars: 6,
  });

  return {
    update(elapsedSec) {
      stars.rotation.y = elapsedSec * 0.001;
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
