'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  Bot,
  Building2,
  Compass,
  Crown,
  Monitor,
  RotateCw,
  Sparkles,
  Terminal,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  STEP_EXECUTION_META,
  type MicrojobGraphState,
  type MicrojobNode,
  type MicrojobNodeStatus,
} from '@/lib/microjobs/types';
import { resolveEffectiveBranchesAndArtifacts } from './neural-layout';

interface OrchestratorFactory3DViewProps {
  graph: MicrojobGraphState;
  selectedSelectionId: string;
  jobTitle: string;
  executionMode: 'auto' | 'manual';
  liveLogs?: Array<{ id: string; step: string; level: string; message: string }>;
  onToggleExecutionMode: (mode: 'auto' | 'manual') => void;
  onSelectId: (id: string) => void;
}

interface InteractiveMeta {
  selectionId: string;
  label: string;
  subtitle: string;
  kind: 'core' | 'stage' | 'agent' | 'artifact';
  status: MicrojobNodeStatus;
  isOfficial?: boolean;
}

interface ProjectedTag {
  id: string;
  text: string;
  sub?: string;
  kind: 'dept' | 'stage';
  status?: MicrojobNodeStatus;
  x: number;
  y: number;
  visible: boolean;
}

interface ArticulatedCharacter {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  head: THREE.Group;
}

const STATUS_HEX: Record<MicrojobNodeStatus, number> = {
  done: 0x10b981,
  running: 0xf5b800,
  waiting_approval: 0x38bdf8,
  error: 0xf43f5e,
  pending: 0x64748b,
  skipped: 0x475569,
};

// ═══════════════════════════════════════════════════════════════════════════
// TEXTURAS PROCEDURAIS REALISTAS (Madeira Parquet, Tile Tech, Industrial, Telas)
// ═══════════════════════════════════════════════════════════════════════════
function createWoodParquetTexture(baseHex: string, plankHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const plankH = 32;
  for (let row = 0; row < 8; row++) {
    const offset = (row % 2) * 64;
    for (let col = -1; col < 3; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? baseHex : plankHex;
      ctx.fillRect(col * 128 + offset + 1, row * plankH + 1, 126, plankH - 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.strokeRect(col * 128 + offset + 0.5, row * plankH + 0.5, 127, plankH - 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createTechTileTexture(bgHex: string, lineHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 124, 124);
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(6, 6, 56, 56);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function createIndustrialFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#242933';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#333a47';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, 248, 248);
  // Faixa de segurança amarela industrial na borda
  ctx.fillStyle = '#eab308';
  for (let i = 0; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i + 8, 12);
    ctx.lineTo(i - 8, 12);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2);
  return tex;
}

function createScreenUiTexture(accent: string, mode: 'kpi' | 'audio' | 'code' | 'cinema'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0b0d14';
  ctx.fillRect(0, 0, 256, 144);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 16);

  if (mode === 'audio') {
    ctx.fillStyle = accent;
    for (let i = 0; i < 36; i++) {
      const h = 14 + Math.abs(Math.sin(i * 0.65)) * 78;
      ctx.fillRect(10 + i * 6.5, 80 - h / 2, 4, h);
    }
  } else if (mode === 'kpi') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(12, 28, 105, 98);
    ctx.fillRect(128, 28, 116, 44);
    ctx.fillRect(128, 82, 116, 44);
    ctx.fillStyle = accent;
    for (let i = 0; i < 5; i++) {
      const bh = 24 + i * 13;
      ctx.fillRect(22 + i * 18, 116 - bh, 11, bh);
    }
    ctx.fillStyle = '#10b981';
    ctx.fillRect(138, 44, 72, 12);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(138, 98, 88, 12);
  } else if (mode === 'cinema') {
    const grd = ctx.createLinearGradient(0, 16, 256, 144);
    grd.addColorStop(0, '#1e1b4b');
    grd.addColorStop(0.5, '#3b1c0a');
    grd.addColorStop(1, '#09090b');
    ctx.fillStyle = grd;
    ctx.fillRect(6, 22, 244, 114);
    ctx.fillStyle = '#f5b800';
    ctx.beginPath();
    ctx.moveTo(116, 62);
    ctx.lineTo(148, 80);
    ctx.lineTo(116, 98);
    ctx.closePath();
    ctx.fill();
  } else {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 3 === 0 ? accent : '#64748b';
      ctx.fillRect(14 + (i % 2) * 14, 28 + i * 13, 80 + ((i * 37) % 120), 6);
    }
  }
  return new THREE.CanvasTexture(c);
}

function createKanbanBoardTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 144);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 140);
  const colors = ['#f59e0b', '#10b981', '#8b5cf6', '#38bdf8', '#f43f5e'];
  for (let col = 0; col < 4; col++) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(12 + col * 60, 14, 52, 12);
    for (let row = 0; row < 3; row++) {
      ctx.fillStyle = colors[(col + row) % colors.length];
      ctx.fillRect(14 + col * 60, 34 + row * 32, 48, 24);
    }
  }
  return new THREE.CanvasTexture(c);
}

// ═══════════════════════════════════════════════════════════════════════════
// MODELAGEM DETALHADA: PERSONAGENS ARTICULADOS, MOBILIÁRIO & ARTEFATOS 8 LADOS
// ═══════════════════════════════════════════════════════════════════════════
function createArticulatedAgent(opts: {
  outfitColor: number;
  pantsColor: number;
  skinColor: number;
  hairColor: number;
  accentColor: number;
  seated?: boolean;
  isBoss?: boolean;
  hasHeadphones?: boolean;
  scale?: number;
}): ArticulatedCharacter {
  const {
    outfitColor,
    pantsColor,
    skinColor,
    hairColor,
    accentColor,
    seated = false,
    isBoss = false,
    hasHeadphones = false,
    scale = 1,
  } = opts;

  const root = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.55 });
  const outfitMat = new THREE.MeshStandardMaterial({
    color: outfitColor,
    roughness: 0.45,
    metalness: isBoss ? 0.2 : 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.7 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.7 });

  // Pernas articuladas (pivot no quadril)
  const makeLeg = (xOff: number) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOff, seated ? 0.56 : 0.62, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.2), pantsMat);
    thigh.position.set(0, -0.17, 0);
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.18), pantsMat);
    shin.position.set(0, -0.45, seated ? 0.16 : 0);
    shin.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.28), shoeMat);
    shoe.position.set(0, -0.58, seated ? 0.22 : 0.05);
    if (seated) {
      thigh.rotation.x = -Math.PI / 2;
      thigh.position.set(0, 0, 0.16);
      shin.position.set(0, -0.18, 0.32);
      shoe.position.set(0, -0.34, 0.36);
    }
    legPivot.add(thigh, shin, shoe);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  root.add(leftLeg, rightLeg);

  // Tronco com blazer/uniforme + camisa interna + gravata dourada se Chefe
  const torsoY = seated ? 0.92 : 0.98;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.3), outfitMat);
  torso.position.set(0, torsoY, 0);
  torso.castShadow = true;
  root.add(torso);

  const shirtStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.44, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
  );
  shirtStrip.position.set(0, torsoY + 0.04, 0.145);
  root.add(shirtStrip);

  const tie = new THREE.Mesh(
    new THREE.BoxGeometry(0.07, 0.34, 0.05),
    new THREE.MeshStandardMaterial({
      color: isBoss ? 0xf5b800 : accentColor,
      emissive: isBoss ? 0xf5b800 : 0x000000,
      emissiveIntensity: isBoss ? 0.35 : 0,
    })
  );
  tie.position.set(0, torsoY + 0.01, 0.155);
  root.add(tie);

  // Braços articulados (pivot nos ombros)
  const makeArm = (xOff: number) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOff, torsoY + 0.22, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.16), outfitMat);
    upper.position.set(0, -0.15, 0);
    upper.castShadow = true;
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.14), outfitMat);
    fore.position.set(0, -0.36, seated ? 0.14 : 0);
    if (seated) fore.rotation.x = -Math.PI / 2.2;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), skinMat);
    hand.position.set(0, seated ? -0.38 : -0.5, seated ? 0.28 : 0);
    armPivot.add(upper, fore, hand);
    if (seated) armPivot.rotation.x = -0.55;
    return armPivot;
  };
  const leftArm = makeArm(-0.36);
  const rightArm = makeArm(0.36);
  root.add(leftArm, rightArm);

  // Cabeça articulada com cabelo, olhos e acessórios (Headset / Coroa Dourada)
  const head = new THREE.Group();
  head.position.set(0, torsoY + 0.56, 0);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), skinMat);
  cranium.castShadow = true;
  head.add(cranium);

  // Cabelo modelado (topo + nuca)
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), hairMat);
  hairTop.position.set(0, 0.19, -0.02);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 0.12), hairMat);
  hairBack.position.set(0, 0.04, -0.18);
  head.add(hairTop, hairBack);

  // Olhos expressivos
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const lEye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), eyeMat);
  lEye.position.set(-0.1, 0.02, 0.21);
  const rEye = lEye.clone();
  rEye.position.x = 0.1;
  head.add(lEye, rEye);

  if (hasHeadphones) {
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xf5b800, metalness: 0.6, roughness: 0.3 });
    const cupMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.03, 8, 16, Math.PI), bandMat);
    band.position.set(0, 0.08, 0);
    const lCup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 12), cupMat);
    lCup.rotation.z = Math.PI / 2;
    lCup.position.set(-0.24, 0, 0);
    const rCup = lCup.clone();
    rCup.position.x = 0.24;
    head.add(band, lCup, rCup);
  }

  if (isBoss) {
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.25, 0.16, 8),
      new THREE.MeshStandardMaterial({
        color: 0xf5b800,
        emissive: 0xf5b800,
        emissiveIntensity: 0.6,
        metalness: 0.8,
        roughness: 0.2,
      })
    );
    crown.position.set(0, 0.34, 0);
    head.add(crown);
  }

  root.add(head);
  root.scale.setScalar(scale);

  return { root, leftArm, rightArm, leftLeg, rightLeg, head };
}

