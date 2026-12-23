import { NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { appendLedgerEntry } from '@/lib/ledger/appendLedgerEntry';

export const dynamic = 'force-dynamic';

export type AdminJobTab = 'jobs' | 'plans' | 'videos';

export interface AdminJobItem {
  id: string;
  docPath: string;
  tab: AdminJobTab;
  uid: string;
  brandId: string;
  title: string;
  status: string;
  progress: number;
  currentStep: string;
  currentFrame: number;
  totalFrames: number;
  modelId: string;
  styleId: string;
  videoUrl: string;
  errorMessage: string;
  priority: string;
  durationMs: number;
  microjobNodesDone?: number;
  microjobNodesTotal?: number;
  createdAtIso: string;
  updatedAtIso: string;
  raw?: Record<string, unknown>;
}

function serializeFirestoreValue(val: unknown): unknown {
  if (val === null || val === undefined) return val;
  if (typeof val === 'object' && 'toDate' in (val as Record<string, unknown>) && typeof (val as { toDate?: unknown }).toDate === 'function') {
    try {
      const d = (val as { toDate: () => Date }).toDate();
      return { seconds: Math.floor(d.getTime() / 1000), iso: d.toISOString() };
    } catch {
      return null;
    }
  }
  if (Array.isArray(val)) return val.map(serializeFirestoreValue);
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = serializeFirestoreValue(v);
    }
    return out;
  }
  return val;
}

function toIso(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return '';
    }
  }
  return '';
}

function parseTenantFromPath(docPath: string): { uid: string; brandId: string } {
  const parts = docPath.split('/');
  const usersIdx = parts.indexOf('users');
  const brandsIdx = parts.indexOf('brands');
  return {
    uid: usersIdx >= 0 && parts[usersIdx + 1] ? parts[usersIdx + 1] : '',
    brandId: brandsIdx >= 0 && parts[brandsIdx + 1] ? parts[brandsIdx + 1] : '',
  };
}

function normalizeDoc(
  doc: FirebaseFirestore.QueryDocumentSnapshot,
  tab: AdminJobTab,
  includeRaw = false
): AdminJobItem {
  const data = doc.data() || {};
  const docPath = doc.ref.path;
  const tenant = parseTenantFromPath(docPath);
  const createdAtIso = toIso(data.createdAt) || String(data.createdAtIso || '');
  const updatedAtIso = toIso(data.updatedAt) || String(data.updatedAtIso || createdAtIso);

  const item: AdminJobItem = {
    id: doc.id,
    docPath,
    tab,
    uid: String(data.userId || data.uid || tenant.uid || ''),
    brandId: String(data.brandId || tenant.brandId || ''),
    title: String(data.title || data.topic || data.name || data.videoTitle || doc.id),
    status: String(data.status || (tab === 'videos' ? 'done' : 'queued')),
    progress: Number(data.progress ?? data.progressPct ?? (data.status === 'done' || data.status === 'completed' ? 100 : 0)),
    currentStep: String(data.currentStep || data.stage || ''),
    currentFrame: Number(data.currentFrame || 0),
    totalFrames: Number(data.totalFrames || 0),
    modelId: String(data.modelId || data.videoModelId || ''),
    styleId: String(data.styleId || ''),
    videoUrl: String(data.videoUrl || data.outputUrl || data.downloadUrl || ''),
    errorMessage: String(data.errorMessage || data.error || ''),
    priority: String(data.priority || 'normal'),
    durationMs: Number(data.durationMs || data.renderDurationMs || 0),
    microjobNodesDone: typeof data.microjobGraph?.completedNodes === 'number' ? data.microjobGraph.completedNodes : undefined,
    microjobNodesTotal: typeof data.microjobGraph?.totalNodes === 'number' ? data.microjobGraph.totalNodes : undefined,
    createdAtIso,
    updatedAtIso,
  };

  if (includeRaw) {
    item.raw = {
      id: doc.id,
      userId: item.uid,
      brandId: item.brandId,
      ...(serializeFirestoreValue(data) as Record<string, unknown>),
    };
  }

  return item;
}

