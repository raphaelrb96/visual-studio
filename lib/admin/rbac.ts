import { cookies } from 'next/headers';
import { adminAuth, adminDb } from '@/app/lib/firebase-admin';

export type AdminRole =
  | 'superadmin'
  | 'ops'
  | 'curator'
  | 'support'
  | 'financial_analyst';

export const ALL_ADMIN_ROLES: AdminRole[] = [
  'superadmin',
  'ops',
  'curator',
  'support',
  'financial_analyst',
];

export interface AdminSession {
  uid: string;
  email?: string;
  name?: string;
  role: AdminRole;
}

export class AdminAuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.name = 'AdminAuthError';
    this.status = status;
  }
}

/**
 * Verifies a Firebase ID token and ensures the user holds one of the allowed AdminRoles.
 * Checks Firebase Custom Claims (`role`) first, falling back to `users/{uid}.role` in Firestore.
 */
export async function verifyAdminToken(
  idToken: string,
  allowedRoles: AdminRole[] = ALL_ADMIN_ROLES
): Promise<AdminSession> {
  if (!idToken) {
    throw new AdminAuthError('Missing authentication token', 401);
  }

  let decoded;
  try {
    // `/api/auth/token` salva um Firebase Session Cookie em `auth-token` (com fallback para ID Token).
    // Portanto validamos primeiro como Session Cookie e, se não for, como ID Token (Bearer).
    try {
      decoded = await adminAuth.verifySessionCookie(idToken, true);
    } catch {
      decoded = await adminAuth.verifyIdToken(idToken);
    }
  } catch {
    throw new AdminAuthError('Invalid or expired authentication token', 401);
  }

  const normalizeRole = (raw: unknown): AdminRole | undefined => {
    if (typeof raw !== 'string') return undefined;
    const lower = raw.trim().toLowerCase();
    if (lower === 'super_admin' || lower === 'superadmin') return 'superadmin';
    if (ALL_ADMIN_ROLES.includes(lower as AdminRole)) return lower as AdminRole;
    return undefined;
  };

  let role = normalizeRole(decoded.role);
  let name = decoded.name as string | undefined;

  if (!role) {
    const userSnap = await adminDb.collection('users').doc(decoded.uid).get();
    if (userSnap.exists) {
      const data = userSnap.data();
      if (data?.isActive === false) {
        throw new AdminAuthError('User account is suspended', 403);
      }
      role = normalizeRole(data?.role);
      name = name || (data?.displayName as string | undefined) || (data?.name as string | undefined);
    }
  }

  if (!role || !ALL_ADMIN_ROLES.includes(role)) {
    throw new AdminAuthError('Forbidden: admin role required', 403);
  }

  if (role !== 'superadmin' && !allowedRoles.includes(role)) {
    throw new AdminAuthError(`Forbidden: requires one of [${allowedRoles.join(', ')}]`, 403);
  }

  return {
    uid: decoded.uid,
    email: decoded.email,
    name: name || decoded.email || decoded.uid,
    role,
  };
}

/**
 * Server-side guard for API routes using Authorization: Bearer <token> or `auth-token` cookie.
 */
export async function requireAdmin(
  request: Request,
  allowedRoles: AdminRole[] = ALL_ADMIN_ROLES
): Promise<AdminSession> {
  const authHeader = request.headers.get('authorization');
  let token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get('auth-token')?.value || '';
  }

  return verifyAdminToken(token, allowedRoles);
}

/**
 * Server Component guard reading `auth-token` from Next.js cookies.
 */
export async function requireAdminFromCookies(
  allowedRoles: AdminRole[] = ALL_ADMIN_ROLES
): Promise<AdminSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth-token')?.value || '';
    if (!token) return null;
    return await verifyAdminToken(token, allowedRoles);
  } catch {
    return null;
  }
}

export async function requireSuperAdmin(request: Request): Promise<AdminSession> {
  return requireAdmin(request, ['superadmin']);
}

export async function requireAdminPanelAccess(request: Request): Promise<AdminSession> {
  return requireSuperAdmin(request);
}

export async function requireSuperAdminFromCookies(): Promise<AdminSession | null> {
  return requireAdminFromCookies(['superadmin']);
}