function createOfficeChair(color = 0x1f2937): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.65 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x71717a, metalness: 0.7, roughness: 0.3 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.1, 0.62), mat);
  seat.position.set(0, 0.5, 0);
  seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.1), mat);
  back.position.set(0, 0.88, -0.27);
  back.castShadow = true;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8), metal);
  stem.position.set(0, 0.24, 0);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.06, 5), metal);
  base.position.set(0, 0.05, 0);
  g.add(seat, back, stem, base);
  return g;
}

function createDetailedWorkstation(opts: {
  woodColor: number;
  screenTexture: THREE.Texture;
  statusColor: number;
  isExecutive?: boolean;
  isMixingConsole?: boolean;
}): THREE.Group {
  const { woodColor, screenTexture, statusColor, isExecutive = false, isMixingConsole = false } = opts;
  const g = new THREE.Group();
  const topMat = new THREE.MeshStandardMaterial({ color: woodColor, roughness: 0.48, metalness: 0.08 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.5, roughness: 0.4 });

  const w = isExecutive ? 3.2 : 2.35;
  const d = isExecutive ? 1.4 : 1.15;

  // Tampo
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), topMat);
  top.position.set(0, 0.78, 0);
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  // Gaveteiro lateral realista
  const drawerUnit = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, d - 0.12), frameMat);
  drawerUnit.position.set(w / 2 - 0.34, 0.37, 0);
  drawerUnit.castShadow = true;
  g.add(drawerUnit);

  // Pés do lado oposto
  for (const lz of [-d / 2 + 0.12, d / 2 - 0.12]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), frameMat);
    leg.position.set(-w / 2 + 0.12, 0.37, lz);
    g.add(leg);
  }

  // Teclado + Mouse + Caneca de Café
  const kb = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.03, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4 })
  );
  kb.position.set(-0.1, 0.845, 0.2);
  g.add(kb);

  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.055, 0.13, 10),
    new THREE.MeshStandardMaterial({ color: 0xf5b800, roughness: 0.3 })
  );
  mug.position.set(-0.78, 0.89, 0.25);
  g.add(mug);

  // Monitores (Triplo na Diretoria, Duplo/Mesa de Som no Estúdio, Wide nos demais)
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTexture,
    emissive: new THREE.Color(statusColor),
    emissiveIntensity: 0.22,
    roughness: 0.2,
  });
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });

  const addMonitor = (mx: number, mz: number, ry: number, mw = 1.05, mh = 0.62) => {
    const mon = new THREE.Group();
    mon.position.set(mx, 1.2, mz);
    mon.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(mw, mh, 0.06), bezelMat);
    frame.castShadow = true;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(mw - 0.08, mh - 0.08), screenMat);
    scr.position.z = 0.035;
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 0.08), frameMat);
    stand.position.set(0, -0.32, -0.02);
    mon.add(frame, scr, stand);
    g.add(mon);
  };

  if (isExecutive) {
    addMonitor(0, -0.32, 0, 1.15, 0.66);
    addMonitor(-1.08, -0.14, 0.36, 0.9, 0.56);
    addMonitor(1.08, -0.14, -0.36, 0.9, 0.56);
  } else {
    addMonitor(-0.32, -0.25, 0.1, 0.92, 0.56);
    addMonitor(0.56, -0.22, -0.14, 0.72, 0.48);
  }

  // Mesa de som com faders + caixas de estúdio na Etapa 3
  if (isMixingConsole) {
    const consoleBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.14, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x1e1e26, metalness: 0.4, roughness: 0.35 })
    );
    consoleBody.position.set(-0.2, 0.89, 0.24);
    consoleBody.rotation.x = 0.2;
    g.add(consoleBody);

    for (const sx of [-1.0, 1.0]) {
      const spk = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.46, 0.3),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 })
      );
      spk.position.set(sx, 1.06, -0.28);
      const cone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 0.04, 12),
        new THREE.MeshStandardMaterial({ color: 0xf5b800 })
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.set(sx, 1.06, -0.12);
      g.add(spk, cone);
    }
  }

  // Barra LED de status frontal
  const ledBar = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.2, 0.05, 0.05),
    new THREE.MeshStandardMaterial({
      color: statusColor,
      emissive: statusColor,
      emissiveIntensity: 0.95,
    })
  );
  ledBar.position.set(0, 0.74, d / 2 + 0.02);
  g.add(ledBar);

  return g;
}

function createPottedPlant(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.24, 0.48, 10),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.7 })
  );
  pot.position.y = 0.24;
  pot.castShadow = true;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 0.65, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.85 })
  );
  trunk.position.y = 0.72;
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
  const f1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), foliageMat);
  f1.position.set(0, 1.18, 0);
  f1.castShadow = true;
  const f2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.34, 0), foliageMat);
  f2.position.set(0.22, 1.02, 0.14);
  g.add(pot, trunk, f1, f2);
  g.scale.setScalar(scale);
  return g;
}

function createBookshelf(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.2, 0.48), wood);
  body.position.y = 1.1;
  body.castShadow = true;
  g.add(body);
  const binderColors = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6, 0x8b5cf6];
  for (let shelf = 0; shelf < 3; shelf++) {
    for (let b = 0; b < 6; b++) {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.36, 0.34),
        new THREE.MeshStandardMaterial({ color: binderColors[(shelf + b) % binderColors.length], roughness: 0.5 })
      );
      book.position.set(-0.62 + b * 0.25, 0.48 + shelf * 0.66, 0.1);
      g.add(book);
    }
  }
  return g;
}

