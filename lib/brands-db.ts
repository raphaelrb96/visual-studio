import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, getDownloadURL } from 'firebase/storage';
import { db, storage } from '@/app/lib/firebase';
import type { BrandKit } from '@/lib/brands-catalog';

export interface BrandFavoriteAsset {
  id: string;
  scope: 'brand' | 'global';
  fileType: 'image' | 'video' | 'music' | 'sfx' | '3d' | 'code';
  filename: string;
  groupLabel: string;
  usageDescription: string;
  storage_path?: string;
  relative_path?: string;
  url?: string;
  isEssential?: boolean;
}

export interface ResolvedFavoriteAudio {
  rawId: string;
  cleanId: string;
  filename: string;
  category: string;
  role:
    | 'bgm'
    | 'whoosh'
    | 'pop'
    | 'click'
    | 'camera'
    | 'money'
    | 'notification'
    | 'paper'
    | 'confirm'
    | 'swipe'
    | 'maximize';
  storageUrl: string;
  localPath: string;
  recommendedVolume: number;
}

export interface BrandDossier {
  summary?: string;
  targetAudience?: string;
  toneOfVoice?: string;
  keyDifferentials?: string;
  visualGuidelines?: string;
  ctaDefault?: string;
}

export interface UserBrandKit extends Partial<BrandKit> {
  id: string;
  brandKey?: string;
  name: string;
  logoUrl?: string;
  dirPath?: string;
  accentColor?: string;
  primaryColor?: string;
  secondaryColor?: string;
  palette?: Record<string, string>;
  segment?: string;
  tagline?: string;
  defaultVoice?: string;
  /** Personagem oficial obrigatório da marca (prioridade máxima em todos os vídeos que usarem personagem) */
  officialCharacterId?: string;
  /** Lista de personagens favoritos/oficiais exclusivos da marca (ex.: quarteto Vídeo Turbo) */
  favoriteCharacterIds?: string[];
  defaultFormat?: string;
  defaultFps?: number;
  ttsPronunciation?: string;
  brandDossier?: BrandDossier;
  favoriteAudioIds?: string[];
  favoriteAssets?: BrandFavoriteAsset[];
  essentialAssets?: BrandFavoriteAsset[];
  uid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResolvedBrandPalette {
  primary: string;
  accent: string;
  secondary: string;
  surface: string;
  text: string;
  isBrandActive: boolean;
}

const NEUTRAL_STUDIO_PALETTE: ResolvedBrandPalette = {
  primary: '#D4D4D8',
  accent: '#E4E4E7',
  secondary: '#52525B',
  surface: '#18181B',
  text: '#FAFAFA',
  isBrandActive: false,
};

const resolvedLogoCache = new Map<string, string | null>();

function isHttpUrl(val?: string | null): boolean {
  return Boolean(val && /^https?:\/\//i.test(val.trim()));
}

async function resolveStorageOrHttpUrl(urlOrPath?: string | null): Promise<string | null> {
  const raw = (urlOrPath || '').trim();
  if (!raw) return null;
  if (isHttpUrl(raw)) return raw;
  try {
    // Suporta tanto `gs://bucket/path` quanto `users/uid/brands/...`
    const storagePath = raw.startsWith('gs://')
      ? raw.replace(/^gs:\/\/[^/]+\//i, '')
      : raw.replace(/^\/+/, '');
    if (!storagePath) return null;
    return await getDownloadURL(ref(storage, storagePath));
  } catch {
    return null;
  }
}

/**
 * Resolve de forma síncrona a logomarca oficial quando já houver URL HTTPS direta no documento da marca.
 */
export function resolveBrandLogoUrl(brand?: UserBrandKit | null): string | null {
  if (!brand) return null;
  if (isHttpUrl(brand.logoUrl)) return brand.logoUrl!.trim();
  const candidates = [
    ...(brand.essentialAssets || []),
    ...(brand.favoriteAssets || []),
  ];
  const logoMatch = candidates.find(
    (a) =>
      a.fileType === 'image' &&
      isHttpUrl(a.url) &&
      /logo|marca|brand|simbolo|símbolo|icon|emblema/i.test(
        `${a.filename || ''} ${a.groupLabel || ''} ${a.usageDescription || ''}`
      )
  );
  if (logoMatch?.url) return logoMatch.url;
  return null;
}

export function scoreBrandLogoCandidate(relPath: string, filename: string): number {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  let score = 10;
  if (/\/logo\/|assets\/logo/i.test(relPath)) score += 60;
  if (/logo/i.test(filename)) score += 35;
  // Prioriza ícones cheios/sólidos (_bg / padrão de app icon) sobre versões _alpha escuras invisíveis em fundos dark
  if (/_bg\.|_solid\.|_icon\./i.test(filename)) score += 28;
  if (ext === 'svg' || ext === 'png') score += 16;
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'webp') score += 14;
  if (/alpha|transparent|transp/i.test(filename)) score -= 18;
  if (ext === 'ico' || /favicon/i.test(filename)) score -= 35;
  return score;
}

/**
 * Resolve assincronamente a logomarca oficial da marca a partir de:
 * 1) `brand.logoUrl` (HTTPS ou `gs://`)
 * 2) `essentialAssets` / `favoriteAssets` (HTTPS ou `storage_path`)
 * 3) Subcoleção real `users/{uid}/brands/{brand.id}/assets` (ex.: `assets/logo/*.png|*.svg|*.jpg` com `gs://` ou `storage_path`)
 */
export async function resolveBrandLogoAsync(
  uid: string | undefined,
  brand?: UserBrandKit | null
): Promise<string | null> {
  if (!brand) return null;
  const cacheKey = `${uid || 'anon'}:${brand.id}:${brand.logoUrl || ''}`;
  if (resolvedLogoCache.has(cacheKey)) {
    return resolvedLogoCache.get(cacheKey) ?? null;
  }

  // 1. Campo explícito logoUrl (HTTPS ou gs://)
  if (brand.logoUrl) {
    const resolved = await resolveStorageOrHttpUrl(brand.logoUrl);
    if (resolved) {
      resolvedLogoCache.set(cacheKey, resolved);
      return resolved;
    }
  }

  // 2. Essential / Favorite assets
  const directSync = resolveBrandLogoUrl(brand);
  if (directSync) {
    resolvedLogoCache.set(cacheKey, directSync);
    return directSync;
  }

  const favCandidates = [
    ...(brand.essentialAssets || []),
    ...(brand.favoriteAssets || []),
  ].filter(
    (a) =>
      a.fileType === 'image' &&
      /logo|marca|brand|simbolo|símbolo|icon|emblema/i.test(
        `${a.filename || ''} ${a.groupLabel || ''} ${a.usageDescription || ''}`
      )
  );
  for (const cand of favCandidates) {
    const resolved = await resolveStorageOrHttpUrl(cand.storage_path || cand.url);
    if (resolved) {
      resolvedLogoCache.set(cacheKey, resolved);
      return resolved;
    }
  }

  // 3. Subcoleção `users/{uid}/brands/{brand.id}/assets`
  if (uid && brand.id) {
    try {
      const snap = await getDocs(collection(db, 'users', uid, 'brands', brand.id, 'assets'));
      const scored: Array<{ score: number; path: string }> = [];

      snap.docs.forEach((docSnap: { id: string; data: () => Record<string, unknown> }) => {
        const d = docSnap.data();
        const filename = String(d.filename || docSnap.id);
        const relPath = String(d.relative_path || '');
        const storagePath = String(d.storage_path || d.url || '');
        const ext = (filename.split('.').pop() || '').toLowerCase();
        if (!['png', 'svg', 'webp', 'jpg', 'jpeg', 'ico'].includes(ext)) return;

        const combined = `${relPath} ${filename}`.toLowerCase();
        if (!/logo|marca|brand|icon|emblema|favicon/.test(combined)) return;

        const score = scoreBrandLogoCandidate(relPath, filename);
        if (storagePath) scored.push({ score, path: storagePath });
      });

      scored.sort((a, b) => b.score - a.score);
      for (const item of scored) {
        const httpsUrl = await resolveStorageOrHttpUrl(item.path);
        if (httpsUrl) {
          resolvedLogoCache.set(cacheKey, httpsUrl);
          return httpsUrl;
        }
      }
    } catch (err) {
      console.warn('[resolveBrandLogoAsync] erro ao buscar assets da marca:', err);
    }
  }

  resolvedLogoCache.set(cacheKey, null);
  return null;
}

/**
 * Extrai a paleta oficial da marca ativa (com fallback neutro prata/cinza/branco/preto).
 * Regra v7.0: aplicada em Textos Animados, Efeitos Visuais, Objetos 2D/3D, Temas & Estilos e Modelos de Vídeo;
 * NÃO aplicada em Mundos/Ambientes e Personagens (que preservam cores próprias).
 */
export function resolveBrandPalette(brand?: UserBrandKit | null): ResolvedBrandPalette {
  if (!brand) return NEUTRAL_STUDIO_PALETTE;
  const pal = brand.palette || {};
  const brandSwatches = brand.colors?.brand || [];
  const surfaceSwatches = brand.colors?.surfaces || [];

  const primary =
    brand.primaryColor ||
    pal.primary ||
    brandSwatches[0]?.hex ||
    brand.accentColor ||
    NEUTRAL_STUDIO_PALETTE.primary;

  const accent =
    brand.accentColor ||
    pal.accent ||
    brandSwatches[1]?.hex ||
    brandSwatches[2]?.hex ||
    primary;

  const secondary =
    brand.secondaryColor ||
    pal.secondary ||
    brandSwatches[2]?.hex ||
    brandSwatches[1]?.hex ||
    '#3F3F46';

  const surface =
    pal.surface ||
    surfaceSwatches[0]?.hex ||
    '#18181B';

  const text = pal.text || '#FAFAFA';

  return {
    primary,
    accent,
    secondary,
    surface,
    text,
    isBrandActive: true,
  };
}

export function subscribeUserBrands(
  uid: string,
  callback: (brands: UserBrandKit[]) => void
): () => void {
  const colRef = collection(db, 'users', uid, 'brands');

  return onSnapshot(
    colRef,
    (snapshot: { docs: Array<{ id: string; data: () => unknown }> }) => {
      const brands: UserBrandKit[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<UserBrandKit, 'id'>),
        id: d.id,
        uid,
      }));
      callback(brands);
    },
    (error: unknown) => {
      console.error('[subscribeUserBrands] Firestore listener error:', error);
      callback([]);
    }
  );
}

