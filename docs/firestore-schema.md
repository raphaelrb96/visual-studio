# Firestore & Storage — Arquitetura Multi-Tenant (`users/{uid}`)

Todos os dados privados de um usuário são isolados sob o documento raiz `users/{uid}` e organizados por marca (`brands/{brandId}`).

---

## 1. Estrutura de Rotas no Firestore

### Perfil e Preferências Globais do Usuário
- **`users/{uid}`**
  - Campos: `uid`, `email`, `displayName`, `photoURL`, `plan`, `uiPreferences` (`{ sidebarCollapsed }`), `createdAt`, `updatedAt`.

### Marcas (Brand Kits)
- **`users/{uid}/brands/{brandId}`**
  - Campos: `id`, `brandKey`, `name`, `dirPath`, `accentColor`, `segment`, `tagline`, `ttsPronunciation`, `defaultVoice`, `defaultFormat`, `defaultFps`, `colors`, `typography`, `videoPrefs`, `communication`, `createdAt`, `updatedAt`.

### Subcoleções por Marca (`users/{uid}/brands/{brandId}/...`)

| Subcoleção | Caminho Completo | Finalidade | Campos Principais |
| :--- | :--- | :--- | :--- |
| **Assets / Mídia** | `users/{uid}/brands/{brandId}/assets/{assetId}` | Arquivos da marca classificados por tipo | `filename`, `relative_path`, `storage_path`, `url`, `category` (`image` \| `video` \| `audio` \| `3d` \| `code`), `size_bytes`, `updated_at` |
| **Preferências** | `users/{uid}/brands/{brandId}/preferences/{prefId}` | Presets e regras padrão da marca | `selectedStyleId`, `mode`, `defaultVoice`, `defaultFormat`, `defaultFps`, `updatedAt` |
| **Planejamento** | `users/{uid}/brands/{brandId}/plans/{planId}` | Planejamento completo (Etapa 1 Geral + Etapa 2 Cenas + Copy Social) | Tipagem oficial em `types/prompt-schemas.ts` (`PlanningGeneralOutput`) e `lib/planning-db.ts` (`PlannedJobRecord`): `title`, `idea`, `fullNarration`, `styleId`, `modelId`, `captionThemeId`, `narrativeFormat`, `typography`, `briefing`, `visual`, `strategy`, `socialPublication` (`titleSuggestions[3]`, `shortDescriptionSuggestions[3]`, `longDescriptionSuggestions[3]`, `hashtags[]`), `production`, `delivery`, `production_config`, `scenes[]`, `status`, `createdAt`, `updatedAt` |
| **Trabalhos (Jobs)** | `users/{uid}/brands/{brandId}/jobs/{jobId}` | Execuções ativas/históricas no motor | `title`, `styleId`, `status` (`queued` \| `downloading_assets` \| `tts_audio` \| `compiling` \| `rendering` \| `qa_check` \| `done` \| `failed` \| `cancelled`), `priority`, `progress`, `currentStep`, `currentFrame`, `totalFrames`, `jobToken`, `promptText`, `manifestAssets`, `outputUrl`, `errorMessage`, `createdAt`, `updatedAt` |
| **Logs do Job** | `users/{uid}/brands/{brandId}/jobs/{jobId}/logs/{logId}` | Terminal ao vivo por trabalho | `level` (`INFO` \| `CMD` \| `WARN` \| `ERR`), `step`, `message`, `command`, `frame`, `totalFrames`, `timestamp` |
| **Vídeos Prontos** | `users/{uid}/brands/{brandId}/videos/{videoId}` | Vídeos MP4 finalizados da marca | `jobId`, `title`, `styleId`, `outputUrl`, `storagePath`, `durationSec`, `aspectRatio`, `createdAt` |

---

## 2. Coleções Globais Compartilhadas (Somente Leitura para Usuários)

### Assets Globais (`assets/{categoria}/items/{assetId}`)
Categorias atuais: `model-3d`, `audios` (trilhas) e `sons` (SFX).

