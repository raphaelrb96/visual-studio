# Dossiê Oficial — Vídeo Turbo

## 1. Identidade da Marca & Posicionamento
- **Nome Oficial:** **Vídeo Turbo** (nunca usar o nome legado "Visual Studio").
- **Logomarca Oficial:** Ícone vetorial de raio com recorte central de play (`BrandLogoIcon`), armazenado no Firebase Storage (`global/brand-assets/video-turbo-logo.svg`) e vinculado à marca oficial `video-turbo` sob o Super ADM (`kNpdVBbIFINV1NxPQvXYHt6pA7A2`).
- **Paleta Oficial:** Preto Obsidiana (`#040406`), Dourado Metálico (`#D4AF37` / `#E5BE45`) e Prata Escovado (`#D4D4D8`), com estética futurista (glassmorphism, partículas 60fps e *Border Beam*).

## 2. Modelo de Negócio Híbrido (SaaS + Agência + Avulso)
- **Agência Cinematográfica (`/agencia`):** Para empresários sem tempo que querem vídeos prontos todo mês com agendamento de entregas, foco em retenção, engajamento e vendas.
- **Plataforma SaaS (`/plataforma`):** Para criadores, social medias e editores que querem controle total em tempo real direto no navegador.
- **Pacotes Avulsos (`/pessoal`):** Pagamento único sem assinatura para homenagens com personagens, datas especiais ou demandas pontuais.

## 3. Funil de Aquisição & Onboarding Interativo (`/`)
- A página raiz (`app/page.tsx`) funciona como **página de filtro**:
  - **Esquerda:** Headline (*"Seus vídeos prontos com rapidez e com qualidade cinematográfica"*, eyebrow *"Engenharia Visual"*) + 3 botões diretos.
  - **Direita:** `VslCinemaPlayer` holográfico rodando a Micro-VSL principal com controle de som/SFX.
- **Roteamento:** Uso Corporativo avança para Etapa 2 (Agência vs. Plataforma); Uso Criativo Livre vai direto para `/plataforma`; Uso Pessoal vai direto para `/pessoal`.

