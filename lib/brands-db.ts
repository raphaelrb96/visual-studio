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

export interface UserBrandKit extends Partial<BrandKit> {
  id: string;
  brandKey?: string;
  name: string;
  dirPath?: string;
  accentColor?: string;
  segment?: string;
  tagline?: string;
  defaultVoice?: string;
  defaultFormat?: string;
  defaultFps?: number;
  ttsPronunciation?: string;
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
