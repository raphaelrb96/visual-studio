import type { CharacterArchetype, CharacterBlueprint } from './characters';
import type { EnvironmentBlueprint, EnvironmentPresetId } from './environments';
import type { ProceduralObjectBlueprint, ProceduralObjectKind } from './objects';

const VALID_OBJECT_KINDS = new Set<ProceduralObjectKind>([
  'prop-laptop',
  'prop-rocket',
  'prop-microphone',
  'prop-book',
  'prop-cinema-camera',
  'prop-planet-rings',
  'prop-smartphone',
  'prop-chart-card',
  'prop-trophy',
  'prop-gear-system',
  'prop-spaceship',
  'prop-studio-desk',
  'prop-geometric-totem',
  'prop-megaphone',
  'prop-clapperboard',
  'prop-lightbulb',
  'prop-checklist',
  'prop-pix-card',
  'prop-dry-erase-marker',
  'prop-forensic-loupe',
  'prop-stopwatch-hud',
  'prop-dossier-folder',
  'prop-magnet-pin',
  'prop-cutaway-engine',
  'prop-custom-svg',
]);

const VALID_CHARACTER_ARCHETYPES = new Set<CharacterArchetype>([
  'cat-mascot',
  'narrator-pro',
  'executive-host',
  'robot-ai-assistant',
  'cartoon-creator',
  'detective-noir',
  'astronaut-explorer',
  'teacher-mentor',
  'cyber-hacker',
  'creative-designer',
  'fox-mascot',
  'minimal-mascot',
  'stick-explainer',
  'blob-agent',
  'shadow-artisan',
  'micro-clapper-play',
  'vt-director-chibi',
  'vt-robot-camera',
  'vt-fox-creator',
  'vt-clapper-play',
]);

const VALID_ENV_PRESETS = new Set<EnvironmentPresetId>([
  'minimal-dark-studio',
  'editorial-paper',
  'blueprint-grid',
  'infinity-cyclorama',
  'cinema-bokeh',
  'minimal-collage-layers',
  'ai-scenic-25d',
  'whiteboard-glossy',
  'chalkboard-studio',
  'archive-lighttable',
  'crt-phosphor-grid',
  'paper-lightbox',
  'studio-editorial',
  'night-city-parallax',
  'cartoon-forest',
  'deep-space-nebula',
  'documentary-desert',
  'cyber-grid-lab',
  'modern-office',
  'podcast-stage',
  'noir-rain-alley',
  'low-poly-mountains',
]);

function unwrapPatch(raw: Record<string, unknown> | null | undefined): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const inner =
    (raw.proposedPatch as Record<string, unknown> | undefined) ||
    (raw.world as Record<string, unknown> | undefined) ||
    (raw.character as Record<string, unknown> | undefined) ||
    (raw.object as Record<string, unknown> | undefined) ||
    (raw.blueprint as Record<string, unknown> | undefined);
  if (inner && typeof inner === 'object') {
    return { ...raw, ...inner };
  }
  return { ...raw };
}

function cleanPlaceholderSummary(summary: unknown, fallback: string): string {
  const s = typeof summary === 'string' ? summary.trim() : '';
  if (
    !s ||
    /resumo das (alterações|melhorias) no (objeto|personagem|ambiente)/i.test(s)
  ) {
    return fallback;
  }
  return s;
}

