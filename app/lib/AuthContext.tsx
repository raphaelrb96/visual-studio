'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { User } from 'firebase/auth';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile,
} from 'firebase/auth';
import { auth } from './firebase';
import { setDocument } from './firestore';

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL?: string | null;
  plan: 'free' | 'pro' | 'enterprise';
  createdAt: string;
}

export interface AuthContextType {
  user: any | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name?: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (u: any) => {
      setUser(u);
      if (u) {
        try {
          const freshToken = await u.getIdToken();
          if (freshToken) {
            await fetch('/api/auth/token', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: freshToken }),
            });
          }
        } catch {
          // ignore transient refresh errors
        }
      } else {
        // Limpa cookie antigo/inválido caso não haja usuário autenticado no Firebase atual
        fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const syncSessionCookie = async (currentUser: any) => {
    if (!currentUser) return;
    const token = await currentUser.getIdToken();
    if (token) {
      await fetch('/api/auth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
    }
  };

  const redirectByRole = async (firebaseUser: Parameters<typeof syncSessionCookie>[0]) => {
    try {
      const tokenResult = await firebaseUser.getIdTokenResult(true);
      if (tokenResult.claims?.role === 'superadmin') {
        router.replace('/admin');
        return;
      }
      const res = await fetch('/api/admin/session', { cache: 'no-store' });
      if (res.ok) {
        router.replace('/admin');
        return;
      }
    } catch {
      // Fallback to user dashboard
    }
    router.replace('/dashboard');
  };

  const signIn = async (email: string, password: string) => {
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      await syncSessionCookie(userCredential.user);
      await redirectByRole(userCredential.user);
    } finally {
      setLoading(false);
    }
  };

  const signUp = async (email: string, password: string, name?: string) => {
    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const newUser = userCredential.user;

      if (name && newUser) {
        await updateProfile(newUser, { displayName: name });
      }

      await setDocument('users', newUser.uid, {
        uid: newUser.uid,
        email: newUser.email,
        displayName: name || newUser.displayName || '',
        plan: 'free',
        createdAt: new Date().toISOString(),
      });

      await syncSessionCookie(newUser);
      await redirectByRole(newUser);
    } finally {
      setLoading(false);
    }
  };

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const userCredential = await signInWithPopup(auth, provider);
      const gUser = userCredential.user;

      // Salva ou atualiza os dados do usuário no Firestore
      await setDocument('users', gUser.uid, {
        uid: gUser.uid,
        email: gUser.email,
        displayName: gUser.displayName || '',
        photoURL: gUser.photoURL || '',
        plan: 'free',
        lastLogin: new Date().toISOString(),
      });

      await syncSessionCookie(gUser);
      await redirectByRole(gUser);
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    setLoading(true);
    try {
      await firebaseSignOut(auth);
      await fetch('/api/auth/logout', { method: 'POST' });
      setUser(null);
      router.push('/');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider');
  }
  return ctx;
}
