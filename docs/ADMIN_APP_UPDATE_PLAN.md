# Documentação de Atualização — Video Turbo Admin Manager (v5.0)

Este documento consolida o **estado atual do Aplicativo ADM** (`app/(admin)/admin`), **tudo o que ainda falta implementar** e o **plano completo de integração com o Visual Studio v5.0** (rotas de IA automática, chaves de API, telemetria de tokens/custos e coleções Firestore).

---

## 1. Inventário Atual (O que JÁ existe no App ADM)

### Páginas Implementadas (`app/(admin)/admin/`)
- `app/(admin)/admin/layout.tsx` — Proteção RBAC via `requireAdminFromCookies()` (`lib/admin/rbac.ts`) + `AdminSidebar`.
- `app/(admin)/admin/page.tsx` — **Overview** inicial do Admin.
- `app/(admin)/admin/ia/analise/page.tsx` — **IA & Custos → Análise**.
- `app/(admin)/admin/ia/extrato/page.tsx` — **IA & Custos → Extrato**.
- `app/(admin)/admin/ia/logs/page.tsx` — **IA & Custos → Logs**.
- `app/(admin)/admin/ia/modelos/page.tsx` — **IA & Custos → Catálogo de Modelos e Tarifas USD**.

### APIs e Componentes Existentes
- `app/api/admin/ia/analytics/route.ts`
- `app/api/admin/ia/logs/route.ts`
- `app/api/admin/ia/models/route.ts`
- `components/admin/AdminSidebar.tsx` e `components/admin/ia/AiModuleNav.tsx`
- Tipos base: `types/ai/index.ts`, `types/ledger/index.ts`, `lib/admin/rbac.ts`

---

## 2. O que FALTA Implementar no App ADM (Gaps & Pendências)

### 0. Guarda de Autenticação & Super Admin na Raiz do Layout ADM (`AdminAuthGuard`)
> **Segurança Obrigatória (Raiz de `app/(admin)/admin/layout.tsx`)**
- Implementar um **Guarda de Check-in na raiz do layout ADM** (validação server-side em `layout.tsx` + guard client-side em toda troca de rota/recarregamento):
  - Exibe um **Splash Screen profissional de verificação** (*"Verificando credenciais Super Admin..."*) enquanto valida sessão + claims/Firestore.
  - Valida estritamente **duas condições simultâneas**:
    1. Usuário autenticado com sessão válida;
    2. Perfil com role estritamente igual a **`super_admin`** (`session.role === 'super_admin'`).
  - **Expulsão Automática**: qualquer usuário não autenticado ou que não seja `super_admin` é imediatamente redirecionado para fora do painel (`/login` se deslogado, `/dashboard` se logado sem permissão), sem renderizar layout, sidebar ou dados internos.
  - Garantir também que todas as rotas `app/api/admin/**` validem `role === 'super_admin'` no servidor (retornando `401`/`403`).

### A. Novo Módulo: Integrações & Chaves de API (`/admin/ia/integracoes` ou `/admin/integracoes`)
> **Prioridade Máxima** — Sem este módulo, os botões automáticos de IA no Visual Studio dependem apenas de `.env.local`.
1. **Gestão de Chaves (`GEMINI_API_KEY` e provedores)**:
   - Tela no Admin para cadastrar, testar conexão ("Testar Chave"), ativar/desativar e rotacionar chaves de API (Gemini, TTS, bancos de mídia opcionais).
   - Persistência segura no Firestore (`platform_config/ai_integrations` ou cofre criptografado no servidor) + helper server-side `resolveGeminiApiKey()` que lê do cofre do Admin com fallback para `process.env.GEMINI_API_KEY`.
   - Adicionar aba/item no `AiModuleNav` e `AdminSidebar`.
2. **Instrumentação de Telemetria & Custos nos 5 Endpoints do Visual Studio**:
   - Integrar um helper compartilhado (ex.: `recordAiUsageLog(...)`) para gravar automaticamente cada chamada dos 5 endpoints abaixo na coleção de logs/extrato consumida por `/admin/ia/analise`, `/admin/ia/extrato` e `/admin/ia/logs`, calculando o custo em USD com base em `/api/admin/ia/models`.

