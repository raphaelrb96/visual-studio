import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { uid, bootstrapToken, version, installedFilesCount, status } = body as {
      uid?: string;
      bootstrapToken?: string;
      version?: string;
      installedFilesCount?: number;
      status?: string;
    };

    if (!uid || !bootstrapToken) {
      return NextResponse.json(
        { error: 'uid e bootstrapToken são obrigatórios' },
        { status: 400 }
      );
    }

    const userRef = adminDb.collection('users').doc(uid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      return NextResponse.json({ error: 'Usuário não encontrado' }, { status: 404 });
    }

    const userData = userSnap.data() || {};
    if (!userData.bootstrapToken || userData.bootstrapToken !== bootstrapToken) {
      return NextResponse.json({ error: 'bootstrapToken inválido' }, { status: 401 });
    }

    await userRef.set(
      {
        localStudioVersion: version || '2.0.0',
        localStudioFilesCount:
          typeof installedFilesCount === 'number' ? installedFilesCount : 0,
        localStudioStatus: status || 'ready',
        localStudioReadyAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    return NextResponse.json({
      ok: true,
      uid,
      localStudioVersion: version || '2.0.0',
      status: status || 'ready',
    });
  } catch (err) {
    console.error('[POST /api/studio/bootstrap/ack] error:', err);
    return NextResponse.json(
      { error: 'Erro ao confirmar inicialização do ambiente local' },
      { status: 500 }
    );
  }
}
