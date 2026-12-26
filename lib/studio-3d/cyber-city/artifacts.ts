import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ArtifactFamily } from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import type { HologramUniformController } from './hologram-shader';

/**
 * MÓDULOS DE ARTEFATO DATA CENTER DE ALTA TECNOLOGIA (ZERO GEOMETRIA ABSTRATA!)
 *
 * - `acoustic_capsule` -> Barril / Cilindro Criogênico de Armazenamento de Áudio Data Center
 * - `data_monolith`    -> Caixa / Gabinete Modular de Servidor Blade NVMe Data Center
 * - `cinema_cartridge` -> Cofre Cilíndrico-Industrial de Masterização de Vídeo Data Center
 */
export class SharedArtifactGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  // Base industrial de acoplamento de Data Center
  public readonly skidBase: THREE.BufferGeometry;
  public readonly officialCrown: THREE.BufferGeometry;

  // 1. Barril / Cilindro Data Center (Áudio / Voz / BGM)
  public readonly barrelBody: THREE.BufferGeometry;
  public readonly barrelRibRing: THREE.BufferGeometry;
  public readonly barrelLid: THREE.BufferGeometry;
  public readonly barrelGaugeStrip: THREE.BufferGeometry;

  // 2. Caixa / Gabinete Blade NVMe Data Center (Manifestos / Blueprints / Código)
  public readonly rackCabinet: THREE.BufferGeometry;
  public readonly rackBladeSlot: THREE.BufferGeometry;
  public readonly rackLedBar: THREE.BufferGeometry;
  public readonly rackTopVent: THREE.BufferGeometry;

  // 3. Cofre / Container Pressurizado de Vídeo Data Center (Cenas / MP4)
  public readonly vaultCanister: THREE.BufferGeometry;
  public readonly vaultBand: THREE.BufferGeometry;
  public readonly vaultClamp: THREE.BufferGeometry;
  public readonly vaultStatusCore: THREE.BufferGeometry;

  constructor() {
    this.skidBase = this.track(new THREE.CylinderGeometry(1.15, 1.24, 0.24, 6));
    this.officialCrown = this.track(new THREE.TorusGeometry(1.18, 0.045, 8, 6));

    // Barril criogênico de alta tecnologia
    this.barrelBody = this.track(new THREE.CylinderGeometry(0.76, 0.78, 1.85, 20));
    this.barrelRibRing = this.track(new THREE.TorusGeometry(0.79, 0.048, 8, 24));
    this.barrelLid = this.track(new THREE.CylinderGeometry(0.64, 0.76, 0.22, 16));
    this.barrelGaugeStrip = this.track(new THREE.BoxGeometry(0.16, 1.28, 0.06));

    // Gabinete / Caixa Blade NVMe de Data Center
    this.rackCabinet = this.track(new RoundedBoxGeometry(1.42, 2.05, 1.26, 2, 0.06));
    this.rackBladeSlot = this.track(new RoundedBoxGeometry(1.22, 0.24, 0.08, 2, 0.02));
    this.rackLedBar = this.track(new THREE.BoxGeometry(0.92, 0.048, 0.04));
    this.rackTopVent = this.track(new RoundedBoxGeometry(1.15, 0.16, 0.96, 2, 0.04));

    // Cofre Cilíndrico-Industrial de Masterização
    this.vaultCanister = this.track(new THREE.CylinderGeometry(0.84, 0.84, 1.72, 12));
    this.vaultBand = this.track(new THREE.CylinderGeometry(0.9, 0.9, 0.18, 12));
    this.vaultClamp = this.track(new RoundedBoxGeometry(0.18, 1.65, 0.18, 2, 0.03));
    this.vaultStatusCore = this.track(new THREE.CylinderGeometry(0.28, 0.28, 0.24, 12));
  }

  private track<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  public dispose(): void {
    for (const g of this.geos) g.dispose();
    this.geos.length = 0;
  }
}

export interface Artifact3DHandle {
  root: THREE.Group;
  update: (t: number, phase: number) => void;
  setHighlighted: (isOfficial: boolean, isSelected: boolean) => void;
  dispose: () => void;
}