function createGpuServerRack(ledColor: number): { group: THREE.Group; leds: THREE.Mesh[] } {
  const group = new THREE.Group();
  const leds: THREE.Mesh[] = [];
  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 2.5, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x11131a, metalness: 0.65, roughness: 0.35 })
  );
  cabinet.position.y = 1.25;
  cabinet.castShadow = true;
  group.add(cabinet);

  for (let i = 0; i < 6; i++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, 0.26, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x1e2433, metalness: 0.5, roughness: 0.4 })
    );
    blade.position.set(0, 0.35 + i * 0.37, 0.46);
    group.add(blade);

    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.06, 0.05),
      new THREE.MeshStandardMaterial({
        color: ledColor,
        emissive: ledColor,
        emissiveIntensity: 1,
      })
    );
    led.position.set(0.32, 0.35 + i * 0.37, 0.5);
    group.add(led);
    leds.push(led);
  }
  return { group, leds };
}

function createSofa(color = 0xdc2626): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.95), mat);
  base.position.y = 0.28;
  base.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.62, 0.25), mat);
  back.position.set(0, 0.72, -0.35);
  back.castShadow = true;
  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 0.95), mat);
  lArm.position.set(-0.98, 0.48, 0);
  const rArm = lArm.clone();
  rArm.position.x = 0.98;
  g.add(base, back, lArm, rArm);
  return g;
}

function createWaterCooler(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 1.05, 0.54),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  );
  body.position.y = 0.525;
  body.castShadow = true;
  const jug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.58, 12),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75, roughness: 0.15 })
  );
  jug.position.y = 1.34;
  g.add(body, jug);
  return g;
}

function createAcUnit(): THREE.Group {
  const g = new THREE.Group();
  const unit = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.42, 0.38),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 })
  );
  const vent = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.08, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x334155 })
  );
  vent.position.set(0, -0.1, 0.19);
  g.add(unit, vent);
  return g;
}

function createGlassPartition(w: number, h: number, rotY = 0): THREE.Group {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.08),
    new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      metalness: 0.2,
    })
  );
  glass.position.y = h / 2;
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.7, roughness: 0.3 });
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.12), frameMat);
  topRail.position.y = h;
  const botRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.12), frameMat);
  botRail.position.y = 0.06;
  const lPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.12), frameMat);
  lPost.position.set(-w / 2, h / 2, 0);
  const rPost = lPost.clone();
  rPost.position.x = w / 2;
  g.add(glass, topRail, botRail, lPost, rPost);
  g.rotation.y = rotY;
  return g;
}

/**
 * Placa Arquitetônica Física fixada na parede de cada departamento (ZERO etiquetas flutuantes!)
 */
function createWallPlaque(title: string, accentHex: string): THREE.Group {
  const g = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0b0d14';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 88);
  ctx.fillStyle = accentHex;
  ctx.fillRect(18, 22, 10, 52);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 32px Inter, system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 44, 50);

  const tex = new THREE.CanvasTexture(c);
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.85, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x181820, metalness: 0.7, roughness: 0.3 })
  );
  frame.castShadow = true;
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(4.25, 0.76),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.16,
      roughness: 0.3,
    })
  );
  face.position.z = 0.065;
  g.add(frame, face);
  return g;
}

/**
 * ARTEFATO DIGITAL 3D APOIADO FISICAMENTE EM DOCK MOTORIZADO (ZERO FLUTUAÇÃO!)
 */
function createOctagon3DArtifact(isOfficial: boolean, isSelected: boolean): {
  pedestal: THREE.Group;
  crystal: THREE.Group;
} {
  const pedestal = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.42, 0.44, 8),
    new THREE.MeshStandardMaterial({ color: 0x181822, metalness: 0.65, roughness: 0.3 })
  );
  base.position.y = 0.22;
  base.castShadow = true;
  pedestal.add(base);

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.06, 8),
    new THREE.MeshStandardMaterial({
      color: isOfficial ? 0x10b981 : 0x334155,
      emissive: isOfficial ? 0x10b981 : 0x000000,
      emissiveIntensity: isOfficial ? 0.5 : 0,
      metalness: 0.7,
      roughness: 0.2,
    })
  );
  plate.position.y = 0.47;
  pedestal.add(plate);

  const crystal = new THREE.Group();
  const color = isSelected ? 0xf5b800 : isOfficial ? 0x10b981 : 0x6366f1;

  // Prisma apoiado fisicamente sobre a base giratória (y = 0.50 -> 0.74)
  const octMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.3, 0.24, 8),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: isOfficial || isSelected ? 0.75 : 0.35,
      metalness: 0.55,
      roughness: 0.2,
    })
  );
  octMesh.position.y = 0.12;
  octMesh.castShadow = true;
  crystal.add(octMesh);

  if (isOfficial) {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.03, 8, 8),
      new THREE.MeshStandardMaterial({
        color: 0xf5b800,
        emissive: 0xf5b800,
        emissiveIntensity: 0.9,
      })
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.04;
    crystal.add(collar);
  }

  crystal.position.y = 0.5;
  pedestal.add(crystal);
  return { pedestal, crystal };
}

/**
 * ROBÔ AGV AUTÔNOMO SOBRE RODAS NO PISO (Respeita 100% a gravidade — zero drones flutuando!)
 */
function createFloorAgvBot(): THREE.Group {
  const g = new THREE.Group();
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.28, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
  );
  chassis.position.y = 0.26;
  chassis.castShadow = true;
  const topLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.08, 0.65),
    new THREE.MeshStandardMaterial({ color: 0xf5b800, emissive: 0xf5b800, emissiveIntensity: 0.85 })
  );
  topLed.position.y = 0.44;
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.85 });
  for (const wx of [-0.4, 0.4]) {
    for (const wz of [-0.3, 0.3]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12), wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.14, wz);
      g.add(w);
    }
  }
  g.add(chassis, topLed);
  return g;
}

const STATION_CONFIG: Record<
  string,
  {
    x: number;
    z: number;
    rotY: number;
    shirt: number;
    hair: number;
    skin: number;
    screenMode: 'kpi' | 'audio' | 'code' | 'cinema';
    hasHeadphones?: boolean;
    isMixing?: boolean;
    shortTag: string;
  }
