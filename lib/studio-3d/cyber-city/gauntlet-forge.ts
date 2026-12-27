import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * MANOPLA DO ARQUITETO (ESTILO MANOPLA DO THANOS) + RAIO CÓSMICO + ATMOSFERA MÁGICA + PILARES DE FORJA
 *
 * - `createArchitectGauntletMesh`: Manopla dourada detalhada com 6 gemas emissivas encrustadas
 *   que encaixa exatamente no antebraço e mão direita do Orquestrador.
 * - `createGauntletForgeEffect`: Raio cósmico vertical subindo ao céu + 4 anéis espirais +
 *   atmosfera mágica (domo hemisférico translúcido sutil + onda expansiva + 56 estrelas subindo)
 *   + pilares de materialização em cada novo container/artefato sendo forjado!
 */

const GEM_COLORS = [
  0xf59e0b, // Âmbar (Mente - centro do dorso)
  0x38bdf8, // Azul (Espaço)
  0xa855f7, // Violeta (Poder)
  0xf43f5e, // Rubi (Realidade)
  0x10b981, // Esmeralda (Tempo)
  0xf97316, // Laranja (Alma - polegar)
];

export interface ArchitectGauntletMeshHandle {
  root: THREE.Group;
  emitterPoint: THREE.Object3D;
  dispose: () => void;
}