export async function createUserBrand(
  uid: string,
  brand: Omit<UserBrandKit, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const docRef = await addDoc(collection(db, 'users', uid, 'brands'), {
    ...brand,
    uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateUserBrand(
  uid: string,
  brandId: string,
  partial: Partial<Omit<UserBrandKit, 'id' | 'uid'>>
): Promise<void> {
  await updateDoc(doc(db, 'users', uid, 'brands', brandId), {
    ...partial,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteUserBrand(uid: string, brandId: string): Promise<void> {
  await deleteDoc(doc(db, 'users', uid, 'brands', brandId));
}

export function buildBrandMiniDossier(brand: UserBrandKit): string {
  const d = brand.brandDossier || {};
  const lines: string[] = [
    `[MINI DOSSIÊ DA MARCA: ${brand.name}]`,
    `• Segmento: ${brand.segment || 'Geral'}`,
    `• Tagline: ${brand.tagline || 'Não informada'}`,
    `• Pronúncia TTS: ${brand.ttsPronunciation || brand.name}`,
    `• Voz padrão: ${brand.defaultVoice || 'pt-BR-AntonioNeural'} | Formato: ${brand.defaultFormat || '9:16'}`,
    `• Paleta principal: ${brand.primaryColor || brand.accentColor || '#d4af37'} / Secundária: ${brand.secondaryColor || '#27272a'}`,
  ];
  if (d.summary) lines.push(`• Resumo executivo: ${d.summary}`);
  if (d.targetAudience) lines.push(`• Público-alvo: ${d.targetAudience}`);
  if (d.toneOfVoice || brand.communication?.tone) {
    lines.push(`• Tom de voz: ${d.toneOfVoice || brand.communication?.tone}`);
  }
  if (d.keyDifferentials) lines.push(`• Diferenciais: ${d.keyDifferentials}`);
  if (d.visualGuidelines || brand.videoPrefs?.approvedStyle) {
    lines.push(`• Diretrizes visuais: ${d.visualGuidelines || brand.videoPrefs?.approvedStyle}`);
  }
  if (d.ctaDefault || brand.communication?.defaultCta) {
    lines.push(`• CTA padrão: ${d.ctaDefault || brand.communication?.defaultCta}`);
  }
  return lines.join('\n');
}
