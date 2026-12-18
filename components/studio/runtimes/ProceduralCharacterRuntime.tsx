'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { VRM } from '@pixiv/three-vrm';
import {
  buildCharacter3DRig,
  matchGltfClipForAction,
  renderCharacter2DSvg,
  type CharacterActionKind,
  type CharacterBlueprint,
} from '@/lib/procedural-world/characters';
import {
  applyStyleProfileToObject3D,
  configureCinematicRenderer,
  createStudioShadowFloor,
  resolveThreeStyleProfile,
  setupStudioEnvironment,
} from '@/lib/procedural-world/pbr-engine';
import type { VisualStyleRecord } from '@/lib/visual-styles';

interface ProceduralCharacterRuntimeProps {
  blueprint: CharacterBlueprint;
  action?: CharacterActionKind;
  isSpeaking?: boolean;
  targetPoint?: { x: number; y: number };
  /**
   * Tema & Estilo Visual (27 Estilos): aplica shader 3D (PBR/Toon/Clay/Neon/Retrô)
   * e filtro de acabamento SEM sobrescrever as cores próprias do personagem (Regra v7.0).
   */
  activeStyle?: VisualStyleRecord | null;
  mode: 'loop' | 'controlled';
  currentTimeSec?: number;
  standaloneStage?: boolean;
  onClipsDetected?: (clipNames: string[]) => void;
  className?: string;
}

const DEFAULT_STUDIO_HDRI =
  'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/poly_haven_studio_1k.hdr';