export function createArchitectGauntletMesh(): ArchitectGauntletMeshHandle {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Dourado acetinado sólido (metalness controlado p/ nunca parecer transparente!)
  const goldMainMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xe3b12c,
      metalness: 0.22,
      roughness: 0.36,
      envMapIntensity: 0.38,
    })
  );
  const goldDarkMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x996d12,
      metalness: 0.2,
      roughness: 0.44,
      envMapIntensity: 0.32,
    })
  );

  const root = new THREE.Group();

  // Escala em coordenadas locais do antebraço do Orquestrador (elbowPivot: antebraço desce de y=0 até y=-0.48)
  // 1. Luva / Braçadeira Dourada cobrindo o antebraço (y = -0.06 .. -0.34)
  const cuff = new THREE.Mesh(
    tg(new THREE.CylinderGeometry(0.102, 0.118, 0.28, 14)),
    goldMainMat
  );
  cuff.position.set(0, -0.2, 0);
  cuff.castShadow = true;
  root.add(cuff);

  // Frisos chanfrados no punho
  const wristRing = new THREE.Mesh(
    tg(new THREE.TorusGeometry(0.115, 0.022, 8, 18)),
    goldDarkMat
  );
  wristRing.rotation.x = Math.PI / 2;
  wristRing.position.set(0, -0.34, 0);
  root.add(wristRing);

  const upperRing = new THREE.Mesh(
    tg(new THREE.TorusGeometry(0.106, 0.018, 8, 18)),
    goldDarkMat
  );
  upperRing.rotation.x = Math.PI / 2;
  upperRing.position.set(0, -0.07, 0);
  root.add(upperRing);

  // 2. Dorso blindado da mão (cobrindo a palma em y = -0.41)
  const handArmor = new THREE.Mesh(
    tg(new RoundedBoxGeometry(0.155, 0.145, 0.14, 3, 0.032)),
    goldMainMat
  );
  handArmor.position.set(0.015, -0.415, 0);
  handArmor.castShadow = true;
  root.add(handArmor);

  // Dedos blindados dourados abertos irradiando poder
  const fingerGeo = tg(new RoundedBoxGeometry(0.032, 0.095, 0.028, 2, 0.01));
  for (let i = 0; i < 4; i++) {
    const fz = -0.045 + i * 0.03;
    const f = new THREE.Mesh(fingerGeo, goldMainMat);
    f.position.set(0.02, -0.525, fz);
    f.rotation.x = (i - 1.5) * 0.1;
    root.add(f);
  }
  const thumb = new THREE.Mesh(fingerGeo, goldMainMat);
  thumb.position.set(-0.075, -0.45, 0.055);
  thumb.rotation.z = -0.65;
  root.add(thumb);

  // 3. As 6 Joias / Gemas Emissivas encrustadas!
  const gemCenterGeo = tg(new THREE.OctahedronGeometry(0.045, 1));
  const gemSmallGeo = tg(new THREE.OctahedronGeometry(0.029, 1));

  // Gema central grande no dorso da mão (x = +0.092)
  const centerGemMat = tm(
    new THREE.MeshStandardMaterial({
      color: GEM_COLORS[0],
      emissive: GEM_COLORS[0],
      emissiveIntensity: 2.2,
      roughness: 0.15,
      toneMapped: true,
    })
  );
  const centerGem = new THREE.Mesh(gemCenterGeo, centerGemMat);
  centerGem.position.set(0.098, -0.415, 0);
  root.add(centerGem);

  // 4 Gemas nos nós dos dedos
  for (let i = 0; i < 4; i++) {
    const gMat = tm(
      new THREE.MeshStandardMaterial({
        color: GEM_COLORS[i + 1],
        emissive: GEM_COLORS[i + 1],
        emissiveIntensity: 2.0,
        roughness: 0.15,
        toneMapped: true,
      })
    );
    const gMesh = new THREE.Mesh(gemSmallGeo, gMat);
    gMesh.position.set(0.092, -0.478, -0.045 + i * 0.03);
    root.add(gMesh);
  }

  // 6ª Gema na junta do polegar
  const thumbGemMat = tm(
    new THREE.MeshStandardMaterial({
      color: GEM_COLORS[5],
      emissive: GEM_COLORS[5],
      emissiveIntensity: 2.0,
      roughness: 0.15,
      toneMapped: true,
    })
  );
  const thumbGem = new THREE.Mesh(gemSmallGeo, thumbGemMat);
  thumbGem.position.set(-0.055, -0.425, 0.068);
  root.add(thumbGem);

  // Ponto emissor exato do Raio Cósmico na ponta da Manopla
  const emitterPoint = new THREE.Object3D();
  emitterPoint.name = 'gauntletEmitterPoint';
  emitterPoint.position.set(0.02, -0.58, 0);
  root.add(emitterPoint);

  return {
    root,
    emitterPoint,
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export interface GauntletForgeEffectHandle {
  root: THREE.Group;
  setCasting: (
    emitterWorldPos: THREE.Vector3,
    progress01: number,
    elapsedSec: number,
    spawnPoints: THREE.Vector3[]
  ) => void;
  hide: () => void;
  dispose: () => void;
}

export function createGauntletForgeEffect(scene: THREE.Scene): GauntletForgeEffectHandle {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // 1. Raio Cósmico Vertical subindo ao céu a partir da Manopla
  const beamCoreGeo = tg(new THREE.CylinderGeometry(0.18, 0.26, 48, 14, 1, true));
  beamCoreGeo.translate(0, 24, 0);
  const beamHaloGeo = tg(new THREE.CylinderGeometry(0.68, 0.92, 48, 16, 1, true));
  beamHaloGeo.translate(0, 24, 0);

  const beamCoreMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0xfff7d6,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const beamHaloMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const beamGroup = new THREE.Group();
  const beamCore = new THREE.Mesh(beamCoreGeo, beamCoreMat);
  const beamHalo = new THREE.Mesh(beamHaloGeo, beamHaloMat);
  beamGroup.add(beamCore, beamHalo);

  // Esfera de luz na mão + 4 Anéis Espirais subindo pelo raio
  const handOrb = new THREE.Mesh(
    tg(new THREE.SphereGeometry(0.75, 16, 12)),
    tm(
      new THREE.MeshBasicMaterial({
        color: 0xf5b800,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  beamGroup.add(handOrb);

  const spiralRings: THREE.Mesh[] = [];
  const ringGeo = tg(new THREE.TorusGeometry(1.15, 0.055, 8, 28));
  for (let i = 0; i < 4; i++) {
    const rMat = tm(
      new THREE.MeshBasicMaterial({
        color: GEM_COLORS[i % GEM_COLORS.length],
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const r = new THREE.Mesh(ringGeo, rMat);
    r.rotation.x = Math.PI / 2;
    beamGroup.add(r);
    spiralRings.push(r);
  }
  root.add(beamGroup);

  // 2. Atmosfera Mágica Expansiva (Onda Anelar no Chão + Domo Hemisférico Sutil + Luz Pontual)
  const waveMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0xf5b800,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const waveRing = new THREE.Mesh(tg(new THREE.RingGeometry(0.86, 1.0, 64)), waveMat);
  waveRing.rotation.x = -Math.PI / 2;
  waveRing.position.y = 0.25;
  root.add(waveRing);

  const domeMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0x7c3aed,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const magicDome = new THREE.Mesh(
    tg(new THREE.SphereGeometry(1.0, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2)),
    domeMat
  );
  magicDome.position.y = 0.1;
  root.add(magicDome);

  const castLight = new THREE.PointLight(0xf5b800, 0, 55, 1.4);
  root.add(castLight);

  // 3. 56 Estrelas / Partículas Mágicas subindo pela atmosfera
  const sparkGeo = tg(new THREE.OctahedronGeometry(0.26, 0));
  const sparkMats = [0xf5b800, 0x38bdf8, 0xc084fc, 0x34d399].map((hex) =>
    tm(
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  const magicSparks: Array<{ mesh: THREE.Mesh; angle: number; radius: number; speed: number; offset: number }> = [];
  for (let i = 0; i < 56; i++) {
    const m = new THREE.Mesh(sparkGeo, sparkMats[i % sparkMats.length]);
    root.add(m);
    magicSparks.push({
      mesh: m,
      angle: (i / 56) * Math.PI * 2 + (i % 7) * 0.31,
      radius: 4 + (i % 14) * 9.5,
      speed: 4.5 + (i % 5) * 1.8,
      offset: (i * 0.19) % 1,
    });
  }

  // 4. Pool de Pilares Holográficos de Materialização nos locais dos novos containers/artefatos
  const MAX_PILLARS = 24;
  const pillarGeo = tg(new THREE.CylinderGeometry(1.8, 4.5, 22, 20, 1, true));
  pillarGeo.translate(0, 11, 0);
  const pillarCoreGeo = tg(new THREE.CylinderGeometry(0.32, 0.95, 24, 12, 1, true));
  pillarCoreGeo.translate(0, 12, 0);
  const pillarRingGeo = tg(new THREE.RingGeometry(4.2, 5.2, 28));
  const pillarMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const pillarCoreMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const pillarRingMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0xf5b800,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  const spawnPillars: Array<{ group: THREE.Group; liftRing: THREE.Mesh }> = [];
  for (let i = 0; i < MAX_PILLARS; i++) {
    const pg = new THREE.Group();
    const cyl = new THREE.Mesh(pillarGeo, pillarMat);
    const core = new THREE.Mesh(pillarCoreGeo, pillarCoreMat);
    const pr = new THREE.Mesh(pillarRingGeo, pillarRingMat);
    pr.rotation.x = -Math.PI / 2;
    pr.position.y = 0.22;
    const liftRing = new THREE.Mesh(pillarRingGeo, pillarRingMat);
    liftRing.rotation.x = -Math.PI / 2;
    liftRing.position.y = 3.0;
    liftRing.scale.setScalar(0.82);
    pg.add(cyl, core, pr, liftRing);
    pg.visible = false;
    root.add(pg);
    spawnPillars.push({ group: pg, liftRing });
  }

  return {
    root,
    setCasting(emitterWorldPos, progress01, elapsedSec, spawnPoints) {
      root.visible = true;
      const env = Math.sin(Math.min(1, Math.max(0, progress01)) * Math.PI);
      const pulse = 0.88 + Math.sin(elapsedSec * 22) * 0.16;

      // Raio vertical na mão erguida
      beamGroup.position.copy(emitterWorldPos);
      const beamRadiusScale = (0.35 + env * 0.95) * pulse;
      beamCore.scale.set(beamRadiusScale, 1, beamRadiusScale);
      beamHalo.scale.set(beamRadiusScale * 1.2, 1, beamRadiusScale * 1.2);
      beamCoreMat.opacity = env * 0.92;
      beamHaloMat.opacity = env * 0.56;
      handOrb.scale.setScalar((0.45 + env * 0.85) * pulse);

      spiralRings.forEach((ring, idx) => {
        const p = (elapsedSec * 0.95 + idx / 4) % 1;
        ring.position.y = p * 26;
        ring.rotation.z = elapsedSec * 3.5 + idx;
        const sc = 0.7 + p * 2.2;
        ring.scale.set(sc, sc, 1);
      });

      // Atmosfera mágica + Onda expansiva cobrindo o pavimento inteiro
      const waveR = 3 + progress01 * 158;
      waveRing.scale.set(waveR, waveR, 1);
      waveMat.opacity = Math.max(0, (1 - progress01) * 0.82);

      const domeR = 14 + progress01 * 140;
      magicDome.scale.set(domeR, Math.min(48, domeR * 0.45), domeR);
      domeMat.opacity = env * 0.12;

      castLight.position.copy(emitterWorldPos);
      castLight.intensity = env * 18.0;

      // Estrelas mágicas subindo
      for (const s of magicSparks) {
        const hProg = (elapsedSec * 0.28 * (s.speed / 5) + s.offset) % 1;
        const ang = s.angle + elapsedSec * 0.18;
        s.mesh.position.set(
          Math.cos(ang) * s.radius,
          0.6 + hProg * 22,
          Math.sin(ang) * s.radius
        );
        s.mesh.rotation.y = elapsedSec * 2.5;
        s.mesh.scale.setScalar((0.5 + Math.sin(hProg * Math.PI) * 1.1) * env);
      }

      // Pilares luminosos de materialização em cada novo container/artefato
      pillarMat.opacity = env * 0.16;
      pillarCoreMat.opacity = env * 0.34;
      pillarRingMat.opacity = env * 0.75;
      for (let i = 0; i < MAX_PILLARS; i++) {
        const entry = spawnPillars[i];
        const pt = spawnPoints[i];
        if (pt && progress01 > 0.12 && progress01 < 0.94) {
          entry.group.visible = true;
          entry.group.position.set(pt.x, pt.y, pt.z);
          entry.group.rotation.y = elapsedSec * 1.4 + i;
          const pScale = 0.45 + env * 0.78;
          entry.group.scale.set(pScale, 0.55 + env * 0.65, pScale);
          const ringP = (elapsedSec * 1.3 + i * 0.17) % 1;
          entry.liftRing.position.y = 0.4 + ringP * 11.5;
          entry.liftRing.scale.setScalar(0.95 - ringP * 0.4);
        } else {
          entry.group.visible = false;
        }
      }
    },
    hide() {
      root.visible = false;
      castLight.intensity = 0;
      for (const entry of spawnPillars) entry.group.visible = false;
    },
    dispose() {
      scene.remove(root);
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