export function createArtifact3DObject(
  opts: {
    family: ArtifactFamily;
    isOfficial: boolean;
    isSelected: boolean;
  },
  pbr: CyberPbrLibrary,
  _holo: HologramUniformController,
  pool: SharedArtifactGeometryPool
): Artifact3DHandle {
  const root = new THREE.Group();
  const resolveColor = (isOfficial: boolean, isSelected: boolean) =>
    isSelected
      ? 0xf5b800
      : isOfficial
        ? 0x10b981
        : opts.family === 'acoustic_capsule'
          ? 0x8b5cf6
          : opts.family === 'data_monolith'
            ? 0x38bdf8
            : 0x06b6d4;

  const baseColor = resolveColor(opts.isOfficial, opts.isSelected);

  const ledMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    emissive: baseColor,
    emissiveIntensity: opts.isOfficial || opts.isSelected ? 0.85 : 0.55,
    roughness: 0.28,
    toneMapped: true,
  });

  // Base hexagonal de acoplamento no piso do container
  const skid = new THREE.Mesh(pool.skidBase, pbr.heavySteelBeam);
  skid.position.y = 0.12;
  skid.castShadow = true;
  skid.receiveShadow = true;
  root.add(skid);

  const officialCrown = new THREE.Mesh(pool.officialCrown, pbr.starkArmorGold);
  officialCrown.rotation.x = Math.PI / 2;
  officialCrown.position.y = 0.26;
  officialCrown.visible = opts.isOfficial;
  root.add(officialCrown);

  const ledMeshes: THREE.Mesh[] = [];

  if (opts.family === 'acoustic_capsule') {
    // ── BARRIL / CILINDRO CRIOGÊNICO DE DATA CENTER (ÁUDIO) ──
    const body = new THREE.Mesh(pool.barrelBody, pbr.gunmetalArmor);
    body.position.y = 1.16;
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    for (const ry of [0.55, 1.16, 1.78]) {
      const rib = new THREE.Mesh(pool.barrelRibRing, pbr.titaniumHighlight);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = ry;
      root.add(rib);
    }

    const lid = new THREE.Mesh(
      pool.barrelLid,
      opts.isOfficial ? pbr.starkArmorGold : pbr.heavySteelBeam
    );
    lid.position.y = 2.18;
    root.add(lid);

    // 3 Visores verticais de nível LED ao redor do barril
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2;
      const gauge = new THREE.Mesh(pool.barrelGaugeStrip, ledMat);
      gauge.position.set(Math.sin(ang) * 0.78, 1.16, Math.cos(ang) * 0.78);
      gauge.rotation.y = ang;
      root.add(gauge);
      ledMeshes.push(gauge);
    }
  } else if (opts.family === 'data_monolith') {
    // ── CAIXA / GABINETE MODULAR DE SERVIDOR BLADE NVME ──
    const cabinet = new THREE.Mesh(pool.rackCabinet, pbr.heavySteelBeam);
    cabinet.position.y = 1.26;
    cabinet.castShadow = true;
    cabinet.receiveShadow = true;
    root.add(cabinet);

    const topVent = new THREE.Mesh(
      pool.rackTopVent,
      opts.isOfficial ? pbr.starkArmorGold : pbr.titaniumHighlight
    );
    topVent.position.y = 2.36;
    root.add(topVent);

    // 5 Gavetas frontais + traseiras de discos Blade com LEDs de atividade
    for (let i = 0; i < 5; i++) {
      const sy = 0.56 + i * 0.34;
      for (const sz of [1, -1] as const) {
        const slot = new THREE.Mesh(pool.rackBladeSlot, pbr.gunmetalArmor);
        slot.position.set(0, sy, sz * 0.64);
        root.add(slot);

        const bar = new THREE.Mesh(pool.rackLedBar, ledMat);
        bar.position.set(0, sy, sz * 0.69);
        root.add(bar);
        ledMeshes.push(bar);
      }
    }
  } else {
    // ── COFRE CILÍNDRICO-INDUSTRIAL DE MASTERIZAÇÃO DE VÍDEO ──
    const canister = new THREE.Mesh(pool.vaultCanister, pbr.starkArmorObsidian);
    canister.position.y = 1.1;
    canister.castShadow = true;
    canister.receiveShadow = true;
    root.add(canister);

    for (const by of [0.46, 1.74]) {
      const band = new THREE.Mesh(
        pool.vaultBand,
        opts.isOfficial ? pbr.starkArmorGold : pbr.titaniumHighlight
      );
      band.position.y = by;
      root.add(band);
    }

    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const clamp = new THREE.Mesh(pool.vaultClamp, pbr.gunmetalArmor);
      clamp.position.set(Math.cos(ang) * 0.86, 1.1, Math.sin(ang) * 0.86);
      clamp.rotation.y = -ang;
      root.add(clamp);
    }

    const core = new THREE.Mesh(pool.vaultStatusCore, ledMat);
    core.position.y = 2.08;
    root.add(core);
    ledMeshes.push(core);
  }

  return {
    root,
    update(t, phase) {
      // Pulso discreto de atividade de disco/armazenamento nos LEDs do Data Center
      ledMat.emissiveIntensity =
        (opts.isOfficial ? 0.72 : 0.48) + Math.sin(t * 2.8 + phase) * 0.14;
    },
    setHighlighted(isOfficial, isSelected) {
      const nextHex = resolveColor(isOfficial, isSelected);
      ledMat.color.setHex(nextHex);
      ledMat.emissive.setHex(nextHex);
      officialCrown.visible = isOfficial;
    },
    dispose() {
      ledMat.dispose();
    },
  };
}
