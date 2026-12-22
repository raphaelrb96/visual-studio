# Deploy dos 2 Workers no Google Cloud Run (Plano B/C)
# Pré-requisito: gcloud auth login; gcloud config set project videoturbobr

$REGION = "us-central1"
$SECRET = if ($env:WORKER_SHARED_SECRET) { $env:WORKER_SHARED_SECRET } else { "vt_wrk_43b601a4d7d2fe8b4893ccc0e4a882f6" }

Write-Host "1/2 Deploying render-worker (CPU-only: Node 20 + Playwright + FFmpeg)..." -ForegroundColor Cyan
gcloud run deploy render-worker `
  --source ./workers/render-worker `
  --region $REGION `
  --cpu 4 `
  --memory 4Gi `
  --allow-unauthenticated `
  --set-env-vars "WORKER_SHARED_SECRET=$SECRET"

Write-Host "2/2 Deploying ai-gpu-worker (NVIDIA L4 24GB · Scale-to-Zero)..." -ForegroundColor Cyan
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
  --allow-unauthenticated `
  --set-env-vars "WORKER_SHARED_SECRET=$SECRET"

Write-Host "`nConcluído! Copie as 2 URLs acima para o .env.local:" -ForegroundColor Green
Write-Host "RENDER_WORKER_URL=https://render-worker-..."
Write-Host "AI_GPU_WORKER_URL=https://ai-gpu-worker-..."
Write-Host "WORKER_SHARED_SECRET=$SECRET"
