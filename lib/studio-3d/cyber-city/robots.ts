import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { MicrojobNodeStatus } from '@/lib/microjobs/types';
import { STATUS_VISUAL_HEX, type RobotArchetype } from './types';
import type { CyberPbrLibrary } from './pbr-materials';
import type { CyberCityAssetBundle } from './asset-loader';
import type { HologramUniformController } from './hologram-shader';

/**
 * CÉREBRO ARTIFICIAL ANATÔMICO ESCULPIDO EM 3D (DOMAIN-WARPED RIDGED GYRI/SULCI + SHADER CORTICAL)
 *
 * Técnicas absorvidas de `SahilK-027/Digital-Brain`, `digin1/brain-threejs` e modelagem hard-surface LatheGeometry:
 * 1. Geometria Cortical Realista: cada hemisfério parte de uma malha de alta densidade (`IcosahedronGeometry(1, 4)`),
 *    deformada para a silhueta anatômica real (fissura longitudinal medial plana, lobos frontal, parietal,
 *    occipital e lobo temporal abaixo do sulco de Sylvius) e esculpida com ruído multifractal domain-warped
 *    em crista (`1 - |noise|`) criando giros roliços e sulcos profundos orgânicos.
 * 2. Shader Cortical GLSL: sombreia o tecido cerebral com profundidade nos sulcos (AO natural), brilho úmido
 *    Fresnel nas cristas e pulsos bioelétricos viajando dentro dos sulcos quando `uActive > 0`.
 * 3. Cápsula Criogênica Hard-Surface: usinada via `LatheGeometry` (anéis escalonados, flanges, aletas de
 *    resfriamento, hastes de contenção e cilindro de vidro refrativo) com 60 FPS via Pool compartilhado.
 */

function hash3(x: number, y: number, z: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz);
  const n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz);
  const n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1);
  const n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1);
  const n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;

  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return (nxy0 + (nxy1 - nxy0) * uz) * 2 - 1;
}

/**
 * Esculpe um Hemisfério Cerebral Anatômico (Lado Esquerdo `-1` ou Direito `+1`) com:
 * - Fissura medial plana, lobo frontal, parietal, occipital e protrusão do lobo temporal.
 * - Giros e sulcos orgânicos contínuos via Domain-Warped Ridged Multifractal Noise.
 * - Atributo de vértice `aSulcus` (`0` = fundo do sulco, `1` = topo do giro) para o shader cortical!
 */
