import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/app/lib/firebase';
import type { BrandKit } from '@/lib/brands-catalog';

const BRANDS_COLLECTION = 'brands';

export interface UserBrandKit extends BrandKit {
  uid: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function subscribeUserBrands(
  uid: string,
  callback: (brands: UserBrandKit[]) => void
): () => void {
  const q = query(collection(db, BRANDS_COLLECTION), where('uid', '==', uid));

  return onSnapshot(
    q,
    (snapshot: { docs: Array<{ id: string; data: () => unknown }> }) => {
      const brands: UserBrandKit[] = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<UserBrandKit, 'id'>),
        id: d.id,
      }));
      callback(brands);
    },
    (error: unknown) => {
      console.error('[subscribeUserBrands] Firestore listener error:', error);
    }
  );
}

export async function createUserBrand(
  uid: string,
  brand: Omit<UserBrandKit, 'id' | 'uid' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const docRef = await addDoc(collection(db, BRANDS_COLLECTION), {
    ...brand,
    uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function updateUserBrand(
  brandId: string,
  partial: Partial<Omit<UserBrandKit, 'id' | 'uid'>>
): Promise<void> {
  await updateDoc(doc(db, BRANDS_COLLECTION, brandId), {
    ...partial,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteUserBrand(brandId: string): Promise<void> {
  await deleteDoc(doc(db, BRANDS_COLLECTION, brandId));
}
