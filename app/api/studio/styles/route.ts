import { NextRequest, NextResponse } from 'next/server';
import admin, { adminDb } from '@/app/lib/firebase-admin';
import { BUILTIN_VISUAL_STYLES, type VisualStyleRecord } from '@/lib/visual-styles';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const styleId = searchParams.get('id')?.trim();
    const family = searchParams.get('family')?.toLowerCase().trim() || '';
    const brandIdFilter = searchParams.get('brandId')?.trim() || '';
    const includeInactive = searchParams.get('includeInactive') === '1';

    const builtinMap = new Map<string, VisualStyleRecord>(
      BUILTIN_VISUAL_STYLES.map((s) => [s.id, s])
    );

    if (styleId) {
      const docSnap = await adminDb.collection('styles').doc(styleId).get();
      if (docSnap.exists) {
        const data = docSnap.data() as Partial<VisualStyleRecord>;
        const fallback = builtinMap.get(styleId);
        return NextResponse.json({
          ok: true,
          style: { ...(fallback || {}), ...data, id: docSnap.id },
        });
      }
      const fallback = builtinMap.get(styleId);
      if (fallback) {
        return NextResponse.json({ ok: true, style: fallback });
      }
      return NextResponse.json({ error: `Estilo "${styleId}" não encontrado.` }, { status: 404 });
    }

    const snap = await adminDb.collection('styles').get();
    const merged = new Map<string, VisualStyleRecord>();

    for (const s of BUILTIN_VISUAL_STYLES) {
      merged.set(s.id, s);
    }

    for (const d of snap.docs) {
      const data = d.data() as Partial<VisualStyleRecord> & {
        scope?: string;
        brandId?: string | null;
        isActive?: boolean;
      };
      if (!includeInactive && data.isActive === false) {
        merged.delete(d.id);
        continue;
      }
      if (data.scope === 'brand' && (!brandIdFilter || data.brandId !== brandIdFilter)) {
        continue;
      }
      // Firestore sempre vence para que edições no Aplicativo do ADM surtam efeito imediato
      if (data.schemaVersion === '4.0.0' || builtinMap.has(d.id)) {
        const fallback = builtinMap.get(d.id);
        merged.set(d.id, {
          ...(fallback || ({} as VisualStyleRecord)),
          ...data,
          cssSkinOverride: data.cssSkinOverride ?? fallback?.cssSkinOverride ?? '',
          id: d.id,
        } as VisualStyleRecord);
      }
    }

    let styles = Array.from(merged.values());
    if (family && family !== 'todos') {
      styles = styles.filter((s) => s.family.toLowerCase().includes(family));
    }

    return NextResponse.json({
      ok: true,
      schemaVersion: '4.0.0',
      count: styles.length,
      styles,
    });
  } catch (error) {
    console.error('[GET /api/studio/styles] Erro:', error);
    return NextResponse.json(
      { error: 'Erro ao carregar catálogo de Temas & Estilos.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      styles?: VisualStyleRecord[];
      style?: VisualStyleRecord;
    };

    const list =
      body.action === 'seed_styles'
        ? BUILTIN_VISUAL_STYLES
        : Array.isArray(body.styles)
          ? body.styles
          : body.style
            ? [body.style]
            : [];

    if (list.length === 0) {
      return NextResponse.json({ error: 'Nenhum estilo enviado.' }, { status: 400 });
    }

    const batch = adminDb.batch();
    for (const st of list) {
      const ref = adminDb.collection('styles').doc(st.id);
      batch.set(
        ref,
        {
          ...st,
          schemaVersion: '4.0.0',
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();

    return NextResponse.json({ ok: true, saved: list.length });
  } catch (error) {
    console.error('[POST /api/studio/styles] Erro:', error);
    return NextResponse.json({ error: 'Erro ao salvar estilos.' }, { status: 500 });
  }
}
