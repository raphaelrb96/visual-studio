import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { webglContextPool } from '@/lib/studio-3d/webgl-pool';
import {
  STATUS_VISUAL_HEX,
  TOWER_DEFINITIONS,
  type CameraPresetId,
  type CityQualityTier,
  type CitySceneSnapshot,
  type CityTelemetryStats,
  type DepartmentTowerId,
  type PickableMeta,
} from './types';
import { CyberPbrLibrary } from './pbr-materials';
import {
  createHologramController,
  createHoloScreenHandle,
  createOpticalFlowMaterial,
  type HologramUniformController,
  type HoloScreenHandle,
} from './hologram-shader';
import {
  createSupremeOrchestratorRobot,
  SharedRobotGeometryPool,
  type SupremeOrchestratorHandle,
} from './robots';
import { SharedArtifactGeometryPool } from './artifacts';
import {
  CONTAINER_D,
  CONTAINER_W,
  createInstancedBatchStack,
  createModularGlassContainer,
  SharedContainerGeometryPool,
  type InstancedBatchContainerEntry,
  type InstancedBatchStackHandle,
  type ModularContainerHandle,
} from './modular-container';
import {
  buildBatchScaleCityLayout,
  buildSingleJobCityLayout,
  type PlacedContainerSlot,
  type TowerPlacementSummary,
} from './city-layout';

export interface CyberCityEngineCallbacks {
  onSelect: (meta: PickableMeta) => void;
  onHover?: (hover: { meta: PickableMeta; x: number; y: number } | null) => void;
  onTelemetry?: (stats: CityTelemetryStats) => void;
}

interface TowerVisualRig {
  towerId: DepartmentTowerId;
  signGroup: THREE.Group;
  padRingMat: THREE.MeshStandardMaterial;
  conduitFlowMat: THREE.ShaderMaterial;
  beaconLightMat: THREE.MeshStandardMaterial;
}

/**
 * GTAOPass calibrado para ambientes com Vidro Tensionado + Hologramas GLSL:
 * oculta malhas transparentes/aditivas durante o passe de G-buffer para que o AO
 * aterre perfeitamente os robôs e chassi metálico por trás do vidro sem sombras falsas.
 */
class OpaqueOnlyGTAOPass extends GTAOPass {
  public override render(
    renderer: THREE.WebGLRenderer,
    writeBuffer: THREE.WebGLRenderTarget,
    readBuffer: THREE.WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean
  ): void {
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((obj) => {
      if (!obj.visible || !(obj as THREE.Mesh).isMesh) return;
      const mat = (obj as THREE.Mesh).material;
      const isTransp = Array.isArray(mat)
        ? mat.some((m) => m.transparent)
        : Boolean(mat && mat.transparent);
      if (isTransp) {
        obj.visible = false;
        hidden.push(obj);
      }
    });

    try {
      super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    } finally {
      for (let i = 0; i < hidden.length; i++) {
        hidden[i].visible = true;
      }
    }
  }
}

/**
 * MOTOR PRINCIPAL DA MICROCIDADE MODULAR DISTÓPICA (v13.0)
 *
 * - Instancia WebGLRenderer + PMREM IBL + EffectComposer (GTAO + Bloom Seletivo + ACES) UMA única vez.
 * - Atualiza o estado da cena via diff incremental (`syncSnapshot`) sem nunca destruir o contexto WebGL.
 * - Suporta tanto Modo Trabalho Único (`single_job`) quanto Modo Escala em Lote (`batch_scale`)
 *   reutilizando o mesmo `ModularGlassContainer` ao redor do Orquestrador Supremo ÚNICO.
 */
export class CyberCityEngine {
  private readonly hostEl: HTMLElement;
  private readonly callbacks: CyberCityEngineCallbacks;
  private readonly poolKey: string;

  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly controls: OrbitControls;
  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly envRT: THREE.WebGLRenderTarget;

  private readonly composer: EffectComposer;
  private readonly gtaoPass: GTAOPass;
  private readonly bloomPass: UnrealBloomPass;

  private readonly pbr: CyberPbrLibrary;
  private readonly holo: HologramUniformController;
  private readonly robotPool: SharedRobotGeometryPool;
  private readonly artifactPool: SharedArtifactGeometryPool;
  private readonly containerPool: SharedContainerGeometryPool;

  // Entidade Singleton ÚNICA: Torre do Orquestrador + Robô Supremo Nível 1
  private readonly orchestratorRobot: SupremeOrchestratorHandle;
  private readonly orchestratorHoloScreen: HoloScreenHandle;
  private readonly citadelGlowMat: THREE.MeshStandardMaterial;

  // Rigs das 4 Torres Departamentais Escaláveis
  private readonly towerRigs = new Map<DepartmentTowerId, TowerVisualRig>();

  // Contêineres ativos (LOD 0 detalhados + LOD 1/2 instanciados para Lote massivo)
  private readonly containersRoot = new THREE.Group();
  private readonly detailedContainers = new Map<
    string,
    { handle: ModularContainerHandle; topologyKey: string }
  >();
  private instancedBatchStack: InstancedBatchStackHandle | null = null;
  private instancedTopologyKey = '';

