import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CyberPbrLibrary } from './pbr-materials';

/**
 * ARSENAL LASER + FEIXE DE RAIO LASER + SISTEMA DE EXPLOSÃO DE CONTAINERS
 *
 * - `createLaserRifleMesh`: Rifle de Raio Laser detalhado (~1.85m) com cano duplo,
 *   bobinas de plasma, mira holográfica, coronha e `muzzlePoint` exato na ponta.
 * - `LaserBeamHandle`: Feixe cilíndrico núcleo branco + halo vermelho-laranja aditivo +
 *   esfera de carga na ponta do cano + flash/luz pontual no ponto de impacto.
 * - `ContainerExplosionManager`: 26 estilhaços 3D com física (gravidade + quique no piso)
 *   + onda de choque anelar expansiva + flash luminoso.
 */

export function createLaserRifleMesh(pbr: CyberPbrLibrary): {
  root: THREE.Group;
  muzzlePoint: THREE.Object3D;
  dispose: () => void;
} {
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

  const bodyMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x222936,
      metalness: 0.16,
      roughness: 0.52,
      envMapIntensity: 0.3,
    })
  );
  const trimMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x3b4658,
      metalness: 0.14,
      roughness: 0.48,
      envMapIntensity: 0.28,
    })
  );
  const plasmaMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: 0xff2a1f,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      toneMapped: true,
    })
  );
  const goldAccentMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xd9a01b,
      metalness: 0.18,
      roughness: 0.42,
      envMapIntensity: 0.32,
    })
  );

  const root = new THREE.Group();

  // Corpo principal do Rifle Laser (alinhado em +Z = direção do tiro; origem = empunhadura traseira)
  const receiver = new THREE.Mesh(
    tg(new RoundedBoxGeometry(0.18, 0.26, 0.92, 2, 0.03)),
    bodyMat
  );
  receiver.position.set(0, 0.08, 0.34);
  receiver.castShadow = true;

  // Coronha traseira
  const stock = new THREE.Mesh(
    tg(new RoundedBoxGeometry(0.14, 0.22, 0.42, 2, 0.025)),
    trimMat
  );
  stock.position.set(0, 0.04, -0.26);

  // Empunhadura traseira (encaixa exatamente na palma direita em (0,0,0))
  const grip = new THREE.Mesh(
    tg(new RoundedBoxGeometry(0.09, 0.24, 0.11, 2, 0.02)),
    pbr.starkArmorObsidian
  );
  grip.position.set(0, -0.1, 0.02);
  grip.rotation.x = 0.22;

  // Empunhadura frontal tática
  const foreGrip = new THREE.Mesh(
    tg(new RoundedBoxGeometry(0.085, 0.22, 0.1, 2, 0.02)),
    trimMat
  );
  foreGrip.position.set(0, -0.09, 0.56);

  // Cano duplo superior/inferior + 3 bobinas emissivas de plasma
  const upperBarrel = new THREE.Mesh(
    tg(new THREE.CylinderGeometry(0.042, 0.048, 0.92, 12)),
    trimMat
  );
  upperBarrel.rotation.x = Math.PI / 2;
  upperBarrel.position.set(0, 0.14, 1.06);

  const lowerBarrel = new THREE.Mesh(
    tg(new THREE.CylinderGeometry(0.032, 0.036, 0.82, 12)),
    bodyMat
  );
  lowerBarrel.rotation.x = Math.PI / 2;
  lowerBarrel.position.set(0, 0.04, 1.02);

  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(
      tg(new THREE.TorusGeometry(0.068, 0.016, 8, 16)),
      plasmaMat
    );
    coil.position.set(0, 0.14, 0.82 + i * 0.22);
    root.add(coil);
  }

  // Célula de Plasma incandescente lateral + Mira holográfica superior
  const plasmaCore = new THREE.Mesh(
    tg(new THREE.CylinderGeometry(0.048, 0.048, 0.34, 12)),
    plasmaMat
  );
  plasmaCore.rotation.x = Math.PI / 2;
  plasmaCore.position.set(0, 0.1, 0.38);

  const scopeMount = new THREE.Mesh(
    tg(new RoundedBoxGeometry(0.09, 0.1, 0.28, 2, 0.015)),
    goldAccentMat
  );
  scopeMount.position.set(0, 0.25, 0.32);

  const scopeLens = new THREE.Mesh(
    tg(new THREE.CylinderGeometry(0.038, 0.038, 0.24, 12)),
    plasmaMat
  );
  scopeLens.rotation.x = Math.PI / 2;
  scopeLens.position.set(0, 0.28, 0.32);

  // Ponta exata do cano (de onde sai o Raio Laser!)
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.name = 'muzzlePoint';
  muzzlePoint.position.set(0, 0.14, 1.56);

  root.add(
    receiver,
    stock,
    grip,
    foreGrip,
    upperBarrel,
    lowerBarrel,
    plasmaCore,
    scopeMount,
    scopeLens,
    muzzlePoint
  );

  return {
    root,
    muzzlePoint,
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}

