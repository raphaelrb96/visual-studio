---
description: Arquitetura Oficial v13.0 — Video Turbo (Super Editor de Vídeo & Trabalho v13.0 + Admin Manager Studio com 8 Grupos Expansíveis + 100% Cloud Hybrid Workers CPU/GPU L4 + API Pública White-Label /api-docs + Pipeline Cinematográfico de 8 Camadas + Narrativa-Primeiro).
---

# Video Turbo — Arquitetura Oficial v13.0 (Super Editor · Cloud-First · 2D/2.5D/3D · Narrativa-Primeiro)

## 1. Lei Fundamental: Cloud-First + Narrativa-Primeiro (Narration-First)
> **Regra Absoluta v13.0**:
> 1. **Nuvem como Única Fonte da Verdade**: **NUNCA** hardcodar narrações `.mp3` ou manifestos estáticos no código! Modelos (`video_models`), narrações (`global_audio_assets` + Firebase Storage), ambientes (`procedural_worlds`), objetos (`procedural_objects`), personagens (`procedural_characters`), efeitos (`effects`), textos animados (`animated_texts`) e estilos (`styles`) vivem no **Cloud Firestore + Firebase Storage**. Qualquer edição feita no **Aplicativo do ADM** (`PUT/PATCH /api/admin/catalog`) surte efeito imediato em toda a plataforma.
> 2. **Narrativa-Primeiro**: A duração real da narração na nuvem (`scene.narrationDurationSec`) SEMPRE comanda `scene.durationSec`, `startSec`, animações de texto, efeitos, personagens, objetos e gatilhos de SFX — nunca o inverso!
> 3. **Exportação MP4 Sob Comando Explícito + Múltiplas Variantes**: O `.mp4` só é renderizado quando o usuário dispara explicitamente **Exportar MP4**. Primeiro a timeline e a prévia são preenchidas etapa por etapa para revisão e edição granulada; um mesmo projeto/trabalho pode gerar múltiplas variantes MP4 (`exportVariants[]`).

## 2. Super Editor de Vídeo & Trabalho v13.0 (O Núcleo 80/20)
- **Componente Único Unificado (`components/studio/editor/SuperVideoEditor.tsx`)**: governa `/video-editor`, `/engine/[jobId]/editor` e `/admin/engine/[jobId]/editor` com a mesma experiência Obsidian & Gold.
- **Fundações 60fps**:
  - `types/studio-timeline.ts` (Contrato V2 retrocompatível: `LayerTransform`, `KeyframePoint`, `ClipTransitionConfig`, `AudioEnvelopeConfig`, `ClipGenerationMeta` com escudo humano `userLocked`, `TimelineWordTiming`, `ExportVariantRecord`).
  - `lib/studio-editor/keyframe-math.ts` (interpolação determinística compartilhada entre browser e `render-worker`), `clock-store.ts` (RAF 60fps desacoplado), `history-store.ts` (Undo/Redo 100 níveis + crash-recovery).
  - `lib/studio-audio/web-audio-engine.ts` + `waveform-extractor.ts` (3 barramentos Narration/BGM/SFX, Auto-Ducking em tempo real, seek instantâneo em qualquer ms, Master Limiter e Stereo VU Meter).
- **Super Timeline & 11 Containers Canva**:
  - `SuperVideoTimeline.tsx` (virtualização horizontal, `WaveformClipCanvas`, `TransitionBadge`, `KeyframeLane`, marcadores de palavra TTS na régua, snap magnético e atalhos NLE).
  - `SuperEditorShell.tsx` + `LeftIconRail.tsx` (56px) + `SuperEditorDrawerHost.tsx` (11 containers draggables).
  - `UniversalStageEngine.tsx` + `InteractiveStageOverlay.tsx` (Transform Gizmo + Safe Zones TikTok/Reels/YouTube) + `StageTransportBar.tsx` + `GranularInspectorPanel.tsx` + `lib/studio-3d/webgl-pool.ts`.
- **Montagem Progressiva & Cirurgia IA Granular**:
  - `lib/studio-editor/job-timeline-adapter.ts` (`mergeCloudJobIntoTimeline` preservando clipes `userLocked: true`) + `app/api/studio/editor/granular-ai/route.ts`.

