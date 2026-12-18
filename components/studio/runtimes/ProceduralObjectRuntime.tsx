'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  buildObject3DInstance,
  renderObject2DSvg,
  type ProceduralObject3DInstance,
  type ProceduralObjectBlueprint,
} from '@/lib/procedural-world/objects';
import {
  applyStyleProfileToObject3D,
  createStudioShadowFloor,
  resolveThreeStyleProfile,
} from '@/lib/procedural-world/pbr-engine';
import { getSharedWebGLPool } from '@/lib/procedural-world/shared-webgl-pool';
import { loadCachedGltfWithLoader } from '@/lib/procedural-world/asset-cache';
import type { VisualStyleRecord } from '@/lib/visual-styles';

interface ProceduralObjectRuntimeProps {
  blueprint: ProceduralObjectBlueprint;
  mode: 'loop' | 'controlled';
  currentTimeSec?: number;
  standaloneStage?: boolean;
  /** Tema & Estilo Visual opcional (27 estilos -> PBR / Toon / Clay / Neon / Retro) */
  activeStyle?: VisualStyleRecord | null;
  /** Paleta da Marca Ativa Global (aplicada automaticamente em objetos procedurais/vetoriais) */
  brandPalette?: { primary?: string; accent?: string; secondary?: string } | null;
  className?: string;
}

