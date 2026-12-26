import * as THREE from 'three';
import type { HologramScreenMode } from './types';

/**
 * Shaders GLSL Holográficos + Gerador de Interfaces Translúcidas para Telas de Contêineres
 *
 * Usa Fresnel dependente do ângulo de câmera + scanlines + pulso varredor +
 * AdditiveBlending com depthWrite: false para brilho limpo atrás de vidro tensionado.
 */

const HOLO_SCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  uniform float uTime;
  uniform float uGlitch;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Micro-oscilação holográfica sutil em vértices
    float glitchWave = step(0.96, sin(uTime * 3.1 + pos.y * 8.0)) * uGlitch;
    pos.x += sin(pos.y * 30.0 + uTime * 22.0) * 0.008 * glitchWave;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HOLO_SCREEN_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  uniform sampler2D uMap;
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uBoost;

  void main() {
    vec4 tex = texture2D(uMap, vUv);

    // Scanlines verticais em movimento suave
    float scan = sin(vUv.y * 190.0 - uTime * 5.0) * 0.08 + 0.92;
    // Faixa de varredura luminosa subindo pela tela
    float sweep = smoothstep(0.0, 0.07, abs(fract(vUv.y - uTime * 0.16) - 0.5));
    float sweepGlow = (1.0 - sweep) * 0.32;

    // Borda luminosa da tela + Fresnel de ângulo
    vec2 edge = smoothstep(vec2(0.0), vec2(0.045), vUv) * smoothstep(vec2(0.0), vec2(0.045), 1.0 - vUv);
    float borderMask = 1.0 - edge.x * edge.y;
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(viewDir, normalize(vNormalView))), 1.8);

    vec3 baseCol = mix(tex.rgb, uAccent * 1.4, borderMask * 0.7);
    vec3 finalCol = (baseCol * scan + uAccent * (sweepGlow + fresnel * 0.45)) * uBoost;

    float alpha = clamp((tex.a * 0.82 + borderMask * 0.6 + sweepGlow * 0.35 + 0.14) * uOpacity, 0.0, 1.0);
    gl_FragColor = vec4(finalCol, alpha);
  }
`;

const HOLO_VOLUME_VERTEX = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec2 vUv;
  varying vec3 vLocalPos;

  void main() {
    vUv = uv;
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const HOLO_VOLUME_FRAGMENT = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec2 vUv;
  varying vec3 vLocalPos;

  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulseSpeed;

  void main() {
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(viewDir, normalize(vNormalView))), 2.1);
    float scan = sin(vLocalPos.y * 32.0 - uTime * uPulseSpeed) * 0.18 + 0.82;
    float pulse = 0.85 + 0.15 * sin(uTime * uPulseSpeed * 0.65);

    vec3 col = uColor * (0.65 + fresnel * 1.9) * scan * pulse;
    float alpha = clamp((0.18 + fresnel * 0.85) * uOpacity * scan, 0.0, 1.0);
    gl_FragColor = vec4(col, alpha);
  }
`;

const OPTICAL_FLOW_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const OPTICAL_FLOW_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uSpeed;
  uniform float uActive;

  void main() {
    // Pulsos de fibra óptica viajando continuamente pelos dutos da microcidade
    float flow1 = smoothstep(0.0, 0.14, 1.0 - abs(fract(vUv.x * 3.0 - uTime * uSpeed) - 0.5) * 2.0);
    float flow2 = smoothstep(0.0, 0.08, 1.0 - abs(fract(vUv.x * 7.0 - uTime * uSpeed * 1.45) - 0.5) * 2.0);
    float core = smoothstep(0.0, 0.35, 1.0 - abs(vUv.y - 0.5) * 2.0);
    float intensity = (0.28 + (flow1 * 0.9 + flow2 * 0.6) * (0.45 + uActive * 1.15)) * core;
    vec3 col = uColor * (1.2 + intensity * 1.6);
    float alpha = clamp(intensity * (0.45 + uActive * 0.55), 0.08, 0.98);
    gl_FragColor = vec4(col, alpha);
  }