## 4. Catálogo Imutável de Planos (`src/config/plans.ts`)
- Todos os **11 SKUs** são congelados em `Object.freeze` com valores em **centavos inteiros**:
  - **Agência Mensal:** `agency_start` (4 vídeos — R$ 400), `agency_pro` (10 vídeos — R$ 1.000), `agency_super` (30 vídeos — R$ 3.000), `agency_max` (60 vídeos — R$ 5.000 | R$ 83,33/vídeo), `agency_ultra` (120 vídeos — R$ 8.000 | R$ 66,67/vídeo).
  - **Pacotes Avulsos:** `pack_flash` (1 vídeo — R$ 150), `pack_turbo` (2 vídeos — R$ 250), `pack_combo` (3 vídeos — R$ 300).
  - **Assinatura SaaS:** `saas_prata` (R$ 97/mês), `saas_ouro` (R$ 197/mês — fila prioritária + sem marca d'água), `saas_diamante` (R$ 497/mês — API Key + Webhooks + máxima prioridade).

## 5. Motor Atômico de Créditos & Ledger (`lib/billing/credits-engine.ts`)
- **Saldos Segregados:** `recurringCredits` (renova e expira no ciclo mensal, sem acúmulo) e `oneOffCredits` (pacotes Flash/Turbo/Combo, nunca expiram), espelhados em `creditsBalance`.
- **Ordem de Consumo:** Sempre debita `recurringCredits` primeiro e só depois `oneOffCredits`.
- **Atomicidade & Estorno:** Débito transacional antes do enfileiramento (`job_debit:{jobId}`) e estorno automático (`job_refund:{jobId}`) em caso de falha definitiva do worker.

## 6. Checkout, Webhook & Carteira (`/settings/billing`)
- `POST /api/billing/checkout`: valida `planId` exclusivamente contra `src/config/plans.ts` e cria sessão em centavos.
- `POST /api/billing/webhook`: autentica via cofre `payment_gateway` e credita ciclos mensais ou pacotes avulsos de forma idempotente.
- `/settings/billing`: exibe os saldos separados e o extrato imutável (`data_ledger`).

## 7. Lei Fundamental: Cloud-First + Narrativa-Primeiro
- **Nuvem como Única Fonte da Verdade:** Modelos, narrações, ambientes 2D/2.5D, personagens, objetos, efeitos, textos animados e estilos vivem no Cloud Firestore + Firebase Storage.
- **Narration-First:** A duração real da narração (`narrationDurationSec`) comanda a duração das cenas, animações, efeitos e gatilhos de SFX.

## 8. Super Editor de Vídeo v13.0 (`SuperVideoEditor.tsx`)
- Editor unificado a 60fps com **Super Timeline** (virtualização, keyframes, marcadores de palavra TTS, snap magnético), **11 containers estilo Canva**, motor Web Audio em 3 barramentos (Narration/BGM/SFX + Auto-Ducking) e exportação MP4 sob comando com múltiplas variantes.

## 9. Pipeline Cinematográfico de 8 Camadas & Catálogos
- `EnvironmentRenderPipeline` + `SceneLightContext` + **33+ estilos estruturais** (`lib/studio-2d/style-shader-2d.ts`), personagens 2D/2.5D, mundos procedurais e biblioteca de efeitos atômicos com sincronização sonora.

## 10. Infraestrutura Cloud Hybrid (CPU + GPU L4)
- **`render-worker` (CPU-only):** Node 20 + Playwright + FFmpeg (`-14 LUFS`) conectado ao `/stage-render`.
- **`ai-gpu-worker` (NVIDIA L4 24GB):** Scale-to-zero para tarefas de IA pesada, com roteamento multi-tenant (`gemini_platform`, `gemini_byok`, `self_hosted_oss`).

## 11. API Pública White-Label (`/api/v1/*` & `/api-docs`)
- Endpoints públicos protegidos por `requirePublicApiKey()` para geração de vídeos, voz, imagem, lipsync e faceswap, liberados no plano **SaaS Diamante**.

## 12. Planejamentos & Micro-VSLs Oficiais
- Planejamentos curados e gerados sob o Super ADM (`users/kNpdVBbIFINV1NxPQvXYHt6pA7A2/brands/video-turbo/plans/`) e vídeos renderizados em `public/videos/hero/` (`vsl-home.mp4`, `vsl-agencia.mp4`, `vsl-plataforma.mp4`, `vsl-pessoal.mp4`) com narração PT-BR, trilha, SFX e legendas dinâmicas.

## 13. Orquestração DAG v13 & Motor de Microjobs (11 Etapas)
- Cada produção segue um grafo direcionado (`MicrojobGraphState`) dividido em **11 etapas**: Inicialização, Narração TTS, Modelo Temporário, Checkpoint 1, Ativos de IA, Enriquecimento VFX, Validação, Render Cenas, Polish Cinema, Checkpoint 2 e Mix & Entrega MP4 (`-14 LUFS`), operando nos modos **Automático** ou **Manual** com artefatos versionados e seleção oficial (`★ OFICIAL`).

## 14. Universo 3D Interativo (Fluxo · Base 3D · Virtual)
- O acompanhamento de trabalhos possui visão panorâmica (**Base 3D**) e exploração em 1ª pessoa estilo jogo (**Virtual**, WASD + colisão em portas), espelhando o grafo neural em um hangar industrial com **Super Núcleo Octogonal** (3 telões HD, painel com botão vermelho e Arsenal).
- **Robôs Articulados & Coreografias:** 3 níveis hierárquicos (`Sub-Agente`, `Agente de Etapa` e `Orquestrador Supremo`) com rosto OLED expressivo, **Purga Laser** (remoção 1-por-1) e **Manopla do Arquiteto** (raio cósmico e pilares holográficos para materialização de novos sub-containers e reorganização suave).

## 15. Admin Manager Studio (`/admin`)
- Painel administrativo estilo Firebase com **8 grupos expansíveis**: **Artefatos Digitais** (Modelos, Efeitos, Ambientes, Personagens, Objetos, Temas & Estilos, Textos Animados), Produção de Vídeos, Mídia & Storage (`Storage | Biblioteca` com marca padrão `video-turbo`), IA & Prompts (Prompt Studio), API & Integrações, Financeiro & Contas e Governança & Sistema.

## 16. Governança de IA, BYOK & Telemetria Unificada
- Roteamento multi-tenant (`lib/server/ai-provider-router.ts`) entre `gemini_platform` (ADM), `gemini_byok` (chave própria do usuário em `/settings`) e `self_hosted_oss` (GPU na nuvem), com registro unificado de tokens LLM e segundos de GPU em `lib/ai-telemetry/logger.ts`.

## 17. Prompt Studio Universal & Transparência de Prompts Exatos
- Todos os templates de IA vivem centralizados no **Prompt Studio** (`/admin/prompts`), sincronizados em tempo real entre servidor e interface.
- O painel de inspeção exibe o **Prompt Exato (IA)** tanto no nível de trabalho (com múltiplos containers quando há subagentes com prompts distintos) quanto no nível de subtrabalho.
- **Separação de Catálogos Sonoros:** Na Etapa 3, o prompt de criação sonora recebe apenas o catálogo de trilhas (BGM), mantendo os efeitos sonoros (SFX) desacoplados para uso dedicado nas etapas em que são realmente necessários.

## 18. Especialistas Dedicados & Isolamento de Motores (Etapas 5 e 6)
- **Etapa 5 (Ativos Nobres):** O nó pai analisa o roteiro, planeja tipos e quantidades sob demanda (sem trava artificial) e decide semanticamente o que reutilizar vs. gerar novo, direcionando cada subagente ao seu motor exclusivo: **Container 1 (LLM)** para planejamento e ativos procedurais 2D/2.5D (`environment`, `character`, `object`), **Container 2 (GPU Imagem)** com `sdxl-turbo` (e fallback automático caso `flux-1-schnell` falhe) e **Container 3 (GPU Vídeo)** para geração de vídeo (`LTX/Wan`, controlado por Feature Flag no ADM).
- **Etapa 6 (Enriquecimento por Cena em 3 Níveis):** Arquitetura hierárquica **Avô (`step_6_enrich`, Código 0ms)** → **Pai da Cena (`step_6_enrich_scene`, LLM Diretor)** → **Filhos Especialistas (`step_6_specialist`)** travados por tipo de ativo, rodando em fila sequencial para proteção da GPU.

## 19. Curadoria da Biblioteca da Marca (Favoritos & Essenciais) & Contextualização Narrativa
- **Regra Estrita de Biblioteca:** Em todos os pontos de envio de ativos/mídias da marca à IA (BGM da Etapa 3, planejamento e reuso da Etapa 5 e enriquecimento da Etapa 6), a Vídeo Turbo envia **exclusivamente** itens marcados pelo usuário como **Favorito** ou **Essencial**, declarando essa regra nos prompts e bloqueando contaminação por arquivos temporários ou de teste.
- **Ancoragem na Narração Real:** Cada imagem ou vídeo planejado nas Etapas 5 e 6 é contextualizado diretamente no texto falado naquela cena (`narrationText`, `startSec`, `durationSec`) e estilizado com a **descrição conceitual completa do estilo visual** (em vez de rótulos genéricos isolados).

## 20. Mapeamento de Variáveis Visuais (`visualSlots`) & Auditoria de Mídia
- Os **64 efeitos** do catálogo em nuvem possuem `visualSlots[]` tipados (`role`, `acceptedTypes`, `frameWidth × frameHeight`, `aspectRatio`, `orientation` e `requiresTransparency`).
- O acervo visual da marca passa por auditoria dimensional (`width × height`, proporção e filtro anti-thumbnail) para garantir encaixe exato nos slots de cada cena sem cortes errados nem reuso fora de contexto.

## 21. Execução Contínua, Reversão de Status & Prévias Fiéis no Grafo
- **Fluxo Automático Fora de Checkpoints:** Apenas **Checkpoints** (Etapas 4 e 10) ou o comando **Pausar Fluxo** interrompem a esteira; executar um nó pai drena automaticamente seus subtrabalhos em sequência no servidor, enquanto executar um subtrabalho roda apenas aquele item.
- **Consistência de Estado:** Nós pais permanecem em `running` até todos os filhos terminarem; erros interrompem a fila e propagam falha ao pai; excluir um artefato ou subtrabalho reverte automaticamente o status de concluído.
- **Prévias Reais & Layout Blueprint:** Runtimes 2D nativos (`ProceduralWorldRuntime`, `ProceduralCharacterRuntime`, `ProceduralObjectRuntime`), badges de origem (`Gerado Novo`, `Reutilizado`, `Cache`), modal em tela cheia, cronômetro ao vivo nos cards e layout radial sem sobreposição sobre malha quadriculada fina.

## 22. Controles Parametrizáveis de Produção no Orquestrador
- Os cards de parâmetros nas Etapas 5 e 6 padronizam as decisões antes da execução com seletores inteligentes: **Estratégia de Quantidade**, **Origem dos Ativos** (`Automático`, `Priorizar Biblioteca`, `Usar Apenas Biblioteca`, `Usar Apenas Geração`), **Cor de Entrada** (`Cor da Marca`, `Cor do Estilo`, `Neutra/Sugerida`, na Etapa 5) e **Preferência Visual** multiseleção (`Automático`, `Imagem`, `Vídeo`, `Objeto`).

## 23. Qualidade Sonora Broadcast & Controle de Ciclo de Vida de SFX
- Motor de prévia e mixagem com encerramento limpo de efeitos sonoros ao fim de sua duração (evitando loops infinitos ou sobreposição de trilhas), **Auto-Ducking** em tempo real entre Narração, BGM e SFX e normalização final de entrega em **`-14 LUFS`**.

## 24. Direção de Arte Cinematográfica & Copywriting de Retenção
- Pipeline criativo guiado por estrutura narrativa de alta retenção (**Gancho → Tensão → Prova Visual → Clímax → CTA**), texto humanizado livre de clichês robóticos, validação de tempo de leitura (`readcheck`) e acabamento visual de estúdio com iluminação coerente, profundidade óptica e zero sobrecarga em tela.

## 25. API Cloud de LLMs Open-Source & Workers Especializados (`workers/`)
- **Arquitetura Multi-Worker em Cloud Run (`us-central1`):** Separação estrita entre CPU e GPU com 4 serviços dedicados: `render-worker` (CPU-only: Playwright + FFmpeg), `ai-gpu-worker` (NVIDIA L4 24GB · inferência real com `torch` + `diffusers`), `ai-llm-worker` (serviço dedicado de LLMs open-source compatível com OpenAI API — `qwen3-coder`, `qwen3-14b`, `deepseek-v4`, `llama-3.1-8b-instruct`, `mistral-nemo-12b`) e `ai-media-worker` (processamento de mídia).
- **Gestão Inteligente de VRAM & Cache GCS:** O `GpuVramManager` serializa chamadas via `_GPU_LOCK`, aplica *eviction* LRU respeitando o orçamento de `21.5 GB` na L4 e monta o bucket `gs://videoturbobr-ai-models` em `/models-cache` (`HF_HOME`), com travas `ALLOW_UNAPPROVED_MODEL_DOWNLOADS` e `STRICT_MODEL_ALLOWLIST` para impedir downloads inesperados em runtime e manter custo R$ 0 ocioso (*Scale-to-Zero*).

## 26. Endpoints da API Pública White-Label (`/api/v1/*`) & Portal `/api-docs`
- **6 Rotas Públicas Autenticadas (`requirePublicApiKey()`):** `POST /api/v1/videos/generate`, `GET /api/v1/videos/[jobId]`, `POST /api/v1/media/image`, `POST /api/v1/media/voice`, `POST /api/v1/media/lipsync` e `POST /api/v1/media/faceswap`, todas integradas ao salvamento automático no Firebase Storage (`saveGeneratedMediaToStorage`) e telemetria de custos (`recordAiUsage`).
- **Documentação Pública Profissional (`/api-docs`):** Portal aberto sem login com sidebar fixa, alternador Claro/Escuro, **Guia Rápido** (linguagem acessível) e **Referência Técnica** (parâmetros, autenticação e exemplos), mantendo arquitetura **100% White-Label** sem expor nomes de modelos open-source internos.

## 27. Central de Diagnóstico Cloud (`/admin/cloud`) & Guardrails de Custo
- **Módulo de Diagnóstico Multi-Página:** Central `/admin/cloud`, `/admin/cloud/workers` (sondas de latência e status de hibernação CPU/GPU), `/admin/cloud/costs` (ranking de custo 24h em R$ e segundos acumulados de GPU L4) e `/admin/cache` (inspeção do bucket GCS), alimentados pela API `/api/admin/cloud-diagnostics`.
- **Visibilidade no Dashboard Principal (`/admin`):** Card executivo no topo exibindo Saúde Cloud %, Custo IA & GPU (24h), Uso GPU L4 (24h) e Taxa de Erro (24h) em tempo real.

## 28. Planejamento Unificado, Logs Ao Vivo & Assistente IA Contextual
- **Payload Único no Frontend (`lib/studio/plan-generation-client.ts`):** `buildUnifiedPlanGeneratePayload` unifica `/create`, `NewPlanAiDrawer` e `PlanningWorkspaceView`, garantindo duração exata (`15s` a `300s`), cadência de cenas e contagem contínua de palavras (`2.3–2.7 palavras/seg`) em qualquer ponto de entrada.
- **Logs em Tempo Real no Editor (`/create`):** Durante a geração do planejamento ou trabalho, a coluna central exibe o stream ao vivo de `generationLogs` do Firestore (`onSnapshot`) lote a lote enquanto bloqueia cliques no Resumo do Plano.
- **Assistente IA Contextual (`NewPlanAiDrawer`):** O modo de interação é decidido automaticamente pelo sistema, exibindo explicitamente o **Tipo de Trabalho** e filtrando apenas motores/modelos compatíveis ao lado do botão de ação.

## 29. Cirurgia IA Granular, Escudo Humano & Múltiplas Variantes MP4
- **Edição Peça-por-Peça (`/api/studio/editor/granular-ai`):** No Super Editor v13.0, qualquer clipe (fala TTS, imagem 2.5D, vídeo IA, Lip-Sync, Face Swap, código GSAP, SFX ou headline) pode ser regenerado isoladamente sem refazer o vídeo inteiro.
- **Escudo Humano (`userLocked: true`) & Variantes Sob Comando:** Clipes editados manualmente nunca são sobrescritos por atualizações automáticas do Job Cloud (`mergeCloudJobIntoTimeline`). O MP4 só é renderizado quando o usuário clica em **Exportar MP4**, permitindo gerar múltiplas variantes (`exportVariants[]`) a partir de um único trabalho.

## 30. Gestão de Mídia em Massa (`/admin/media` & `/media`)
- **Multi-Checagem & Exclusão em Lote:** Tanto o **Admin** (`Storage | Biblioteca` com marca padrão `video-turbo`) quanto o **Usuário** (`MediaFilesVaultPanel`) contam com checkboxes individuais por card, `Selecionar todos / Desmarcar todos` e exclusão em massa paralela no Firebase Storage e Firestore.
