import * as THREE from 'three';
import type { MicrojobNodeStatus } from '@/lib/microjobs/types';
import type { HologramScreenMode } from './types';

/**
 * TELÕES LED ULTRA HD VERTICAIS FULL-SCREEN (768×1024) PARA PAREDES DO HEXÁGONO
 *
 * - Telão 1 (Esquerda): LOGS REAIS & TELEMETRIA — exibe dados reais da etapa/agente em alta definição.
 * - Telão 2 (Direita): ANIMAÇÃO DE FEEDBACK EM TEMPO REAL (GLSL 60 FPS) — exibe "EXECUTANDO TRABALHO",
 *   "AGUARDANDO TRABALHO", "TRABALHO CONCLUÍDO" etc. com anéis neurais, ondas de energia e radar
 *   animados diretamente na GPU para manter o telão vivo e nada monótono, sem brilho excessivo!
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
    float scan = sin(vUv.y * 420.0 - uTime * 2.0) * 0.008 + 0.992;
    float sweep = 1.0 - smoothstep(0.0, 0.03, abs(fract(vUv.y - uTime * 0.09) - 0.5));
    vec3 sweepTint = uAccent * (sweep * 0.05);

    vec2 edge = smoothstep(vec2(0.0), vec2(0.014), vUv) * smoothstep(vec2(0.0), vec2(0.014), 1.0 - vUv);
    float border = 1.0 - edge.x * edge.y;

    vec3 col = mix(tex.rgb * scan + sweepTint, uAccent * 0.72, border * 0.72);
    gl_FragColor = vec4(col, clamp(tex.a * uOpacity + border * 0.35, 0.0, 0.98));
  }
`;

/**
 * Shader Animado 60 FPS para o Telão Vertical Direito (Feedback de Execução / Espera)
 * `uStateMode`: 0 = aguardando (pending), 1 = executando (running), 2 = concluído (done),
 *               3 = aprovação (waiting_approval), 4 = erro (error)
 */
const LIVE_STATUS_TV_FRAGMENT = /* glsl */ `
  varying vec2 vUv;

  uniform sampler2D uMap;
  uniform vec3 uAccent;
  uniform float uTime;
  uniform float uStateMode;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    vec3 baseCol = tex.rgb;

    // Zona superior dedicada à animação vetorial em tempo real (vUv.y entre 0.50 e 0.86)
    vec2 center = vec2(0.5, 0.67);
    vec2 p = (vUv - center) * vec2(1.0, 1.333);
    float dist = length(p);
    float ang = atan(p.y, p.x);

    float animMask = smoothstep(0.24, 0.19, abs(vUv.y - 0.67)) * smoothstep(0.46, 0.40, abs(vUv.x - 0.5));
    vec3 fx = vec3(0.0);

    if (uStateMode > 0.5 && uStateMode < 1.5) {
      // EXECUTANDO TRABALHO: Ondas neurais rápidas + anéis rotativos de energia + pulso central
      float ring1 = smoothstep(0.016, 0.004, abs(dist - 0.24)) * (0.55 + 0.45 * sin(ang * 6.0 - uTime * 5.2));
      float ring2 = smoothstep(0.012, 0.003, abs(dist - 0.16)) * (0.5 + 0.5 * cos(ang * 4.0 + uTime * 4.0));
      float waveR = fract(uTime * 0.65);
      float pulseRing = smoothstep(0.025, 0.0, abs(dist - waveR * 0.34)) * (1.0 - waveR);
      float coreGlow = smoothstep(0.11, 0.0, dist) * (0.55 + 0.25 * sin(uTime * 7.5));
      float eqBar = smoothstep(0.04, 0.0, abs(vUv.y - (0.34 + 0.045 * sin(vUv.x * 28.0 - uTime * 6.5) * sin(vUv.x * 9.0 + uTime * 3.0))));
      fx += uAccent * (ring1 * 0.9 + ring2 * 0.75 + pulseRing * 0.85 + coreGlow * 0.65 + eqBar * 0.45);
    } else if (uStateMode > 1.5 && uStateMode < 2.5) {
      // CONCLUÍDO: Anel estável esmeralda + varredura suave de verificação
      float ringOk = smoothstep(0.014, 0.004, abs(dist - 0.22));
      float innerOk = smoothstep(0.009, 0.002, abs(dist - 0.15)) * (0.65 + 0.35 * sin(ang * 3.0 + uTime * 1.4));
      float sweep = smoothstep(0.04, 0.0, abs(vUv.y - (0.32 + fract(uTime * 0.22) * 0.40))) * 0.22;
      fx += uAccent * (ringOk * 0.72 + innerOk * 0.5 + sweep);
    } else if (uStateMode > 3.5) {
      // ERRO: Pulso de alerta rítmico
      float blink = 0.55 + 0.45 * sin(uTime * 7.0);
      float ringErr = smoothstep(0.018, 0.004, abs(dist - 0.23)) * blink;
      fx += uAccent * ringErr * 0.9;
    } else {
      // AGUARDANDO TRABALHO / APROVAÇÃO: Radar orbital calmo + respiração suave
      float radarAng = fract((ang / 6.2831853) - uTime * 0.28);
      float radarBeam = smoothstep(0.28, 0.0, radarAng) * smoothstep(0.29, 0.02, dist) * 0.35;
      float outerR = smoothstep(0.01, 0.003, abs(dist - 0.24)) * 0.55;
      float midR = smoothstep(0.008, 0.002, abs(dist - 0.14)) * (0.4 + 0.25 * sin(uTime * 2.2));
      float dotBreath = smoothstep(0.045, 0.0, dist) * (0.45 + 0.3 * sin(uTime * 2.4));
      fx += uAccent * (radarBeam + outerR + midR + dotBreath);
    }

    float scan = sin(vUv.y * 420.0 - uTime * 1.8) * 0.008 + 0.992;
    vec2 edge = smoothstep(vec2(0.0), vec2(0.012), vUv) * smoothstep(vec2(0.0), vec2(0.012), 1.0 - vUv);
    float border = 1.0 - edge.x * edge.y;

    vec3 col = mix(baseCol * scan + fx * animMask, uAccent * 0.72, border * 0.75);
    gl_FragColor = vec4(col, 0.98);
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

    vec3 col = uColor * (0.4 + fresnel * 0.78) * scan * pulse;
    float alpha = clamp((0.1 + fresnel * 0.45) * uOpacity, 0.0, 0.75);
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
    float level = (0.16 + flow * (0.3 + uActive * 0.48)) * core;
    vec3 col = uColor * (0.5 + level * 0.65);
    float alpha = clamp(level * (0.38 + uActive * 0.38), 0.08, 0.8);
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
  opacity = 0.45,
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

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let curr = '';
  for (const word of words) {
    const test = curr ? `${curr} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && curr) {
      lines.push(curr);
      curr = word;
    } else {
      curr = test;
    }
  }
  if (curr) lines.push(curr);
  return lines;
}

