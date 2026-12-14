import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import {
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import { db, storage } from './firebase';

// ============================================================================
// CRUD Genérico Reutilizável (Firestore)
// ============================================================================

export async function createRecord<T extends object>(
  collectionName: string,
  data: T
): Promise<string> {
  const refCol = collection(db, collectionName);
  const docRef = await addDoc(refCol, {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

export async function upsertRecord<T extends object>(
  collectionName: string,
  id: string,
  data: T
): Promise<void> {
  const docRef = doc(db, collectionName, id);
  await setDoc(
    docRef,
    {
      ...data,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function getRecordById<T>(
  collectionName: string,
  id: string
): Promise<(T & { id: string }) | null> {
  const snap = await getDoc(doc(db, collectionName, id));
  if (!snap.exists()) return null;
  return { id: snap.id, ...(snap.data() as T) };
}

export async function listUserRecords<T>(
  collectionName: string,
  userId?: string
): Promise<Array<T & { id: string }>> {
  const colRef = collection(db, collectionName);
  const q = userId
    ? query(colRef, where('userId', '==', userId), orderBy('updatedAt', 'desc'))
    : query(colRef, orderBy('updatedAt', 'desc'));
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d: { id: string; data: () => unknown }) => ({
      id: d.id,
      ...(d.data() as T),
    }));
  } catch {
    // Fallback sem orderBy caso índice composto ainda não exista no Firestore
    const fallbackQ = userId ? query(colRef, where('userId', '==', userId)) : colRef;
    const snap = await getDocs(fallbackQ);
    return snap.docs.map((d: { id: string; data: () => unknown }) => ({
      id: d.id,
      ...(d.data() as T),
    }));
  }
}

export async function updateRecord<T extends object>(
  collectionName: string,
  id: string,
  partial: Partial<T>
): Promise<void> {
  await updateDoc(doc(db, collectionName, id), {
    ...partial,
    updatedAt: serverTimestamp(),
  });
}

export async function removeRecord(collectionName: string, id: string): Promise<void> {
  await deleteDoc(doc(db, collectionName, id));
}

// ============================================================================
// 1. Biblioteca de Mídias (Storage + Firestore: media_assets)
// ============================================================================

export type MediaCategory = 'image' | 'video' | 'audio' | 'logo';

export interface MediaAssetRecord {
  id: string;
  userId: string;
  name: string;
  category: MediaCategory;
  mimeType: string;
  sizeBytes: number;
  url: string;
  storagePath: string;
  brandId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function detectMediaCategory(file: File): MediaCategory {
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  if (/logo|brand|marca|icon/i.test(file.name)) return 'logo';
  return 'image';
}

export async function uploadMediaAsset(
  file: File,
  userId: string,
  category?: MediaCategory,
  brandId?: string
): Promise<MediaAssetRecord> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `users/${userId}/media/${Date.now()}_${safeName}`;
  const fileRef = ref(storage, storagePath);

  await uploadBytes(fileRef, file, { contentType: file.type });
  const url = await getDownloadURL(fileRef);

  const resolvedCategory = category || detectMediaCategory(file);
  const payload = {
    userId,
    name: file.name,
    category: resolvedCategory,
    mimeType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    url,
    storagePath,
    brandId: brandId || '',
  };

  const id = await createRecord('media_assets', payload);
  return { id, ...payload };
}

export async function listMediaAssets(userId?: string): Promise<MediaAssetRecord[]> {
  return listUserRecords<Omit<MediaAssetRecord, 'id'>>('media_assets', userId);
}

export async function deleteMediaAsset(asset: MediaAssetRecord): Promise<void> {
  if (asset.storagePath) {
    try {
      await deleteObject(ref(storage, asset.storagePath));
    } catch (err) {
      console.warn('[Storage] Arquivo já removido ou inacessível:', err);
    }
  }
  await removeRecord('media_assets', asset.id);
}

// ============================================================================
// 2. Projetos & Prompts Salvos (Firestore: prompt_projects)
// ============================================================================

export interface PromptProjectRecord {
  id: string;
  userId: string;
  title: string;
  styleId: string;
  styleName: string;
  brandId?: string;
  mode: 'auto' | 'manual';
  durationSec: number;
  promptText: string;
  selectedPresets: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export async function savePromptProject(
  data: Omit<PromptProjectRecord, 'id'>
): Promise<string> {
  return createRecord('prompt_projects', data);
}

export async function listPromptProjects(userId?: string): Promise<PromptProjectRecord[]> {
  return listUserRecords<Omit<PromptProjectRecord, 'id'>>('prompt_projects', userId);
}

export async function deletePromptProject(id: string): Promise<void> {
  return removeRecord('prompt_projects', id);
}

// ============================================================================
// 3. Configurações Padrão do Usuário (Firestore: user_preferences)
// ============================================================================

export interface UserPreferences {
  userId: string;
  defaultFormat: '9:16' | '16:9' | '1:1';
  defaultDurationSec: number;
  defaultPacing: 'Calmo' | 'Dinâmico' | 'Frenético';
  defaultVoice: string;
  defaultBrandId: string;
  autoSubtitles: boolean;
  autoEndCard: boolean;
  updatedAt?: unknown;
}

export const DEFAULT_USER_PREFERENCES: Omit<UserPreferences, 'userId'> = {
  defaultFormat: '9:16',
  defaultDurationSec: 30,
  defaultPacing: 'Dinâmico',
  defaultVoice: 'Masculina firme (Antonio)',
  defaultBrandId: '',
  autoSubtitles: true,
  autoEndCard: true,
};

export async function getUserPreferences(userId: string): Promise<UserPreferences> {
  const existing = await getRecordById<UserPreferences>('user_preferences', userId);
  if (!existing) {
    return { userId, ...DEFAULT_USER_PREFERENCES };
  }
  return { ...DEFAULT_USER_PREFERENCES, ...existing, userId };
}

export async function saveUserPreferences(prefs: UserPreferences): Promise<void> {
  return upsertRecord('user_preferences', prefs.userId, prefs);
}

// ============================================================================
// 4. Marcas Customizadas (Firestore: brands)
// ============================================================================

export async function listSavedBrands(userId?: string) {
  return listUserRecords<Record<string, unknown>>('brands', userId);
}

export async function saveBrandToDb(id: string, data: Record<string, unknown>) {
  return upsertRecord('brands', id, data);
}

export async function deleteBrandFromDb(id: string) {
  return removeRecord('brands', id);
}