`;

export interface HologramUniformController {
  uTime: { value: number };
  registerMaterial: (mat: THREE.ShaderMaterial) => void;
  registerTexture: (tex: THREE.Texture) => void;
  update: (elapsedSec: number) => void;
  dispose: () => void;
}

export function createHologramController(): HologramUniformController {
  const sharedTime = { value: 0 };
  const materials: THREE.ShaderMaterial[] = [];
  const textures: THREE.Texture[] = [];

  return {
    uTime: sharedTime,
    registerMaterial(mat) {
      materials.push(mat);
    },
    registerTexture(tex) {
      textures.push(tex);
    },
    update(elapsedSec) {
      sharedTime.value = elapsedSec;
    },
    dispose() {
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      materials.length = 0;
      textures.length = 0;
    },
  };
}

export function createHoloVolumeMaterial(
  controller: HologramUniformController,
  colorHex: number,
  opacity = 0.72,
  pulseSpeed = 4.0
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: HOLO_VOLUME_VERTEX,
    fragmentShader: HOLO_VOLUME_FRAGMENT,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: controller.uTime,
      uOpacity: { value: opacity },
      uPulseSpeed: { value: pulseSpeed },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  controller.registerMaterial(mat);
  return mat;
}

export function createOpticalFlowMaterial(
  controller: HologramUniformController,
  colorHex: number,
  speed = 0.55,
  active = 0.35
): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: OPTICAL_FLOW_VERTEX,
    fragmentShader: OPTICAL_FLOW_FRAGMENT,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uTime: controller.uTime,
      uSpeed: { value: speed },
      uActive: { value: active },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  controller.registerMaterial(mat);
  return mat;
}

/**
 * Desenha uma interface holográfica técnica nítida (512x288) com dados reais da etapa/planejamento
 */
export function drawHoloScreenCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    mode: HologramScreenMode;
    code: string;
    title: string;
    accentCss: string;
    progressPct: number;
    lines: string[];
  }
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Fundo escuro translúcido de projeção
  ctx.fillStyle = 'rgba(4, 9, 18, 0.78)';
  ctx.fillRect(0, 0, w, h);

  // Grade milimetrada
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Cabeçalho técnico
  ctx.fillStyle = opts.accentCss;
  ctx.globalAlpha = 0.2;
  ctx.fillRect(0, 0, w, 46);
  ctx.globalAlpha = 1;

  ctx.fillStyle = opts.accentCss;
  ctx.fillRect(0, 44, w, 2);

  ctx.font = '800 18px monospace';
  ctx.fillStyle = opts.accentCss;
  ctx.fillText(opts.code.toUpperCase(), 16, 29);

  ctx.font = '800 20px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(opts.title.slice(0, 26), 118, 29);

  // Gráfico especializado por departamento na metade esquerda/inferior
  if (opts.mode === 'audio') {
    // Espectrograma / Waveform neural
    ctx.fillStyle = opts.accentCss;
    for (let i = 0; i < 42; i++) {
      const amp = 16 + Math.abs(Math.sin(i * 0.48) * Math.cos(i * 0.21)) * 84;
      ctx.globalAlpha = 0.4 + (i % 3 === 0 ? 0.55 : 0.25);
      ctx.fillRect(18 + i * 11.2, 130 - amp / 2, 7, amp);
    }
    ctx.globalAlpha = 1;
  } else if (opts.mode === 'blueprint') {
    // Wireframe de arquitetura de cenas + cards de estilo/efeito
    ctx.strokeStyle = opts.accentCss;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const bx = 18 + i * 118;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.fillRect(bx, 62, 106, 68);
      ctx.strokeRect(bx, 62, 106, 68);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 12px monospace';
      ctx.fillText(`CENA 0${i + 1}`, bx + 10, 82);
      ctx.fillStyle = opts.accentCss;
      ctx.fillRect(bx + 10, 94, 84, 5);
      ctx.fillStyle = 'rgba(245, 184, 0, 0.65)';
      ctx.fillRect(bx + 10, 108, 56 + (i % 2) * 20, 5);
    }
  } else if (opts.mode === 'vfx') {
    // Matriz GPU / Render Tiles
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 6; col++) {
        const active = (r * 6 + col) / 18 <= Math.max(0.18, opts.progressPct / 100);
        ctx.fillStyle = active ? opts.accentCss : 'rgba(100, 116, 139, 0.25)';
        ctx.globalAlpha = active ? 0.55 : 0.35;
        ctx.fillRect(18 + col * 78, 62 + r * 34, 70, 26);
      }
    }
    ctx.globalAlpha = 1;
  } else if (opts.mode === 'audit') {
    // Medidor LUFS + Checklist determinístico
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
      ctx.fillRect(18, 60 + i * 22, 230, 16);
      ctx.fillStyle = opts.accentCss;
      ctx.fillRect(18, 60 + i * 22, 140 + ((i * 29) % 85), 16);
    }
    ctx.strokeStyle = opts.accentCss;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(390, 115, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (Math.max(15, opts.progressPct) / 100));
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 22px monospace';
    ctx.fillText(`${Math.round(opts.progressPct)}%`, 366, 123);
  } else if (opts.mode === 'orchestrator') {
    // Radar neural concêntrico da microcidade
    ctx.strokeStyle = opts.accentCss;
    ctx.lineWidth = 2;
    for (let r = 20; r <= 76; r += 18) {
      ctx.globalAlpha = 0.25 + (1 - r / 90) * 0.55;
      ctx.beginPath();
      ctx.arc(110, 152, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Barras de telemetria à direita
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = 'rgba(245, 184, 0, 0.2)';
      ctx.fillRect(216, 70 + i * 32, 272, 18);
      ctx.fillStyle = opts.accentCss;
      ctx.fillRect(216, 70 + i * 32, 90 + ((i * 53) % 175), 18);
    }
  } else {
    // Batch / Escala em lote
    ctx.fillStyle = 'rgba(245, 184, 0, 0.14)';
    ctx.fillRect(18, 62, w - 36, 54);
    ctx.fillStyle = opts.accentCss;
    ctx.fillRect(18, 108, ((w - 36) * Math.max(8, opts.progressPct)) / 100, 8);
    ctx.font = '800 24px monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${Math.round(opts.progressPct)}%`, 30, 96);
  }

  // Linhas de telemetria reais na base
  ctx.font = '700 15px monospace';
  const visibleLines = opts.lines.slice(0, 4);
  const startY = opts.mode === 'orchestrator' ? 245 : 186;
  visibleLines.forEach((line, idx) => {
    ctx.fillStyle = idx === 0 ? '#f8fafc' : '#cbd5e1';
    ctx.fillText(`> ${line.slice(0, 44)}`, 18, startY + idx * 24);
  });

  // Barra de progresso inferior
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fillRect(0, h - 10, w, 10);
  ctx.fillStyle = opts.accentCss;
  ctx.fillRect(0, h - 10, (w * Math.max(0, Math.min(100, opts.progressPct))) / 100, 10);
}

