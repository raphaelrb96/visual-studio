# Referência Oficial de Tipagem e Schemas de Prompts (`types/prompt-schemas.ts`)

> **Fonte Única da Verdade**: Todos os contratos TypeScript e schemas JSON de retorno de IA do Video Turbo vivem em [`types/prompt-schemas.ts`](../types/prompt-schemas.ts).
> Tanto o **Motor Universal de Prompts** (`lib/prompts/universal-prompt-engine.ts`) quanto a **Interface de Criação** (`app/(dashboard)/create/page.tsx`) e a **API de Planejamento** (`app/api/studio/plans/generate/route.ts`) consomem diretamente esse módulo.

---

## 1. Arquitetura Unificada (`types/`)

| Arquivo | Responsabilidade |
| :--- | :--- |
| `types/prompt-schemas.ts` | Contratos TS + `PROMPT_RESPONSE_SCHEMAS` dos 16 `UniversalPromptKind` + builder `buildPlanningGeneralSchemaJson()` |
| `types/studio-timeline.ts` | Contrato V2 da Super Timeline 60fps (keyframes, áudio, `userLocked`, `exportVariants`) |
| `types/pipeline-contracts.ts` | Contratos de execução entre workers e pipeline |
| `types/job-queue.ts` | Tipagem de fila de trabalhos, prioridades e `JobManifestAsset` |
| `types/studio.ts` | Tipagens gerais de estúdio |

---

## 2. Etapa 1 — Planejamento Geral (`kind: "planning"`)

Interface TypeScript: **`PlanningGeneralOutput`** (`types/prompt-schemas.ts`).

| Bloco | Atributos | Origem na Interface (`/create`) |
| :--- | :--- | :--- |
| **Raiz** | `title`, `idea`, `styleId`, `modelId`, `narrativeFormat`, `captionThemeId`, `typography`, `fullNarration`, `brandAssets` | Cabeçalho + Direção Geral |
| **`briefing`** | `brandOrTopic`, `mainMessage`, `audience`, `region`, `objective`, `ctaText`, `pronunciation` | Accordion *1. Briefing* |
| **`format`** | `aspectRatio`, `platform`, `fps`, `durationSec`, `sceneDurationSec`, `hookStyle`, `cutPacing`, `motionIntensity`, `transitions[]`, `syncSubtitles`, `endCard` | Accordion *2. Formato e Tempo* |
| **`visual`** | `primaryColor`, `secondaryColor`, `sceneBg`, `imageType`, `logoPath`, `heroCharacterId`, `heroAction`, `heroEnvironmentId`, `searchArchiveOrg`, `allowPolymorphicCreativeSlots`, `allowDynamicEffectExtension` | Accordion *3. Visual, Movimento & Narrativa* |
| **`narration`** | `voice`, `rate`, `tone` | Accordion *4. Narração* |
| **`audio`** | `includeBgm`, `bgmType`, `bgmStyle`, `bgmRoute`, `sfxLevel`, `bgmDucking` | Accordion *5. Trilha e SFX* |
| **`strategy`** | `pillar`, `persona`, `funnel_stage`, `storyboardStrategy` | Drawer *Estratégia* |
| **`socialPublication`** | `titleSuggestions[3]`, `shortDescriptionSuggestions[3]`, `longDescriptionSuggestions[3]`, `hashtags[]` | Copy pronta para publicação nas redes sociais (3 títulos, 3 descrições curtas, 3 descrições longas) |
| **`production`** | `renderEngine`, `visualQa`, `extraNotes` | Accordion *6. Entrega e Qualidade* |
| **`delivery`** | `priority`, `outputFilename`, `scheduledFor` | Drawer *Agendamento & Entrega* |

---

## 3. Etapa 2 — Plano de Cenas em Lote (`kind: "planning_scenes_batch"`)

Interface TypeScript: **`PlanningScenesBatchOutput`** (`types/prompt-schemas.ts`).

- Retorna `{ scenes: PlanningSceneItemSchema[] }` com `order`, `title`, `act`, `startSec`, `endSec`, `sceneSpeed`, `effectId`, `worldId`, `characterIds`, `propIds`, `sfxRoles`, `cameraMove`, `transitionIn`, `spoken`, `onScreenText`, `visualIntent`.

---

## 4. Todos os 19 Tópicos de Schema JSON e Variáveis `{{SCHEMA_*}}`

Cada tipo de objeto de retorno possui agora **seu próprio tópico dedicado de Schema** (`schema_*`) + **variável de tipagem dinâmica** (`{{SCHEMA_*}}`) definida em `PROMPT_SCHEMA_TOPICS_META` dentro de `types/prompt-schemas.ts` — nunca escrita manualmente nos tópicos:

| `UniversalPromptKind` | Tópico Dedicado | Variável de Tipagem | Objeto de Retorno |
| :--- | :--- | :--- | :--- |
| `planning` | `schema_planning` | `{{SCHEMA_PLANNING}}` | Planejamento Geral (Etapa 1 + `socialPublication`) |
| `planning_scenes_batch` | `schema_planning_scenes` | `{{SCHEMA_PLANNING_SCENES}}` | Lote de Cenas (Etapa 2) |
| `worker_job` | `schema_worker_job` | `{{SCHEMA_WORKER_JOB}}` | Fila de Render (`scenes_queue[]` + `renderChecklist`) |
| `scene_enrichment` | `schema_scene_enrichment` | `{{SCHEMA_SCENE_ENRICHMENT}}` | Enriquecimento de Micro-Lotes + `polishManifest` |
| `queue_dispatch` | `schema_queue_dispatch` | `{{SCHEMA_QUEUE_DISPATCH}}` | Despacho de Fila de Trabalhos |
| `effect_create_edit` | `schema_effect` | `{{SCHEMA_EFFECT}}` | Efeito Visual (360×640, tokens `--st-*`, GSAP, SFX) |
| `model_create_edit` | `schema_model` | `{{SCHEMA_MODEL}}` | Modelo de Vídeo Composto |
| `world_create_edit` | `schema_world` | `{{SCHEMA_WORLD}}` | Ambiente 2D/2.5D (`groundPlane`, 8 camadas, luz) |
| `character_create_edit` | `schema_character` | `{{SCHEMA_CHARACTER}}` | Personagem 2D (rig, visemas, `dualColorLock`) |
| `object_create_edit` | `schema_object` | `{{SCHEMA_OBJECT}}` | Objeto 2D (`motionPreset`, `propConfig`, SVG) |
| `style_create_edit` | `schema_style` | `{{SCHEMA_STYLE}}` | Tema & Estilo (`tokens`, `surfaceFx`, `aiDirectives`) |
| `animated_text_create_edit` | `schema_animated_text` | `{{SCHEMA_ANIMATED_TEXT}}` | Texto Animado & Legenda |
| `temporary_model_audio` | `schema_temporary_model_audio` | `{{SCHEMA_TEMPORARY_MODEL_AUDIO}}` | Modelo Temporário + BGM + SFX |
| `noble_assets` | `schema_noble_assets` | `{{SCHEMA_NOBLE_ASSETS}}` | Ativos Nobres Sob Demanda |
| `polish_qa` | `schema_polish_qa` | `{{SCHEMA_POLISH_QA}}` | Auditoria Visual & Patch de Polimento |
| `reference_extract_8in1` | `schema_reference_8in1` | `{{SCHEMA_REFERENCE_8IN1}}` | Extrator 8-em-1 de Referência |
| `brand_enrich` | `schema_brand_enrich` | `{{SCHEMA_BRAND_ENRICH}}` | Brand Kit + Mini-Dossiê |
| `narration_expand` | `schema_narration_expand` | `{{SCHEMA_NARRATION_EXPAND}}` | Expansão de Narração Contínua PT-BR |
| `bgm_selection` | `schema_bgm_selection` | `{{SCHEMA_BGM_SELECTION}}` | Seleção de Trilha Sonora (BGM) |

> **Regra de Manutenção**: Ao adicionar ou enriquecer qualquer campo de retorno, atualize apenas `types/prompt-schemas.ts`. Todas as variáveis `{{SCHEMA_*}}`, os tópicos do Prompt Studio e o Motor Universal herdam a tipagem automaticamente sem duplicação.

---

## 5. Otimização de Prompts (`standard` vs. `compact`), Top-K e Telemetria

- **Perfis de Densidade (`PromptDensity = 'standard' | 'compact'`)**:
  - `standard`: usa `content` integral + `PROMPT_RESPONSE_SCHEMAS` + catálogo completo.
  - `compact`: usa `compactContent` canônico deduplicado em tópicos (`_global_topics`) e skills (`_global_skills`) com fallback automático via `normalizeToCompact()`, `PROMPT_RESPONSE_SCHEMAS_COMPACT`, cabeçalho enxuto `COMPACT_BRAND_IDENTITY_HEADER` (~35 tokens) e **100% dos catálogos completos sem corte** (especialmente **Temas & Estilos** e **Efeitos Visuais** com `min Xs`, `SFX` e todas as `Vars`, que são base inegociável da qualidade visual).
- **Metadados de Compilação (`CompiledPromptMetadata`)**:
  - Retornados por `buildUniversalPrompt()` e aceitos em `recordAiUsage({ promptMetadata })` (`lib/ai-telemetry/logger.ts`): `promptKind`, `promptDensity`, `estimatedTokensIn`, `catalogItemsInjected`, `deduplicatedTopicsCount`.
- **Auditoria Visual no Prompt Studio (`/admin/prompts`)**:
  - Medidor de tokens (`Math.ceil(chars / 4)`) por Prompt, Tópico e Skill (Standard e Compact).
  - Faixas de saúde: **Ótimo (`<= 500` tokens)**, **Moderado (`501–800`)**, **Pesado (`> 800`, com alerta)**.
  - Preview comparativo lado a lado (`Standard` | `Compact` | `Comparar`) com percentual de economia antes de salvar.
