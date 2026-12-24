# Documentação Oficial da API — Orquestração de IA, Microtrabalhos (DAG) & Entrega MP4

> **Documento Espelho (Frontend)**: [PLAN_FRONTEND_API_INTEGRATION_SYNC.md](file:///c:/Users/Vaio/Projetos/visual-studio/docs/PLAN_FRONTEND_API_INTEGRATION_SYNC.md)
> **Regra de Sincronia**: todo endpoint, parâmetro de entrada, objeto de retorno e status definido aqui é o contrato único consumido pelo aplicativo do **Usuário** e do **ADM**.

---

## 1. Arquitetura Base da API (Fonte Única da Verdade)

1. **Prompts 100% Unificados**: todas as chamadas de IA no servidor devem gerar prompts exclusivamente via `buildUniversalPrompt` ([lib/prompts/universal-prompt-engine.ts](file:///c:/Users/Vaio/Projetos/visual-studio/lib/prompts/universal-prompt-engine.ts)) + overrides do ADM ([lib/server/prompt-templates-store.ts](file:///c:/Users/Vaio/Projetos/visual-studio/lib/server/prompt-templates-store.ts)). **Zero prompts hardcoded inline.**
2. **Roteador Multi-Tenant (`resolveAiProviderTarget`)**: [lib/server/ai-provider-router.ts](file:///c:/Users/Vaio/Projetos/visual-studio/lib/server/ai-provider-router.ts) decide o destino em cada chamada:
   - `gemini_platform`: exclusivo ADM (chave da plataforma).
   - `gemini_byok`: chave própria do usuário em `users/{uid}/secrets/integrations`.
   - `self_hosted_oss`: API interna GPU ([workers/ai-gpu-worker/main.py](file:///c:/Users/Vaio/Projetos/visual-studio/workers/ai-gpu-worker/main.py) · NVIDIA L4 24GB · **28 modelos open-source**).
3. **Cache Deduplicado (`ai_media_cache/{specHash}`)**: antes de gerar imagem, vídeo IA, TTS, Face Swap ou Lip-Sync, a API calcula `sha1` da especificação e reutiliza em `0ms` se já existir no Storage.
4. **Polimorfismo v13 (`scene.engineMode`)**: cada cena suporta `'2d-vector' | '3d-cinema' | 'ai-video-realistic'`.

---

## 2. Mapa Completo de Endpoints de IA & Processamento

### 2.1. Planejamento com IA (2 Etapas: Geral + Lotes Escaláveis de Cenas)
- **Endpoint**: `POST /api/studio/plans/generate` ([route.ts](file:///c:/Users/Vaio/Projetos/visual-studio/app/api/studio/plans/generate/route.ts))
- **Prompt Kinds Oficiais**:
  1. `planning` *(Etapa 1 · Fixa)*: preenche todos os atributos globais (`title`, `fullNarration`, `styleId`, `captionThemeId`, `typography`, `briefing`, `format`, `narration`, `audio`, `strategy`, `brandAssets`) usando apenas catálogos leves (`styles`, `animated_texts`, `sound_design`, `external_media`). **Zero cenas.**
  2. `planning_scenes_batch` *(Etapa 2 · Plano de Cenas · Escalável)*: executa em lotes de até **8 cenas** usando o catálogo completo de cena (`effects`, `worlds`, `characters`, `objects`, `transitions`) + narrativa/estilo travados da Etapa 1, garantindo exatamente `expectedSceneCount` cenas e cobertura de efeitos `>=` número de cenas. Suporta `onlyScenes: true` para regenerar apenas as cenas preservando 100% da Etapa 1.
- **Entrada**: `{ uid, brandId, planId, idea, referenceAssets[], modelId?, styleId?, providerProfile }`
- **Retorno**:
  ```json
  {
    "ok": true,
    "planId": "string",
    "status": "ready",
    "narrationText": "string",
    "styleId": "string",
    "scenes": [{ "order": 1, "engineMode": "2d-vector", "effectId": "...", "narrationSegment": "..." }],
    "tokensUsed": { "input": 0, "output": 0 }
  }
  ```
- **Persistência**: atualiza `users/{uid}/brands/{brandId}/plans/{planId}` com `status: 'ready'`.

---

### 2.2. Orquestrador de Trabalho em Grafo (DAG) — 11 Subnúcleos + Fan-out Escalável
- **Endpoint Único de Microtrabalho**: `POST /api/studio/microjobs/[stepCode]` ([route.ts](file:///c:/Users/Vaio/Projetos/visual-studio/app/api/studio/microjobs/%5BstepCode%5D/route.ts))
- **Motor**: [lib/server/microjobs/orchestrator.ts](file:///c:/Users/Vaio/Projetos/visual-studio/lib/server/microjobs/orchestrator.ts) + [lib/microjobs/types.ts](file:///c:/Users/Vaio/Projetos/visual-studio/lib/microjobs/types.ts).
- **Entrada Padrão**:
  ```json
  {
    "uid": "string",
    "brandId": "string",
    "jobId": "string",
    "taskId": "step_6_enrich_scene:3",
    "input": {},
    "providerProfile": "self_hosted_oss | gemini_byok | gemini_platform"
  }
  ```
- **Retorno Padrão**:
  ```json
  {
    "ok": true,
    "node": { "taskId": "...", "status": "done | waiting_approval | error", "summaryLog": "...", "previewData": {}, "durationMs": 420 },
    "result": { "ok": true, "output": {}, "spawnTasks": [], "requiresUserApproval": false },
    "graph": { "version": "v13-dag", "state": "running | paused_checkpoint | done | error", "totalNodes": 41, "completedNodes": 12, "nodes": [] }
  }
  ```

#### Mapeamento dos 11 Subnúcleos & Modelos Open-Source (`ai-gpu-worker`)
| `stepCode` | Subnodes (`spawnTasks`) | Motor / Modelo (`self_hosted_oss` ou Gemini) | Artefato Persistido no Firestore/Storage |
| :--- | :--- | :--- | :--- |
| `step_1_init` | — | Sistema | Inicializa `microjobGraph` + trava estilo/marca |
| `step_2_tts` | — | `/tts/fish` (`fish-speech-1.5`, `xtts-v2`, `f5-tts`, `kokoro-82m`) | `narrationAudioUrl`, `durationSec`, `wordTimings[]` |
| `step_3_temp_model` | — | `buildUniversalPrompt` → `qwen3-14b` / Gemini | `bgmAssetId` + `temporaryModel` sincronizado à fala |
| `step_4_checkpoint_1` | — | Pausa (`requiresUserApproval: true`) | Aprovação de voz, sotaque, tempos e trilha |
| `step_5_assets` | `step_5_asset_item:1..N` | `/image/generate` (`flux-1-schnell`, `z-image-turbo`) · `/video/generate` (`wan-2.2-5b`, `ltx-2.5`) · `/lipsync/latentsync` · `/faceswap/video` | URLs salvas em `ai_media_cache/{specHash}` + Storage |
| `step_6_enrich` | `step_6_enrich_scene:1..M` | `buildUniversalPrompt` → `qwen3-coder` / `deepseek-v4` / Gemini | Textos finais, slots visuais (Three.js + GSAP / HTML / SVG) e `sfxCues` relativos (`0 <= offsetSec <= sceneDur - 0.15`) |
| `step_7_validate` | `step_7_validate_scene:1..M` | Validação determinística | Integridade de textos, mídias e regra matemática de SFX |
| `step_8_render` | `step_8_render_scene:1..M` | `render-worker` (CPU/WebGL determinístico) | Blocos de vídeo por cena no Storage |
| `step_9_polish` | — | `buildUniversalPrompt` → `qwen3-coder` / Gemini | Transições suaves, micro-interações e reforço de SFX |
| `step_10_checkpoint_2` | — | Pausa (`requiresUserApproval: true`) | Prévia final visual + auditiva |
| `step_11_mix_deliver` | — | `render-worker` (`ffmpeg -14 LUFS` + `adelay` exato) | `.mp4` final + `thumbnailUrl` salvos em `users/{uid}/brands/{brandId}/videos/{videoId}` + `job.status = 'done'` |

---

### 2.3. Geração de Ativos de Biblioteca (Fora de um Trabalho)
Cada ativo criado separadamente na biblioteca do Usuário ou do ADM usa seu próprio `UniversalPromptKind` via `buildUniversalPrompt` e persiste direto no escopo correto (`Admin = Global` vs `User = Brand`):

| Recurso | Endpoint | Prompt Kind | Escopo Firestore |
| :--- | :--- | :--- | :--- |
| **Personagem 2D/3D** | `POST /api/studio/procedural/generate` | `character_create_edit` | `procedural_characters/{id}` (Global ou `scope: 'brand'`) |
| **Ambiente 2D/2.5D/3D** | `POST /api/studio/procedural/generate` | `world_create_edit` | `procedural_worlds/{id}` |
| **Objeto / Prop** | `POST /api/studio/procedural/generate` | `object_create_edit` | `procedural_objects/{id}` |
| **Efeito Visual + Estilo** | `POST /api/studio/effects/extract` | `effect_create_edit` | `effects/{id}` + `styles/{id}` |
| **Código Motion de Cena** | `POST /api/studio/generate-motion-code` | `motion_code_scene` | Retorna HTML + CSS + Three.js/GSAP |
| **Imagem IA Avulsa** | `POST /api/studio/generate-ai-image` / `/api/v1/media/image` | `ai_image_asset` | Storage + `ai_media_cache/{specHash}` |
| **Edição IA de Catálogo (ADM)** | `POST /api/admin/catalog/ai-edit` | Dinâmico por coleção | `PUT /api/admin/catalog` + `data_ledger` |

---

## 3. Implementação de Inferência Real na API (`ai-gpu-worker` + `orchestrator.ts`)
1. **`/llm/generate` (`workers/ai-gpu-worker/main.py`)**: inferência real com `transformers` (`AutoTokenizer` + `AutoModelForCausalLM`, `torch.float16`, `device_map="auto"`) suportando `qwen3-coder`, `deepseek-v4`, `codestral-22b`, `starcoder2-15b`, `qwen3-14b`, `llama-3.1-8b-instruct`, `mistral-nemo-12b` e `gemma-2-9b-it`, retornando `{ ok, model, text, parsedJson, gpuSeconds }`.
2. **`/tts/fish` (`workers/ai-gpu-worker/main.py`)**: inferência real de áudio PT-BR retornando `{ ok, engine, audioDataUrl, durationSec, gpuSeconds }` (via `kokoro` / `MMS-TTS` / `Bark` ou pipeline HuggingFace em GPU/CPU, sem stub vazio).
3. **`/video/generate` (`workers/ai-gpu-worker/main.py`)**: inferência real via `diffusers` (`DiffusionPipeline` para `wan-2.2-5b`, `ltx-2.5`, `hunyuanvideo-1.5`, `cogvideox-5b`) exportando `.mp4` em `videoDataUrl` + `durationSec`.
4. **`/lipsync/latentsync` & `/faceswap/video` (`workers/ai-gpu-worker/main.py`)**: execução real via CLI/pipeline local configurado (`LATENTSYNC_CMD` / `FACEFUSION_CMD` ou `insightface` + `ffmpeg`), retornando erro coerente, direto e simplificado caso o binário/peso não esteja montado no volume `/models-cache`.
5. **Orquestrador Unificado (`lib/server/microjobs/orchestrator.ts`)**: conecta `step_3_temp_model`, `step_6_enrich_scene` e `step_9_polish` ao `buildUniversalPrompt` e ao `/llm/generate` (ou Gemini apenas quando `profile` for explicitamente `gemini_platform`/`gemini_byok`), **sem fallback silencioso para Gemini**.
