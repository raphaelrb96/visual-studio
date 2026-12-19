> **[SUBSTITUÍDO POR `docs/PLAN_V12_ADMIN_STUDIO.md` — v12.0 IMPLEMENTADA]** Este documento histórico v8.0 foi superado pelo Plano Mestre v12.0 (`docs/PLAN_V12_ADMIN_STUDIO.md`).

# Documentação de Atualização — Video Turbo Admin Manager (Arquitetura v8.0)

> **Documento atualizado após varredura completa da plataforma (v8.0).** Reflete exatamente o que já foi implementado no projeto do usuário e no módulo Admin, removendo pendências já concluídas e incorporando toda a arquitetura desacoplada v8.0.

---

## 1. Inventário Real Atual do App ADM (O que JÁ existe)

### Páginas Implementadas (`app/(admin)/admin/`)
- `app/(admin)/admin/layout.tsx` — Layout raiz protegido por `requireAdminFromCookies()` (`lib/admin/rbac.ts`) + `AdminSidebar`.
- `app/(admin)/admin/page.tsx` — **Overview** do Admin.
- **Módulo IA & Custos**:
  - `app/(admin)/admin/ia/analise/page.tsx` — Análise de uso e custos.
  - `app/(admin)/admin/ia/extrato/page.tsx` — Extrato detalhado de chamadas.
  - `app/(admin)/admin/ia/logs/page.tsx` — Logs de execução de IA.
  - `app/(admin)/admin/ia/modelos/page.tsx` — Catálogo de modelos e tarifas USD.
- **Módulo Financeiro (já implementado)**:
  - `app/(admin)/admin/financeiro/controle-de-caixa/page.tsx` — Controle de Caixa.
  - `app/(admin)/admin/financeiro/movimentacoes/page.tsx` — Movimentações financeiras.

### APIs, Segurança & Componentes Existentes
- `app/api/admin/ia/analytics/route.ts`, `logs/route.ts`, `models/route.ts`
- `app/api/admin/financeiro/cash-entries/route.ts`
- `lib/admin/rbac.ts` — Define `AdminRole`: `'superadmin' | 'ops' | 'curator' | 'support' | 'financial_analyst'` (observação: o valor exato da role é **`'superadmin'`**, sem underscore).
- `components/admin/AdminSidebar.tsx` e `components/admin/ia/AiModuleNav.tsx`
- Tipos base: `types/ai/index.ts`, `types/ledger/index.ts`

---

## 2. O que Realmente FALTA Implementar no App ADM

### 0. Guarda Estrito de Autenticação & `superadmin` na Raiz (`AdminAuthGuard`)
> **Atualização de Segurança sobre `app/(admin)/admin/layout.tsx` e `lib/admin/rbac.ts`**
- Hoje `requireAdminFromCookies()` permite qualquer role em `ALL_ADMIN_ROLES` (`ops`, `curator`, `support`, `financial_analyst`, `superadmin`).
- **O que atualizar**:
  - Na raiz do layout ADM (`app/(admin)/admin/layout.tsx`) + guard client-side em toda navegação/recarregamento:
    1. Exibir **Splash Screen profissional de verificação** (*"Verificando credenciais Super Admin..."*) antes de liberar qualquer conteúdo.
    2. Exigir **duas condições simultâneas**: sessão autenticada válida **+** `session.role === 'superadmin'`.
    3. **Expulsão automática**: usuários deslogados vão para `/login`; usuários logados que não sejam `superadmin` são imediatamente redirecionados para `/dashboard` sem renderizar sidebar ou dados.
  - Restringir todas as rotas `app/api/admin/**` para exigir `role === 'superadmin'` (retornando `401`/`403`).

### A. Módulo de Integrações & Chaves de API (`/admin/ia/integracoes`)
1. **Cofre de Chaves (`GEMINI_API_KEY` e provedores)**:
   - Tela no Admin para cadastrar, testar conexão (*"Testar Chave"*), ativar/desativar e rotacionar chaves Gemini sem depender apenas de `.env.local`.
   - Persistência segura no Firestore (`platform_config/ai_integrations`) + helper server-side `resolveGeminiApiKey()` com fallback para `process.env.GEMINI_API_KEY`.
   - Adicionar link no `AiModuleNav` e `AdminSidebar`.
2. **Telemetria Unificada nos Endpoints de IA**:
   - Criar helper compartilhado `recordAiUsageLog(...)` conectado a todas as chamadas Gemini do Visual Studio para alimentar automaticamente `/admin/ia/analise`, `/admin/ia/extrato` e `/admin/ia/logs`.

