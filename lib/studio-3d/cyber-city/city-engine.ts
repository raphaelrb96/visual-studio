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
  DEFAULT_NAVIGATION_CONFIG,
  STATUS_VISUAL_HEX,
  TOWER_DEFINITIONS,
  type CameraPresetId,
  type CityQualityTier,
  type CitySceneSnapshot,
  type CityTelemetryStats,
  type ContextMenuEventPayload,
  type DepartmentTowerId,
  type NavigationConfig,
  type NavigationMode,
  type NeuralSynapseLink3D,
  type OrchestratorForgeState,
  type OrchestratorPurgeState,
  type PickableMeta,
} from './types';
import {
  loadCyberCityAssets,
  type CyberCityAssetBundle,
} from './asset-loader';
import { CyberPbrLibrary } from './pbr-materials';
import {
  createHologramController,
  createOrchestratorMasterScreenHandle,
  createVerticalLogsScreenHandle,
  createVerticalStatusTvHandle,
  type HologramUniformController,
  type OrchestratorMasterScreenHandle,
  type VerticalLogsScreenHandle,
  type VerticalStatusTvHandle,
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
  createStandaloneArtifactOctagon,
  SharedContainerGeometryPool,
  type ContainerCollisionBox,
  type InstancedBatchContainerEntry,
  type InstancedBatchStackHandle,
  type ModularContainerHandle,
  type StandaloneArtifactOctagonHandle,
} from './modular-container';
import {
  BUILDING_FLOOR_HEIGHT,
  BUILDING_FLOOR_SIZE,
  buildOrbitalSpaceEnvironment,
  type SpaceEnvironmentHandle,
} from './space-environment';
import {
  createOrchestratorArsenalRack,
  createOrchestratorMasterConsole,
  SharedOfficePropsPool,
  type OrchestratorArsenalHandle,
  type OrchestratorMasterConsoleHandle,
} from './office-props';
import {
  createContainerExplosionManager,
  createLaserBeamHandle,
  createLaserRifleMesh,
  type ContainerExplosionManager,
  type LaserBeamHandle,
} from './laser-destruction';
import {
  createArchitectGauntletMesh,
  createGauntletForgeEffect,
  type ArchitectGauntletMeshHandle,
  type GauntletForgeEffectHandle,
} from './gauntlet-forge';
import {
  buildBatchScaleCityLayout,
  buildSingleJobCityLayout,
  type PlacedContainerSlot,
} from './city-layout';

