import * as THREE from 'three';
import type { HologramScreenMode } from './types';

/**
 * Painéis Holográficos Industriais Ultra-Legíveis (v2 — ZERO estouramento de brilho!)
 *
 * - Usa `NormalBlending` + `toneMapped: true` + fundo de vidro escuro de alto contraste
 *   para que 100% dos textos, métricas, estilo, cenas e efeitos sejam perfeitamente legíveis.
 * - Efeitos Fresnel e scanlines são calibrados com sutileza cinematográfica.
 */

const CRISP_DISPLAY_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CRISP_DISPLAY_FRAGMENT = /* glsl */ `
  varying vec2 vUv;

  uniform sampler2D uMap;
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uOpacity;

  void main() {
    vec4 tex = texture2D(uMap, vUv);

    // Scanline ultra-sutil (3% — nunca atrapalha leitura!)
    float scan = sin(vUv.y * 260.0 - uTime * 2.5) * 0.025 + 0.975;

    // Linha fina de varredura quase transparente
    float sweep = 1.0 - smoothstep(0.0, 0.035, abs(fract(vUv.y - uTime * 0.11) - 0.5));
    vec3 sweepTint = uAccent * (sweep * 0.09);

    // Moldura nítida na borda do painel
    vec2 edge = smoothstep(vec2(0.0), vec2(0.018), vUv) * smoothstep(vec2(0.0), vec2(0.018), 1.0 - vUv);
    float border = 1.0 - edge.x * edge.y;

    vec3 col = mix(tex.rgb * scan + sweepTint, uAccent * 0.85, border * 0.75);
    gl_FragColor = vec4(col, clamp(tex.a * uOpacity + border * 0.4, 0.0, 0.96));
  }
`;

const HOLO_VOLUME_VERTEX = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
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
  varying vec3 vLocalPos;

  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulseSpeed;

  void main() {
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - abs(dot(viewDir, normalize(vNormalView))), 2.2);
    float scan = sin(vLocalPos.y * 28.0 - uTime * uPulseSpeed) * 0.1 + 0.9;
    float pulse = 0.88 + 0.12 * sin(uTime * uPulseSpeed * 0.5);

    vec3 col = uColor * (0.45 + fresnel * 0.95) * scan * pulse;
    float alpha = clamp((0.12 + fresnel * 0.55) * uOpacity, 0.0, 0.85);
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
    float flow = smoothstep(0.0, 0.18, 1.0 - abs(fract(vUv.x * 4.0 - uTime * uSpeed) - 0.5) * 2.0);
    float core = smoothstep(0.0, 0.42, 1.0 - abs(vUv.y - 0.5) * 2.0);
    float level = (0.18 + flow * (0.35 + uActive * 0.55)) * core;
    vec3 col = uColor * (0.55 + level * 0.75);
    float alpha = clamp(level * (0.4 + uActive * 0.42), 0.08, 0.85);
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
  opacity = 0.5,
  pulseSpeed = 3.0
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
    toneMapped: true,
  });
  controller.registerMaterial(mat);
  return mat;
}

export function createOpticalFlowMaterial(
  controller: HologramUniformController,
  colorHex: number,
  speed = 0.45,
  active = 0.3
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
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
  controller.registerMaterial(mat);
  return mat;
}

