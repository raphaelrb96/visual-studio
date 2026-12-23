# Documentação Oficial do Frontend (Usuário + ADM) — Integração Total com a API de IA & Grafo DAG

> **Documento Espelho (API)**: [PLAN_API_AI_ORCHESTRATION_SYNC.md](file:///c:/Users/Vaio/Projetos/visual-studio/docs/PLAN_API_AI_ORCHESTRATION_SYNC.md)
> **Objetivo**: mapear **todos os pontos de contato do Frontend (Usuário e ADM)** com a API interna de IA e o Orquestrador em Grafo (DAG), garantindo fluxo contínuo desde o **Planejamento** até o **MP4 final salvo no banco de dados**, além da geração avulsa de ativos na biblioteca.

---

## 1. Fluxo Ponta a Ponta (Planejamento → Grafo DAG → MP4 Final)

```mermaid
flowchart LR
    P["/planning · PlanningWorkspaceView"] -->|"POST /api/studio/plans/generate"| Ready["Plano Ready (Firestore)"]
    Ready -->|"Criar Trabalho + Iniciar Malha"| Job["/engine/[jobId] & /admin/engine/[jobId]"]
    Job -->|"JobNodeGraphCanvas -> POST /api/studio/microjobs/[stepCode]"| DAG["11 Subnúcleos + Subnodes por Cena"]
    DAG -->|"Checkpoint 1 & 2 (Aprovação Visual/Sonora)"| Mix["step_11_mix_deliver"]
    Mix -->|"MP4 + Thumbnail salvos"| Vid["/videos & /admin/videos"]
```

---

## 2. Mapa Completo de Pontos de Contato no Frontend

### 2.1. Planejamento (`/create` e `/planning`)
- **Componente**: [PlanningWorkspaceView.tsx](file:///c:/Users/Vaio/Projetos/visual-studio/components/studio/PlanningWorkspaceView.tsx)
- **Chamada 1 (Gerar / Refinar com IA)**: `POST /api/studio/plans/generate`
  - Envia ideia, anexos de referência (imagens/vídeos), marca ativa e `providerProfile`.
  - Recebe narrativa contínua + cenas estruturadas + sugestões `customOption` e exibe imediatamente no editor.
- **Chamada 2 (Iniciar Trabalho — Atualização Obrigatória)**:
  - **Remover**: chamada legada `POST /api/studio/jobs/run-cloud` (linha 363).
  - **Substituir por**: criação do job com `microjobGraph` inicial + redirecionamento para `/engine/[jobId]` (ou `/admin/engine/[jobId]`) iniciando automaticamente o primeiro microtrabalho (`POST /api/studio/microjobs/step_1_init`).

### 2.2. Execução & Acompanhamento do Trabalho (`/engine/[jobId]` e `/admin/engine/[jobId]`)
- **Componente Compartilhado**: [JobNodeGraphCanvas.tsx](file:///c:/Users/Vaio/Projetos/visual-studio/components/studio/JobNodeGraphCanvas.tsx) (já plugado em [app/(dashboard)/engine/[jobId]/page.tsx](file:///c:/Users/Vaio/Projetos/visual-studio/app/(dashboard)/engine/%5BjobId%5D/page.tsx) e reexportado no ADM).
- **Chamadas**: `POST /api/studio/microjobs/[stepCode]`
- **Evoluções de UX/UI Planejadas no Inspetor Lateral do Node**:
  1. **Node `step_2_tts`**: exibir player de áudio embutido com `previewData.audioUrl` e contagem de `wordTimings`.
  2. **Node `step_4_checkpoint_1`**: player da narração + trilha sonora + botão **"Aprovar Som e Continuar"**.
  3. **Node `step_6_enrich_scene:N`**: exibir textos finais, `engineMode` (`2d-vector | 3d-cinema | ai-video-realistic`), modelo usado e prévia da cena enriquecida.
  4. **Node `step_10_checkpoint_2`**: player de prévia final visual + auditiva + botão **"Aprovar Prévia Final"**.
  5. **Node `step_11_mix_deliver`**: exibir link direto para o `.mp4` final salvo em `/videos` (ou `/admin/videos`) com download e capa.
  6. **Modo ADM (`isAdmin={true}`)**: aba de debug com `input`, `output`, `tokensUsed`, `durationMs`, seletor de modelo open-source por node e botão **"Reexecutar só este Node"**.

### 2.3. Mapa de Fluxo no Dashboard (`/dashboard`)
- **Componente**: [Workflow3DMap.tsx](file:///c:/Users/Vaio/Projetos/visual-studio/components/studio/Workflow3DMap.tsx)
- **Atualização Obrigatória**: substituir a chamada legada `/api/studio/cloud-ai/step` (linha 409) pelo endpoint unificado `POST /api/studio/microjobs/[stepCode]`, mantendo a mesma fonte de verdade de prompts e telemetria.

### 2.4. Geração de Ativos Avulsos na Biblioteca (Fora de um Trabalho)
Cada página de biblioteca do Usuário (`/characters`, `/worlds`, `/objects`, `/effects`, `/animated-texts`, `/templates`) e seus editores no ADM (`/admin/catalog/*`) devem acionar a API correspondente usando o mesmo padrão de feedback (loading → preview ao vivo → salvar no Firestore):

| Tela (Usuário / ADM) | Ação do Usuário | Endpoint da API | Resultado na UI |
| :--- | :--- | :--- | :--- |
| `/characters` & `/admin/catalog/characters` | Gerar Personagem com IA | `POST /api/studio/procedural/generate` (`kind: 'character_create_edit'`) | Prévia 2D/3D imediata + salvo na marca (Usuário) ou global (ADM) |
| `/worlds` & `/admin/catalog/worlds` | Gerar Ambiente com IA | `POST /api/studio/procedural/generate` (`kind: 'world_create_edit'`) | Prévia no Pipeline 8 Camadas + salvo |
| `/objects` & `/admin/catalog/objects` | Gerar Objeto com IA | `POST /api/studio/procedural/generate` (`kind: 'object_create_edit'`) | Prévia 2D/2.5D + salvo |
| `/effects` & [ReferenceVideoExtractorModal.tsx](file:///c:/Users/Vaio/Projetos/visual-studio/components/studio/ReferenceVideoExtractorModal.tsx) | Extrair Efeito/Estilo de Vídeo | `POST /api/studio/effects/extract` | Salva Estilo + Efeitos atômicos no catálogo |
| `/video-editor` & `/editor` | Gerar Cena/Efeito Customizado | `POST /api/studio/generate-motion-code` | Injeta código HTML/CSS/Three.js+GSAP na cena |
| `/media` & Slot de Cena | Gerar Imagem/Mídia IA | `POST /api/studio/generate-ai-image` | Salva na biblioteca da marca e insere no slot |
| Editores ADM (`AdminAssetWorkbenchShell`) | Assistente IA de Edição | `POST /api/admin/catalog/ai-edit` | Atualiza asset ao vivo + registra `data_ledger` |

---

## 3. Checklist de Execução no Frontend (Ordem Sincronizada com a API)
1. **Trocar `/api/studio/jobs/run-cloud` em [PlanningWorkspaceView.tsx](file:///c:/Users/Vaio/Projetos/visual-studio/components/studio/PlanningWorkspaceView.tsx)** para iniciar o job no Grafo DAG (`/engine/[jobId]`).
2. **Trocar `/api/studio/cloud-ai/step` em [Workflow3DMap.tsx](file:///c:/Users/Vaio/Projetos/visual-studio/components/studio/Workflow3DMap.tsx)** para chamar `/api/studio/microjobs/[stepCode]`.
3. **Adicionar Prévias Parciais ao Vivo em [JobNodeGraphCanvas.tsx](file:///c:/Users/Vaio/Projetos/visual-studio/components/studio/JobNodeGraphCanvas.tsx)** (player de áudio no `step_2_tts`, prévia de cena no `step_6_enrich_scene`, prévia final no `step_10_checkpoint_2` e link do `.mp4` no `step_11_mix_deliver`).
4. **Garantir seletor de `providerProfile` (`self_hosted_oss` | `gemini_byok` | `gemini_platform`)** nos pontos de disparo de IA (Planejamento, Grafo DAG e Biblioteca).
