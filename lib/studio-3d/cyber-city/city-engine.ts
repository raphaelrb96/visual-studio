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
  type ContextMenuEventPayload,
  type DepartmentTowerId,
  type PickableMeta,
} from './types';
import {
  loadCyberCityAssets,
  type CyberCityAssetBundle,
} from './asset-loader';
import { CyberPbrLibrary } from './pbr-materials';
import {
  createHologramController,
  createOpticalFlowMaterial,
  type HologramUniformController,
} from './hologram-shader';
import {
  createSupremeOrchestratorRobot,
  SharedRobotGeometryPool,
  type SupremeOrchestratorHandle,
} from './robots';
import { SharedArtifactGeometryPool } from './artifacts';
import {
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
  type DistrictPlacementSummary,
  type PlacedContainerSlot,
} from './city-layout';

export interface CyberCityEngineCallbacks {
  onSelect: (meta: PickableMeta) => void;
  onContextMenu?: (payload: ContextMenuEventPayload) => void;
  onHover?: (hover: { meta: PickableMeta; x: number; y: number } | null) => void;
  onTelemetry?: (stats: CityTelemetryStats) => void;
}

interface DistrictVisualRig {
  towerId: DepartmentTowerId;
  padTrimMat: THREE.MeshStandardMaterial;
  conduitFlowMat: THREE.ShaderMaterial;
}

