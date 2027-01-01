import { NextResponse } from 'next/server';
import { adminDb } from '@/app/lib/firebase-admin';
import {
  AI_FUNCTION_CATEGORIES,
  CURATED_OPEN_MODELS,
} from '@/lib/ai/curated-models-catalog';
import {
  COMMERCIAL_ENGINE_NAME,
  COMMERCIAL_MODELS,
} from '@/lib/ai/commercial-brand';
import { getPlatformGlobalSettings } from '@/lib/server/platform-settings';

export const dynamic = 'force-dynamic';

/**
 * GET /api/studio/ai-models
 * - Padrão (usuário final / front-end): retorna a opção comercial única da plataforma
 *   ("vTurbo Core"), escondendo nomes técnicos de LLMs/infraestrutura.
 *   Internamente, o back-end resolve cada alias para o modelo real salvo no ADM.
 * - `?scope=admin`: retorna o catálogo técnico completo (45 modelos open-source reais).
 */
export async function GET(request: Request) {
  try {
    const reqUrl = new URL(request.url);
    const scope = (reqUrl.searchParams.get('scope') || 'user').toLowerCase();

    if (scope !== 'admin') {
      const commercialList = [
        {
          id: COMMERCIAL_MODELS.text.id,
          label: COMMERCIAL_MODELS.text.label,
          badge: COMMERCIAL_MODELS.text.badge,
          provider: 'self_hosted_oss',
          category: 'text',
        },
        {
          id: COMMERCIAL_MODELS.text.id,
          label: COMMERCIAL_MODELS.text.label,
          badge: COMMERCIAL_MODELS.text.badge,
          provider: 'self_hosted_oss',
          category: 'code',
        },
        {
          id: COMMERCIAL_MODELS.image.id,
          label: COMMERCIAL_MODELS.image.label,
          badge: COMMERCIAL_MODELS.image.badge,
          provider: 'self_hosted_oss',
          category: 'image',
        },
        {
          id: COMMERCIAL_MODELS.video.id,
          label: COMMERCIAL_MODELS.video.label,
          badge: COMMERCIAL_MODELS.video.badge,
          provider: 'self_hosted_oss',
          category: 'video',
        },
      ];
      return NextResponse.json({
        ok: true,
        engineName: COMMERCIAL_ENGINE_NAME,
        models: commercialList,
      });
    }

    const [snap, globalSettings] = await Promise.all([
      adminDb.collection('ai_models').where('isActive', '==', true).get().catch(() => null),
      getPlatformGlobalSettings().catch(() => null),
    ]);

    const disabledSet = new Set(globalSettings?.disabledModelIds || []);
    const byKey = new Map<
      string,
      {
        id: string;
        label: string;
        badge?: string;
        provider: string;
        category: string;
        license?: string;
        requiresApiKey?: boolean;
        hostTarget?: string;
        runtimeStatus?: string;
      }
    >();

    for (const m of CURATED_OPEN_MODELS) {
      if (disabledSet.has(m.id)) continue;
      const key = `${m.provider}:${m.category}:${m.id}`;
      byKey.set(key, {
        id: m.runtimeModelName || m.id,
        label: m.displayName,
        badge: m.hostTarget === 'ubuntu_selfhosted' ? 'Servidor Próprio · R$0' : 'Open-Source',
        provider: m.provider,
        category: m.category,
        license: m.license,
        requiresApiKey: m.requiresApiKey,
        hostTarget: m.hostTarget,
        runtimeStatus: m.runtimeStatus,
      });
    }

    if (snap) {
      for (const doc of snap.docs) {
        const d = doc.data() || {};
        const id = String(d.modelId || doc.id);
        if (disabledSet.has(id) || id === 'agent-v-beta') continue;
        const provider = String(d.provider || 'self_hosted_oss');
        const category = String(d.category || 'text');
        const key = `${provider}:${category}:${id}`;
        if (!byKey.has(key)) {
          byKey.set(key, {
            id,
            label: String(d.displayName || d.label || doc.id),
            badge: d.badge ? String(d.badge) : undefined,
            provider,
            category,
          });
        }
      }
    }

    return NextResponse.json({
      ok: true,
      engineName: COMMERCIAL_ENGINE_NAME,
      models: Array.from(byKey.values()),
      aiRouting: globalSettings?.aiRouting || null,
      categories: AI_FUNCTION_CATEGORIES,
    });
  } catch {
    return NextResponse.json({
      ok: true,
      engineName: COMMERCIAL_ENGINE_NAME,
      models: [
        {
          id: COMMERCIAL_MODELS.text.id,
          label: COMMERCIAL_MODELS.text.label,
          badge: COMMERCIAL_MODELS.text.badge,
          provider: 'self_hosted_oss',
          category: 'text',
        },
      ],
    });
  }
}