export default function ProceduralObjectRuntime({
  blueprint,
  mode,
  currentTimeSec = 0,
  standaloneStage = false,
  activeStyle,
  brandPalette,
  className = '',
}: ProceduralObjectRuntimeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvas2dRef = useRef<HTMLCanvasElement | null>(null);
  const [inView, setInView] = useState(mode === 'controlled');
  const [loopTime, setLoopTime] = useState(0);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const instanceRef = useRef<ProceduralObject3DInstance | null>(null);
  const gltfGroupRef = useRef<THREE.Group | null>(null);
  const sizeRef = useRef<{ w: number; h: number }>({ w: 240, h: 240 });

  const renderMode = blueprint.renderMode ?? '2d-vector';
  const isWebGl = renderMode === '3d-procedural' || renderMode === '3d-model-gltf';
  const isStatic = blueprint.motionBehavior === 'static';

  const styleProfile = useMemo(() => resolveThreeStyleProfile(activeStyle), [activeStyle]);

  // Aplica a paleta da marca ativa em objetos vetoriais e procedurais (Regra Global v7.0)
  const effectiveBlueprint = useMemo<ProceduralObjectBlueprint>(() => {
    if (!brandPalette || renderMode === 'ultrarealistic-cutout') return blueprint;
    return {
      ...blueprint,
      primaryColor: brandPalette.primary || blueprint.primaryColor,
      accentColor: brandPalette.accent || blueprint.accentColor,
    };
  }, [blueprint, brandPalette, renderMode]);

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
    let lastTick = 0;
    const tick = (now: number) => {
      if (!startTs) startTs = now;
      // 30fps suave nos cards de catálogo para zero travamento
      if (now - lastTick >= 32) {
        lastTick = now;
        setLoopTime((now - startTs) / 1000);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode, inView, isStatic]);

  const activeTime = isStatic ? 0 : mode === 'controlled' ? currentTimeSec : loopTime;

  const paintNow = () => {
    const canvas = canvas2dRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!canvas || !scene || !camera) return;
    const { w, h } = sizeRef.current;
    getSharedWebGLPool().renderToCanvas2D(scene, camera, canvas, {
      width: w,
      height: h,
      exposure: styleProfile.exposure,
      pixelRatioCap: styleProfile.pixelRatioCap,
      transparentBg: true,
    });
  };

  // Setup Cena Three.js usando Pool Único WebGL v8.0 (0 novos contextos GPU por card!)
  useEffect(() => {
    if (!isWebGl || !inView) return;
    const canvas = canvas2dRef.current;
    const host = containerRef.current;
    if (!canvas || !host) return;

    const pool = getSharedWebGLPool();
    const width = Math.max(140, host.clientWidth || 240);
    const height = Math.max(140, host.clientHeight || 240);
    sizeRef.current = { w: width, h: height };

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.65, 3.65);
    camera.lookAt(0, 0.05, 0);
    cameraRef.current = camera;

    // IBL compartilhado (RoomEnvironment instantâneo + HDRI Poly Haven em cache único)
    const detachEnv = pool.attachSharedEnvironment(scene, {
      hdriUrl: effectiveBlueprint.hdriUrl,
      asBackground: false,
      environmentIntensity: 1.15,
      onLoaded: () => paintNow(),
    });

    // Iluminação 3 pontos com sombra macia real
    const key = new THREE.DirectionalLight(0xffffff, 1.8);
    key.position.set(4, 6.5, 4.5);
    key.castShadow = true;
    key.shadow.mapSize.set(512, 512);
    key.shadow.bias = -0.0005;
    const rim = new THREE.DirectionalLight(
      new THREE.Color(brandPalette?.accent || '#E4E4E7'),
      0.95
    );
    rim.position.set(-3.5, 3.5, -4.5);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x18181b, 0.55), key, rim);

    const shadowFloor = createStudioShadowFloor(-1.12, 5);
    scene.add(shadowFloor);

    const inst = buildObject3DInstance(effectiveBlueprint);
    applyStyleProfileToObject3D(inst.group, styleProfile);
    scene.add(inst.group);
    instanceRef.current = inst;
    gltfGroupRef.current = null;

    let cancelled = false;
    if (renderMode === '3d-model-gltf' && effectiveBlueprint.model3dUrl) {
      pool.beginPendingAsset();
      import('three/examples/jsm/loaders/GLTFLoader.js')
        .then(({ GLTFLoader }) => {
          if (cancelled) {
            pool.endPendingAsset();
            return;
          }
          const loader = new GLTFLoader();
          return loadCachedGltfWithLoader(
            loader,
            effectiveBlueprint.model3dUrl!,
            (gltf) => {
              pool.endPendingAsset();
              if (cancelled) return;
              scene.remove(inst.group);
              const box = new THREE.Box3().setFromObject(gltf.scene);
              const size = box.getSize(new THREE.Vector3());
              const center = box.getCenter(new THREE.Vector3());
              const maxDim = Math.max(size.x, size.y, size.z) || 1;
              const normScale = (1.75 / maxDim) * (effectiveBlueprint.scale ?? 1);
              gltf.scene.scale.setScalar(normScale);
              gltf.scene.position.sub(center.multiplyScalar(normScale));

              applyStyleProfileToObject3D(gltf.scene, styleProfile, {
                brandPrimaryHex: brandPalette?.primary,
                brandAccentHex: brandPalette?.accent,
              });

              const wrapper = new THREE.Group();
              wrapper.add(gltf.scene);
              scene.add(wrapper);
              gltfGroupRef.current = wrapper;
              paintNow();
            },
            () => {
              pool.endPendingAsset();
            }
          );
        })
        .catch(() => {
          pool.endPendingAsset();
        });
    }

    inst.updateAt(0);
    paintNow();

    const onResize = () => {
      if (!host || !cameraRef.current) return;
      const w = Math.max(120, host.clientWidth || 240);
      const h = Math.max(120, host.clientHeight || 240);
      sizeRef.current = { w, h };
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      paintNow();
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(host);

    return () => {
      cancelled = true;
      ro?.disconnect();
      detachEnv();
      sceneRef.current = null;
      cameraRef.current = null;
      instanceRef.current = null;
      gltfGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isWebGl,
    inView,
    renderMode,
    effectiveBlueprint.id,
    effectiveBlueprint.kind,
    effectiveBlueprint.primaryColor,
    effectiveBlueprint.accentColor,
    effectiveBlueprint.surfaceColor,
    effectiveBlueprint.pbrPreset,
    effectiveBlueprint.hdriUrl,
    effectiveBlueprint.scale,
    effectiveBlueprint.wireframe,
    effectiveBlueprint.flatShading,
    effectiveBlueprint.motionBehavior,
    effectiveBlueprint.motionPreset,
    effectiveBlueprint.model3dUrl,
    styleProfile,
    brandPalette?.primary,
    brandPalette?.accent,
  ]);

  // Atualiza pose 3D no instante activeTime
  useEffect(() => {
    if (!isWebGl || !inView) return;
    if (!sceneRef.current || !cameraRef.current) return;

    if (gltfGroupRef.current) {
      if (!isStatic) {
        switch (effectiveBlueprint.motionPreset ?? 'spin-3d') {
          case 'pendulum':
            gltfGroupRef.current.rotation.y = Math.sin(activeTime * 1.5) * 0.55;
            break;
          case 'float':
            gltfGroupRef.current.position.y = Math.sin(activeTime * 2) * 0.1;
            gltfGroupRef.current.rotation.y = Math.sin(activeTime * 0.7) * 0.4;
            break;
          case 'bounce-pop':
            gltfGroupRef.current.position.y = Math.abs(Math.sin(activeTime * 2.8)) * 0.18;
            gltfGroupRef.current.rotation.y = activeTime * 0.4;
            break;
          case 'none':
            break;
          case 'spin-3d':
          default:
            gltfGroupRef.current.rotation.y = activeTime * 0.65;
            gltfGroupRef.current.position.y = Math.sin(activeTime * 1.8) * 0.06;
            break;
        }
      }
    } else if (instanceRef.current) {
      instanceRef.current.updateAt(activeTime);
    }
    paintNow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isWebGl, inView, isStatic, activeTime, effectiveBlueprint.motionPreset, styleProfile]);

  const motionStyle = useMemo<React.CSSProperties>(() => {
    const scale = effectiveBlueprint.scale ?? 1;
    if (isStatic) return { transform: `scale(${scale})` };

    switch (effectiveBlueprint.motionPreset ?? 'float') {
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
  }, [effectiveBlueprint.scale, effectiveBlueprint.motionPreset, isStatic, activeTime]);

  const svgMarkup = useMemo(() => {
    if (isWebGl || (renderMode === 'ultrarealistic-cutout' && effectiveBlueprint.mediaUrl)) return '';
    return renderObject2DSvg(effectiveBlueprint, activeTime);
  }, [isWebGl, renderMode, effectiveBlueprint, activeTime]);

  const cssFilterStyle =
    styleProfile.cssFilter && styleProfile.cssFilter !== 'none'
      ? { filter: styleProfile.cssFilter }
      : undefined;

  const innerContent = isWebGl ? (
    <canvas ref={canvas2dRef} className="w-full h-full block" style={cssFilterStyle} />
  ) : renderMode === 'ultrarealistic-cutout' && effectiveBlueprint.mediaUrl ? (
    <div className="w-full h-full flex items-center justify-center p-4" style={{ ...motionStyle, ...cssFilterStyle }}>
      <img
        src={effectiveBlueprint.mediaUrl}
        alt={effectiveBlueprint.name || effectiveBlueprint.label}
        className="max-w-full max-h-full object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.72)]"
      />
    </div>
  ) : (
    <div className="w-full h-full flex flex-col items-center justify-center p-3" style={{ ...motionStyle, ...cssFilterStyle }}>
      <div
        className="w-[78%] h-[78%] flex items-center justify-center drop-shadow-[0_16px_26px_rgba(0,0,0,0.68)] [&>svg]:w-full [&>svg]:h-full"
        dangerouslySetInnerHTML={{ __html: svgMarkup }}
      />
      {renderMode === 'ultrarealistic-cutout' && !effectiveBlueprint.mediaUrl && (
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

  const stageBg =
    activeStyle?.tokens.canvasBg ||
    'radial-gradient(circle at 50% 42%, #27272A 0%, #09090B 82%)';

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{ background: stageBg }}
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
