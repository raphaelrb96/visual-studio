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