/**
 * TELÃO VERTICAL ESQUERDO HD (1024×1360): DASHBOARD DE TELEMETRIA & LOGS REAIS
 */
export function drawVerticalLogsScreenCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    mode: HologramScreenMode;
    code: string;
    title: string;
    subtitle: string;
    accentCss: string;
    progressPct: number;
    lines: string[];
    statusLabel?: string;
    engineLabel?: string;
    durationLabel?: string;
    subCountLabel?: string;
    artCountLabel?: string;
  }
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#060a12';
  ctx.fillRect(0, 0, w, h);

  // Cabeçalho alto contraste
  ctx.fillStyle = '#0d1424';
  ctx.fillRect(0, 0, w, 198);
  ctx.fillStyle = opts.accentCss;
  ctx.fillRect(0, 0, 18, 198);
  ctx.fillRect(0, 194, w, 4);

  ctx.font = '900 30px monospace';
  ctx.fillStyle = opts.accentCss;
  ctx.fillText(opts.code.toUpperCase(), 42, 54);

  // Badge de status à direita
  const stBadge = (opts.statusLabel || `${Math.round(opts.progressPct)}%`).toUpperCase();
  ctx.fillStyle = opts.accentCss;
  ctx.fillRect(w - 260, 24, 224, 46);
  ctx.font = '900 26px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#050810';
  ctx.textAlign = 'center';
  ctx.fillText(stBadge.slice(0, 12), w - 148, 56);
  ctx.textAlign = 'left';

  ctx.font = '900 46px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(opts.title.slice(0, 26), 42, 118);

  ctx.font = '600 28px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(opts.subtitle.slice(0, 42), 42, 166);

  // Grid 2x2 de Métricas Reais (se disponíveis)
  const cards = [
    { k: 'MOTOR / IA', v: opts.engineLabel || 'Núcleo Studio' },
    { k: 'DURAÇÃO / CICLO', v: opts.durationLabel || `${Math.round(opts.progressPct)}%` },
    { k: 'SUB-AGENTES', v: opts.subCountLabel || '—' },
    { k: 'ARTEFATOS', v: opts.artCountLabel || '—' },
  ];
  const cardW = (w - 96) / 2;
  const cardH = 112;
  cards.forEach((c, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = 36 + col * (cardW + 24);
    const cy = 222 + row * (cardH + 18);
    ctx.fillStyle = '#0c1322';
    ctx.fillRect(cx, cy, cardW, cardH);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.strokeRect(cx, cy, cardW, cardH);

    ctx.font = '800 21px monospace';
    ctx.fillStyle = '#64748b';
    ctx.fillText(c.k, cx + 20, cy + 38);

    ctx.font = '800 32px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(String(c.v).slice(0, 18), cx + 20, cy + 86);
  });

  // Bloco Console de Logs Reais com word-wrap nítido
  const logTop = 486;
  const logH = 660;
  ctx.fillStyle = '#090f1c';
  ctx.fillRect(36, logTop, w - 72, logH);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, logTop, w - 72, logH);

  ctx.fillStyle = '#111b2e';
  ctx.fillRect(36, logTop, w - 72, 56);
  ctx.font = '800 24px monospace';
  ctx.fillStyle = opts.accentCss;
  ctx.fillText('SAÍDA & LOGS REAIS DE EXECUÇÃO', 58, logTop + 37);

  ctx.font = '600 26px monospace';
  const wrappedLines: string[] = [];
  for (const raw of opts.lines) {
    const parts = wrapCanvasText(ctx, raw, w - 160);
    for (const p of parts) wrappedLines.push(p);
    if (wrappedLines.length >= 11) break;
  }

  wrappedLines.slice(0, 11).forEach((line, idx) => {
    const y = logTop + 104 + idx * 50;
    ctx.font = '700 22px monospace';
    ctx.fillStyle = '#475569';
    ctx.fillText(`${String(idx + 1).padStart(2, '0')}`, 56, y);

    ctx.font = idx === 0 ? '800 27px monospace' : '600 26px monospace';
    ctx.fillStyle = idx === 0 ? '#ffffff' : '#cbd5e1';
    ctx.fillText(line, 108, y);
  });

  // Rodapé de Progresso
  ctx.fillStyle = '#0d1424';
  ctx.fillRect(36, 1170, w - 72, 152);
  ctx.strokeStyle = '#1e293b';
  ctx.strokeRect(36, 1170, w - 72, 152);

  ctx.font = '800 28px monospace';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('PROGRESSO DA ETAPA', 64, 1222);
  ctx.font = '900 44px monospace';
  ctx.fillStyle = opts.accentCss;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(opts.progressPct)}%`, w - 64, 1226);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(64, 1254, w - 128, 34);
  ctx.fillStyle = opts.accentCss;
  ctx.fillRect(64, 1254, ((w - 128) * Math.max(4, Math.min(100, opts.progressPct))) / 100, 34);
}

/**
 * TELÃO VERTICAL DIREITO HD (1024×1360): TELEMETRIA GPU 60 FPS + ARTEFATOS REAIS
 */
export function drawVerticalStatusTvCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    code: string;
    title: string;
    status: MicrojobNodeStatus;
    accentCss: string;
    progressPct: number;
    artifactLines?: string[];
  }
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#060a12';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0d1424';
  ctx.fillRect(0, 0, w, 174);
  ctx.fillStyle = opts.accentCss;
  ctx.fillRect(0, 170, w, 4);

  ctx.font = '800 28px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`TELEMETRIA VISUAL · ${opts.code.toUpperCase()}`, 42, 56);

  const statusHeadline =
    opts.status === 'running'
      ? 'EXECUTANDO TRABALHO'
      : opts.status === 'done'
        ? 'TRABALHO CONCLUÍDO'
        : opts.status === 'waiting_approval'
          ? 'AGUARDANDO APROVAÇÃO'
          : opts.status === 'error'
            ? 'ALERTA DE ERRO'
            : 'AGUARDANDO TRABALHO';

  ctx.font = '900 48px Inter, system-ui, sans-serif';
  ctx.fillStyle = opts.accentCss;
  ctx.fillText(statusHeadline, 42, 126);

  // Moldura superior onde o shader GLSL anima a 60 FPS (y: 204..676)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 204, w - 84, 472);

  // Bloco inferior: Artefatos & Status Real (y: 708..1320)
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(42, 708, w - 84, 612);
  ctx.strokeStyle = '#1e293b';
  ctx.strokeRect(42, 708, w - 84, 612);

  ctx.font = '900 38px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(opts.title.slice(0, 26), 72, 774);

  ctx.font = '800 24px monospace';
  ctx.fillStyle = opts.accentCss;
  ctx.fillText('ARTEFATOS & ENTREGAS REAIS', 72, 830);

  const arts = (opts.artifactLines || []).slice(0, 4);
  if (arts.length === 0) {
    ctx.font = '600 28px monospace';
    ctx.fillStyle = '#64748b';
    ctx.fillText('Nenhum artefato gerado nesta etapa ainda.', 72, 912);
  } else {
    arts.forEach((line, idx) => {
      const ay = 898 + idx * 66;
      const isOff = line.includes('★');
      ctx.fillStyle = isOff ? 'rgba(16, 185, 129, 0.14)' : 'rgba(30, 41, 59, 0.55)';
      ctx.fillRect(72, ay - 36, w - 144, 52);
      ctx.font = isOff ? '800 28px monospace' : '600 26px monospace';
      ctx.fillStyle = isOff ? '#34d399' : '#e2e8f0';
      ctx.fillText(line.slice(0, 38), 90, ay);
    });
  }

  ctx.font = '900 66px monospace';
  ctx.fillStyle = opts.accentCss;
  ctx.fillText(`${Math.round(opts.progressPct)}%`, 72, 1268);

  ctx.font = '700 25px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('SINCRONIA EM TEMPO REAL · ATIVA', 290, 1258);
}

/**
 * TELÃO CENTRAL GIGANTE DO SUPER OCTÓGONO (1024×1360): MAPA EXECUTIVO DAS 11 ETAPAS
 */
export function drawOrchestratorMasterScreenCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    jobTitle: string;
    styleLabel: string;
    aspectRatio: string;
    executionMode: string;
    progressPct: number;
    stages: Array<{ code: string; label: string; status: MicrojobNodeStatus }>;
  }
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#050912';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0e1628';
  ctx.fillRect(0, 0, w, 224);
  ctx.fillStyle = '#f5b800';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, 220, w, 4);

  ctx.font = '900 30px monospace';
  ctx.fillStyle = '#f5b800';
  ctx.fillText('CORE-00 · COMANDO CENTRAL DO PROJETO', 44, 58);

  ctx.font = '900 48px Inter, system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(opts.jobTitle.slice(0, 26), 44, 124);

  ctx.font = '700 26px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(
    `ESTILO: ${opts.styleLabel.slice(0, 16)} · ${opts.aspectRatio} · ${opts.executionMode.toUpperCase()}`,
    44,
    180
  );

  // Lista real das etapas do Pipeline
  const statusColor = (st: MicrojobNodeStatus) =>
    st === 'done'
      ? '#10b981'
      : st === 'running'
        ? '#f5b800'
        : st === 'waiting_approval'
          ? '#38bdf8'
          : st === 'error'
            ? '#f43f5e'
            : '#475569';

  opts.stages.slice(0, 11).forEach((st, idx) => {
    const sy = 264 + idx * 84;
    const col = statusColor(st.status);
    ctx.fillStyle = st.status === 'running' ? 'rgba(245, 184, 0, 0.14)' : '#0b1220';
    ctx.fillRect(40, sy, w - 80, 68);
    ctx.strokeStyle = st.status === 'running' ? '#f5b800' : '#1e293b';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, sy, w - 80, 68);

    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(76, sy + 34, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '800 28px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(`${st.code} · ${st.label.slice(0, 24)}`, 110, sy + 43);

    ctx.font = '800 22px monospace';
    ctx.fillStyle = col;
    ctx.textAlign = 'right';
    ctx.fillText(st.status.toUpperCase(), w - 64, sy + 42);
    ctx.textAlign = 'left';
  });

  // Barra global inferior
  ctx.fillStyle = '#0d1424';
  ctx.fillRect(40, 1200, w - 80, 124);
  ctx.font = '900 32px monospace';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('PROGRESSO GLOBAL', 68, 1252);
  ctx.fillStyle = '#f5b800';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(opts.progressPct)}%`, w - 68, 1254);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(68, 1274, w - 136, 28);
  ctx.fillStyle = '#f5b800';
  ctx.fillRect(68, 1274, ((w - 136) * Math.max(4, Math.min(100, opts.progressPct))) / 100, 28);
}