> = {
  // Dept 2: Estúdio de Roteiro, Voz & Trilha Sonora (Oeste)
  step_1_init: {
    x: -14.2,
    z: -9.5,
    rotY: 0,
    shirt: 0x0891b2,
    hair: 0x292524,
    skin: 0xf1c29b,
    screenMode: 'code',
    shortTag: 'E01 Manifesto',
  },
  step_2_tts: {
    x: -9.8,
    z: -9.5,
    rotY: 0,
    shirt: 0x9333ea,
    hair: 0x451a03,
    skin: 0xd99b72,
    screenMode: 'audio',
    hasHeadphones: true,
    shortTag: 'E02 Voz IA',
  },
  step_3_temp_model: {
    x: -14.0,
    z: -3.2,
    rotY: Math.PI / 2,
    shirt: 0xd97706,
    hair: 0x1c1917,
    skin: 0xf5cfa9,
    screenMode: 'audio',
    hasHeadphones: true,
    isMixing: true,
    shortTag: 'E03 Trilha & Modelo',
  },
  step_4_checkpoint_1: {
    x: -9.4,
    z: -2.6,
    rotY: 0,
    shirt: 0x0284c7,
    hair: 0x713f12,
    skin: 0xf1c29b,
    screenMode: 'audio',
    hasHeadphones: true,
    shortTag: 'E04 Checkpoint 1',
  },

  // Dept 3: Laboratório IA & Direção de Cenas (Leste)
  step_5_assets: {
    x: 9.8,
    z: -9.2,
    rotY: 0,
    shirt: 0xdb2777,
    hair: 0x18181b,
    skin: 0xe6b28a,
    screenMode: 'cinema',
    shortTag: 'E05 Ativos IA',
  },
  step_6_enrich: {
    x: 14.2,
    z: -9.2,
    rotY: 0,
    shirt: 0x7c3aed,
    hair: 0x3f2305,
    skin: 0xf1c29b,
    screenMode: 'code',
    shortTag: 'E06 Direção Cenas',
  },
  step_7_validate: {
    x: 12.2,
    z: -3.0,
    rotY: 0,
    shirt: 0x0d9488,
    hair: 0x1c1917,
    skin: 0xc6865c,
    screenMode: 'code',
    shortTag: 'E07 Validação SFX',
  },

  // Dept 4: Parque Industrial de Renderização & Cinema QA (Sul)
  step_8_render: {
    x: -13.6,
    z: 8.6,
    rotY: 0,
    shirt: 0x2563eb,
    hair: 0x27272a,
    skin: 0xf1c29b,
    screenMode: 'code',
    shortTag: 'E08 Render Farm',
  },
  step_9_polish: {
    x: -8.6,
    z: 8.6,
    rotY: 0,
    shirt: 0xeab308,
    hair: 0x451a03,
    skin: 0xe8b994,
    screenMode: 'cinema',
    shortTag: 'E09 Polish IA',
  },
  step_10_checkpoint_2: {
    x: -2.6,
    z: 9.4,
    rotY: 0,
    shirt: 0x0ea5e9,
    hair: 0x18181b,
    skin: 0xf1c29b,
    screenMode: 'cinema',
    shortTag: 'E10 Cinema QA',
  },
  step_11_mix_deliver: {
    x: 3.4,
    z: 8.6,
    rotY: 0,
    shirt: 0x059669,
    hair: 0x292524,
    skin: 0xd99b72,
    screenMode: 'audio',
    hasHeadphones: true,
    shortTag: 'E11 Entrega MP4',
  },
};