export function inferProceduralObjectKind(
  rawKind: unknown,
  contextText: string
): ProceduralObjectKind {
  const direct = String(rawKind || '').trim() as ProceduralObjectKind;
  if (VALID_OBJECT_KINDS.has(direct)) return direct;

  const t = contextText.toLowerCase();
  if (/laptop|notebook|macbook|computador|pc/.test(t)) return 'prop-laptop';
  if (/microfone|microphone|\bmic\b|condensador|podcast/.test(t)) return 'prop-microphone';
  if (/painel|gráfico|grafico|chart|crescimento|analytics|analítico|analitico|métrica|metrica|dashboard/.test(t))
    return 'prop-chart-card';
  if (/câmera|camera|cinema|lente|filmadora/.test(t)) return 'prop-cinema-camera';
  if (/foguete|rocket|lançamento|decolagem/.test(t)) return 'prop-rocket';
  if (/celular|smartphone|iphone|telefone|mobile|tela/.test(t)) return 'prop-smartphone';
  if (/troféu|trofeu|trophy|prêmio|premio|taça/.test(t)) return 'prop-trophy';
  if (/engrenagem|gear|sistema|código|codigo|automação|automacao/.test(t)) return 'prop-gear-system';
  if (/mesa|desk|bancada|setup/.test(t)) return 'prop-studio-desk';
  if (/megafone|megaphone|anúncio|anuncio|alerta/.test(t)) return 'prop-megaphone';
  if (/claquete|clapper|cena|filme/.test(t)) return 'prop-clapperboard';
  if (/lâmpada|lampada|lightbulb|ideia|insight/.test(t)) return 'prop-lightbulb';
  if (/checklist|lista|tarefa|check/.test(t)) return 'prop-checklist';
  if (/pix|cartão|cartao|dinheiro|pagamento|finança/.test(t)) return 'prop-pix-card';
  if (/lupa|loupe|forense|busca|pesquisa|investiga/.test(t)) return 'prop-forensic-loupe';
  if (/cronômetro|cronometro|relógio|relogio|stopwatch|tempo|timer/.test(t)) return 'prop-stopwatch-hud';
  if (/pasta|dossiê|dossie|arquivo|folder|documento/.test(t)) return 'prop-dossier-folder';
  if (/livro|book|caderno|manual|guia/.test(t)) return 'prop-book';
  if (/planeta|planet|órbita|orbita|saturno/.test(t)) return 'prop-planet-rings';
  if (/nave|spaceship|espacial/.test(t)) return 'prop-spaceship';
  if (/motor|engine|turbina/.test(t)) return 'prop-cutaway-engine';
  if (/ímã|ima|magnet|pin/.test(t)) return 'prop-magnet-pin';
  if (/caneta|marcador|marker|pincel/.test(t)) return 'prop-dry-erase-marker';
  return 'prop-geometric-totem';
}

export function inferCharacterArchetype(
  rawArchetype: unknown,
  contextText: string
): CharacterArchetype {
  const direct = String(rawArchetype || '').trim() as CharacterArchetype;
  if (VALID_CHARACTER_ARCHETYPES.has(direct)) return direct;

  const t = contextText.toLowerCase();
  if (/raposa|fox/.test(t)) return 'fox-mascot';
  if (/gato|cat|felino/.test(t)) return 'cat-mascot';
  if (/robô|robo|robot|\bia\b|bot|assistente/.test(t)) return 'robot-ai-assistant';
  if (/detetive|noir|investigador/.test(t)) return 'detective-noir';
  if (/astronauta|astronaut|espaço|espaco/.test(t)) return 'astronaut-explorer';
  if (/professor|mentor|educador|teacher/.test(t)) return 'teacher-mentor';
  if (/hacker|cyber|dev|programador/.test(t)) return 'cyber-hacker';
  if (/designer|artista|criativo/.test(t)) return 'creative-designer';
  if (/diretor|chibi|cinema/.test(t)) return 'vt-director-chibi';
  if (/claquete|play/.test(t)) return 'vt-clapper-play';
  if (/criador|creator|youtuber|cartoon/.test(t)) return 'cartoon-creator';
  if (/narrador|narrator|apresentador/.test(t)) return 'narrator-pro';
  if (/executivo|executive|empresário|terno/.test(t)) return 'executive-host';
  if (/mascote|mascot|papel recortado|editorial/.test(t)) return 'fox-mascot';
  return 'cartoon-creator';
}

export function inferEnvironmentPreset(
  rawPreset: unknown,
  contextText: string
): EnvironmentPresetId {
  const direct = String(rawPreset || '').trim() as EnvironmentPresetId;
  if (VALID_ENV_PRESETS.has(direct)) return direct;

  const t = contextText.toLowerCase();
  if (/papel|paper|colagem|recorte|editorial|vox/.test(t)) return 'editorial-paper';
  if (/blueprint|grade|técnico|tecnico|cad|grid|código|codigo|tech|cyber|lab/.test(t))
    return 'blueprint-grid';
  if (/podcast/.test(t)) return 'podcast-stage';
  if (/bokeh|cinema|noite|noturno|estrelas|neon/.test(t)) return 'cinema-bokeh';
  if (/ciclorama|cyclorama|palco|chão|chao/.test(t)) return 'infinity-cyclorama';
  if (/quadro branco|whiteboard/.test(t)) return 'whiteboard-glossy';
  if (/lousa|giz|chalkboard/.test(t)) return 'chalkboard-studio';
  if (/arquivo|mesa de luz|lighttable/.test(t)) return 'archive-lighttable';
  if (/crt|retrô|retro|vhs|fósforo/.test(t)) return 'crt-phosphor-grid';
  if (/escritório|escritorio|office/.test(t)) return 'modern-office';
  if (/cidade|urbano|city/.test(t)) return 'night-city-parallax';
  if (/floresta|natureza|forest/.test(t)) return 'cartoon-forest';
  if (/espaço|espaco|nebulosa|space/.test(t)) return 'deep-space-nebula';
  return 'minimal-dark-studio';
}

