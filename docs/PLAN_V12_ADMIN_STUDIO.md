# Visual Studio — Plano Mestre v12.0: Admin Manager Studio (Cloud-First · Editores Imersivos · Super Timeline Interativa · Storage Explorer · Métricas · Integrações)

> **Documento pronto para execução autônoma por outro agente.**
> Baseado em **varredura completa do código-fonte real** do repositório `c:\Users\Vaio\Projetos\visual-studio` após a conclusão da **v11.10** (`Cloud-First ADM · Direção Visual Cartoon/Cinema · 2D/2.5D · 8 Camadas · Narrativa-Primeiro`).
> **Regras Invioláveis herdadas de `AGENTS.md` (v11.10):**
> 1. **100% Cloud-First**: Cloud Firestore + Firebase Storage são a **única fonte da verdade**. Nenhuma edição do ADM pode ser sobrescrita por fallback estático local e **nunca** hardcodar narrações `.mp3` no repositório.
> 2. **Narrativa-Primeiro**: Ao editar roteiros/vozes em `video_models`, `syncModelNarrationsToCloud` regera na nuvem apenas as cenas cujo `narrationTextHash` mudou e recalcula automaticamente `durationSec`, `startSec`, camadas de texto e SFX.
> 3. **100% 2D/2.5D (ZERO Three.js / WebGL / `.glb` / `.vrm`)**: Remover toda referência obsoleta a 3D/PBR/HDRI/GLTF/VRM do painel ADM.
> 4. **ZERO Logomarca Automática** em ativos globais (`procedural_worlds`, `procedural_objects`, `procedural_characters`).
> 5. **Auditoria Obrigatória**: Toda escrita administrativa relevante (`create`, `update`, `delete`, `status_change`, `adjustment`) deve ser gravada via `appendLedgerEntry(...)` no `dataLedger`.
> 6. **Ambiente Windows / PowerShell 5.1**: Usar `;` em vez de `&&`; validar com `node scripts/verify_studio_integrity.js; if ($LASTEXITCODE -eq 0) { npx tsc --noEmit }` (nunca rodar `npm run build` se bloqueado).

---

## 1. Varredura Completa do Aplicativo ADM Atual (Diagnóstico Real do Código)

### 1.1. Inventário do que JÁ Existe e Deve Ser Preservado / Evoluído

