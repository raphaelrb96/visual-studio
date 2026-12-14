'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ThreeScenePreset } from '@/types/generative-motion';

interface DynamicThreeRuntimeProps {
  config: {
    mode: ThreeScenePreset;
    primaryColor: string;
    secondaryColor: string;
    wireframe: boolean;
    flatShading?: boolean;
    speed: number;
    cameraZoom: number;
    particleCount: number;
    rotationVelocity: [number, number, number];
  };
  localTimeSec: number;
  durationSec: number;
  opacity: number;
  virtualWidth: number;
  virtualHeight: number;
}

/**
 * DynamicThreeRuntime V2 — Renderiza em dimensões virtuais exatas (1080x1920, 1920x1080, 1080x1080)
 * Suporta voxel-blocks (Pixel Art / Lego / Diorama) e low-poly-terrain além das redes neurais.
 */
export default function DynamicThreeRuntime({
  config,
  localTimeSec,
  opacity,
  virtualWidth,
  virtualHeight,
}: DynamicThreeRuntimeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const groupRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(58, virtualWidth / virtualHeight, 0.1, 1000);
    camera.position.z = config.cameraZoom || 18;
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    renderer.setSize(virtualWidth, virtualHeight, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);
    groupRef.current = rootGroup;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
    scene.add(ambientLight);

    const pointLight1 = new THREE.PointLight(config.primaryColor || '#6366f1', 3.2, 60);
    pointLight1.position.set(12, 14, 12);
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(config.secondaryColor || '#06b6d4', 2.6, 60);
    pointLight2.position.set(-12, -10, 10);
    scene.add(pointLight2);

    const pColor = new THREE.Color(config.primaryColor || '#6366f1');
    const sColor = new THREE.Color(config.secondaryColor || '#06b6d4');
    const flat = Boolean(config.flatShading);

    if (config.mode === 'voxel-blocks') {
      const boxGeo = new THREE.BoxGeometry(1.1, 1.1, 1.1);
      for (let i = 0; i < 28; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? pColor : sColor,
          flatShading: true,
          roughness: 0.35,
          metalness: 0.15,
          wireframe: config.wireframe,
        });
        const voxel = new THREE.Mesh(boxGeo, mat);
        const angle = (i / 28) * Math.PI * 4;
        const radius = 3.5 + (i % 4) * 1.4;
        voxel.position.set(
          Math.cos(angle) * radius,
          ((i - 14) / 28) * 11,
          Math.sin(angle) * radius
        );
        voxel.rotation.set(i * 0.25, i * 0.4, 0);
        rootGroup.add(voxel);
      }
    } else if (config.mode === 'low-poly-terrain') {
      const icoGeo = new THREE.IcosahedronGeometry(4.5, 1);
      const icoMat = new THREE.MeshStandardMaterial({
        color: pColor,
        flatShading: true,
        roughness: 0.45,
        metalness: 0.2,
        wireframe: config.wireframe,
      });
      const mainMesh = new THREE.Mesh(icoGeo, icoMat);
      rootGroup.add(mainMesh);

      const shardGeo = new THREE.OctahedronGeometry(0.75, 0);
      for (let i = 0; i < 16; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? sColor : pColor,
          flatShading: true,
        });
        const shard = new THREE.Mesh(shardGeo, mat);
        const a = (i / 16) * Math.PI * 2;
        shard.position.set(Math.cos(a) * 7, Math.sin(a * 2) * 4, Math.sin(a) * 6);
        rootGroup.add(shard);
      }
    } else if (config.mode === 'neural-network' || config.mode === 'quantum-field') {
      const count = Math.min(Math.max(config.particleCount || 90, 30), 200);
      const positions: THREE.Vector3[] = [];
      const sphereGeo = new THREE.SphereGeometry(0.18, 12, 12);

      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? pColor : sColor,
        });
        const node = new THREE.Mesh(sphereGeo, mat);
        const radius = 5.5 + (i % 7) * 0.9;
        const theta = (i * 2.39996) % (Math.PI * 2);
        const phi = Math.acos(1 - (2 * (i + 0.5)) / count);

        node.position.set(
          radius * Math.sin(phi) * Math.cos(theta),
          radius * Math.sin(phi) * Math.sin(theta),
          radius * Math.cos(phi)
        );
        positions.push(node.position.clone());
        rootGroup.add(node);
      }

      const linePoints: THREE.Vector3[] = [];
      for (let i = 0; i < positions.length; i++) {
        for (let j = i + 1; j < positions.length; j++) {
          if (positions[i].distanceTo(positions[j]) < 4.1) {
            linePoints.push(positions[i], positions[j]);
          }
        }
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
      const lineMat = new THREE.LineBasicMaterial({
        color: pColor,
        transparent: true,
        opacity: 0.32,
      });
      rootGroup.add(new THREE.LineSegments(lineGeo, lineMat));
    } else if (config.mode === 'cyber-grid') {
      const gridHelper1 = new THREE.GridHelper(44, 28, pColor, sColor);
      gridHelper1.position.y = -5.5;
      rootGroup.add(gridHelper1);

      const gridHelper2 = new THREE.GridHelper(44, 28, sColor, pColor);
      gridHelper2.position.y = 5.5;
      rootGroup.add(gridHelper2);

      const icoGeo = new THREE.IcosahedronGeometry(2.8, 1);
      const icoMat = new THREE.MeshStandardMaterial({
        color: pColor,
        wireframe: true,
        emissive: sColor,
        emissiveIntensity: 0.45,
      });
      rootGroup.add(new THREE.Mesh(icoGeo, icoMat));
    } else if (config.mode === 'orbital-rings' || config.mode === 'data-vortex') {
      for (let r = 0; r < 5; r++) {
        const torusGeo = new THREE.TorusGeometry(2.6 + r * 1.45, 0.07, 16, 80);
        const torusMat = new THREE.MeshStandardMaterial({
          color: r % 2 === 0 ? pColor : sColor,
          emissive: r % 2 === 0 ? pColor : sColor,
          emissiveIntensity: 0.5,
          wireframe: config.wireframe,
          flatShading: flat,
        });
        const ring = new THREE.Mesh(torusGeo, torusMat);
        ring.rotation.x = r * 0.45;
        ring.rotation.y = r * 0.3;
        rootGroup.add(ring);
      }
    } else if (config.mode === 'DNA-helix') {
      const sphereGeo = new THREE.SphereGeometry(0.26, 12, 12);
      for (let i = -18; i <= 18; i++) {
        const y = i * 0.48;
        const angle = i * 0.35;
        const x1 = Math.cos(angle) * 3.4;
        const z1 = Math.sin(angle) * 3.4;
        const x2 = Math.cos(angle + Math.PI) * 3.4;
        const z2 = Math.sin(angle + Math.PI) * 3.4;

        const m1 = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: pColor }));
        m1.position.set(x1, y, z1);
        const m2 = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: sColor }));
        m2.position.set(x2, y, z2);
        rootGroup.add(m1, m2);
      }
    } else {
      // floating-monoliths
      const boxGeo = new THREE.BoxGeometry(1.5, 3.6, 0.45);
      for (let i = 0; i < 14; i++) {
        const mat = new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? pColor : sColor,
          wireframe: config.wireframe,
          flatShading: flat,
          metalness: 0.65,
          roughness: 0.25,
        });
        const box = new THREE.Mesh(boxGeo, mat);
        const angle = (i / 14) * Math.PI * 2;
        box.position.set(Math.cos(angle) * 6, Math.sin(angle * 2) * 3.8, Math.sin(angle) * 5);
        box.rotation.set(i * 0.2, angle, 0);
        rootGroup.add(box);
      }
    }

    return () => {
      renderer.dispose();
    };
  }, [
    config.mode,
    config.primaryColor,
    config.secondaryColor,
    config.wireframe,
    config.flatShading,
    config.cameraZoom,
    config.particleCount,
    virtualWidth,
    virtualHeight,
  ]);

  useEffect(() => {
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const group = groupRef.current;
    if (!renderer || !scene || !camera || !group) return;

    const speed = config.speed || 1;
    const [rx, ry, rz] = config.rotationVelocity || [0.15, 0.35, 0.08];

    group.rotation.x = localTimeSec * rx * speed;
    group.rotation.y = localTimeSec * ry * speed;
    group.rotation.z = localTimeSec * rz * speed;

    const baseZ = config.cameraZoom || 18;
    camera.position.z = baseZ - Math.sin(localTimeSec * 0.8) * 1.4;

    renderer.render(scene, camera);
  }, [localTimeSec, config]);

  return (
    <div
      ref={containerRef}
      style={{ opacity }}
      className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden"
    />
  );
}