function sanitizeAiSvgMarkup(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed.includes('<svg') || !trimmed.includes('</svg>')) return undefined;
  // Rejeita SVGs corrompidos/alucinados por LLMs pequenos (ex: loops de \n\n\n, L-4L-4, stroke-width="none", menos de 4 formas visíveis)
  if (/\n{5,}|(L-?\d+){4,}|stroke-width\s*=\s*["']none["']/i.test(trimmed)) return undefined;
  const shapeCount = (trimmed.match(/<(rect|circle|ellipse|polygon|polyline|path|line)\b/gi) || []).length;
  if (shapeCount < 4) return undefined;
  const cleaned = trimmed
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/javascript:/gi, '');
  if (!cleaned.includes('<svg')) return undefined;
  return cleaned;
}

export function normalizeProceduralObjectBlueprint(
  raw: Record<string, unknown> | null | undefined,
  fallbackLabel: string,
  fallbackPrompt = ''
): ProceduralObjectBlueprint {
  const flat = unwrapPatch(raw);
  const name = String(flat.name || flat.label || fallbackLabel || 'Objeto 2D').trim();
  const contextText = `${name} ${fallbackLabel} ${fallbackPrompt} ${String(flat.description || '')} ${String(flat.category || '')}`;
  const mediaUrl = typeof flat.mediaUrl === 'string' && flat.mediaUrl.startsWith('http') ? flat.mediaUrl : undefined;
  const compositeSpec =
    flat.compositeSpec && typeof flat.compositeSpec === 'object' && Array.isArray((flat.compositeSpec as { parts?: unknown[] }).parts)
      ? (flat.compositeSpec as Record<string, unknown>)
      : undefined;
  const customSvg = mediaUrl || compositeSpec ? undefined : sanitizeAiSvgMarkup(flat.svgMarkup || flat.customSvgMarkup);
  const kind = customSvg ? 'prop-custom-svg' : inferProceduralObjectKind(flat.kind, contextText);

  return {
    id: String(flat.id || `obj_${kind}`),
    name,
    label: name,
    category: String(flat.category || 'Estúdio'),
    description: cleanPlaceholderSummary(
      flat.description || flat.summary,
      fallbackPrompt || name
    ),
    kind,
    renderMode: mediaUrl ? 'ultrarealistic-cutout' : '2d-vector',
    ...(mediaUrl ? { mediaUrl } : {}),
    ...(compositeSpec ? { compositeSpec } : {}),
    motionBehavior: 'animated',
    motionPreset: (['none', 'float', 'spin-3d', 'orbit-pulse', 'bounce-pop', 'draw-stroke', 'pendulum'].includes(
      String(flat.motionPreset || '')
    )
      ? String(flat.motionPreset)
      : 'float') as ProceduralObjectBlueprint['motionPreset'],
    transparentBackground: true,
    ...(typeof flat.primaryColor === 'string' && flat.primaryColor ? { primaryColor: flat.primaryColor } : {}),
    ...(typeof flat.accentColor === 'string' && flat.accentColor ? { accentColor: flat.accentColor } : {}),
    ...(typeof flat.surfaceColor === 'string' && flat.surfaceColor ? { surfaceColor: flat.surfaceColor } : {}),
    ...(flat.propConfig && typeof flat.propConfig === 'object'
      ? { propConfig: flat.propConfig as ProceduralObjectBlueprint['propConfig'] }
      : {}),
    ...(customSvg ? { customSvgMarkup: customSvg } : {}),
  } as ProceduralObjectBlueprint;
}