export interface LaserBeamHandle {
  root: THREE.Group;
  setCharging: (muzzlePos: THREE.Vector3, charge01: number) => void;
  setFiring: (muzzlePos: THREE.Vector3, impactPos: THREE.Vector3, elapsedSec: number) => void;
  hide: () => void;
  dispose: () => void;
}

export function createLaserBeamHandle(scene: THREE.Scene): LaserBeamHandle {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const coreGeo = new THREE.CylinderGeometry(0.09, 0.09, 1, 10, 1, true);
  coreGeo.translate(0, 0.5, 0);
  coreGeo.rotateX(Math.PI / 2);

  const haloGeo = new THREE.CylinderGeometry(0.28, 0.28, 1, 12, 1, true);
  haloGeo.translate(0, 0.5, 0);
  haloGeo.rotateX(Math.PI / 2);

  const orbGeo = new THREE.SphereGeometry(0.45, 14, 12);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xff3b2f,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const impactMat = new THREE.MeshBasicMaterial({
    color: 0xff7b29,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  const muzzleOrb = new THREE.Mesh(orbGeo, haloMat);
  const impactOrb = new THREE.Mesh(orbGeo, impactMat);

  const impactLight = new THREE.PointLight(0xff4522, 0, 26, 1.5);
  root.add(coreMesh, haloMesh, muzzleOrb, impactOrb, impactLight);

  return {
    root,
    setCharging(muzzlePos, charge01) {
      root.visible = true;
      coreMesh.visible = false;
      haloMesh.visible = false;
      impactOrb.visible = false;
      muzzleOrb.visible = true;
      muzzleOrb.position.copy(muzzlePos);
      const sc = 0.25 + charge01 * 0.85;
      muzzleOrb.scale.setScalar(sc);
      impactLight.position.copy(muzzlePos);
      impactLight.intensity = charge01 * 6.0;
    },
    setFiring(muzzlePos, impactPos, elapsedSec) {
      root.visible = true;
      coreMesh.visible = true;
      haloMesh.visible = true;
      muzzleOrb.visible = true;
      impactOrb.visible = true;

      const dist = Math.max(0.2, muzzlePos.distanceTo(impactPos));
      const pulse = 0.85 + Math.sin(elapsedSec * 42) * 0.25;

      coreMesh.position.copy(muzzlePos);
      coreMesh.lookAt(impactPos);
      coreMesh.scale.set(pulse, pulse, dist);

      haloMesh.position.copy(muzzlePos);
      haloMesh.lookAt(impactPos);
      haloMesh.scale.set(pulse * 1.25, pulse * 1.25, dist);

      muzzleOrb.position.copy(muzzlePos);
      muzzleOrb.scale.setScalar(0.85 * pulse);

      impactOrb.position.copy(impactPos);
      impactOrb.scale.setScalar(1.85 * pulse);

      impactLight.position.copy(impactPos);
      impactLight.intensity = 14.0;
    },
    hide() {
      root.visible = false;
      impactLight.intensity = 0;
    },
    dispose() {
      scene.remove(root);
      coreGeo.dispose();
      haloGeo.dispose();
      orbGeo.dispose();
      coreMat.dispose();
      haloMat.dispose();
      impactMat.dispose();
    },
  };
}

interface ShardParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  age: number;
  maxAge: number;
  baseScale: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxRadius: number;
}

export interface ContainerExplosionManager {
  spawnExplosion: (centerPos: THREE.Vector3, accentHex: number, radius?: number) => void;
  update: (deltaSec: number) => void;
  dispose: () => void;
}

export function createContainerExplosionManager(scene: THREE.Scene): ContainerExplosionManager {
  const root = new THREE.Group();
  scene.add(root);

  const shardGeo = new THREE.BoxGeometry(0.65, 0.22, 0.65);
  const sparkGeo = new THREE.SphereGeometry(0.28, 8, 6);
  const ringGeo = new THREE.RingGeometry(0.65, 1.0, 32);

  const metalShardMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.55,
    metalness: 0.15,
  });
  const glassShardMat = new THREE.MeshBasicMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.72,
  });

  const shards: ShardParticle[] = [];
  const rings: ShockwaveRing[] = [];
  const tempMats: THREE.Material[] = [];

  return {
    spawnExplosion(centerPos, accentHex, radius = 9.0) {
      const sparkMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      tempMats.push(sparkMat);

      // 26 estilhaços 3D (chapas, cacos e faíscas incandescentes)
      for (let i = 0; i < 26; i++) {
        const isSpark = i % 3 === 0;
        const isGlass = i % 3 === 1;
        const mesh = new THREE.Mesh(
          isSpark ? sparkGeo : shardGeo,
          isSpark ? sparkMat : isGlass ? glassShardMat : metalShardMat
        );
        const angle = (i / 26) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const spread = 1.2 + Math.random() * (radius * 0.35);
        mesh.position.set(
          centerPos.x + Math.cos(angle) * spread,
          centerPos.y + 1.2 + Math.random() * 4.2,
          centerPos.z + Math.sin(angle) * spread
        );
        const baseScale = isSpark ? 0.7 + Math.random() * 0.9 : 0.65 + Math.random() * 1.1;
        mesh.scale.setScalar(baseScale);
        root.add(mesh);

        const speedOut = 7 + Math.random() * 14;
        shards.push({
          mesh,
          vel: new THREE.Vector3(
            Math.cos(angle) * speedOut,
            6 + Math.random() * 12,
            Math.sin(angle) * speedOut
          ),
          rotVel: new THREE.Vector3(
            (Math.random() - 0.5) * 9,
            (Math.random() - 0.5) * 9,
            (Math.random() - 0.5) * 9
          ),
          age: 0,
          maxAge: 1.35 + Math.random() * 0.45,
          baseScale,
        });
      }

      // Onda de choque anelar expansiva no piso
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xff5a2c,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(centerPos.x, 0.22, centerPos.z);
      root.add(ringMesh);
      rings.push({
        mesh: ringMesh,
        mat: ringMat,
        age: 0,
        maxAge: 0.85,
        maxRadius: radius * 1.5,
      });
    },
    update(deltaSec) {
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        s.age += deltaSec;
        if (s.age >= s.maxAge) {
          root.remove(s.mesh);
          shards.splice(i, 1);
          continue;
        }
        s.vel.y -= 20.0 * deltaSec;
        s.mesh.position.addScaledVector(s.vel, deltaSec);
        if (s.mesh.position.y < 0.16) {
          s.mesh.position.y = 0.16;
          s.vel.y = Math.abs(s.vel.y) * 0.42;
          s.vel.x *= 0.72;
          s.vel.z *= 0.72;
        }
        s.mesh.rotation.x += s.rotVel.x * deltaSec;
        s.mesh.rotation.y += s.rotVel.y * deltaSec;
        s.mesh.rotation.z += s.rotVel.z * deltaSec;
        const lifeLeft = 1 - s.age / s.maxAge;
        s.mesh.scale.setScalar(s.baseScale * Math.max(0.01, lifeLeft));
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.age += deltaSec;
        if (r.age >= r.maxAge) {
          root.remove(r.mesh);
          r.mat.dispose();
          rings.splice(i, 1);
          continue;
        }
        const p = r.age / r.maxAge;
        const sc = 1 + p * r.maxRadius;
        r.mesh.scale.set(sc, sc, 1);
        r.mat.opacity = (1 - p) * 0.9;
      }
    },
    dispose() {
      scene.remove(root);
      shardGeo.dispose();
      sparkGeo.dispose();
      ringGeo.dispose();
      metalShardMat.dispose();
      glassShardMat.dispose();
      for (const m of tempMats) m.dispose();
      for (const r of rings) r.mat.dispose();
      shards.length = 0;
      rings.length = 0;
    },
  };
}