function buildSculptedHemisphereGeometry(side: -1 | 1): THREE.BufferGeometry {
  const base = new THREE.IcosahedronGeometry(1.0, 4);
  const geo = base.index ? base.toNonIndexed() : base;
  if (geo !== base) base.dispose();

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const sulcusArr = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i);
    const uy = pos.getY(i);
    const uz = pos.getZ(i);

    // 1. Deformação Anatômica da Silhueta do Hemisfério
    let x = ux;
    let y = uy;
    let z = uz;

    // Achata a face medial (fissura longitudinal entre hemisfério esquerdo e direito)
    const medialSide = x * side < 0;
    if (medialSide) {
      x *= 0.24;
    } else {
      x *= 0.56;
    }

    // Proporção alongada ântero-posterior (frente +Z, occipital -Z) e altura dorsal
    y *= 0.62;
    z *= 0.88;

    // Leve afinamento no polo frontal (+Z) e occipital (-Z)
    const taper = 1.0 - 0.16 * z * z;
    x *= taper;

    // Protrusão do Lobo Temporal (lateral inferior) + depressão do Sulco de Sylvius
    if (!medialSide && uy < 0.08 && uz > -0.35 && uz < 0.55) {
      const tempWeight = Math.exp(-Math.pow((uy + 0.32) / 0.34, 2)) * Math.exp(-Math.pow((uz - 0.08) / 0.45, 2));
      x += side * tempWeight * 0.11;
      y -= tempWeight * 0.06;
    }

    // Base inferior ligeiramente côncava (onde encaixa o cerebelo e tronco)
    if (uy < -0.25) {
      y += (-uy - 0.25) * 0.22;
    }

    // 2. Domain-Warped Ridged Multifractal Noise -> Giros roliços + Sulcos profundos!
    const seedX = side * 1.7;
    const freq = 3.15;
    const wx = valueNoise3D(ux * 2.1 + seedX, uy * 2.1 + 3.4, uz * 2.1 - 1.2) * 0.48;
    const wy = valueNoise3D(ux * 2.1 - 4.1, uy * 2.1 + seedX, uz * 2.1 + 2.7) * 0.48;
    const wz = valueNoise3D(ux * 2.1 + 2.3, uy * 2.1 - 3.8, uz * 2.1 + seedX) * 0.48;

    const n1 = valueNoise3D((ux + wx) * freq + seedX, (uy + wy) * freq, (uz + wz) * freq);
    const n2 = valueNoise3D((ux + wx * 0.6) * freq * 1.9 - 2.0, (uy + wy * 0.6) * freq * 1.9, (uz + wz * 0.6) * freq * 1.9);

    // Crista arredondada (gyrus) e vale agudo (sulcus)
    const ridge1 = 1.0 - Math.pow(Math.abs(n1), 0.72);
    const ridge2 = 1.0 - Math.pow(Math.abs(n2), 0.78);
    const gyrusHeight = Math.max(0, Math.min(1, ridge1 * 0.74 + ridge2 * 0.26));

    // A face medial tem sulcos mais suaves que a superfície externa convexa
    const dispScale = medialSide ? 0.032 : 0.082;
    const disp = (gyrusHeight - 0.42) * dispScale;

    const len = Math.max(0.001, Math.hypot(ux, uy, uz));
    const nx = ux / len;
    const ny = uy / len;
    const nz = uz / len;

    const finalX = x + nx * disp + side * 0.165;
    const finalY = y + ny * disp + 0.08;
    const finalZ = z + nz * disp;

    pos.setXYZ(i, finalX, finalY, finalZ);
    sulcusArr[i] = gyrusHeight;
  }

  geo.setAttribute('aSulcus', new THREE.BufferAttribute(sulcusArr, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Esculpe o Cerebelo foliado (estrias horizontais características sob os lobos occipitais)
 */
function buildSculptedCerebellumGeometry(): THREE.BufferGeometry {
  const base = new THREE.SphereGeometry(0.24, 24, 18);
  const geo = base.index ? base.toNonIndexed() : base;
  if (geo !== base) base.dispose();

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const sulcusArr = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Estrias horizontais (folia cerebelares) + leve divisão central
    const folia = 0.5 + 0.5 * Math.sin(y * 78.0 + Math.abs(x) * 8.0);
    const centerCleft = Math.exp(-Math.pow(x / 0.04, 2)) * 0.04;
    const rMod = 1.0 + (folia - 0.5) * 0.08 - centerCleft;

    pos.setXYZ(i, x * 1.48 * rMod, y * 0.76 * rMod, z * 0.92 * rMod);
    sulcusArr[i] = folia;
  }

  geo.setAttribute('aSulcus', new THREE.BufferAttribute(sulcusArr, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Shader Cortical Bio-Sintético 3D (inspirado em SahilK-027/Digital-Brain):
 * - Sulcos profundos escuros com pulsos sinápticos elétricos viajando pelas fendas.
 * - Cristas (giros) com iluminação difusa realista + brilho especular úmido + Fresnel sutil.
 */
const CORTEX_VERTEX = /* glsl */ `
  attribute float aSulcus;
  varying float vSulcus;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vSulcus = aSulcus;
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CORTEX_FRAGMENT = /* glsl */ `
  varying float vSulcus;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  uniform vec3 uTissueColor;
  uniform vec3 uAccentColor;
  uniform float uTime;
  uniform float uActive;

  void main() {
    vec3 N = normalize(vNormalView);
    vec3 V = normalize(vViewPos);
    vec3 L1 = normalize(vec3(0.45, 0.8, 0.55));
    vec3 L2 = normalize(vec3(-0.6, 0.25, -0.5));

    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0) * 0.35;
    vec3 H = normalize(L1 + V);
    float spec = pow(max(dot(N, H), 0.0), 34.0) * 0.32;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);

    // AO natural nos sulcos profundos vs cristas iluminadas dos giros
    float ao = mix(0.24, 1.0, smoothstep(0.15, 0.88, vSulcus));
    vec3 baseTissue = uTissueColor * (0.34 + diff1 * 0.72 + diff2) * ao;

    // Pulsos sinápticos correndo dentro dos sulcos (fendas entre os giros!)
    float grooveMask = smoothstep(0.54, 0.14, vSulcus);
    float waveSpeed = mix(1.4, 5.2, uActive);
    float waveA = sin(vLocalPos.z * 14.0 - uTime * waveSpeed + vLocalPos.y * 9.0) * 0.5 + 0.5;
    float waveB = sin(vLocalPos.x * 16.0 + uTime * waveSpeed * 0.8 - vLocalPos.z * 10.0) * 0.5 + 0.5;
    float synapsePulse = pow(waveA * waveB, 2.2);

    float synapseGain = mix(0.32, 1.15, uActive);
    vec3 synapseGlow = uAccentColor * grooveMask * (0.18 + synapsePulse * synapseGain);
    vec3 rimGlow = uAccentColor * fresnel * mix(0.28, 0.65, uActive);

    vec3 finalCol = baseTissue + vec3(spec) * ao + synapseGlow + rimGlow;
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

export class SharedRobotGeometryPool {
  private readonly geos: THREE.BufferGeometry[] = [];

  public readonly floorHalo: THREE.BufferGeometry;
  public readonly pedestalLathe: THREE.BufferGeometry;
  public readonly topCapLathe: THREE.BufferGeometry;
  public readonly collarRing: THREE.BufferGeometry;
  public readonly capsuleGlass: THREE.BufferGeometry;
  public readonly innerFluidGlass: THREE.BufferGeometry;
  public readonly strutRod: THREE.BufferGeometry;
  public readonly coolingFin: THREE.BufferGeometry;

  // Anatomia Esculpida de Alta Precisão
  public readonly leftHemisphere: THREE.BufferGeometry;
  public readonly rightHemisphere: THREE.BufferGeometry;
  public readonly cerebellum: THREE.BufferGeometry;
  public readonly brainStem: THREE.BufferGeometry;
  public readonly neuralSocket: THREE.BufferGeometry;
  public readonly neuralRingOuter: THREE.BufferGeometry;
  public readonly neuralRingInner: THREE.BufferGeometry;
  public readonly energyWaveRing: THREE.BufferGeometry;
  public readonly particleGeo: THREE.BufferGeometry;

  constructor() {
    this.floorHalo = this.track(new THREE.RingGeometry(0.76, 0.9, 24));

    // Base & Tampa Hard-Surface usinadas via LatheGeometry (contorno industrial escalonado real!)
    const baseProfile = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.88, 0.0),
      new THREE.Vector2(0.88, 0.1),
      new THREE.Vector2(0.78, 0.16),
      new THREE.Vector2(0.76, 0.42),
      new THREE.Vector2(0.68, 0.52),
      new THREE.Vector2(0.71, 0.58),
      new THREE.Vector2(0.62, 0.64),
      new THREE.Vector2(0.01, 0.64),
    ];
    this.pedestalLathe = this.track(new THREE.LatheGeometry(baseProfile, 24));

    const capProfile = [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.66, 0.0),
      new THREE.Vector2(0.71, 0.08),
      new THREE.Vector2(0.68, 0.2),
      new THREE.Vector2(0.56, 0.32),
      new THREE.Vector2(0.42, 0.38),
      new THREE.Vector2(0.01, 0.38),
    ];
    this.topCapLathe = this.track(new THREE.LatheGeometry(capProfile, 24));

    this.collarRing = this.track(new THREE.TorusGeometry(0.66, 0.036, 10, 28));
    this.capsuleGlass = this.track(new THREE.CylinderGeometry(0.64, 0.64, 1.62, 28, 1, true));
    this.innerFluidGlass = this.track(new THREE.CylinderGeometry(0.56, 0.56, 1.5, 24, 1, true));
    this.strutRod = this.track(new THREE.CylinderGeometry(0.03, 0.034, 1.68, 10));
    this.coolingFin = this.track(new RoundedBoxGeometry(0.07, 0.26, 0.24, 2, 0.015));

    // Malhas Anatômicas Esculpidas (calculadas 1 única vez e compartilhadas em 60 FPS!)
    this.leftHemisphere = this.track(buildSculptedHemisphereGeometry(-1));
    this.rightHemisphere = this.track(buildSculptedHemisphereGeometry(1));
    this.cerebellum = this.track(buildSculptedCerebellumGeometry());
    this.brainStem = this.track(new THREE.CylinderGeometry(0.085, 0.052, 0.46, 14));
    this.neuralSocket = this.track(new THREE.CylinderGeometry(0.16, 0.24, 0.16, 12));

    this.neuralRingOuter = this.track(new THREE.TorusGeometry(0.5, 0.011, 8, 36));
    this.neuralRingInner = this.track(new THREE.TorusGeometry(0.41, 0.009, 8, 32));
    this.energyWaveRing = this.track(new THREE.TorusGeometry(0.57, 0.014, 8, 28));

    // Nuvem de 36 micro-partículas sinápticas flutuando dentro do fluido da cápsula
    const pCount = 36;
    const pArr = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const ang = (i / pCount) * Math.PI * 2 * 3.1;
      const rad = 0.22 + (i % 5) * 0.065;
      pArr[i * 3] = Math.cos(ang) * rad;
      pArr[i * 3 + 1] = -0.62 + (i / pCount) * 1.24;
      pArr[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
    this.particleGeo = this.track(pGeo);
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

interface BrainCapsuleRig {
  root: THREE.Group;
  brainPivot: THREE.Group;
  particles: THREE.Points;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  energyRings: THREE.Mesh[];
  arcLines: Array<{ line: THREE.Line; geo: THREE.BufferGeometry; arr: Float32Array }>;
  cortexMat: THREE.ShaderMaterial;
  synapseMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  fluidMat: THREE.MeshBasicMaterial;
  arcMat: THREE.LineBasicMaterial;
  particleMat: THREE.PointsMaterial;
  dispose: () => void;
}

function buildSynthBrainCapsule(opts: {
  pool: SharedRobotGeometryPool;
  pbr: CyberPbrLibrary;
  accentHex: number;
  tissueHex: number;
  scale: number;
  isSupreme?: boolean;
}): BrainCapsuleRig {
  const { pool, pbr, accentHex, tissueHex, scale, isSupreme } = opts;
  const root = new THREE.Group();
  const wrapper = new THREE.Group();
  wrapper.scale.setScalar(scale);
  root.add(wrapper);

  const cortexMat = new THREE.ShaderMaterial({
    vertexShader: CORTEX_VERTEX,
    fragmentShader: CORTEX_FRAGMENT,
    uniforms: {
      uTissueColor: { value: new THREE.Color(tissueHex) },
      uAccentColor: { value: new THREE.Color(accentHex) },
      uTime: { value: 0 },
      uActive: { value: 0 },
    },
    toneMapped: true,
  });

  const synapseMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.72,
    roughness: 0.28,
    toneMapped: true,
  });

  const ringMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const fluidMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const arcMat = new THREE.LineBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0.58,
  });

  const particleMat = new THREE.PointsMaterial({
    color: accentHex,
    size: 0.032,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // 1. Halo no piso + Pedestal Hard-Surface LatheGeometry
  const halo = new THREE.Mesh(pool.floorHalo, ringMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.02;
  wrapper.add(halo);

  const pedestal = new THREE.Mesh(
    pool.pedestalLathe,
    isSupreme ? pbr.starkArmorObsidian : pbr.heavySteelBeam
  );
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  wrapper.add(pedestal);

  const baseCollar = new THREE.Mesh(
    pool.collarRing,
    isSupreme ? pbr.starkArmorGold : pbr.titaniumHighlight
  );
  baseCollar.rotation.x = Math.PI / 2;
  baseCollar.position.y = 0.64;
  wrapper.add(baseCollar);

  const socket = new THREE.Mesh(pool.neuralSocket, pbr.gunmetalArmor);
  socket.position.y = 0.72;
  wrapper.add(socket);

  // 2. Cápsula Criogênica de Vidro + Fluido Interno + 4 Hastes + Aletas + Tampa LatheGeometry
  const capsuleY = 1.45;
  const glassCyl = new THREE.Mesh(pool.capsuleGlass, pbr.brainCapsuleGlass);
  glassCyl.position.y = capsuleY;
  const innerFluid = new THREE.Mesh(pool.innerFluidGlass, fluidMat);
  innerFluid.position.y = capsuleY;
  wrapper.add(glassCyl, innerFluid);

  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const rod = new THREE.Mesh(
      pool.strutRod,
      isSupreme ? pbr.starkArmorGold : pbr.titaniumHighlight
    );
    rod.position.set(Math.cos(ang) * 0.69, capsuleY, Math.sin(ang) * 0.69);
    wrapper.add(rod);

    const fin = new THREE.Mesh(
      pool.coolingFin,
      isSupreme ? pbr.starkArmorGold : pbr.gunmetalArmor
    );
    fin.position.set(Math.cos(ang) * 0.76, 0.34, Math.sin(ang) * 0.76);
    fin.rotation.y = -ang;
    wrapper.add(fin);
  }

  const topCap = new THREE.Mesh(
    pool.topCapLathe,
    isSupreme ? pbr.starkArmorObsidian : pbr.heavySteelBeam
  );
  topCap.position.y = 2.26;
  topCap.castShadow = true;
  wrapper.add(topCap);

  const topCollar = new THREE.Mesh(pool.collarRing, synapseMat);
  topCollar.rotation.x = Math.PI / 2;
  topCollar.position.y = 2.26;
  wrapper.add(topCollar);

  // 3. CÉREBRO ANATÔMICO ESCULPIDO (Hemisfério Esq + Dir + Cerebelo Foliado + Tronco Neural!)
  const brainPivot = new THREE.Group();
  brainPivot.position.y = 1.48;
  wrapper.add(brainPivot);

  const brainScale = 0.48;
  const brainAnatomy = new THREE.Group();
  brainAnatomy.scale.setScalar(brainScale);
  brainPivot.add(brainAnatomy);

  const leftHemi = new THREE.Mesh(pool.leftHemisphere, cortexMat);
  const rightHemi = new THREE.Mesh(pool.rightHemisphere, cortexMat);
  const cerebellum = new THREE.Mesh(pool.cerebellum, cortexMat);
  cerebellum.position.set(0, -0.34, -0.42);
  const stem = new THREE.Mesh(pool.brainStem, synapseMat);
  stem.position.set(0, -0.62, -0.16);
  stem.rotation.x = 0.22;

  brainAnatomy.add(leftHemi, rightHemi, cerebellum, stem);

  // Micro-partículas sinápticas flutuando no fluido da cápsula
  const particles = new THREE.Points(pool.particleGeo, particleMat);
  particles.position.y = capsuleY;
  wrapper.add(particles);

  // 4. Anéis Orbitais Neurais + Ondas & Arcos Bioelétricos (ativos quando `running`)
  const ringOuter = new THREE.Mesh(pool.neuralRingOuter, ringMat);
  ringOuter.position.y = 1.48;
  const ringInner = new THREE.Mesh(pool.neuralRingInner, ringMat);
  ringInner.position.y = 1.48;
  wrapper.add(ringOuter, ringInner);

  const energyRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const er = new THREE.Mesh(pool.energyWaveRing, ringMat);
    er.rotation.x = Math.PI / 2;
    er.visible = false;
    wrapper.add(er);
    energyRings.push(er);
  }

  const arcLines: Array<{ line: THREE.Line; geo: THREE.BufferGeometry; arr: Float32Array }> = [];
  for (let a = 0; a < 2; a++) {
    const arr = new Float32Array(7 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const line = new THREE.Line(geo, arcMat);
    line.visible = false;
    wrapper.add(line);
    arcLines.push({ line, geo, arr });
  }

  return {
    root,
    brainPivot,
    particles,
    ringOuter,
    ringInner,
    energyRings,
    arcLines,
    cortexMat,
    synapseMat,
    ringMat,
    fluidMat,
    arcMat,
    particleMat,
    dispose() {
      cortexMat.dispose();
      synapseMat.dispose();
      ringMat.dispose();
      fluidMat.dispose();
      arcMat.dispose();
      particleMat.dispose();
      for (const a of arcLines) a.geo.dispose();
    },
  };
}

function animateBrainCapsule(
  rig: BrainCapsuleRig,
  elapsedSec: number,
  isRunning: boolean,
  phase: number
): void {
  const t = elapsedSec + phase * 2.1;
  rig.cortexMat.uniforms.uTime.value = t;
  rig.cortexMat.uniforms.uActive.value = THREE.MathUtils.lerp(
    rig.cortexMat.uniforms.uActive.value as number,
    isRunning ? 1.0 : 0.0,
    0.08
  );

  rig.brainPivot.position.y = 1.48 + Math.sin(t * (isRunning ? 2.8 : 1.3)) * 0.045;
  rig.brainPivot.rotation.y = t * (isRunning ? 0.85 : 0.24);
  rig.particles.rotation.y = -t * (isRunning ? 0.65 : 0.18);

  rig.ringOuter.rotation.x = Math.PI / 2.6 + Math.sin(t * 0.7) * 0.22;
  rig.ringOuter.rotation.y = t * (isRunning ? 1.55 : 0.42);
  rig.ringInner.rotation.x = -Math.PI / 3.1 + Math.cos(t * 0.8) * 0.22;
  rig.ringInner.rotation.z = -t * (isRunning ? 1.95 : 0.55);

  rig.synapseMat.emissiveIntensity = isRunning ? 1.05 + Math.sin(t * 7.0) * 0.18 : 0.62;

  rig.energyRings.forEach((er, idx) => {
    er.visible = isRunning;
    if (!isRunning) return;
    const prog = (elapsedSec * 0.8 + idx / 3 + phase * 0.2) % 1;
    er.position.y = 0.72 + prog * 1.48;
    const sc = 0.76 + Math.sin(prog * Math.PI) * 0.24;
    er.scale.set(sc, sc, 1);
  });

  const quant = Math.floor(elapsedSec * 14);
  rig.arcLines.forEach((arc, aIdx) => {
    arc.line.visible = isRunning;
    if (!isRunning) return;
    const baseAng = quant * 1.6 + aIdx * Math.PI + phase;
    for (let p = 0; p < 7; p++) {
      const frac = p / 6;
      const ang = baseAng + frac * 1.35;
      const jitter = Math.sin(quant * 6.7 + p * 2.9 + aIdx * 4.3) * 0.045;
      const rad = 0.46 + jitter;
      arc.arr[p * 3] = Math.cos(ang) * rad;
      arc.arr[p * 3 + 1] = 1.04 + frac * 0.85 + jitter * 0.45;
      arc.arr[p * 3 + 2] = Math.sin(ang) * rad;
    }
    (arc.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  });
}

export interface SupremeOrchestratorHandle {
  root: THREE.Group;
  attachGlbModel: (assets: CyberCityAssetBundle) => void;
  update: (
    deltaSec: number,
    elapsedSec: number,
    targetYaw: number,
    isRunning: boolean,
    playerWorldPos?: THREE.Vector3 | null
  ) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 1 — SUPREMO CÉREBRO ORQUESTRADOR EM CÁPSULA CRIOGÊNICA (~3.7m · Singleton)
 */
export function createSupremeOrchestratorRobot(
  pbr: CyberPbrLibrary,
  _holo: HologramUniformController,
  pool: SharedRobotGeometryPool
): SupremeOrchestratorHandle {
  const rig = buildSynthBrainCapsule({
    pool,
    pbr,
    accentHex: 0xd9a01b,
    tissueHex: 0x7c6a58,
    scale: 1.44,
    isSupreme: true,
  });

  return {
    root: rig.root,
    attachGlbModel() {},
    update(_deltaSec, elapsedSec, _targetYaw, isRunning) {
      animateBrainCapsule(rig, elapsedSec, isRunning, 0.25);
    },
    setStatusColor(hex) {
      (rig.cortexMat.uniforms.uAccentColor.value as THREE.Color).setHex(hex);
      rig.synapseMat.color.setHex(hex);
      rig.synapseMat.emissive.setHex(hex);
      rig.ringMat.color.setHex(hex);
      rig.fluidMat.color.setHex(hex);
      rig.arcMat.color.setHex(hex);
      rig.particleMat.color.setHex(hex);
    },
    dispose() {
      rig.dispose();
    },
  };
}

export interface StageAgentRobotHandle {
  root: THREE.Group;
  update: (
    deltaSec: number,
    elapsedSec: number,
    status: MicrojobNodeStatus,
    phase: number,
    playerWorldPos?: THREE.Vector3 | null
  ) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 2 — CÉREBRO NEURAL DE ETAPA EM CÁPSULA (~2.7m · Conectado aos 2 Telões Verticais)
 */
export function createStageAgentRobot(
  opts: {
    archetype: RobotArchetype;
    status: MicrojobNodeStatus;
  },
  pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool,
  _assets: CyberCityAssetBundle | null
): StageAgentRobotHandle {
  const tissueByArchetype: Record<RobotArchetype, number> = {
    planning: 0x5c7288,
    ai: 0x6f5e84,
    code: 0x547878,
    human: 0x826a56,
  };
  const statusHex = STATUS_VISUAL_HEX[opts.status];

  const rig = buildSynthBrainCapsule({
    pool,
    pbr,
    accentHex: statusHex,
    tissueHex: tissueByArchetype[opts.archetype],
    scale: 1.06,
  });

  return {
    root: rig.root,
    update(_deltaSec, elapsedSec, status, phase) {
      animateBrainCapsule(rig, elapsedSec, status === 'running', phase);
    },
    setStatusColor(hex) {
      (rig.cortexMat.uniforms.uAccentColor.value as THREE.Color).setHex(hex);
      rig.synapseMat.color.setHex(hex);
      rig.synapseMat.emissive.setHex(hex);
      rig.ringMat.color.setHex(hex);
      rig.fluidMat.color.setHex(hex);
      rig.arcMat.color.setHex(hex);
      rig.particleMat.color.setHex(hex);
    },
    dispose() {
      rig.dispose();
    },
  };
}

export interface SubAgentRobotHandle {
  root: THREE.Group;
  update: (
    deltaSec: number,
    elapsedSec: number,
    status: MicrojobNodeStatus,
    phase: number,
    playerWorldPos?: THREE.Vector3 | null
  ) => void;
  setStatusColor: (hex: number) => void;
  dispose: () => void;
}

/**
 * NÍVEL 3 — NÚCLEO CEREBRAL ESPECIALISTA EM CÁPSULA COMPACTA (~2.2m)
 */
export function createSubAgentRobot(
  status: MicrojobNodeStatus,
  pbr: CyberPbrLibrary,
  pool: SharedRobotGeometryPool,
  _assets: CyberCityAssetBundle | null
): SubAgentRobotHandle {
  const rig = buildSynthBrainCapsule({
    pool,
    pbr,
    accentHex: STATUS_VISUAL_HEX[status],
    tissueHex: 0x5f6b7d,
    scale: 0.88,
  });

  return {
    root: rig.root,
    update(_deltaSec, elapsedSec, st, phase) {
      animateBrainCapsule(rig, elapsedSec, st === 'running', phase);
    },
    setStatusColor(hex) {
      (rig.cortexMat.uniforms.uAccentColor.value as THREE.Color).setHex(hex);
      rig.synapseMat.color.setHex(hex);
      rig.synapseMat.emissive.setHex(hex);
      rig.ringMat.color.setHex(hex);
      rig.fluidMat.color.setHex(hex);
      rig.arcMat.color.setHex(hex);
      rig.particleMat.color.setHex(hex);
    },
    dispose() {
      rig.dispose();
    },
  };
}
