'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  buildObject3DInstance,
  renderObject2DSvg,
  type ProceduralObject3DInstance,
  type ProceduralObjectBlueprint,
} from '@/lib/procedural-world/objects';

interface ProceduralObjectRuntimeProps {
  blueprint: ProceduralObjectBlueprint;
  mode: 'loop' | 'controlled';
  currentTimeSec?: number;
  standaloneStage?: boolean;
  className?: string;
}

export default function ProceduralObjectRuntime({
  blueprint,
  mode,
  currentTimeSec = 0,
  standaloneStage = false,
  className = '',
}: ProceduralObjectRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglHostRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const instanceRef = useRef<ProceduralObject3DInstance | null>(null);
  const gltfGroupRef = useRef<THREE.Group | null>(null);

  const renderMode = blueprint.renderMode ?? '2d-vector';
  const isWebGl = renderMode === '3d-procedural' || renderMode === '3d-model-gltf';
  const isStatic = blueprint.motionBehavior === 'static';

  // Lazy mount em grids para economizar GPU/WebGL contexts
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

  // Clock contínuo no modo 'loop' (para 2D, Cutout e 3D)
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

  // Setup WebGL Three.js quando renderMode for 3D procedural ou GLTF
  useEffect(() => {
    if (!isWebGl || !inView) return;
    const host = webglHostRef.current;
    if (!host) return;

    const width = Math.max(160, host.clientWidth || 240);
    const height = Math.max(160, host.clientHeight || 240);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.45, 3.6);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.innerHTML = '';
    host.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Iluminação de 3 pontos neutra (prata / branco estúdio)
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(4, 6, 5);
    const fill = new THREE.DirectionalLight(0xd4d4d8, 0.7);
    fill.position.set(-5, 2, 4);
    const rim = new THREE.DirectionalLight(0xffffff, 0.9);
    rim.position.set(0, 4, -5);
    scene.add(ambient, key, fill, rim);

    const inst = buildObject3DInstance(blueprint);
    scene.add(inst.group);
    instanceRef.current = inst;
    gltfGroupRef.current = null;

    let cancelled = false;
    if (renderMode === '3d-model-gltf' && blueprint.model3dUrl) {
      import('three/examples/jsm/loaders/GLTFLoader.js')
        .then(({ GLTFLoader }) => {
          if (cancelled) return;
          const loader = new GLTFLoader();
          loader.load(
            blueprint.model3dUrl!,
            (gltf) => {
              if (cancelled) return;
              scene.remove(inst.group);
              const box = new THREE.Box3().setFromObject(gltf.scene);
              const size = box.getSize(new THREE.Vector3());
              const center = box.getCenter(new THREE.Vector3());
              const maxDim = Math.max(size.x, size.y, size.z) || 1;
              const normScale = (1.6 / maxDim) * (blueprint.scale ?? 1);
              gltf.scene.scale.setScalar(normScale);
              gltf.scene.position.sub(center.multiplyScalar(normScale));
              const wrapper = new THREE.Group();
              wrapper.add(gltf.scene);
              scene.add(wrapper);
              gltfGroupRef.current = wrapper;
              renderer.render(scene, camera);
            },
            undefined,
            () => {
              // Mantém fallback procedural se a URL falhar
            }
          );
        })
        .catch(() => {});
    }

    inst.updateAt(0);
    renderer.render(scene, camera);

    const onResize = () => {
      if (!host || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(120, host.clientWidth || 240);
      const h = Math.max(120, host.clientHeight || 240);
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
      instanceRef.current = null;
      gltfGroupRef.current = null;
      host.innerHTML = '';
    };
  }, [
    isWebGl,
    inView,
    renderMode,
    blueprint.id,
    blueprint.kind,
    blueprint.primaryColor,
    blueprint.accentColor,
    blueprint.surfaceColor,
    blueprint.scale,
    blueprint.wireframe,
    blueprint.flatShading,
    blueprint.motionBehavior,
    blueprint.motionPreset,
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
      if (!isStatic) {
        gltfGroupRef.current.rotation.y = activeTime * 0.8;
        gltfGroupRef.current.position.y = Math.sin(activeTime * 2) * 0.1;
      }
    } else if (instanceRef.current) {
      instanceRef.current.updateAt(activeTime);
    }
    renderer.render(scene, camera);
  }, [isWebGl, inView, isStatic, activeTime]);

  // Transform 2D / Cutout de acordo com motionPreset
  const motionStyle = useMemo<React.CSSProperties>(() => {
    const scale = blueprint.scale ?? 1;
    if (isStatic) return { transform: `scale(${scale})` };

    switch (blueprint.motionPreset ?? 'float') {
      case 'bounce-pop': {
        const y = -Math.abs(Math.sin(activeTime * 3.2)) * 12;
        return { transform: `translate3d(0, ${y.toFixed(1)}px, 0) scale(${scale})` };
      }
      case 'pendulum': {
        const rot = Math.sin(activeTime * 2.2) * 10;
        return { transform: `rotate(${rot.toFixed(1)}deg) scale(${scale})` };
      }
      case 'orbit-pulse': {
        const ps = scale * (1 + Math.sin(activeTime * 3.4) * 0.06);
        return { transform: `scale(${ps.toFixed(3)})` };
      }
      case 'spin-3d': {
        const rot = Math.sin(activeTime * 1.4) * 14;
        const y = Math.sin(activeTime * 2.1) * 7;
        return { transform: `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale})` };
      }
      case 'float': {
        const y = Math.sin(activeTime * 2.4) * 8;
        const rot = Math.sin(activeTime * 1.1) * 3;
        return { transform: `translate3d(0, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${scale})` };
      }
      case 'none':
      default:
        return { transform: `scale(${scale})` };
    }
  }, [blueprint.scale, blueprint.motionPreset, isStatic, activeTime]);

  const svgMarkup = useMemo(() => {
    if (isWebGl || (renderMode === 'ultrarealistic-cutout' && blueprint.mediaUrl)) return '';
    return renderObject2DSvg(blueprint, activeTime);
  }, [isWebGl, renderMode, blueprint, activeTime]);

  const innerContent = isWebGl ? (
    <div ref={webglHostRef} className="w-full h-full" />
  ) : renderMode === 'ultrarealistic-cutout' && blueprint.mediaUrl ? (
    <div className="w-full h-full flex items-center justify-center p-4" style={motionStyle}>
      <img
        src={blueprint.mediaUrl}
        alt={blueprint.name || blueprint.label}
        className="max-w-full max-h-full object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.72)]"
      />
    </div>
  ) : (
    <div className="w-full h-full flex flex-col items-center justify-center p-3" style={motionStyle}>
      <div
        className="w-[78%] h-[78%] flex items-center justify-center drop-shadow-[0_14px_24px_rgba(0,0,0,0.65)] [&>svg]:w-full [&>svg]:h-full"
        dangerouslySetInnerHTML={{ __html: svgMarkup }}
      />
      {renderMode === 'ultrarealistic-cutout' && !blueprint.mediaUrl && (
        <span className="mt-1 px-2 py-0.5 rounded-full bg-zinc-900/90 border border-zinc-700 text-[9px] font-bold uppercase tracking-wider text-zinc-300">
          Slot Cutout Ultra-Realista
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
        background: 'radial-gradient(circle at 50% 42%, #27272A 0%, #09090B 82%)',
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
