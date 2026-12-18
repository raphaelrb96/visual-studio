'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  buildCharacter3DRig,
  renderCharacter2DSvg,
  type CharacterActionKind,
  type CharacterBlueprint,
} from '@/lib/procedural-world/characters';

interface ProceduralCharacterRuntimeProps {
  blueprint: CharacterBlueprint;
  action?: CharacterActionKind;
  isSpeaking?: boolean;
  targetPoint?: { x: number; y: number };
  mode: 'loop' | 'controlled';
  currentTimeSec?: number;
  standaloneStage?: boolean;
  className?: string;
}

export default function ProceduralCharacterRuntime({
  blueprint,
  action,
  isSpeaking = false,
  targetPoint,
  mode,
  currentTimeSec = 0,
  standaloneStage = false,
  className = '',
}: ProceduralCharacterRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglHostRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rigRef = useRef<ReturnType<typeof buildCharacter3DRig> | null>(null);
  const gltfGroupRef = useRef<THREE.Group | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  const renderMode = blueprint.renderMode ?? '2d-vector-rig';
  const effectiveAction = action ?? blueprint.defaultAction ?? 'idle-breathe';
  const effectiveSpeaking = isSpeaking || effectiveAction === 'talk-gesture';
  const isWebGl = renderMode === '3d-procedural-rig' || renderMode === '3d-avatar-gltf';
  const isStatic = blueprint.motionBehavior === 'static';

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

  // Setup WebGL Three.js para 3d-procedural-rig e 3d-avatar-gltf
  useEffect(() => {
    if (!isWebGl || !inView) return;
    const host = webglHostRef.current;
    if (!host) return;

    const width = Math.max(160, host.clientWidth || 240);
    const height = Math.max(200, host.clientHeight || 300);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 1.05, 3.6);
    camera.lookAt(0, 0.85, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.innerHTML = '';
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Iluminação de 3 pontos neutra
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 1.45);
    key.position.set(4, 6, 5);
    const fill = new THREE.DirectionalLight(0xd4d4d8, 0.65);
    fill.position.set(-5, 3, 4);
    const rim = new THREE.DirectionalLight(0xffffff, 0.9);
    rim.position.set(0, 4, -5);
    scene.add(key, fill, rim);

    const rig = buildCharacter3DRig(blueprint);
    scene.add(rig.root);
    rigRef.current = rig;
    gltfGroupRef.current = null;
    mixerRef.current = null;

    let cancelled = false;
    if (renderMode === '3d-avatar-gltf' && blueprint.model3dUrl) {
      import('three/examples/jsm/loaders/GLTFLoader.js')
        .then(({ GLTFLoader }) => {
          if (cancelled) return;
          const loader = new GLTFLoader();
          loader.load(
            blueprint.model3dUrl!,
            (gltf) => {
              if (cancelled) return;
              scene.remove(rig.root);
              const box = new THREE.Box3().setFromObject(gltf.scene);
              const size = box.getSize(new THREE.Vector3());
              const center = box.getCenter(new THREE.Vector3());
              const scale = 2.0 / (size.y || 1);
              gltf.scene.scale.setScalar(scale);
              gltf.scene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
              const wrap = new THREE.Group();
              wrap.add(gltf.scene);
              scene.add(wrap);
              gltfGroupRef.current = wrap;
              if (gltf.animations && gltf.animations.length > 0) {
                const mixer = new THREE.AnimationMixer(gltf.scene);
                mixer.clipAction(gltf.animations[0]).play();
                mixerRef.current = mixer;
              }
              renderer.render(scene, camera);
            },
            undefined,
            () => {
              // Mantém fallback rig procedural 3D
            }
          );
        })
        .catch(() => {});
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
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      rigRef.current = null;
      gltfGroupRef.current = null;
      mixerRef.current = null;
      host.innerHTML = '';
    };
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
    blueprint.expression,
    blueprint.motionBehavior,
    blueprint.model3dUrl,
  ]);

  // Atualiza pose 3D no instante activeTime
  useEffect(() => {
    if (!isWebGl || !inView) return;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !scene || !camera) return;

    if (gltfGroupRef.current) {
      if (mixerRef.current) {
        mixerRef.current.setTime(activeTime);
      } else if (!isStatic) {
        gltfGroupRef.current.rotation.y = Math.sin(activeTime * 0.9) * 0.28;
        gltfGroupRef.current.position.y = Math.sin(activeTime * 2.4) * 0.04;
      }
    } else if (rigRef.current) {
      rigRef.current.applyPose(activeTime, effectiveAction, effectiveSpeaking, targetPoint);
    }
    renderer.render(scene, camera);
  }, [isWebGl, inView, isStatic, activeTime, effectiveAction, effectiveSpeaking, targetPoint]);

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
    const talkTilt = effectiveSpeaking ? Math.sin(activeTime * 5.2) * 1.6 : Math.sin(activeTime * 1.1) * 0.6;
    const talkScale = effectiveSpeaking ? 1 + Math.abs(Math.sin(activeTime * 9)) * 0.015 : 1;
    return {
      transform: `translate3d(0, ${breatheY.toFixed(1)}px, 0) rotate(${talkTilt.toFixed(2)}deg) scale(${talkScale.toFixed(3)})`,
    };
  }, [isStatic, activeTime, effectiveSpeaking]);

  const innerContent = isWebGl ? (
    <div ref={webglHostRef} className="w-full h-full" />
  ) : renderMode === 'ultrarealistic-video-avatar' && blueprint.videoUrl ? (
    <div className="w-full h-full flex items-end justify-center overflow-hidden">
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
    <div className="w-full h-full flex items-end justify-center p-2" style={photoRigStyle}>
      <img
        src={blueprint.mediaUrl}
        alt={blueprint.name}
        className="max-w-full max-h-full object-contain drop-shadow-[0_18px_32px_rgba(0,0,0,0.75)]"
      />
    </div>
  ) : (
    <div className="w-full h-full flex flex-col items-center justify-center p-2">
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
        background: 'radial-gradient(circle at 50% 38%, #27272A 0%, #09090B 82%)',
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
