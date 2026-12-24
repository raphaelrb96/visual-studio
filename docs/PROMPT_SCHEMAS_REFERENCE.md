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

## 4. Todos os 16 `UniversalPromptKind`

Todos definidos em `PROMPT_RESPONSE_SCHEMAS` dentro de `types/prompt-schemas.ts`:
`planning`, `planning_scenes_batch`, `worker_job`, `scene_enrichment`, `queue_dispatch`, `effect_create_edit`, `model_create_edit`, `world_create_edit`, `character_create_edit`, `object_create_edit`, `style_create_edit`, `animated_text_create_edit`, `temporary_model_audio`, `noble_assets`, `polish_qa`, `reference_extract_8in1`.

> **Regra de Manutenção**: Ao adicionar qualquer novo campo na interface do front ou no banco, atualize primeiro `types/prompt-schemas.ts`. O Motor Universal e o preview da UI herdam automaticamente sem duplicação.
