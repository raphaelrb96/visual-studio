import type {
  CharacterBlueprint,
  CharacterExpression,
  LipSyncViseme,
  RigPoseAngles,
} from './characters';
import type { SceneLightContext } from './environment-pipeline';
import {
  followThroughWave,
  hexToRgba,
  resolveDualBrandTokens,
  sanitizeSvgId,
  shadeHex,
  type Studio2DStyleProfile,
} from '@/lib/studio-2d';

type ResolvedDualBrandTokens = ReturnType<typeof resolveDualBrandTokens>;

export interface Studio2DCharacterRenderArgs {
  bp: CharacterBlueprint;
  pose: RigPoseAngles;
  viseme: LipSyncViseme;
  expression: CharacterExpression;
  framing: 'full-body-rig' | 'editorial-bust';
  brand: ResolvedDualBrandTokens;
  style: Studio2DStyleProfile;
  t: number;
  isSpeaking: boolean;
  includeStageBackdrop: boolean;
  sceneLight?: SceneLightContext | null;
}

function renderStudioMouth(
  viseme: LipSyncViseme,
  expression: CharacterExpression,
  cx: number,
  cy: number,
  glowGold = false
): string {
  const stroke = glowGold ? '#F6D365' : '#4A251B';
  const fill = glowGold ? '#F6D365' : '#8A2E2E';
  const tongue = '#F28482';
  switch (viseme) {
    case 'aa':
      return glowGold
        ? `<path d="M ${cx - 8} ${cy - 1} Q ${cx} ${cy + 8.5} ${cx + 8} ${cy - 1} Z" fill="${fill}"/>`
        : `<g>
             <path d="M ${cx - 7.5} ${cy - 1.5} Q ${cx} ${cy + 10} ${cx + 7.5} ${cy - 1.5} Z" fill="${fill}"/>
             <path d="M ${cx - 5.2} ${cy - 1.2} L ${cx + 5.2} ${cy - 1.2} L ${cx + 4.4} ${cy + 1.4} L ${cx - 4.4} ${cy + 1.4} Z" fill="#FFFFFF"/>
             <ellipse cx="${cx}" cy="${cy + 4.8}" rx="4" ry="2.2" fill="${tongue}"/>
           </g>`;
    case 'ee':
      return glowGold
        ? `<path d="M ${cx - 8.5} ${cy} Q ${cx} ${cy + 5} ${cx + 8.5} ${cy}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round"/>`
        : `<path d="M ${cx - 7.5} ${cy - 1} Q ${cx} ${cy + 6} ${cx + 7.5} ${cy - 1} Z" fill="#FFFFFF" stroke="${stroke}" stroke-width="1.2" stroke-linejoin="round"/>`;
    case 'ih':
      return `<rect x="${cx - 6.5}" y="${cy - 1.2}" width="13" height="4.5" rx="2.2" fill="${glowGold ? fill : '#FFFFFF'}"/>`;
    case 'oh':
      return `<ellipse cx="${cx}" cy="${cy + 1.5}" rx="4.4" ry="5.2" fill="${fill}"/>`;
    case 'ou':
      return `<circle cx="${cx}" cy="${cy + 1.5}" r="3.4" fill="${fill}"/>`;
    case 'sil':
    default: {
      if (expression === 'serious' || expression === 'focused') {
        return `<path d="M ${cx - 5.5} ${cy + 1} Q ${cx} ${cy + 1.4} ${cx + 5.5} ${cy + 1}" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>`;
      }
      if (expression === 'surprised') {
        return `<circle cx="${cx}" cy="${cy + 1.5}" r="3" fill="${fill}"/>`;
      }
      return `<path d="M ${cx - 6.5} ${cy - 0.5} Q ${cx} ${cy + 5} ${cx + 6.5} ${cy - 0.5}" fill="none" stroke="${stroke}" stroke-width="2.2" stroke-linecap="round"/>`;
    }
  }
}

function renderStudioSneaker(cx: number, cy: number, upperColor: string, soleColor: string, trimColor: string): string {
  return `
    <g transform="translate(${cx}, ${cy})">
      <path d="M -14 0 C -14 -8.5 -5 -11.5 4 -10.5 C 12.5 -9.5 16 -4 16 1.5 L -14 1.5 Z" fill="${upperColor}"/>
      <path d="M -14 1 L 16 1 C 16 5 13 6.5 9 6.5 L -10.5 6.5 C -13 6.5 -14 4.5 -14 1 Z" fill="${soleColor}"/>
      <path d="M -4 -9.5 L 3 -10 L 5 -6.5 L -2 -6 Z" fill="${trimColor}" opacity="0.85"/>
      <line x1="0" y1="-7.5" x2="6" y2="-5.8" stroke="${soleColor}" stroke-width="1.8" stroke-linecap="round"/>
      <line x1="2.5" y1="-4.5" x2="8.5" y2="-3" stroke="${soleColor}" stroke-width="1.8" stroke-linecap="round"/>
    </g>
  `;
}

