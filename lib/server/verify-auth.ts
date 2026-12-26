/**
 * Visual Studio v8.0 — Etapa 21: Helper de Verificação de Autenticação Firebase Admin
 *
 * Permite validar opcionalmente ou obrigatoriamente o Bearer ID Token do Firebase Auth
 * nas rotas mutáveis `/api/studio/*` sem quebrar chamadas locais de scripts CLI.
 */
import type { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import admin, { adminAuth, adminDb } from '@/app/lib/firebase-admin';
import { constantTimeSecretMatch } from '@/lib/server/url-safety';

const ADMIN_ROLE_SET = new Set(['superadmin', 'super_admin', 'ops', 'curator', 'support', 'financial_analyst']);

export interface VerifiedRequestAuth {
  authenticated: boolean;
  uid: string | null;
  email: string | null;
  isAdmin?: boolean;
  source?: 'worker_secret' | 'bearer' | 'session_cookie';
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

export async function verifyStudioRequestAuth(req: Request): Promise<VerifiedRequestAuth> {
  const workerSecret = (req.headers.get('x-worker-secret') || '').trim();
  if (
    process.env.WORKER_SHARED_SECRET &&
    workerSecret &&
    constantTimeSecretMatch(workerSecret, process.env.WORKER_SHARED_SECRET)
  ) {
    return {
      authenticated: true,
      uid: 'platform',
      email: null,
      isAdmin: true,
      source: 'worker_secret',
    };
  }

  const header = req.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  let token = match ? match[1].trim() : '';
  let source: 'bearer' | 'session_cookie' = 'bearer';

  if (!token) {
    try {
      const cookieStore = await cookies();
      token = cookieStore.get('auth-token')?.value || '';
      source = 'session_cookie';
    } catch {
      token = '';
    }
  }

  if (!token) {
    return { authenticated: false, uid: null, email: null, isAdmin: false };
  }

  try {
    let decoded;
    try {
      decoded = await adminAuth.verifySessionCookie(token, true);
    } catch {
      decoded = await adminAuth.verifyIdToken(token);
    }

    let roleStr = typeof decoded.role === 'string' ? decoded.role.trim().toLowerCase() : '';
    if (!roleStr) {
      const userSnap = await adminDb.collection('users').doc(decoded.uid).get().catch(() => null);
      if (userSnap?.exists) {
        const data = userSnap.data() || {};
        if (data.isActive === false) {
          return { authenticated: false, uid: null, email: null, isAdmin: false };
        }
        roleStr = typeof data.role === 'string' ? data.role.trim().toLowerCase() : '';
      }
    }

    return {
      authenticated: true,
      uid: decoded.uid || null,
      email: decoded.email || null,
      isAdmin: ADMIN_ROLE_SET.has(roleStr),
      source,
    };
  } catch {
    return { authenticated: false, uid: null, email: null, isAdmin: false };
  }
}

export function isLocalDevRequest(req: NextRequest): boolean {
  const host = (req.headers.get('host') || '').toLowerCase();
  return host.startsWith('localhost:') || host.startsWith('127.0.0.1:') || host === 'localhost';
}
