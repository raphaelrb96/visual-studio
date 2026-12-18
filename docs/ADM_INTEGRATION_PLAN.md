# Plano de Integração — Aplicativo ADM × Visual Studio v5.0

Este documento mapeia todos os pontos de integração entre o **Visual Studio SaaS** e o **Aplicativo ADM** (painel administrativo, gestão de chaves de API, créditos/tokens e auditoria).

---

## 1. Papel do Aplicativo ADM na Arquitetura v5.0
O Visual Studio já possui todas as rotas de IA automática implementadas esperando uma `GEMINI_API_KEY` válida e telemetria centralizada. O Aplicativo ADM é responsável por:
1. **Gestão de Chaves de API (`GEMINI_API_KEY`)**: configurar, rotacionar e validar a chave Gemini usada pelo servidor (ou por tenant/plano).
2. **Controle de Créditos & Consumo de Tokens**: contabilizar `inputTokens`, `outputTokens` e `totalTokens` por `uid` e `brandId` a cada chamada automática de IA.
3. **Auditoria de Planejamentos e Trabalhos**: acompanhar itens em `draft`, `ready`, `dispatched` e `done`, além do tempo total de execução (`durationMs`) e modelo utilizado.
4. **Gestão de Catálogos Globais**: administrar `styles/{id}`, `effects/{id}` e `video_models/{id}` no Firestore.

---

## 2. Endpoints de IA Automática do Visual Studio
Todos os pontos abaixo já estão ativos na interface do Visual Studio e consomem `GEMINI_API_KEY`:

| Endpoint | Acionado por | Função |
| :--- | :--- | :--- |
| `POST /api/studio/plans/generate` | Botão **Criar com IA** (`/create`) e **Gerar com IA** (`/planning` em rascunhos) | Gera o planejamento v5.0 completo em JSON (`beats[]`, `startSec → endSec`, `customEffectOptions[3]`) e salva com `status: 'ready'`. |
| `POST /api/studio/cloud-ai/step` | **Mapa do Fluxo v5.2** (`/dashboard`) | Executa e valida etapas individuais (`step-0-3-plan`, `step-1-1-refs`, `step-1-2-ephemeral`, `step-2-1-enrich`, `step-2-2-validate`). |
| `POST /api/studio/cloud-ai/run` | Execução automática em nuvem | Roda o pipeline completo de roteiro e planejamento em nuvem. |
| `POST /api/studio/effects/extract` | Botão **Extrair com IA** (`/effects`) | Analisa vídeo de referência e salva Estilo (`styles/{id}`) + Efeitos (`effects/{id}`) no Firestore. |
| `POST /api/studio/generate-motion-code` | Editor de Vídeo (`/editor` e `/video-editor`) | Gera código HTML + CSS + GSAP personalizado para uma cena. |

---

## 3. Contrato de Telemetria & Consumo de Tokens (ADM)
Para cada chamada de IA concluída, o módulo de integração do ADM deve registrar (ou receber via webhook/Firestore):

```json
{
  "uid": "string",
  "brandId": "string",
  "resourceType": "plan | effect_extract | motion_code | cloud_step | render_job",
  "resourceId": "string",
  "model": "gemini-2.5-flash",
  "inputTokens": 0,
  "outputTokens": 0,
  "totalTokens": 0,
  "durationMs": 0,
  "status": "ok | error",
  "createdAt": "ISO-8601"
}
```

---

## 4. Coleções Firestore Compartilhadas
- `users/{uid}/brands/{brandId}` — Brand Kit, paleta oficial, `essentialAssets[]`, `favoriteAssets[]`, `favoriteAudioIds[]`.
- `users/{uid}/brands/{brandId}/plans/{planId}` — Planejamentos (`status: 'draft' | 'ready' | 'dispatched' | 'done'`, `modelId`, `styleId`, `selectedEffectIds[]`, `beats[]` com `customEffectOptions[]` e `selectedCustomOptionId`).
- `users/{uid}/brands/{brandId}/jobs/{jobId}` — Trabalhos na fila do motor (`promptText`, `manifestAssets[]`, `telemetry`).
- `styles/{styleId}` | `effects/{effectId}` | `video_models/{modelId}` — Catálogos globais da plataforma.

---

## 5. Checklist para o Agente do Aplicativo ADM
1. Criar tela/serviço no ADM para cadastrar e validar `GEMINI_API_KEY` (e/ou chaves por usuário/plano).
2. Criar endpoint ou listener de consumo de tokens (`inputTokens`, `outputTokens`, `totalTokens`, `durationMs`, `model`) para faturamento e limites por usuário.
3. Exibir painel de auditoria no ADM listando planejamentos (`plans`), trabalhos (`jobs`) e extrações de efeitos com filtro por `uid` e `brandId`.
4. Garantir regras de segurança do Firestore permitindo leitura/escrita administrativa pelo ADM via Firebase Admin SDK.
