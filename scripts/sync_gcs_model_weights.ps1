# Pré-aquecimento e sincronização de pesos dos modelos aprovados no bucket GCS (us-central1)
param(
  [string]$Bucket = "videoturbobr-ai-models",
  [string]$Region = "us-central1",
  [ValidateSet("all", "llm", "image", "tts", "loras")][string]$Only = "all",
  [switch]$DryRun
)

$ErrorActionPreference = "Stop"

$targets = @(
  @{ Key = "llm"; Source = "Qwen/Qwen2.5-7B-Instruct-AWQ"; Dest = "gs://$Bucket/llm/qwen2.5-7b-instruct-awq/" },
  @{ Key = "image"; Source = "stabilityai/sdxl-turbo (somente fp16 safetensors)"; Dest = "gs://$Bucket/image/sdxl-turbo/" },
  @{ Key = "tts"; Source = "Coqui XTTS-v2 (tts_models/multilingual/multi-dataset/xtts_v2)"; Dest = "gs://$Bucket/tts/xtts-v2/" },
  @{ Key = "loras"; Source = "Placeholder para adaptadores LoRA (Etapa 7)"; Dest = "gs://$Bucket/loras/" }
)

if ($DryRun) {
  Write-Host "=== DRY-RUN: Plano de Sincronização GCS ($Region) ===" -ForegroundColor Cyan
  foreach ($t in $targets) {
    if ($Only -eq "all" -or $Only -eq $t.Key) {
      Write-Host ("  [{0}] {1} -> {2}" -f $t.Key, $t.Source, $t.Dest)
    }
  }
  Write-Host "SYNC_GCS_WEIGHTS_DRY_RUN_OK" -ForegroundColor Green
  exit 0
}

Write-Host "Verificando bucket gs://$Bucket..." -ForegroundColor Cyan
gcloud storage buckets describe "gs://$Bucket" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  gcloud storage buckets create "gs://$Bucket" --location=$Region
  if ($LASTEXITCODE -ne 0) {
    Write-Error "Falha ao criar bucket gs://$Bucket."
    exit $LASTEXITCODE
  }
}

$pyCmd = Get-Command python3 -ErrorAction SilentlyContinue
if (-not $pyCmd) { $pyCmd = Get-Command python -ErrorAction SilentlyContinue }
if (-not $pyCmd) {
  Write-Error "Python não encontrado localmente. Execute 'python3 scripts/sync_gcs_model_weights.py --bucket $Bucket --only $Only' via Cloud Shell ou Cloud Build."
  exit 1
}

& $pyCmd.Source (Join-Path $PSScriptRoot "sync_gcs_model_weights.py") --bucket $Bucket --only $Only
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