- **`assets/model-3d/items/{assetId}`**:
  - `id`, `category` (`"model-3d"`), `filename` (ex: `"smartphone-3d.js"`), `relative_path`, `storage_path`, `url` (`gs://...`), `size_bytes`, `updated_at` (+ metadados extras de `assets/3d/registry.json`).
- **`assets/audios/items/{assetId}`** e **`assets/sons/items/{assetId}`**:
  - `id`, `category` (`"audios" | "sons"`), `subcategory` (ex: `"calm-explainer"`, `"high-energy"`, `"whoosh"`, `"ui-blip"`), `filename`, `relative_path`, `storage_path`, `url` (`gs://...`), `size_bytes`, `updated_at`.

### Presets (`presets/{presetId}`)
- `id` (ex: `"orbit"`), `num` (ex: `"01"`), `name` (ex: `"/orbit"`), `category` (`"Atrás de você" | "Movimento" | "Na tela" | "Visual"`), `summary`, `promptBlock`, `updatedAt`.

### Configurações da Plataforma (`platform_config/{docId}`)
- Documentos: `github_radar`, `audio_engines_registry`, `design_elements`.
- Campos: `data` (objeto JSON completo), `updatedAt`.

### Style Packs (`styles/{styleId}`)
- Catálogo agnóstico de Style Packs (`tokens`, `variablesSchema`, `attributes`, `category`, `subcategory`, `video_type`, `preview_video`, `preview_sheet`).

---

## 3. Estrutura no Firebase Storage
- **Assets da Marca**: `users/{uid}/brands/{brandId}/{subpasta}/{arquivo}`
- **Vídeos Renderizados**: `users/{uid}/brands/{brandId}/videos/{jobId}.mp4`
- **Assets Globais**: `global/...`

---

## 4. Telemetria Local → Cloud
- Endpoint: `POST /api/studio/jobs/{jobId}/telemetry`
- Payload obrigatório de roteamento: `{ uid, brandId, jobToken, status, progress, step, level, message, command, frame, totalFrames, outputUrl }`
- Ao receber `status: "done"` com `outputUrl`, o endpoint também registra automaticamente o vídeo em `users/{uid}/brands/{brandId}/videos/{jobId}`.

---

## 5. Regras de Favoritos por Marca & Geração de Prompts
- **Armazenamento dos Favoritos**:
  - Salvos em `users/{uid}/brands/{brandId}.favoriteAssets[]` (array de `BrandFavoriteAsset` contendo `id`, `scope`, `fileType`, `filename`, `groupLabel`, `usageDescription`, `storage_path`, `relative_path`, `url`).
  - Aplicável a **todos os tipos** (`image`, `video`, `music`, `sfx`, `3d`, `code`), tanto de `users/{uid}/brands/{brandId}/assets` quanto de `assets/{categoria}/items`.
- **Prioridade na UI**:
  - Itens favoritados aparecem sempre **no topo** de qualquer consulta/aba na Biblioteca de Mídia.
- **Regra Estrita de Envio no Prompt (Privadas vs Globais)**:
  - **Mídias Privadas/Exclusivas da Marca (`users/{uid}/brands/{brandId}/assets`)**: **SEMPRE enviar TODAS** no manifest do prompt com Signed URLs e caminhos relativos, para a IA decidir os melhores visuais exclusivos da marca em cada cena.
  - **Mídias Globais (`assets/...` / `global_audio_assets`)**: **NUNCA** enviar URLs de mídias globais que **não** estejam marcadas como favoritas na marca (`favoriteAssets` globais + `favoriteAudioIds`).
  - Todos os áudios/SFX favoritados são enviados com **descrição semântica detalhada de quando usar** (ex.: `camera`, `money`, `click`, `whoosh`, `pop`, `bgm`).
- **Diretrizes de Roteiro & Sound Design no Prompt**:
  - O motor de IA deve iniciar **remodelando e fazendo upgrade da narrativa**, encaixando marcações explícitas de efeitos sonoros e visuais.
  - Aplicar **2 a 4 efeitos sonoros (SFX) por cena**, além de manter **trilha sonora contínua** (revezando apenas ao mudar o contexto narrativo).
  - Buscar referências visuais e B-rolls em fontes públicas externas sempre que necessário.