export interface CyberCityEngineCallbacks {
  onSelect: (meta: PickableMeta) => void;
  onContextMenu?: (payload: ContextMenuEventPayload) => void;
  onHover?: (hover: { meta: PickableMeta; x: number; y: number } | null) => void;
  onTelemetry?: (stats: CityTelemetryStats) => void;
  onPointerLockChange?: (locked: boolean) => void;
  onNavigationModeChange?: (mode: NavigationMode) => void;
  onPurgeStateChange?: (state: OrchestratorPurgeState) => void;
  onForgeStateChange?: (state: OrchestratorForgeState) => void;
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

interface SynapsePulseRunner {
  mesh: THREE.Mesh;
  from: THREE.Vector3;
  to: THREE.Vector3;
  speed: number;
  offset: number;
}

/**
 * MOTOR INDUSTRIAL NEURAL 3D v3 — MEGAESTRUTURA FECHADA + TOPOLOGIA RADIAL ASSIMÉTRICA + MODO VIRTUAL 1ª PESSOA
 *
 * - Espelha em 3D a exata arquitetura radial assimétrica da aba `Fluxo` (Octógono Central -> Etapas -> Agentes -> Artefatos Octogonais).
 * - Megaestrutura industrial futurista 100% fechada (256m × 256m × 64m): zero fundo infinito preto!
 * - Containers com vidro espelhado 100% cristalino e apenas as 4 colunas de canto.
 * - Modo `Base 3D` (Orbital panorâmico/superior) + Modo `Virtual` (Caminhada em 1ª pessoa estilo jogo WASD/Setas + Mouse + Colisão de portas).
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
  private readonly officePropsPool: SharedOfficePropsPool;
  private readonly spaceEnv: SpaceEnvironmentHandle;

  private readonly orchestratorRobot: SupremeOrchestratorHandle;
  private readonly plazaRingMat: THREE.MeshStandardMaterial;
  private orchestratorLogsScreen: VerticalLogsScreenHandle | null = null;
  private orchestratorMasterScreen: OrchestratorMasterScreenHandle | null = null;
  private orchestratorStatusTv: VerticalStatusTvHandle | null = null;
  private orchestratorMasterConsole: OrchestratorMasterConsoleHandle | null = null;
  private orchestratorArsenal: OrchestratorArsenalHandle | null = null;
  private readonly laserBeam: LaserBeamHandle;
  private readonly explosionManager: ContainerExplosionManager;
  private readonly gauntletEffect: GauntletForgeEffectHandle;
  private orchestratorRifle: {
    root: THREE.Group;
    muzzlePoint: THREE.Object3D;
    dispose: () => void;
  } | null = null;
  private orchestratorGauntlet: ArchitectGauntletMeshHandle | null = null;
  private floorDeckGroup: THREE.Group | null = null;
  private readonly baseHallSize = BUILDING_FLOOR_SIZE;
  private isSkyscraperMode = false;

  // Purga Laser 1 por 1 (destruição de sub-agentes, artefatos ou trabalho inteiro!)
  private hasSyncedOnce = false;
  private readonly doomedContainers = new Map<
    string,
    { handle: ModularContainerHandle; pos: THREE.Vector3; label: string; accentHex: number }
  >();
  private readonly doomedArtifacts = new Map<
    string,
    { handle: StandaloneArtifactOctagonHandle; pos: THREE.Vector3; label: string; accentHex: number }
  >();
  private readonly purgeQueue: Array<{
    key: string;
    kind: 'container' | 'artifact';
    pos: THREE.Vector3;
    label: string;
    accentHex: number;
  }> = [];
  private purgePhase: OrchestratorPurgeState['phase'] = 'idle';
  private purgeTimer = 0;
  private purgeWalkPhase = 0;
  private purgeTotalCount = 0;
  private purgeCompletedCount = 0;
  private purgeActiveTarget: {
    key: string;
    kind: 'container' | 'artifact';
    pos: THREE.Vector3;
    label: string;
    accentHex: number;
  } | null = null;
  private purgeWeaponEquipped = false;
  private purgeOnComplete: (() => void) | null = null;
  private readonly orchestratorHomePos = new THREE.Vector3(0, 0.4, -2.5);
  private readonly arsenalWorldPos = new THREE.Vector3(8.2, 0.4, -1.2);
  private readonly purgeCurrentPos = new THREE.Vector3(0, 0.4, -2.5);
  private purgeCurrentYaw = Math.PI;

  // Forja & Reorganização com a Manopla do Arquiteto (estilo Manopla do Thanos)
  private forgePhase: OrchestratorForgeState['phase'] = 'idle';
  private forgeTimer = 0;
  private forgeWalkPhase = 0;
  private forgeGauntletEquipped = false;
  private readonly forgeCurrentPos = new THREE.Vector3(0, 0.4, -2.5);
  private forgeCurrentYaw = Math.PI;
  private readonly orchestratorCastCenter = new THREE.Vector3(0, 0.4, 0.8);
  private forgeSpawns: Array<{
    key: string;
    root: THREE.Group;
    targetPos: THREE.Vector3;
    delay: number;
  }> = [];
  private forgeRelocations: Array<{
    key: string;
    root: THREE.Group;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromRotY: number;
    toRotY: number;
    collisionBox?: ContainerCollisionBox;
  }> = [];
  private forgePendingSynapses: NeuralSynapseLink3D[] | null = null;
  private forgeQueuedAfterPurge = false;

  private assets: CyberCityAssetBundle | null = null;
  private assetsLoaded = false;
  private lastSnapshot: CitySceneSnapshot | null = null;

  // Grafo Dinâmico 3D: Containers, Artefatos Octogonais e Sinapses Neurais
  private readonly containersRoot = new THREE.Group();
  private readonly artifactsRoot = new THREE.Group();
  private readonly synapsesRoot = new THREE.Group();

  private readonly detailedContainers = new Map<
    string,
    { handle: ModularContainerHandle; topologyKey: string }
  >();
  private readonly artifactOctagons = new Map<string, StandaloneArtifactOctagonHandle>();
  private instancedBatchStack: InstancedBatchStackHandle | null = null;
  private instancedTopologyKey = '';

  private synapseTopologyKey = '';
  private readonly synapseDisposables: Array<{ dispose: () => void }> = [];
  private readonly synapsePulses: SynapsePulseRunner[] = [];

  private readonly staticGeos: THREE.BufferGeometry[] = [];
  private readonly staticMats: THREE.Material[] = [];

  // Raycasting
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private pickableMeshes: THREE.Object3D[] = [];
  private readonly staticPickableMeshes: THREE.Object3D[] = [];
  private pointerDownPos = { x: 0, y: 0, button: 0 };
  private lastPointerPos = { x: 0, y: 0 };
  private isDraggingPointer = false;

  // Navegação Híbrida: Base 3D (Orbital) + Virtual (1ª Pessoa Jogo)
  private navConfig: NavigationConfig = { ...DEFAULT_NAVIGATION_CONFIG };
  private hasInitializedFirstPersonPos = false;
  private readonly savedOrbitalPos = new THREE.Vector3(0, 88, 158);
  private readonly savedOrbitalTarget = new THREE.Vector3(0, 2.0, 0);
  private lastHoverRaycastMs = 0;
  private fpYaw = 0;
  private fpPitch = -0.04;
  private readonly fpVelocity = new THREE.Vector3();
  private fpBobPhase = 0;
  private readonly pressedKeys = new Set<string>();
  private isPointerLocked = false;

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
  private readonly boundOnWheel: (e: WheelEvent) => void;
  private readonly boundOnPointerLeave: () => void;
  private readonly boundOnKeyDown: (e: KeyboardEvent) => void;
  private readonly boundOnKeyUp: (e: KeyboardEvent) => void;
  private readonly boundOnPointerLockChange: () => void;
  private readonly boundOnWindowBlur: () => void;

  constructor(
    hostEl: HTMLElement,
    callbacks: CyberCityEngineCallbacks,
    initialQuality: CityQualityTier = 'medium'
  ) {
    this.hostEl = hostEl;
    this.callbacks = callbacks;
    this.qualityTier = initialQuality;
    this.poolKey = `cyber-city-v3-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const width = Math.max(320, hostEl.clientWidth || 960);
    const height = Math.max(240, hostEl.clientHeight || 640);

    // 1. Cena Industrial Escura Confortável (atmosfera cinematográfica sem clarão agressivo)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090c14);
    this.scene.fog = new THREE.FogExp2(0x090c14, 0.00042);

    // 2. Câmera com `near = 0.12` e `far = 1600` para o Mega Ambiente expandido
    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.12, 1600);
    this.camera.position.copy(this.savedOrbitalPos);

    // 3. WebGLRenderer Calibrado com exposição confortável (0.78 -> sem brilho exagerado!)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.resolveTargetDpr());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.78;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    hostEl.innerHTML = '';
    hostEl.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'grab';
    this.renderer.domElement.style.touchAction = 'none';

    // 4. IBL Inicial -> HDRI Noturno
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.34;

    // 5. Pós-processamento (GTAO + Bloom ultra-cirúrgico que NUNCA ofusca textos!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.setSize(width, height);
    this.composer.setPixelRatio(this.resolveTargetDpr());

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.gtaoPass = new OpaqueOnlyGTAOPass(this.scene, this.camera, width, height);
    this.gtaoPass.output = GTAOPass.OUTPUT.Default;
    this.gtaoPass.blendIntensity = 0.42;
    this.gtaoPass.updateGtaoMaterial({
      radius: 1.1,
      distanceExponent: 1.8,
      thickness: 1.8,
      scale: 1.0,
      samples: 8,
    });
    this.gtaoPass.enabled = this.qualityTier === 'high';
    this.composer.addPass(this.gtaoPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.06,
      0.16,
      2.0
    );
    this.bloomPass.enabled = this.qualityTier !== 'low';
    this.composer.addPass(this.bloomPass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    // 6. OrbitControls leve e intuitivo:
    //    Botão Esquerdo = Mover p/ cima, baixo, esquerda e direita (`screenSpacePanning = true`)
    //    Botão Direito  = Girar câmera (arrastar p/ baixo sobe; arrastar p/ esquerda vai p/ direita)
    //    Scroll         = Ir exclusivamente para frente e para trás no plano do chão (y constante!)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.enableRotate = true;
    this.controls.enableZoom = false;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.rotateSpeed = 1.05;
    this.controls.panSpeed = 1.25;
    this.controls.zoomToCursor = false;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.PAN,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.controls.target.copy(this.savedOrbitalTarget);
    this.controls.maxPolarAngle = Math.PI / 2.04;
    this.controls.minPolarAngle = 0.06;
    this.controls.minDistance = 4.0;
    this.controls.maxDistance = 175;
    this.controls.addEventListener('start', () => {
      this.camTransition.active = false;
    });

    // 7. Bibliotecas PBR & Pools Compartilhados
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.pbr = new CyberPbrLibrary(maxAniso);
    this.holo = createHologramController();
    this.robotPool = new SharedRobotGeometryPool();
    this.artifactPool = new SharedArtifactGeometryPool();
    this.containerPool = new SharedContainerGeometryPool();
    this.officePropsPool = new SharedOfficePropsPool();

    // 8. Iluminação Industrial Futurista
    this.buildLighting();

    // 9. Pavimento Compacto de Edifício em Cimento Rústico (176m × 176m × 18m) + Arranha-Céu em Lote
    this.spaceEnv = buildOrbitalSpaceEnvironment(
      this.scene,
      this.pbr,
      this.baseHallSize,
      this.baseHallSize,
      BUILDING_FLOOR_HEIGHT
    );
    this.buildNeuralIndustrialFloor(this.baseHallSize, this.baseHallSize);
    const plaza = this.buildControlCoreHub();
    this.orchestratorRobot = plaza.robot;
    this.plazaRingMat = plaza.ringMat;
    this.laserBeam = createLaserBeamHandle(this.scene);
    this.explosionManager = createContainerExplosionManager(this.scene);
    this.gauntletEffect = createGauntletForgeEffect(this.scene);
    this.orchestratorRifle = createLaserRifleMesh(this.pbr);
    this.orchestratorGauntlet = createArchitectGauntletMesh();

    this.scene.add(this.synapsesRoot);
    this.scene.add(this.containersRoot);
    this.scene.add(this.artifactsRoot);

    // 10. Carregamento assíncrono HDRI + GLB
    void this.hydrateBlenderAssets();

    // 11. Eventos de Mouse, Teclado WASD e Pointer Lock FPS
    this.boundOnPointerDown = this.handlePointerDown.bind(this);
    this.boundOnPointerMove = this.handlePointerMove.bind(this);
    this.boundOnPointerUp = this.handlePointerUp.bind(this);
    this.boundOnContextMenu = this.handleContextMenu.bind(this);
    this.boundOnWheel = (e: WheelEvent) => {
      e.preventDefault();
      this.camTransition.active = false;
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      forward.y = 0;
      if (forward.lengthSq() < 1e-4) {
        forward.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
        forward.y = 0;
      }
      forward.normalize();
      const step = THREE.MathUtils.clamp(-e.deltaY * 0.045, -14, 14);
      if (this.navConfig.mode === 'orbital') {
        this.camera.position.addScaledVector(forward, step);
        this.controls.target.addScaledVector(forward, step);
      } else {
        this.camera.position.addScaledVector(forward, step * 0.45);
      }
    };
    this.boundOnPointerLeave = () => this.callbacks.onHover?.(null);
    this.boundOnKeyDown = this.handleKeyDown.bind(this);
    this.boundOnKeyUp = this.handleKeyUp.bind(this);
    this.boundOnPointerLockChange = this.handlePointerLockChange.bind(this);
    this.boundOnWindowBlur = () => this.pressedKeys.clear();

    this.renderer.domElement.addEventListener('pointerdown', this.boundOnPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.boundOnPointerMove);
    window.addEventListener('pointerup', this.boundOnPointerUp);
    this.renderer.domElement.addEventListener('contextmenu', this.boundOnContextMenu);
    this.renderer.domElement.addEventListener('wheel', this.boundOnWheel, { passive: false });
    this.renderer.domElement.addEventListener('pointerleave', this.boundOnPointerLeave);
    window.addEventListener('keydown', this.boundOnKeyDown);
    window.addEventListener('keyup', this.boundOnKeyUp);
    document.addEventListener('pointerlockchange', this.boundOnPointerLockChange);
    window.addEventListener('blur', this.boundOnWindowBlur);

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

    if (bundle.hdriTexture) {
      const nextEnv = this.pmremGenerator.fromEquirectangular(bundle.hdriTexture);
      this.scene.environment = nextEnv.texture;
      this.scene.environmentIntensity = 0.34;
      this.envRT.dispose();
      this.envRT = nextEnv;
    }

    this.orchestratorRobot.attachGlbModel(bundle);
    for (const entry of this.detailedContainers.values()) {
      entry.handle.attachGlbModel(bundle);
    }
    this.rebuildPickablesCache();
    this.renderer.shadowMap.needsUpdate = true;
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
    if (this.qualityTier === 'high') return Math.min(1.5, raw);
    if (this.qualityTier === 'medium') return Math.min(1.25, raw);
    return 1;
  }

  private buildLighting(): void {
    // Iluminação cinematográfica reduzida e confortável (sem agonia de excesso de brilho!)
    const hemi = new THREE.HemisphereLight(0x8aa2cf, 0x10141f, 0.52);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xdbe5f4, 0.62);
    keyLight.position.set(68, 128, 76);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -125;
    keyLight.shadow.camera.right = 125;
    keyLight.shadow.camera.top = 125;
    keyLight.shadow.camera.bottom = -125;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 320;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.04;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x4b74a8, 0.26);
    fillLight.position.set(-74, 56, -86);
    this.scene.add(fillLight);

    const heroSpot = new THREE.SpotLight(0xffe8c2, 10, 34, Math.PI / 3.4, 0.7, 1.3);
    heroSpot.position.set(0, 17, 10);
    heroSpot.target.position.set(0, 2.8, 0);
    this.scene.add(heroSpot, heroSpot.target);
  }

  /**
   * Piso Industrial Expansível em Concreto Escuro + Anéis Guia Discretos
   */
  private buildNeuralIndustrialFloor(deckW: number, deckD: number): void {
    const floorGroup = new THREE.Group();
    this.floorDeckGroup = floorGroup;
    this.scene.add(floorGroup);

    const deck = new THREE.Mesh(
      this.trackGeo(new RoundedBoxGeometry(deckW, 1.2, deckD, 2, 0.15)),
      this.pbr.concreteDistrictMat
    );
    deck.position.set(0, -0.6, 0);
    deck.receiveShadow = true;
    floorGroup.add(deck);

    const grid = new THREE.GridHelper(deckW - 12, 64, 0x1f2a3c, 0x141b28);
    grid.position.y = 0.02;
    const gridMat = grid.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.28;
    floorGroup.add(grid);

    const guideMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x2a364a,
        transparent: true,
        opacity: 0.26,
        side: THREE.DoubleSide,
      })
    );
    for (const r of [66.0, 102.0, 132.0]) {
      const ring = new THREE.Mesh(
        this.trackGeo(new THREE.RingGeometry(r - 0.14, r + 0.14, 96)),
        guideMat
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      this.scene.add(ring);
    }
  }

  /**
   * SUPER CÁPSULA OCTOGONAL DO ORQUESTRADOR (R=16.5m · H=12.2m · 3 TELÕES GIGANTES HD · SUPER PAINEL C/ BOTÃO VERMELHO · ARSENAL LASER)
   */
  private buildControlCoreHub(): {
    robot: SupremeOrchestratorHandle;
    ringMat: THREE.MeshStandardMaterial;
  } {
    const def = TOWER_DEFINITIONS.orchestrator;
    const group = new THREE.Group();
    group.position.set(def.position[0], def.position[1], def.position[2]);

    const R = 16.5;
    const H = 12.2;

    const baseOct = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(R + 0.5, R + 0.85, 0.32, 8)),
      this.pbr.heavySteelBeam
    );
    baseOct.position.y = 0.16;
    baseOct.rotation.y = Math.PI / 8;
    baseOct.receiveShadow = true;
    group.add(baseOct);

    const innerFloor = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(R - 0.05, R - 0.05, 0.08, 8)),
      this.pbr.industrialDeckGrate
    );
    innerFloor.position.y = 0.35;
    innerFloor.rotation.y = Math.PI / 8;
    innerFloor.receiveShadow = true;
    group.add(innerFloor);

    const ringMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf5b800,
        emissive: 0xf5b800,
        emissiveIntensity: 0.9,
        roughness: 0.3,
        toneMapped: true,
      })
    );

    const floorTrim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(R + 0.05, 0.085, 8, 8)),
      ringMat
    );
    floorTrim.rotation.x = Math.PI / 2;
    floorTrim.rotation.z = Math.PI / 8;
    floorTrim.position.y = 0.41;
    group.add(floorTrim);

    // 8 Colunas de canto esbeltas do Octógono Regular + 7 Faces de Vidro Cristalino (Face Sul aberta como Portal!)
    const pillarGeo = this.trackGeo(new RoundedBoxGeometry(0.36, H, 0.36, 2, 0.05));
    const sideWidth = 2 * R * Math.sin(Math.PI / 8) - 0.34;
    const sideApothem = R * Math.cos(Math.PI / 8);
    const panelGlassGeo = this.trackGeo(new THREE.PlaneGeometry(sideWidth, H - 0.65));

    for (let i = 0; i < 8; i++) {
      const vertexAng = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const p = new THREE.Mesh(pillarGeo, this.pbr.heavySteelBeam);
      p.position.set(Math.cos(vertexAng) * R, H / 2, Math.sin(vertexAng) * R);
      p.castShadow = true;
      group.add(p);

      // Face entre vértice i e i+1: centro em (i + 0.5) * PI/4 + PI/8
      const faceAng = ((i + 0.5) / 8) * Math.PI * 2 + Math.PI / 8;
      const fx = Math.cos(faceAng) * sideApothem;
      const fz = Math.sin(faceAng) * sideApothem;
      const isSouthPortal = fz > sideApothem * 0.92 && Math.abs(fx) < 1.0;

      if (!isSouthPortal) {
        const panel = new THREE.Mesh(panelGlassGeo, this.pbr.tensionGlass);
        panel.position.set(fx, H / 2 + 0.05, fz);
        panel.lookAt(0, H / 2 + 0.05, 0);
        group.add(panel);
      } else {
        // Portal Sul Aberto para Entrada a Pé + Saída Livre do Orquestrador Laser
        const topPortalGlass = new THREE.Mesh(
          this.trackGeo(new THREE.PlaneGeometry(sideWidth, H - 6.0)),
          this.pbr.tensionGlass
        );
        topPortalGlass.position.set(fx, 6.0 + (H - 6.0) / 2, fz);
        topPortalGlass.lookAt(0, 6.0 + (H - 6.0) / 2, 0);
        group.add(topPortalGlass);
      }
    }

    // Borda Octogonal Superior Limpa + Teto Transparente Cristalino
    const roofRim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(R, 0.24, 8, 8)),
      this.pbr.heavySteelBeam
    );
    roofRim.rotation.x = Math.PI / 2;
    roofRim.rotation.z = Math.PI / 8;
    roofRim.position.y = H;
    group.add(roofRim);

    // 3 TELÕES GIGANTES VERTICAIS HD NAS 3 FACES DO FUNDO (NOROESTE · NORTE · NORDESTE)
    const logsScreen = createVerticalLogsScreenHandle(this.holo, {
      mode: 'blueprint',
      code: 'CORE-00 · LOGS',
      title: 'Logs do Orquestrador',
      subtitle: 'Terminal Central em Tempo Real',
      accentCss: '#f5b800',
      accentHex: 0xf5b800,
      progressPct: 45,
      lines: ['Aguardando logs do servidor...'],
      statusLabel: 'ONLINE',
      engineLabel: 'Orquestrador',
    });
    const masterScreen = createOrchestratorMasterScreenHandle(this.holo, {
      jobTitle: 'Núcleo Orquestrador',
      styleLabel: 'Obsidian',
      aspectRatio: '9:16',
      executionMode: 'manual',
      progressPct: 0,
      stages: [],
    });
    const statusTv = createVerticalStatusTvHandle(this.holo, {
      code: 'CORE-00 · ENTREGAS',
      title: 'Artefatos & Telemetria',
      status: 'running',
      accentCss: '#10b981',
      accentHex: 0x10b981,
      progressPct: 45,
      artifactLines: [],
    });
    this.orchestratorLogsScreen = logsScreen;
    this.orchestratorMasterScreen = masterScreen;
    this.orchestratorStatusTv = statusTv;

    const giantTvW = 7.4;
    const giantTvH = H - 1.8;
    const giantBezel = 0.24;
    const tvDist = sideApothem - 1.25;
    const centerY = 0.4 + giantTvH / 2 + 0.35;

    const tvBackGeo = this.trackGeo(new THREE.BoxGeometry(giantTvW + 0.16, giantTvH + 0.16, 0.16));
    const tvBezelHGeo = this.trackGeo(new THREE.BoxGeometry(giantTvW, giantBezel, 0.12));
    const tvBezelVGeo = this.trackGeo(new THREE.BoxGeometry(giantBezel, giantTvH, 0.12));
    const tvPlaneGeo = this.trackGeo(
      new THREE.PlaneGeometry(giantTvW - giantBezel * 2, giantTvH - giantBezel * 2)
    );

    const mountCoreGiantTv = (angleRad: number, screenMat: THREE.Material) => {
      const grp = new THREE.Group();
      const tx = Math.cos(angleRad) * tvDist;
      const tz = Math.sin(angleRad) * tvDist;
      grp.position.set(tx, centerY, tz);
      grp.lookAt(0, centerY, 0);

      const back = new THREE.Mesh(tvBackGeo, this.pbr.starkArmorObsidian);
      back.position.z = -0.07;
      back.castShadow = true;

      const bTop = new THREE.Mesh(tvBezelHGeo, this.pbr.gunmetalArmor);
      bTop.position.set(0, giantTvH / 2 - giantBezel / 2, 0.04);
      const bBot = new THREE.Mesh(tvBezelHGeo, this.pbr.gunmetalArmor);
      bBot.position.set(0, -(giantTvH / 2 - giantBezel / 2), 0.04);
      const bL = new THREE.Mesh(tvBezelVGeo, this.pbr.gunmetalArmor);
      bL.position.set(-(giantTvW / 2 - giantBezel / 2), 0, 0.04);
      const bR = new THREE.Mesh(tvBezelVGeo, this.pbr.gunmetalArmor);
      bR.position.set(giantTvW / 2 - giantBezel / 2, 0, 0.04);

      const face = new THREE.Mesh(tvPlaneGeo, screenMat);
      face.position.z = 0.095;

      grp.add(back, bTop, bBot, bL, bR, face);
      group.add(grp);
    };

    // Noroeste (-135°) = Logs Reais · Norte (-90°) = Mapa Executivo · Nordeste (-45°) = Telemetria & Artefatos
    mountCoreGiantTv((-Math.PI * 3) / 4, logsScreen.material);
    mountCoreGiantTv(-Math.PI / 2, masterScreen.material);
    mountCoreGiantTv(-Math.PI / 4, statusTv.material);

    // Placa Superior do Núcleo Orquestrador
    const signTex = this.pbr.createIndustrialSignTexture(
      def.code,
      'SUPER NÚCLEO ORQUESTRADOR',
      '#f5b800',
      '3 TELÕES HD · PAINEL DE COMANDO · ARSENAL LASER'
    );
    const signMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        map: signTex,
        emissiveMap: signTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.22,
        roughness: 0.85,
        toneMapped: true,
      })
    );
    const totemFrame = new THREE.Mesh(
      this.trackGeo(new RoundedBoxGeometry(9.6, 1.68, 0.22, 2, 0.04)),
      this.pbr.heavySteelBeam
    );
    totemFrame.position.set(0, H + 0.96, sideApothem);
    const totemFace = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(9.3, 1.5)), signMat);
    totemFace.position.set(0, H + 0.96, sideApothem + 0.12);
    group.add(totemFrame, totemFace);

    const registerCorePickable = (obj: THREE.Object3D, meta: PickableMeta) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.pickMeta = meta;
          this.staticPickableMeshes.push(child);
        }
      });
    };

    // Super Painel Panorâmico + Super Botão Vermelho HD "DELETAR TRABALHO"
    const masterConsole = createOrchestratorMasterConsole(
      this.officePropsPool,
      this.pbr,
      registerCorePickable
    );
    masterConsole.group.position.set(0, 0.4, -5.6);
    group.add(masterConsole.group);
    this.orchestratorMasterConsole = masterConsole;

    // Arsenal Tático na lateral Leste interna do Super Octógono
    const arsenal = createOrchestratorArsenalRack(
      this.officePropsPool,
      this.pbr,
      registerCorePickable
    );
    arsenal.group.position.set(10.6, 0.4, -1.2);
    arsenal.group.rotation.y = -Math.PI / 2;
    group.add(arsenal.group);
    this.orchestratorArsenal = arsenal;

    // Robô Orquestrador Supremo (3.85m, mesmo tamanho com armadura e turbinas!) no posto central
    const robot = createSupremeOrchestratorRobot(this.pbr, this.holo, this.robotPool);
    robot.root.position.copy(this.orchestratorHomePos);
    robot.root.rotation.y = Math.PI;
    group.add(robot.root);

    this.scene.add(group);

    const orchMeta: PickableMeta = {
      selectionId: 'core_orchestrator',
      kind: 'orchestrator',
      label: 'Núcleo Orquestrador · Comandante Central',
      subtitle: 'Cápsula Octogonal Singleton (Botão direito p/ opções)',
      status: 'running',
      towerId: 'orchestrator',
      badge: 'CORE-00',
      worldPosition: [0, 3.6, 0],
      walkInPosition: [0, 2.15, 12.5],
      walkInLookAt: [0, 2.4, 0],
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
   * Reconstrói as Conexões Sinápticas Retilíneas 3D + Pulsos Luminosos Animados (espelhando `NeuralSynapseEdge`)
   */
  private rebuildSynapseNetwork(links: NeuralSynapseLink3D[]): void {
    const nextKey = links.map((l) => `${l.id}:${l.colorHex}:${l.animatedPulse ? 1 : 0}`).join('|');
    if (nextKey === this.synapseTopologyKey) return;
    this.synapseTopologyKey = nextKey;

    while (this.synapsesRoot.children.length > 0) {
      this.synapsesRoot.remove(this.synapsesRoot.children[0]);
    }
    for (const d of this.synapseDisposables) d.dispose();
    this.synapseDisposables.length = 0;
    this.synapsePulses.length = 0;

    const pulseGeo = new THREE.SphereGeometry(0.28, 10, 8);
    this.synapseDisposables.push(pulseGeo);

    links.forEach((link, idx) => {
      const start = new THREE.Vector3(link.from[0], link.from[1], link.from[2]);
      const end = new THREE.Vector3(link.to[0], link.to[1], link.to[2]);
      const length = start.distanceTo(end);
      if (length < 0.4) return;

      const mid = start.clone().lerp(end, 0.5);
      const yaw = Math.atan2(end.x - start.x, end.z - start.z);
      const width = link.variant === 'core' ? 0.42 : link.variant === 'agent' ? 0.3 : 0.22;

      const conduitGroup = new THREE.Group();
      conduitGroup.position.set(mid.x, 0, mid.z);
      conduitGroup.rotation.y = yaw;
      this.synapsesRoot.add(conduitGroup);

      const shellGeo = new THREE.BoxGeometry(width + 0.24, 0.05, length);
      this.synapseDisposables.push(shellGeo);
      const shell = new THREE.Mesh(shellGeo, this.pbr.opticalConduitShell);
      shell.position.y = 0.03;
      conduitGroup.add(shell);

      const lineGeo = new THREE.PlaneGeometry(width, length);
      const isPending = link.status === 'pending';
      const lineMat = new THREE.MeshBasicMaterial({
        color: link.colorHex,
        transparent: true,
        opacity: isPending ? 0.34 : 0.88,
        side: THREE.DoubleSide,
      });
      this.synapseDisposables.push(lineGeo, lineMat);

      const ribbon = new THREE.Mesh(lineGeo, lineMat);
      ribbon.position.y = 0.075;
      ribbon.rotation.x = -Math.PI / 2;
      conduitGroup.add(ribbon);

      if (link.animatedPulse) {
        const pulseMat = new THREE.MeshBasicMaterial({
          color: link.status === 'running' ? 0xfffbeb : link.colorHex,
        });
        this.synapseDisposables.push(pulseMat);
        const pulseMesh = new THREE.Mesh(pulseGeo, pulseMat);
        pulseMesh.scale.set(1, 0.55, 2.2);
        pulseMesh.rotation.y = yaw;
        this.synapsesRoot.add(pulseMesh);

        this.synapsePulses.push({
          mesh: pulseMesh,
          from: start,
          to: end,
          speed: link.status === 'running' ? 0.85 : 0.38,
          offset: (idx * 0.23) % 1,
        });
      }
    });
  }

  /**
   * ATUALIZAÇÃO REATIVA POR DIFF (SEM RECRIAR O WEBGLRENDERER!)
   */
  public syncSnapshot(snapshot: CitySceneSnapshot): void {
    if (this.disposed) return;
    this.lastSnapshot = snapshot;

    const layout =
      snapshot.mode === 'single_job'
        ? buildSingleJobCityLayout(snapshot)
        : buildBatchScaleCityLayout(snapshot);

    const prevSkyscraper = this.isSkyscraperMode;
    this.isSkyscraperMode = snapshot.mode === 'batch_scale' && layout.skyscraperFloors.length > 1;
    this.spaceEnv.ensureBounds(layout.maxExtentRadius, layout.maxExtentHeight);
    this.spaceEnv.setSkyscraperFloors(layout.skyscraperFloors);
    // Sem teto na visão de detalhes de 1 trabalho (Base 3D) para ver de longe; teto ativo no universo do edifício em lote!
    this.spaceEnv.setOverheadVisible(this.isSkyscraperMode || this.navConfig.mode === 'first_person');
    if (this.floorDeckGroup) {
      const floorScale = Math.max(1.0, (this.spaceEnv.halfWidth * 2 + 6) / this.baseHallSize);
      this.floorDeckGroup.scale.set(floorScale, 1, floorScale);
    }
    this.controls.maxDistance = this.isSkyscraperMode
      ? 420
      : Math.max(320, this.spaceEnv.halfWidth * 1.75);
    if (this.isSkyscraperMode && !prevSkyscraper && this.navConfig.mode === 'orbital') {
      this.camera.position.set(155, 84, 195);
      this.controls.target.set(0, 42, 0);
      this.controls.update();
    }
    this.renderer.shadowMap.needsUpdate = true;

    // 1. Atualiza estado visual do Orquestrador Singleton + 3 TELÕES GIGANTES HD
    if (snapshot.mode === 'single_job') {
      this.isCityRunning =
        snapshot.graph.state === 'running' ||
        snapshot.graph.nodes.some((n) => n.status === 'running');
      const orchHex =
        snapshot.graph.state === 'error'
          ? STATUS_VISUAL_HEX.error
          : snapshot.graph.state === 'done'
            ? STATUS_VISUAL_HEX.done
            : 0xf5b800;
      this.orchestratorRobot.setStatusColor(orchHex);
      this.plazaRingMat.color.setHex(orchHex);
      this.plazaRingMat.emissive.setHex(orchHex);

      const stageNodes = snapshot.graph.nodes.filter((n) => n.category !== 'subtask');
      const doneCount = snapshot.graph.nodes.filter((n) => n.status === 'done').length;
      const totalCount = Math.max(1, snapshot.graph.nodes.length);
      const pct = Math.round((doneCount / totalCount) * 100);
      const orchStatus =
        snapshot.graph.state === 'error'
          ? 'error'
          : this.isCityRunning
            ? 'running'
            : doneCount === totalCount
              ? 'done'
              : 'waiting_approval';
      const orchCss =
        orchStatus === 'error' ? '#f43f5e' : orchStatus === 'done' ? '#10b981' : '#f5b800';

      const liveLogLines =
        snapshot.liveLogs && snapshot.liveLogs.length > 0
          ? snapshot.liveLogs
              .slice(-8)
              .reverse()
              .map((l) => `[${l.step}] ${l.message}`)
          : [
              `ESTADO: ${orchStatus.toUpperCase()} (${pct}%)`,
              `MODO: ${snapshot.executionMode.toUpperCase()}`,
              `ETAPAS CONCLUÍDAS: ${doneCount} / ${totalCount}`,
              `ESTILO: ${snapshot.planning.styleId || 'Obsidian Studio'}`,
            ];

      this.orchestratorLogsScreen?.updateContent({
        mode: 'blueprint',
        code: 'CORE-00 · LOGS',
        title: snapshot.planning.jobTitle || 'Núcleo Orquestrador',
        subtitle: `${doneCount}/${totalCount} nós concluídos · ${snapshot.executionMode.toUpperCase()}`,
        accentCss: orchCss,
        accentHex: orchHex,
        progressPct: pct,
        lines: liveLogLines,
        statusLabel: orchStatus.toUpperCase(),
        engineLabel: snapshot.planning.styleId || 'Obsidian',
        durationLabel: snapshot.planning.aspectRatio || '9:16',
        subCountLabel: `${snapshot.graph.nodes.filter((n) => n.category === 'subtask').length}`,
        artCountLabel: `${layout.artifactOctagons.length}`,
      });

      this.orchestratorMasterScreen?.updateContent({
        jobTitle: snapshot.planning.jobTitle || 'Núcleo Orquestrador',
        styleLabel: snapshot.planning.styleId || 'Obsidian',
        aspectRatio: snapshot.planning.aspectRatio || '9:16',
        executionMode: snapshot.executionMode,
        progressPct: pct,
        stages: stageNodes.map((n, i) => ({
          code: `E${String(i + 1).padStart(2, '0')}`,
          label: n.label.replace(/^\d+\.\s*/, ''),
          status: n.status,
        })),
      });

      const officialArts = layout.artifactOctagons
        .filter((a) => a.isOfficial)
        .slice(0, 4)
        .map((a) => `★ ${a.label}`);

      this.orchestratorStatusTv?.updateContent({
        code: 'CORE-00 · ENTREGAS',
        title: snapshot.planning.jobTitle || 'Artefatos & Telemetria',
        status: orchStatus,
        accentCss: orchCss,
        accentHex: orchHex,
        progressPct: pct,
        artifactLines:
          officialArts.length > 0
            ? officialArts
            : layout.artifactOctagons.slice(0, 4).map((a) => a.label),
      });
    } else {
      const running = snapshot.items.some((i) => i.status === 'running');
      this.isCityRunning = running;
      this.orchestratorRobot.setStatusColor(running ? 0xf5b800 : 0x38bdf8);
    }

    // 2. Separa containers LOD 0 vs InstancedMesh (sinapses serão sincronizadas após diff de Forja/Reorganização)
    const detailedSlots: PlacedContainerSlot[] = [];
    const instancedEntries: InstancedBatchContainerEntry[] = [];
    let runningSlotPos: [number, number, number] | null = null;

    for (const summary of layout.summaries) {
      for (const slot of summary.slots) {
        if (!runningSlotPos && (slot.spec.status === 'running' || slot.spec.isSelected)) {
          runningSlotPos = slot.position;
        }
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

    if (runningSlotPos) {
      this.activeTargetYaw = Math.atan2(runningSlotPos[0], runningSlotPos[2]);
    }

    // 4. Diff incremental dos Containers de Vidro (Etapas + Agentes Especialistas)
    //    - Remoção após 1º sync -> agenda Purga Laser (1 por 1)
    //    - Criação / Reorganização após 1º sync -> agenda Manopla do Arquiteto (atmosfera mágica + levitação suave!)
    const wasSyncedBefore = this.hasSyncedOnce;
    const enableCinematicForge = wasSyncedBefore && snapshot.mode === 'single_job';
    const nextIds = new Set(detailedSlots.map((s) => s.spec.id));
    let pickablesDirty = false;
    const newlyDoomed: Array<{
      key: string;
      kind: 'container' | 'artifact';
      pos: THREE.Vector3;
      label: string;
      accentHex: number;
    }> = [];
    const newSpawns: Array<{
      key: string;
      root: THREE.Group;
      targetPos: THREE.Vector3;
      delay: number;
    }> = [];
    const newRelocations: Array<{
      key: string;
      root: THREE.Group;
      fromPos: THREE.Vector3;
      toPos: THREE.Vector3;
      fromRotY: number;
      toRotY: number;
      collisionBox?: ContainerCollisionBox;
    }> = [];

    for (const [id, entry] of this.detailedContainers.entries()) {
      if (!nextIds.has(id)) {
        // Remove de eventuais listas pendentes de Forja para evitar animar nó removido
        this.forgeSpawns = this.forgeSpawns.filter((s) => s.key !== id);
        this.forgeRelocations = this.forgeRelocations.filter((r) => r.key !== id);

        if (
          wasSyncedBefore &&
          snapshot.mode === 'single_job' &&
          entry.handle.spec.nodeTier === 'specialist_agent'
        ) {
          const pos = entry.handle.root.position.clone();
          const accentHex = STATUS_VISUAL_HEX[entry.handle.spec.status] || 0x38bdf8;
          this.doomedContainers.set(id, {
            handle: entry.handle,
            pos,
            label: entry.handle.spec.title,
            accentHex,
          });
          newlyDoomed.push({
            key: id,
            kind: 'container',
            pos,
            label: entry.handle.spec.title,
            accentHex,
          });
        } else {
          this.containersRoot.remove(entry.handle.root);
          entry.handle.dispose();
        }
        this.detailedContainers.delete(id);
        pickablesDirty = true;
      }
    }

    const registerDynamicPickable = (obj: THREE.Object3D, meta: PickableMeta) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.pickMeta = meta;
        }
      });
    };

    for (const slot of detailedSlots) {
      // Se um container que estava condenado reapareceu, cancela da fila
      const doomedC = this.doomedContainers.get(slot.spec.id);
      if (doomedC) {
        this.containersRoot.remove(doomedC.handle.root);
        doomedC.handle.dispose();
        this.doomedContainers.delete(slot.spec.id);
      }

      const topologyKey = `${slot.spec.nodeTier || 'stage'}:${slot.spec.robotArchetype}`;
      const existing = this.detailedContainers.get(slot.spec.id);
      const targetPos = new THREE.Vector3(slot.position[0], slot.position[1], slot.position[2]);

      if (existing && existing.topologyKey === topologyKey) {
        const pendingSpawn = this.forgeSpawns.find((s) => s.key === slot.spec.id);
        const pendingReloc = this.forgeRelocations.find((r) => r.key === slot.spec.id);
        if (pendingSpawn) {
          pendingSpawn.targetPos.copy(targetPos);
        } else if (pendingReloc) {
          pendingReloc.toPos.copy(targetPos);
          pendingReloc.toRotY = slot.rotationY;
        } else {
          const moveDist = Math.hypot(
            existing.handle.root.position.x - targetPos.x,
            existing.handle.root.position.z - targetPos.z
          );
          if (enableCinematicForge && moveDist > 0.8) {
            // Não teleporta num piscar de olhos: guarda para a Manopla levitar e reorganizar suavemente!
            newRelocations.push({
              key: slot.spec.id,
              root: existing.handle.root,
              fromPos: existing.handle.root.position.clone(),
              toPos: targetPos,
              fromRotY: existing.handle.root.rotation.y,
              toRotY: slot.rotationY,
              collisionBox: existing.handle.collisionBox,
            });
          } else {
            existing.handle.root.position.copy(targetPos);
            existing.handle.root.rotation.y = slot.rotationY;
            existing.handle.collisionBox.centerX = slot.position[0];
            existing.handle.collisionBox.centerZ = slot.position[2];
            existing.handle.collisionBox.rotationY = slot.rotationY;
          }
        }
        existing.handle.syncSpec(slot.spec);
      } else {
        if (existing) {
          this.forgeSpawns = this.forgeSpawns.filter((s) => s.key !== slot.spec.id);
          this.forgeRelocations = this.forgeRelocations.filter((r) => r.key !== slot.spec.id);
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
          officePropsPool: this.officePropsPool,
          worldPosition: slot.position,
          rotationY: slot.rotationY,
          registerPickable: registerDynamicPickable,
        });
        created.root.position.copy(targetPos);
        created.root.rotation.y = slot.rotationY;
        if (enableCinematicForge && !existing) {
          // Novo sub-container surge sob a atmosfera mágica da Manopla (nunca do nada!)
          created.root.visible = false;
          created.root.scale.setScalar(0.01);
          newSpawns.push({
            key: slot.spec.id,
            root: created.root,
            targetPos: targetPos.clone(),
            delay: 0,
          });
        }
        this.containersRoot.add(created.root);
        this.detailedContainers.set(slot.spec.id, { handle: created, topologyKey });
        pickablesDirty = true;
      }
    }

    // 5. Diff incremental dos Pedestais de Artefatos Digitais (Nível 3)
    const nextArtIds = new Set(layout.artifactOctagons.map((a) => a.id));
    for (const [id, handle] of this.artifactOctagons.entries()) {
      if (!nextArtIds.has(id)) {
        this.forgeSpawns = this.forgeSpawns.filter((s) => s.key !== id);
        this.forgeRelocations = this.forgeRelocations.filter((r) => r.key !== id);

        if (wasSyncedBefore && snapshot.mode === 'single_job') {
          const pos = handle.root.position.clone();
          this.doomedArtifacts.set(id, {
            handle,
            pos,
            label: id,
            accentHex: 0x10b981,
          });
          newlyDoomed.push({
            key: id,
            kind: 'artifact',
            pos,
            label: 'Artefato Data Center',
            accentHex: 0x10b981,
          });
        } else {
          this.artifactsRoot.remove(handle.root);
          handle.dispose();
        }
        this.artifactOctagons.delete(id);
        pickablesDirty = true;
      }
    }

    for (const artSpec of layout.artifactOctagons) {
      const doomedA = this.doomedArtifacts.get(artSpec.id);
      if (doomedA) {
        this.artifactsRoot.remove(doomedA.handle.root);
        doomedA.handle.dispose();
        this.doomedArtifacts.delete(artSpec.id);
      }

      const existingArt = this.artifactOctagons.get(artSpec.id);
      const artTargetPos = new THREE.Vector3(
        artSpec.position[0],
        artSpec.position[1],
        artSpec.position[2]
      );
      if (existingArt) {
        const pendingArtSpawn = this.forgeSpawns.find((s) => s.key === artSpec.id);
        const pendingArtReloc = this.forgeRelocations.find((r) => r.key === artSpec.id);
        if (pendingArtSpawn) {
          pendingArtSpawn.targetPos.copy(artTargetPos);
        } else if (pendingArtReloc) {
          pendingArtReloc.toPos.copy(artTargetPos);
          pendingArtReloc.toRotY = artSpec.rotationY;
        } else {
          const artMoveDist = Math.hypot(
            existingArt.root.position.x - artTargetPos.x,
            existingArt.root.position.z - artTargetPos.z
          );
          if (enableCinematicForge && artMoveDist > 0.8) {
            newRelocations.push({
              key: artSpec.id,
              root: existingArt.root,
              fromPos: existingArt.root.position.clone(),
              toPos: artTargetPos,
              fromRotY: existingArt.root.rotation.y,
              toRotY: artSpec.rotationY,
            });
          } else {
            existingArt.root.position.copy(artTargetPos);
            existingArt.root.rotation.y = artSpec.rotationY;
          }
        }
        existingArt.syncSpec(artSpec);
      } else {
        const createdArt = createStandaloneArtifactOctagon(artSpec, {
          pbr: this.pbr,
          holo: this.holo,
          containerPool: this.containerPool,
          artifactPool: this.artifactPool,
          registerPickable: registerDynamicPickable,
        });
        createdArt.root.position.copy(artTargetPos);
        createdArt.root.rotation.y = artSpec.rotationY;
        if (enableCinematicForge) {
          createdArt.root.visible = false;
          createdArt.root.scale.setScalar(0.01);
          newSpawns.push({
            key: artSpec.id,
            root: createdArt.root,
            targetPos: artTargetPos.clone(),
            delay: 0,
          });
        }
        this.artifactsRoot.add(createdArt.root);
        this.artifactOctagons.set(artSpec.id, createdArt);
        pickablesDirty = true;
      }
    }

    // Dispara Purga Laser (remoções) e/ou Manopla do Arquiteto (criações + reorganização)
    if (newlyDoomed.length > 0) {
      // Ordena: artefatos primeiro, depois sub-agentes (eliminando 1 por 1 com o laser!)
      newlyDoomed.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'artifact' ? -1 : 1));
      this.enqueuePurgeTargets(newlyDoomed);
    }

    if (newSpawns.length > 0 || newRelocations.length > 0) {
      this.forgePendingSynapses = layout.synapseLinks;
      this.startOrExtendForgeSequence(newSpawns, newRelocations);
    } else if (this.forgePhase !== 'idle' || this.forgeQueuedAfterPurge) {
      this.forgePendingSynapses = layout.synapseLinks;
    } else {
      this.rebuildSynapseNetwork(layout.synapseLinks);
    }

    this.hasSyncedOnce = true;

    // 6. InstancedMesh para Lote Massivo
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
    for (const art of this.artifactOctagons.values()) {
      art.root.traverse((child) => {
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

  // ═══════════════════════════════════════════════════════════════════════════
  // CONTROLES DO MODO "VIRTUAL" (JOGO EM 1ª PESSOA) & "BASE 3D" (ORBITAL)
  // ═══════════════════════════════════════════════════════════════════════════

  public getNavigationConfig(): NavigationConfig {
    return { ...this.navConfig };
  }

  public setNavigationMode(
    mode: NavigationMode,
    spawnOverride?: { pos: [number, number, number]; lookAt: [number, number, number] }
  ): void {
    if (this.disposed) return;
    const prevMode = this.navConfig.mode;
    this.navConfig.mode = mode;
    this.camTransition.active = false;
    this.pressedKeys.clear();
    this.fpVelocity.set(0, 0, 0);

    if (mode === 'first_person') {
      if (prevMode === 'orbital') {
        this.savedOrbitalPos.copy(this.camera.position);
        this.savedOrbitalTarget.copy(this.controls.target);
      }
      this.controls.enabled = false;
      this.camera.fov = this.navConfig.fov;
      this.camera.updateProjectionMatrix();

      if (spawnOverride) {
        this.setFirstPersonPose(spawnOverride.pos, spawnOverride.lookAt);
        this.hasInitializedFirstPersonPos = true;
      } else if (!this.hasInitializedFirstPersonPos) {
        // Ponto inicial imersivo no corredor Sul de frente para o Portal do Núcleo Octogonal!
        this.setFirstPersonPose([0, this.navConfig.eyeHeight, 21.5], [0, 2.3, 0]);
        this.hasInitializedFirstPersonPos = true;
      } else {
        this.camera.position.y = Math.max(1.5, this.navConfig.eyeHeight);
        this.applyFirstPersonRotation();
      }
      this.renderer.domElement.style.cursor = 'crosshair';
    } else {
      this.exitFpsPointerLock();
      this.controls.enabled = true;
      this.camera.fov = 46;
      this.camera.updateProjectionMatrix();
      this.camera.position.copy(this.savedOrbitalPos);
      this.controls.target.copy(this.savedOrbitalTarget);
      this.controls.update();
      this.renderer.domElement.style.cursor = 'grab';
    }

    this.callbacks.onNavigationModeChange?.(mode);
  }

  public enterFirstPersonAt(
    pos: [number, number, number],
    lookAt: [number, number, number]
  ): void {
    this.setNavigationMode('first_person', { pos, lookAt });
  }

  private setFirstPersonPose(
    pos: [number, number, number],
    lookAt: [number, number, number]
  ): void {
    const eyeY = this.navConfig.freeFlyVertical ? pos[1] : this.navConfig.eyeHeight;
    this.camera.position.set(pos[0], eyeY, pos[2]);
    const dx = lookAt[0] - pos[0];
    const dy = lookAt[1] - eyeY;
    const dz = lookAt[2] - pos[2];
    // Em Three.js a câmera olha para -Z local quando yaw = 0 -> yaw = atan2(-dx, -dz)
    this.fpYaw = Math.atan2(-dx, -dz);
    const horiz = Math.max(0.01, Math.hypot(dx, dz));
    this.fpPitch = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -1.38, 1.38);
    this.applyFirstPersonRotation();
  }

  private applyFirstPersonRotation(): void {
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.fpYaw;
    this.camera.rotation.x = this.fpPitch;
    this.camera.rotation.z = 0;
  }

  public updateNavigationConfig(patch: Partial<NavigationConfig>): void {
    const prevMode = this.navConfig.mode;
    this.navConfig = { ...this.navConfig, ...patch };
    if (patch.mode && patch.mode !== prevMode) {
      this.setNavigationMode(patch.mode);
      return;
    }
    if (this.navConfig.mode === 'first_person') {
      if (typeof patch.fov === 'number') {
        this.camera.fov = this.navConfig.fov;
        this.camera.updateProjectionMatrix();
      }
      if (typeof patch.eyeHeight === 'number' && !this.navConfig.freeFlyVertical) {
        this.camera.position.y = this.navConfig.eyeHeight;
      }
    }
  }

  public requestFpsPointerLock(): void {
    if (this.disposed || this.navConfig.mode !== 'first_person') return;
    this.renderer.domElement.requestPointerLock?.();
  }

  public exitFpsPointerLock(): void {
    if (typeof document !== 'undefined' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
  }

  private handlePointerLockChange(): void {
    const locked =
      typeof document !== 'undefined' && document.pointerLockElement === this.renderer.domElement;
    this.isPointerLocked = locked;
    this.callbacks.onPointerLockChange?.(locked);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.navConfig.mode !== 'first_person') return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    const code = e.code;
    if (
      code === 'KeyW' ||
      code === 'KeyA' ||
      code === 'KeyS' ||
      code === 'KeyD' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight' ||
      code === 'Space' ||
      code === 'KeyE' ||
      code === 'KeyQ' ||
      code === 'KeyC'
    ) {
      if (code.startsWith('Arrow') || code === 'Space') {
        e.preventDefault();
      }
      this.pressedKeys.add(code);
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.pressedKeys.delete(e.code);
  }

  /**
   * Colisão Inteligente em 1ª Pessoa:
   * - Impede sair das 4 muralhas do hangar industrial.
   * - Permite entrar livremente pelas PORTAS ABERTAS dos containers e pelo PORTAL SUL do Octógono Central,
   *   deslizando suavemente ao encostar nas paredes de vidro ou nas mesas de computador!
   */
  private resolveFirstPersonPosition(prevPos: THREE.Vector3, nextPos: THREE.Vector3): void {
    const maxX = this.spaceEnv.halfWidth - 1.5;
    const maxZ = this.spaceEnv.halfDepth - 1.5;
    nextPos.x = THREE.MathUtils.clamp(nextPos.x, -maxX, maxX);
    nextPos.z = THREE.MathUtils.clamp(nextPos.z, -maxZ, maxZ);
    nextPos.y = THREE.MathUtils.clamp(nextPos.y, 1.4, this.spaceEnv.ceilingHeight);

    if (!this.navConfig.collisionsEnabled || nextPos.y > 9.5) return;

    const playerR = 0.55;

    // 1. Cápsula Octogonal Central (R = 9.2m, Portal Sul aberto em z > 0 e |x| < 3.1m)
    const prevR = Math.hypot(prevPos.x, prevPos.z);
    const nextR = Math.hypot(nextPos.x, nextPos.z);
    // Núcleo do console central (raio 1.8m)
    if (nextR < 1.85 && nextR > 0.001) {
      const s = 1.85 / nextR;
      nextPos.x *= s;
      nextPos.z *= s;
    }
    const wallInner = 9.2 - playerR;
    const wallOuter = 9.2 + playerR;
    const inSouthPortal = nextPos.z > 4.0 && Math.abs(nextPos.x) < 3.1;
    if (!inSouthPortal) {
      if (prevR >= wallOuter && nextR < wallOuter && nextR > 0.01) {
        const s = wallOuter / nextR;
        nextPos.x *= s;
        nextPos.z *= s;
      } else if (prevR <= wallInner && nextR > wallInner && nextR > 0.01) {
        const s = wallInner / nextR;
        nextPos.x *= s;
        nextPos.z *= s;
      }
    }

    // 2. Containers de Vidro (Etapas e Agentes Especialistas) + Mesas Internas
    for (const entry of this.detailedContainers.values()) {
      const box = entry.handle.collisionBox;
      const dxNew = nextPos.x - box.centerX;
      const dzNew = nextPos.z - box.centerZ;
      if (Math.abs(dxNew) > box.halfW + 3 && Math.abs(dzNew) > box.halfD + 3) continue;

      const cos = Math.cos(-box.rotationY);
      const sin = Math.sin(-box.rotationY);

      const prevDx = prevPos.x - box.centerX;
      const prevDz = prevPos.z - box.centerZ;
      const prevLx = prevDx * cos - prevDz * sin;
      const prevLz = prevDx * sin + prevDz * cos;

      let nextLx = dxNew * cos - dzNew * sin;
      let nextLz = dxNew * sin + dzNew * cos;

      const outW = box.halfW + playerR;
      const outD = box.halfD + playerR;
      const inW = box.halfW - playerR;
      const inD = box.halfD - playerR;

      const wasInside = Math.abs(prevLx) <= box.halfW && Math.abs(prevLz) <= box.halfD;
      const inDoorAperture = Math.abs(nextLx) < box.doorHalfW && nextLz > 0;

      if (!wasInside) {
        // Jogador fora do container: permite entrar se estiver alinhado à porta frontal aberta!
        const enteringBox = Math.abs(nextLx) < outW && Math.abs(nextLz) < outD;
        if (enteringBox && !(inDoorAperture && prevLz >= box.halfD - 0.5)) {
          const penX = outW - Math.abs(nextLx);
          const penZ = outD - Math.abs(nextLz);
          if (penX < penZ) {
            nextLx = Math.sign(nextLx || 1) * outW;
          } else {
            nextLz = Math.sign(nextLz || 1) * outD;
          }
        }
      } else {
        // Jogador DENTRO do container: mantém dentro das paredes de vidro, exceto ao sair pela porta frontal!
        nextLx = THREE.MathUtils.clamp(nextLx, -inW, inW);
        if (nextLz < -inD) nextLz = -inD;
        if (!inDoorAperture && nextLz > inD) {
          nextLz = inD;
        }

        // Colisão suave com a mesa do computador interno
        const dDeskX = nextLx - box.deskLocalX;
        const dDeskZ = nextLz - box.deskLocalZ;
        if (Math.abs(dDeskX) < box.deskHalfW && Math.abs(dDeskZ) < box.deskHalfD) {
          const px = box.deskHalfW - Math.abs(dDeskX);
          const pz = box.deskHalfD - Math.abs(dDeskZ);
          if (px < pz) nextLx = box.deskLocalX + Math.sign(dDeskX || 1) * box.deskHalfW;
          else nextLz = box.deskLocalZ + Math.sign(dDeskZ || 1) * box.deskHalfD;
        }
      }

      // Converte de volta para coordenadas globais
      const invCos = Math.cos(box.rotationY);
      const invSin = Math.sin(box.rotationY);
      nextPos.x = box.centerX + nextLx * invCos - nextLz * invSin;
      nextPos.z = box.centerZ + nextLx * invSin + nextLz * invCos;
    }
  }

  private updateFirstPersonMovement(delta: number): void {
    const forward =
      (this.pressedKeys.has('KeyW') || this.pressedKeys.has('ArrowUp') ? 1 : 0) -
      (this.pressedKeys.has('KeyS') || this.pressedKeys.has('ArrowDown') ? 1 : 0);
    const strafe =
      (this.pressedKeys.has('KeyD') || this.pressedKeys.has('ArrowRight') ? 1 : 0) -
      (this.pressedKeys.has('KeyA') || this.pressedKeys.has('ArrowLeft') ? 1 : 0);
    const vertical = this.navConfig.freeFlyVertical
      ? (this.pressedKeys.has('Space') || this.pressedKeys.has('KeyE') ? 1 : 0) -
        (this.pressedKeys.has('KeyQ') || this.pressedKeys.has('KeyC') ? 1 : 0)
      : 0;

    const sprint =
      this.pressedKeys.has('ShiftLeft') || this.pressedKeys.has('ShiftRight') ? 1.85 : 1.0;
    const speed = this.navConfig.walkSpeed * sprint;

    // Direção horizontal alinhada ao yaw da câmera
    const sinY = Math.sin(this.fpYaw);
    const cosY = Math.cos(this.fpYaw);
    const forwardX = -sinY;
    const forwardZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    let wishX = forwardX * forward + rightX * strafe;
    let wishZ = forwardZ * forward + rightZ * strafe;
    const wishLen = Math.hypot(wishX, wishZ);
    if (wishLen > 1e-4) {
      wishX = (wishX / wishLen) * speed;
      wishZ = (wishZ / wishLen) * speed;
    }
    const wishY = vertical * speed * 0.75;

    const accel = 1 - Math.exp(-delta * 11.5);
    this.fpVelocity.x = THREE.MathUtils.lerp(this.fpVelocity.x, wishX, accel);
    this.fpVelocity.z = THREE.MathUtils.lerp(this.fpVelocity.z, wishZ, accel);
    this.fpVelocity.y = THREE.MathUtils.lerp(this.fpVelocity.y, wishY, accel);

    const prevPos = this.camera.position.clone();
    const nextPos = prevPos.clone();
    nextPos.x += this.fpVelocity.x * delta;
    nextPos.z += this.fpVelocity.z * delta;

    if (this.navConfig.freeFlyVertical) {
      nextPos.y += this.fpVelocity.y * delta;
    } else {
      const horizSpeed = Math.hypot(this.fpVelocity.x, this.fpVelocity.z);
      if (horizSpeed > 0.6) {
        this.fpBobPhase += delta * Math.min(13, 5.5 + horizSpeed * 0.35);
      }
      const bobOffset = horizSpeed > 0.6 ? Math.sin(this.fpBobPhase) * 0.025 : 0;
      nextPos.y = this.navConfig.eyeHeight + bobOffset;
    }

    this.resolveFirstPersonPosition(prevPos, nextPos);
    this.camera.position.copy(nextPos);
    this.applyFirstPersonRotation();
  }

  public focusPreset(preset: CameraPresetId): void {
    if (this.navConfig.mode === 'first_person') {
      if (preset === 'overview' || preset === 'orchestrator') {
        this.enterFirstPersonAt([0, this.navConfig.eyeHeight, 14.5], [0, 2.6, 0]);
        return;
      }
      // Encontra o container principal real do setor (priorizando um em execução ou selecionado)
      // e posiciona o jogador DIRETAMENTE EM FRENTE À PORTA ABERTA olhando para o Robô NPC e as telas!
      let targetHandle: ModularContainerHandle | null = null;
      for (const entry of this.detailedContainers.values()) {
        if (entry.handle.spec.towerId !== preset) continue;
        if (!targetHandle) targetHandle = entry.handle;
        if (entry.handle.spec.status === 'running' || entry.handle.spec.isSelected) {
          targetHandle = entry.handle;
          break;
        }
      }
      if (targetHandle) {
        const box = targetHandle.collisionBox;
        const sinR = Math.sin(box.rotationY);
        const cosR = Math.cos(box.rotationY);
        // Posiciona logo na entrada frontal do container olhando direto para o interior (NPC + Telas)
        const entryDist = box.halfD - 0.6;
        this.enterFirstPersonAt(
          [
            box.centerX + sinR * entryDist,
            this.navConfig.eyeHeight,
            box.centerZ + cosR * entryDist,
          ],
          [
            box.centerX - sinR * 2.5,
            this.navConfig.eyeHeight + 0.15,
            box.centerZ - cosR * 2.5,
          ]
        );
        return;
      }
      const def = TOWER_DEFINITIONS[preset];
      this.enterFirstPersonAt(
        [def.position[0] * 0.7, this.navConfig.eyeHeight, def.position[2] * 0.7],
        [def.position[0], 2.2, def.position[2]]
      );
      return;
    }

    if (preset === 'overview') {
      if (this.isSkyscraperMode) {
        // Universo externo do Edifício/Arranha-Céu de longe (com teto e cobertura previstos!)
        this.camTransition.targetPos.set(155, 84, 195);
        this.camTransition.targetLook.set(0, 42, 0);
      } else {
        // Trabalho específico sem teto: visão aberta ampla de longe sobre todo o mega pavimento
        this.camTransition.targetPos.set(0, 88, 158);
        this.camTransition.targetLook.set(0, 2.0, 0);
      }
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

  /**
   * Vista Superior Aberta (Planta Neural 1:1 sem teto no trabalho individual!)
   */
  public focusTopDownNeuralBlueprint(): void {
    if (this.navConfig.mode === 'first_person') {
      this.setNavigationMode('orbital');
    }
    this.camTransition.targetPos.set(0, 225, 18);
    this.camTransition.targetLook.set(0, 0, 0);
    this.camTransition.active = true;
  }

  public focusCameraTo(
    pos: [number, number, number],
    lookAt: [number, number, number]
  ): void {
    if (this.navConfig.mode === 'first_person') {
      this.enterFirstPersonAt(pos, lookAt);
      return;
    }
    this.camTransition.targetPos.set(pos[0], pos[1], pos[2]);
    this.camTransition.targetLook.set(lookAt[0], lookAt[1], lookAt[2]);
    this.camTransition.active = true;
  }

  public focusWorldPoint(pos: [number, number, number], distance = 22): void {
    if (this.navConfig.mode === 'first_person') {
      const dir = new THREE.Vector3(pos[0], 0, pos[2]);
      if (dir.lengthSq() < 1) dir.set(0, 0, 1);
      else dir.normalize().negate();
      this.enterFirstPersonAt(
        [pos[0] + dir.x * 6.5, this.navConfig.eyeHeight, pos[2] + dir.z * 6.5],
        pos
      );
      return;
    }
    const target = new THREE.Vector3(pos[0], pos[1], pos[2]);
    const dir = new THREE.Vector3(
      pos[0] >= 0 ? -0.35 : 0.35,
      0.52,
      pos[2] >= 0 ? -1 : 1
    ).normalize();
    this.camTransition.targetLook.copy(target);
    this.camTransition.targetPos.copy(target).addScaledVector(dir, distance);
    this.camTransition.active = true;
  }

  public rotateOrbit90(): void {
    if (this.navConfig.mode === 'first_person') {
      this.fpYaw -= Math.PI / 2;
      this.applyFirstPersonRotation();
      return;
    }
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
    this.camTransition.targetPos.copy(this.controls.target).add(offset);
    this.camTransition.targetLook.copy(this.controls.target);
    this.camTransition.active = true;
  }

  public zoomStep(factor: number): void {
    if (this.navConfig.mode === 'first_person') return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const nextLen = Math.max(4.5, Math.min(195, offset.length() * factor));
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

  // ═══════════════════════════════════════════════════════════════════════════
  // PURGA SEQUENCIAL COM RAIO LASER (1 POR 1: ARTEFATOS -> SUB-AGENTES -> ETAPAS)
  // ═══════════════════════════════════════════════════════════════════════════

  private emitPurgeState(): void {
    this.callbacks.onPurgeStateChange?.({
      active: this.purgePhase !== 'idle',
      phase: this.purgePhase,
      currentTargetLabel: this.purgeActiveTarget?.label || '',
      completedCount: this.purgeCompletedCount,
      totalCount: this.purgeTotalCount,
    });
  }

  private enqueuePurgeTargets(
    targets: Array<{
      key: string;
      kind: 'container' | 'artifact';
      pos: THREE.Vector3;
      label: string;
      accentHex: number;
    }>
  ): void {
    if (targets.length === 0) return;
    // Se uma Forja com Manopla estiver ativa, finaliza-a primeiro para liberar o Orquestrador sem conflito
    if (this.forgePhase !== 'idle') {
      this.skipForgeSequence();
    }
    for (const t of targets) {
      this.purgeQueue.push(t);
    }
    this.purgeTotalCount += targets.length;

    if (this.purgePhase === 'idle') {
      this.purgeCompletedCount = 0;
      this.purgeTotalCount = targets.length;
      this.purgeCurrentPos.copy(this.orchestratorRobot.root.position);
      this.purgeCurrentYaw = Math.PI;
      this.purgePhase = this.purgeWeaponEquipped ? 'walking_to_target' : 'walking_to_arsenal';
      this.purgeTimer = 0;
    }
    this.emitPurgeState();
  }

  public triggerFullJobPurgeSequence(onComplete: () => void): void {
    this.purgeOnComplete = onComplete;
    const batch: Array<{
      key: string;
      kind: 'container' | 'artifact';
      pos: THREE.Vector3;
      label: string;
      accentHex: number;
    }> = [];

    // 1. Artefatos Data Center primeiro
    for (const [id, art] of this.artifactOctagons.entries()) {
      const pos = art.root.position.clone();
      this.doomedArtifacts.set(id, { handle: art, pos, label: id, accentHex: 0x10b981 });
      batch.push({ key: id, kind: 'artifact', pos, label: 'Artefato Data Center', accentHex: 0x10b981 });
    }
    this.artifactOctagons.clear();

    // 2. Sub-agentes em seguida
    for (const [id, entry] of this.detailedContainers.entries()) {
      if (entry.handle.spec.nodeTier === 'specialist_agent') {
        const pos = entry.handle.root.position.clone();
        const accentHex = STATUS_VISUAL_HEX[entry.handle.spec.status] || 0x38bdf8;
        this.doomedContainers.set(id, {
          handle: entry.handle,
          pos,
          label: entry.handle.spec.title,
          accentHex,
        });
        batch.push({ key: id, kind: 'container', pos, label: entry.handle.spec.title, accentHex });
        this.detailedContainers.delete(id);
      }
    }

    // 3. Etapas principais por último (limitado aos primeiros 4 se houver muitos, para ritmo cinematográfico fluido)
    let stageAdded = 0;
    for (const [id, entry] of this.detailedContainers.entries()) {
      if (stageAdded >= 4 && batch.length >= 6) break;
      const pos = entry.handle.root.position.clone();
      const accentHex = STATUS_VISUAL_HEX[entry.handle.spec.status] || 0xf5b800;
      this.doomedContainers.set(id, {
        handle: entry.handle,
        pos,
        label: entry.handle.spec.title,
        accentHex,
      });
      batch.push({ key: id, kind: 'container', pos, label: entry.handle.spec.title, accentHex });
      this.detailedContainers.delete(id);
      stageAdded += 1;
    }

    if (batch.length === 0) {
      onComplete();
      this.purgeOnComplete = null;
      return;
    }
    this.enqueuePurgeTargets(batch);
  }

  public skipPurgeSequence(): void {
    this.laserBeam.hide();
    for (const c of this.doomedContainers.values()) {
      this.containersRoot.remove(c.handle.root);
      c.handle.dispose();
    }
    this.doomedContainers.clear();
    for (const a of this.doomedArtifacts.values()) {
      this.artifactsRoot.remove(a.handle.root);
      a.handle.dispose();
    }
    this.doomedArtifacts.clear();
    this.purgeQueue.length = 0;
    this.purgeActiveTarget = null;

    if (this.purgeWeaponEquipped) {
      this.orchestratorRobot.detachWeapon();
      this.orchestratorArsenal?.rackRifleVisible(true);
      this.purgeWeaponEquipped = false;
    }
    this.orchestratorRobot.setMissionOverride(null);
    this.orchestratorRobot.root.position.copy(this.orchestratorHomePos);
    this.orchestratorRobot.root.rotation.y = Math.PI;
    this.purgePhase = 'idle';
    this.emitPurgeState();

    const cb = this.purgeOnComplete;
    this.purgeOnComplete = null;
    cb?.();
    this.resumeQueuedForgeIfNeeded();
  }

  public focusOnOrchestratorMission(): void {
    if (this.navConfig.mode === 'first_person') return;
    const pos = this.orchestratorRobot.root.position;
    const target = this.purgeActiveTarget?.pos || pos;
    const mid = pos.clone().lerp(target, 0.35);
    this.camTransition.targetLook.set(mid.x, 3.2, mid.z);
    this.camTransition.targetPos.set(pos.x + 22, 18, pos.z + 26);
    this.camTransition.active = true;
  }

  private destroyDoomedTarget(target: {
    key: string;
    kind: 'container' | 'artifact';
    pos: THREE.Vector3;
    label: string;
    accentHex: number;
  }): void {
    if (target.kind === 'container') {
      const doomed = this.doomedContainers.get(target.key);
      if (doomed) {
        this.explosionManager.spawnExplosion(doomed.pos, doomed.accentHex, 10.5);
        this.containersRoot.remove(doomed.handle.root);
        doomed.handle.dispose();
        this.doomedContainers.delete(target.key);
      }
    } else {
      const doomed = this.doomedArtifacts.get(target.key);
      if (doomed) {
        this.explosionManager.spawnExplosion(doomed.pos, doomed.accentHex, 7.5);
        this.artifactsRoot.remove(doomed.handle.root);
        doomed.handle.dispose();
        this.doomedArtifacts.delete(target.key);
      }
    }
    this.purgeCompletedCount += 1;
    this.renderer.shadowMap.needsUpdate = true;
    this.emitPurgeState();
  }

  private updateOrchestratorPurgeSequence(delta: number, elapsed: number): boolean {
    if (this.purgePhase === 'idle') return false;

    this.purgeTimer += delta;
    const speedWalk = 26.0; // marcha ágil entre containers no mega pavimento!
    const muzzleOut = new THREE.Vector3();

    const moveToward = (dest: THREE.Vector3, stopDist: number): boolean => {
      const dx = dest.x - this.purgeCurrentPos.x;
      const dz = dest.z - this.purgeCurrentPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= stopDist) return true;
      const step = Math.min(dist - stopDist, speedWalk * delta);
      const ux = dx / dist;
      const uz = dz / dist;
      this.purgeCurrentPos.x += ux * step;
      this.purgeCurrentPos.z += uz * step;
      this.purgeCurrentYaw = Math.atan2(ux, uz);
      this.purgeWalkPhase += delta * 9.5;
      return dist - step <= stopDist + 0.15;
    };

    if (this.purgePhase === 'walking_to_arsenal') {
      const arrived = moveToward(this.arsenalWorldPos, 0.4);
      this.orchestratorRobot.root.position.copy(this.purgeCurrentPos);
      this.orchestratorRobot.root.rotation.y = 0;
      this.orchestratorRobot.setMissionOverride({
        action: 'walk',
        worldYaw: this.purgeCurrentYaw,
        walkPhase: this.purgeWalkPhase,
      });
      if (arrived) {
        this.purgePhase = 'picking_weapon';
        this.purgeTimer = 0;
        this.emitPurgeState();
      }
    } else if (this.purgePhase === 'picking_weapon') {
      const lookArsenalYaw = Math.atan2(10.6 - this.purgeCurrentPos.x, -1.2 - this.purgeCurrentPos.z);
      this.orchestratorRobot.setMissionOverride({
        action: 'pickup',
        worldYaw: lookArsenalYaw,
      });
      if (this.purgeTimer >= 0.42) {
        if (this.orchestratorRifle && !this.purgeWeaponEquipped) {
          this.orchestratorArsenal?.rackRifleVisible(false);
          this.orchestratorRobot.attachWeapon(
            this.orchestratorRifle.root,
            this.orchestratorRifle.muzzlePoint
          );
          this.purgeWeaponEquipped = true;
        }
        this.purgeActiveTarget = this.purgeQueue.shift() || null;
        if (!this.purgeActiveTarget) {
          this.purgePhase = 'returning_to_arsenal';
        } else {
          this.purgePhase = 'walking_to_target';
        }
        this.purgeTimer = 0;
        this.emitPurgeState();
      }
    } else if (this.purgePhase === 'walking_to_target') {
      if (!this.purgeActiveTarget) {
        this.purgeActiveTarget = this.purgeQueue.shift() || null;
      }
      if (!this.purgeActiveTarget) {
        this.purgePhase = 'returning_to_arsenal';
        this.purgeTimer = 0;
        this.emitPurgeState();
        return true;
      }
      // Para a uma distância de tiro limpa (~20m do alvo)
      const arrived = moveToward(this.purgeActiveTarget.pos, 20.0);
      this.orchestratorRobot.root.position.copy(this.purgeCurrentPos);
      this.orchestratorRobot.root.rotation.y = 0;
      this.orchestratorRobot.setMissionOverride({
        action: 'walk',
        worldYaw: this.purgeCurrentYaw,
        walkPhase: this.purgeWalkPhase,
      });
      if (arrived) {
        this.purgePhase = 'aiming';
        this.purgeTimer = 0;
        this.emitPurgeState();
      }
    } else if (this.purgePhase === 'aiming') {
      const tPos = this.purgeActiveTarget!.pos;
      const aimYaw = Math.atan2(tPos.x - this.purgeCurrentPos.x, tPos.z - this.purgeCurrentPos.z);
      this.orchestratorRobot.setMissionOverride({
        action: 'aim',
        worldYaw: aimYaw,
        aimPitch: 0.04,
      });
      this.orchestratorRobot.update(delta, elapsed, aimYaw, true, null);
      this.orchestratorRobot.getWeaponMuzzleWorldPos(muzzleOut);
      this.laserBeam.setCharging(muzzleOut, Math.min(1, this.purgeTimer / 0.38));

      if (this.purgeTimer >= 0.4) {
        this.purgePhase = 'firing';
        this.purgeTimer = 0;
        this.emitPurgeState();
      }
      return true;
    } else if (this.purgePhase === 'firing') {
      const target = this.purgeActiveTarget!;
      const aimYaw = Math.atan2(target.pos.x - this.purgeCurrentPos.x, target.pos.z - this.purgeCurrentPos.z);
      const recoil = Math.sin(this.purgeTimer * 36) * 0.45 + 0.35;
      this.orchestratorRobot.setMissionOverride({
        action: 'fire',
        worldYaw: aimYaw,
        recoil,
        aimPitch: 0.04,
      });
      this.orchestratorRobot.update(delta, elapsed, aimYaw, true, null);
      this.orchestratorRobot.getWeaponMuzzleWorldPos(muzzleOut);

      const impact = new THREE.Vector3(target.pos.x, target.pos.y + 3.2, target.pos.z);
      this.laserBeam.setFiring(muzzleOut, impact, elapsed);

      // Tremor no container condenado sob o Raio Laser!
      const doomedC = this.doomedContainers.get(target.key);
      if (doomedC) {
        doomedC.handle.root.position.set(
          target.pos.x + (Math.random() - 0.5) * 0.45,
          target.pos.y,
          target.pos.z + (Math.random() - 0.5) * 0.45
        );
      }
      const doomedA = this.doomedArtifacts.get(target.key);
      if (doomedA) {
        doomedA.handle.root.position.set(
          target.pos.x + (Math.random() - 0.5) * 0.35,
          target.pos.y,
          target.pos.z + (Math.random() - 0.5) * 0.35
        );
      }

      if (this.purgeTimer >= 0.72) {
        this.laserBeam.hide();
        this.destroyDoomedTarget(target);
        this.purgeActiveTarget = this.purgeQueue.shift() || null;
        this.purgePhase = this.purgeActiveTarget ? 'walking_to_target' : 'returning_to_arsenal';
        this.purgeTimer = 0;
        this.emitPurgeState();
      }
      return true;
    } else if (this.purgePhase === 'returning_to_arsenal') {
      const arrived = moveToward(this.arsenalWorldPos, 0.4);
      this.orchestratorRobot.root.position.copy(this.purgeCurrentPos);
      this.orchestratorRobot.root.rotation.y = 0;
      this.orchestratorRobot.setMissionOverride({
        action: 'walk',
        worldYaw: this.purgeCurrentYaw,
        walkPhase: this.purgeWalkPhase,
      });
      if (arrived) {
        this.purgePhase = 'storing_weapon';
        this.purgeTimer = 0;
        this.emitPurgeState();
      }
    } else if (this.purgePhase === 'storing_weapon') {
      const lookArsenalYaw = Math.atan2(10.6 - this.purgeCurrentPos.x, -1.2 - this.purgeCurrentPos.z);
      this.orchestratorRobot.setMissionOverride({
        action: 'pickup',
        worldYaw: lookArsenalYaw,
      });
      if (this.purgeTimer >= 0.36) {
        if (this.purgeWeaponEquipped) {
          this.orchestratorRobot.detachWeapon();
          this.orchestratorArsenal?.rackRifleVisible(true);
          this.purgeWeaponEquipped = false;
        }
        this.purgePhase = 'returning_to_post';
        this.purgeTimer = 0;
        this.emitPurgeState();
      }
    } else if (this.purgePhase === 'returning_to_post') {
      const arrived = moveToward(this.orchestratorHomePos, 0.2);
      this.orchestratorRobot.root.position.copy(this.purgeCurrentPos);
      this.orchestratorRobot.root.rotation.y = 0;
      this.orchestratorRobot.setMissionOverride({
        action: 'walk',
        worldYaw: this.purgeCurrentYaw,
        walkPhase: this.purgeWalkPhase,
      });
      if (arrived) {
        this.orchestratorRobot.setMissionOverride(null);
        this.orchestratorRobot.root.position.copy(this.orchestratorHomePos);
        this.orchestratorRobot.root.rotation.y = Math.PI;
        this.purgePhase = 'idle';
        this.purgeTimer = 0;
        this.emitPurgeState();

        const cb = this.purgeOnComplete;
        this.purgeOnComplete = null;
        cb?.();
        this.resumeQueuedForgeIfNeeded();
      }
    }

    this.orchestratorRobot.update(delta, elapsed, this.purgeCurrentYaw, true, null);
    return true;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MANOPLA DO ARQUITETO (ESTILO MANOPLA DO THANOS): CONSTRUÇÃO & REORGANIZAÇÃO
  // ═══════════════════════════════════════════════════════════════════════════

  private emitForgeState(): void {
    this.callbacks.onForgeStateChange?.({
      active: this.forgePhase !== 'idle',
      phase: this.forgePhase,
      spawnedCount: this.forgeSpawns.length,
      movedCount: this.forgeRelocations.length,
    });
  }

  private startOrExtendForgeSequence(
    spawns: Array<{ key: string; root: THREE.Group; targetPos: THREE.Vector3; delay: number }>,
    relocations: Array<{
      key: string;
      root: THREE.Group;
      fromPos: THREE.Vector3;
      toPos: THREE.Vector3;
      fromRotY: number;
      toRotY: number;
      collisionBox?: ContainerCollisionBox;
    }>
  ): void {
    for (const s of spawns) {
      this.forgeSpawns = this.forgeSpawns.filter((x) => x.key !== s.key);
      this.forgeSpawns.push(s);
    }
    for (const r of relocations) {
      this.forgeRelocations = this.forgeRelocations.filter((x) => x.key !== r.key);
      this.forgeRelocations.push(r);
    }

    // Distribui o atraso cascata de materialização (0.16 .. 0.46)
    const count = Math.max(1, this.forgeSpawns.length);
    for (let i = 0; i < this.forgeSpawns.length; i++) {
      this.forgeSpawns[i].delay = 0.16 + (i / count) * 0.30;
    }

    if (this.purgePhase !== 'idle') {
      this.forgeQueuedAfterPurge = true;
      return;
    }

    if (this.forgePhase === 'idle') {
      this.forgeCurrentPos.copy(this.orchestratorRobot.root.position);
      this.forgeCurrentYaw = Math.PI;
      this.forgePhase = this.forgeGauntletEquipped ? 'walking_to_center' : 'walking_to_arsenal';
      this.forgeTimer = 0;
    } else if (
      this.forgePhase === 'returning_to_arsenal' ||
      this.forgePhase === 'storing_gauntlet' ||
      this.forgePhase === 'returning_to_post'
    ) {
      // Se novos containers surgirem enquanto o Orquestrador guardava a Manopla, volta direto para o cast!
      this.forgePhase = this.forgeGauntletEquipped ? 'walking_to_center' : 'walking_to_arsenal';
      this.forgeTimer = 0;
    }

    this.emitForgeState();
  }

  private resumeQueuedForgeIfNeeded(): void {
    if (!this.forgeQueuedAfterPurge) return;
    this.forgeQueuedAfterPurge = false;
    if (this.forgeSpawns.length === 0 && this.forgeRelocations.length === 0) {
      if (this.forgePendingSynapses) {
        this.rebuildSynapseNetwork(this.forgePendingSynapses);
        this.forgePendingSynapses = null;
      }
      return;
    }
    this.forgeCurrentPos.copy(this.orchestratorRobot.root.position);
    this.forgeCurrentYaw = Math.PI;
    this.forgePhase = this.forgeGauntletEquipped ? 'walking_to_center' : 'walking_to_arsenal';
    this.forgeTimer = 0;
    this.emitForgeState();
  }

  private finalizeForgeGeometry(): void {
    for (const s of this.forgeSpawns) {
      s.root.visible = true;
      s.root.scale.setScalar(1.0);
      s.root.position.copy(s.targetPos);
    }
    this.forgeSpawns = [];

    for (const r of this.forgeRelocations) {
      r.root.position.copy(r.toPos);
      r.root.rotation.y = r.toRotY;
      if (r.collisionBox) {
        r.collisionBox.centerX = r.toPos.x;
        r.collisionBox.centerZ = r.toPos.z;
        r.collisionBox.rotationY = r.toRotY;
      }
    }
    this.forgeRelocations = [];

    if (this.forgePendingSynapses) {
      this.rebuildSynapseNetwork(this.forgePendingSynapses);
      this.forgePendingSynapses = null;
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  public focusOnOrchestratorForge(): void {
    if (this.navConfig.mode === 'first_person') return;
    const pos = this.orchestratorRobot.root.position;
    this.camTransition.targetLook.set(pos.x, 3.6, pos.z);
    this.camTransition.targetPos.set(pos.x + 12, 8.8, pos.z + 20);
    this.camTransition.active = true;
  }

  public skipForgeSequence(): void {
    this.gauntletEffect.hide();
    this.finalizeForgeGeometry();
    this.forgeQueuedAfterPurge = false;

    if (this.forgeGauntletEquipped) {
      this.orchestratorRobot.detachGauntlet();
      this.orchestratorArsenal?.rackGauntletVisible(true);
      this.forgeGauntletEquipped = false;
    }
    this.orchestratorRobot.setMissionOverride(null);
    this.orchestratorRobot.root.position.copy(this.orchestratorHomePos);
    this.orchestratorRobot.root.rotation.y = Math.PI;
    this.forgePhase = 'idle';
    this.forgeTimer = 0;
    this.emitForgeState();
  }

  /**
   * Aciona manualmente a animação da Manopla do Arquiteto (via menu de contexto no Orquestrador),
   * fazendo um pulso mágico + levitação elegante nos sub-containers e artefatos presentes!
   */
  public triggerDemoForgeCast(): void {
    if (this.purgePhase !== 'idle' || this.forgePhase !== 'idle') return;

    const demoSpawns: Array<{ key: string; root: THREE.Group; targetPos: THREE.Vector3; delay: number }> = [];
    const demoRelocations: Array<{
      key: string;
      root: THREE.Group;
      fromPos: THREE.Vector3;
      toPos: THREE.Vector3;
      fromRotY: number;
      toRotY: number;
      collisionBox?: ContainerCollisionBox;
    }> = [];

    // Escolhe até 4 sub-containers ou artefatos existentes para dar um efeito real de forja/reorganização
    for (const [id, entry] of this.detailedContainers.entries()) {
      if (entry.handle.spec.nodeTier === 'specialist_agent' && demoSpawns.length < 4) {
        const pos = entry.handle.root.position.clone();
        entry.handle.root.visible = false;
        entry.handle.root.scale.setScalar(0.01);
        demoSpawns.push({ key: id, root: entry.handle.root, targetPos: pos, delay: 0 });
      } else if (demoRelocations.length < 6) {
        const pos = entry.handle.root.position.clone();
        demoRelocations.push({
          key: id,
          root: entry.handle.root,
          fromPos: pos.clone(),
          toPos: pos.clone(),
          fromRotY: entry.handle.root.rotation.y,
          toRotY: entry.handle.root.rotation.y,
          collisionBox: entry.handle.collisionBox,
        });
      }
    }

    for (const [id, art] of this.artifactOctagons.entries()) {
      if (demoSpawns.length < 6) {
        const pos = art.root.position.clone();
        art.root.visible = false;
        art.root.scale.setScalar(0.01);
        demoSpawns.push({ key: id, root: art.root, targetPos: pos, delay: 0 });
      }
    }

    this.startOrExtendForgeSequence(demoSpawns, demoRelocations);
    // Mesmo sem sub-containers extras, executa o ritual completo da Manopla (Arsenal -> Centro -> Raio Cósmico -> Devolve)
    if (this.forgePhase === 'idle') {
      this.forgeCurrentPos.copy(this.orchestratorRobot.root.position);
      this.forgeCurrentYaw = Math.PI;
      this.forgePhase = 'walking_to_arsenal';
      this.forgeTimer = 0;
      this.emitForgeState();
    }
  }

  private updateOrchestratorForgeSequence(delta: number, elapsed: number): boolean {
    if (this.forgePhase === 'idle') return false;

    this.forgeTimer += delta;
    const speedWalk = 17.5;
    const emitterOut = new THREE.Vector3();

    const moveToward = (dest: THREE.Vector3, stopDist: number): boolean => {
      const dx = dest.x - this.forgeCurrentPos.x;
      const dz = dest.z - this.forgeCurrentPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= stopDist) return true;
      const step = Math.min(dist - stopDist, speedWalk * delta);
      const ux = dx / dist;
      const uz = dz / dist;
      this.forgeCurrentPos.x += ux * step;
      this.forgeCurrentPos.z += uz * step;
      this.forgeCurrentYaw = Math.atan2(ux, uz);
      this.forgeWalkPhase += delta * 9.0;
      return dist - step <= stopDist + 0.12;
    };

    if (this.forgePhase === 'walking_to_arsenal') {
      const arrived = moveToward(this.arsenalWorldPos, 0.35);
      this.orchestratorRobot.root.position.copy(this.forgeCurrentPos);
      this.orchestratorRobot.root.rotation.y = 0;
      this.orchestratorRobot.setMissionOverride({
        action: 'walk',
        worldYaw: this.forgeCurrentYaw,
        walkPhase: this.forgeWalkPhase,
      });
      if (arrived) {
        this.forgePhase = 'equipping_gauntlet';
        this.forgeTimer = 0;
        this.emitForgeState();
      }
    } else if (this.forgePhase === 'equipping_gauntlet') {
      const lookArsenalYaw = Math.atan2(
        10.6 - this.forgeCurrentPos.x,
        -1.2 - this.forgeCurrentPos.z
      );
      this.orchestratorRobot.setMissionOverride({
        action: 'pickup',
        worldYaw: lookArsenalYaw,
      });
      if (this.forgeTimer >= 0.24 && !this.forgeGauntletEquipped && this.orchestratorGauntlet) {
        this.orchestratorArsenal?.rackGauntletVisible(false);
        this.orchestratorRobot.attachGauntlet(
          this.orchestratorGauntlet.root,
          this.orchestratorGauntlet.emitterPoint
        );
        this.forgeGauntletEquipped = true;
      }
      if (this.forgeTimer >= 0.52) {
        this.forgePhase = 'walking_to_center';
        this.forgeTimer = 0;
        this.emitForgeState();
      }
    } else if (this.forgePhase === 'walking_to_center') {
      const arrived = moveToward(this.orchestratorCastCenter, 0.25);
      this.orchestratorRobot.root.position.copy(this.forgeCurrentPos);
      this.orchestratorRobot.root.rotation.y = 0;
      this.orchestratorRobot.setMissionOverride({
        action: 'walk',
        worldYaw: this.forgeCurrentYaw,
        walkPhase: this.forgeWalkPhase,
      });
      if (arrived) {
        this.forgePhase = 'casting_magic';
        this.forgeTimer = 0;
        this.emitForgeState();
      }
    } else if (this.forgePhase === 'casting_magic') {
      const castDuration = 2.45;
      const p = Math.min(1, this.forgeTimer / castDuration);

      // Pose épica: Orquestrador vira de frente (Sul, yaw=0) e ergue a Manopla para o céu!
      this.orchestratorRobot.root.position.copy(this.orchestratorCastCenter);
      this.orchestratorRobot.root.rotation.y = 0;
      this.orchestratorRobot.setMissionOverride({
        action: 'gauntlet_raise',
        worldYaw: 0,
      });
      this.orchestratorRobot.update(delta, elapsed, 0, true, null);
      this.orchestratorRobot.getGauntletEmitterWorldPos(emitterOut);

      // Pilares mágicos nos pontos de materialização e destino dos containers
      const spawnPts: THREE.Vector3[] = [];
      for (const s of this.forgeSpawns) spawnPts.push(s.targetPos);
      for (const r of this.forgeRelocations) {
        if (spawnPts.length < 24) spawnPts.push(r.toPos);
      }

      this.gauntletEffect.setCasting(emitterOut, p, elapsed, spawnPts);

      // 1. Reorganização suave: levita e desliza containers existentes até as novas coordenadas
      const rp = THREE.MathUtils.clamp((p - 0.1) / 0.76, 0, 1);
      const ease = rp < 0.5 ? 4 * rp * rp * rp : 1 - Math.pow(-2 * rp + 2, 3) / 2;
      const liftY = Math.sin(rp * Math.PI) * 2.4;
      for (const r of this.forgeRelocations) {
        r.root.position.lerpVectors(r.fromPos, r.toPos, ease);
        r.root.position.y = THREE.MathUtils.lerp(r.fromPos.y, r.toPos.y, ease) + liftY;
        const rotDiff = Math.atan2(
          Math.sin(r.toRotY - r.fromRotY),
          Math.cos(r.toRotY - r.fromRotY)
        );
        r.root.rotation.y = r.fromRotY + rotDiff * ease;
      }

      // 2. Materialização em cascata de novos sub-containers e artefatos dentro dos pilares de luz
      for (const s of this.forgeSpawns) {
        const sp = THREE.MathUtils.clamp((p - s.delay) / 0.42, 0, 1);
        if (sp > 0) {
          s.root.visible = true;
          const smooth = sp * sp * (3 - 2 * sp);
          const overshoot =
            smooth < 0.8
              ? (smooth / 0.8) * 1.06
              : 1.06 - ((smooth - 0.8) / 0.2) * 0.06;
          s.root.scale.setScalar(THREE.MathUtils.clamp(0.02 + overshoot * 0.98, 0.02, 1.08));
          s.root.position.set(
            s.targetPos.x,
            s.targetPos.y + (1 - sp) * (1 - sp) * 2.2,
            s.targetPos.z
          );
        }
      }

      if (this.forgeTimer >= castDuration) {
        this.gauntletEffect.hide();
        this.finalizeForgeGeometry();
        this.forgePhase = 'returning_to_arsenal';
        this.forgeTimer = 0;
        this.emitForgeState();
      }
      return true;
    } else if (this.forgePhase === 'returning_to_arsenal') {
      const arrived = moveToward(this.arsenalWorldPos, 0.35);
      this.orchestratorRobot.root.position.copy(this.forgeCurrentPos);
      this.orchestratorRobot.root.rotation.y = 0;
      this.orchestratorRobot.setMissionOverride({
        action: 'walk',
        worldYaw: this.forgeCurrentYaw,
        walkPhase: this.forgeWalkPhase,
      });
      if (arrived) {
        this.forgePhase = 'storing_gauntlet';
        this.forgeTimer = 0;
        this.emitForgeState();
      }
    } else if (this.forgePhase === 'storing_gauntlet') {
      const lookArsenalYaw = Math.atan2(
        10.6 - this.forgeCurrentPos.x,
        -1.2 - this.forgeCurrentPos.z
      );
      this.orchestratorRobot.setMissionOverride({
        action: 'pickup',
        worldYaw: lookArsenalYaw,
      });
      if (this.forgeTimer >= 0.2 && this.forgeGauntletEquipped) {
        this.orchestratorRobot.detachGauntlet();
        this.orchestratorArsenal?.rackGauntletVisible(true);
        this.forgeGauntletEquipped = false;
      }
      if (this.forgeTimer >= 0.42) {
        this.forgePhase = 'returning_to_post';
        this.forgeTimer = 0;
        this.emitForgeState();
      }
    } else if (this.forgePhase === 'returning_to_post') {
      const arrived = moveToward(this.orchestratorHomePos, 0.2);
      this.orchestratorRobot.root.position.copy(this.forgeCurrentPos);
      this.orchestratorRobot.root.rotation.y = 0;
      this.orchestratorRobot.setMissionOverride({
        action: 'walk',
        worldYaw: this.forgeCurrentYaw,
        walkPhase: this.forgeWalkPhase,
      });
      if (arrived) {
        this.orchestratorRobot.setMissionOverride(null);
        this.orchestratorRobot.root.position.copy(this.orchestratorHomePos);
        this.orchestratorRobot.root.rotation.y = Math.PI;
        this.forgePhase = 'idle';
        this.forgeTimer = 0;
        this.emitForgeState();
      }
    }

    this.orchestratorRobot.update(delta, elapsed, this.forgeCurrentYaw, true, null);
    return true;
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
    this.camTransition.active = false;
    this.isDraggingPointer = true;
    this.pointerDownPos = { x: e.clientX, y: e.clientY, button: e.button };
    this.lastPointerPos = { x: e.clientX, y: e.clientY };
    if (this.navConfig.mode === 'orbital') {
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.navConfig.mode === 'first_person') {
      const sens = 0.0024 * this.navConfig.lookSensitivity;
      if (this.isPointerLocked) {
        this.fpYaw -= e.movementX * sens;
        this.fpPitch = THREE.MathUtils.clamp(
          this.fpPitch - e.movementY * sens,
          -1.42,
          1.42
        );
        this.applyFirstPersonRotation();
        return;
      }
      if (this.isDraggingPointer && (e.buttons & 1) === 1) {
        const dx = e.clientX - this.lastPointerPos.x;
        const dy = e.clientY - this.lastPointerPos.y;
        this.lastPointerPos = { x: e.clientX, y: e.clientY };
        this.fpYaw -= dx * sens * 1.35;
        this.fpPitch = THREE.MathUtils.clamp(
          this.fpPitch - dy * sens * 1.35,
          -1.42,
          1.42
        );
        this.applyFirstPersonRotation();
        return;
      }
    }

    if (this.isDraggingPointer) return;
    const nowMs = performance.now();
    if (nowMs - this.lastHoverRaycastMs < 55) return;
    this.lastHoverRaycastMs = nowMs;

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
      this.renderer.domElement.style.cursor =
        this.navConfig.mode === 'first_person' ? 'crosshair' : 'grab';
      this.callbacks.onHover?.(null);
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.isDraggingPointer) return;
    this.isDraggingPointer = false;
    if (this.navConfig.mode === 'orbital') {
      this.renderer.domElement.style.cursor = 'grab';
    }

    if (this.isPointerLocked && e.button === 0) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      const meta = this.pickAtClientPoint(
        rect.left + rect.width / 2,
        rect.top + rect.height / 2
      );
      if (meta) this.callbacks.onSelect(meta);
      return;
    }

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

  private handleContextMenu(e: MouseEvent): void {
    e.preventDefault();
    if (this.isPointerLocked) {
      this.exitFpsPointerLock();
    }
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
    this.orchestratorMasterConsole?.update(elapsed);
    this.explosionManager.update(delta);
    // Sem teto na Base 3D de trabalho específico (para ver de longe); teto ativo no Virtual e no Universo do Edifício em Lote!
    this.spaceEnv.setOverheadVisible(this.isSkyscraperMode || this.navConfig.mode === 'first_person');
    this.spaceEnv.update(elapsed);

    // Passa a posição da câmera em ambos os modos: permite interação de 4ª parede ao caminhar (Virtual) ou dar zoom próximo (Base 3D)
    const playerPos = this.camera.position;
    const inPurge = this.updateOrchestratorPurgeSequence(delta, elapsed);
    const inForge = !inPurge && this.updateOrchestratorForgeSequence(delta, elapsed);
    if (!inPurge && !inForge) {
      this.orchestratorRobot.update(
        delta,
        elapsed,
        this.activeTargetYaw,
        this.isCityRunning,
        playerPos
      );
      this.plazaRingMat.color.setHex(0xf5b800);
      this.plazaRingMat.emissive.setHex(0xf5b800);
    } else if (inPurge) {
      this.plazaRingMat.color.setHex(0xff3b30);
      this.plazaRingMat.emissive.setHex(0xff3b30);
    } else if (this.forgePhase === 'casting_magic') {
      const hex = Math.sin(elapsed * 9) > 0 ? 0xc084fc : 0xf5b800;
      this.plazaRingMat.color.setHex(hex);
      this.plazaRingMat.emissive.setHex(hex);
    } else {
      this.plazaRingMat.color.setHex(0xf5b800);
      this.plazaRingMat.emissive.setHex(0xf5b800);
    }

    // Anima pulsos de energia viajando pelas conexões sinápticas retilíneas
    for (const p of this.synapsePulses) {
      const t = (elapsed * p.speed + p.offset) % 1;
      p.mesh.position.lerpVectors(p.from, p.to, t);
      p.mesh.position.y = 0.16;
    }

    let idx = 0;
    for (const entry of this.detailedContainers.values()) {
      entry.handle.update(delta, elapsed, idx * 0.77, playerPos);
      idx += 1;
    }

    let artIdx = 0;
    for (const art of this.artifactOctagons.values()) {
      art.update(elapsed, artIdx * 0.85);
      artIdx += 1;
    }

    if (this.navConfig.mode === 'first_person') {
      this.updateFirstPersonMovement(delta);
    } else {
      if (this.camTransition.active) {
        const alpha = 1 - Math.exp(-delta * 6.0);
        this.camera.position.lerp(this.camTransition.targetPos, alpha);
        this.controls.target.lerp(this.camTransition.targetLook, alpha);
        if (
          this.camera.position.distanceTo(this.camTransition.targetPos) < 0.15 &&
          this.controls.target.distanceTo(this.camTransition.targetLook) < 0.15
        ) {
          this.camTransition.active = false;
        }
      }
      this.controls.update();

      // Em trabalho específico (sem teto): permite zoom out amplo até 280m de altura no mega pavimento
      if (!this.isSkyscraperMode) {
        const limitX = this.spaceEnv.halfWidth + 32;
        const limitZ = this.spaceEnv.halfDepth + 32;
        this.camera.position.x = THREE.MathUtils.clamp(this.camera.position.x, -limitX, limitX);
        this.camera.position.z = THREE.MathUtils.clamp(this.camera.position.z, -limitZ, limitZ);
        this.camera.position.y = THREE.MathUtils.clamp(this.camera.position.y, 2.0, 280);
        this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x, -this.spaceEnv.halfWidth, this.spaceEnv.halfWidth);
        this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z, -this.spaceEnv.halfDepth, this.spaceEnv.halfDepth);
        this.controls.target.y = THREE.MathUtils.clamp(this.controls.target.y, 0, 120);
      }
    }

    if (this.qualityTier === 'high') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.fpsAccumTime += delta;
    this.fpsFrames += 1;
    if (this.fpsAccumTime >= 1.2) {
      this.lastReportedFps = Math.round(this.fpsFrames / this.fpsAccumTime);
      this.fpsAccumTime = 0;
      this.fpsFrames = 0;

      if (this.lastReportedFps < 15 && elapsed > 6) {
        this.lowFpsStrikes += 1;
        if (this.lowFpsStrikes >= 4) {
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
    this.exitFpsPointerLock();

    this.renderer.domElement.removeEventListener('pointerdown', this.boundOnPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.boundOnPointerMove);
    window.removeEventListener('pointerup', this.boundOnPointerUp);
    this.renderer.domElement.removeEventListener('contextmenu', this.boundOnContextMenu);
    this.renderer.domElement.removeEventListener('wheel', this.boundOnWheel);
    this.renderer.domElement.removeEventListener('pointerleave', this.boundOnPointerLeave);
    window.removeEventListener('keydown', this.boundOnKeyDown);
    window.removeEventListener('keyup', this.boundOnKeyUp);
    document.removeEventListener('pointerlockchange', this.boundOnPointerLockChange);
    window.removeEventListener('blur', this.boundOnWindowBlur);

    for (const entry of this.detailedContainers.values()) {
      entry.handle.dispose();
    }
    this.detailedContainers.clear();

    for (const art of this.artifactOctagons.values()) {
      art.dispose();
    }
    this.artifactOctagons.clear();

    for (const c of this.doomedContainers.values()) c.handle.dispose();
    this.doomedContainers.clear();
    for (const a of this.doomedArtifacts.values()) a.handle.dispose();
    this.doomedArtifacts.clear();

    this.orchestratorMasterConsole?.dispose();
    this.orchestratorArsenal?.dispose();
    this.orchestratorRifle?.dispose();
    this.orchestratorGauntlet?.dispose();
    this.gauntletEffect.dispose();
    this.laserBeam.dispose();
    this.explosionManager.dispose();

    for (const d of this.synapseDisposables) d.dispose();
    this.synapseDisposables.length = 0;

    if (this.instancedBatchStack) {
      this.instancedBatchStack.dispose();
      this.instancedBatchStack = null;
    }

    this.spaceEnv.dispose();
    this.officePropsPool.dispose();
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
