import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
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
  defaultFormat?: string;
  defaultFps?: number;
  ttsPronunciation?: string;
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

/**
 * Resolve a logomarca oficial da marca:
 * 1) Campo explícito `brand.logoUrl`
 * 2) Qualquer asset essencial/favorito do tipo `image` cujo nome/grupo/descrição mencione logo/marca/ícone
 */
export function resolveBrandLogoUrl(brand?: UserBrandKit | null): string | null {
  if (!brand) return null;
  if (brand.logoUrl && brand.logoUrl.trim()) return brand.logoUrl.trim();
  const candidates = [
    ...(brand.essentialAssets || []),
    ...(brand.favoriteAssets || []),
  ];
  const logoMatch = candidates.find(
    (a) =>
      a.fileType === 'image' &&
      Boolean(a.url) &&
      /logo|marca|brand|simbolo|símbolo|icon|emblema/i.test(
        `${a.filename || ''} ${a.groupLabel || ''} ${a.usageDescription || ''}`
      )
  );
  if (logoMatch?.url) return logoMatch.url;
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