## 3. Infraestrutura 100% Cloud Hybrid (CPU + GPU L4) & API Pública White-Label
- **Workers Cloud Run (`us-central1`)**:
  - `render-worker` (CPU-only: Node 20 + Playwright + FFmpeg `-14 LUFS`, conectado a `/stage-render` com `window.__VT_LOAD_TIMELINE_PROJECT`).
  - `ai-gpu-worker` (NVIDIA L4 24GB · Scale-to-Zero + GCS FUSE `gs://videoturbobr-ai-models` montado em `/models-cache`).
- **Roteamento Multi-Tenant (`lib/server/ai-provider-router.ts`)**: `gemini_platform` (ADM), `gemini_byok` (chave própria do usuário em `/settings`), `self_hosted_oss` (GPU Nuvem) e `vturbo_core` (`Agent V Beta` via fila Firestore `edge_llm_queue`, custo zero `costBrl: 0` e metadados obrigatórios de destino `collectionId`/`targetCollectionPath`/`workType`). Telemetria unificada (tokens LLM + segundos de GPU) em `lib/ai-telemetry/logger.ts`.
- **20 Agentes Especialistas (Perspectiva Grau Filho/Neto) & Fracionamento Atômico (`lib/agents/specialists-registry.ts`, `lib/planning/stage1-micro-orchestrator.ts`, `lib/server/ai-engine-cache.ts`)**:
  - Nós superiores (`core_orchestrator`, `step_3_temp_model`, `step_5_assets`, `step_6_enrich`, `step_8_render`) são orquestradores/divisores; os **Agentes Especialistas Nomeados** (`Codinome · Especialidades`) atuam nos **subtrabalhos de grau filho ou neto** (`edge_2gb`-friendly).
  - **Planejamento (`plans/generate`)**: Etapa P1 em 4 Ondas / 8 micro-grupos (`M1..M8`), com **`P1.2` (`Lyra`) escalado em lotes a cada 15s (`ceil(durationSec / 15)`)**; Etapa P2 em **`1 cena por lote` (`batchSize = 1`)** com anti-repetição `previousEffectId`.
  - **DAG de Jobs (`orchestrator.ts`)**: Trabalho 1 (`step_1_init`) estrutura o workflow e verifica cache do motor de IA (`getAiEngineCacheState()`); Trabalho 3 (`step_3_temp_model`) segmenta em `3.1` BGM (`Sonic`) + `3.2.1..3.2.N` Escolha do Efeito por Cena (`Echo`) + `3.3` Montagem Final do Modelo Temporário (`Echo`, `0ms IA`); Etapas 5 e 6 atribuem especialistas nomeados em cada nó filho/neto (`Axis`, `Terra`, `Kira`, `Bolt`, `Nova`, `Flux`, `Kael`).
  - **Cache do Motor de IA**: toda alteração em `prompt_templates` ou catálogo aciona `bumpAiEngineCacheRevision()` (`platform_config/ai_engine_cache_state`) + recálculo de `prefixCacheHash` para sincronia Matriz ↔ Nuvem ↔ Edge (`KV Cache` + `FTS5`).
- **API Pública & Documentação White-Label**: rotas `/api/v1/*` protegidas por `requirePublicApiKey()` + portal público `/api-docs` (Guia Rápido + Referência Técnica, sem expor nomes de modelos open-source internos).

## 4. Ecossistema 2D/2.5D/3D & Admin Manager Studio (`/admin`)
- **Pipeline Cinematográfico de 8 Camadas**: `EnvironmentRenderPipeline` (`1 model` → `8 post-processing`) + `SceneLightContext` + 33 Estilos Estruturais (`lib/studio-2d/style-shader-2d.ts`).
- **Admin Sidebar v13.0 (`components/admin/AdminSidebar.tsx`)**: 8 grupos expansíveis estilo Firebase, incluindo **`Artefatos Digitais`** (Modelos, Efeitos, Ambientes, Personagens, Objetos, Temas & Estilos, Textos Animados), Produção de Vídeos, Mídia & Storage (`Storage | Biblioteca` com marca padrão `video-turbo`), IA & Prompts (Prompt Studio), API & Integrações, Financeiro & Contas e Governança & Sistema.

## 5. Verificação & Ambiente
- **Verificação Automatizada**: `npx tsc --noEmit` + `node scripts/verify_studio_integrity.js`.
- **Sincronizar Catálogo na Nuvem**: `node scripts/sync_cloud_catalog.js`.
- **Windows / PowerShell 5.1**: use `;` em vez de `&&`; prefira Node.js (`.js`) + `ffmpeg`/`ffprobe` + `curl.exe`.