  // Coletores de geometrias/materiais estáticos do cenário para dispose limpo
  private readonly staticGeos: THREE.BufferGeometry[] = [];
  private readonly staticMats: THREE.Material[] = [];
  private readonly atmospherePoints: THREE.Points;

  // Interação & Raycasting
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private pickableMeshes: THREE.Object3D[] = [];
  private readonly staticPickableMeshes: THREE.Object3D[] = [];
  private pointerDownPos = { x: 0, y: 0 };
  private isDraggingPointer = false;

  // Controle de Câmera cinematográfica
  private camTransition: {
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  } = {
    active: false,
    targetPos: new THREE.Vector3(),
    targetLook: new THREE.Vector3(),
  };

  // Estado de simulação e telemetria
  private qualityTier: CityQualityTier = 'high';
  private activeTargetYaw = 0;
  private isCityRunning = false;
  private totalContainersCount = 0;
  private rafId = 0;
  private disposed = false;
  private readonly clock = new THREE.Clock();
  private resizeObserver: ResizeObserver;

  // Monitor de FPS para degradação inteligente
  private fpsAccumTime = 0;
  private fpsFrames = 0;
  private lastReportedFps = 60;
  private lowFpsStrikes = 0;

  // Handlers de eventos (para cleanup exato)
  private readonly boundOnPointerDown: (e: PointerEvent) => void;
  private readonly boundOnPointerMove: (e: PointerEvent) => void;
  private readonly boundOnPointerUp: (e: PointerEvent) => void;
  private readonly boundOnPointerLeave: () => void;