function renderOrganicArm(
  sx: number,
  sy: number,
  upperDeg: number,
  forearmDeg: number,
  sleeveColor: string,
  cuffColor: string,
  handColor: string,
  isGlove = false,
  withMegaphone = false,
  goldColor = '#E6B94D',
  creamColor = '#F7F1E1'
): string {
  return `
    <g transform="translate(${sx}, ${sy}) rotate(${upperDeg})">
      <rect x="-7.5" y="-3" width="15" height="24" rx="7.5" fill="${sleeveColor}"/>
      <g transform="translate(0, 19) rotate(${forearmDeg})">
        <rect x="-6.5" y="-2" width="13" height="20" rx="6.5" fill="${shadeHex(sleeveColor, 0.05)}"/>
        <rect x="-7" y="12.5" width="14" height="5" rx="2.5" fill="${cuffColor}"/>
        ${
          isGlove
            ? `<g transform="translate(0, 22)">
                 <ellipse cx="0" cy="1" rx="8.5" ry="7.5" fill="${handColor}"/>
                 <circle cx="-6" cy="-1" r="3" fill="${handColor}"/>
                 <circle cx="5.5" cy="-1" r="2.8" fill="${handColor}"/>
               </g>`
            : `<g transform="translate(0, 21)">
                 <ellipse cx="0" cy="0" rx="6" ry="5.5" fill="${handColor}"/>
                 <circle cx="-4.2" cy="1" r="2.2" fill="${handColor}"/>
               </g>`
        }
        ${
          withMegaphone
            ? `<g transform="translate(10, 18) rotate(-24)">
                 <rect x="-3.5" y="4" width="6" height="11" rx="2.5" fill="#464B59"/>
                 <polygon points="0,-6 28,-17 28,11 0,2" fill="${creamColor}"/>
                 <polygon points="0,-6 28,-17 28,-9 0,-3" fill="#FFFFFF" opacity="0.5"/>
                 <ellipse cx="28" cy="-3" rx="4.5" ry="14" fill="#323642"/>
                 <ellipse cx="28" cy="-3" rx="3" ry="11.5" fill="#1C1F26"/>
                 <rect x="-4" y="-6.5" width="10" height="9" rx="3" fill="${goldColor}"/>
                 <ellipse cx="28" cy="-3" rx="4.5" ry="14" fill="none" stroke="${goldColor}" stroke-width="2.2"/>
               </g>`
            : ''
        }
      </g>
    </g>
  `;
}

export function isStudioBespokeArchetype(archetype: string): boolean {
  return (
    archetype === 'vt-director-chibi' ||
    archetype === 'vt-robot-camera' ||
    archetype === 'vt-fox-creator' ||
    archetype === 'vt-clapper-play'
  );
}

