# Deploy dos 2 Workers no Google Cloud Run (Plano B/C)
# Pré-requisito: gcloud auth login; gcloud config set project videoturbobr

$REGION = "us-central1"
$MODELS_BUCKET = "videoturbobr-ai-models"
$SECRET = if ($env:WORKER_SHARED_SECRET) { $env:WORKER_SHARED_SECRET } else { "vt_wrk_43b601a4d7d2fe8b4893ccc0e4a882f6" }
$HF_TOKEN = if ($env:HF_TOKEN) { $env:HF_TOKEN } else { "" }

Write-Host "0/2 Verificando bucket de cache de modelos ($MODELS_BUCKET)..." -ForegroundColor Cyan
gcloud storage buckets describe "gs://$MODELS_BUCKET" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  gcloud storage buckets create "gs://$MODELS_BUCKET" --location=$REGION
}

Write-Host "1/2 Deploying render-worker (CPU-only: Node 20 + Playwright + FFmpeg)..." -ForegroundColor Cyan
gcloud run deploy render-worker `
  --source ./workers/render-worker `
  --region $REGION `
  --cpu 4 `
  --memory 4Gi `
  --allow-unauthenticated `
  --set-env-vars "WORKER_SHARED_SECRET=$SECRET"

Write-Host "2/2 Deploying ai-gpu-worker (NVIDIA L4 24GB · Scale-to-Zero · GCS FUSE /models-cache)..." -ForegroundColor Cyan
$GPU_ENV = "WORKER_SHARED_SECRET=$SECRET,HF_HOME=/models-cache"
if ($HF_TOKEN) { $GPU_ENV = "$GPU_ENV,HF_TOKEN=$HF_TOKEN" }

gcloud run deploy ai-gpu-worker `
  --source ./workers/ai-gpu-worker `
  --region $REGION `
  --cpu 8 `
  --memory 32Gi `
  --gpu 1 `
  --gpu-type nvidia-l4 `
  --no-gpu-zonal-redundancy `
  --no-cpu-throttling `
  --min-instances 0 `
  --max-instances 2 `
  --add-volume "name=models-cache,type=cloud-storage,bucket=$MODELS_BUCKET" `
  --add-volume-mount "volume=models-cache,mount-path=/models-cache" `
  --allow-unauthenticated `
  --set-env-vars $GPU_ENV

Write-Host "`nConcluído! Copie as 2 URLs acima para o .env.local:" -ForegroundColor Green
Write-Host "RENDER_WORKER_URL=https://render-worker-..."
Write-Host "AI_GPU_WORKER_URL=https://ai-gpu-worker-..."
Write-Host "WORKER_SHARED_SECRET=$SECRET"