export interface HoloScreenHandle {
  material: THREE.ShaderMaterial;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  updateContent: (opts: {
    mode: HologramScreenMode;
    code: string;
    title: string;
    accentCss: string;
    accentHex: number;
    progressPct: number;
    lines: string[];
    boost?: number;
  }) => void;
}

export function createHoloScreenHandle(
  controller: HologramUniformController,
  initial: {
    mode: HologramScreenMode;
    code: string;
    title: string;
    accentCss: string;
    accentHex: number;
    progressPct: number;
    lines: string[];
  }
): HoloScreenHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  drawHoloScreenCanvas(canvas, initial);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  controller.registerTexture(texture);

  const material = new THREE.ShaderMaterial({
    vertexShader: HOLO_SCREEN_VERTEX,
    fragmentShader: HOLO_SCREEN_FRAGMENT,
    uniforms: {
      uMap: { value: texture },
      uAccent: { value: new THREE.Color(initial.accentHex) },
      uTime: controller.uTime,
      uOpacity: { value: 0.94 },
      uBoost: { value: 1.25 },
      uGlitch: { value: 0.55 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  controller.registerMaterial(material);

  return {
    material,
    canvas,
    texture,
    updateContent(opts) {
      drawHoloScreenCanvas(canvas, opts);
      texture.needsUpdate = true;
      (material.uniforms.uAccent.value as THREE.Color).setHex(opts.accentHex);
      if (typeof opts.boost === 'number') {
        material.uniforms.uBoost.value = opts.boost;
      }
    },
  };
}
