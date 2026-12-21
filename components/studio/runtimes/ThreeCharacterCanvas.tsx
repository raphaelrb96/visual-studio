'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  buildStudio3DCharacter,
  type Studio3DArchetype,
  type Studio3DCharacterRig,
} from '@/lib/procedural-world/studio-characters-3d';

interface ThreeCharacterCanvasProps {
  archetype: Studio3DArchetype;
  t: number;
  isSpeaking?: boolean;
  className?: string;
}

export function ThreeCharacterCanvas({
  archetype,
  t,
  isSpeaking = false,
  className = '',
}: ThreeCharacterCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<Studio3DCharacterRig | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(240, container.clientWidth || 320);
    const height = Math.max(240, container.clientHeight || 360);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 50);
    camera.position.set(0, 0.45, 3.35);
    camera.lookAt(0, 0.35, 0);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    // Studio 3-point lighting for 2.5D depth
    const ambient = new THREE.AmbientLight(0xfff5e4, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff0d6, 1.8);
    keyLight.position.set(2.5, 3.5, 3.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x8bb8ff, 0.75);
    fillLight.position.set(-2.5, 1.5, 2.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xf6d365, 1.1);
    rimLight.position.set(0, 2.5, -3.0);
    scene.add(rimLight);

    const rig = buildStudio3DCharacter(archetype);
    scene.add(rig.root);

    rigRef.current = rig;
    rendererRef.current = renderer;
    sceneRef.current = scene;
    cameraRef.current = camera;

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(120, entry.contentRect.width);
      const h = Math.max(120, entry.contentRect.height);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rigRef.current = null;
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
    };
  }, [archetype]);

  useEffect(() => {
    const rig = rigRef.current;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (!rig || !renderer || !scene || !camera) return;

    // Smooth 2.5D procedural animation
    const breath = Math.sin(t * 2.4) * 0.025;
    rig.torso.position.y = 0.05 + breath;
    rig.root.rotation.y = Math.sin(t * 1.1) * 0.14;
    rig.head.rotation.z = Math.sin(t * 1.8) * 0.05;
    rig.head.rotation.y = Math.sin(t * 1.3) * 0.08;

    rig.leftArm.rotation.z = 0.18 + Math.sin(t * 2.6) * 0.08;
    rig.rightArm.rotation.z = -0.18 - Math.sin(t * 2.6) * 0.08;

    if (rig.tail) {
      rig.tail.rotation.z = Math.sin(t * 3.5) * 0.18;
    }
    if (rig.clapperTop) {
      rig.clapperTop.rotation.z = 0.24 + Math.sin(t * 3.1) * 0.07;
    }
    if (rig.mouth) {
      const talkScale = isSpeaking ? 1 + Math.abs(Math.sin(t * 15)) * 1.1 : 1;
      rig.mouth.scale.set(1, talkScale, 1);
    }

    renderer.render(scene, camera);
  }, [t, isSpeaking, archetype]);

  return <div ref={containerRef} className={`w-full h-full ${className}`} />;
}
