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
 * Desenha painel industrial 1024×576 de altíssima nitidez e contraste (100% legível!)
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

  ctx.fillStyle = 'rgba(7, 11, 19, 0.96)';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Cabeçalho limpo
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, 92);
  ctx.fillStyle = opts.accentCss;
  ctx.fillRect(0, 89, w, 4);
  ctx.fillRect(0, 0, 14, 92);

  ctx.font = '900 34px monospace';
  ctx.fillStyle = opts.accentCss;
  ctx.fillText(opts.code.toUpperCase(), 34, 58);

  ctx.font = '900 38px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(opts.title.slice(0, 26), 240, 60);

  // Visualização técnica no terço médio
  if (opts.mode === 'audio') {
    ctx.fillStyle = opts.accentCss;
    for (let i = 0; i < 48; i++) {
      const amp = 18 + Math.abs(Math.sin(i * 0.46) * Math.cos(i * 0.19)) * 112;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(36 + i * 19.8, 198 - amp / 2, 12, amp);
    }
    ctx.globalAlpha = 1;
  } else if (opts.mode === 'blueprint') {
    for (let i = 0; i < 4; i++) {
      const bx = 36 + i * 240;
      ctx.fillStyle = '#111b2d';
      ctx.fillRect(bx, 118, 218, 144);
      ctx.strokeStyle = opts.accentCss;
      ctx.lineWidth = 3;
      ctx.strokeRect(bx, 118, 218, 144);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '800 24px monospace';
      ctx.fillText(`CENA 0${i + 1}`, bx + 18, 158);
      ctx.fillStyle = opts.accentCss;
      ctx.fillRect(bx + 18, 182, 174, 10);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(bx + 18, 212, 120 + (i % 2) * 38, 10);
    }
  } else if (opts.mode === 'vfx') {
    for (let r = 0; r < 3; r++) {
      for (let col = 0; col < 6; col++) {
        const active = (r * 6 + col) / 18 <= Math.max(0.2, opts.progressPct / 100);
        ctx.fillStyle = active ? opts.accentCss : '#1e293b';
        ctx.globalAlpha = active ? 0.8 : 0.6;
        ctx.fillRect(36 + col * 160, 122 + r * 50, 144, 38);
      }
    }
    ctx.globalAlpha = 1;
  } else if (opts.mode === 'audit') {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = '#14202e';
      ctx.fillRect(36, 122 + i * 38, 560, 24);
      ctx.fillStyle = opts.accentCss;
      ctx.fillRect(36, 122 + i * 38, 290 + ((i * 63) % 240), 24);
    }
    ctx.strokeStyle = opts.accentCss;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(820, 195, 68, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (Math.max(10, opts.progressPct) / 100));
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 40px monospace';
    ctx.fillText(`${Math.round(opts.progressPct)}%`, 772, 208);
  } else {
    ctx.fillStyle = '#111827';
    ctx.fillRect(36, 122, w - 72, 122);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 122, w - 72, 122);
    ctx.fillStyle = opts.accentCss;
    ctx.fillRect(52, 202, ((w - 104) * Math.max(6, opts.progressPct)) / 100, 22);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px monospace';
    ctx.fillText(`${Math.round(opts.progressPct)}% CONCLUÍDO`, 56, 180);
  }

  // Bloco de linhas de dados reais (tipografia grande 30-32px!)
  ctx.fillStyle = '#0c1220';
  ctx.fillRect(32, 290, w - 64, 240);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 290, w - 64, 240);

  const visibleLines = opts.lines.slice(0, 4);
  visibleLines.forEach((line, idx) => {
    ctx.font = idx === 0 ? '800 32px monospace' : '700 28px monospace';
    ctx.fillStyle = idx === 0 ? '#f8fafc' : '#cbd5e1';
    ctx.fillText(`> ${line.slice(0, 42)}`, 52, 342 + idx * 52);
  });

  // Barra inferior de progresso
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, h - 18, w, 18);
  ctx.fillStyle = opts.accentCss;
  ctx.fillRect(0, h - 18, (w * Math.max(0, Math.min(100, opts.progressPct))) / 100, 18);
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
  canvas.width = 1024;
  canvas.height = 576;
  drawHoloScreenCanvas(canvas, initial);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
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
    side: THREE.DoubleSide,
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