function mapStatusToShaderMode(status: MicrojobNodeStatus): number {
  if (status === 'running') return 1.0;
  if (status === 'done') return 2.0;
  if (status === 'waiting_approval') return 3.0;
  if (status === 'error') return 4.0;
  return 0.0;
}

export interface VerticalLogsScreenHandle {
  material: THREE.ShaderMaterial;
  updateContent: (opts: {
    mode: HologramScreenMode;
    code: string;
    title: string;
    subtitle: string;
    accentCss: string;
    accentHex: number;
    progressPct: number;
    lines: string[];
    statusLabel?: string;
    engineLabel?: string;
    durationLabel?: string;
    subCountLabel?: string;
    artCountLabel?: string;
  }) => void;
}

export function createVerticalLogsScreenHandle(
  controller: HologramUniformController,
  initial: {
    mode: HologramScreenMode;
    code: string;
    title: string;
    subtitle: string;
    accentCss: string;
    accentHex: number;
    progressPct: number;
    lines: string[];
    statusLabel?: string;
    engineLabel?: string;
    durationLabel?: string;
    subCountLabel?: string;
    artCountLabel?: string;
  }
): VerticalLogsScreenHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1360;
  drawVerticalLogsScreenCanvas(canvas, initial);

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
      uOpacity: { value: 0.99 },
    },
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
    toneMapped: true,
  });
  controller.registerMaterial(material);

  return {
    material,
    updateContent(opts) {
      drawVerticalLogsScreenCanvas(canvas, opts);
      texture.needsUpdate = true;
      (material.uniforms.uAccent.value as THREE.Color).setHex(opts.accentHex);
    },
  };
}