| Módulo | Arquivos Atuais | Estado Real | Ação na v12 |
| :--- | :--- | :--- | :--- |
| **Layout & Segurança** | `app/(admin)/admin/layout.tsx`, `components/admin/AdminAuthGuard.tsx`, `lib/admin/rbac.ts`, `app/api/admin/session/route.ts` | Layout e guard exigem `superadmin` com splash screen funcional. | **Preservar** e padronizar todas as rotas `/api/admin/**` (remover divergências de RBAC) + suportar layout full-bleed nos editores imersivos. |
| **Sidebar ADM** | `components/admin/AdminSidebar.tsx` | 8 itens; ainda rotulado como `"Catálogo v8.0"`, sem **Métricas**, sem **Mídia Global / Storage** e com **Integrações** escondida em `/admin/ia/integracoes`. | **Reorganizar** em arquitetura modular v12 com grupos semânticos (Operação, Estúdio & Catálogo, Mídia & Storage, Governança & Integrações). |
| **Dashboard Overview** | `app/(admin)/admin/page.tsx` | **Obsoleto**: apenas 7 cards estáticos com badges `"Fase 2"`, `"Fase 3"`, `"Fase 4"`, `"Fase 5"` e texto `"Catálogo v4.0"`. Zero dados reais. | **Reconstruir 100%** como Central Operacional focada em **Trabalhos Ativos, Metas Editáveis (OKRs) e Ações Rápidas**. |
| **Catálogo ADM** | `components/admin/catalog/CatalogSectionView.tsx`, `app/(admin)/admin/catalog/{effects,styles,models,animated-texts,objects,characters,worlds}/page.tsx`, `app/api/admin/catalog/route.ts` | **Muito básico e parcialmente obsoleto**: `CatalogSectionView` só lista cards de texto com toggle `Ativo/Oculto` e botão `Extrair Vídeo (Global)`. Não há prévia, nem editor visual/código/timeline, nem criar/duplicar/excluir. A API `PUT /api/admin/catalog` já existe e já aciona `syncModelNarrationsToCloud`! | **Evoluir radicalmente** para **Estúdio Imersivo de Edição de Catálogo v12** com prévia fiel em tempo real, **7 Editores Dedicados**, **Super Timeline Interativa**, **Assistente IA** e CRUD completo (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`). |
| **IA & Custos** | `app/(admin)/admin/ia/{analise,extrato,logs,modelos,integracoes}/page.tsx`, `components/admin/ia/{AiAnalyticsCharts,AiModuleNav}.tsx`, `app/api/admin/ia/{analytics,logs,models,models/seed,integracoes}/route.ts`, `lib/admin/ai-integrations.ts` | Funcional para telemetria Gemini, logs e pricing; `/admin/ia/integracoes` só gerencia 1 chave (`GEMINI_API_KEY`). | **Manter** `analise`, `extrato`, `logs` e `modelos`; **promover** integrações para o novo hub `/admin/integrations` (mantendo `/admin/ia/integracoes` como redirect ou atalho). |
| **Financeiro** | `app/(admin)/admin/financeiro/{controle-de-caixa,movimentacoes}/page.tsx`, `components/admin/cash-control/CashControlCharts.tsx`, `app/api/admin/financeiro/cash-entries/route.ts` | Completo e auditado no `dataLedger` (`cashEntries`). | **Preservar** e integrar KPIs financeiros na nova página `/admin/metrics` e no widget de Metas do `/admin`. |
| **Data Ledger** | `app/(admin)/admin/ledger/page.tsx`, `app/api/admin/ledger/route.ts`, `lib/ledger/appendLedgerEntry.ts` | Funcional (lista últimos 100 eventos com filtro `scope`), mas sem filtros por entidade/ação/ator, sem busca, sem diff visual `before → after`, sem métricas de volume. | **Evoluir** com filtro por entidade/ação/período, modal de diff JSON `before → after`, e alimentar os indicadores do Ledger em `/admin/metrics`. |
| **Usuários** | `app/(admin)/admin/users/page.tsx`, `app/api/admin/users/route.ts` | **Incompleto**: lê apenas `users` no Firestore (limit 100) sem cruzar com Firebase Auth (`adminAuth.listUsers()`), sem busca/filtros, sem trocar `role`/`plan`, sem ajuste livre de créditos e sem inspecionar marcas/jobs/vídeos do usuário. | **Reconstruir** com fusão Auth + Firestore, busca/filtros/ordenação, ações completas e **Drawer de Detalhe 360° do Usuário**. |
| **Jobs & Workers** | `app/(admin)/admin/jobs/page.tsx`, `app/api/admin/jobs/route.ts` | **QUEBRADO / COLEÇÃO ERRADA**: `app/api/admin/jobs/route.ts` consulta `adminDb.collection('videos')` na raiz! Na arquitetura multi-tenant real, os trabalhos ficam em `users/{uid}/brands/{brandId}/jobs` (`collectionGroup('jobs')`), os planejamentos em `collectionGroup('plans')` e os vídeos em `collectionGroup('videos')`. | **Corrigir imediatamente** para consultar `collectionGroup('jobs')`, `collectionGroup('plans')` e `collectionGroup('videos')` (com fallback seguro), adicionando progresso %, logs do job, preview do vídeo, retry/cancel e telemetria de workers. |
| **Feature Flags** | `app/(admin)/admin/flags/page.tsx`, `app/api/admin/flags/route.ts`, `lib/feature-flags.ts` | **Obsoleto & Desalinhado**: lista flag `SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS` (*"v8.0 2D/3D"*) que é constante `true` em `lib/feature-flags.ts` (não lê Firestore!). API grava em `settings/feature_flags` enquanto docs antigos citam `platform_config/feature_flags`. | **Limpar flags obsoletas**, consolidar caminho oficial em `platform_config/feature_flags` (com leitura retrocompatível de `settings/feature_flags`) e adicionar flags reais da v12. |
| **Firebase Admin SDK** | `app/lib/firebase-admin.ts` | **Incompleto**: não configura `storageBucket` no `admin.initializeApp(...)` e não exporta `adminStorage`. | **Corrigir** adicionando `storageBucket` padrão (`NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'videoturbobr.firebasestorage.app'`) e `export const adminStorage = admin.storage();`. |

### 1.2. Lista Cirúrgica de Itens Obsoletos / Quebrados a Corrigir na Fase 0 (Faxina)
1. **`app/(admin)/admin/page.tsx`**: remover rótulos `"Fase 2"`, `"Fase 3"`, `"Fase 4"`, `"Fase 5"` e `"Catálogo v4.0"`.
2. **`components/admin/AdminSidebar.tsx`**: remover rótulo `"Catálogo v8.0"`.
3. **`app/(admin)/admin/catalog/{worlds,characters,objects,styles,effects,models,animated-texts}/page.tsx`**: remover todas as menções obsoletas a `"Catálogo v8.0"`, `"cenários PBR, HDRIs 360°"`, `"avatares GLTF, VRM"`, `"Objetos 2D & 3D / GLTF/GLB"`, `"27 Design Systems v4.0 / shaders 3D"`.
4. **`types/studio-timeline.ts` (`LAYER_KIND_META`)**: atualizar `'Mundos 2D/3D'` → `'Ambientes 2D/2.5D'` e `'Objetos 2D/3D'` → `'Objetos 2D'`.
5. **`app/(admin)/admin/flags/page.tsx`**: remover flag obsoleta `SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS` (2D/3D v8.0); substituir por flags operacionais reais (ex.: `enableCloudAiPlan`, `enableAutoEffectExtract`, `enableAiAssetGeneration`, `enablePolymorphicSlots`, `enablePublicSignups`, `enableRenderQueueDispatch`, `maintenanceMode`).
6. **`app/api/admin/jobs/route.ts`**: corrigir a coleção errada (`videos` raiz → `collectionGroup('jobs')` + `collectionGroup('plans')` + `collectionGroup('videos')`).
7. **`app/lib/firebase-admin.ts`**: configurar `storageBucket` e exportar `adminStorage` + `getStorageBucket()`.
8. **RBAC Uniforme**: criar `requireAdminPanelAccess(request)` (ou padronizar `requireSuperAdmin` em todas as rotas `/api/admin/**`) para alinhar 100% com `app/(admin)/admin/layout.tsx` e `AdminAuthGuard.tsx`, impedindo que rotas de escrita aceitem roles divergentes sem permissão explícita.
9. **Coleções Legadas de Mídia**: detectar e sinalizar na auditoria do Storage/Firestore a coleção obsoleta `assets/model-3d/items` para arquivamento seguro (sem quebrar nada em produção).

---

## 2. Arquitetura de Navegação & Design System do Admin Studio v12

### 2.1. Nova Sidebar (`components/admin/AdminSidebar.tsx`)
Organizada em **4 grupos limpos e colapsáveis** com indicadores ao vivo (ex.: badge de jobs falhos / na fila, modo recolhido no editor imersivo):

```text
[OPERAÇÃO]
  ├─ /admin                        Dashboard (Trabalhos, Metas & Ações Rápidas)
  ├─ /admin/metrics                Métricas & Inteligência de Dados (KPIs Globais)
  ├─ /admin/jobs                   Trabalhos, Planejamentos & Workers

[ESTÚDIO & CATÁLOGO CLOUD (v12)]
  ├─ /admin/catalog/models         Editor de Modelos de Vídeo (Composição + Narração Cloud)
  ├─ /admin/catalog/effects        Editor de Efeitos Visuais (HTML/CSS/GSAP + SFX)
  ├─ /admin/catalog/worlds         Editor de Ambientes 2D/2.5D (Pipeline 8 Camadas + Chão)
  ├─ /admin/catalog/characters     Editor de Personagens 2D (Rig + Visemas + Traits)
  ├─ /admin/catalog/objects        Editor de Objetos 2D (SVG + propConfig + Cutout)
  ├─ /admin/catalog/styles         Editor de Temas & Estilos (33 Design Systems)
  ├─ /admin/catalog/animated-texts Editor de Textos Animados & Legendas (10 Temas)

[MÍDIA & CONTAS]
  ├─ /admin/media                  Biblioteca Global & Storage Explorer (Diretórios)
  ├─ /admin/users                  Usuários, Marcas & Planos

[GOVERNANÇA & INFRA]
  ├─ /admin/integrations           Central de Integrações & Cofre de APIs
  ├─ /admin/ia/analise             IA & Custos (Análise, Extrato, Logs, Modelos)
  ├─ /admin/financeiro/controle-de-caixa  Financeiro & Controle de Caixa
  ├─ /admin/ledger                 Data Ledger (Auditoria Imutável)
  └─ /admin/flags                  Feature Flags & Manutenção
```

### 2.2. Layout Responsivo & Modo Imersivo Fullscreen (`app/(admin)/admin/layout.tsx`)
- Páginas administrativas padrão usam `max-w-[1440px] mx-auto p-6 md:p-8` (expandido de `max-w-7xl` para aproveitar monitores modernos).
- Quando a rota for um **Editor Imersivo** (`/admin/catalog/[type]/[id]` ou modal fullscreen do editor), o layout entra em **Full-Bleed Workbench Mode (`h-screen w-full overflow-hidden`)** com sidebar recolhível em 1 clique para máxima área útil do palco + inspetor + Super Timeline!

---

## 3. Especificação Técnica Detalhada por Módulo (Micro-Especificações)

### MÓDULO A — Dashboard Operacional: Trabalhos, Metas & Ações Rápidas (`/admin`)

**Objetivo**: Substituir o menu estático antigo por um cockpit operacional de abertura diária focado em **execução, metas e produtividade**.

- **API dedicada**: `GET /api/admin/overview` + `PUT /api/admin/goals` (salva metas em `platform_config/admin_goals` com log no Ledger).
- **Seção 1 — Barra de Ações Rápidas (1 clique)**:
  - `+ Novo Modelo de Vídeo`, `+ Novo Efeito Visual`, `+ Novo Ambiente 2D/2.5D`, `+ Novo Personagem`, `+ Novo Objeto`, `+ Novo Estilo`, `Extrair de Vídeo de Referência (8-em-1)`, `Subir Mídia Global`, `Abrir Storage Explorer`, `Testar Integrações`.
- **Seção 2 — Radar de Trabalhos (Jobs & Fila ao Vivo)**:
  - Resumo imediato: `Na Fila (queued)`, `Renderizando (rendering)`, `Concluídos Hoje (done)`, `Com Falha (failed)`.
  - Lista interativa dos **10 trabalhos mais recentes/críticos** com barra de progresso, usuário/marca, modelo usado, tempo decorrido e ações diretas (`Retry`, `Cancelar`, `Abrir Logs`).
  - Lista de **Planejamentos prontos para despacho (`plans` em `ready`)**.
- **Seção 3 — Painel de Metas & OKRs (Editáveis no Próprio Dashboard)**:
  - Coleção/Doc: `platform_config/admin_goals` com metas mensais/trimestrais configuráveis pelo Admin (título, métrica automática vinculada ou progresso manual, meta numérica, prazo):
    - Exemplos pré-configurados ligados a dados reais:
      1. **Meta de Vídeos Renderizados / Mês** (alimentada automaticamente por `collectionGroup('videos')`);
      2. **Meta de Receita Mensal (BRL)** (alimentada por `cashEntries` inflows do mês);
      3. **Meta de Novos Usuários Ativos / Mês** (alimentada por `users` + Auth);
      4. **Meta de Qualidade de Catálogo** (ex.: % de ativos publicados / SFX válidos / cobertura de narração);
      5. **Metas Personalizadas / Checklist Operacional** (adicionar/concluir/remover tarefas do ADM com prioridade e responsável).
- **Seção 4 — Atividade Recente & Saúde Rápida**:
  - Últimos 8 eventos do `dataLedger` (quem editou qual ativo/usuário/caixa) + pílula verde/amarela/vermelha de saúde das Integrações (Gemini, Firestore, Storage, TTS, Workers) com link para `/admin/metrics` e `/admin/integrations`.

---

### MÓDULO B — Página de Métricas & Inteligência de Dados (`/admin/metrics`)

**Objetivo**: Visão completa de **TODOS os números da plataforma**, incluindo leitura consolidada da base de dados, Data Ledger, uso de IA, finanças, usuários, produção de vídeos, catálogo e Firebase Storage.

- **API dedicada**: `GET /api/admin/metrics?period=30d` (suporta `7d | 30d | 90d | all`, cache em memória de 60s com `?refresh=1` para forçar recálculo e `GET /api/admin/metrics?export=csv|json`).
- **Blocos de KPIs & Gráficos (Recharts / SVG responsivo — mesma lib já usada em `AiAnalyticsCharts.tsx` e `CashControlCharts.tsx`)**:
  1. **Base de Dados & Data Ledger (Saúde & Volumetria)**:
     - Contagem exata (`count()` aggregation do Firestore Admin SDK — baixo custo de leitura!) de **todas as coleções**: `users`, `brands` (collectionGroup), `plans`, `jobs`, `videos`, `effects`, `styles`, `video_models`, `animated_texts`, `procedural_worlds`, `procedural_objects`, `procedural_characters`, `global_audio_assets`, `aiUsageLogs`, `cashEntries`, `dataLedger`.
     - **Telemetria do Data Ledger**: total de registros imutáveis, eventos no período, distribuição por `entityType` (`wallet`, `video_models`, `effects`, `cash_entry`, `feature_flag`, `user_account`, `media`), distribuição por `action` (`create`, `update`, `delete`, `status_change`, `adjustment`), gráfico de velocidade diária de auditoria.
  2. **Crescimento & Engajamento de Usuários**:
     - Total de contas (Firebase Auth vs Firestore), novos cadastros no período, ativos nos últimos 7d/30d (`lastSignInTime`), distribuição por plano (`free`, `pro`, `agency`, etc.), total de marcas criadas, saldo total de créditos em circulação vs créditos consumidos.
  3. **Motor de Produção & Renderização**:
     - Vídeos renderizados no período (gráfico diário), taxa de sucesso vs falha de jobs, tempo médio de render (`durationMs`), ranking dos **Modelos de Vídeo**, **Estilos** e **Efeitos** mais usados pelos usuários.
  4. **Inteligência Artificial & Economia de Tokens**:
     - Total de chamadas, taxa de sucesso, latência média (ms), tokens input/output, custo total USD & BRL (min/base/max), custo por categoria (`plan`, `effect_extract`, `motion_code`, `ai_image`, `narration`) e por modelo.
  5. **Controladoria & Unit Economics (SaaS)**:
     - Entradas reais, saídas pagas, saldo líquido, lucro líquido DRE, custo de IA vs receita (margem bruta de IA %), ticket médio e evolução mensal.
  6. **Firebase Storage & Mídia Global**:
     - Espaço total ocupado no bucket (GB/MB), contagem total de arquivos, breakdown por pasta raiz (`global/`, `assets/`, `brands/`, `users/`), breakdown por tipo (áudio, vídeo, imagem, código/outros), contagem de arquivos órfãos vs indexados.
- **Exportação**: botões **Exportar CSV** e **Exportar Snapshot JSON** com timestamp.

---

### MÓDULO C — Super Timeline Interativa do ADM (`AdminInteractiveTimeline.tsx`)

**Objetivo**: O usuário quer **clicar na timeline de QUALQUER editor do ADM** (Efeitos, Modelos, Ambientes, Personagens, Objetos, Estilos, Textos Animados) e poder **alterar um efeito sonoro ali, reposicionar arrastando, ajustar duração, adicionar novo SFX/elemento, duplicar ou remover** — de forma granular, com áudio tocando sincronizado em tempo real!

#### C.1. Arquitetura do Componente (`components/admin/studio/AdminInteractiveTimeline.tsx`)
- Reutiliza `UnifiedStudioTimeline.tsx` **com `viewOnly={false}`** (ativando drag-move, trim-left, trim-right, scrubbing, zoom, split, mute/solo/lock/visibility!) + adiciona camada de produtividade profissional para o ADM:
  1. **Audio Playback Engine em Tempo Real (`useAdminTimelineAudioPlayer`)**:
     - Mantém um pool de elementos `HTMLAudioElement` / `AudioContext` sincronizado ao clock `currentTimeSec` (60fps).
     - Ao reproduzir (`isPlaying === true`), dispara automaticamente **cada SFX cue no exato `offsetSec`**, respeitando `volume` (`0–1.5`), `maxDurationSec`, `muted` da trilha e **trilha de narração (`A1`)** com seek instantâneo via `/api/studio/narrations/[assetId]` e `/api/studio/effects/audio/[assetId]` (ou stream direto do Storage).
     - Permite **Testar Clipe Isolado** (`▶ Ouvir`) direto no clipe da timeline ou no popover.
  2. **Clique no Clipe → Inspetor Contextual Instantâneo (`AdminTimelineClipPopover.tsx` / Painel Lateral Sincronizado)**:
     - **Se o clipe for Áudio / SFX (`kind === 'audio'`)**:
       - Exibe waveform sintética/duração, **botão "Trocar Efeito Sonoro"** que abre o **`AdminAudioAssetPickerModal.tsx`** (busca instantânea em `global_audio_assets` + pastas de áudio do Firebase Storage, filtro por categoria/role `whoosh | impact | pop | click | chime | money | transition | bgm`, preview com 1 clique antes de aplicar!).
       - Inputs numéricos precisos + sliders:
         - **Início (`offsetSec` / `startSec`)** em segundos e milissegundos (`step: 0.01s`, ex.: `0.550s`);
         - **Duração Máx. (`maxDurationSec`)** (`0.1s` a `15s`);
         - **Volume (`vol`)** (`0%` a `150%`);
         - **Papel Semântico (`sfxRole`)** (`transition`, `impact`, `ui-pop`, `ding`, `typing`, `cash`, `ambient`, etc.);
         - **Rótulo (`label`)** exibido na timeline.
       - Ações rápidas: **Ouvir Agora**, **Duplicar (+0.3s)**, **Mover para o Playhead**, **Remover SFX**.
     - **Se o clipe for Narração (`A1`, em Modelos)**:
       - Edita `narrationText`, `narrationVoice` (`pt-BR-AntonioNeural`, `pt-BR-FranciscaNeural`, `pt-BR-ThalitaNeural`, etc.), botão **"Regerar Voz na Nuvem Agora"** (chama `PUT /api/admin/catalog` com `forceRegenerateNarration` ou endpoint preview TTS e atualiza `narrationDurationSec` + `narrationWords` instantaneamente!).
     - **Se o clipe for Visual / Cena / Camada (`effect`, `world`, `character`, `object`, `text`)**:
       - Edita `startSec`, `durationSec`, posição `xPct`/`yPct`, `scale`, ação/expressão (personagem), `motionPreset` (objeto), `cameraMove`/passos (ambiente), texto/animação (texto animado), ou **trocar o ativo vinculado** naquela cena.
  3. **Adicionar & Remover Granularmente na Timeline**:
     - Botão **`+ Adicionar SFX no Playhead`** (adiciona novo cue diretamente em `audio.sfxCues[]` ou `fallbackSfxCues[]` ou `sfxCues[]` na posição exata da agulha `currentTimeSec` e já abre o seletor de áudio!).
     - Botão **`+ Adicionar Camada`** contextual por tipo de editor (ex.: em Modelos: adicionar Personagem, Objeto, Texto Animado ou SFX na cena ativa; em Ambientes: adicionar Evento de Câmera/Clima/SFX; em Personagens: adicionar Troca de Ação/Expressão/SFX; em Efeitos: adicionar Camada de Anotação/SFX).
     - Remoção com confirmação leve / desfazível via **Undo (`Ctrl+Z`) / Redo (`Ctrl+Y`)** — pilha de histórico local de 40 estados em cada editor!
  4. **Snap Magnético & Atalhos de Teclado**:
     - Toggle de Snap: `Livre (10ms) | 50ms | 100ms | Frame (33ms)`.
     - Atalhos: `Space` (Play/Pause), `← / →` (±0.05s), `Shift + ← / →` (±0.25s), `Delete / Backspace` (excluir clipe selecionado), `Ctrl+Z` / `Ctrl+Shift+Z` (Undo/Redo), `Ctrl+S` (Salvar na Nuvem).
  5. **Bidirecionalidade Timeline ↔ Modelo de Dados (Adapters Dedicados)**:
     - Criar `lib/admin/studio-timeline-adapters.ts` com funções puras `toEditableTimeline(asset)` e `applyTimelinePatchToAsset(asset, updatedProject)` para **cada um dos 7 tipos de coleção**, garantindo que **arrastar um SFX de `0.55s` para `0.82s`, trocar seu `sfxAssetId`, adicionar ou remover um SFX atualize o JSON real do ativo em tempo real** — pronto para o botão **Salvar na Nuvem**!
     - **Schema Extension Retrocompatível para SFX nativos em todos os ativos**:
       - `effects`: já possui `audio.sfxCues?: SfxCue[]`.
       - `video_models`: já possui `scenes[].fallbackSfxCues?: SceneSfxCue[]` + SFX do efeito vinculado (permitir override explícito `scenes[].customSfxCues?: SceneSfxCue[]` para o ADM controlar 100% os áudios de cada cena sem depender do efeito!).
       - `procedural_worlds`, `procedural_objects`, `procedural_characters`, `styles`, `animated_texts`: adicionar campo opcional padronizado `audioCues?: SfxCue[]` (e em `animated_texts`, sincronizado com `layer.sync.sfxAssetId` + `layer.sync.offsetSec`) para que **qualquer um dos 7 ativos** possa ter efeitos sonoros editáveis na timeline!

---

### MÓDULO D — Os 7 Editores Imersivos do Catálogo Cloud (`/admin/catalog/[type]`)

#### D.1. Experiência Unificada: Galeria Rica + Workbench Imersivo de 3 Zonas
1. **Lista / Galeria da Coleção (`/admin/catalog/[type]`)**:
   - Substitui o `CatalogSectionView.tsx` atual por uma galeria visual rica com:
     - **Miniatura/Prévia viva** do ativo (ou thumbnail leve com hover animado), badges de status (`Ativo` / `Oculto`), categoria, contagem de cenas/SFX/tags e data da última edição;
     - Filtros por categoria, status (`Todos | Ativos | Ocultos`), busca instantânea;
     - Botões de ação no cabeçalho: **`+ Criar Novo`**, **`Extrair de Vídeo (Global 8-em-1)`**, **`Atualizar`**;
     - Ações por card: **`Abrir no Editor`** (navega para `/admin/catalog/[type]/[id]`), **`Duplicar`**, **`Ativar/Ocultar`**, **`Excluir`** (com verificação de uso).
2. **Workbench Imersivo de Edição (`/admin/catalog/[type]/[id]`)**:
   - Baseado na arquitetura de `StudioFullscreenPreviewModal` + `ResizableEditorShell`:
   - **Barra Superior (Topbar fixa, 52px)**:
     - `← Voltar à Coleção` · Nome editável inline + ID monospace · Badge `Alterações não salvas` (dirty state) · `Undo / Redo` · Seletor de Formato (`9:16 | 16:9 | 1:1`) · Seletor de **Marca de Teste** (testar Brand Palette Lock sem sair do ADM) · Seletor de **Estilo de Teste** (testar qualquer um dos 33 estilos) · Botão **`✨ Editar com IA`** · Toggle `Ativo/Oculto` · Botão **`Salvar na Nuvem`** (`PUT /api/admin/catalog`, com toast de confirmação e timestamp).
   - **Área Principal Dividida (Redimensionável)**:
     - **Esquerda / Centro — Palco de Prévia Fiel ao Vivo (`VirtualStageCanvas`)**: renderiza exatamente o mesmo runtime do usuário (`EffectStageFrame`, `SceneMasterCompositor`, `ProceduralWorldRuntime`, `ProceduralCharacterRuntime`, `ProceduralObjectRuntime`, `AnimatedStyleShowcase`, `AnimatedTextRuntime`) em tempo real conforme cada slider/campo/clipe é alterado!
     - **Direita — Painel Inspetor Granular (380px–480px com abas especializadas + aba `JSON Avançado` + aba `✨ IA`)**:
       - Cada um dos 7 editores possui suas abas granulares sob medida (detalhadas abaixo);
       - **Aba `✨ Assistente IA`**: caixa de prompt natural (ex.: *"Deixe o brilho mais sutil, mude o contorno para plum #241726 e sincronize um whoosh aos 0.35s"*) chamando `POST /api/admin/catalog/ai-edit` (usa Gemini via `resolveGeminiApiKey()`, gera patch estruturado validado, exibe **Diff visual antes/depois** e botão **Aplicar no Editor** — nunca salva sem revisão do ADM!).
       - **Aba `JSON Raw`**: editor JSON com validação de sintaxe e formatação em tempo real para poder cirúrgico total.
   - **Rodapé Redimensionável (`min 210px` / `max 52vh`) — `AdminInteractiveTimeline`**:
     - Acoplada permanentemente abaixo do palco em **TODOS os 7 editores**!

#### D.2. Detalhamento Granular de Cada um dos 7 Editores Dedicados

1. **Editor de Efeitos Visuais (`/admin/catalog/effects/[id]`)**
   - **Prévia ao Vivo**: `EffectStageFrame` (`mode="controlled"`, seek sincronizado ao playhead, `brandPriorityMode`, `blankMediaSlots` toggle para testar com ou sem mídia de exemplo).
   - **Abas do Inspetor**:
     - *Geral & Metadados*: `name`, `category`, `subcategory`, `description`, `whenToUse`, `durationSec`, `energyLevel`, `tags`.
     - *Áudio & SFX (`audio.sfxCues[]`)*: lista sincronizada com a timeline (adicionar, trocar arquivo do Storage, editar `offsetSec`, `vol`, `maxDurationSec`, `sfxRole`, testar 1-a-1).
     - *Código (HTML / CSS / GSAP)*: editores de código com syntax highlight/monospace e botão **Aplicar / Recarregar Palco** para `htmlTemplate`, `cssTemplate`, `gsapTimeline` + detector automático de slots `[data-media-slot]` e variáveis `{{var}}`.
     - *Câmera, Luz & Física*: `camera` (`movement`, `perspectivePx`, `zoomRange`, `easing`), `lighting` (`style`, `direction`, `specularSweep`), `environment` (`backdropType`, `polarity`, `texture`), `physics` (`springStiffness`, etc.).
     - *Timeline*: trilhas visuais (Camada Principal + Z-Layers) + trilhas `A1/A2/A3` para cada `sfxCue` (arrastável, clicável, adicionável, removível).

2. **Editor de Modelos de Vídeo (`/admin/catalog/models/[id]`)**
   - **Prévia ao Vivo**: `SceneMasterCompositor` renderizando a cena atual do playhead em tempo real com **Áudio de Narração Cloud + SFX sincronizados** e troca instantânea entre cenas!
   - **Abas do Inspetor**:
     - *Modelo & Direção*: `name`, `tagline`, `description`, `defaultStyleId`, `defaultCaptionThemeId`, `aspectRatio`, `narrativeFormat`, `bgmCategory`, `tags` (preservando `previewTopic: "Geração de Vídeos com IA"` conforme regra oficial).
     - *Roteiro & Cenas (`scenes[]`)*: lista reordenável (subir/descer, `+ Nova Cena`, `Duplicar Cena`, `Excluir Cena`). Para a cena selecionada:
       - `act` (`hook | tension | demo | proof | climax | cta`), `title`, `headline`, `narrationText`, `narrationVoice`, indicador de `narrationDurationSec` + botão **`Regerar Narração na Nuvem`** (mostra status do hash SHA-1).
       - `effectId` (seletor com preview) + `useEffectOverlay` toggle.
       - `worldId` (seletor dos 7 ambientes) + `cameraMove`.
       - `characterBindings[]`: adicionar/remover personagens na cena, escolher `action`, `expression`, `isSpeaking`, `xPct`, `yPct`, `scale`, `startSec`, `endSec`.
       - `propBindings[]`: adicionar/remover objetos 2D na cena, `motionPreset`, `xPct`, `yPct`, `scale`, `startSec`, `endSec`.
       - `animatedTextLayers[]`: adicionar/editar/remover camadas de texto/legenda da cena.
       - `sfxCues` (`fallbackSfxCues` / `customSfxCues`): edição sincronizada 1:1 com as trilhas `A2`/`A3` da timeline!
     - *Timeline*: Multi-cena completa (`V1 Mundo`, `V2 Efeito`, `V3 Objetos`, `V4 Personagens`, `T1 Textos/Legendas`, `A1 Narração PT-BR`, `A2 SFX Transição & Impacto`, `A3 SFX Interface & Destaque`). Arrastar um SFX ou clicar nele altera imediatamente o cue daquela cena!

3. **Editor de Ambientes 2D/2.5D (`/admin/catalog/worlds/[id]`)**
   - **Prévia ao Vivo**: `ProceduralWorldRuntime` com `showFloorGuide` toggleável + toggle **"Mostrar Avatar de Teste no Chão"** (planta um personagem no `groundPlane.groundY` recebendo `SceneLightContext` ao vivo para validar contraste, DoF e sombra!).
   - **Abas do Inspetor**:
     - *Geral & Modo*: `name`, `preset`, `renderMode` (`2d-parallax | fictional-stylized | ultrarealistic-photo-2.5d | ultrarealistic-video-bg`), `cameraMove`, `particleKind`, `fogDensity`, `tags`, `aiPrompt`.
     - *Pipeline 8 Camadas (`1 model` → `8 post-processing`)*: embute e expande o `EnvironmentPipelineInspector` (os **8 presets de look** incluindo *Dia Pintado Toon* e *Golden Hour Pintado*, `inkOutlines`, `painted-toon`, `dofBlur`, `warmBlackLift`, slider **Comparar 1→8**).
     - *Chão Calibrado & Mídia 2.5D (`groundPlane`)*: sliders `groundY` (`55%–88%`), `contactShadowOpacity`, `perspectiveScale`, `hasFixedFloor`, além de **Upload de Foto/Vídeo 2.5D direto para o Storage** ou **Gerar Cenário 2.5D com IA** (`/api/studio/generate-ai-image`).
     - *Micro-Atributos (`sceneConfig`)*: `parallaxDepth`, `horizonPct`, `cameraZoom`, `atmosphereDensity`, `lightingMood`.
     - *Timeline*: trilhas dos 8 passes + câmera + partículas + `A1 SFX Ambiente / Clima` (chuva, vento, sala, transição — clicáveis, arrastáveis, trocáveis, adicionáveis e removíveis).

4. **Editor de Personagens 2D (`/admin/catalog/characters/[id]`)**
   - **Prévia ao Vivo**: `ProceduralCharacterRuntime` com seletor de **Ambiente de Fundo / Luz de Cena (`SceneLightContext`)** para validar contorno `#241726`, rim light e sombra no piso + seletor de Ação, Expressão e Teste de Fala/Visemas PT-BR!
   - **Abas do Inspetor**:
     - *Identidade & Rig*: `name`, `category`, `archetype`, `framing` (`full-body-rig | editorial-bust`), `renderMode` (`2d-vector-rig | ultrarealistic-photo-rig | ultrarealistic-video-avatar`), `defaultAction`, `expression`, `accessory`, `motionBehavior`, `transparentBackground`.
     - *Dual-Color (Cores Fiéis vs Marca)*: color pickers separados com aviso claro — **Cores Fiéis Imutáveis** (`skinColor`, `hairColor`) vs **Cores Fallback de Uniforme** (`primaryColor`, `accentColor`).
     - *Proporções & Micro-Atributos (`traits`)*: `proportionPreset` (`editorial | chibi | tall-anime | plush`), sliders `headScale`, `shoulderWidth`, `eyeScale`, `outlineWeight`.
     - *Avatar Real 2.5D*: upload PNG cutout (`mediaUrl`) ou MP4 (`videoUrl`) direto para o Storage global.
     - *Timeline*: trilhas de `Ação / Pose`, `Expressão Facial`, `Visemas Lip-Sync` e `A1 SFX (Passos / Gestos / Fala)` clicáveis e editáveis.

5. **Editor de Objetos 2D (`/admin/catalog/objects/[id]`)**
   - **Prévia ao Vivo**: `ProceduralObjectRuntime` (com toggle fundo transparente vs palco + teste de `SceneLightContext` e estilo).
   - **Abas do Inspetor**:
     - *Identidade & Movimento*: `name`, `label`, `category`, `kind`, `renderMode` (`2d-vector | ultrarealistic-cutout`), `motionBehavior`, `motionPreset` (`float | bounce-pop | spin-3d | orbit-pulse | pendulum | draw-stroke | none`), `scale`.
     - *Cores & Micro-Atributos (`propConfig`)*: `primaryColor`, `accentColor`, `surfaceColor`, sliders `strokeScale`, `shadowDepth`, `glowIntensity`, `motionSpeed`, `motionAmplitude`.
     - *Vetor SVG / Cutout PNG*: editor de `customSvgMarkup`, busca integrada no **Iconify CC0** (`/api/studio/assets-2d/search`) para importar vetores com 1 clique, ou upload de PNG recortado (`mediaUrl`) para o Storage.
     - *Timeline*: faixa de animação do objeto + `A1 SFX` (pop de entrada, clique, giro, impacto — clicáveis, reposicionáveis, adicionáveis e removíveis).

6. **Editor de Temas & Estilos (`/admin/catalog/styles/[id]`)**
   - **Prévia ao Vivo**: `AnimatedStyleShowcase` (cena animada do mascote + mesa + xícara) **+ Switcher de Cenário de Teste** (*Cena do Mascote | Efeito Visual | Ambiente 2D | Objeto 2D | Texto Animado*) para ver o impacto estrutural do estilo em toda a plataforma ao vivo!
   - **Abas do Inspetor**:
     - *Identidade & Família*: `name`, `family` (`3D & Cinema | Artesanal & Tátil | Ilustração & Anime | Games & Retrô`), `tagline`, `description`, `whenToUse`, `tags`.
     - *Design Tokens (`tokens`)*: paleta completa (`canvasBg`, `surfaceBg`, `surfaceText`, `surfaceAlt`, `primary`, `onPrimary`, `secondary`, `accent`, `textPrimary`, `textMuted`, `borderColor`), `borderWidthPx`, `borderStyle`, `radiusPx`, `shadowStyle`, `fontDisplay`, `fontBody`, `googleFontsUrl`, `letterSpacing`, `textShadow`.
     - *Superfície & Movimento (`surfaceFx`)*: `material`, `textureOverlay`, `cssFilter`, `vignetteStrength`, `grainOpacity`, `motionFeel` (`smooth-cinema | snappy-pop | stop-motion-12fps | stepped-8bit | organic-boil`).
     - *Diretrizes de IA (`aiDirectives`)*: `imagePromptPrefix`, `imagePromptNegative`, `lightingDirective`, `colorGradingLut`.
     - *CSS Skin Override & Preview*: `cssSkinOverride`, `variablesSchema`.
     - *Timeline*: faixa de showcase animado + `A1 SFX de Assinatura do Estilo` editável.

7. **Editor de Textos Animados (`/admin/catalog/animated-texts/[id]`)**
   - **Prévia ao Vivo**: `AnimatedTextRuntime` sobre palco virtual `9:16 | 16:9 | 1:1` com simulação de fala palavra-a-palavra (Karaoke) e SFX sincronizado!
   - **Abas do Inspetor**:
     - *Conteúdo & Tipo*: `name`, `category`, `kind` (`caption | headline | description | text | topic | code-block | checklist-block`), `badge`, `text`, `language` (se código), editor de `items[]` (se checklist).
     - *Tema & Posição*: `themeId` (os 10 temas), `anchor`, `xPct`, `yPct`, `maxWidthPx`, `align`, `fontSizePx`, `captionChunkSize`.
     - *Animação & Sincronia*: `enterFx`, `emphasisFx`, `exitFx`, `staggerMs`, `sync.mode` (`speech-word | speech-phrase | sfx-cue | fixed`), `sync.sfxAssetId`, `sync.offsetSec`.
     - *Timeline*: faixa do bloco de texto (entrada → ênfase → saída arrastáveis) + `A1 SFX Sincronizado` editável.

#### D.3. Expansão da API `/api/admin/catalog` + Assistente IA
- **`GET /api/admin/catalog`**:
  - Suportar `?collection=...&includeMeta=1` retornando metadados ricos para os cards da galeria (ex.: `category`, `tags`, `isActive`, `updatedAt`, `sfxCount`, `sceneCount`, `previewConfig`, `thumbnailUrl`, `family`, `renderMode`, `preset`).
  - Suportar `?collection=...&id=...` retornando o documento integral do Firestore (com fallback seguro para o builtin correspondente se o doc ainda não existir no Firestore, sinalizando `source: 'firestore' | 'builtin_seed'`).
- **`POST /api/admin/catalog`**: criar novo ativo (com validação de ID slug único) ou **duplicar ativo existente** (`duplicateFromId`) com gravação no `dataLedger`.
- **`PUT /api/admin/catalog`**: manter e aprimorar o salvamento ao vivo + `syncModelNarrationsToCloud` automático em `video_models` + sanitização de `undefined` profunda.
- **`DELETE /api/admin/catalog?collection=...&id=...`**: exclusão com **verificação de referências cruzadas** (ex.: avisa se um `effectId` / `worldId` / `characterId` / `propId` / `styleId` está sendo usado por algum `video_model`, exigindo `force=1` ou sugerindo `isActive: false`) + registro no `dataLedger`.
- **`POST /api/admin/catalog/ai-edit`**: recebe `{ collection, currentItem, instruction }`, chama Gemini (`resolveGeminiApiKey()` + `recordAiUsageLog(...)`) com o schema exato da coleção e diretrizes de `cartoon-world-director` / `AGENTS.md`, e retorna `{ proposedPatch, summary, changedFields }` para o ADM revisar no diff visual antes de aplicar!

---

### MÓDULO E — Biblioteca de Mídia Global & Explorador de Diretórios do Storage (`/admin/media`)

**Objetivo**: Permitir ao ADM abrir a **Biblioteca de Mídia Global**, navegar **exatamente como está no Firebase Storage (diretório por diretório)**, visualizar detalhes completos de cada arquivo, e **adicionar, editar títulos/metadados/categorias/roles e remover** itens de mídia com 100% de sincronia entre Storage e Firestore.

#### E.1. Arquitetura de APIs (`/api/admin/storage/...` & `/api/admin/media/...`)
1. **`GET /api/admin/storage/browse?prefix=global/&q=&type=`**:
   - Usa `adminStorage.bucket().getFiles({ prefix, delimiter: '/', autoPaginate: false })` para listar **subpastas reais (`apiResponse.prefixes`)** e **arquivos da pasta atual (`files`)** — espelho exato da árvore do bucket!
   - Cruza automaticamente cada `storage_path` com os documentos de `global_audio_assets` e `assets/{cat}/items` para retornar no mesmo item:
     - `storagePath`, `name`, `folder`, `sizeBytes`, `contentType`, `updatedIso`, `md5Hash`, `gsUrl`;
     - `streamUrl` (`/api/admin/storage/stream?path=...` com HTTP `Range 206` para áudio/vídeo sem expor tokens públicos!);
     - `firestoreDoc`: `{ collection, id, title, displayName, category, subcategory, role, tags, durationSec, isActive }` ou `null` (marcado como **`Órfão no Storage`**);
     - `usedBy`: lista de IDs de `effects` / `video_models` que referenciam aquele `assetId` ou `storage_path`.
2. **`POST /api/admin/storage/upload`**:
   - Recebe `multipart/form-data` (`file`, `folderPrefix`, `title`, `category`, `subcategory`, `role`, `tags`, `registerInGlobalCatalog`).
   - Faz upload para o caminho exato no Firebase Storage, calcula duração se for áudio (`ffprobe` se disponível ou client-side metadata), cria/atualiza o documento correspondente em `global_audio_assets` (ou `global_media_assets` para imagens/vídeos/docs) e registra no `dataLedger`.
3. **`POST /api/admin/storage/folder`**: cria diretório virtual (`<prefix><folderName>/.keep`) para organizar a árvore do bucket.
4. **`PATCH /api/admin/media/metadata`**:
   - Permite **editar o título (`title` / `displayName`), `category`, `subcategory`, `role` semântica, `tags[]`, `description` e `isActive`** de qualquer mídia/título global (criando o registro Firestore automaticamente caso o arquivo fosse órfão no Storage!).
   - Opcionalmente permite **renomear/mover (`newStoragePath`)** copiando o objeto no Storage, atualizando `storage_path` e `gs_url` no Firestore e deletando o antigo, com registro completo no `dataLedger`.
5. **`DELETE /api/admin/storage/object`**:
   - Verifica se o arquivo está em uso (`usedBy`); retorna `409 Conflict` com a lista de usos a menos que `force=true`; ao confirmar, remove o objeto do Firebase Storage **E** o documento vinculado no Firestore (`global_audio_assets` / `assets/...` / `global_media_assets`) + registra no `dataLedger`.
6. **`POST /api/admin/media/sync-audit`**:
   - Varredura completa **Storage ↔ Firestore**: lista arquivos órfãos no Storage, registros quebrados no Firestore (arquivo inexistente no bucket) e ativos 3D legados (`assets/model-3d`), oferecendo ações em lote: **Indexar Órfãos no Catálogo** e **Limpar Registros Quebrados**.

#### E.2. Interface do `/admin/media` (2 Modos Integrados em Split-View Profissional)
- **Painel Esquerdo (260px) — Árvore de Diretórios do Storage**:
  - Navegação expansível diretório por diretório (`/` raiz do bucket → `global/`, `global/model-narrations/`, `assets/`, `brands/`, `users/`, etc.), com contagem de arquivos e tamanho acumulado por pasta, busca rápida e botão `+ Nova Pasta`.
- **Área Central — Breadcrumb + Grade/Tabela de Arquivos + Abas de Visão**:
  - Toggle de visão: **Explorador de Pastas (Storage Real)** | **Catálogo Indexado por Tipo (`SFX`, `Narrações`, `Trilhas`, `Imagens`, `Vídeos`, `Código`)** | **Auditoria de Sincronia (Órfãos / Quebrados)**.
  - Cada item exibe preview imediato (botão Play inline com barra de progresso para áudios, miniatura para imagens/SVGs, preview de vídeo, badge de tamanho/extensão, título editável, badge `Indexado` vs `Órfão` vs `Em uso (N)`).
  - Área de **Drag-and-Drop Upload** diretamente na pasta atual.
- **Painel Direito (360px) — Inspetor de Mídia & Edição de Título**:
  - Player de áudio/vídeo/imagem ampliado;
  - Formulário completo para editar **Título**, **Categoria**, **Subcategoria**, **Role Semântica** (ex.: `transition`, `impact`, `pop`, `click`, `chime`, `money`, `bgm`, `narration`), **Tags**, **Status (`Ativo/Oculto`)**;
  - Seção **"Onde este arquivo é usado"** (links diretos para abrir o Efeito ou Modelo correspondente no Editor!);
  - Botões: `Copiar gs://`, `Copiar AssetID`, `Mover / Renomear`, `Substituir Arquivo`, `Excluir`.

---

### MÓDULO F — Gestão Completa de Usuários, Marcas & Planos (`/admin/users`)

**Objetivo**: Visualizar **100% dos usuários da plataforma** (sem perder contas que existem no Firebase Auth mas ainda não completaram onboarding no Firestore) e oferecer gestão completa.

- **API aprimorada (`GET/PATCH/POST /api/admin/users` + `GET /api/admin/users/[uid]`)**:
  - **`GET /api/admin/users`**:
    - Faz merge de `adminAuth.listUsers(1000)` + `adminDb.collection('users').get()` + contadores agregados de `brands`, `jobs` e `videos` por `uid`.
    - Suporta filtros por query (`q` em nome/email/UID), `plan`, `role`, `status` (`active | suspended`), ordenação (`createdAt | lastSignIn | creditsBalance | videosCount`) e paginação.
  - **`GET /api/admin/users/[uid]`**:
    - Retorna raio-X completo: metadados Auth (`creationTime`, `lastSignInTime`, `emailVerified`, `providerData`, `disabled`), documento `users/{uid}`, todas as `brands` (com `logoUrl`, paleta, contagem de assets), últimos 20 `plans`, `jobs`, `videos` e últimas 30 entradas do `dataLedger` desse usuário.
  - **`PATCH /api/admin/users`**:
    - Suporta: `creditsDelta` (qualquer valor positivo ou negativo com `reason` obrigatório), `isActive` (sincroniza `users/{uid}.isActive` **E** `adminAuth.updateUser(uid, { disabled: !isActive })`!), `plan` (`free | starter | pro | agency | enterprise`), `role` (atualiza Firestore **E** Firebase Custom Claims `adminAuth.setCustomUserClaims(uid, { role })` — protegido contra auto-rebaixamento do último superadmin!), tudo auditado no `dataLedger`.
- **Interface (`/admin/users`)**:
  - KPI strip no topo: Total de Usuários, Ativos (30d), Planos Pagos, Contas Suspensas, Créditos Totais em Carteira.
  - Tabela rica com avatar/iniciais, nome/email/UID, provedor de login, Role, Plano, Marcas, Vídeos, Créditos, Último Login, Status.
  - **Drawer Lateral 360° ao clicar em qualquer usuário**:
    - Abas: *Resumo & Controles* (ajustar créditos customizado, trocar plano, trocar role, suspender/reativar, revogar sessões) · *Marcas (`brands`)* · *Trabalhos & Vídeos* · *Extrato Ledger*.

---

### MÓDULO G — Central de Integrações Sofisticada (`/admin/integrations`)

**Objetivo**: Criar uma página de integrações digna de plataforma enterprise SaaS — visual, modular, segura, testável em tempo real e preparada para o ecossistema completo do Visual Studio.

#### G.1. Arquitetura de Segurança & Persistência (`lib/admin/integrations-vault.ts`)
- Documento Firestore: `platform_config/integrations_vault` (nunca exposto ao client-side Firestore; leitura e escrita 100% server-side via Admin SDK + `requireSuperAdmin`).
- **Criptografia de Segredos em Repouso**:
  - Valores sensíveis (API keys, webhook secrets) são criptografados com `AES-256-GCM` usando chave derivada de `process.env.ADMIN_VAULT_SECRET || process.env.FIREBASE_PRIVATE_KEY` (prefixo `enc:v1:...`), com leitura retrocompatível das chaves em texto claro já gravadas em `platform_config/ai_integrations`.
  - A API **nunca** devolve chaves abertas ao frontend — apenas `maskedValue` (`AIzaSy••••••••9xKq`), `source` (`vault | env | none`), `enabled`, `lastTestStatus`, `lastTestLatencyMs`, `lastTestedAt`, `lastTestMessage`.
  - Mantém `resolveGeminiApiKey()` (em `lib/admin/ai-integrations.ts`) 100% retrocompatível lendo primeiro do cofre unificado!

#### G.2. Catálogo de Integrações Gerenciáveis (`/admin/integrations`)
Organizado por **5 Categorias** com cards ricos, indicador de status em tempo real (`Conectado`, `Fallback ENV`, `Erro`, `Não Configurado`), latência em `ms`, drawer de configuração e botão **`Testar Conexão`**:

1. **Inteligência Artificial (LLMs, Visão & Imagem)**:
   - **Google Gemini API** (`GEMINI_API_KEY`, modelo padrão `gemini-2.5-flash` / `gemini-2.5-pro`, modelo de imagem, teste real + latência);
   - **OpenAI API** *(opcional/extensível)* (`OPENAI_API_KEY`, modelo padrão, toggle ativo);
   - **Anthropic Claude API** *(opcional/extensível)* (`ANTHROPIC_API_KEY`, toggle ativo);
   - **Provedor de Imagem/Vídeo IA Extra** (ex.: Fal.ai / Replicate / ElevenLabs — chave + endpoint configuráveis).
2. **Infraestrutura Cloud (Firebase & Storage)**:
   - **Firebase Auth & Cloud Firestore**: status da credencial Admin SDK, `projectId`, teste de leitura/escrita + latência real (ms);
   - **Firebase Storage Bucket**: nome do bucket, teste de listagem + espaço/saúde.
3. **Motores de Áudio, Voz & Renderização**:
   - **Edge Neural TTS (`node-edge-tts`)**: teste real de síntese PT-BR (1 frase curta em memória + latência ms), seleção das vozes padrão PT-BR (`pt-BR-AntonioNeural`, `pt-BR-FranciscaNeural`, `pt-BR-ThalitaNeural`);
   - **FFmpeg / FFprobe Runtime**: detecção da versão instalada no servidor/worker e codecs disponíveis;
   - **Render Engine / Workers (`STUDIO_APP_URL` + HyperFrames)**: URL base de renderização, política de timeout/FPS, status de health check (`/api/health`).
4. **Bibliotecas Públicas & Mídia CC0**:
   - **Iconify CC0 Vector API**: teste de conectividade + latência;
   - **Internet Archive Visual DB (`archive.org`)**: teste de conectividade;
   - **Stock Media APIs (Pexels / Pixabay / Unsplash)** *(opcionais)*: cofre de chaves + toggle.
5. **Pagamentos, Billing & Webhooks**:
   - **Gateway de Pagamentos (Stripe / Asaas / Mercado Pago)**: modo (`sandbox | live`), Public Key, Secret Key (criptografada), Webhook Secret, URL do webhook com botão copiar + botão **Disparar Evento de Teste**;
   - **Webhooks de Saída (Eventos da Plataforma)**: cadastrar endpoints HTTP para receber notificações em `job.done`, `job.failed`, `user.created`, `catalog.published`, com assinatura HMAC-SHA256 e log das últimas entregas.

- **Botão Global `"Testar Todas as Integrações"`** (`POST /api/admin/integrations/health`): executa diagnóstico paralelo de todos os conectores ativos e exibe o scorecard de saúde consolidado + grava status para alimentar o badge do Dashboard `/admin`.

---

### MÓDULO H — Jobs & Workers Reais + Data Ledger Evoluído + Flags Limpas

1. **Jobs, Planejamentos & Workers (`/admin/jobs` + `app/api/admin/jobs/route.ts`)**:
   - Corrige a query quebrada para agregar via `collectionGroup('jobs')` (trabalhos reais) + aba **Planejamentos (`collectionGroup('plans')`)** + aba **Vídeos Gerados (`collectionGroup('videos')`)**.
   - Exibe: Título, Usuário/Marca, Modelo/Estilo, Status colorido, Barra de Progresso `%` + `currentStep` + `currentFrame/totalFrames`, Duração/Tempo de Execução, Erro detalhado.
   - Modal/Drawer de **Logs ao Vivo do Job** (lê `users/{uid}/brands/{brandId}/jobs/{jobId}/logs`) + Player do MP4 final (quando `status === 'done'`) + ações `Retry`, `Cancelar`, `Prioridade Alta`.
2. **Data Ledger Evoluído (`/admin/ledger` + `app/api/admin/ledger/route.ts`)**:
   - Filtros combináveis: `scope`, `entityType`, `action`, busca por `entityId`/`reason`/`actor`, período (`7d | 30d | 90d`).
   - Clicar em qualquer linha abre **Modal de Auditoria Diff (`before` vs `after`)** lado a lado em JSON formatado.
3. **Feature Flags Reais (`/admin/flags` + `app/api/admin/flags/route.ts`)**:
   - Unifica documento oficial em `platform_config/feature_flags` (migrando/lendo `settings/feature_flags` se existir).
   - Remove a flag obsoleta `SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS`.
   - Expõe helper server-side `getPlatformFeatureFlags()` com cache de 30s para uso real pelas APIs do Studio (`maintenanceMode`, `enableCloudAiPlan`, `enableAutoEffectExtract`, `enableAiAssetGeneration`, `enablePolymorphicSlots`, `enablePublicSignups`, `enableRenderQueueDispatch`).

---

## 4. Plano de Execução em Etapas Cirúrgicas (Ordem Obrigatória para o Agente Executor)

> Cada etapa deve ser concluída 100%, validada com `node scripts/verify_studio_integrity.js; if ($LASTEXITCODE -eq 0) { npx tsc --noEmit }` antes de avançar para a próxima.

### Etapa 1 — Fundação, Faxina de Obsoletos, Firebase Storage SDK & APIs Base
- **1.1** Atualizar `app/lib/firebase-admin.ts`: adicionar `storageBucket` na inicialização e exportar `adminStorage` + helper `getAdminBucket()`.
- **1.2** Padronizar RBAC em `lib/admin/rbac.ts` e todas as rotas `/api/admin/**` (consistência `superadmin` com `AdminLayout`).
- **1.3** Corrigir `types/studio-timeline.ts` (remover rótulos legados `2D/3D` / `3D`), limpar `app/(admin)/admin/flags/page.tsx` + `app/api/admin/flags/route.ts` (`platform_config/feature_flags`), e criar `lib/admin/feature-flags-server.ts`.
- **1.4** Corrigir `app/api/admin/jobs/route.ts` para ler `collectionGroup('jobs')`, `collectionGroup('plans')` e `collectionGroup('videos')` (com fallback seguro caso índice de collectionGroup falhe -> varredura paginada por `users/*/brands/*`), incluindo suporte a `logs`, `retry` e `cancel` usando o caminho real `docPath`.
- **1.5** Expandir `app/api/admin/catalog/route.ts` com `POST` (criar/duplicar), `DELETE` (com checagem de referências cruzadas), `GET` enriquecido (`includeMeta=1` e fallback de builtin quando doc ainda não está no Firestore) e criar `app/api/admin/catalog/ai-edit/route.ts` (edição assistida por Gemini com diff).

### Etapa 2 — Super Timeline Interativa do ADM & Seletor de Áudio/SFX em Tempo Real
- **2.1** Adicionar campo opcional retrocompatível `audioCues?: SfxCue[]` nas interfaces de `EnvironmentBlueprint`, `CharacterBlueprint`, `ProceduralObjectBlueprint`, `VisualStyleRecord` e `AnimatedTextPreset` (mantendo `audio.sfxCues` em `effects` e `customSfxCues`/`fallbackSfxCues` em `video_models`).
- **2.2** Criar `lib/admin/studio-timeline-adapters.ts` com builders + patchers bidirecionais para todos os 7 tipos de catálogo (`effects`, `video_models`, `procedural_worlds`, `procedural_objects`, `procedural_characters`, `styles`, `animated_texts`).
- **2.3** Criar `components/admin/studio/useAdminTimelineAudioPlayer.ts` (motor de áudio sincronizado com playhead para SFX + narração cloud + teste isolado).
- **2.4** Criar `components/admin/studio/AdminAudioAssetPickerModal.tsx` (busca de SFX em `global_audio_assets` + Storage com filtro por role/categoria e preview instantâneo).
- **2.5** Criar `components/admin/studio/AdminInteractiveTimeline.tsx` (encapsula `UnifiedStudioTimeline` com `viewOnly={false}`, snap magnético, popover contextual ao clicar em qualquer clipe para trocar SFX / editar `offsetSec` / `durationSec` / `vol` / `sfxRole` / adicionar no playhead / duplicar / remover / Undo-Redo / atalhos de teclado).

### Etapa 3 — Workbench Imersivo & Os 7 Editores Granulares do Catálogo Cloud
- **3.1** Criar `components/admin/studio/AdminAssetWorkbenchShell.tsx` (topbar com breadcrumb, dirty badge, Undo/Redo, formato `9:16|16:9|1:1`, seletor de Marca de Teste, seletor de Estilo de Teste, modal `✨ Editar com IA` com Diff visual, toggle `Ativo/Oculto`, `Salvar na Nuvem`, split redimensionável Palco + Inspetor + `AdminInteractiveTimeline` no rodapé).
- **3.2** Atualizar `components/admin/catalog/CatalogSectionView.tsx` para galeria rica (preview/badges/filtros/Criar Novo/Duplicar/Abrir no Editor/Excluir/Extrator Global) e atualizar textos de todas as 7 páginas `app/(admin)/admin/catalog/*/page.tsx` removendo referências obsoletas v8.0/3D.
- **3.3** Implementar os **7 editores dedicados** (rotas dinâmicas `/admin/catalog/[type]/[id]/page.tsx` + componentes em `components/admin/studio/editors/`):
  - `EffectAdminEditor.tsx` (`/admin/catalog/effects/[id]`)
  - `ModelAdminEditor.tsx` (`/admin/catalog/models/[id]`)
  - `WorldAdminEditor.tsx` (`/admin/catalog/worlds/[id]`)
  - `CharacterAdminEditor.tsx` (`/admin/catalog/characters/[id]`)
  - `ObjectAdminEditor.tsx` (`/admin/catalog/objects/[id]`)
  - `StyleAdminEditor.tsx` (`/admin/catalog/styles/[id]`)
  - `AnimatedTextAdminEditor.tsx` (`/admin/catalog/animated-texts/[id]`)
- **3.4** Garantir que toda alteração salva via `PUT /api/admin/catalog` surta efeito imediato nas páginas do usuário (`/templates`, `/effects`, `/styles`, `/worlds`, `/objects`, `/characters`, `/animated-texts`, `/video-editor`).

### Etapa 4 — Biblioteca de Mídia Global & Explorador de Diretórios do Firebase Storage (`/admin/media`)
- **4.1** Criar APIs server-side:
  - `app/api/admin/storage/browse/route.ts` (árvore real diretório-por-diretório com `delimiter: '/'` + cruzamento com Firestore + detecção de usos);
  - `app/api/admin/storage/stream/route.ts` (streaming protegido com HTTP `Range 206` para áudio/vídeo/imagem);
  - `app/api/admin/storage/upload/route.ts` (upload para qualquer diretório + registro automático no Firestore + Ledger);
  - `app/api/admin/storage/folder/route.ts` (criação de diretório);
  - `app/api/admin/storage/object/route.ts` (`DELETE` sincronizado Storage + Firestore com checagem de referências);
  - `app/api/admin/media/metadata/route.ts` (`PATCH` para editar títulos, categorias, roles, tags, `isActive`, renomear/mover no Storage);
  - `app/api/admin/media/sync-audit/route.ts` (auditoria Storage ↔ Firestore: indexar órfãos / limpar quebrados).
- **4.2** Criar página `app/(admin)/admin/media/page.tsx` + componentes em `components/admin/media/` (`StorageDirectoryTree.tsx`, `MediaAssetInspector.tsx`, `MediaUploadModal.tsx`, `StorageSyncAuditModal.tsx`).

### Etapa 5 — Dashboard Operacional (`/admin`), Página de Métricas (`/admin/metrics`) & Jobs Reais (`/admin/jobs`)
- **5.1** Criar APIs `app/api/admin/overview/route.ts`, `app/api/admin/goals/route.ts` e `app/api/admin/metrics/route.ts` (com `count()` aggregations, Data Ledger stats, Storage stats, AI stats, Cash Control stats, exportação CSV/JSON).
- **5.2** Reconstruir `app/(admin)/admin/page.tsx` (Trabalhos ao Vivo, Metas/OKRs Editáveis, Ações Rápidas, Atividade Recente e Saúde do Sistema).
- **5.3** Criar `app/(admin)/admin/metrics/page.tsx` + `components/admin/metrics/PlatformMetricsCharts.tsx` (todos os números e gráficos da plataforma + Data Ledger + Storage + Exportação).
- **5.4** Evoluir `app/(admin)/admin/jobs/page.tsx` (abas Trabalhos / Planejamentos / Vídeos, barra de progresso, drawer de logs ao vivo, player MP4, retry/cancel) e `app/(admin)/admin/ledger/page.tsx` (filtros avançados + modal diff `before → after`).

### Etapa 6 — Usuários 360° (`/admin/users`) & Central de Integrações Sofisticada (`/admin/integrations`)
- **6.1** Evoluir `app/api/admin/users/route.ts` (merge Firebase Auth `listUsers` + Firestore `users` + contadores + `PATCH` de `role`/Custom Claims, `plan`, `creditsDelta`, `isActive`/Auth `disabled`) e criar `app/api/admin/users/[uid]/route.ts` (detalhe 360°).
- **6.2** Reconstruir `app/(admin)/admin/users/page.tsx` + `components/admin/users/UserDetailDrawer.tsx`.
- **6.3** Criar `lib/admin/integrations-vault.ts` (cofre criptografado `AES-256-GCM`, mascaramento, retrocompatível com `lib/admin/ai-integrations.ts`), `app/api/admin/integrations/route.ts` e `app/api/admin/integrations/health/route.ts` (ping real de Gemini, Firestore, Storage, Edge TTS, FFmpeg, Iconify, Archive.org, Pagamentos e Webhooks).
- **6.4** Criar `app/(admin)/admin/integrations/page.tsx` + `components/admin/integrations/IntegrationConfigDrawer.tsx` e atualizar `/admin/ia/integracoes/page.tsx` para apontar/redirecionar cleanly para o novo hub.

### Etapa 7 — Sidebar Final, Integração End-to-End, Testes Automatizados v12 & Documentação
- **7.1** Atualizar `components/admin/AdminSidebar.tsx` e `app/(admin)/admin/layout.tsx` (nova árvore de navegação v12, badges dinâmicos e modo colapsável para os editores imersivos).
- **7.2** Atualizar `scripts/verify_studio_integrity.js` adicionando bloco **v12.0 Admin Studio**:
  - Verificar existência e exports de todas as rotas `/admin`, `/admin/metrics`, `/admin/media`, `/admin/integrations`, `/admin/users`, `/admin/jobs`, `/admin/ledger`, `/admin/flags` e os **7 editores `/admin/catalog/*/[id]`**;
  - Verificar `AdminInteractiveTimeline` + `AdminAudioAssetPickerModal` + `lib/admin/studio-timeline-adapters.ts` (testar unitariamente `toEditableTimeline` + drag/update/add/remove de SFX cue retornando JSON atualizado corretamente!);
  - Verificar `lib/admin/integrations-vault.ts` (teste unitário de criptografia/descriptografia `AES-256-GCM` e mascaramento);
  - Verificar ausência de textos obsoletos (`Catálogo v4.0`, `Catálogo v8.0`, `HDRIs 360°`, `avatares GLTF, VRM`) em `app/(admin)/` e `components/admin/`;
  - Verificar que `app/api/admin/jobs/route.ts` não consulta mais `collection('videos')` na raiz de forma incorreta e que `app/lib/firebase-admin.ts` exporta `adminStorage`.
- **7.3** Atualizar `AGENTS.md` para **v12.0** e marcar `docs/ADMIN_APP_UPDATE_PLAN.md` / `docs/ADM_INTEGRATION_PLAN.md` como substituídos por `docs/PLAN_V12_ADMIN_STUDIO.md`.
- **7.4** Rodar verificação final obrigatória:
  ```powershell
  node scripts/verify_studio_integrity.js; if ($LASTEXITCODE -eq 0) { npx tsc --noEmit }
  ```
  e corrigir qualquer erro até ambos retornarem `exit code 0`.

---

## 5. Critérios Objetivos de Aceitação (Definition of Done — v12.0)

1. **Zero itens obsoletos** (sem `"Catálogo v4.0/v8.0"`, sem `"Fase 2/3/4/5"`, sem `"GLTF/VRM/HDRI 360°"`, sem flag morta `SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS` no `/admin/flags`, sem query quebrada em `/api/admin/jobs`).
2. **Editores Imersivos Funcionais para os 7 Pilares**: o ADM consegue abrir qualquer Efeito, Modelo, Ambiente, Personagem, Objeto, Estilo ou Texto Animado, ver a **prévia fiel em tempo real** (`9:16 | 16:9 | 1:1`), editar qualquer atributo manualmente ou via **✨ Assistente IA**, e salvar direto no Firestore com efeito imediato no site do usuário.
3. **Super Timeline Interativa Granular em TODOS os 7 Editores**: o ADM consegue clicar em qualquer clipe/SFX na timeline, trocar o áudio buscando do Storage/Biblioteca Global, arrastar para reposicionar, redimensionar duração, adicionar novo SFX no playhead, remover, ouvir sincronizado em tempo real e salvar.
4. **Biblioteca Global & Storage Explorer (`/admin/media`)**: navegação real pasta por pasta do Firebase Storage, preview inline, upload, edição de títulos/metadados/roles/tags, mover/renomear, excluir com aviso de uso e auditoria de órfãos/quebrados.
5. **Dashboard Operacional (`/admin`)** focado em Trabalhos ao Vivo, Metas Editáveis e Ações Rápidas + **Métricas (`/admin/metrics`)** com todos os números da plataforma (incluindo Base de Dados, Data Ledger, Storage, Usuários, Jobs, IA e Financeiro) + exportação CSV/JSON.
6. **Usuários 360° (`/admin/users`)** listando todos os usuários (Auth + Firestore) com drawer completo e ações auditadas no Ledger.
7. **Central de Integrações (`/admin/integrations`)** com cofre criptografado, múltiplos provedores, teste de conexão com latência real em ms e scorecard consolidado.
8. **`node scripts/verify_studio_integrity.js` e `npx tsc --noEmit` passando com 0 erros.**
