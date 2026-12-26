# FinOps GPU Runbook — Visual Studio v13.0 (Cloud Run CPU + NVIDIA L4)

Este runbook define como monitorar custos de IA/GPU em produção, configurar alertas automáticos de orçamento no Google Cloud e acionar proteções de margem em caso de pico de tráfego.

---

## 1. Mapa de Serviços & Custos (`us-central1`)

| Serviço | Tipo | Concorrência | Papel | Regra de Custo |
| :--- | :--- | :---: | :--- | :--- |
| `render-worker` | CPU-only (`4 vCPU / 4Gi`) | `4` | Playwright + FFmpeg `-14 LUFS` | Custo mínimo por render MP4 |
| `ai-llm-worker` | GPU `1x NVIDIA L4` (`vLLM AWQ/FP8`) | `16` | Planejamento, lotes de cenas, reescrita | Continuous batching + Prefix Caching reduz custo/req em 60%–75% |
| `ai-media-worker` | GPU `1x NVIDIA L4` (`SDXL-Turbo` + `XTTS-v2`) | `2` | Imagens WebP/PNG e clonagem de voz | Voz padrão usa Edge TTS na CPU (`$0` GPU); Signed URL elimina tráfego Base64 |

---

## 2. Observabilidade FinOps em Tempo Real

- **Telemetria agregada**: `GET /api/admin/ia/analytics?days=30` retorna `analytics.finops` com:
  - `totalGpuSeconds` vs `effectiveGpuSeconds` (amortizado por `concurrencyFactor`)
  - `byWorkerService` (`ai-llm-worker`, `ai-media-worker`) e `byWorkerStage`
  - `mediaCacheHitRatePct` (taxa de economia de GPU via `ai_media_cache`)
  - `prefixCacheHitRatePct` (taxa de economia de prefill via vLLM Prefix Caching)
  - `avgCostPerVideoUsd` / `avgCostPerVideoBrl`
- **Saúde e VRAM dos workers**: `GET /api/admin/health` monitora `ai-llm-worker`, `ai-media-worker` (com leitura viva de VRAM usada/budget) e `render-worker`.

---

## 3. Rate Limiting na API Pública (`/api/v1/*`)

Controlado em `lib/server/public-api-auth.ts`:
- `pro`: `API_V1_RPM_PRO` (padrão `30 req/min`)
- `enterprise`: `API_V1_RPM_ENTERPRISE` (padrão `120 req/min`)
- `internal`: `1000 req/min`
- Sobrescrita por chave no Firestore: campo `rateLimitPerMinute` no documento de `api_keys`.
- Ao exceder o limite, a API responde `HTTP 429` antes de acionar qualquer worker GPU.

---

## 4. Alertas de Orçamento no GCP (`gcloud billing budgets`)

Substitua `<BILLING_ACCOUNT_ID>` e `<PROJECT_ID>` antes de executar:

```powershell
gcloud billing budgets create `
  --billing-account="<BILLING_ACCOUNT_ID>" `
  --display-name="VideoTurbo GPU L4 Monthly Cap" `
  --budget-amount="300USD" `
  --filter-projects="projects/<PROJECT_ID>" `
  --threshold-rule="percent=0.5" `
  --threshold-rule="percent=0.8" `
  --threshold-rule="percent=1.0"
```

---

## 5. Procedimentos de Emergência (Kill-Switch de Custos)

1. **Desativar modelos pesados no Admin (`PATCH /api/admin/flags`)**:
   - `enableGenerativeVideoGpu: false` (bloqueia LTX-Video/Wan2.1)
   - `enableHeavyFluxImageGpu: false` (bloqueia FLUX)
2. **Zerar escalonamento de GPU no Cloud Run**:
   ```powershell
   gcloud run services update ai-media-worker --region us-central1 --max-instances 0
   gcloud run services update ai-llm-worker --region us-central1 --max-instances 0
   ```
3. **Reduzir teto da API v1 imediatamente**: ajustar `API_V1_RPM_PRO=10` nas env vars do servidor Next.js.
