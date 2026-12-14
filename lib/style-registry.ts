import fs from 'fs';
import path from 'path';

export interface RegistryStyleAttributes {
  fps: number;
  duration_sec?: number;
  total_frames?: number;
  aspect_ratio?: string;
  energy_level?: string;
  cutout_complexity?: string;
  audio_sync_required?: boolean;
  recommended_engines?: string[];
  palette?: string[];
  [key: string]: unknown;
}

export interface RegistryStyleEntry {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  video_type: string;
  description: string;
  path: string;
  reference_dir?: string;
  preview_video?: string | null;
  attributes: RegistryStyleAttributes;
  tags: string[];
  updated_at?: string;
}

export interface StyleRegistry {
  version: string;
  updated_at: string;
  taxonomy?: {
    categories: Array<{ name: string; subcategories: string[] }>;
  };
  styles: RegistryStyleEntry[];
}

const RENDER_ENGINE_DIR = path.join(process.cwd(), 'render-engine');
const REGISTRY_PATH = path.join(RENDER_ENGINE_DIR, 'styles', 'registry.json');

/**
 * Resolve a URL pública de preview de vídeo (/api/media/...) para um estilo do registry.
 */
function resolvePreviewVideoUrl(entry: RegistryStyleEntry): string | null {
  if (entry.preview_video && entry.preview_video.startsWith('/media/')) {
    const rel = entry.preview_video.replace(/^\/media\//, '');
    const candidate = path.join(RENDER_ENGINE_ROOT_DIR, rel);
    if (fs.existsSync(candidate)) {
      return `/api/media/${rel}`;
    }
  }
  if (entry.reference_dir) {
    const refVideo = path.join(RENDER_ENGINE_ROOT_DIR, entry.reference_dir, 'video.mp4');
    if (fs.existsSync(refVideo)) {
      return `/api/media/${entry.reference_dir.replace(/\\/g, '/')}/video.mp4`;
    }
  }
  return null;
}

const RENDER_ENGINE_ROOT_DIR = path.join(process.cwd(), 'render-engine');

/**
 * Lê o catálogo oficial de estilos de render-engine/styles/registry.json.
 */
export function getStyleRegistry(): StyleRegistry {
  if (!fs.existsSync(REGISTRY_PATH)) {
    return { version: '0.0', updated_at: new Date().toISOString(), styles: [] };
  }
  const raw = fs.readFileSync(REGISTRY_PATH, 'utf-8');
  const parsed = JSON.parse(raw) as StyleRegistry;
  parsed.styles = (parsed.styles || []).map((s) => ({
    ...s,
    preview_video: resolvePreviewVideoUrl(s),
  }));
  return parsed;
}

/**
 * Carrega os arquivos do Style Pack (tokens.json, motion.json, logic.json, variables.schema.json)
 * de um estilo específico dentro de render-engine/styles/<style-id>/.
 */
export function getStylePackDetails(styleId: string): {
  entry: RegistryStyleEntry;
  tokens: Record<string, unknown> | null;
  variablesSchema: Record<string, unknown> | null;
} | null {
  const registry = getStyleRegistry();
  const entry = registry.styles.find((s) => s.id === styleId);
  if (!entry) return null;

  const styleDir = path.join(RENDER_ENGINE_DIR, entry.path);

  const readJsonIfExists = (fileName: string): Record<string, unknown> | null => {
    const fullPath = path.join(styleDir, fileName);
    if (!fs.existsSync(fullPath)) return null;
    try {
      return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as Record<string, unknown>;
    } catch {
      return null;
    }
  };

  return {
    entry,
    tokens: readJsonIfExists('tokens.json'),
    variablesSchema: readJsonIfExists('variables.schema.json'),
  };
}
