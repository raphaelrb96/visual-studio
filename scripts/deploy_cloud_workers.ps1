# Deploy dos 3 Workers no Google Cloud Run (render-worker + ai-llm-worker + ai-media-worker)
# Pré-requisito: gcloud auth login; gcloud config set project videoturbobr

param(
  [string]$Region = "us-central1",
  [string]$ModelsBucket = "videoturbobr-ai-models",
  [string]$WorkerSecret = $env:WORKER_SHARED_SECRET,
  [string]$HfToken = $env:HF_TOKEN,
  [switch]$UseSecretManager,
  [string]$SecretName = "worker-shared-secret",
  [ValidateSet("all", "render", "llm", "media")][string]$Only = "all",
  [string]$LlmModel = "Qwen/Qwen2.5-7B-Instruct-AWQ",
  [string]$LlmQuantization = "awq_marlin",
  [string]$LlmLoadFormat = "auto",
  [int]$MaxGpuInstances = 1,
  [switch]$EnableLora,
  [string]$LoraModules = "vt-planner-v1=/models-cache/loras/vt-planner-v1"
)

$ErrorActionPreference = "Stop"

if (-not $UseSecretManager -and [string]::IsNullOrWhiteSpace($WorkerSecret)) {
  Write-Error "WORKER_SHARED_SECRET não definido. Defina `$env:WORKER_SHARED_SECRET ou passe -UseSecretManager."
  exit 1
}

Write-Host "0/3 Verificando bucket de cache de modelos ($ModelsBucket)..." -ForegroundColor Cyan
gcloud storage buckets describe "gs://$ModelsBucket" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  gcloud storage buckets create "gs://$ModelsBucket" --location=$Region
  if ($LASTEXITCODE -ne 0) {
    Write-Error "Falha ao criar bucket gs://$ModelsBucket."
    exit $LASTEXITCODE
  }
}

if ($Only -eq "all" -or $Only -eq "render") {
  Write-Host "1/3 Deploying render-worker (CPU-only: Node 20 + Playwright + FFmpeg)..." -ForegroundColor Cyan
  $renderArgs = @(
    "run", "deploy", "render-worker",
    "--source", "./workers/render-worker",
    "--region", $Region,
    "--cpu", "4",
    "--memory", "4Gi",
    "--no-cpu-throttling",
    "--concurrency", "4",
    "--timeout", "600",
    "--min-instances", "0",
    "--max-instances", "4",
    "--cpu-boost",
    "--allow-unauthenticated"
  )
  if ($UseSecretManager) {
    $renderArgs += @("--set-secrets", "WORKER_SHARED_SECRET=${SecretName}:latest")
  } else {
    $renderArgs += @("--set-env-vars", "WORKER_SHARED_SECRET=$WorkerSecret")
  }

  & gcloud @renderArgs
  if ($LASTEXITCODE -ne 0) {
    Write-Error "Falha no deploy do render-worker."
    exit $LASTEXITCODE
  }
}