### B. Catálogo Criativo Completo v8.0 (`/admin/catalog/...`)
> **Atualização importante**: no `AdminSidebar`, o rótulo ainda aponta para `Catálogo v4.0` (`/admin/catalog`), mas a plataforma evoluiu para a **Arquitetura v8.0 em 7 camadas desacopladas**.

O ADM deve ter **página dedicada de administração** (criar, editar, pré-visualizar, aprovar extrações de IA e publicar/arquivar) para **todas** as camadas disponíveis na plataforma do usuário:

| Página ADM | Coleção Firestore / Fonte | API Studio Correspondente | Escopo v8.0 |
| :--- | :--- | :--- | :--- |
| **`/admin/catalog/effects`** | `effects/{id}` | `/api/studio/effects` · `/api/studio/effects/extract` | 50 efeitos atômicos `360×640`, timeline GSAP, `[data-media-slot]` e SFX nativo + fila de aprovação de extrações. |
| **`/admin/catalog/styles`** | `styles/{id}` | `/api/studio/styles` | 27 Temas & Estilos v4.0 (`tokens`, `surfaceFx`, `cssSkinOverride`, `aiDirectives`, shaders 3D). |
| **`/admin/catalog/models`** | `video_models/{id}` | `/api/studio/models` | 10 Modelos de Vídeo v2.0 (sempre com prévia temática `"Geração de Vídeos com IA"`). |
| **`/admin/catalog/animated-texts`** | `animated_texts/{id}` | `/api/studio/animated-texts` | 14 presets + 10 temas de Textos Animados (`caption`, `headline`, `description`, `text`, `topic`, `code-block`, `checklist-block`) + sync `/api/studio/tts-sync`. |
| **`/admin/catalog/objects`** | `procedural_objects/{id}` | `/api/studio/objects` · `/api/studio/assets-3d` | 19 Objetos 2D/3D (`2d-vector`, `3d-procedural`, `3d-model-gltf`, `ultrarealistic-cutout`). |
| **`/admin/catalog/characters`** | `procedural_characters/{id}` | `/api/studio/characters` | 15 Personagens & Rigging (`3d-avatar-gltf`, `3d-vrm-avatar`, `3d-procedural-rig`, `2d-vector-rig`, foto/vídeo rig). |
| **`/admin/catalog/worlds`** *(Ambientes)* | `procedural_worlds/{id}` | `/api/studio/worlds` | 12 Mundos & Ambientes (`2d-parallax`, `3d-procedural` PBR + HDRI 360°, foto 2.5D, vídeo bg, estilizado). |

> **Nota sobre Feature Flag (`lib/feature-flags.ts`)**: na interface do usuário, `SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS = false` oculta temporariamente Worlds, Objects e Characters da navegação comum, mas **no painel ADM essas 3 páginas devem permanecer 100% acessíveis** para curadoria e testes, além de serem controláveis via `/admin/flags`.

### C. Páginas Restantes do `AdminSidebar` que Ainda Não Existem
*(Nota: `Controle de Caixa` e `Movimentações` já existem e foram removidas desta lista de pendências.)*
1. **Data Ledger (`/admin/ledger`)** — Livro-razão imutável de créditos, recargas e débitos por geração (usando `types/ledger/index.ts`).
2. **Usuários & Planos (`/admin/users`)** — Gestão de `users/{uid}`, plano, cota de tokens/créditos, bloqueio (`isActive`), role RBAC e marcas (`brands`) do usuário (incluindo logomarca e `essentialAssets`).
3. **Jobs & Workers (`/admin/jobs`)** — Auditoria global em tempo real:
   - **Planejamentos (`plans`)**: `draft`, `ready`, `dispatched`, `done` (incluindo `modelId`, `selectedEffectIds`, `beats[]` com `startSec → endSec`, `customEffectOptions[3]` e `selectedCustomOptionId`).
   - **Trabalhos (`jobs`)**: fila do motor local e renderizador determinístico v8.0 (`/stage-render` + `v8_deterministic_renderer.js`), progresso, tempo total (`durationMs`), modelo e logs ao vivo.
4. **Feature Flags (`/admin/flags`)** — Controle dinâmico em `platform_config/feature_flags` (incluindo toggle para `SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS`, `enableCloudAiPlan`, `enableAutoEffectExtract`, `enablePolymorphicSlots`, `enableDynamicEffectExtension` e `maintenanceMode`).