export default function ProceduralCharacterRuntime({
  blueprint,
  action,
  isSpeaking = false,
  targetPoint,
  activeStyle = null,
  mode,
  currentTimeSec = 0,
  standaloneStage = false,
  onClipsDetected,
  className = '',
}: ProceduralCharacterRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglHostRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0);
  const [loading3d, setLoading3d] = useState(false);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rigRef = useRef<ReturnType<typeof buildCharacter3DRig> | null>(null);
  const gltfGroupRef = useRef<THREE.Group | null>(null);
  const gltfClipsRef = useRef<THREE.AnimationClip[]>([]);
  const activeClipNameRef = useRef<string>('');
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const vrmRef = useRef<VRM | null>(null);
  const prevTimeRef = useRef<number>(0);

  const renderMode = blueprint.renderMode ?? '2d-vector-rig';
  const effectiveAction = action ?? blueprint.defaultAction ?? 'idle-breathe';
  const effectiveSpeaking = isSpeaking || effectiveAction === 'talk-gesture';
  const isWebGl =
    renderMode === '3d-procedural-rig' ||
    renderMode === '3d-avatar-gltf' ||
    renderMode === '3d-vrm-avatar';
  const isStatic = blueprint.motionBehavior === 'static';

  const styleProfile = useMemo(() => resolveThreeStyleProfile(activeStyle), [activeStyle]);

  useEffect(() => {
    if (mode === 'controlled') {
      setInView(true);
      return;
    }
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin: '120px 0px' }
    );
    obs.observe(node);
    return () => obs.disconnect();
  }, [mode]);

  useEffect(() => {
    if (mode !== 'loop' || !inView || isStatic) return;
    let rafId = 0;
    let startTs = 0;
    const tick = (now: number) => {
      if (!startTs) startTs = now;
      setLoopTime((now - startTs) / 1000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, inView, isStatic]);

  const activeTime = isStatic ? 0 : mode === 'controlled' ? currentTimeSec : loopTime;

  // Setup WebGL Three.js Cinematográfico v7.0 para 3d-procedural-rig, 3d-avatar-gltf e 3d-vrm-avatar
  useEffect(() => {
    if (!isWebGl || !inView) return;
    const host = webglHostRef.current;
    if (!host) return;

    const width = Math.max(160, host.clientWidth || 240);
    const height = Math.max(200, host.clientHeight || 300);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 1.18, 3.45);
    camera.lookAt(0, 1.0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    configureCinematicRenderer(renderer, styleProfile.exposure, styleProfile.pixelRatioCap);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.innerHTML = '';
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // IBL Estúdio (RoomEnvironment instantâneo + HDRI 360° Poly Haven CC0)
    const cleanupEnv = setupStudioEnvironment(renderer, scene, {
      hdriUrl: blueprint.hdriUrl || DEFAULT_STUDIO_HDRI,
      asBackground: false,
      environmentIntensity: 1.1,
      onLoaded: () => {
        if (rendererRef.current && sceneRef.current && cameraRef.current) {
          rendererRef.current.render(sceneRef.current, cameraRef.current);
        }
      },
    });

    // Iluminação cinematográfica 3 pontos com sombras suaves (PCFSoftShadowMap)
    scene.add(new THREE.HemisphereLight(0xf4f4f5, 0x18181b, 0.45));
    const key = new THREE.DirectionalLight(0xffffff, 1.55);
    key.position.set(2.8, 5.2, 4.2);
    key.castShadow = true;
    key.shadow.mapSize.width = 512;
    key.shadow.mapSize.height = 512;
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 14;
    key.shadow.camera.left = -2.2;
    key.shadow.camera.right = 2.2;
    key.shadow.camera.top = 2.8;
    key.shadow.camera.bottom = -0.5;
    key.shadow.bias = -0.0005;

    const rim = new THREE.DirectionalLight(0xe4e4e7, 0.85);
    rim.position.set(-3.2, 3.6, -4.0);
    scene.add(key, rim);

    // Chão invisível receptor de sombra suave
    const shadowFloor = createStudioShadowFloor(0, 3.4);
    scene.add(shadowFloor);

    // Fallback instantâneo PBR procedural enquanto .glb/.vrm carrega (ou quando renderMode === '3d-procedural-rig')
    const rig = buildCharacter3DRig(blueprint);
    applyStyleProfileToObject3D(rig.root, styleProfile);
    scene.add(rig.root);
    rigRef.current = rig;
    gltfGroupRef.current = null;
    gltfClipsRef.current = [];
    activeClipNameRef.current = '';
    mixerRef.current = null;
    vrmRef.current = null;
    prevTimeRef.current = 0;

    let cancelled = false;
    const hasExternalModel =
      (renderMode === '3d-avatar-gltf' || renderMode === '3d-vrm-avatar') &&
      Boolean(blueprint.model3dUrl?.trim());

    if (hasExternalModel) {
      setLoading3d(true);
      const modelUrl = blueprint.model3dUrl!.trim();

      if (renderMode === '3d-vrm-avatar') {
        Promise.all([
          import('three/examples/jsm/loaders/GLTFLoader.js'),
          import('@pixiv/three-vrm'),
        ])
          .then(([{ GLTFLoader }, { VRMLoaderPlugin, VRMUtils }]) => {
            if (cancelled) return;
            const loader = new GLTFLoader();
            loader.setCrossOrigin('anonymous');
            loader.register((parser) => new VRMLoaderPlugin(parser));
            loader.load(
              modelUrl,
              (gltf) => {
                if (cancelled) return;
                setLoading3d(false);
                const vrm = gltf.userData.vrm as VRM | undefined;
                if (!vrm) return;
                try {
                  VRMUtils.rotateVRM0(vrm);
                } catch {
                  // VRM 1.0 já está orientado corretamente
                }
                scene.remove(rig.root);
                const box = new THREE.Box3().setFromObject(vrm.scene);
                const size = box.getSize(new THREE.Vector3());
                const center = box.getCenter(new THREE.Vector3());
                const scale = 2.05 / Math.max(0.01, size.y);
                vrm.scene.scale.setScalar(scale);
                vrm.scene.position.set(
                  -center.x * scale,
                  -box.min.y * scale,
                  -center.z * scale
                );
                applyStyleProfileToObject3D(vrm.scene, styleProfile);
                const wrap = new THREE.Group();
                wrap.add(vrm.scene);
                scene.add(wrap);
                gltfGroupRef.current = wrap;
                vrmRef.current = vrm;
                onClipsDetected?.(['VRM Humanoid + SpringBones + LipSync']);
                renderer.render(scene, camera);
              },
              undefined,
              () => {
                if (!cancelled) setLoading3d(false);
              }
            );
          })
          .catch(() => {
            if (!cancelled) setLoading3d(false);
          });
      } else {
        import('three/examples/jsm/loaders/GLTFLoader.js')
          .then(({ GLTFLoader }) => {
            if (cancelled) return;
            const loader = new GLTFLoader();
            loader.setCrossOrigin('anonymous');
            loader.load(
              modelUrl,
              (gltf) => {
                if (cancelled) return;
                setLoading3d(false);
                scene.remove(rig.root);

                const box = new THREE.Box3().setFromObject(gltf.scene);
                const size = box.getSize(new THREE.Vector3());
                const center = box.getCenter(new THREE.Vector3());
                const maxDim = Math.max(size.y, size.x * 0.7, 0.01);
                const scale = 2.02 / maxDim;
                gltf.scene.scale.setScalar(scale);
                gltf.scene.position.set(
                  -center.x * scale,
                  -box.min.y * scale,
                  -center.z * scale
                );

                // Aplica apenas shader do Estilo Visual (ZERO tint de marca!)
                applyStyleProfileToObject3D(gltf.scene, styleProfile);

                const wrap = new THREE.Group();
                wrap.add(gltf.scene);
                // Alguns modelos (Fox) olham para +X/+Z lateral; ajusta rotação suave 3/4
                if (modelUrl.toLowerCase().includes('fox.glb')) {
                  wrap.rotation.y = 0.45;
                }
                scene.add(wrap);
                gltfGroupRef.current = wrap;

                const clips = gltf.animations || [];
                gltfClipsRef.current = clips;
                if (clips.length > 0) {
                  onClipsDetected?.(clips.map((c) => c.name));
                  const mixer = new THREE.AnimationMixer(gltf.scene);
                  const chosen = matchGltfClipForAction(clips, effectiveAction) || clips[0];
                  activeClipNameRef.current = chosen.name;
                  mixer.clipAction(chosen).reset().play();
                  mixerRef.current = mixer;
                } else {
                  onClipsDetected?.([]);
                }

                renderer.render(scene, camera);
              },
              undefined,
              () => {
                if (!cancelled) setLoading3d(false);
              }
            );
          })
          .catch(() => {
            if (!cancelled) setLoading3d(false);
          });
      }
    } else {
      setLoading3d(false);
      onClipsDetected?.([]);
    }

    rig.applyPose(0, effectiveAction, effectiveSpeaking, targetPoint);
    renderer.render(scene, camera);

    const onResize = () => {
      if (!host || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(120, host.clientWidth || 240);
      const h = Math.max(160, host.clientHeight || 300);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h, false);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(host);

    return () => {
      cancelled = true;
      ro?.disconnect();
      cleanupEnv();
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      rigRef.current = null;
      gltfGroupRef.current = null;
      gltfClipsRef.current = [];
      activeClipNameRef.current = '';
      mixerRef.current = null;
      vrmRef.current = null;
      host.innerHTML = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isWebGl,
    inView,
    renderMode,
    blueprint.id,
    blueprint.archetype,
    blueprint.primaryColor,
    blueprint.accentColor,
    blueprint.skinColor,
    blueprint.hairColor,
    blueprint.accessory,
    blueprint.motionBehavior,
    blueprint.model3dUrl,
    blueprint.hdriUrl,
    styleProfile,
  ]);

  // Troca de AnimationClip em tempo real sem recarregar o .GLB quando `effectiveAction` muda
  useEffect(() => {
    if (!mixerRef.current || gltfClipsRef.current.length === 0) return;
    const chosen = matchGltfClipForAction(gltfClipsRef.current, effectiveAction);
    if (!chosen || chosen.name === activeClipNameRef.current) return;
    mixerRef.current.stopAllAction();
    activeClipNameRef.current = chosen.name;
    mixerRef.current.clipAction(chosen).reset().play();
  }, [effectiveAction]);

  // Atualiza pose 3D / AnimationMixer / Morph Targets / VRM Expressions no instante activeTime
  useEffect(() => {
    if (!isWebGl || !inView) return;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;

    const dt = Math.min(0.1, Math.max(0.001, Math.abs(activeTime - prevTimeRef.current) || 0.016));
    prevTimeRef.current = activeTime;

    if (vrmRef.current && gltfGroupRef.current) {
      const vrm = vrmRef.current;
      const blinkCycle = activeTime % 3.6;
      const blinkVal = blinkCycle > 3.44 ? Math.sin(((blinkCycle - 3.44) / 0.16) * Math.PI) : 0;
      const mouthVal = effectiveSpeaking
        ? Math.max(0.05, Math.abs(Math.sin(activeTime * 13.5) * 0.7 + Math.sin(activeTime * 21) * 0.3))
        : 0;

      if (vrm.expressionManager) {
        vrm.expressionManager.setValue('blink', blinkVal);
        vrm.expressionManager.setValue('aa', mouthVal);
        vrm.expressionManager.setValue(
          'happy',
          blueprint.expression === 'happy' || blueprint.expression === 'excited' ? 0.8 : 0
        );
        vrm.expressionManager.setValue(
          'angry',
          blueprint.expression === 'serious' ? 0.55 : 0
        );
        vrm.expressionManager.setValue(
          'surprised',
          blueprint.expression === 'surprised' ? 0.8 : 0
        );
      }

      if (!isStatic) {
        gltfGroupRef.current.position.y = Math.sin(activeTime * 2.2) * 0.025;
        gltfGroupRef.current.rotation.y = Math.sin(activeTime * 0.85) * 0.16;
      }
      vrm.update(dt);
    } else if (gltfGroupRef.current) {
      if (mixerRef.current) {
        mixerRef.current.setTime(activeTime);
      } else if (!isStatic) {
        gltfGroupRef.current.rotation.y = Math.sin(activeTime * 0.9) * 0.25;
        gltfGroupRef.current.position.y = Math.sin(activeTime * 2.4) * 0.03;
      }

      // Aplica expressões e pulso de fala em Morph Targets (ex.: RobotExpressive.glb)
      gltfGroupRef.current.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
        const dict = mesh.morphTargetDictionary;
        const inf = mesh.morphTargetInfluences;
        if (typeof dict['Angry'] === 'number') {
          inf[dict['Angry']] = blueprint.expression === 'serious' ? 0.75 : 0;
        }
        if (typeof dict['Surprised'] === 'number') {
          const speakPulse = effectiveSpeaking
            ? Math.abs(Math.sin(activeTime * 10)) * 0.35
            : 0;
          inf[dict['Surprised']] =
            blueprint.expression === 'surprised' || blueprint.expression === 'excited'
              ? Math.max(0.55, speakPulse)
              : speakPulse;
        }
        if (typeof dict['Sad'] === 'number') {
          inf[dict['Sad']] = 0;
        }
      });
    } else if (rigRef.current) {
      rigRef.current.applyPose(activeTime, effectiveAction, effectiveSpeaking, targetPoint);
    }
    renderer.render(scene, camera);
  }, [
    isWebGl,
    inView,
    isStatic,
    activeTime,
    effectiveAction,
    effectiveSpeaking,
    targetPoint,
    blueprint.expression,
  ]);

  // Sincronia de vídeo avatar no modo controlado
  useEffect(() => {
    if (renderMode !== 'ultrarealistic-video-avatar' || !blueprint.videoUrl) return;
    const vid = videoRef.current;
    if (!vid) return;
    if (mode === 'controlled') {
      const target = activeTime % (vid.duration || 10);
      if (Math.abs(vid.currentTime - target) > 0.25) {
        try {
          vid.currentTime = target;
        } catch {
          // ignore
        }
      }
    }
  }, [renderMode, blueprint.videoUrl, mode, activeTime]);

  const svg2dMarkup = useMemo(() => {
    if (isWebGl) return '';
    if (renderMode === 'ultrarealistic-photo-rig' && blueprint.mediaUrl) return '';
    if (renderMode === 'ultrarealistic-video-avatar' && blueprint.videoUrl) return '';
    return renderCharacter2DSvg(
      blueprint,
      activeTime,
      effectiveAction,
      effectiveSpeaking,
      targetPoint
    );
  }, [
    isWebGl,
    renderMode,
    blueprint,
    activeTime,
    effectiveAction,
    effectiveSpeaking,
    targetPoint,
  ]);

  // Respiração e gesto 2.5D para foto/avatar ultra-realista
  const photoRigStyle = useMemo<React.CSSProperties>(() => {
    if (isStatic) return {};
    const breatheY = Math.sin(activeTime * 2.4) * 3;
    const talkTilt = effectiveSpeaking
      ? Math.sin(activeTime * 5.2) * 1.6
      : Math.sin(activeTime * 1.1) * 0.6;
    const talkScale = effectiveSpeaking ? 1 + Math.abs(Math.sin(activeTime * 9)) * 0.015 : 1;
    return {
      transform: `translate3d(0, ${breatheY.toFixed(1)}px, 0) rotate(${talkTilt.toFixed(2)}deg) scale(${talkScale.toFixed(3)})`,
    };
  }, [isStatic, activeTime, effectiveSpeaking]);

  const filterWrapStyle: React.CSSProperties =
    styleProfile.cssFilter && styleProfile.cssFilter !== 'none'
      ? { filter: styleProfile.cssFilter }
      : {};

  const innerContent = isWebGl ? (
    <div className="relative w-full h-full" style={filterWrapStyle}>
      <div ref={webglHostRef} className="w-full h-full" />
      {loading3d && (
        <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-zinc-950/85 border border-zinc-700 text-[9px] font-bold text-zinc-300 pointer-events-none">
          Carregando 3D...
        </div>
      )}
    </div>
  ) : renderMode === 'ultrarealistic-video-avatar' && blueprint.videoUrl ? (
    <div
      className="w-full h-full flex items-end justify-center overflow-hidden"
      style={filterWrapStyle}
    >
      <video
        ref={videoRef}
        src={blueprint.videoUrl}
        poster={blueprint.mediaUrl}
        autoPlay={mode === 'loop'}
        loop
        muted
        playsInline
        className="w-full h-full object-cover"
      />
    </div>
  ) : renderMode === 'ultrarealistic-photo-rig' && blueprint.mediaUrl ? (
    <div
      className="w-full h-full flex items-end justify-center p-2"
      style={{ ...photoRigStyle, ...filterWrapStyle }}
    >
      <img
        src={blueprint.mediaUrl}
        alt={blueprint.name}
        className="max-w-full max-h-full object-contain drop-shadow-[0_18px_32px_rgba(0,0,0,0.75)]"
      />
    </div>
  ) : (
    <div className="w-full h-full flex flex-col items-center justify-center p-2" style={filterWrapStyle}>
      <div
        className="w-full h-[88%] flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
        dangerouslySetInnerHTML={{ __html: svg2dMarkup }}
      />
      {(renderMode === 'ultrarealistic-photo-rig' ||
        renderMode === 'ultrarealistic-video-avatar') && (
        <span className="px-2 py-0.5 rounded-full bg-zinc-900/90 border border-zinc-700 text-[9px] font-bold uppercase tracking-wider text-zinc-300">
          Slot Avatar Ultra-Realista
        </span>
      )}
    </div>
  );

  if (!standaloneStage) {
    return (
      <div ref={containerRef} className={`relative w-full h-full ${className}`}>
        {innerContent}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        background: 'radial-gradient(circle at 50% 35%, #2A2A30 0%, #09090B 82%)',
      }}
    >
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(212, 212, 216, 0.35) 1px, transparent 0)',
          backgroundSize: '20px 20px',
        }}
      />
      <div className="relative z-10 w-full h-full">{innerContent}</div>
    </div>
  );
}