export interface VerticalStatusTvHandle {
  material: THREE.ShaderMaterial;
  updateContent: (opts: {
    code: string;
    title: string;
    status: MicrojobNodeStatus;
    accentCss: string;
    accentHex: number;
    progressPct: number;
    artifactLines?: string[];
  }) => void;
}

export function createVerticalStatusTvHandle(
  controller: HologramUniformController,
  initial: {
    code: string;
    title: string;
    status: MicrojobNodeStatus;
    accentCss: string;
    accentHex: number;
    progressPct: number;
    artifactLines?: string[];
  }
): VerticalStatusTvHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1360;
  drawVerticalStatusTvCanvas(canvas, initial);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  controller.registerTexture(texture);

  const material = new THREE.ShaderMaterial({
    vertexShader: CRISP_DISPLAY_VERTEX,
    fragmentShader: LIVE_STATUS_TV_FRAGMENT,
    uniforms: {
      uMap: { value: texture },
      uAccent: { value: new THREE.Color(initial.accentHex) },
      uTime: controller.uTime,
      uStateMode: { value: mapStatusToShaderMode(initial.status) },
    },
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
    toneMapped: true,
  });
  controller.registerMaterial(material);

  return {
    material,
    updateContent(opts) {
      drawVerticalStatusTvCanvas(canvas, opts);
      texture.needsUpdate = true;
      (material.uniforms.uAccent.value as THREE.Color).setHex(opts.accentHex);
      material.uniforms.uStateMode.value = mapStatusToShaderMode(opts.status);
    },
  };
}