export function normalizeProceduralCharacterBlueprint(
  raw: Record<string, unknown> | null | undefined,
  fallbackLabel: string,
  fallbackPrompt = ''
): CharacterBlueprint {
  const flat = unwrapPatch(raw);
  const name = String(flat.name || flat.label || fallbackLabel || 'Personagem 2D').trim();
  const contextText = `${name} ${fallbackLabel} ${fallbackPrompt} ${String(flat.description || '')} ${String(flat.archetype || '')}`;
  const archetype = inferCharacterArchetype(flat.archetype, contextText);
  const mediaUrl = typeof flat.mediaUrl === 'string' && flat.mediaUrl.startsWith('http') ? flat.mediaUrl : undefined;
  const modularRig =
    flat.modularRig && typeof flat.modularRig === 'object'
      ? (flat.modularRig as Record<string, unknown>)
      : undefined;
  const customSvg = mediaUrl || modularRig ? undefined : sanitizeAiSvgMarkup(flat.svgMarkup || flat.customSvgMarkup);

  return {
    id: String(flat.id || `char_${archetype}`),
    name,
    label: name,
    description: cleanPlaceholderSummary(
      flat.description || flat.summary,
      fallbackPrompt || name
    ),
    archetype,
    renderMode: mediaUrl ? 'ultrarealistic-photo-rig' : '2d-vector-rig',
    ...(mediaUrl ? { mediaUrl } : {}),
    ...(modularRig ? { modularRig } : {}),
    framing: flat.framing === 'editorial-bust' ? 'editorial-bust' : 'full-body-rig',
    defaultAction: (typeof flat.defaultAction === 'string'
      ? flat.defaultAction
      : 'talk-gesture') as CharacterBlueprint['defaultAction'],
    transparentBackground: true,
    ...(flat.traits && typeof flat.traits === 'object'
      ? { traits: flat.traits as CharacterBlueprint['traits'] }
      : {}),
    ...(customSvg ? { customSvgMarkup: customSvg } : {}),
  } as CharacterBlueprint;
}

export function normalizeProceduralEnvironmentBlueprint(
  raw: Record<string, unknown> | null | undefined,
  fallbackLabel: string,
  fallbackPrompt = ''
): EnvironmentBlueprint {
  const flat = unwrapPatch(raw);
  const name = String(flat.name || flat.label || fallbackLabel || 'Ambiente 2D/2.5D').trim();
  const contextText = `${name} ${fallbackLabel} ${fallbackPrompt} ${String(flat.description || '')} ${String(flat.category || '')} ${String(flat.preset || '')}`;
  const preset = inferEnvironmentPreset(flat.preset || flat.presetId, contextText);
  const mediaUrl = typeof flat.mediaUrl === 'string' && flat.mediaUrl.startsWith('http') ? flat.mediaUrl : undefined;
  const sceneGraph =
    flat.sceneGraph && typeof flat.sceneGraph === 'object' && Array.isArray((flat.sceneGraph as { parallaxLayers?: unknown[] }).parallaxLayers)
      ? (flat.sceneGraph as Record<string, unknown>)
      : undefined;
  const customSvg = mediaUrl || sceneGraph ? undefined : sanitizeAiSvgMarkup(flat.svgMarkup || flat.customSvgMarkup);
  const sgGround = (sceneGraph?.groundPlane && typeof sceneGraph.groundPlane === 'object'
    ? sceneGraph.groundPlane
    : {}) as Record<string, unknown>;
  const gp = (flat.groundPlane && typeof flat.groundPlane === 'object'
    ? flat.groundPlane
    : sgGround) as Record<string, unknown>;
  const lt = (flat.lighting && typeof flat.lighting === 'object'
    ? flat.lighting
    : (sceneGraph?.lighting && typeof sceneGraph.lighting === 'object' ? sceneGraph.lighting : {})) as Record<string, unknown>;
  const rawMood = String(lt.mood || '');
  const lightingMood = (
    ['auto', 'dramatic', 'warm-studio', 'neon-night', 'daylight'].includes(rawMood)
      ? rawMood
      : rawMood.includes('night')
        ? 'neon-night'
        : rawMood.includes('day')
          ? 'daylight'
          : 'warm-studio'
  ) as NonNullable<EnvironmentBlueprint['sceneConfig']>['lightingMood'];

  return {
    id: String(flat.id || `world_${preset}`),
    name,
    category: String(flat.category || 'studio'),
    description: cleanPlaceholderSummary(
      flat.description || flat.summary,
      fallbackPrompt || name
    ),
    preset,
    mode: '2d',
    renderMode: mediaUrl ? 'ultrarealistic-photo-2.5d' : '2d-parallax',
    ...(mediaUrl ? { mediaUrl, cameraMove: 'dolly-in' as const } : {}),
    ...(sceneGraph ? { sceneGraph } : {}),
    motionBehavior: 'animated',
    ...(typeof flat.accentColor === 'string' && flat.accentColor ? { accentColor: flat.accentColor } : {}),
    groundPlane: {
      groundY: typeof gp.groundY === 'number' ? gp.groundY : 78,
      perspectiveScale: typeof gp.perspectiveScale === 'number' ? gp.perspectiveScale : 1.0,
      hasFixedFloor: true,
    },
    sceneConfig: {
      horizonPct: typeof gp.horizonY === 'number' ? Math.max(55, Math.min(86, gp.horizonY)) : 74,
      lightingMood,
      parallaxDepth: 1.0,
    },
    ...(customSvg ? { customSvgMarkup: customSvg } : {}),
  } as EnvironmentBlueprint;
}