export function OrchestratorFactory3DView({
  graph,
  selectedSelectionId,
  jobTitle,
  executionMode,
  liveLogs = [],
  onToggleExecutionMode,
  onSelectId,
}: OrchestratorFactory3DViewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const camStateRef = useRef<{ x: number; z: number; zoom: number; angle: number }>({
    x: 0,
    z: -0.5,
    zoom: 0.96,
    angle: Math.PI / 4,
  });

  const [hovered, setHovered] = useState<{ meta: InteractiveMeta; x: number; y: number } | null>(null);
  const [zoomUi, setZoomUi] = useState(96);
  const [orchestratorScreenOpen, setOrchestratorScreenOpen] = useState(false);

  const focusCamera = (x: number, z: number, zoom = 1.32) => {
    camStateRef.current.x = x;
    camStateRef.current.z = z;
    camStateRef.current.zoom = zoom;
    setZoomUi(Math.round(zoom * 100));
  };

  const enterOrchestratorPerspective = () => {
    focusCamera(0, -9.2, 2.05);
    setOrchestratorScreenOpen(true);
  };

  const exitOrchestratorPerspective = () => {
    setOrchestratorScreenOpen(false);
    focusCamera(0, -0.5, 0.96);
  };

  const rotateCamera90 = () => {
    camStateRef.current.angle += Math.PI / 2;
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 960;
    const height = container.clientHeight || 640;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0e14);

    const aspect = width / height;
    const frustumSize = 27;
    const camera = new THREE.OrthographicCamera(
      (-frustumSize * aspect) / 2,
      (frustumSize * aspect) / 2,
      frustumSize / 2,
      -frustumSize / 2,
      -120,
      240
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // ── ILUMINAÇÃO ARQUITETÔNICA RICA (Warm Studio Daylight + Cool Rim + Spot Diretoria) ──
    const hemi = new THREE.HemisphereLight(0xfff7ed, 0x1e293b, 0.95);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.45);
    sunLight.position.set(22, 34, 18);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.left = -26;
    sunLight.shadow.camera.right = 26;
    sunLight.shadow.camera.top = 26;
    sunLight.shadow.camera.bottom = -26;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.48);
    fillLight.position.set(-22, 16, -18);
    scene.add(fillLight);

    // ── TEXTURAS PROCEDURAIS ──
    const oakTex = createWoodParquetTexture('#b68b5b', '#a87d4e');
    const execWoodTex = createWoodParquetTexture('#7c5736', '#6d4b2d');
    const techTileTex = createTechTileTexture('#1b1f2e', '#2e354d');
    const industrialTex = createIndustrialFloorTexture();
    const loungeCarpetTex = createTechTileTexture('#2d2a37', '#3b3749');
    const screenKpiTex = createScreenUiTexture('#f5b800', 'kpi');
    const screenAudioTex = createScreenUiTexture('#a855f7', 'audio');
    const screenCodeTex = createScreenUiTexture('#06b6d4', 'code');
    const screenCinemaTex = createScreenUiTexture('#f59e0b', 'cinema');
    const kanbanTex = createKanbanBoardTexture();

    const screenTexMap = {
      kpi: screenKpiTex,
      audio: screenAudioTex,
      code: screenCodeTex,
      cinema: screenCinemaTex,
    };

    // ── LAJE BASE DA SEDE EMPRESARIAL (38 × 29) ──
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(38, 1.0, 29),
      new THREE.MeshStandardMaterial({ color: 0x151821, roughness: 0.8 })
    );
    slab.position.set(0, -0.52, 0);
    slab.receiveShadow = true;
    scene.add(slab);

    // Corredor Central Principal conectando todos os 5 departamentos
    const corridorFloor = new THREE.Mesh(
      new THREE.BoxGeometry(36.4, 0.06, 27.4),
      new THREE.MeshStandardMaterial({ color: 0x262b38, roughness: 0.75 })
    );
    corridorFloor.position.set(0, 0.01, 0);
    corridorFloor.receiveShadow = true;
    scene.add(corridorFloor);

    // ── PISOS INDIVIDUAIS DOS 5 DEPARTAMENTOS ──
    const addDeptFloor = (x: number, z: number, w: number, d: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mat);
      m.position.set(x, 0.05, z);
      m.receiveShadow = true;
      scene.add(m);
    };

    // 1. Diretoria (Centro-Norte)
    addDeptFloor(0, -9.0, 11.4, 8.2, new THREE.MeshStandardMaterial({ map: execWoodTex, roughness: 0.55 }));
    // Tapete dourado sob a mesa do Chefe
    const execRug = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.04, 4.6),
      new THREE.MeshStandardMaterial({ color: 0x3b2c0c, roughness: 0.9 })
    );
    execRug.position.set(0, 0.1, -9.0);
    scene.add(execRug);

    // 2. Estúdio de Áudio & Voz (Oeste)
    addDeptFloor(-12.2, -5.8, 11.2, 14.6, new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.6 }));

    // 3. Laboratório IA & Direção de Cenas (Leste)
    addDeptFloor(12.2, -5.8, 11.2, 14.6, new THREE.MeshStandardMaterial({ map: techTileTex, roughness: 0.45 }));

    // 4. Parque Industrial de Renderização & Cinema QA (Sul-Oeste/Centro)
    addDeptFloor(-5.6, 9.2, 24.4, 8.4, new THREE.MeshStandardMaterial({ map: industrialTex, roughness: 0.65 }));

    // 5. Lounge & Café da Empresa (Sudeste)
    addDeptFloor(12.6, 9.2, 10.4, 8.4, new THREE.MeshStandardMaterial({ map: loungeCarpetTex, roughness: 0.9 }));

    // ── PAREDES ARQUITETÔNICAS CUTAWAY + DIVISÓRIAS DE VIDRO COM PORTAS ──
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ec, roughness: 0.72 });
    const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });

    const addWall = (x: number, z: number, w: number, h: number, d: number, mat = wallMat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    };

    // Paredes traseiras principais (estilo maquete cutaway isométrica!)
    addWall(0, -13.6, 36.8, 3.6, 0.35);
    addWall(-18.2, 0, 0.35, 3.6, 27.6);
    // Rodapés escuros elegantes
    addWall(0, -13.4, 36.4, 0.25, 0.08, darkTrimMat);
    addWall(-18.0, 0, 0.08, 0.25, 27.2, darkTrimMat);

    // ── PLACAS ARQUITETÔNICAS FÍSICAS FIXADAS NAS PAREDES (ZERO ETIQUETAS FLUTUANTES!) ──
    const plaqueDir = createWallPlaque('DIRETORIA · ORQUESTRADOR', '#f5b800');
    plaqueDir.position.set(0, 2.85, -13.36);
    const plaqueAudio = createWallPlaque('ESTÚDIO ÁUDIO & VOZ', '#a855f7');
    plaqueAudio.position.set(-12.2, 2.85, -13.36);
    const plaqueAi = createWallPlaque('LABORATÓRIO IA & CENAS', '#06b6d4');
    plaqueAi.position.set(12.2, 2.85, -13.36);
    const plaqueRender = createWallPlaque('RENDER FARM & CINEMA', '#3b82f6');
    plaqueRender.position.set(-17.96, 2.85, 8.8);
    plaqueRender.rotation.y = Math.PI / 2;
    const plaqueLounge = createWallPlaque('LOUNGE DA EQUIPE', '#10b981');
    plaqueLounge.position.set(12.6, 1.85, 13.35);
    plaqueLounge.rotation.y = Math.PI;
    scene.add(plaqueDir, plaqueAudio, plaqueAi, plaqueRender, plaqueLounge);

    // Divisórias de vidro da DIRETORIA (com porta central aberta)
    const dirLeftGlass = createGlassPartition(8.2, 2.8, Math.PI / 2);
    dirLeftGlass.position.set(-5.7, 0.08, -9.0);
    const dirRightGlass = createGlassPartition(8.2, 2.8, Math.PI / 2);
    dirRightGlass.position.set(5.7, 0.08, -9.0);
    const dirFrontL = createGlassPartition(3.8, 2.8, 0);
    dirFrontL.position.set(-3.8, 0.08, -4.9);
    const dirFrontR = createGlassPartition(3.8, 2.8, 0);
    dirFrontR.position.set(3.8, 0.08, -4.9);
    scene.add(dirLeftGlass, dirRightGlass, dirFrontL, dirFrontR);

    // Cabine Acústica de Vidro da Etapa 2 (Voz Neural)
    const boothWall = createGlassPartition(4.4, 2.5, 0);
    boothWall.position.set(-9.8, 0.08, -7.2);
    scene.add(boothWall);
    // Painéis acústicos de espuma na parede do estúdio de áudio
    const foamMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.95 });
    for (let i = 0; i < 4; i++) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 0.14), foamMat);
      panel.position.set(-15.5 + i * 2.1, 2.1, -13.32);
      scene.add(panel);
    }

    // Divisória de vidro separando Render Farm do Lounge
    const loungeGlass = createGlassPartition(7.8, 2.4, Math.PI / 2);
    loungeGlass.position.set(7.0, 0.08, 9.2);
    scene.add(loungeGlass);

    // ── MOBILIÁRIO & PROPS REALISTAS POR DEPARTAMENTO ──
    // Diretoria: Estante, Plantas, Ar-Condicionado, Painel KPI na parede
    const dirShelf = createBookshelf();
    dirShelf.position.set(-4.2, 0.09, -13.0);
    const dirAc = createAcUnit();
    dirAc.position.set(0, 3.0, -13.25);
    const dirPlant1 = createPottedPlant(1.15);
    dirPlant1.position.set(4.6, 0.09, -12.4);
    const dirPlant2 = createPottedPlant(0.95);
    dirPlant2.position.set(-4.8, 0.09, -5.8);
    const kpiWallBoard = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.7, 0.08),
      new THREE.MeshStandardMaterial({ map: screenKpiTex, emissive: 0xf5b800, emissiveIntensity: 0.14 })
    );
    kpiWallBoard.position.set(2.4, 2.1, -13.35);
    scene.add(dirShelf, dirAc, dirPlant1, dirPlant2, kpiWallBoard);

    // Estúdio de Áudio: Quadro Kanban, Microfone Condensador na Cabine, Plantas, AC
    const kanbanBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.5, 0.08),
      new THREE.MeshStandardMaterial({ map: kanbanTex, roughness: 0.4 })
    );
    kanbanBoard.position.set(-17.95, 2.1, -9.2);
    kanbanBoard.rotation.y = Math.PI / 2;
    const audioPlant = createPottedPlant(1.0);
    audioPlant.position.set(-16.8, 0.09, 0.2);
    const audioAc = createAcUnit();
    audioAc.position.set(-17.85, 3.0, -3.5);
    audioAc.rotation.y = Math.PI / 2;
    scene.add(kanbanBoard, audioPlant, audioAc);

    // Microfone Condensador de Estúdio na Cabine de Voz
    const micStand = new THREE.Group();
    micStand.position.set(-8.4, 0.09, -10.8);
    const micBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.06, 12),
      new THREE.MeshStandardMaterial({ color: 0x18181b })
    );
    const micPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1.55, 8),
      new THREE.MeshStandardMaterial({ color: 0x71717a, metalness: 0.8 })
    );
    micPole.position.y = 0.78;
    const micHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.07, 0.24, 12),
      new THREE.MeshStandardMaterial({ color: 0xf5b800, metalness: 0.8, roughness: 0.2 })
    );
    micHead.position.set(0, 1.55, 0.15);
    micStand.add(micBase, micPole, micHead);
    scene.add(micStand);

    // Laboratório IA: 3 Racks de GPU NVIDIA L4 com LEDs piscando + Plantas
    const blinkingLeds: THREE.Mesh[] = [];
    for (let r = 0; r < 3; r++) {
      const rack = createGpuServerRack(r === 1 ? 0x06b6d4 : 0xa855f7);
      rack.group.position.set(8.6 + r * 2.2, 0.09, -12.8);
      scene.add(rack.group);
      blinkingLeds.push(...rack.leds);
    }
    const aiPlant = createPottedPlant(1.05);
    aiPlant.position.set(16.6, 0.09, -12.4);
    scene.add(aiPlant);

    // Parque Industrial de Renderização: 2 Server Racks + Tela de Cinema Privativa (Checkpoint 2)
    for (let r = 0; r < 2; r++) {
      const rack = createGpuServerRack(0x3b82f6);
      rack.group.position.set(-16.8, 0.09, 7.2 + r * 2.4);
      rack.group.rotation.y = Math.PI / 2;
      scene.add(rack.group);
      blinkingLeds.push(...rack.leds);
    }
    const cinemaScreen = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 2.2, 0.12),
      new THREE.MeshStandardMaterial({
        map: screenCinemaTex,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.28,
      })
    );
    cinemaScreen.position.set(-2.6, 1.65, 6.2);
    scene.add(cinemaScreen);

    // Dept 5 — Lounge & Café da Empresa (Sofás, Mesa de Centro, Bebedouro, Plantas, Estante)
    const sofa1 = createSofa(0xdc2626);
    sofa1.position.set(10.6, 0.09, 7.4);
    const sofa2 = createSofa(0xdc2626);
    sofa2.position.set(15.2, 0.09, 9.6);
    sofa2.rotation.y = -Math.PI / 2;
    const coffeeTable = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.42, 1.0),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
    );
    coffeeTable.position.set(11.8, 0.3, 9.8);
    coffeeTable.castShadow = true;
    const cooler = createWaterCooler();
    cooler.position.set(8.4, 0.09, 6.8);
    const loungePlant = createPottedPlant(1.1);
    loungePlant.position.set(16.4, 0.09, 6.6);
    const loungeShelf = createBookshelf();
    loungeShelf.position.set(12.2, 0.09, 12.8);
    scene.add(sofa1, sofa2, coffeeTable, cooler, loungePlant, loungeShelf);

    // ── COLECIONADORES DE ANIMAÇÃO & RAYCASTING ──
    const pickables: THREE.Object3D[] = [];
    const registerPickable = (obj: THREE.Object3D, meta: InteractiveMeta) => {
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.interactiveMeta = meta;
          pickables.push(child);
        }
      });
    };

    const typingAgents: Array<{ char: ArticulatedCharacter; running: boolean; done: boolean; error: boolean; phase: number }> = [];
    const spinningOctagons: Array<{ group: THREE.Group; phase: number }> = [];
    const errorBeacons: THREE.Mesh[] = [];

    // ── CHEFE ORQUESTRADOR NA DIRETORIA ──
    const bossGroup = new THREE.Group();
    bossGroup.position.set(0, 0.1, -9.2);
    const bossDesk = createDetailedWorkstation({
      woodColor: 0x4a2e16,
      screenTexture: screenKpiTex,
      statusColor: 0xf5b800,
      isExecutive: true,
    });
    bossDesk.position.set(0, 0, 0.9);
    const bossChair = createOfficeChair(0x18181b);
    bossChair.position.set(0, 0, -0.55);
    const bossChar = createArticulatedAgent({
      outfitColor: 0x18181b,
      pantsColor: 0x09090b,
      skinColor: 0xf1c29b,
      hairColor: 0x1c1917,
      accentColor: 0xf5b800,
      seated: false,
      isBoss: true,
      scale: 1.28,
    });
    bossChar.root.position.set(0, 0, -0.4);
    bossGroup.add(bossDesk, bossChair, bossChar.root);
    scene.add(bossGroup);

    registerPickable(bossGroup, {
      selectionId: 'core_orchestrator',
      label: 'Chefe Orquestrador',
      subtitle: `${jobTitle} · ${graph.completedNodes}/${graph.totalNodes} concluídos`,
      kind: 'core',
      status: graph.state === 'running' ? 'running' : graph.state === 'done' ? 'done' : 'pending',
    });

    // ── AGENTE MENSAGEIRO CAMINHANDO NO CORREDOR CENTRAL (VIDA NA EMPRESA!) ──
    const walkerChar = createArticulatedAgent({
      outfitColor: 0x334155,
      pantsColor: 0x0f172a,
      skinColor: 0xe6b28a,
      hairColor: 0x3f2305,
      accentColor: 0xf5b800,
      seated: false,
      scale: 0.96,
    });
    scene.add(walkerChar.root);

    // 2 Agentes relaxando no Lounge da Empresa
    const loungeChar1 = createArticulatedAgent({
      outfitColor: 0x0f766e,
      pantsColor: 0x1e293b,
      skinColor: 0xf1c29b,
      hairColor: 0x292524,
      accentColor: 0x14b8a6,
      seated: true,
      scale: 0.96,
    });
    loungeChar1.root.position.set(10.4, 0.1, 7.6);
    scene.add(loungeChar1.root);

    // ── ROBÔ AGV AUTÔNOMO SOBRE RODAS NO CORREDOR (RESPEITA 100% A FÍSICA!) ──
    const agvBot = createFloorAgvBot();
    agvBot.position.set(0, 0.08, 1.5);
    scene.add(agvBot);

    // ── POPULA AS ESTAÇÕES (OCULTA CHECKPOINTS NO MODO AUTOMÁTICO!) ──
    const nodeById = new Map<string, MicrojobNode>();
    for (const n of graph.nodes) nodeById.set(n.taskId, n);

    let activeAgvTarget = new THREE.Vector3(0, 0.08, 1.5);

    Object.entries(STATION_CONFIG).forEach(([taskId, cfg], idx) => {
      if (
        executionMode === 'auto' &&
        (taskId === 'step_4_checkpoint_1' || taskId === 'step_10_checkpoint_2')
      ) {
        return;
      }
      const node = nodeById.get(taskId);
      if (!node) return;
      const stHex = STATUS_HEX[node.status];
      const isSelected = selectedSelectionId === taskId;
      const metaInfo = STEP_EXECUTION_META[node.stepCode];

      if (node.status === 'running' || isSelected) {
        activeAgvTarget = new THREE.Vector3(cfg.x * 0.55, 0.08, Math.max(-3.2, Math.min(4.8, cfg.z * 0.5)));
      }

      const stGroup = new THREE.Group();
      stGroup.position.set(cfg.x, 0.1, cfg.z);
      stGroup.rotation.y = cfg.rotY;

      // Highlight de seleção no piso
      if (isSelected || node.status === 'running') {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.65, 1.85, 8),
          new THREE.MeshBasicMaterial({
            color: 0xf5b800,
            side: THREE.DoubleSide,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        stGroup.add(ring);
      }

      // Mesa detalhada + Cadeira + Agente Articulado Sentado Digitando
      const desk = createDetailedWorkstation({
        woodColor: cfg.screenMode === 'audio' ? 0x855834 : cfg.screenMode === 'code' ? 0x334155 : 0x475569,
        screenTexture: screenTexMap[cfg.screenMode],
        statusColor: isSelected ? 0xf5b800 : stHex,
        isMixingConsole: cfg.isMixing,
      });
      desk.position.set(0, 0, 0.52);

      const chair = createOfficeChair(0x1e293b);
      chair.position.set(0, 0, -0.45);

      const worker = createArticulatedAgent({
        outfitColor: cfg.shirt,
        pantsColor: 0x1e293b,
        skinColor: cfg.skin,
        hairColor: cfg.hair,
        accentColor: stHex,
        seated: true,
        hasHeadphones: cfg.hasHeadphones,
        scale: 1.0,
      });
      worker.root.position.set(0, 0.05, -0.42);

      stGroup.add(desk, chair, worker.root);

      // Sinalizador de erro se a etapa falhou
      if (node.status === 'error') {
        const beacon = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.28, 0),
          new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 1 })
        );
        beacon.position.set(0, 2.4, 0);
        stGroup.add(beacon);
        errorBeacons.push(beacon);
      }

      scene.add(stGroup);
      typingAgents.push({
        char: worker,
        running: node.status === 'running',
        done: node.status === 'done',
        error: node.status === 'error',
        phase: idx * 0.85,
      });

      registerPickable(stGroup, {
        selectionId: node.taskId,
        label: node.label,
        subtitle: `${metaInfo?.badgeLabel || 'Código'} · ${node.status}`,
        kind: 'stage',
        status: node.status,
      });

      // Sub-agentes extras & ARTEFATOS OCTOGONAIS 3D (8 LADOS) em pedestais ao lado da estação!
      const { branches, artifacts } = resolveEffectiveBranchesAndArtifacts(node);

      branches.slice(1, 4).forEach((br, bIdx) => {
        const bx = cfg.x + (bIdx % 2 === 0 ? 1.85 : -1.85);
        const bz = cfg.z + 1.1 + Math.floor(bIdx / 2) * 1.4;
        const subChar = createArticulatedAgent({
          outfitColor: 0x7c3aed,
          pantsColor: 0x1e293b,
          skinColor: 0xe6b28a,
          hairColor: 0x1c1917,
          accentColor: STATUS_HEX[br.status],
          seated: false,
          hasHeadphones: cfg.hasHeadphones,
          scale: 0.9,
        });
        subChar.root.position.set(bx, 0.1, bz);
        scene.add(subChar.root);
        typingAgents.push({
          char: subChar,
          running: br.status === 'running',
          done: br.status === 'done',
          error: br.status === 'error',
          phase: idx + bIdx * 1.1,
        });
        registerPickable(subChar.root, {
          selectionId: br.agentId,
          label: `Agente: ${br.label}`,
          subtitle: `${br.engine} · ${br.runsCount} exec.`,
          kind: 'agent',
          status: br.status,
        });
      });

      // Pedestais com Octógonos 3D (8 lados!)
      artifacts.slice(0, 8).forEach((art, aIdx) => {
        const colA = aIdx % 4;
        const rowA = Math.floor(aIdx / 4);
        const ax = cfg.x - 1.2 + colA * 0.85;
        const az = cfg.z + 1.75 + rowA * 0.85;
        const { pedestal, crystal } = createOctagon3DArtifact(
          art.isSelected,
          selectedSelectionId === art.artifactId
        );
        pedestal.position.set(ax, 0.1, az);
        scene.add(pedestal);
        spinningOctagons.push({ group: crystal, phase: idx + aIdx * 0.65 });

        registerPickable(pedestal, {
          selectionId: art.artifactId,
          label: art.label,
          subtitle: art.isSelected ? '★ Artefato Oficial Escolhido' : 'Artefato Digital · Variação',
          kind: 'artifact',
          status: 'done',
          isOfficial: art.isSelected,
        });
      });
    });

    // ── INTERATIVIDADE: PAN (botão esquerdo), ROTACIONAR (botão direito), ZOOM (wheel), CLICK ──
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragMode: 'none' | 'pan' | 'rotate' = 'none';
    let movedDist = 0;
    let lastX = 0;
    let lastY = 0;

    const getHitMeta = (clientX: number, clientY: number): InteractiveMeta | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.interactiveMeta as InteractiveMeta) || null;
      }
      return null;
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onPointerDown = (e: PointerEvent) => {
      dragMode = e.button === 2 || e.shiftKey ? 'rotate' : 'pan';
      movedDist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (dragMode !== 'none') {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        movedDist += Math.hypot(dx, dy);
        lastX = e.clientX;
        lastY = e.clientY;

        if (dragMode === 'rotate') {
          camStateRef.current.angle -= dx * 0.008;
        } else {
          const speed = 0.036 / Math.max(0.45, camStateRef.current.zoom);
          const cos = Math.cos(camStateRef.current.angle);
          const sin = Math.sin(camStateRef.current.angle);
          camStateRef.current.x += (-dx * sin - dy * cos) * speed;
          camStateRef.current.z += (dx * cos - dy * sin) * speed;
          camStateRef.current.x = Math.max(-17, Math.min(17, camStateRef.current.x));
          camStateRef.current.z = Math.max(-13, Math.min(13, camStateRef.current.z));
        }
        return;
      }

      const hit = getHitMeta(e.clientX, e.clientY);
      if (hit) {
        renderer.domElement.style.cursor = 'pointer';
        setHovered({ meta: hit, x: e.clientX - rect.left, y: e.clientY - rect.top });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHovered(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (dragMode === 'pan' && movedDist < 6) {
        const hit = getHitMeta(e.clientX, e.clientY);
        if (hit) {
          if (hit.selectionId === 'core_orchestrator') {
            enterOrchestratorPerspective();
          } else {
            setOrchestratorScreenOpen(false);
            onSelectId(hit.selectionId);
          }
        }
      }
      dragMode = 'none';
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const nextZ = Math.max(0.55, Math.min(2.6, camStateRef.current.zoom - e.deltaY * 0.001));
      camStateRef.current.zoom = nextZ;
      setZoomUi(Math.round(nextZ * 100));
    };

    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 640;
      const a = w / h;
      camera.left = (-frustumSize * a) / 2;
      camera.right = (frustumSize * a) / 2;
      camera.top = frustumSize / 2;
      camera.bottom = -frustumSize / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // ── LOOP DE SIMULAÇÃO VIVA 60FPS ──
    let rafId = 0;
    let frameCount = 0;
    const clock = new THREE.Clock();
    const smoothCam = {
      x: camStateRef.current.x,
      z: camStateRef.current.z,
      zoom: camStateRef.current.zoom,
      angle: camStateRef.current.angle,
    };

    // Waypoints de patrulha do mensageiro pelo corredor da empresa
    const patrolPoints = [
      new THREE.Vector3(0, 0.1, -3.4),
      new THREE.Vector3(-5.8, 0.1, 2.8),
      new THREE.Vector3(5.8, 0.1, 2.8),
      new THREE.Vector3(8.5, 0.1, 5.2),
      new THREE.Vector3(0, 0.1, 2.8),
    ];

    const animate = () => {
      const t = clock.getElapsedTime();
      frameCount += 1;

      smoothCam.x += (camStateRef.current.x - smoothCam.x) * 0.1;
      smoothCam.z += (camStateRef.current.z - smoothCam.z) * 0.1;
      smoothCam.zoom += (camStateRef.current.zoom - smoothCam.zoom) * 0.12;
      smoothCam.angle += (camStateRef.current.angle - smoothCam.angle) * 0.1;

      const radius = 34;
      camera.position.set(
        smoothCam.x + Math.cos(smoothCam.angle) * radius,
        28,
        smoothCam.z + Math.sin(smoothCam.angle) * radius
      );
      camera.lookAt(smoothCam.x, 0.5, smoothCam.z);
      camera.zoom = smoothCam.zoom;
      camera.updateProjectionMatrix();

      // Chefe Orquestrador: gira suavemente na direção do departamento ativo e gesticula
      const bossAngle = Math.atan2(activeAgvTarget.x, activeAgvTarget.z + 9.2);
      bossChar.root.rotation.y += (bossAngle - bossChar.root.rotation.y) * 0.05;
      bossChar.rightArm.rotation.x = -0.35 + Math.sin(t * 2.5) * 0.22;
      bossChar.leftArm.rotation.x = -0.2 + Math.cos(t * 2.1) * 0.14;
      bossChar.head.rotation.y = Math.sin(t * 1.4) * 0.18;

      // Robô AGV sobre rodas rodando fisicamente no piso entre a Diretoria e o corredor
      const agvLerp = (Math.sin(t * 0.55) + 1) / 2;
      const agvOrigin = new THREE.Vector3(0, 0.08, -4.2);
      const prevPos = agvBot.position.clone();
      agvBot.position.lerpVectors(agvOrigin, activeAgvTarget, agvLerp);
      const dxAgv = agvBot.position.x - prevPos.x;
      const dzAgv = agvBot.position.z - prevPos.z;
      if (Math.hypot(dxAgv, dzAgv) > 0.001) {
        agvBot.rotation.y = Math.atan2(dxAgv, dzAgv);
      }

      // Mensageiro andando pelo corredor central com ciclo realista de pernas e braços
      const segTime = (t * 0.22) % patrolPoints.length;
      const segIdx = Math.floor(segTime);
      const nextIdx = (segIdx + 1) % patrolPoints.length;
      const frac = segTime - segIdx;
      const pA = patrolPoints[segIdx];
      const pB = patrolPoints[nextIdx];
      walkerChar.root.position.lerpVectors(pA, pB, frac);
      walkerChar.root.rotation.y = Math.atan2(pB.x - pA.x, pB.z - pA.z);
      const stride = Math.sin(t * 7.5);
      walkerChar.leftLeg.rotation.x = stride * 0.55;
      walkerChar.rightLeg.rotation.x = -stride * 0.55;
      walkerChar.leftArm.rotation.x = -stride * 0.45;
      walkerChar.rightArm.rotation.x = stride * 0.45;

      // Agentes nas estações (digitando intensamente se running, acenando se done, alerta se error)
      for (const ag of typingAgents) {
        if (ag.running) {
          ag.char.leftArm.rotation.x = -0.6 + Math.sin(t * 14 + ag.phase) * 0.18;
          ag.char.rightArm.rotation.x = -0.6 + Math.cos(t * 14 + ag.phase) * 0.18;
          ag.char.head.rotation.x = 0.12 + Math.sin(t * 5 + ag.phase) * 0.08;
        } else if (ag.error) {
          ag.char.leftArm.rotation.x = -2.3 + Math.sin(t * 10) * 0.3;
          ag.char.rightArm.rotation.x = -2.3 - Math.sin(t * 10) * 0.3;
        } else {
          ag.char.leftArm.rotation.x = -0.5 + Math.sin(t * 2 + ag.phase) * 0.05;
          ag.char.rightArm.rotation.x = -0.5 + Math.cos(t * 2 + ag.phase) * 0.05;
          ag.char.head.rotation.y = Math.sin(t * 1.2 + ag.phase) * 0.2;
        }
      }

      // Artefatos girando fisicamente sobre a base motorizada (sem levitar!)
      for (const oct of spinningOctagons) {
        oct.group.rotation.y = t * 1.15 + oct.phase;
      }

      // LEDs dos servidores GPU piscando
      blinkingLeds.forEach((led, li) => {
        const mat = led.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity = Math.sin(t * 5 + li * 1.3) > 0.1 ? 1.1 : 0.15;
      });

      // Beacons de erro girando
      for (const b of errorBeacons) {
        b.rotation.y = t * 4;
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.dispose();
    };
  }, [graph, selectedSelectionId, jobTitle, executionMode, onSelectId]);

  return (
    <div className="relative w-full h-full bg-[#0c0e14] overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full" />

      {/* Barra Superior Direita/Esquerda: Switch Automático/Manual + Botão Perspectiva do Orquestrador */}
      <div className="absolute top-16 left-4 z-20 flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0a0a0d]/90 border border-zinc-800/90 backdrop-blur-md">
          <span className="text-[10px] font-bold uppercase text-zinc-400">Modo:</span>
          <button
            type="button"
            onClick={() => onToggleExecutionMode(executionMode === 'auto' ? 'manual' : 'auto')}
            className="inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className={`text-[11px] font-bold ${executionMode === 'auto' ? 'text-amber-300' : 'text-zinc-500'}`}>
              Auto
            </span>
            <div
              className={`w-8 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                executionMode === 'manual' ? 'bg-amber-500 justify-end' : 'bg-zinc-700 justify-start'
              }`}
            >
              <div className="w-3 h-3 rounded-full bg-white shadow" />
            </div>
            <span className={`text-[11px] font-bold ${executionMode === 'manual' ? 'text-amber-300' : 'text-zinc-500'}`}>
              Manual
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={orchestratorScreenOpen ? exitOrchestratorPerspective : enterOrchestratorPerspective}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border backdrop-blur-md transition ${
            orchestratorScreenOpen
              ? 'bg-amber-500 text-zinc-950 border-amber-300'
              : 'bg-[#0a0a0d]/90 text-amber-300 border-amber-500/40 hover:bg-amber-500/15'
          }`}
        >
          <Monitor className="w-3.5 h-3.5" />
          {orchestratorScreenOpen ? 'Sair da Tela do Orquestrador' : 'Ver Tela do Orquestrador'}
        </button>
      </div>

      {/* TELA FUNCIONAL DO ORQUESTRADOR (Perspectiva Direta com Logs Ao Vivo!) */}
      {orchestratorScreenOpen && (
        <div className="absolute inset-x-6 top-28 bottom-16 z-30 flex items-center justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-2xl max-h-full rounded-2xl border-2 border-amber-500/60 bg-[#07080c]/92 backdrop-blur-xl shadow-[0_0_60px_rgba(245,184,0,0.22)] flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-amber-500/25 bg-amber-500/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-amber-400" />
                <div>
                  <div className="text-xs font-black text-white uppercase tracking-wider">
                    Monitor Central do Orquestrador · {jobTitle}
                  </div>
                  <div className="text-[10px] font-mono text-amber-300">
                    {graph.completedNodes}/{graph.totalNodes} etapas · Modo {executionMode === 'auto' ? 'Automático' : 'Manual'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={exitOrchestratorPerspective}
                className="p-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 font-mono text-[11px] space-y-1.5 overflow-y-auto flex-1">
              {liveLogs.length === 0 ? (
                <p className="text-zinc-500">Nenhum log registrado ainda na central do orquestrador.</p>
              ) : (
                liveLogs.slice(-40).map((log) => (
                  <div key={log.id} className="leading-relaxed border-b border-white/5 pb-1">
                    <span className="text-zinc-500 mr-2">[{log.step}]</span>
                    <span className="text-amber-300 font-bold mr-2">[{log.level}]</span>
                    <span className="text-zinc-200">{log.message}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tooltip Flutuante de Hover */}
      {hovered && (
        <div
          style={{ left: hovered.x + 14, top: hovered.y + 14 }}
          className="pointer-events-none absolute z-30 px-3 py-2 rounded-xl bg-[#0a0a0f]/95 border border-amber-500/60 backdrop-blur-md shadow-2xl max-w-[260px]"
        >
          <div className="flex items-center gap-1.5 text-xs font-black text-white">
            {hovered.meta.isOfficial ? (
              <Crown className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : hovered.meta.kind === 'artifact' ? (
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : (
              <Bot className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
            <span className="truncate">{hovered.meta.label}</span>
          </div>
          <div className="text-[10px] font-mono text-zinc-400 mt-0.5 truncate">
            {hovered.meta.subtitle}
          </div>
        </div>
      )}

      {/* Barra de Câmera por Departamento + Rotação 90° + Zoom */}
      <div className="absolute bottom-4 left-4 z-20 flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0a0a0d]/95 border border-zinc-800/90 backdrop-blur-md shadow-2xl">
        <button
          type="button"
          onClick={() => focusCamera(0, -0.5, 0.96)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition"
        >
          <Compass className="w-3 h-3" />
          Sede Completa
        </button>
        <button
          type="button"
          onClick={() => focusCamera(0, -9.0, 1.55)}
          className="px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
        >
          Diretoria
        </button>
        <button
          type="button"
          onClick={() => focusCamera(-12.0, -6.0, 1.38)}
          className="px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
        >
          Estúdio Áudio
        </button>
        <button
          type="button"
          onClick={() => focusCamera(12.0, -6.0, 1.38)}
          className="px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
        >
          Lab IA
        </button>
        <button
          type="button"
          onClick={() => focusCamera(-5.5, 9.0, 1.28)}
          className="px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
        >
          Render & Cinema
        </button>
        <button
          type="button"
          onClick={() => focusCamera(12.5, 9.0, 1.48)}
          className="px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
        >
          Lounge
        </button>
        <div className="h-4 w-px bg-zinc-800 mx-0.5" />
        <button
          type="button"
          onClick={rotateCamera90}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-zinc-200 hover:text-amber-300 hover:bg-zinc-800 transition"
          title="Girar vista isométrica 90°"
        >
          <RotateCw className="w-3.5 h-3.5" />
          90°
        </button>
        <button
          type="button"
          onClick={() => {
            const z = Math.max(0.55, camStateRef.current.zoom - 0.18);
            camStateRef.current.zoom = z;
            setZoomUi(Math.round(z * 100));
          }}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <span className="text-[11px] font-mono text-zinc-300 w-10 text-center">{zoomUi}%</span>
        <button
          type="button"
          onClick={() => {
            const z = Math.min(2.6, camStateRef.current.zoom + 0.18);
            camStateRef.current.zoom = z;
            setZoomUi(Math.round(z * 100));
          }}
          className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