/**
 * GTAOPass calibrado que ignora malhas transparentes/aditivas no G-buffer.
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
 * MOTOR INDUSTRIAL 3D v2 — CIDADE INDUSTRIAL FUTURISTA EM ESCALA REAL (1u = 1m)
 *
 * - HDRI noturno real (`modern_buildings_night_1k.hdr`) + PBR fotográfico Poly Haven (`asphalt_04`, `concrete_panels`, `box_profile_metal_sheet`).
 * - Bloom ultra-sutil (`strength: 0.16`, `threshold: 1.45`) -> ZERO ofuscamento, 100% de legibilidade.
 * - Orquestrador estilo Tony Stark (`Xbot.glb`, ~2.4m) na Praça Central + galpões industriais 5× maiores (`12.6m × 11.4m`) distribuídos nos 4 Bairros.
 * - Clique direito (`contextmenu`) em qualquer contêiner físico / robô / orquestrador abre menu de contexto no ponto clicado.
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
  private envRT: THREE.WebGLRenderTarget;

  private readonly composer: EffectComposer;
  private readonly gtaoPass: GTAOPass;
  private readonly bloomPass: UnrealBloomPass;

  private readonly pbr: CyberPbrLibrary;
  private readonly holo: HologramUniformController;
  private readonly robotPool: SharedRobotGeometryPool;
  private readonly artifactPool: SharedArtifactGeometryPool;
  private readonly containerPool: SharedContainerGeometryPool;

  // Entidade Singleton ÚNICA: Robô Orquestrador Tony Stark (~2.4m) na Praça Central
  private readonly orchestratorRobot: SupremeOrchestratorHandle;
  private readonly plazaRingMat: THREE.MeshStandardMaterial;
  private ionDriveMixer: THREE.AnimationMixer | null = null;

  // Assets Blender carregados assincronamente (cache global)
  private assets: CyberCityAssetBundle | null = null;
  private assetsLoaded = false;
  private lastSnapshot: CitySceneSnapshot | null = null;

  // Rigs dos 4 Bairros Industriais
  private readonly districtRigs = new Map<DepartmentTowerId, DistrictVisualRig>();
  private readonly propsRoot = new THREE.Group();

  // Contêineres ativos (LOD 0 detalhados + LOD 1/2 instanciados)
  private readonly containersRoot = new THREE.Group();
  private readonly detailedContainers = new Map<
    string,
    { handle: ModularContainerHandle; topologyKey: string }
  >();
  private instancedBatchStack: InstancedBatchStackHandle | null = null;
  private instancedTopologyKey = '';

  private readonly staticGeos: THREE.BufferGeometry[] = [];
  private readonly staticMats: THREE.Material[] = [];

  // Interação & Raycasting (Clique esquerdo + Menu de Contexto botão direito)
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private pickableMeshes: THREE.Object3D[] = [];
  private readonly staticPickableMeshes: THREE.Object3D[] = [];
  private pointerDownPos = { x: 0, y: 0, button: 0 };
  private isDraggingPointer = false;

  private camTransition: {
    active: boolean;
    targetPos: THREE.Vector3;
    targetLook: THREE.Vector3;
  } = {
    active: false,
    targetPos: new THREE.Vector3(),
    targetLook: new THREE.Vector3(),
  };

  private qualityTier: CityQualityTier = 'high';
  private activeTargetYaw = 0;
  private isCityRunning = false;
  private totalContainersCount = 0;
  private rafId = 0;
  private disposed = false;
  private readonly clock = new THREE.Clock();
  private resizeObserver: ResizeObserver;

  private fpsAccumTime = 0;
  private fpsFrames = 0;
  private lastReportedFps = 60;
  private lowFpsStrikes = 0;

  private readonly boundOnPointerDown: (e: PointerEvent) => void;
  private readonly boundOnPointerMove: (e: PointerEvent) => void;
  private readonly boundOnPointerUp: (e: PointerEvent) => void;
  private readonly boundOnContextMenu: (e: MouseEvent) => void;
  private readonly boundOnPointerLeave: () => void;

  constructor(
    hostEl: HTMLElement,
    callbacks: CyberCityEngineCallbacks,
    initialQuality: CityQualityTier = 'high'
  ) {
    this.hostEl = hostEl;
    this.callbacks = callbacks;
    this.qualityTier = initialQuality;
    this.poolKey = `cyber-city-v2-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const width = Math.max(320, hostEl.clientWidth || 960);
    const height = Math.max(240, hostEl.clientHeight || 640);

    // ── 1. ATMOSFERA NOTURNA INDUSTRIAL REALISTA (Sem excesso de névoa ou neon estourado) ──
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090d14);
    this.scene.fog = new THREE.FogExp2(0x090d14, 0.0046);

    // ── 2. CÂMERA ARQUITETÔNICA REALISTA (FOV 38°) ──
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.4, 420);
    this.camera.position.set(0, 52, 86);

    // ── 3. WEBGL RENDERER CALIBRADO (ACES Filmic, exposição neutra 1.0) ──
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.resolveTargetDpr());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    hostEl.innerHTML = '';
    hostEl.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'grab';

    // ── 4. IBL INICIAL (Substituído automaticamente pelo HDRI noturno real assim que carrega) ──
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.55;

    // ── 5. PÓS-PROCESSAMENTO CALIBRADO (GTAO limpo + Bloom ULTRA-SUTIL que nunca ofusca!) ──
    this.composer = new EffectComposer(this.renderer);
    this.composer.setSize(width, height);
    this.composer.setPixelRatio(this.resolveTargetDpr());

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.gtaoPass = new OpaqueOnlyGTAOPass(this.scene, this.camera, width, height);
    this.gtaoPass.output = GTAOPass.OUTPUT.Default;
    this.gtaoPass.blendIntensity = 0.45;
    this.gtaoPass.updateGtaoMaterial({
      radius: 1.1,
      distanceExponent: 1.8,
      thickness: 1.8,
      scale: 1.0,
      samples: 8,
    });
    this.gtaoPass.enabled = this.qualityTier === 'high';
    this.composer.addPass(this.gtaoPass);

    // Bloom ultra-cirúrgico: SÓ o Reator Arc (> 1.85 HDR) recebe halo suave; placas/telas/vidros NUNCA ofuscam!
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.12,
      0.18,
      1.85
    );
    this.bloomPass.enabled = this.qualityTier !== 'low';
    this.composer.addPass(this.bloomPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    // ── 6. ORBIT CONTROLS ──
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.target.set(0, 4.5, 0);
    this.controls.maxPolarAngle = Math.PI / 2.06;
    this.controls.minPolarAngle = 0.14;
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 185;
    this.controls.panSpeed = 0.9;
    this.controls.rotateSpeed = 0.72;
    this.controls.addEventListener('start', () => {
      this.camTransition.active = false;
    });

    // ── 7. BIBLIOTECAS PBR FOTOGRÁFICAS & POOLS ──
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.pbr = new CyberPbrLibrary(maxAniso);
    this.holo = createHologramController();
    this.robotPool = new SharedRobotGeometryPool();
    this.artifactPool = new SharedArtifactGeometryPool();
    this.containerPool = new SharedContainerGeometryPool();

    // ── 8. ILUMINAÇÃO INDUSTRIAL NOTURNA EQUILIBRADA ──
    this.buildLighting();

    // ── 9. PLANTA URBANA: AVENIDAS DE ASFALTO + 4 BAIRROS + PRAÇA DO ORQUESTRADOR ──
    this.buildIndustrialCityGroundAndAvenues();
    this.buildDistantIndustrialSkyline();
    const plaza = this.buildOrchestratorCentralPlaza();
    this.orchestratorRobot = plaza.robot;
    this.plazaRingMat = plaza.ringMat;

    this.buildFourIndustrialDistricts();
    this.scene.add(this.propsRoot);
    this.scene.add(this.containersRoot);

    // ── 10. CARREGAMENTO ASSÍNCRONO DOS MODELOS BLENDER (.glb / .gltf / .hdr) ──
    void this.hydrateBlenderAssets();

    // ── 11. EVENTOS & RESIZE ──
    this.boundOnPointerDown = this.handlePointerDown.bind(this);
    this.boundOnPointerMove = this.handlePointerMove.bind(this);
    this.boundOnPointerUp = this.handlePointerUp.bind(this);
    this.boundOnContextMenu = this.handleContextMenu.bind(this);
    this.boundOnPointerLeave = () => this.callbacks.onHover?.(null);

    this.renderer.domElement.addEventListener('pointerdown', this.boundOnPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.boundOnPointerMove);
    window.addEventListener('pointerup', this.boundOnPointerUp);
    this.renderer.domElement.addEventListener('contextmenu', this.boundOnContextMenu);
    this.renderer.domElement.addEventListener('pointerleave', this.boundOnPointerLeave);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(hostEl);

    webglContextPool.registerAsset({
      key: this.poolKey,
      byteSizeEstimate: 28 * 1024 * 1024,
      dispose: () => this.dispose(),
    });

    this.animate();
  }

  private async hydrateBlenderAssets(): Promise<void> {
    const bundle = await loadCyberCityAssets();
    if (this.disposed) return;

    this.assets = bundle;
    this.assetsLoaded = true;

    // 1. Atualiza o IBL para o HDRI noturno fotográfico real da Poly Haven (calibrado para noite industrial!)
    if (bundle.hdriTexture) {
      const nextEnv = this.pmremGenerator.fromEquirectangular(bundle.hdriTexture);
      this.scene.environment = nextEnv.texture;
      this.scene.environmentIntensity = 0.58;
      this.envRT.dispose();
      this.envRT = nextEnv;
    }

    // 2. Monta o Orquestrador Tony Stark esculpido (`Xbot.glb`) com animações esqueléticas!
    this.orchestratorRobot.attachGlbModel(bundle);

    // 3. Monta o Núcleo Industrial `PrimaryIonDrive.glb` + Props Fotogramétricos nos 4 Bairros!
    this.populateBlenderIndustrialProps(bundle);

    // 4. Re-hidrata os contêineres ativos para injetar `RobotExpressive.glb` e `gears.glb`!
    if (this.lastSnapshot) {
      // Força rebuild limpo dos contêineres LOD 0 com os modelos Blender reais carregados
      for (const entry of this.detailedContainers.values()) {
        this.containersRoot.remove(entry.handle.root);
        entry.handle.dispose();
      }
      this.detailedContainers.clear();
      this.syncSnapshot(this.lastSnapshot);
    }
  }

  private populateBlenderIndustrialProps(bundle: CyberCityAssetBundle): void {
    // 1. Reator Industrial Blender (`PrimaryIonDrive.glb`) atrás do Orquestrador na Praça Central
    if (bundle.ionDrive) {
      const ion = bundle.ionDrive.scene.clone(true);
      ion.scale.setScalar(1.35);
      ion.position.set(0, 2.5, -5.2);
      // Suaviza materiais emissivos internos do PrimaryIonDrive para não ofuscar
      ion.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          const m = (c as THREE.Mesh).material;
          if (m && 'emissiveIntensity' in m) {
            (m as THREE.MeshStandardMaterial).emissiveIntensity = Math.min(
              1.0,
              (m as THREE.MeshStandardMaterial).emissiveIntensity || 0.7
            );
          }
        }
      });
      this.propsRoot.add(ion);
      if (bundle.ionDrive.animations.length > 0) {
        this.ionDriveMixer = new THREE.AnimationMixer(ion);
        this.ionDriveMixer.clipAction(bundle.ionDrive.animations[0]).play();
      }
    }

    // 2. Postes Industriais Reais (`street_lamp_01`) ao longo das avenidas entre os bairros
    if (bundle.streetLamp) {
      const lampPlacements: Array<[number, number, number]> = [
        [-11, -18, Math.PI / 2],
        [11, -18, -Math.PI / 2],
        [-11, 18, Math.PI / 2],
        [11, 18, -Math.PI / 2],
        [-11, -42, Math.PI / 2],
        [11, -42, -Math.PI / 2],
        [-11, 42, Math.PI / 2],
        [11, 42, -Math.PI / 2],
        [-22, -9.5, 0],
        [22, -9.5, 0],
        [-22, 9.5, Math.PI],
        [22, 9.5, Math.PI],
      ];
      for (const [lx, lz, rot] of lampPlacements) {
        const lamp = bundle.streetLamp.scene.clone(true);
        lamp.scale.setScalar(1.45);
        lamp.position.set(lx, 0, lz);
        lamp.rotation.y = rot;
        this.propsRoot.add(lamp);
      }
    }

    // 3. Barreiras de Concreto Reais (`concrete_road_barrier`) emoldurando a Praça e os Bairros
    if (bundle.roadBarrier) {
      const barrierPlacements: Array<[number, number, number]> = [
        [-9.2, -9.2, Math.PI / 4],
        [9.2, -9.2, -Math.PI / 4],
        [-9.2, 9.2, -Math.PI / 4],
        [9.2, 9.2, Math.PI / 4],
        [-15, -14, 0],
        [15, -14, 0],
        [-15, 14, 0],
        [15, 14, 0],
      ];
      for (const [bx, bz, rot] of barrierPlacements) {
        const b = bundle.roadBarrier.scene.clone(true);
        b.scale.setScalar(1.2);
        b.position.set(bx, 0, bz);
        b.rotation.y = rot;
        this.propsRoot.add(b);
      }
    }

    // 4. Geradores Industriais, Tubulações & Torres de Refletores em cada um dos 4 Bairros
    const districtIds: DepartmentTowerId[] = [
      'architecture_planning',
      'audio_soundtrack',
      'scenes_vfx',
      'inspection_finish',
    ];
    for (const id of districtIds) {
      const def = TOWER_DEFINITIONS[id];
      const [cx, , cz] = def.position;
      const [lw, ld] = def.lotSize;
      const sx = cx < 0 ? -1 : 1;
      const sz = cz < 0 ? -1 : 1;

      if (bundle.generator) {
        const gen = bundle.generator.scene.clone(true);
        gen.scale.setScalar(2.1);
        gen.position.set(cx + sx * (lw / 2 - 2.6), 0.22, cz - sz * (ld / 2 - 3.0));
        gen.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.propsRoot.add(gen);
      }

      if (bundle.industrialPipes) {
        const pipes = bundle.industrialPipes.scene.clone(true);
        pipes.scale.setScalar(2.3);
        pipes.position.set(cx + sx * (lw / 2 - 2.2), 0.22, cz + sz * (ld / 2 - 4.0));
        pipes.rotation.y = sz > 0 ? Math.PI : 0;
        this.propsRoot.add(pipes);
      }
    }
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
    // Clima noturno industrial cinematográfico (alto contraste, zero ofuscamento!)
    const hemi = new THREE.HemisphereLight(0x7aa2d4, 0x0b0f17, 0.48);
    this.scene.add(hemi);

    // Luz principal calibrada para não estourar placas ou telhados
    const keyLight = new THREE.DirectionalLight(0xe6eefc, 0.92);
    keyLight.position.set(48, 76, 46);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -78;
    keyLight.shadow.camera.right = 78;
    keyLight.shadow.camera.top = 72;
    keyLight.shadow.camera.bottom = -72;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 210;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.04;
    this.scene.add(keyLight);

    // Contra-luz âmbar industrial discreta
    const rimLight = new THREE.DirectionalLight(0xf6be6e, 0.42);
    rimLight.position.set(-54, 34, -44);
    this.scene.add(rimLight);

    // Spot focado na frente do Orquestrador Tony Stark (realça Clearcoat Obsidian & Gold + Reator Arc!)
    const heroSpot = new THREE.SpotLight(0xfff4df, 14, 18, Math.PI / 4.5, 0.65, 1.5);
    heroSpot.position.set(2.4, 5.5, 5.2);
    heroSpot.target.position.set(0, 1.7, 0);
    this.scene.add(heroSpot, heroSpot.target);
  }

  /**
   * Terreno Industrial: Asfalto fotográfico (asphalt_04) + Faixas de Avenida + Drenos
   */
  private buildIndustrialCityGroundAndAvenues(): void {
    const roadPlane = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(180, 160)),
      this.pbr.asphaltRoadMat
    );
    roadPlane.rotation.x = -Math.PI / 2;
    roadPlane.receiveShadow = true;
    this.scene.add(roadPlane);

    // Faixas rodoviárias tracejadas discretas nas 2 avenidas principais (N-S e L-O)
    const dashMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x94793c,
        roughness: 0.85,
        metalness: 0.05,
      })
    );
    const dashGeoNS = this.trackGeo(new THREE.PlaneGeometry(0.32, 3.2));
    const dashGeoEW = this.trackGeo(new THREE.PlaneGeometry(3.2, 0.32));

    for (let z = -66; z <= 66; z += 7.5) {
      if (Math.abs(z) < 13) continue;
      const m = new THREE.Mesh(dashGeoNS, dashMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 0.02, z);
      this.scene.add(m);
    }
    for (let x = -74; x <= 74; x += 7.5) {
      if (Math.abs(x) < 13) continue;
      const m = new THREE.Mesh(dashGeoEW, dashMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.02, 0);
      this.scene.add(m);
    }
  }

  /**
   * Horizonte industrial distante (1 único InstancedMesh -> 1 draw call!)
   */
  private buildDistantIndustrialSkyline(): void {
    const count = 42;
    const geo = this.trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const mat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0d121c,
        metalness: 0.65,
        roughness: 0.65,
      })
    );
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.05;
      const dist = 102 + ((i * 19) % 44);
      const w = 10 + ((i * 7) % 14);
      const d = 10 + ((i * 11) % 12);
      const h = 24 + ((i * 23) % 58);
      dummy.position.set(Math.cos(angle) * dist, h / 2 - 4, Math.sin(angle) * dist);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, (i % 4) * (Math.PI / 4), 0);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.scene.add(inst);
  }

  /**
   * PRAÇA CENTRAL DO ORQUESTRADOR (ÚNICO / SINGLETON)
   * O Orquestrador (~2.4m humanoide estilo Tony Stark) fica aqui — proporcionalmente 5× menor
   * que os monumentais galpões industriais (`12.6m × 11.4m`) dos 4 bairros ao redor!
   */
  private buildOrchestratorCentralPlaza(): {
    robot: SupremeOrchestratorHandle;
    ringMat: THREE.MeshStandardMaterial;
  } {
    const def = TOWER_DEFINITIONS.orchestrator;
    const group = new THREE.Group();
    group.position.set(def.position[0], def.position[1], def.position[2]);

    // Praça circular pavimentada em concreto arquitetônico real
    const plazaSlab = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(10.6, 11.2, 0.34, 32)),
      this.pbr.concreteDistrictMat
    );
    plazaSlab.position.y = 0.17;
    plazaSlab.receiveShadow = true;
    group.add(plazaSlab);

    // Pedestal tático baixo onde o Orquestrador Tony Stark fica de pé
    const dais = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(2.3, 2.75, 0.38, 16)),
      this.pbr.heavySteelBeam
    );
    dais.position.y = 0.53;
    dais.castShadow = true;
    dais.receiveShadow = true;
    group.add(dais);

    const ringMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xb88614,
        emissive: 0xb88614,
        emissiveIntensity: 0.45,
        roughness: 0.45,
        toneMapped: true,
      })
    );
    const daisRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(2.34, 0.045, 8, 32)),
      ringMat
    );
    daisRing.rotation.x = Math.PI / 2;
    daisRing.position.y = 0.73;
    group.add(daisRing);

    // Totem baixo de identificação da Praça (100% legível, sem bloquear a silhueta!)
    const signTex = this.pbr.createIndustrialSignTexture(
      def.code,
      'ORQUESTRADOR CENTRAL',
      def.accentCss,
      'UNIDADE ÚNICA (SINGLETON) · BOTÃO DIREITO PARA CONTEXTO'
    );
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.22,
        roughness: 0.65,
        toneMapped: true,
      })
    );
    const totemBase = new THREE.Mesh(
      this.trackGeo(new RoundedBoxGeometry(4.4, 1.15, 0.28, 2, 0.05)),
      this.pbr.heavySteelBeam
    );
    totemBase.position.set(0, 0.92, 5.2);
    totemBase.rotation.x = -0.35;
    totemBase.castShadow = true;
    const totemFace = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(4.2, 1.0)), signMat);
    totemFace.position.set(0, 0.96, 5.36);
    totemFace.rotation.x = -0.35;
    group.add(totemBase, totemFace);

    // ROBÔ ORQUESTRADOR TONY STARK (Nível 1 — ~2.4m altura humanoide)
    const robot = createSupremeOrchestratorRobot(this.pbr, this.holo, this.robotPool);
    robot.root.position.y = 0.72;
    group.add(robot.root);

    this.scene.add(group);

    // Registra a Praça & Robô Orquestrador como clicáveis (clique esquerdo seleciona; direito abre contexto!)
    const orchMeta: PickableMeta = {
      selectionId: 'core_orchestrator',
      kind: 'orchestrator',
      label: 'Orquestrador Supremo · Unidade Central',
      subtitle: 'Singleton Único (Clique direito para ações e console)',
      status: 'running',
      towerId: 'orchestrator',
      badge: 'SINGLETON',
      worldPosition: [0, 2.0, 0],
    };
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.pickMeta = orchMeta;
        this.staticPickableMeshes.push(child);
      }
    });

    return { robot, ringMat };
  }

  /**
   * OS 4 BAIRROS INDUSTRIAIS (Quadras de concreto real + Pórticos de entrada legíveis + Dutos Ópticos)
   */
  private buildFourIndustrialDistricts(): void {
    const districtIds: DepartmentTowerId[] = [
      'architecture_planning',
      'audio_soundtrack',
      'scenes_vfx',
      'inspection_finish',
    ];

    for (const id of districtIds) {
      const def = TOWER_DEFINITIONS[id];
      const [cx, , cz] = def.position;
      const [lw, ld] = def.lotSize;

      // Quadra pavimentada do bairro em concreto industrial fotográfico
      const lotSlab = new THREE.Mesh(
        this.trackGeo(new RoundedBoxGeometry(lw, 0.42, ld, 2, 0.08)),
        this.pbr.concreteDistrictMat
      );
      lotSlab.position.set(cx, 0.12, cz);
      lotSlab.receiveShadow = true;
      this.scene.add(lotSlab);

      // Borda discreta iluminada do bairro
      const padTrimMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: def.accentHex,
          emissive: def.accentHex,
          emissiveIntensity: 0.7,
          roughness: 0.35,
          toneMapped: true,
        })
      );
      const curbZ = cz < 0 ? cz + ld / 2 + 0.06 : cz - ld / 2 - 0.06;
      const frontTrim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(lw, 0.12, 0.14)),
        padTrimMat
      );
      frontTrim.position.set(cx, 0.3, curbZ);
      this.scene.add(frontTrim);

      // Pórtico Industrial de Entrada do Bairro (placa grande 100% legível na entrada!)
      const gateGroup = new THREE.Group();
      const gateZ = cz < 0 ? cz + ld / 2 + 1.1 : cz - ld / 2 - 1.1;
      gateGroup.position.set(cx, 0, gateZ);
      gateGroup.rotation.y = cz < 0 ? 0 : Math.PI;

      const legGeo = this.trackGeo(new RoundedBoxGeometry(0.45, 5.2, 0.45, 2, 0.05));
      const legL = new THREE.Mesh(legGeo, this.pbr.heavySteelBeam);
      legL.position.set(-5.2, 2.6, 0);
      legL.castShadow = true;
      const legR = new THREE.Mesh(legGeo, this.pbr.heavySteelBeam);
      legR.position.set(5.2, 2.6, 0);
      legR.castShadow = true;

      const boardFrame = new THREE.Mesh(
        this.trackGeo(new RoundedBoxGeometry(11.4, 2.45, 0.34, 2, 0.05)),
        this.pbr.heavySteelBeam
      );
      boardFrame.position.set(0, 4.9, 0);
      boardFrame.castShadow = true;

      const signTex = this.pbr.createIndustrialSignTexture(
        def.code,
        def.name,
        def.accentCss,
        'BAIRRO INDUSTRIAL MODULAR'
      );
      const signMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xcad4e0,
          map: signTex,
          emissiveMap: signTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 0.18,
          roughness: 0.88,
          metalness: 0.0,
          toneMapped: true,
        })
      );
      const boardFront = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(11.0, 2.2)), signMat);
      boardFront.position.set(0, 4.9, 0.19);
      const boardBack = boardFront.clone();
      boardBack.rotation.y = Math.PI;
      boardBack.position.z = -0.19;

      gateGroup.add(legL, legR, boardFrame, boardFront, boardBack);
      this.scene.add(gateGroup);

      // Conduto óptico discreto no solo conectando a Praça Central à entrada do Bairro
      const start = new THREE.Vector3(0, 0.08, 0);
      const end = new THREE.Vector3(cx, 0.08, gateZ);
      const length = start.distanceTo(end);
      const mid = start.clone().lerp(end, 0.5);
      const yaw = Math.atan2(end.x - start.x, end.z - start.z);

      const conduitShell = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.95, 0.1, length)),
        this.pbr.opticalConduitShell
      );
      conduitShell.position.copy(mid);
      conduitShell.rotation.y = yaw;
      this.scene.add(conduitShell);

      const conduitFlowMat = createOpticalFlowMaterial(this.holo, def.accentHex, 0.42, 0.3);
      const conduitRibbon = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(length, 0.42)),
        conduitFlowMat
      );
      conduitRibbon.position.set(mid.x, 0.15, mid.z);
      conduitRibbon.rotation.x = -Math.PI / 2;
      conduitRibbon.rotation.z = yaw - Math.PI / 2;
      this.scene.add(conduitRibbon);

      this.districtRigs.set(id, {
        towerId: id,
        padTrimMat,
        conduitFlowMat,
      });
    }
  }

  /**
   * ATUALIZAÇÃO REATIVA POR DIFF (SEM RECRIAR O WEBGLRENDERER!)
   */
  public syncSnapshot(snapshot: CitySceneSnapshot): void {
    if (this.disposed) return;
    this.lastSnapshot = snapshot;

    const summaries: DistrictPlacementSummary[] =
      snapshot.mode === 'single_job'
        ? buildSingleJobCityLayout(snapshot)
        : buildBatchScaleCityLayout(snapshot);

    // 1. Atualiza estado visual do Orquestrador Singleton
    if (snapshot.mode === 'single_job') {
      this.isCityRunning = snapshot.graph.state === 'running';
      const orchHex =
        snapshot.graph.state === 'error'
          ? STATUS_VISUAL_HEX.error
          : snapshot.graph.state === 'done'
            ? STATUS_VISUAL_HEX.done
            : 0x38bdf8;
      this.orchestratorRobot.setStatusColor(orchHex);
      this.plazaRingMat.color.setHex(orchHex);
      this.plazaRingMat.emissive.setHex(orchHex);
    } else {
      const running = snapshot.items.some((i) => i.status === 'running');
      this.isCityRunning = running;
      this.orchestratorRobot.setStatusColor(running ? 0xf5b800 : 0x38bdf8);
    }

    // 2. Separa contêineres LOD 0 vs InstancedMesh
    const detailedSlots: PlacedContainerSlot[] = [];
    const instancedEntries: InstancedBatchContainerEntry[] = [];
    let activeDistrict: DepartmentTowerId | null = null;

    for (const summary of summaries) {
      const rig = this.districtRigs.get(summary.towerId);
      if (rig) {
        const isRunning = summary.activeStatus === 'running';
        const statusHex =
          summary.activeStatus === 'pending'
            ? TOWER_DEFINITIONS[summary.towerId].accentHex
            : STATUS_VISUAL_HEX[summary.activeStatus];
        rig.padTrimMat.color.setHex(statusHex);
        rig.padTrimMat.emissive.setHex(statusHex);
        rig.conduitFlowMat.uniforms.uActive.value = isRunning ? 0.95 : 0.28;
        rig.conduitFlowMat.uniforms.uSpeed.value = isRunning ? 1.15 : 0.4;
        (rig.conduitFlowMat.uniforms.uColor.value as THREE.Color).setHex(statusHex);

        if (isRunning || (!activeDistrict && summary.slots.some((s) => s.spec.isSelected))) {
          activeDistrict = summary.towerId;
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

    // Mantém o Orquestrador Tony Stark voltado em postura heroica frontal (com leve rotação ±30° para o setor ativo)
    if (activeDistrict) {
      const tPos = TOWER_DEFINITIONS[activeDistrict].position;
      this.activeTargetYaw = Math.max(-0.55, Math.min(0.55, tPos[0] * 0.015));
    }

    // 3. Diff incremental dos Contêineres Industriais LOD 0
    const nextIds = new Set(detailedSlots.map((s) => s.spec.id));
    for (const [id, entry] of this.detailedContainers.entries()) {
      if (!nextIds.has(id)) {
        this.containersRoot.remove(entry.handle.root);
        entry.handle.dispose();
        this.detailedContainers.delete(id);
      }
    }

    let pickablesDirty = false;
    const registerDynamicPickable = (obj: THREE.Object3D, meta: PickableMeta) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.pickMeta = meta;
        }
      });
    };

    for (const slot of detailedSlots) {
      const topologyKey = `${slot.spec.subAgents.length}:${slot.spec.artifacts.length}:${slot.spec.robotArchetype}:${this.assetsLoaded ? 'glb' : 'init'}`;
      const existing = this.detailedContainers.get(slot.spec.id);

      if (existing && existing.topologyKey === topologyKey) {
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
          assets: this.assets,
          containerPool: this.containerPool,
          robotPool: this.robotPool,
          artifactPool: this.artifactPool,
          worldPosition: slot.position,
          registerPickable: registerDynamicPickable,
        });
        created.root.position.set(slot.position[0], slot.position[1], slot.position[2]);
        created.root.rotation.y = slot.rotationY;
        this.containersRoot.add(created.root);
        this.detailedContainers.set(slot.spec.id, { handle: created, topologyKey });
        pickablesDirty = true;
      }
    }

    // 4. InstancedMesh para Lote Massivo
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

  public focusPreset(preset: CameraPresetId): void {
    if (preset === 'overview') {
      this.camTransition.targetPos.set(0, 52, 86);
      this.camTransition.targetLook.set(0, 4.5, 0);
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

  public focusWorldPoint(pos: [number, number, number], distance = 22): void {
    const target = new THREE.Vector3(pos[0], pos[1], pos[2]);
    const dir = new THREE.Vector3(pos[0] >= 0 ? -0.35 : 0.35, 0.42, pos[2] >= 0 ? -1 : 1).normalize();
    this.camTransition.targetLook.copy(target);
    this.camTransition.targetPos.copy(target).addScaledVector(dir, distance);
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
    const nextLen = Math.max(5.0, Math.min(180, offset.length() * factor));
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
    this.pointerDownPos = { x: e.clientX, y: e.clientY, button: e.button };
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

  /**
   * BOTÃO DIREITO NO CONTÊINER FÍSICO / ROBÔ / ORQUESTRADOR:
   * Abre o menu de contexto físico exatamente na posição do clique (se não foi pan-drag!).
   */
  private handleContextMenu(e: MouseEvent): void {
    e.preventDefault();
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dist >= 6) return;

    const meta = this.pickAtClientPoint(e.clientX, e.clientY);
    if (!meta) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.callbacks.onContextMenu?.({
      meta,
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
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

    this.holo.update(elapsed);
    this.orchestratorRobot.update(delta, elapsed, this.activeTargetYaw, this.isCityRunning);
    this.ionDriveMixer?.update(delta);

    let idx = 0;
    for (const entry of this.detailedContainers.values()) {
      entry.handle.update(delta, elapsed, idx * 0.72);
      idx += 1;
    }

    if (this.camTransition.active) {
      const alpha = 1 - Math.exp(-delta * 6.0);
      this.camera.position.lerp(this.camTransition.targetPos, alpha);
      this.controls.target.lerp(this.camTransition.targetLook, alpha);
      if (
        this.camera.position.distanceTo(this.camTransition.targetPos) < 0.1 &&
        this.controls.target.distanceTo(this.camTransition.targetLook) < 0.1
      ) {
        this.camTransition.active = false;
      }
    }
    this.controls.update();

    if (this.qualityTier === 'low') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }

    this.fpsAccumTime += delta;
    this.fpsFrames += 1;
    if (this.fpsAccumTime >= 1.2) {
      this.lastReportedFps = Math.round(this.fpsFrames / this.fpsAccumTime);
      this.fpsAccumTime = 0;
      this.fpsFrames = 0;

      if (this.lastReportedFps < 26 && elapsed > 4) {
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
        assetsLoaded: this.assetsLoaded,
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
    this.renderer.domElement.removeEventListener('contextmenu', this.boundOnContextMenu);
    this.renderer.domElement.removeEventListener('pointerleave', this.boundOnPointerLeave);

    for (const entry of this.detailedContainers.values()) {
      entry.handle.dispose();
    }
    this.detailedContainers.clear();

    if (this.instancedBatchStack) {
      this.instancedBatchStack.dispose();
      this.instancedBatchStack = null;
    }

    this.ionDriveMixer?.stopAllAction();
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
