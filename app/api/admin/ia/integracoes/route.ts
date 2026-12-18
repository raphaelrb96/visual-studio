import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { AdminAuthError, requireSuperAdmin } from '@/lib/admin/rbac';
import {
  getAiIntegrationsStatus,
  resolveGeminiApiKey,
  saveGeminiApiKey,
  saveGeminiTestResult,
} from '@/lib/admin/ai-integrations';

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    const status = await getAiIntegrationsStatus();
    return NextResponse.json({ ok: true, status });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro ao carregar integrações de IA' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSuperAdmin(request);
    const body = (await request.json()) as {
      action?: 'save' | 'test';
      geminiApiKey?: string;
      geminiEnabled?: boolean;
    };

    if (body.action === 'test') {
      const candidateKey = body.geminiApiKey?.trim() || (await resolveGeminiApiKey());
      if (!candidateKey) {
        await saveGeminiTestResult('error', 'Nenhuma GEMINI_API_KEY cadastrada.');
        return NextResponse.json(
          { ok: false, error: 'Nenhuma GEMINI_API_KEY configurada para testar.' },
          { status: 400 }
        );
      }

      try {
        const genAI = new GoogleGenerativeAI(candidateKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        const result = await model.generateContent('Responda apenas: OK');
        const text = result.response.text().trim();
        await saveGeminiTestResult('ok', `Conexão válida (${text.slice(0, 30)})`);
        const status = await getAiIntegrationsStatus();
        return NextResponse.json({ ok: true, message: 'Chave Gemini validada com sucesso!', status });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Falha na autenticação Gemini';
        await saveGeminiTestResult('error', msg);
        const status = await getAiIntegrationsStatus();
        return NextResponse.json({ ok: false, error: msg, status }, { status: 400 });
      }
    }

    await saveGeminiApiKey({
      geminiApiKey: body.geminiApiKey,
      geminiEnabled: body.geminiEnabled,
      updatedBy: session.email || session.uid,
    });
    const status = await getAiIntegrationsStatus();
    return NextResponse.json({ ok: true, status });
  } catch (err) {
    if (err instanceof AdminAuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: 'Erro ao salvar integração de IA' }, { status: 500 });
  }
}
