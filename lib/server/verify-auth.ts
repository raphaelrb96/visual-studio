/**
 * Visual Studio v8.0 — Etapa 21: Helper de Verificação de Autenticação Firebase Admin
 *
 * Permite validar opcionalmente ou obrigatoriamente o Bearer ID Token do Firebase Auth
 * nas rotas mutáveis `/api/studio/*` sem quebrar chamadas locais de scripts CLI.
 */
import type { NextRequest } from 'next/server';
import admin from '@/app/lib/firebase-admin';

export interface VerifiedRequestAuth {
  authenticated: boolean;
  uid: string | null;
  email: string | null;
}

export async function verifyStudioBearerAuth(req: NextRequest): Promise<VerifiedRequestAuth> {
  const header = req.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { authenticated: false, uid: null, email: null };
  }

  try {
    const decoded = await admin.auth().verifyIdToken(match[1].trim());
    return {
      authenticated: true,
      uid: decoded.uid || null,
      email: decoded.email || null,
    };
  } catch {
    return { authenticated: false, uid: null, email: null };
  }
}

export function isLocalDevRequest(req: NextRequest): boolean {
  const host = (req.headers.get('host') || '').toLowerCase();
  return host.startsWith('localhost:') || host.startsWith('127.0.0.1:') || host === 'localhost';
}