async function fetchSubcollectionItems(
  tab: AdminJobTab,
  limitCount: number,
  includeRaw = false
): Promise<AdminJobItem[]> {
  try {
    const snap = await adminDb.collectionGroup(tab).limit(limitCount).get();
    return snap.docs.map((d) => normalizeDoc(d, tab, includeRaw));
  } catch (err) {
    console.warn(`[GET /api/admin/jobs] collectionGroup('${tab}') fallback triggered:`, err);
    const items: AdminJobItem[] = [];
    const usersSnap = await adminDb.collection('users').limit(60).get();
    for (const userDoc of usersSnap.docs) {
      const brandsSnap = await userDoc.ref.collection('brands').limit(20).get();
      for (const brandDoc of brandsSnap.docs) {
        const subSnap = await brandDoc.ref.collection(tab).limit(20).get();
        for (const d of subSnap.docs) {
          items.push(normalizeDoc(d, tab, includeRaw));
          if (items.length >= limitCount) return items;
        }
      }
    }
    return items;
  }
}

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const { searchParams } = new URL(request.url);
    const logsFor = searchParams.get('logsFor')?.trim();

    if (logsFor) {
      if (!logsFor.startsWith('users/') || !logsFor.includes('/jobs/')) {
        return NextResponse.json({ error: 'Invalid job docPath' }, { status: 400 });
      }
      const logsSnap = await adminDb.doc(logsFor).collection('logs').limit(200).get();
      const logs = logsSnap.docs
        .map((d) => {
          const data = d.data() || {};
          return {
            id: d.id,
            level: String(data.level || 'info'),
            message: String(data.message || data.text || JSON.stringify(data)),
            timestampIso: toIso(data.timestamp || data.createdAt) || String(data.timestampIso || ''),
          };
        })
        .sort((a, b) => a.timestampIso.localeCompare(b.timestampIso));
      return NextResponse.json({ docPath: logsFor, logs });
    }

    const tabParam = searchParams.get('tab') as AdminJobTab | null;
    const tab: AdminJobTab =
      tabParam === 'plans' || tabParam === 'videos' ? tabParam : 'jobs';
    const status = searchParams.get('status')?.trim() || '';
    const includeRaw = searchParams.get('full') === '1' || searchParams.get('full') === 'true';
    const limitParam = Math.min(Number(searchParams.get('limit') || '150'), 400);

    let items = await fetchSubcollectionItems(tab, limitParam, includeRaw);
    if (status) {
      items = items.filter((i) => i.status === status);
    }

    items.sort((a, b) =>
      (b.updatedAtIso || b.createdAtIso).localeCompare(a.updatedAtIso || a.createdAtIso)
    );

    const summary = {
      total: items.length,
      queued: items.filter((i) => i.status === 'queued' || i.status === 'pending').length,
      rendering: items.filter((i) => i.status === 'rendering' || i.status === 'processing').length,
      done: items.filter((i) => i.status === 'done' || i.status === 'completed').length,
      failed: items.filter((i) => i.status === 'failed' || i.status === 'error').length,
    };

    return NextResponse.json({ tab, jobs: items, summary });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[GET /api/admin/jobs] error:', err);
    return NextResponse.json({ error: 'Failed to load jobs' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      docPath?: string;
      id?: string;
      action: 'retry' | 'cancel' | 'priority_high';
    };

    const docPath = body.docPath?.trim();
    if (!docPath || !docPath.startsWith('users/') || !body.action) {
      return NextResponse.json({ error: 'Missing valid docPath or action' }, { status: 400 });
    }

    const docRef = adminDb.doc(docPath);
    const snap = await docRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: 'Job document not found' }, { status: 404 });
    }
    const prev = snap.data() || {};
    const tenant = parseTenantFromPath(docPath);

    const patch: Record<string, unknown> = {
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedByAdminUid: session.uid,
    };

    if (body.action === 'retry') {
      patch.status = 'queued';
      patch.progress = 0;
      patch.errorMessage = '';
      patch.error = '';
    } else if (body.action === 'cancel') {
      patch.status = 'cancelled';
    } else if (body.action === 'priority_high') {
      patch.priority = 'high';
    }

    await appendLedgerEntry(
      {
        scope: 'public',
        ownerId: null,
        entityType: 'job',
        entityId: snap.id,
        action: 'status_change',
        actor: { id: session.uid, type: 'admin', label: session.role },
        before: { status: prev.status, priority: prev.priority || 'normal', docPath },
        after: { status: patch.status || prev.status, priority: patch.priority || prev.priority || 'normal', docPath },
        metadata: { uid: tenant.uid, brandId: tenant.brandId, docPath },
        idempotencyKey: `admin_job:${snap.id}:${body.action}:${Date.now()}`,
        reason: `Admin acionou ${body.action} no trabalho ${docPath}`,
      },
      (tx) => {
        tx.update(docRef, patch);
      }
    );

    return NextResponse.json({
      ok: true,
      id: snap.id,
      docPath,
      status: patch.status || prev.status,
      priority: patch.priority || prev.priority || 'normal',
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[PATCH /api/admin/jobs] error:', err);
    return NextResponse.json({ error: 'Failed to update job' }, { status: 500 });
  }
}
