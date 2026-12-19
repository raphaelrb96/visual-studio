import { NextResponse } from 'next/server';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import { resolveGeminiApiKey } from '@/lib/admin/ai-integrations';
import { recordAiUsage } from '@/lib/ai-telemetry/logger';

export const dynamic = 'force-dynamic';

const DEFAULT_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

export async function POST(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      collection: string;
      currentItem: Record<string, unknown>;
      instruction: string;
    };

    if (!body.collection || !body.currentItem || !body.instruction?.trim()) {
      return NextResponse.json(
        { error: 'Missing collection, currentItem or instruction' },
        { status: 400 }
      );
    }

    const apiKey = await resolveGeminiApiKey();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY não configurada no Cofre de Integrações ou .env.local.' },
        { status: 400 }
      );
    }

    const startedAt = Date.now();
    const prompt = `Você é o Diretor Técnico de Catálogo do Visual Studio v12.0 (100% 2D/2.5D, sem Three.js/WebGL/GLB/VRM, tinta plum #241726, sombras violeta #5B5173, zero logomarca automática em ativos globais).

COLEÇÃO: ${body.collection}
INSTRUÇÃO DO ADMIN: ${body.instruction}

JSON ATUAL DO ATIVO:
${JSON.stringify(body.currentItem, null, 2).slice(0, 18000)}

Retorne APENAS um JSON válido com:
{
  "summary": "Resumo curto em PT-BR do que foi alterado",
  "changedFields": ["campo1", "campo2"],
  "proposedPatch": { ...apenas os campos alterados ou adicionados para fazer merge no ativo... }
}`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      DEFAULT_MODEL
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: 'application/json',
        },
      }),
    });

    const latencyMs = Date.now() - startedAt;

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      await recordAiUsage({
        provider: 'gemini',
        model: DEFAULT_MODEL,
        category: 'text',
        feature: 'admin_catalog_ai_edit',
        mode: 'standard',
        status: 'error',
        latencyMs,
        tokens: {},
        inputSummary: `[${body.collection}] ${body.instruction}`,
        outputSummary: `HTTP ${res.status}`,
        errorMessage: errText.slice(0, 500),
        triggeredBy: session.uid,
      });
      return NextResponse.json(
        { error: `Gemini HTTP ${res.status}: ${errText.slice(0, 200)}` },
        { status: 502 }
      );
    }

    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const usage = data?.usageMetadata || {};
    const parsed = JSON.parse(text) as {
      summary?: string;
      changedFields?: string[];
      proposedPatch?: Record<string, unknown>;
    };

    await recordAiUsage({
      provider: 'gemini',
      model: DEFAULT_MODEL,
      category: 'text',
      feature: 'admin_catalog_ai_edit',
      mode: 'standard',
      status: 'success',
      latencyMs,
      tokens: {
        input: Number(usage.promptTokenCount || 0),
        output: Number(usage.candidatesTokenCount || 0),
        thinking: Number(usage.thoughtsTokenCount || 0),
        cached: Number(usage.cachedContentTokenCount || 0),
        total: Number(usage.totalTokenCount || 0),
      },
      inputSummary: `[${body.collection}] ${body.instruction}`,
      outputSummary: parsed.summary || 'Patch gerado com sucesso',
      triggeredBy: session.uid,
    });

    return NextResponse.json({
      ok: true,
      summary: parsed.summary || 'Alterações propostas pela IA.',
      changedFields: Array.isArray(parsed.changedFields)
        ? parsed.changedFields
        : Object.keys(parsed.proposedPatch || {}),
      proposedPatch: parsed.proposedPatch && typeof parsed.proposedPatch === 'object'
        ? parsed.proposedPatch
        : {},
    });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('[POST /api/admin/catalog/ai-edit] error:', err);
    return NextResponse.json({ error: 'Failed to generate AI edit patch' }, { status: 500 });
  }
}