### B. Páginas Já Linkadas no `AdminSidebar` que Ainda NÃO Existem
Todas as rotas abaixo aparecem no menu lateral (`components/admin/AdminSidebar.tsx`), mas ainda precisam ter suas páginas e APIs construídas:

1. **Controle de Caixa (`/admin/financeiro/controle-de-caixa`)**
   - Criar página + rotas `app/api/admin/financeiro/*`.
   - Consolidar receita de assinaturas/créditos × custo real de IA (tokens Gemini) + margem líquida por período.
2. **Data Ledger (`/admin/ledger`)**
   - Criar página + rotas `app/api/admin/ledger/*` usando os tipos já definidos em `types/ledger/index.ts`.
   - Livro-razão imutável de créditos de usuários, recargas, estornos e débitos por geração de vídeo/planejamento.
3. **Usuários & Planos (`/admin/users`)**
   - Criar página + rotas `app/api/admin/users/*`.
   - Listar `users/{uid}`, gerenciar plano/cota de créditos de IA, editar `adminRole` (RBAC), bloquear/liberar acesso e inspecionar as marcas (`brands`) de cada conta.
4. **Jobs & Workers (`/admin/jobs`)**
   - Criar página + rotas `app/api/admin/jobs/*`.
   - Painel global de auditoria exibindo:
     - **Planejamentos (`plans`)**: status `draft` (rascunho vindo de `/create`), `ready` (gerado pela IA), `dispatched` e `done`, incluindo visualização de `beats[]`, `customEffectOptions[3]` e `selectedCustomOptionId`.
     - **Trabalhos (`jobs`)**: fila ativa/histórica (`queued`, `rendering`, `done`, `failed`), tempo total (`durationMs`), modelo usado, tokens consumidos e logs ao vivo.
5. **Catálogo Criativo Completo v5.0 (`/admin/catalog/...`)** *(atualizar rótulo no `AdminSidebar` de `Catálogo v4.0` para `Catálogo v5.0`)*
   - O ADM deve ter **acesso administrativo e página dedicada** para cada tipo de ativo criativo disponível aos usuários (criar, editar, pré-visualizar, aprovar extrações de IA e publicar/despublicar):
     - **Efeitos Visuais** (`/admin/catalog/effects`) — gestão dos 45+ efeitos `360×640`, timeline GSAP, slots `[data-media-slot]` e SFX sincronizados + fila de aprovação de `POST /api/studio/effects/extract`.
     - **Temas & Estilos** (`/admin/catalog/styles`) — gestão dos Design Systems v4.0 (`tokens`, `surfaceFx`, `cssSkinOverride`, `aiDirectives`).
     - **Modelos de Vídeo** (`/admin/catalog/models`) — gestão de `video_models/{id}` e sequências de cenas.
     - **Textos Animados** (`/admin/catalog/animated-texts`) — biblioteca de presets de tipografia cinética, legendas karaoke e headlines animadas.
     - **Objetos (2D/3D)** (`/admin/catalog/objects`) — biblioteca de objetos visuais, ícones, mockups e modelos 3D (`assets/model-3d/items`).
     - **Personagens** (`/admin/catalog/characters`) — biblioteca de personagens, avatares e recortes para cenas.
     - **Ambientes / Cenários** (`/admin/catalog/environments`) — biblioteca de fundos, estúdios, texturas e cenários de fundo.
6. **Feature Flags (`/admin/flags`)**
   - Criar página + rotas `app/api/admin/flags/*` (armazenadas em `platform_config/feature_flags`).
   - Chaves sugeridas: `enableCloudAiPlan`, `enableAutoEffectExtract`, `enablePolymorphicSlots`, `enableDynamicEffectExtension`, `maxVideoDurationSec`, `maintenanceMode`.

---

## 3. Integração Oficial — Visual Studio v5.0 × App ADM

### 3.1. Endpoints de IA Automática Ativos no Visual Studio
Todos os pontos abaixo já estão conectados na interface do Visual Studio aguardando `GEMINI_API_KEY` e registro de telemetria/tokens no ADM:

| Endpoint | Acionado por | Função |
| :--- | :--- | :--- |
| `POST /api/studio/plans/generate` | Botão **Criar com IA** (`/create`) e **Gerar com IA** (`/planning` em rascunhos) | Gera o planejamento v5.0 completo em JSON (`beats[]`, `startSec → endSec`, `effectStrategy`, `customEffectOptions[3]`) e salva com `status: 'ready'`. |
| `POST /api/studio/cloud-ai/step` | **Mapa do Fluxo** (`/dashboard`) | Executa e valida etapas individuais (`step-0-3-plan`, `step-1-1-refs`, `step-1-2-ephemeral`, `step-2-1-enrich`, `step-2-2-validate`). |
| `POST /api/studio/cloud-ai/run` | Execução automática em nuvem | Roda o pipeline completo de roteiro e planejamento em nuvem. |
| `POST /api/studio/effects/extract` | Botão **Extrair com IA** (`/effects`) | Analisa vídeo de referência e salva Estilo (`styles/{id}`) + Efeitos (`effects/{id}`) no Firestore. |
| `POST /api/studio/generate-motion-code` | Editor de Vídeo (`/editor` e `/video-editor`) | Gera código HTML + CSS + GSAP personalizado para uma cena. |

### 3.2. Contrato de Telemetria & Consumo de Tokens
Cada execução dos endpoints acima deve registrar o evento abaixo no módulo **IA & Custos** do ADM:

```json
{
  "uid": "string",
  "brandId": "string",
  "resourceType": "plan | effect_extract | motion_code | cloud_step | render_job",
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

### 3.3. Coleções Firestore Compartilhadas (Schema v5.0)
- `users/{uid}` — Perfil, plano, créditos e `role` (RBAC).
- `users/{uid}/brands/{brandId}` — Brand Kit, paleta oficial (`Brand Lock`), `essentialAssets[]` (mídias obrigatórias em todo vídeo), `favoriteAssets[]`, `favoriteAudioIds[]`.
- `users/{uid}/brands/{brandId}/plans/{planId}` — Planejamentos (`schema_version: '5.0.0'`, `status: 'draft' | 'ready' | 'dispatched' | 'done'`, `modelId`, `styleId`, `selectedEffectIds[]`, `beats[]` com `startSec`, `endSec`, `effectStrategy`, `customEffectOptions[3]`, `selectedCustomOptionId`, `customEffectSpec`).
- `users/{uid}/brands/{brandId}/jobs/{jobId}` — Trabalhos na fila do motor (`promptText`, `manifestAssets[]`, `telemetry`, `status`, `outputUrl`).
- `styles/{styleId}` | `effects/{effectId}` | `video_models/{modelId}` | `global_audio_assets/{assetId}` — Catálogos globais.
- `platform_config/{docId}` — Configurações administrativas (`ai_integrations`, `feature_flags`, `github_radar`, `audio_engines_registry`).

---

## 4. Ordem Sugerida de Execução para o Agente do ADM
1. **Fase 0 (Segurança na Raiz)**: Implementar o **Guarda de Autenticação Super Admin (`AdminAuthGuard`)** com splash profissional na raiz de `app/(admin)/admin/layout.tsx` + validação `super_admin` em todas as rotas `/api/admin/**`.
2. **Fase 1 (Crítica — Desbloqueia IA em Produção)**: Implementar `/admin/ia/integracoes` (`GEMINI_API_KEY` + teste de chave) e conectar `recordAiUsageLog` nos 5 endpoints do Visual Studio para alimentar `/admin/ia/analise`, `/admin/ia/extrato` e `/admin/ia/logs`.
3. **Fase 2 (Catálogo Criativo Completo)**: Implementar as 7 páginas dedicadas em `/admin/catalog/*` (**Efeitos**, **Estilos**, **Modelos**, **Textos Animados**, **Objetos**, **Personagens**, **Ambientes**).
4. **Fase 3 (Operação & Auditoria)**: Implementar `/admin/jobs` (monitoramento de `plans` + `jobs`) e `/admin/users` (usuários, cotas de créditos e RBAC).
5. **Fase 4 (Financeiro, Ledger & Governança)**: Implementar `/admin/ledger`, `/admin/financeiro/controle-de-caixa` e `/admin/flags` (feature flags).
