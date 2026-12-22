# Referência Oficial de Rotas — IA Interna, Orquestrador Cloud & Workers

Este documento centraliza **todas as rotas HTTP** usadas pela IA interna, pelo Orquestrador Cloud (Passos 1–7) e pelos dois workers dedicados (`ai-gpu-worker` e `render-worker`).

---

## 1. Rotas da Plataforma Next.js (`/api/...`)

| Método | Rota | Finalidade | Payload / Parâmetros |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/studio/jobs/run-cloud` | **Orquestrador Cloud (Passos 1 → 7 + disparo Render)** | `{ uid, brandId, jobId, aiProviderProfile: 'gemini_platform' \| 'gemini_byok' \| 'self_hosted_oss', executionMode: 'turbo' \| 'manual', isAdmin?, allowOssFallback? }` |
| `POST` | `/api/studio/prompts/build` | **Motor Universal de Prompts** (catálogo vivo + skills resumidas + overrides) | `{ kind, params: { brandName, title, idea, aspectRatio, scenesBatch, currentItem, ... }, forceRefresh? }` |
| `GET` | `/api/studio/jobs/next` | **Consulta o próximo trabalho da fila** | `?uid=<uid>&brandId=<brandId>&jobId=<jobId>&token=<jobToken>` |
| `POST` | `/api/studio/jobs/[jobId]/telemetry` | **Telemetria de etapas, logs e conclusão (`done`)** | `{ uid, brandId, jobToken, status, progress, currentStep, outputUrl?, thumbnailUrl?, durationMs?, tokensUsed?, log? }` |
| `GET` | `/api/studio/jobs/[jobId]/approve` | **Checkpoints 1 e 2 (aprovação do usuário)** | `?uid=<uid>&brandId=<brandId>&token=<jobToken>` |
| `GET` | `/api/user/byok` | **Consulta status da Gemini API Key do usuário (BYOK)** | `?uid=<uid>` → `{ hasGeminiKey, maskedKey }` |
| `PUT` | `/api/user/byok` | **Salva/remove Gemini API Key própria do usuário** | `{ uid, geminiApiKey }` |
| `GET` | `/api/admin/health` | **Saúde do Sistema (Firestore, Storage, Gemini, `ai-gpu-worker`, `render-worker`)** | — |
| `GET/PUT` | `/api/admin/prompts` | **Leitura/salvamento de prompts, skills e tópicos globais** | `{ kind, enabledTopics, enabledSkills, topicOverrides }` ou `{ globalTopicId, globalTopicContent }` |

---

## 2. Rotas do `ai-gpu-worker` (Cloud Run GPU · NVIDIA L4 24GB)

Base URL: `process.env.AI_GPU_WORKER_URL` · Header obrigatório: `x-worker-secret: <WORKER_SHARED_SECRET>`

| Método | Rota | Finalidade | Payload | Retorno |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Status da GPU L4 e VRAM | — | `{ ok, worker, gpuModel, vramGb, scaleToZero }` |
| `POST` | `/tts/fish` | Síntese de voz (Fish Audio / clonagem) | `{ text, voice, referenceAudioUrl? }` | `{ ok, engine, gpuModel, gpuSeconds }` |
| `POST` | `/image/generate` | Geração de imagens (Z-Image-Turbo / FLUX.1) | `{ prompt, model, aspectRatio }` | `{ ok, model, gpuModel, gpuSeconds }` |
| `POST` | `/video/generate` | Clipes de vídeo generativos (Wan 2.2 / LTX-2.5) | `{ prompt, model, durationSec }` | `{ ok, model, gpuModel, gpuSeconds }` |
| `POST` | `/lipsync/latentsync` | Lip-Sync em avatares (LatentSync 1.5/1.6) | `{ videoUrl, audioUrl, model }` | `{ ok, model, gpuModel, gpuSeconds }` |

---

## 3. Rotas do `render-worker` (Cloud Run CPU-only · Playwright + FFmpeg)

Base URL: `process.env.RENDER_WORKER_URL` · Header obrigatório: `x-worker-secret: <WORKER_SHARED_SECRET>`

| Método | Rota | Finalidade | Payload | Retorno |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Status CPU, Node e memória RSS | — | `{ ok, worker, type, runtime, rssMb }` |
| `POST` | `/render` | Executa Passos 8 → 11 (HyperFrames + FFmpeg `-14 LUFS` + Upload) | `{ uid, brandId, jobId, profile, executionMode }` | `202 { accepted, worker, jobId, stage }` |
