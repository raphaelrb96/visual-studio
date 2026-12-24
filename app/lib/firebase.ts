import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getAnalytics, isSupported, Analytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

const hasApiKey = Boolean(firebaseConfig.apiKey);

export const app = hasApiKey
  ? !getApps().length
    ? initializeApp(firebaseConfig)
    : getApp()
  : (null as unknown as ReturnType<typeof initializeApp>);
export const auth = hasApiKey ? getAuth(app) : (null as unknown as ReturnType<typeof getAuth>);
export const db = hasApiKey ? getFirestore(app) : (null as unknown as ReturnType<typeof getFirestore>);
export const storage = hasApiKey
  ? getStorage(app)
  : (null as unknown as ReturnType<typeof getStorage>);

let analyticsInstance: Analytics | null = null;

export async function getAnalyticsSafe(): Promise<Analytics | null> {
  if (typeof window === 'undefined' || !app) return null;
  if (analyticsInstance) return analyticsInstance;
  try {
    const supported = await isSupported();
    if (supported) {
      analyticsInstance = getAnalytics(app);
      return analyticsInstance;
    }
  } catch {
    return null;
  }
  return null;
}