/**
 * Desenha painel industrial 768×432 de altíssima nitidez e contraste (100% legível!)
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

  // Fundo escuro fosco (garante contraste perfeito sobre qualquer ângulo da cena)
  ctx.fillStyle = 'rgba(7, 11, 19, 0.94)';
  ctx.fillRect(0, 0, w, h);

  // Grade técnica muito discreta
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Cabeçalho limpo
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, 70);
  ctx.fillStyle = opts.accentCss;
  ctx.fillRect(0, 68, w, 3);
  ctx.fillRect(0, 0, 10, 70);

  ctx.font = '800 26px monospace';
  ctx.fillStyle = opts.accentCss;
  ctx.fillText(opts.code.toUpperCase(), 26, 44);

  ctx.font = '900 28px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(opts.title.slice(0, 28), 186, 45);

  // Visualização técnica moderada no terço médio (y = 88..210)
  if (opts.mode === 'audio') {
    ctx.fillStyle = opts.accentCss;
    for (let i = 0; i < 48; i++) {
      const amp = 14 + Math.abs(Math.sin(i * 0.46) * Math.cos(i * 0.19)) * 84;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(28 + i * 14.8, 150 - amp / 2, 9, amp);
    }
    ctx.globalAlpha = 1;
  } else if (opts.mode === 'blueprint') {
    for (let i = 0; i < 4; i++) {
      const bx = 28 + i * 180;
      ctx.fillStyle = '#111b2d';
      ctx.fillRect(bx, 90, 162, 108);
      ctx.strokeStyle = opts.accentCss;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, 90, 162, 108);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 18px monospace';
      ctx.fillText(`CENA 0${i + 1}`, bx + 14, 120);
      ctx.fillStyle = opts.accentCss;
      ctx.fillRect(bx + 14, 138, 126, 8);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(bx + 14, 160, 88 + (i % 2) * 30, 8);
    }
  } else if (opts.mode === 'vfx') {
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 6; col++) {
        const active = (r * 6 + col) / 18 <= Math.max(0.2, opts.progressPct / 100);
        ctx.fillStyle = active ? opts.accentCss : '#1e293b';
        ctx.globalAlpha = active ? 0.78 : 0.6;
        ctx.fillRect(28 + col * 120, 92 + r * 38, 108, 28);
      }
    }
    ctx.globalAlpha = 1;
  } else if (opts.mode === 'audit') {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#14202e';
      ctx.fillRect(28, 92 + i * 28, 420, 18);
      ctx.fillStyle = opts.accentCss;
      ctx.fillRect(28, 92 + i * 28, 220 + ((i * 47) % 180), 18);
    }
    ctx.strokeStyle = opts.accentCss;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(610, 146, 52, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (Math.max(10, opts.progressPct) / 100));
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 30px monospace';
    ctx.fillText(`${Math.round(opts.progressPct)}%`, 574, 157);
  } else {
    // Batch / Orchestrator
    ctx.fillStyle = '#111827';
    ctx.fillRect(28, 92, w - 56, 92);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 92, w - 56, 92);
    ctx.fillStyle = opts.accentCss;
    ctx.fillRect(40, 152, ((w - 80) * Math.max(6, opts.progressPct)) / 100, 16);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 34px monospace';
    ctx.fillText(`${Math.round(opts.progressPct)}% CONCLUÍDO`, 42, 136);
  }

  // Bloco de linhas de dados reais (tipografia grande e nítida!)
  ctx.fillStyle = '#0c1220';
  ctx.fillRect(24, 218, w - 48, 178);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 218, w - 48, 178);

  const visibleLines = opts.lines.slice(0, 4);
  visibleLines.forEach((line, idx) => {
    ctx.font = idx === 0 ? '800 24px monospace' : '700 22px monospace';
    ctx.fillStyle = idx === 0 ? '#f8fafc' : '#cbd5e1';
    ctx.fillText(`> ${line.slice(0, 42)}`, 40, 256 + idx * 40);
  });

  // Barra inferior de progresso
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, h - 14, w, 14);
  ctx.fillStyle = opts.accentCss;
  ctx.fillRect(0, h - 14, (w * Math.max(0, Math.min(100, opts.progressPct))) / 100, 14);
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
  canvas.width = 768;
  canvas.height = 432;
  drawHoloScreenCanvas(canvas, initial);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  controller.registerTexture(texture);

  const material = new THREE.ShaderMaterial({
    vertexShader: CRISP_DISPLAY_VERTEX,
    fragmentShader: CRISP_DISPLAY_FRAGMENT,
    uniforms: {
      uMap: { value: texture },
      uAccent: { value: new THREE.Color(initial.accentHex) },
      uTime: controller.uTime,
      uOpacity: { value: 0.96 },
    },
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: true,
    side: THREE.FrontSide,
    toneMapped: true,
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
    },
  };
}