if ($Only -eq "all" -or $Only -eq "llm") {
  Write-Host "2/3 Deploying ai-llm-worker (vLLM · NVIDIA L4 24GB · Concurrency 16 · GCS FUSE RO)..." -ForegroundColor Cyan
  $llmEnvVars = @(
    "HF_HOME=/models-cache",
    "LLM_MODEL=$LlmModel",
    "MODEL_LOCAL_PATH=/models-cache/llm/qwen2.5-7b-instruct-awq",
    "QUANTIZATION=$LlmQuantization",
    "LOAD_FORMAT=$LlmLoadFormat",
    "ENABLE_PREFIX_CACHING=true",
    "GUIDED_DECODING_BACKEND=xgrammar",
    "MAX_NUM_SEQS=16"
  )
  if ($EnableLora) {
    $llmEnvVars += "ENABLE_LORA=true"
    $llmEnvVars += "MAX_LORA_RANK=32"
    if (-not [string]::IsNullOrWhiteSpace($LoraModules)) {
      $llmEnvVars += "LORA_MODULES=$LoraModules"
    }
  }
  if (-not [string]::IsNullOrWhiteSpace($HfToken)) {
    $llmEnvVars += "HF_TOKEN=$HfToken"
  }
  if (-not $UseSecretManager) {
    $llmEnvVars += "WORKER_SHARED_SECRET=$WorkerSecret"
  }

  $llmArgs = @(
    "run", "deploy", "ai-llm-worker",
    "--source", "./workers/ai-llm-worker",
    "--region", $Region,
    "--execution-environment", "gen2",
    "--cpu", "8",
    "--memory", "32Gi",
    "--gpu", "1",
    "--gpu-type", "nvidia-l4",
    "--no-gpu-zonal-redundancy",
    "--no-cpu-throttling",
    "--concurrency", "16",
    "--timeout", "300",
    "--min-instances", "0",
    "--max-instances", "$MaxGpuInstances",
    "--cpu-boost",
    "--add-volume", "name=models-cache,type=cloud-storage,bucket=$ModelsBucket,readonly=true",
    "--add-volume-mount", "volume=models-cache,mount-path=/models-cache",
    "--allow-unauthenticated",
    "--set-env-vars", ($llmEnvVars -join ",")
  )
  if ($UseSecretManager) {
    $llmArgs += @("--set-secrets", "WORKER_SHARED_SECRET=${SecretName}:latest")
  }

  & gcloud @llmArgs
  if ($LASTEXITCODE -ne 0) {
    Write-Error "Falha no deploy do ai-llm-worker."
    exit $LASTEXITCODE
  }
}

if ($Only -eq "all" -or $Only -eq "media") {
  Write-Host "3/3 Deploying ai-media-worker (NVIDIA L4 24GB · Imagem/Voz/Vídeo · Concurrency 2)..." -ForegroundColor Cyan
  $mediaEnvVars = @(
    "HF_HOME=/models-cache",
    "TORCH_HOME=/models-cache",
    "TTS_HOME=/models-cache/tts",
    "COQUI_TTS_HOME=/models-cache/tts",
    "VRAM_BUDGET_GB=21.5",
    "ALLOW_UNAPPROVED_MODEL_DOWNLOADS=false",
    "STRICT_MODEL_ALLOWLIST=false",
    "APPROVED_IMAGE_REPOS=stabilityai/sdxl-turbo"
  )
  if (-not [string]::IsNullOrWhiteSpace($HfToken)) {
    $mediaEnvVars += "HF_TOKEN=$HfToken"
  }
  if (-not $UseSecretManager) {
    $mediaEnvVars += "WORKER_SHARED_SECRET=$WorkerSecret"
  }

  $mediaArgs = @(
    "run", "deploy", "ai-media-worker",
    "--source", "./workers/ai-media-worker",
    "--region", $Region,
    "--execution-environment", "gen2",
    "--cpu", "8",
    "--memory", "32Gi",
    "--gpu", "1",
    "--gpu-type", "nvidia-l4",
    "--no-gpu-zonal-redundancy",
    "--no-cpu-throttling",
    "--concurrency", "2",
    "--timeout", "300",
    "--min-instances", "0",
    "--max-instances", "$MaxGpuInstances",
    "--cpu-boost",
    "--add-volume", "name=models-cache,type=cloud-storage,bucket=$ModelsBucket",
    "--add-volume-mount", "volume=models-cache,mount-path=/models-cache",
    "--allow-unauthenticated",
    "--set-env-vars", ($mediaEnvVars -join ",")
  )
  if ($UseSecretManager) {
    $mediaArgs += @("--set-secrets", "WORKER_SHARED_SECRET=${SecretName}:latest")
  }

  & gcloud @mediaArgs
  if ($LASTEXITCODE -ne 0) {
    Write-Error "Falha no deploy do ai-media-worker."
    exit $LASTEXITCODE
  }
}

Write-Host "`nConcluído! Configure as URLs no .env.local:" -ForegroundColor Green
Write-Host "RENDER_WORKER_URL=https://render-worker-..."
Write-Host "OSS_LLM_BASE_URL=https://ai-llm-worker-.../v1"
Write-Host "AI_MEDIA_WORKER_URL=https://ai-media-worker-..."
Write-Host "WORKER_SHARED_SECRET=<definido via env/Secret Manager>"