  constructor(
    hostEl: HTMLElement,
    callbacks: CyberCityEngineCallbacks,
    initialQuality: CityQualityTier = 'high'
  ) {
    this.hostEl = hostEl;
    this.callbacks = callbacks;
    this.qualityTier = initialQuality;
    this.poolKey = `cyber-city-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const width = Math.max(320, hostEl.clientWidth || 960);
    const height = Math.max(240, hostEl.clientHeight || 640);

    // ── 1. CENA DISTÓPICA OBSIDIAN & GOLD ──
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070e);
    this.scene.fog = new THREE.FogExp2(0x050811, 0.0108);

    // ── 2. CÂMERA ARQUITETÔNICA CINEMATOGRÁFICA (FOV 38°) ──
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.6, 260);
    this.camera.position.set(0, 29, 44);

    // ── 3. WEBGL RENDERER CALIBRADO ──
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.resolveTargetDpr());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    hostEl.innerHTML = '';
    hostEl.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'grab';

    // ── 4. IBL REALISTA VIA PMREM + ROOM ENVIRONMENT ──
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.72;

    // ── 5. PÓS-PROCESSAMENTO SELETIVO (GTAO + UNREAL BLOOM + ACES OUTPUT) ──
    this.composer = new EffectComposer(this.renderer);
    this.composer.setSize(width, height);
    this.composer.setPixelRatio(this.resolveTargetDpr());

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.gtaoPass = new OpaqueOnlyGTAOPass(this.scene, this.camera, width, height);
    this.gtaoPass.output = GTAOPass.OUTPUT.Default;
    this.gtaoPass.blendIntensity = 0.58;
    this.gtaoPass.updateGtaoMaterial({
      radius: 0.65,
      distanceExponent: 1.8,
      thickness: 1.4,
      scale: 1.0,
      samples: 12,
    });
    this.gtaoPass.enabled = this.qualityTier === 'high';
    this.composer.addPass(this.gtaoPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.52, // strength suave e cinematográfica
      0.42, // radius
      0.92  // threshold alto: SÓ hologramas, visores e LEDs brilham!
    );
    this.bloomPass.enabled = this.qualityTier !== 'low';
    this.composer.addPass(this.bloomPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    // ── 6. ORBIT CONTROLS SUAVES ──
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.target.set(0, 3.8, -1.0);
    this.controls.maxPolarAngle = Math.PI / 2.08;
    this.controls.minPolarAngle = 0.18;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 95;
    this.controls.panSpeed = 0.85;
    this.controls.rotateSpeed = 0.72;
    this.controls.addEventListener('start', () => {
      // Interação manual do usuário cancela imediatamente qualquer voo automático de câmera
      this.camTransition.active = false;
    });

    // ── 7. BIBLIOTECAS PBR, SHADERS E POOLS COMPARTILHADOS ──
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.pbr = new CyberPbrLibrary(maxAniso);
    this.holo = createHologramController();
    this.robotPool = new SharedRobotGeometryPool();
    this.artifactPool = new SharedArtifactGeometryPool();
    this.containerPool = new SharedContainerGeometryPool();

    // ── 8. ILUMINAÇÃO ARQUITETÔNICA DISTÓPICA ──
    this.buildLighting();

    // ── 9. MEGAPLATAFORMA BRUTALISTA + SKYLINE + CHUVA DE PARTÍCULAS ──
    this.buildBrutalistMegaplatform();
    this.buildDistantCyberSkyline();
    this.atmospherePoints = this.buildAtmosphericParticles();

    // ── 10. CIDADELA CENTRAL ÚNICA: TORRE DO ORQUESTRADOR (SINGLETON!) ──
    const citadel = this.buildUniqueOrchestratorCitadel();
    this.orchestratorRobot = citadel.robot;
    this.orchestratorHoloScreen = citadel.holoScreen;
    this.citadelGlowMat = citadel.glowMat;

    // ── 11. FUNDAÇÕES DAS 4 TORRES ESCALÁVEIS + DUTOS DE FIBRA ÓPTICA ──
    this.buildDepartmentTowerFoundations();
    this.scene.add(this.containersRoot);

    // ── 12. EVENTOS & RESIZE OBSERVER ──
    this.boundOnPointerDown = this.handlePointerDown.bind(this);
    this.boundOnPointerMove = this.handlePointerMove.bind(this);
    this.boundOnPointerUp = this.handlePointerUp.bind(this);
    this.boundOnPointerLeave = () => {
      this.callbacks.onHover?.(null);
    };

    this.renderer.domElement.addEventListener('pointerdown', this.boundOnPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.boundOnPointerMove);
    window.addEventListener('pointerup', this.boundOnPointerUp);
    this.renderer.domElement.addEventListener('pointerleave', this.boundOnPointerLeave);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(hostEl);

    webglContextPool.registerAsset({
      key: this.poolKey,
      byteSizeEstimate: 16 * 1024 * 1024,
      dispose: () => this.dispose(),
    });

    // Inicia o loop de renderização 60 FPS
    this.animate();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.staticGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.staticMats.push(m);
    return m;
  }

  private resolveTargetDpr(): number {
    const raw = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (this.qualityTier === 'high') return Math.min(2, raw);
    if (this.qualityTier === 'medium') return Math.min(1.5, raw);
    return 1;
  }

  private buildLighting(): void {
    // Céu distópico frio + rebote escuro
    const hemi = new THREE.HemisphereLight(0x7cc4fa, 0x0b1020, 0.72);
    this.scene.add(hemi);

    // Luz chave angular (brilho quente dramático com sombras nítidas)
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    keyLight.position.set(26, 44, 24);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -36;
    keyLight.shadow.camera.right = 36;
    keyLight.shadow.camera.top = 36;
    keyLight.shadow.camera.bottom = -36;
    keyLight.shadow.camera.near = 6;
    keyLight.shadow.camera.far = 115;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.03;
    this.scene.add(keyLight);

    // Rim light frio azul-petróleo recortando as silhuetas metálicas das torres
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-30, 22, -26);
    this.scene.add(rimLight);

    // Luz dourada soberana na Cidadela Central do Orquestrador
    const citadelPos = TOWER_DEFINITIONS.orchestrator.position;
    const citadelPoint = new THREE.PointLight(0xf5b800, 18, 26, 1.5);
    citadelPoint.position.set(citadelPos[0], 7.5, citadelPos[2] + 1.2);
    this.scene.add(citadelPoint);
  }

  private buildBrutalistMegaplatform(): void {
    // Laje principal de concreto brutalista úmido
    const mainSlab = new THREE.Mesh(
      this.trackGeo(new RoundedBoxGeometry(68, 1.4, 56, 3, 0.18)),
      this.pbr.wetBrutalistFloor
    );
    mainSlab.position.set(0, -0.7, 0);
    mainSlab.receiveShadow = true;
    this.scene.add(mainSlab);

    // Base estrutural inferior (dá sensação de megacidade suspensa no abismo)
    const subDeck = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(72, 4.5, 60)),
      this.pbr.obsidianCarbonSteel
    );
    subDeck.position.set(0, -3.65, 0);
    this.scene.add(subDeck);

    // Grade sutil arquitetônica sobre o piso úmido
    const grid = new THREE.GridHelper(64, 32, 0x334155, 0x111827);
    grid.position.y = 0.015;
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.34;
    this.scene.add(grid);

    // Trilho luminoso perimetral dourado/obsidiana
    const rimGlow = this.pbr.createEmissiveMaterial(0xf5b800, 1.35);
    const barFront = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(66, 0.06, 0.12)), rimGlow);
    barFront.position.set(0, 0.04, 27.6);
    const barBack = barFront.clone();
    barBack.position.z = -27.6;
    const barLeft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.12, 0.06, 55.2)), rimGlow);
    barLeft.position.set(-33, 0.04, 0);
    const barRight = barLeft.clone();
    barRight.position.x = 33;
    this.scene.add(barFront, barBack, barLeft, barRight);
  }

  /**
   * Skyline brutalista distante no horizonte (1 único InstancedMesh -> 1 draw call!)
   * Dá escala cinematográfica de megacidade distópica sem custo de GPU.
   */
  private buildDistantCyberSkyline(): void {
    const count = 48;
    const geo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x090d16,
        metalness: 0.72,
        roughness: 0.48,
      })
    );
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const beaconGeo = this.trackGeo(new THREE.BoxGeometry(0.35, 0.35, 0.35));
    const beaconMat = this.pbr.createEmissiveMaterial(0xf5b800, 1.8);
    const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, count);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.07;
      const dist = 56 + ((i * 17) % 36);
      const w = 4.5 + ((i * 7) % 8);
      const d = 4.5 + ((i * 11) % 7);
      const h = 16 + ((i * 19) % 44);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      dummy.position.set(x, h / 2 - 12, z);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, (i % 4) * (Math.PI / 4), 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, h - 11.7, z);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      beacons.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    beacons.instanceMatrix.needsUpdate = true;
    this.scene.add(inst, beacons);
  }

  /**
   * Partículas atmosféricas / micro-dados flutuantes (1 draw call!)
   */
  private buildAtmosphericParticles(): THREE.Points {
    const count = 240;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 66;
      positions[i * 3 + 1] = 1 + Math.random() * 26;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 54;
    }
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = this.trackMat(
      new THREE.PointsMaterial({
        color: 0x93c5fd,
        size: 0.14,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    return pts;
  }

  /**
   * TORRE DO ORQUESTRADOR — CIDADELA CENTRAL ÚNICA (SINGLETON ABSOLUTO!)
   */
  private buildUniqueOrchestratorCitadel(): {
    robot: SupremeOrchestratorHandle;
    holoScreen: HoloScreenHandle;
    glowMat: THREE.MeshStandardMaterial;
  } {
    const def = TOWER_DEFINITIONS.orchestrator;
    const group = new THREE.Group();
    group.position.set(def.position[0], def.position[1], def.position[2]);

    const glowMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf5b800,
        emissive: 0xf5b800,
        emissiveIntensity: 2.0,
        roughness: 0.2,
        toneMapped: false,
      })
    );

    // Base monumental em degraus octogonais
    const step1 = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(5.6, 6.4, 0.72, 8)),
      this.pbr.obsidianCarbonSteel
    );
    step1.position.y = 0.36;
    step1.receiveShadow = true;
    step1.castShadow = true;
    group.add(step1);

    const step2 = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(4.3, 4.9, 0.78, 8)),
      this.pbr.gunmetalArmor
    );
    step2.position.y = 1.11;
    step2.receiveShadow = true;
    step2.castShadow = true;
    group.add(step2);

    const step3 = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(3.4, 3.8, 0.65, 8)),
      this.pbr.obsidianCarbonSteel
    );
    step3.position.y = 1.82;
    step3.receiveShadow = true;
    group.add(step3);

    // Anel luminoso de energia ao redor da Cidadela
    const baseRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(5.55, 0.06, 8, 8)),
      glowMat
    );
    baseRing.rotation.x = Math.PI / 2;
    baseRing.rotation.z = Math.PI / 8;
    baseRing.position.y = 0.74;
    group.add(baseRing);

    // 4 Contrafortes / Torres-Pilares inclinados emoldurando o Robô Supremo
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const pillar = new THREE.Mesh(
        this.trackGeo(new RoundedBoxGeometry(0.68, 7.6, 0.85, 2, 0.08)),
        this.pbr.citadelPillarMat
      );
      pillar.position.set(Math.cos(ang) * 4.5, 4.0, Math.sin(ang) * 4.5);
      pillar.rotation.y = -ang;
      pillar.castShadow = true;
      group.add(pillar);

      const trim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.14, 6.2, 0.14)),
        glowMat
      );
      trim.position.set(Math.cos(ang) * 4.15, 4.2, Math.sin(ang) * 4.15);
      group.add(trim);
    }

    // Coroa arquitetônica com placa oficial: TORRE DO ORQUESTRADOR
    const signTex = this.pbr.createTowerSignTexture(
      def.code,
      def.name,
      def.accentCss,
      'NÚCLEO SOBERANO ÚNICO · SINGLETON'
    );
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    );
    const signBoard = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(5.8, 1.2)), signMat);
    signBoard.position.set(0, 8.6, 2.2);
    group.add(signBoard);

    // ROBÔ ORQUESTRADOR SUPREMO (NÍVEL 1 — ÚNICO!)
    const robot = createSupremeOrchestratorRobot(this.pbr, this.holo);
    robot.root.position.y = 2.15;
    group.add(robot.root);

    // Console Holográfico Frontal do Orquestrador
    const holoScreen = createHoloScreenHandle(this.holo, {
      mode: 'orchestrator',
      code: 'APEX-CORE',
      title: 'ORQUESTRADOR SUPREMO',
      accentCss: '#f5b800',
      accentHex: 0xf5b800,
      progressPct: 100,
      lines: [
        'SISTEMA: MICROCIDADE MODULAR ONLINE',
        'TORRES ATIVAS: 4 DEPARTAMENTOS',
        'MODO: SINCRONIZANDO TELEMETRIA...',
      ],
    });
    const consolePlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(3.8, 2.1)),
      holoScreen.material
    );
    consolePlane.position.set(0, 4.5, 3.65);
    consolePlane.rotation.x = -0.14;
    group.add(consolePlane);

    this.scene.add(group);

    // Registra a Cidadela e o Robô Supremo como clicáveis
    const orchMeta: PickableMeta = {
      selectionId: 'core_orchestrator',
      kind: 'orchestrator',
      label: 'Torre do Orquestrador · Robô Supremo',
      subtitle: 'Núcleo Soberano Único (Clique para abrir o Console Ao Vivo)',
      status: 'running',
      towerId: 'orchestrator',
      badge: 'SINGLETON',
    };
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.pickMeta = orchMeta;
        this.staticPickableMeshes.push(child);
      }
    });

    return { robot, holoScreen, glowMat };
  }

  /**
   * Constrói as 4 plataformas de fundação das Torres Departamentais Escaláveis,
   * seus letreiros luminosos elevados e os dutos ópticos conectando à Cidadela Central.
   */
  private buildDepartmentTowerFoundations(): void {
    const deptIds: DepartmentTowerId[] = [
      'architecture_planning',
      'audio_soundtrack',
      'scenes_vfx',
      'inspection_finish',
    ];
    const orchPos = TOWER_DEFINITIONS.orchestrator.position;

    for (const id of deptIds) {
      const def = TOWER_DEFINITIONS[id];
      const [tx, , tz] = def.position;

      // Pad de fundação blindado sob a torre
      const pad = new THREE.Mesh(
        this.trackGeo(new RoundedBoxGeometry(CONTAINER_W + 2.4, 0.5, CONTAINER_D + 2.4, 2, 0.08)),
        this.pbr.obsidianCarbonSteel
      );
      pad.position.set(tx, 0.25, tz);
      pad.receiveShadow = true;
      pad.castShadow = true;
      this.scene.add(pad);

      const padRingMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: def.accentHex,
          emissive: def.accentHex,
          emissiveIntensity: 1.5,
          roughness: 0.2,
          toneMapped: false,
        })
      );
      const padTrim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(CONTAINER_W + 2.55, 0.08, CONTAINER_D + 2.55)),
        padRingMat
      );
      padTrim.position.set(tx, 0.48, tz);
      this.scene.add(padTrim);

      // Placa arquitetônica luminosa no topo da torre (sobe automaticamente conforme empilha!)
      const signGroup = new THREE.Group();
      signGroup.position.set(tx, 9.0, tz);

      const signFrame = new THREE.Mesh(
        this.trackGeo(new RoundedBoxGeometry(6.6, 1.38, 0.22, 2, 0.04)),
        this.pbr.obsidianCarbonSteel
      );
      const signTex = this.pbr.createTowerSignTexture(
        def.code,
        def.name,
        def.accentCss,
        'TORRE MODULAR ESCALÁVEL'
      );
      const signFaceMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: signTex,
          emissiveMap: signTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.62,
          roughness: 0.25,
        })
      );
      const signFaceFront = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(6.35, 1.24)),
        signFaceMat
      );
      signFaceFront.position.z = 0.12;
      const signFaceBack = signFaceFront.clone();
      signFaceBack.rotation.y = Math.PI;
      signFaceBack.position.z = -0.12;

      const beaconLightMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: def.accentHex,
          emissive: def.accentHex,
          emissiveIntensity: 2.0,
          toneMapped: false,
        })
      );
      const beacon = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(6.5, 0.08, 0.26)),
        beaconLightMat
      );
      beacon.position.y = 0.74;

      signGroup.add(signFrame, signFaceFront, signFaceBack, beacon);
      signGroup.rotation.y = tx < 0 ? 0.35 : -0.35;
      this.scene.add(signGroup);

      // Duto de Fibra Óptica conectando Cidadela Central -> Torre Departamental
      const start = new THREE.Vector3(orchPos[0], 0.12, orchPos[2]);
      const end = new THREE.Vector3(tx, 0.12, tz);
      const length = start.distanceTo(end);
      const mid = start.clone().lerp(end, 0.5);
      const yaw = Math.atan2(end.x - start.x, end.z - start.z);

      const conduitShell = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.64, 0.14, length)),
        this.pbr.opticalConduitShell
      );
      conduitShell.position.copy(mid);
      conduitShell.rotation.y = yaw;
      this.scene.add(conduitShell);

      const conduitFlowMat = createOpticalFlowMaterial(this.holo, def.accentHex, 0.55, 0.35);
      const conduitRibbon = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(length, 0.34)),
        conduitFlowMat
      );
      conduitRibbon.position.set(mid.x, 0.21, mid.z);
      conduitRibbon.rotation.x = -Math.PI / 2;
      conduitRibbon.rotation.z = yaw - Math.PI / 2;
      this.scene.add(conduitRibbon);

      this.towerRigs.set(id, {
        towerId: id,
        signGroup,
        padRingMat,
        conduitFlowMat,
        beaconLightMat,
      });
    }
  }

  /**
   * ATUALIZAÇÃO REATIVA POR DIFF (SEM RECRIAR O WEBGLRENDERER!)
   * Funciona tanto para `single_job` quanto para `batch_scale`.
   */
  public syncSnapshot(snapshot: CitySceneSnapshot): void {
    if (this.disposed) return;

    const summaries: TowerPlacementSummary[] =
      snapshot.mode === 'single_job'
        ? buildSingleJobCityLayout(snapshot)
        : buildBatchScaleCityLayout(snapshot);

    // 1. Atualiza tela holográfica e status do Orquestrador Supremo (Singleton)
    if (snapshot.mode === 'single_job') {
      const done = snapshot.graph.completedNodes;
      const total = Math.max(1, snapshot.graph.totalNodes);
      const pct = Math.round((done / total) * 100);
      this.isCityRunning = snapshot.graph.state === 'running';
      const orchHex =
        snapshot.graph.state === 'error'
          ? STATUS_VISUAL_HEX.error
          : snapshot.graph.state === 'done'
            ? STATUS_VISUAL_HEX.done
            : 0xf5b800;
      this.orchestratorRobot.setStatusColor(orchHex);
      this.citadelGlowMat.color.setHex(orchHex);
      this.citadelGlowMat.emissive.setHex(orchHex);
      this.orchestratorHoloScreen.updateContent({
        mode: 'orchestrator',
        code: 'CORE-00',
        title: snapshot.planning.jobTitle || 'ORQUESTRADOR',
        accentCss: '#f5b800',
        accentHex: orchHex,
        progressPct: pct,
        lines: [
          `PROGRESSO: ${done}/${total} ETAPAS (${pct}%)`,
          `MODO: ${snapshot.executionMode === 'auto' ? 'AUTOMÁTICO' : 'MANUAL'}`,
          `ESTILO: ${snapshot.planning.styleId || 'Obsidian'}`,
        ],
      });
    } else {
      const total = Math.max(1, snapshot.items.length);
      const done = snapshot.items.filter((i) => i.status === 'done').length;
      const running = snapshot.items.filter((i) => i.status === 'running').length;
      const pct = Math.round((done / total) * 100);
      this.isCityRunning = running > 0;
      this.orchestratorRobot.setStatusColor(0xf5b800);
      this.citadelGlowMat.color.setHex(0xf5b800);
      this.citadelGlowMat.emissive.setHex(0xf5b800);
      this.orchestratorHoloScreen.updateContent({
        mode: 'orchestrator',
        code: 'BATCH-CORE',
        title: snapshot.batchTitle || 'ESCALA EM LOTE',
        accentCss: '#f5b800',
        accentHex: 0xf5b800,
        progressPct: pct,
        lines: [
          `CONTÊINERES EMPILHADOS: ${snapshot.items.length}`,
          `EM EXECUÇÃO: ${running} · CONCLUÍDOS: ${done}`,
          `ORQUESTRADOR: SINGLETON ATIVO`,
        ],
      });
    }

    // 2. Separa contêineres detalhados (LOD 0) vs instanciados (LOD 1/2)
    const detailedSlots: PlacedContainerSlot[] = [];
    const instancedEntries: InstancedBatchContainerEntry[] = [];
    let activeTargetTower: DepartmentTowerId | null = null;

    for (const summary of summaries) {
      const rig = this.towerRigs.get(summary.towerId);
      if (rig) {
        // Eleva automaticamente a placa da torre acima do último contêiner empilhado!
        rig.signGroup.position.y = Math.max(6.8, summary.maxHeight + 1.45);
        const isTowerRunning = summary.activeStatus === 'running';
        const statusHex =
          summary.activeStatus === 'pending'
            ? TOWER_DEFINITIONS[summary.towerId].accentHex
            : STATUS_VISUAL_HEX[summary.activeStatus];

        rig.padRingMat.color.setHex(statusHex);
        rig.padRingMat.emissive.setHex(statusHex);
        rig.beaconLightMat.color.setHex(statusHex);
        rig.beaconLightMat.emissive.setHex(statusHex);
        rig.conduitFlowMat.uniforms.uActive.value = isTowerRunning ? 1.0 : 0.32;
        rig.conduitFlowMat.uniforms.uSpeed.value = isTowerRunning ? 1.35 : 0.45;
        (rig.conduitFlowMat.uniforms.uColor.value as THREE.Color).setHex(statusHex);

        if (isTowerRunning || (!activeTargetTower && summary.slots.some((s) => s.spec.isSelected))) {
          activeTargetTower = summary.towerId;
        }
      }

      for (const slot of summary.slots) {
        if (slot.useDetailedLod) {
          detailedSlots.push(slot);
        } else {
          instancedEntries.push({
            spec: slot.spec,
            position: new THREE.Vector3(slot.position[0], slot.position[1], slot.position[2]),
            rotationY: slot.rotationY,
          });
        }
      }
    }

    this.totalContainersCount = detailedSlots.length + instancedEntries.length;

    // Direciona o olhar do Robô Supremo para a torre ativa
    if (activeTargetTower) {
      const tPos = TOWER_DEFINITIONS[activeTargetTower].position;
      const oPos = TOWER_DEFINITIONS.orchestrator.position;
      this.activeTargetYaw = Math.atan2(tPos[0] - oPos[0], tPos[2] - oPos[2]);
    }

    // 3. Diff incremental dos Contêineres LOD 0
    const nextIds = new Set(detailedSlots.map((s) => s.spec.id));
    for (const [id, entry] of this.detailedContainers.entries()) {
      if (!nextIds.has(id)) {
        this.containersRoot.remove(entry.handle.root);
        entry.handle.dispose();
        this.detailedContainers.delete(id);
      }
    }

    let pickablesDirty = false;
    const dynamicPickables: THREE.Object3D[] = [];
    const registerDynamicPickable = (obj: THREE.Object3D, meta: PickableMeta) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.pickMeta = meta;
          dynamicPickables.push(child);
        }
      });
    };

    for (const slot of detailedSlots) {
      const topologyKey = `${slot.spec.subAgents.length}:${slot.spec.artifacts.length}:${slot.spec.robotArchetype}`;
      const existing = this.detailedContainers.get(slot.spec.id);

      if (existing && existing.topologyKey === topologyKey) {
        // Atualização ultra-rápida in-place!
        existing.handle.root.position.set(slot.position[0], slot.position[1], slot.position[2]);
        existing.handle.root.rotation.y = slot.rotationY;
        existing.handle.syncSpec(slot.spec);
      } else {
        if (existing) {
          this.containersRoot.remove(existing.handle.root);
          existing.handle.dispose();
        }
        const created = createModularGlassContainer(slot.spec, {
          pbr: this.pbr,
          holo: this.holo,
          containerPool: this.containerPool,
          robotPool: this.robotPool,
          artifactPool: this.artifactPool,
          registerPickable: registerDynamicPickable,
        });
        created.root.position.set(slot.position[0], slot.position[1], slot.position[2]);
        created.root.rotation.y = slot.rotationY;
        this.containersRoot.add(created.root);
        this.detailedContainers.set(slot.spec.id, { handle: created, topologyKey });
        pickablesDirty = true;
      }
    }

    // 4. Atualiza ou recria a pilha InstancedMesh para Lote Massivo
    const nextInstKey = instancedEntries.map((e) => e.spec.id).join(',');
    if (instancedEntries.length === 0) {
      if (this.instancedBatchStack) {
        this.containersRoot.remove(this.instancedBatchStack.root);
        this.instancedBatchStack.dispose();
        this.instancedBatchStack = null;
        this.instancedTopologyKey = '';
        pickablesDirty = true;
      }
    } else if (this.instancedBatchStack && this.instancedTopologyKey === nextInstKey) {
      this.instancedBatchStack.updateColors(instancedEntries);
    } else {
      if (this.instancedBatchStack) {
        this.containersRoot.remove(this.instancedBatchStack.root);
        this.instancedBatchStack.dispose();
      }
      this.instancedBatchStack = createInstancedBatchStack(
        instancedEntries,
        this.pbr,
        this.containerPool
      );
      this.containersRoot.add(this.instancedBatchStack.root);
      this.instancedTopologyKey = nextInstKey;
      pickablesDirty = true;
    }

    // Reconstrói lista plana de raycasting quando a topologia mudou
    if (pickablesDirty || this.pickableMeshes.length === 0) {
      this.rebuildPickablesCache();
    }
  }

  private rebuildPickablesCache(): void {
    const list: THREE.Object3D[] = [...this.staticPickableMeshes];
    for (const entry of this.detailedContainers.values()) {
      entry.handle.root.traverse((child) => {
        if ((child as THREE.Mesh).isMesh && child.userData.pickMeta) {
          list.push(child);
        }
      });
    }
    if (this.instancedBatchStack) {
      list.push(...this.instancedBatchStack.raycastMeshes);
    }
    this.pickableMeshes = list;
  }

  /**
   * Voo cinematográfico suave para qualquer uma das 5 Torres ou Visão Geral
   */
  public focusPreset(preset: CameraPresetId): void {
    if (preset === 'overview') {
      this.camTransition.targetPos.set(0, 29, 44);
      this.camTransition.targetLook.set(0, 4.2, -1.0);
      this.camTransition.active = true;
      return;
    }
    const def = TOWER_DEFINITIONS[preset];
    const [tx, ty, tz] = def.position;
    this.camTransition.targetPos.set(
      tx + def.cameraOffset[0],
      ty + def.cameraOffset[1],
      tz + def.cameraOffset[2]
    );
    this.camTransition.targetLook.set(
      tx + def.cameraTargetOffset[0],
      ty + def.cameraTargetOffset[1],
      tz + def.cameraTargetOffset[2]
    );
    this.camTransition.active = true;
  }

  public rotateOrbit90(): void {
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
    this.camTransition.targetPos.copy(this.controls.target).add(offset);
    this.camTransition.targetLook.copy(this.controls.target);
    this.camTransition.active = true;
  }

  public zoomStep(factor: number): void {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const nextLen = Math.max(9, Math.min(88, offset.length() * factor));
    offset.setLength(nextLen);
    this.camTransition.targetPos.copy(this.controls.target).add(offset);
    this.camTransition.targetLook.copy(this.controls.target);
    this.camTransition.active = true;
  }

  public setQualityTier(tier: CityQualityTier): void {
    if (this.qualityTier === tier) return;
    this.qualityTier = tier;
    const dpr = this.resolveTargetDpr();
    this.renderer.setPixelRatio(dpr);
    this.composer.setPixelRatio(dpr);
    this.gtaoPass.enabled = tier === 'high';
    this.bloomPass.enabled = tier !== 'low';
  }

  private pickAtClientPoint(clientX: number, clientY: number): PickableMeta | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    const hits = this.raycaster.intersectObjects(this.pickableMeshes, false);
    for (const hit of hits) {
      if (typeof hit.instanceId === 'number' && this.instancedBatchStack) {
        const meta = this.instancedBatchStack.getMetaByInstanceId(hit.instanceId);
        if (meta) return meta;
      }
      const meta = hit.object.userData.pickMeta as PickableMeta | undefined;
      if (meta) return meta;
    }
    return null;
  }

  private handlePointerDown(e: PointerEvent): void {
    this.isDraggingPointer = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.renderer.domElement.style.cursor = 'grabbing';
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.isDraggingPointer) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const meta = this.pickAtClientPoint(e.clientX, e.clientY);
    if (meta) {
      this.renderer.domElement.style.cursor = 'pointer';
      this.callbacks.onHover?.({
        meta,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      this.callbacks.onHover?.(null);
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.isDraggingPointer) return;
    this.isDraggingPointer = false;
    this.renderer.domElement.style.cursor = 'grab';

    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dist < 6 && e.button === 0) {
      const meta = this.pickAtClientPoint(e.clientX, e.clientY);
      if (meta) {
        this.callbacks.onSelect(meta);
      }
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(320, this.hostEl.clientWidth || 960);
    const h = Math.max(240, this.hostEl.clientHeight || 640);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const delta = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.getElapsedTime();

    // 1. Atualiza shaders GLSL holográficos e fluxos de fibra óptica
    this.holo.update(elapsed);

    // 2. Animação do Robô Orquestrador Supremo (Único)
    this.orchestratorRobot.update(elapsed, this.activeTargetYaw, this.isCityRunning);

    // 3. Animação de todos os Contêineres Modulares LOD 0
    let idx = 0;
    for (const entry of this.detailedContainers.values()) {
      entry.handle.update(elapsed, idx * 0.72);
      idx += 1;
    }

    // 4. Deriva suave das partículas atmosféricas
    this.atmospherePoints.rotation.y = elapsed * 0.015;

    // 5. Interpolação de voo de câmera
    if (this.camTransition.active) {
      const alpha = 1 - Math.exp(-delta * 6.5);
      this.camera.position.lerp(this.camTransition.targetPos, alpha);
      this.controls.target.lerp(this.camTransition.targetLook, alpha);
      if (
        this.camera.position.distanceTo(this.camTransition.targetPos) < 0.08 &&
        this.controls.target.distanceTo(this.camTransition.targetLook) < 0.08
      ) {
        this.camTransition.active = false;
      }
    }
    this.controls.update();

    // 6. Renderização via EffectComposer (GTAO + Bloom) ou direta em modo Low
    if (this.qualityTier === 'low') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }

    // 7. Telemetria de FPS & degradação inteligente em GPUs fracas
    this.fpsAccumTime += delta;
    this.fpsFrames += 1;
    if (this.fpsAccumTime >= 1.2) {
      this.lastReportedFps = Math.round(this.fpsFrames / this.fpsAccumTime);
      this.fpsAccumTime = 0;
      this.fpsFrames = 0;

      if (this.lastReportedFps < 26 && elapsed > 3) {
        this.lowFpsStrikes += 1;
        if (this.lowFpsStrikes >= 2) {
          this.lowFpsStrikes = 0;
          if (this.qualityTier === 'high') this.setQualityTier('medium');
          else if (this.qualityTier === 'medium') this.setQualityTier('low');
        }
      } else {
        this.lowFpsStrikes = 0;
      }

      this.callbacks.onTelemetry?.({
        fps: this.lastReportedFps,
        drawCalls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        containerCount: this.totalContainersCount,
        qualityTier: this.qualityTier,
      });
    }
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.resizeObserver.disconnect();

    this.renderer.domElement.removeEventListener('pointerdown', this.boundOnPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.boundOnPointerMove);
    window.removeEventListener('pointerup', this.boundOnPointerUp);
    this.renderer.domElement.removeEventListener('pointerleave', this.boundOnPointerLeave);

    for (const entry of this.detailedContainers.values()) {
      entry.handle.dispose();
    }
    this.detailedContainers.clear();

    if (this.instancedBatchStack) {
      this.instancedBatchStack.dispose();
      this.instancedBatchStack = null;
    }

    this.orchestratorRobot.dispose();
    this.robotPool.dispose();
    this.artifactPool.dispose();
    this.containerPool.dispose();
    this.holo.dispose();
    this.pbr.dispose();

    for (const g of this.staticGeos) g.dispose();
    for (const m of this.staticMats) m.dispose();

    this.gtaoPass.dispose();
    this.bloomPass.dispose();
    this.composer.dispose();
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.controls.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.hostEl) {
      this.hostEl.removeChild(this.renderer.domElement);
    }
  }
}