---

## 3. Pontos de Integração — Visual Studio v8.0 × App ADM

### 3.1. Endpoints de IA Automática do Visual Studio
| Endpoint | Acionado por | Função |
| :--- | :--- | :--- |
| `POST /api/studio/plans/generate` | **Criar com IA** (`/create`) e **Gerar com IA** (`/planning`) | Gera planejamento JSON (`beats[]`, tempos variáveis, `customEffectOptions[3]`) via Gemini e salva em `plans`. |
| `POST /api/studio/cloud-ai/step` | **Mapa do Fluxo** (`/dashboard`) | Executa etapas individuais (`step-0-3-plan`, `step-1-1-refs`, `step-1-2-ephemeral`, `step-2-1-enrich`, `step-2-2-validate`). |
| `POST /api/studio/cloud-ai/run` | Execução automática em nuvem | Pipeline completo de roteiro e planejamento em nuvem. |
| `POST /api/studio/effects/extract` | **Extrair com IA** (`/effects`) | Extrai Estilo (`styles/{id}`) + Efeitos (`effects/{id}`) de vídeo referência via Gemini. |
| `POST /api/studio/generate-motion-code` | Editor NLE (`/editor` e `/video-editor`) | Gera código HTML + CSS + GSAP personalizado para uma cena. |
| `POST /api/studio/generate-ai-image` | Pipeline de geração visual | Gera imagens sob demanda para slots criativos. |

### 3.2. Contrato de Telemetria & Consumo de Tokens
```json
{
  "uid": "string",
  "brandId": "string",
  "resourceType": "plan | effect_extract | motion_code | ai_image | cloud_step | render_job",
  "resourceId": "string",
  "provider": "gemini",
  "model": "gemini-2.5-flash",
  "inputTokens": 0,
  "outputTokens": 0,
  "totalTokens": 0,
  "costUsd": 0,
  "durationMs": 0,
  "status": "ok | error",
  "errorMessage": "string | null",
  "createdAt": "ISO-8601"
}
```

### 3.3. Coleções Firestore Compartilhadas (v8.0)
- `users/{uid}` — Perfil, plano, créditos, `role` (`superadmin` etc.), `isActive`.
- `users/{uid}/brands/{brandId}` — Brand Kit, `logoUrl`, paleta oficial (`Brand Lock`), `essentialAssets[]`, `favoriteAssets[]`, `favoriteAudioIds[]`.
- `users/{uid}/brands/{brandId}/plans/{planId}` — Planejamentos (`status`, `modelId`, `styleId`, `selectedEffectIds[]`, `beats[]`, `customEffectOptions[]`, `selectedCustomOptionId`).
- `users/{uid}/brands/{brandId}/jobs/{jobId}` — Trabalhos na fila do motor (`promptText`, `manifestAssets[]`, `telemetry`, `status`, `outputUrl`).
- Catálogos Globais v8.0: `styles`, `effects`, `video_models`, `animated_texts`, `procedural_objects`, `procedural_characters`, `procedural_worlds`, `global_audio_assets`.
- `platform_config/{docId}` — `ai_integrations`, `feature_flags`, `github_radar`, `audio_engines_registry`, `design_elements`.

---

## 4. Ordem de Execução para o Agente do ADM
1. **Fase 0 (Segurança na Raiz)**: Atualizar `app/(admin)/admin/layout.tsx` e `lib/admin/rbac.ts` com o **Guarda `superadmin` + Splash Profissional** e bloqueio `401`/`403` em `/api/admin/**`.
2. **Fase 1 (IA & Chaves)**: Implementar `/admin/ia/integracoes` (`GEMINI_API_KEY` + teste) e conectar `recordAiUsageLog` nos 6 endpoints de IA do Visual Studio.
3. **Fase 2 (Catálogo Criativo v8.0)**: Implementar as **7 páginas dedicadas** em `/admin/catalog/*` (`effects`, `styles`, `models`, `animated-texts`, `objects`, `characters`, `worlds`) e atualizar `AdminSidebar` para `Catálogo v8.0`.
4. **Fase 3 (Operação & Auditoria)**: Implementar `/admin/jobs` (auditoria de `plans` + `jobs` + `/stage-render`) e `/admin/users`.
5. **Fase 4 (Ledger & Governança)**: Implementar `/admin/ledger` e `/admin/flags` (integrando inclusive o controle de `SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS`).
