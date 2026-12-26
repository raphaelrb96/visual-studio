# Pipeline de Fine-Tuning QLoRA + Multi-LoRA (Visual Studio v13.0)

Fluxo ponta a ponta para especializar o `Qwen 2.5 7B Instruct` nos schemas e Copywriting PT-BR do Visual Studio, rodando na mesma NVIDIA L4 do `ai-llm-worker` com **$0 de custo adicional de GPU**.

---

## 1. Coleta Contínua (Automática em Produção)
A coleção `ai_training_samples` no Firestore captura automaticamente (sem PII/segredos):
- Planos gerados por Gemini (`gemini_distillation`, score `0.85`)
- Trabalhos aprovados no checkpoint (`human_approved`, score `0.95`)
- Projetos exportados em MP4 no Super Editor (`human_exported`, score `1.0`)

## 2. Curadoria & Exportação JSONL
```powershell
node scripts/export_finetune_dataset.js --min-score 0.85 --val-ratio 0.1 --out-dir training/datasets
```
Gera `training/datasets/train.jsonl`, `val.jsonl` e `dataset_stats.json` (validando schema, ausência de PII e zero repetição consecutiva de efeitos).

## 3. Baseline na Eval Suite
```powershell
node scripts/eval_llm_quality.js --url $env:OSS_LLM_BASE_URL --secret $env:WORKER_SHARED_SECRET --model qwen2.5-7b-instruct
```

## 4. Treino QLoRA 4-bit (~$2 a $10 em 1x L4/A100)
```bash
pip install -r training/requirements.txt
python3 training/train_qlora_qwen.py \
  --train-file training/datasets/train.jsonl \
  --val-file training/datasets/val.jsonl \
  --output-dir training/outputs/vt-planner-v1 \
  --gcs-upload-uri gs://videoturbobr-ai-models/loras/vt-planner-v1/
```

## 5. Deploy Multi-LoRA & Rollout Canary (10% → 50% → 100%)
1. Subir o `ai-llm-worker` com Multi-LoRA habilitado:
   ```powershell
   .\scripts\deploy_cloud_workers.ps1 -Only llm -EnableLora
   ```
2. Validar o adaptador na Eval Suite:
   ```powershell
   node scripts/eval_llm_quality.js --url $env:OSS_LLM_BASE_URL --secret $env:WORKER_SHARED_SECRET --model vt-planner-v1
   ```
3. Ativar Canary gradualmente via Feature Flags (`PATCH /api/admin/flags`):
   - `enableOssLoraRollout: true`
   - `ossLoraRolloutPct: 10` → `50` → `100`
   - `ossLoraModelName: "vt-planner-v1"`