export interface OrchestratorMasterScreenHandle {
  material: THREE.ShaderMaterial;
  updateContent: (opts: {
    jobTitle: string;
    styleLabel: string;
    aspectRatio: string;
    executionMode: string;
    progressPct: number;
    stages: Array<{ code: string; label: string; status: MicrojobNodeStatus }>;
  }) => void;
}

export function createOrchestratorMasterScreenHandle(
  controller: HologramUniformController,
  initial: {
    jobTitle: string;
    styleLabel: string;
    aspectRatio: string;
    executionMode: string;
    progressPct: number;
    stages: Array<{ code: string; label: string; status: MicrojobNodeStatus }>;
  }
): OrchestratorMasterScreenHandle {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1360;
  drawOrchestratorMasterScreenCanvas(canvas, initial);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  controller.registerTexture(texture);

  const material = new THREE.ShaderMaterial({
    vertexShader: CRISP_DISPLAY_VERTEX,
    fragmentShader: CRISP_DISPLAY_FRAGMENT,
    uniforms: {
      uMap: { value: texture },
      uAccent: { value: new THREE.Color(0xf5b800) },
      uTime: controller.uTime,
      uOpacity: { value: 0.99 },
    },
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide,
    toneMapped: true,
  });
  controller.registerMaterial(material);

  return {
    material,
    updateContent(opts) {
      drawOrchestratorMasterScreenCanvas(canvas, opts);
      texture.needsUpdate = true;
    },
  };
}
