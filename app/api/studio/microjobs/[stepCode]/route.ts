import { NextRequest, NextResponse } from 'next/server';
import { verifyStudioBearerAuth } from '@/lib/server/verify-auth';
import { executeMicrojobStep } from '@/lib/server/microjobs/orchestrator';
import { adminDb } from '@/app/lib/firebase-admin';
import {
  isValidMicrojobStepCode,
  type MicrojobApiRequest,
  type MicrojobApiResponse,
} from '@/lib/microjobs/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 3600;

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ stepCode: string }> }
) {
  try {
    const { stepCode } = await context.params;
    if (!isValidMicrojobStepCode(stepCode)) {
      const payload: MicrojobApiResponse = {
        ok: false,
        error: `Etapa de microtrabalho inválida: "${stepCode}".`,
      };
      return NextResponse.json(payload, { status: 400 });
    }

    const auth = await verifyStudioBearerAuth(req);
    const body = (await req.json().catch(() => ({}))) as Partial<MicrojobApiRequest>;

    const isAdmin = auth.email === 'super@admin.com';
    const uid = (isAdmin && body.uid) || auth.uid || body.uid || '';
    const brandId = String(body.brandId || '').trim();
    const jobId = String(body.jobId || '').trim();

    if (!uid || !brandId || !jobId) {
      const payload: MicrojobApiResponse = {
        ok: false,
        error: 'Parâmetros obrigatórios: uid, brandId e jobId.',
      };
      return NextResponse.json(payload, { status: 400 });
    }

    const resolvedProviderProfile =
      body.providerProfile || (isAdmin ? 'gemini_platform' : 'self_hosted_oss');
    const execution = await executeMicrojobStep({
      uid,
      brandId,
      jobId,
      stepCode,
      taskId: body.taskId,
      input: body.input || {},
      providerProfile: resolvedProviderProfile,
      isAdmin,
    });

    // Auto-execução SERVER-SIDE de subtrabalhos ramificados por um nó pai (ex.: Etapa 5 / Etapa 6):
    // Roda em background no servidor independente de timeout do navegador, respeitando o botão Pausar no Firestore.
    const spawnedList = Array.isArray(execution.result.spawnTasks) ? execution.result.spawnTasks : [];
    const skipAutoDrain = (body.input as Record<string, unknown> | undefined)?.skipAutoDrain === true;
    if (execution.result.ok && spawnedList.length > 0 && !skipAutoDrain) {
      const jobRef = adminDb
        .collection('users')
        .doc(uid)
        .collection('brands')
        .doc(brandId)
        .collection('jobs')
        .doc(jobId);

      // Limpa qualquer flag de pausa antiga antes de iniciar a fila
      await jobRef.update({ 'microjobGraph.pauseRequested': false }).catch(() => {});

      void (async () => {
        const drainQueue = async (tasks: typeof spawnedList) => {
          for (const st of tasks) {
            try {
              const snap = await jobRef.get();
              const gData = snap.data()?.microjobGraph as
                | { pauseRequested?: boolean; nodes?: Array<{ taskId: string; status: string }> }
                | undefined;
              const paused = Boolean(gData?.pauseRequested);
              if (paused) {
                // Ao pausar, tira o nó pai de `running` para `pending` para parar o spinner
                const updatedNodes = Array.isArray(gData?.nodes)
                  ? gData!.nodes.map((n) =>
                      n.status === 'running' ? { ...n, status: 'pending' } : n
                    )
                  : undefined;
                await jobRef
                  .update({
                    'microjobGraph.pauseRequested': false,
                    'microjobGraph.state': 'idle',
                    ...(updatedNodes ? { 'microjobGraph.nodes': updatedNodes } : {}),
                  })
                  .catch(() => {});
                return false;
              }
              let childExec = await executeMicrojobStep({
                uid,
                brandId,
                jobId,
                stepCode: st.stepCode,
                taskId: st.taskId,
                input: (st.input || {}) as Record<string, unknown>,
                providerProfile: resolvedProviderProfile,
                isAdmin,
              });
              if (
                !childExec.result.ok &&
                /502|503|504|timeout|terminated|fetch failed|abort|econnreset/i.test(
                  String(childExec.result.error || '')
                )
              ) {
                await new Promise((r) => setTimeout(r, 4000));
                childExec = await executeMicrojobStep({
                  uid,
                  brandId,
                  jobId,
                  stepCode: st.stepCode,
                  taskId: st.taskId,
                  input: (st.input || {}) as Record<string, unknown>,
                  providerProfile: resolvedProviderProfile,
                  isAdmin,
                });
              }
              if (!childExec.result.ok) {
                // Interrompe a fila ao ocorrer erro, mas marca APENAS o subtrabalho que falhou como `error`.
                // Nós pais já ramificados nunca são contaminados como `error` por falha de um filho/neto.
                const failedTaskId = childExec.node?.taskId || st.taskId;
                const errSnap = await jobRef.get();
                const errGraph = errSnap.data()?.microjobGraph as
                  | {
                      nodes?: Array<{
                        taskId: string;
                        status: string;
                        error?: string;
                        output?: Record<string, unknown>;
                        category?: string;
                      }>;
                    }
                  | undefined;
                if (Array.isArray(errGraph?.nodes)) {
                  const fixedNodes = errGraph.nodes.map((n) => {
                    if (n.taskId === failedTaskId) {
                      return {
                        ...n,
                        status: 'error',
                        error: childExec.result.error || 'Falha em subtrabalho filho.',
                      };
                    }
                    if (n.status === 'running') {
                      const hasCompletedOwnWork =
                        Boolean(n.output && Object.keys(n.output).length > 0);
                      return {
                        ...n,
                        status: hasCompletedOwnWork ? 'done' : 'pending',
                      };
                    }
                    return n;
                  });
                  await jobRef
                    .update({
                      'microjobGraph.state': 'error',
                      'microjobGraph.nodes': fixedNodes,
                    })
                    .catch(() => {});
                }
                return false;
              }
              const nestedSpawns = Array.isArray(childExec.result.spawnTasks)
                ? childExec.result.spawnTasks
                : [];
              if (childExec.result.ok && nestedSpawns.length > 0) {
                const keepGoing = await drainQueue(nestedSpawns);
                if (!keepGoing) return false;
              }
            } catch (childErr) {
              console.error(`[microjobs/auto-drain] Falha no subtrabalho ${st.taskId}:`, childErr);
            }
          }
          return true;
        };
        await drainQueue(spawnedList);
      })();
    }

    const response: MicrojobApiResponse = {
      ok: execution.result.ok,
      node: execution.node,
      result: execution.result,
      graph: execution.graph,
      error: execution.result.error,
    };

    return NextResponse.json(response, { status: execution.result.ok ? 200 : 422 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erro interno ao executar microtrabalho.';
    const payload: MicrojobApiResponse = { ok: false, error: message };
    return NextResponse.json(payload, { status: 500 });
  }
}
