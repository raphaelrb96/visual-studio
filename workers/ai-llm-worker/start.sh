#!/usr/bin/env bash
set -euo pipefail

export PYTHONPATH="/app:${PYTHONPATH:-}"
export VLLM_CACHE_ROOT="/tmp/vllm-cache"
mkdir -p /tmp/vllm-cache

MODEL_SOURCE="${LLM_MODEL:-Qwen/Qwen2.5-7B-Instruct-AWQ}"
if [ -n "${MODEL_LOCAL_PATH:-}" ] && [ -d "${MODEL_LOCAL_PATH}" ] && [ -f "${MODEL_LOCAL_PATH}/config.json" ]; then
  MODEL_SOURCE="${MODEL_LOCAL_PATH}"
  export HF_HUB_OFFLINE=1
  export TRANSFORMERS_OFFLINE=1
  if [ "${PRELOAD_TO_TMPFS:-false}" = "true" ]; then
    echo "[ai-llm-worker] Preloading local weights into /tmp/vllm-model..."
    rm -rf /tmp/vllm-model
    cp -r "${MODEL_LOCAL_PATH}" /tmp/vllm-model
    MODEL_SOURCE="/tmp/vllm-model"
  fi
else
  export HF_HOME="/tmp/hf-cache"
  mkdir -p /tmp/hf-cache
fi

printf '{"severity":"INFO","event":"worker_startup","worker":"ai-llm-worker","service":"%s","revision":"%s","model":"%s","quantization":"%s","prefixCache":%s,"lora":%s,"message":"[ai-llm-worker] Iniciando vLLM (%s) quant=%s prefix_cache=%s lora=%s"}\n' \
  "${K_SERVICE:-ai-llm-worker}" \
  "${K_REVISION:-local}" \
  "${MODEL_SOURCE}" \
  "${QUANTIZATION:-none}" \
  "${ENABLE_PREFIX_CACHING:-true}" \
  "${ENABLE_LORA:-false}" \
  "${MODEL_SOURCE}" \
  "${QUANTIZATION:-none}" \
  "${ENABLE_PREFIX_CACHING:-true}" \
  "${ENABLE_LORA:-false}"

ARGS=(
  --model "$MODEL_SOURCE"
  --host "0.0.0.0"
  --port "${PORT:-8080}"
  --served-model-name "${SERVED_MODEL_NAME:-qwen2.5-7b-instruct}" "qwen3-coder" "qwen3-14b" "deepseek-v4"
  --max-model-len "${MAX_MODEL_LEN:-8192}"
  --gpu-memory-utilization "${GPU_MEMORY_UTILIZATION:-0.90}"
  --max-num-seqs "${MAX_NUM_SEQS:-16}"
  --guided-decoding-backend "${GUIDED_DECODING_BACKEND:-xgrammar}"
  --middleware vt_logging_middleware.StructuredJobLogMiddleware
  --dtype auto
)

if [ -n "${QUANTIZATION:-}" ] && [ "${QUANTIZATION}" != "none" ]; then
  ARGS+=(--quantization "${QUANTIZATION}")
fi

if [ -n "${LOAD_FORMAT:-}" ] && [ "${LOAD_FORMAT}" != "auto" ]; then
  ARGS+=(--load-format "${LOAD_FORMAT}")
fi

if [ "${ENABLE_PREFIX_CACHING:-true}" = "true" ]; then
  ARGS+=(--enable-prefix-caching)
fi

# Pula captura lenta de CUDA graphs no startup para reduzir cold start no Cloud Run
if [ "${ENFORCE_EAGER:-true}" = "true" ]; then
  ARGS+=(--enforce-eager)
fi

# Autentica via variável de ambiente VLLM_API_KEY (evita expor o segredo em args: Namespace nos logs)
if [ -n "${WORKER_SHARED_SECRET:-}" ]; then
  export VLLM_API_KEY="${WORKER_SHARED_SECRET}"
fi

if [ "${ENABLE_LORA:-false}" = "true" ]; then
  ARGS+=(--enable-lora --max-lora-rank "${MAX_LORA_RANK:-32}")
  if [ -n "${LORA_MODULES:-}" ]; then
    # shellcheck disable=SC2206
    LORA_ARR=(${LORA_MODULES})
    ARGS+=(--lora-modules "${LORA_ARR[@]}")
  fi
fi

exec python3 -m vllm.entrypoints.openai.api_server "${ARGS[@]}"