export function renderStudioBespokeCharacterSvg(args: Studio2DCharacterRenderArgs): string {
  const { bp, pose, viseme, expression, framing, brand, style, t, isSpeaking, includeStageBackdrop, sceneLight } = args;
  const uid = sanitizeSvgId(`vt-${bp.id}-${bp.archetype}`);

  const modeStr = String(style.mode || '');
  const geoMode = String(style.geometryMode || '');
  const isThermal = geoMode === 'thermal-ir';
  const isSilhouette = geoMode === 'sand-silhouette' || geoMode === 'rubber-hose';
  const isNeon = modeStr.includes('neon') || modeStr.includes('cyber');
  const isBlueprint = modeStr.includes('blueprint');
  const isSketch = geoMode === 'comic-cel' || modeStr.includes('sketch') || modeStr.includes('ink') || modeStr.includes('comic') || modeStr.includes('cartoon');
  const styleAccent = brand.primary || '#E6B94D';

  const gold = isThermal ? `url(#${uid}-thermal)` : isSilhouette ? '#18181B' : isNeon || isBlueprint ? styleAccent : '#E6B94D';
  const goldBright = isThermal ? '#FEF08A' : isSilhouette ? '#27272A' : isNeon || isBlueprint ? shadeHex(styleAccent, -0.15) : '#F6D365';
  const goldDeep = isThermal ? '#EC4899' : isSilhouette ? '#09090B' : isNeon || isBlueprint ? shadeHex(styleAccent, 0.25) : '#B88928';
  const charcoal = isThermal ? `url(#${uid}-thermal-dark)` : isSilhouette ? '#18181B' : isBlueprint ? '#102A4C' : '#2B2E38';
  const charcoalLight = isThermal ? '#EC4899' : isSilhouette ? '#27272A' : isBlueprint ? '#1B437A' : '#3A3E4C';
  const charcoalDark = isThermal ? '#3B0764' : isSilhouette ? '#09090B' : isBlueprint ? '#0A192F' : '#1C1E26';
  const cream = isThermal ? '#FEF08A' : isSilhouette ? '#F4F4F5' : '#F7F1E1';
  const foxOrange = isThermal ? `url(#${uid}-thermal)` : isSilhouette ? '#18181B' : '#E58A3C';
  const foxOrangeLight = isThermal ? '#F97316' : isSilhouette ? '#27272A' : '#F4A95A';
  const foxCream = isThermal ? '#FEF08A' : isSilhouette ? '#E4E4E7' : '#FBF2DE';
  const styleStrokeAttr = isSketch || isNeon || isBlueprint || isThermal
    ? `stroke="${isThermal ? '#F97316' : isNeon || isBlueprint ? styleAccent : '#241726'}" stroke-width="${isSketch ? 2.2 : 1.5}" stroke-linejoin="round" paint-order="stroke fill"`
    : '';

  const breathY = Math.sin(t * 2.4) * 1.4;
  const headBob = Math.sin(t * 2.4 + 0.5) * 1.1 + (isSpeaking ? Math.sin(t * 14) * 0.7 : 0);
  const tailSway = followThroughWave(t, 3.2, 0.7, 9);
  const earWiggle = Math.sin(t * 4.2) * 3.2;
  // Natural 4-stage blink every ~3.8s
  const blinkPhase = (t % 3.8);
  const isBlinking = blinkPhase > 3.62 && blinkPhase < 3.76;
  const eyeScaleY = isBlinking ? 0.14 : 1;

  const sceneKeyHex = sceneLight?.keyColor || '#FFF3E0';
  const sceneShadowHex = sceneLight?.shadowColor || '#5B5173';
  const sceneTintHex = sceneLight?.tintColor || goldBright;
  const sceneTintStrength = sceneLight?.tintStrength ?? 0.14;
  const lightSide = sceneLight?.lightSide || 'left';
  const rimDx = lightSide === 'right' ? 2 : -2;

  const viewBox = framing === 'editorial-bust' ? '26 18 188 184' : '0 6 240 284';
  const showLegs = framing === 'full-body-rig';

  const lLegRad = (pose.leftThighDeg * Math.PI) / 180;
  const lUpper = Math.max(10, Math.min(36, Math.abs(pose.leftUpperArmDeg) * 0.45 + 12));
  const lFore = Math.max(-18, Math.min(16, pose.leftForearmDeg * 0.4));
  const rUpper = -Math.max(10, Math.min(36, Math.abs(pose.rightUpperArmDeg) * 0.45 + 12));
  const rFore = Math.max(-16, Math.min(18, -pose.rightForearmDeg * 0.4));
  const rLegRad = (pose.rightThighDeg * Math.PI) / 180;
  const lFootX = 102 + Math.sin(lLegRad) * 32;
  const lFootY = 204 + Math.cos(lLegRad) * 32;
  const rFootX = 138 + Math.sin(rLegRad) * 32;
  const rFootY = 204 + Math.cos(rLegRad) * 32;

  let bodySvg = '';

  // ============================================================================
  // 01 — VITO (Micro-Diretor Humano Chibi: Boné, Fone Dourado, Hoodie + Megafone)
  // ============================================================================
  if (bp.archetype === 'vt-director-chibi') {
    const skin = '#F4C5A3';
    const skinShadow = '#E2A983';
    const hair = '#6B422B';

    bodySvg = `
      <g transform="translate(0, ${breathY})">
        ${
          showLegs
            ? `<g>
                 <line x1="106" y1="196" x2="${lFootX}" y2="${lFootY - 4}" stroke="${charcoalDark}" stroke-width="17" stroke-linecap="round"/>
                 <line x1="134" y1="196" x2="${rFootX}" y2="${rFootY - 4}" stroke="${charcoalDark}" stroke-width="17" stroke-linecap="round"/>
                 ${renderStudioSneaker(lFootX, lFootY, gold, cream, goldDeep)}
                 ${renderStudioSneaker(rFootX, rFootY, gold, cream, goldDeep)}
               </g>`
            : ''
        }

        <!-- Torso Hoodie -->
        <g>
          <path d="M 88 134 C 88 124 152 124 152 134 L 156 196 C 156 202 148 205 120 205 C 92 205 84 202 84 196 Z" fill="url(#${uid}-hoodie)"/>
          <path d="M 85 190 L 155 190 L 154 200 C 154 203 145 205 120 205 C 95 205 86 203 86 200 Z" fill="${gold}" opacity="0.9"/>
          <path d="M 96 128 Q 120 142 144 128 Q 134 120 120 120 Q 106 120 96 128 Z" fill="${charcoalDark}"/>
          <line x1="120" y1="135" x2="120" y2="190" stroke="${goldBright}" stroke-width="2" opacity="0.85"/>
          <line x1="111" y1="137" x2="111" y2="156" stroke="${goldBright}" stroke-width="2.2" stroke-linecap="round"/>
          <line x1="129" y1="137" x2="129" y2="156" stroke="${goldBright}" stroke-width="2.2" stroke-linecap="round"/>
          <path d="M 98 164 L 142 164 L 145 186 L 95 186 Z" fill="${charcoalDark}" opacity="0.45"/>
        </g>

        <!-- Braços à frente do tronco -->
        ${renderOrganicArm(88, 138, lUpper * 0.7, lFore * 0.6, charcoal, gold, skin, false, false, gold, cream)}
        ${renderOrganicArm(152, 138, -32, -38, charcoal, gold, skin, false, true, gold, cream)}

        <!-- Cabeça -->
        <g transform="translate(120, ${84 + headBob}) rotate(${pose.headTilt * 0.5})">
          <!-- Orelhas com detalhe interno -->
          <circle cx="-35" cy="6" r="8" fill="${skinShadow}"/>
          <circle cx="-35" cy="6" r="4.2" fill="${shadeHex(skinShadow, 0.18)}" opacity="0.7"/>
          <circle cx="35" cy="6" r="8" fill="${skinShadow}"/>
          <circle cx="35" cy="6" r="4.2" fill="${shadeHex(skinShadow, 0.18)}" opacity="0.7"/>

          <!-- Rosto -->
          <ellipse cx="0" cy="4" rx="35" ry="33" fill="url(#${uid}-skin)"/>
          <ellipse cx="-21" cy="12" rx="6.5" ry="3.5" fill="#F29489" opacity="0.38"/>
          <ellipse cx="21" cy="12" rx="6.5" ry="3.5" fill="#F29489" opacity="0.38"/>

          <!-- Cabelo saindo sob o boné -->
          <path d="M -33 -6 C -30 -20 -12 -24 0 -24 C 12 -24 30 -20 33 -6 C 24 -12 14 -14 4 -10 C -4 -14 -16 -13 -33 -6 Z" fill="${hair}"/>
          <path d="M -18 -14 Q -8 -7 2 -13" fill="none" stroke="${shadeHex(hair, 0.2)}" stroke-width="2" stroke-linecap="round"/>

          <!-- Olhos com piscada natural -->
          <g transform="translate(0, 5) scale(1, ${eyeScaleY})">
            <ellipse cx="-13" cy="0" rx="4.2" ry="5.6" fill="#231815"/>
            <circle cx="-14.3" cy="-2" r="1.6" fill="#FFFFFF"/>
            <circle cx="-11.5" cy="1.8" r="0.8" fill="#FFFFFF" opacity="0.65"/>
            <ellipse cx="13" cy="0" rx="4.2" ry="5.6" fill="#231815"/>
            <circle cx="11.7" cy="-2" r="1.6" fill="#FFFFFF"/>
            <circle cx="14.5" cy="1.8" r="0.8" fill="#FFFFFF" opacity="0.65"/>
          </g>

          <!-- Sobrancelhas -->
          <path d="M -19 -4 Q -13 -7 -7 -4" fill="none" stroke="${hair}" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M 7 -4 Q 13 -7 19 -4" fill="none" stroke="${hair}" stroke-width="2.4" stroke-linecap="round"/>

          <!-- Nariz e Boca -->
          <path d="M -1.5 11 Q 0 13 2 11" fill="none" stroke="${skinShadow}" stroke-width="1.8" stroke-linecap="round"/>
          ${renderStudioMouth(viseme, expression, 0, 19, false)}

          <!-- Boné -->
          <path d="M -35 -10 C -35 -36 -18 -46 0 -46 C 18 -46 35 -36 35 -10 Z" fill="url(#${uid}-cap)"/>
          <path d="M -26 -10 Q 8 -20 46 -6 Q 38 1 12 -4 Q -12 -6 -26 -10 Z" fill="${charcoalLight}"/>

          <!-- Fone Dourado por cima do boné -->
          <path d="M -39 2 C -41 -33 -20 -49 0 -49 C 20 -49 41 -33 39 2" fill="none" stroke="${gold}" stroke-width="6.5" stroke-linecap="round"/>
          <ellipse cx="-38" cy="5" rx="8.5" ry="13.5" fill="${gold}"/>
          <ellipse cx="-38" cy="5" rx="4.5" ry="8.5" fill="${goldDeep}"/>
          <ellipse cx="38" cy="5" rx="8.5" ry="13.5" fill="${gold}"/>
          <ellipse cx="38" cy="5" rx="4.5" ry="8.5" fill="${goldDeep}"/>
        </g>
      </g>
    `;
  }

  // ============================================================================
  // 02 — TUBO-01 (Micro-Robô Câmera IA)
  // ============================================================================
  else if (bp.archetype === 'vt-robot-camera') {
    bodySvg = `
      <g transform="translate(0, ${breathY})">
        ${
          showLegs
            ? `<g>
                 <rect x="97" y="192" width="16" height="36" rx="8" fill="${charcoalLight}"/>
                 <circle cx="105" cy="212" r="5" fill="${gold}"/>
                 <rect x="127" y="192" width="16" height="36" rx="8" fill="${charcoalLight}"/>
                 <circle cx="135" cy="212" r="5" fill="${gold}"/>
                 ${renderStudioSneaker(103, 232, charcoalLight, gold, goldBright)}
                 ${renderStudioSneaker(137, 232, charcoalLight, gold, goldBright)}
               </g>`
            : ''
        }

        <!-- Torso Metálico -->
        <g>
          <rect x="90" y="132" width="60" height="58" rx="18" fill="url(#${uid}-metal)"/>
          <rect x="96" y="182" width="48" height="12" rx="6" fill="${charcoalDark}"/>
          <!-- Placa peitoral dourada -->
          <rect x="103" y="144" width="34" height="18" rx="6" fill="${gold}"/>
          <rect x="107" y="148" width="26" height="10" rx="3.5" fill="${goldDeep}" opacity="0.55"/>
          <!-- Ombros dourados -->
          <circle cx="88" cy="142" r="9.5" fill="${gold}"/>
          <circle cx="152" cy="142" r="9.5" fill="${gold}"/>
        </g>

        <!-- Braços Robóticos -->
        ${renderOrganicArm(84, 144, lUpper * 0.7, lFore * 0.5, charcoalLight, gold, charcoalDark, false)}
        ${renderOrganicArm(156, 144, rUpper * 0.7, rFore * 0.5, charcoalLight, gold, charcoalDark, false)}

        <!-- Cabeça Capacete + Câmera + Antenas -->
        <g transform="translate(120, ${84 + headBob}) rotate(${pose.headTilt * 0.5})">
          <!-- Antena central -->
          <line x1="0" y1="-34" x2="0" y2="-48" stroke="${charcoalLight}" stroke-width="3.2" stroke-linecap="round"/>
          <circle cx="0" cy="-51" r="4.5" fill="${goldBright}"/>
          <!-- Antena lateral direita -->
          <line x1="39" y1="-6" x2="43" y2="-32" stroke="${charcoalLight}" stroke-width="2.8" stroke-linecap="round"/>
          <circle cx="43" cy="-35" r="4" fill="${goldBright}"/>

          <!-- Capacete -->
          <rect x="-41" y="-34" width="82" height="66" rx="25" fill="url(#${uid}-metal)"/>
          <!-- Pods laterais dourados -->
          <rect x="-47" y="-8" width="9" height="22" rx="4.5" fill="${gold}"/>
          <rect x="38" y="-8" width="9" height="22" rx="4.5" fill="${gold}"/>

          <!-- Lente da Câmera no topo -->
          <circle cx="0" cy="-26" r="10.5" fill="${charcoalDark}"/>
          <circle cx="0" cy="-26" r="7" fill="#182235"/>
          <circle cx="-2.2" cy="-28.2" r="2.2" fill="#8CD6FF" opacity="0.85"/>

          <!-- Visor LED -->
          <rect x="-30" y="-13" width="60" height="36" rx="14" fill="#12141B"/>
          <path d="M -24 -10 Q 0 -13 24 -10" fill="none" stroke="#FFFFFF" stroke-width="1.4" opacity="0.16" stroke-linecap="round"/>

          <!-- Olhos LED dourados brilhantes com piscada -->
          <g transform="translate(0, 3) scale(1, ${eyeScaleY})">
            <ellipse cx="-14" cy="0" rx="5.5" ry="7.5" fill="${goldBright}" filter="url(#${uid}-glow)"/>
            <ellipse cx="-14" cy="-2" rx="2.5" ry="3" fill="#FFF9E2" opacity="0.7"/>
            <ellipse cx="14" cy="0" rx="5.5" ry="7.5" fill="${goldBright}" filter="url(#${uid}-glow)"/>
            <ellipse cx="14" cy="-2" rx="2.5" ry="3" fill="#FFF9E2" opacity="0.7"/>
          </g>
          ${renderStudioMouth(viseme, expression, 0, 14, true)}
        </g>
      </g>
    `;
  }

  // ============================================================================
  // 03 — LUNO (Micro-Raposa Criativa com Capuz, Fone + Mic e Cauda)
  // ============================================================================
  else if (bp.archetype === 'vt-fox-creator') {
    bodySvg = `
      <g transform="translate(0, ${breathY})">
        <!-- Cauda fofa laranja com ponta creme -->
        <g transform="translate(148, 184) rotate(${tailSway})">
          <path d="M 0 0 C 26 -2 40 -22 34 -42 C 26 -36 20 -30 14 -24 C 8 -18 2 -12 0 0 Z" fill="url(#${uid}-fox)"/>
          <path d="M 24 -32 C 30 -37 33 -40 34 -42 C 36 -30 32 -20 26 -14 C 23 -20 22 -26 24 -32 Z" fill="${foxCream}"/>
        </g>

        ${
          showLegs
            ? `<g>
                 <line x1="106" y1="196" x2="${lFootX}" y2="${lFootY - 4}" stroke="${charcoalDark}" stroke-width="16" stroke-linecap="round"/>
                 <line x1="134" y1="196" x2="${rFootX}" y2="${rFootY - 4}" stroke="${charcoalDark}" stroke-width="16" stroke-linecap="round"/>
                 ${renderStudioSneaker(lFootX, lFootY, gold, cream, goldDeep)}
                 ${renderStudioSneaker(rFootX, rFootY, gold, cream, goldDeep)}
               </g>`
            : ''
        }

        <!-- Torso Hoodie -->
        <g>
          <path d="M 90 134 C 90 124 150 124 150 134 L 154 196 C 154 202 146 205 120 205 C 94 205 86 202 86 196 Z" fill="url(#${uid}-hoodie)"/>
          <path d="M 87 190 L 153 190 L 152 200 C 152 203 144 205 120 205 C 96 205 88 203 88 200 Z" fill="${gold}" opacity="0.9"/>
          <!-- Bolso canguru -->
          <path d="M 98 164 L 142 164 L 146 186 L 94 186 Z" fill="${charcoalDark}" opacity="0.6"/>
          <line x1="112" y1="137" x2="112" y2="155" stroke="${goldBright}" stroke-width="2" stroke-linecap="round"/>
          <line x1="128" y1="137" x2="128" y2="155" stroke="${goldBright}" stroke-width="2" stroke-linecap="round"/>
        </g>

        <!-- Braços à frente -->
        ${renderOrganicArm(90, 138, lUpper * 0.65, lFore * 0.5, charcoal, gold, foxOrange)}
        ${renderOrganicArm(150, 138, rUpper * 0.65, rFore * 0.5, charcoal, gold, foxOrange)}

        <!-- Cabeça dentro do Capuz -->
        <g transform="translate(120, ${84 + headBob}) rotate(${pose.headTilt * 0.5})">
          <!-- Orelhas de raposa saindo do capuz -->
          <g transform="translate(-26, -24) rotate(${-10 + earWiggle * 0.4})">
            <polygon points="-14,8 -6,-26 14,2" fill="${foxOrange}"/>
            <polygon points="-8,4 -4,-17 8,0" fill="${foxCream}"/>
          </g>
          <g transform="translate(26, -24) rotate(${10 - earWiggle * 0.4})">
            <polygon points="14,8 6,-26 -14,2" fill="${foxOrange}"/>
            <polygon points="8,4 4,-17 -8,0" fill="${foxCream}"/>
          </g>

          <!-- Capuz escuro envolvendo a cabeça -->
          <circle cx="0" cy="2" r="39" fill="${charcoalDark}"/>
          <circle cx="0" cy="3" r="34" fill="url(#${uid}-fox)"/>

          <!-- Bochechas e focinho creme -->
          <path d="M -33 6 C -26 24 -12 32 0 32 C 12 32 26 24 33 6 C 24 12 12 6 0 11 C -12 6 -24 12 -33 6 Z" fill="${foxCream}"/>

          <!-- Olhos com piscada natural -->
          <g transform="translate(0, 2) scale(1, ${eyeScaleY})">
            <ellipse cx="-14" cy="0" rx="4.2" ry="5.4" fill="#1F1815"/>
            <circle cx="-15.2" cy="-2" r="1.6" fill="#FFFFFF"/>
            <circle cx="-12.5" cy="1.6" r="0.8" fill="#FFFFFF" opacity="0.65"/>
            <ellipse cx="14" cy="0" rx="4.2" ry="5.4" fill="#1F1815"/>
            <circle cx="12.8" cy="-2" r="1.6" fill="#FFFFFF"/>
            <circle cx="15.5" cy="1.6" r="0.8" fill="#FFFFFF" opacity="0.65"/>
          </g>

          <!-- Focinho e boca -->
          <ellipse cx="0" cy="12" rx="4.2" ry="3" fill="#1D1E22"/>
          <circle cx="-1" cy="11.2" r="1" fill="#FFFFFF" opacity="0.6"/>
          ${renderStudioMouth(viseme, expression, 0, 19, false)}

          <!-- Headset + Microfone -->
          <path d="M -38 2 C -40 -30 -20 -42 0 -42 C 20 -42 40 -30 38 2" fill="none" stroke="${charcoalLight}" stroke-width="5.5" stroke-linecap="round"/>
          <ellipse cx="-38" cy="4" rx="7.5" ry="12" fill="${gold}"/>
          <ellipse cx="38" cy="4" rx="7.5" ry="12" fill="${gold}"/>
          <path d="M 38 10 Q 32 24 14 23" fill="none" stroke="${charcoalLight}" stroke-width="2.6" stroke-linecap="round"/>
          <ellipse cx="12" cy="23" rx="3.5" ry="2.2" fill="${charcoalDark}"/>
        </g>
      </g>
    `;
  }

  // ============================================================================
  // 04 — CLAP (Micro-Claquete Play com Braços/Luvas Brancas e Tênis)
  // ============================================================================
  else {
    const clapOpenAngle = -14 + Math.sin(t * 3.1) * 4;
    bodySvg = `
      <g transform="translate(0, ${breathY})">
        ${
          showLegs
            ? `<g>
                 <line x1="104" y1="184" x2="${lFootX}" y2="${lFootY - 4}" stroke="${charcoalDark}" stroke-width="11" stroke-linecap="round"/>
                 <line x1="136" y1="184" x2="${rFootX}" y2="${rFootY - 4}" stroke="${charcoalDark}" stroke-width="11" stroke-linecap="round"/>
                 ${renderStudioSneaker(lFootX, lFootY, charcoalDark, cream, gold)}
                 ${renderStudioSneaker(rFootX, rFootY, charcoalDark, cream, gold)}
               </g>`
            : ''
        }

        <!-- Braços com luvas brancas -->
        ${renderOrganicArm(72, 134, 42, 34, charcoalDark, charcoalDark, cream, true)}
        ${renderOrganicArm(168, 134, rUpper * 0.7, rFore * 0.5, charcoalDark, charcoalDark, cream, true)}

        <!-- Corpo Claquete -->
        <g transform="translate(120, ${130 + headBob * 0.6})">
          <!-- Haste superior articulada -->
          <g transform="translate(-44, -36) rotate(${clapOpenAngle})">
            <rect x="0" y="-14" width="88" height="14" rx="4" fill="${charcoal}"/>
            <polygon points="10,-14 22,-14 14,0 2,0" fill="${gold}"/>
            <polygon points="32,-14 44,-14 36,0 24,0" fill="${gold}"/>
            <polygon points="54,-14 66,-14 58,0 46,0" fill="${gold}"/>
            <polygon points="76,-14 86,-14 78,0 68,0" fill="${gold}"/>
          </g>

          <!-- Base da claquete -->
          <rect x="-46" y="-32" width="92" height="78" rx="10" fill="url(#${uid}-hoodie)"/>
          <!-- Barra listrada -->
          <rect x="-46" y="-32" width="92" height="14" rx="4" fill="${charcoalDark}"/>
          <polygon points="-36,-32 -24,-32 -32,-18 -44,-18" fill="${gold}"/>
          <polygon points="-14,-32 -2,-32 -10,-18 -22,-18" fill="${gold}"/>
          <polygon points="8,-32 20,-32 12,-18 0,-18" fill="${gold}"/>
          <polygon points="30,-32 42,-32 34,-18 22,-18" fill="${gold}"/>

          <!-- Olhos brancos ovais com sobrancelhas e piscada -->
          <path d="M -27 -8 Q -20 -13 -13 -8" fill="none" stroke="${goldBright}" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M 13 -8 Q 20 -13 27 -8" fill="none" stroke="${goldBright}" stroke-width="2.4" stroke-linecap="round"/>

          <g transform="translate(0, 6) scale(1, ${eyeScaleY})">
            <ellipse cx="-20" cy="0" rx="8.5" ry="11.5" fill="#FFFFFF"/>
            <circle cx="-18" cy="0" r="4.6" fill="#181A22"/>
            <circle cx="-19.5" cy="-2" r="1.6" fill="#FFFFFF"/>

            <ellipse cx="20" cy="0" rx="8.5" ry="11.5" fill="#FFFFFF"/>
            <circle cx="18" cy="0" r="4.6" fill="#181A22"/>
            <circle cx="16.5" cy="-2" r="1.6" fill="#FFFFFF"/>
          </g>
          <!-- Rebite da dobradiça da claquete -->
          <circle cx="-39" cy="-25" r="2.2" fill="${goldBright}"/>

          <!-- Botão Play dourado brilhante no centro -->
          <polygon points="-10,-2 14,10 -10,22" fill="url(#${uid}-gold)" filter="url(#${uid}-glow)"/>
        </g>
      </g>
    `;
  }

  const backdrop = includeStageBackdrop
    ? `<rect x="0" y="0" width="240" height="296" fill="transparent"/>`
    : '';

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="100%" height="100%" data-studio-2d="true" data-style-mode="${style.mode}">
      <defs>
        <linearGradient id="${uid}-thermal" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#3B0764"/>
          <stop offset="45%" stop-color="#EC4899"/>
          <stop offset="78%" stop-color="#F97316"/>
          <stop offset="100%" stop-color="#FEF08A"/>
        </linearGradient>
        <linearGradient id="${uid}-thermal-dark" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stop-color="#1E0538"/>
          <stop offset="55%" stop-color="#9D174D"/>
          <stop offset="100%" stop-color="#EA580C"/>
        </linearGradient>
        <linearGradient id="${uid}-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${goldBright}"/>
          <stop offset="100%" stop-color="${goldDeep}"/>
        </linearGradient>
        <linearGradient id="${uid}-hoodie" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${charcoalLight}"/>
          <stop offset="100%" stop-color="${charcoalDark}"/>
        </linearGradient>
        <linearGradient id="${uid}-cap" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${charcoalLight}"/>
          <stop offset="100%" stop-color="${charcoalDark}"/>
        </linearGradient>
        <linearGradient id="${uid}-metal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#4B5060"/>
          <stop offset="100%" stop-color="#282B35"/>
        </linearGradient>
        <linearGradient id="${uid}-skin" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#FAD4B8"/>
          <stop offset="100%" stop-color="#EBB48F"/>
        </linearGradient>
        <linearGradient id="${uid}-fox" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${foxOrangeLight}"/>
          <stop offset="100%" stop-color="${foxOrange}"/>
        </linearGradient>
        <filter id="${uid}-glow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.5" result="blur"/>
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
        <filter id="${uid}-shadow" x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="${rimDx}" dy="3" stdDeviation="2.5" flood-color="${hexToRgba(sceneShadowHex, 0.25)}"/>
        </filter>
      </defs>
      ${backdrop}
      <!-- Sombra de chão -->
      <ellipse cx="120" cy="242" rx="44" ry="8" fill="${hexToRgba(sceneShadowHex, 0.34)}"/>
      <!-- Tint de luz da cena + estilo ativo -->
      <g filter="url(#${uid}-shadow)" ${styleStrokeAttr}>
        ${bodySvg}
      </g>
      <circle cx="120" cy="120" r="100" fill="${hexToRgba(sceneKeyHex, sceneTintStrength * 0.1)}" pointer-events="none"/>
      <circle cx="120" cy="120" r="100" fill="${hexToRgba(sceneTintHex, sceneTintStrength * 0.06)}" pointer-events="none"/>
    </svg>
  `;
}
