# ai-llm-worker (vLLM OpenAI-Compatible · NVIDIA L4 24GB)

Worker dedicado para inferência LLM de alta vazão e baixo custo usando **vLLM** com:
- **Quantização AWQ Marlin (`awq_marlin`) ou FP8**: reduz VRAM do `Qwen2.5-7B-Instruct` de ~14 GB para ~5.5–8 GB, liberando KV-Cache para alta concorrência.
- **Continuous Batching (`--max-num-seqs 16`)**: atende até 16 streams simultâneos na mesma L4.
- **Automatic Prefix Caching (`--enable-prefix-caching`)**: reaproveita prefill de prompts de sistema/catálogo entre lotes.
- **Structured Outputs (`--guided-decoding-backend xgrammar`)**: garante JSON 100% aderente ao `response_format.json_schema`.
- **Multi-LoRA pronto (`ENABLE_LORA=true`)**: para acoplar adaptadores fine-tuned (Etapa 7) sem custo adicional de GPU.

## Variáveis de Ambiente Principais

| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `LLM_MODEL` | `Qwen/Qwen2.5-7B-Instruct-AWQ` | Repositório HuggingFace do modelo |
| `MODEL_LOCAL_PATH` | *(vazio)* | Caminho local pré-montado (ex.: `/models-cache/llm/qwen2.5-7b-instruct-awq`) |
| `QUANTIZATION` | `awq_marlin` | `awq_marlin`, `fp8` ou `none` |
| `SERVED_MODEL_NAME` | `qwen2.5-7b-instruct` | Nome principal + aliases (`qwen3-coder`, `qwen3-14b`, `deepseek-v4`) |
| `MAX_MODEL_LEN` | `8192` | Janela de contexto máxima |
| `GPU_MEMORY_UTILIZATION` | `0.90` | Fração da VRAM reservada para o vLLM |
| `MAX_NUM_SEQS` | `16` | Sequências concorrentes no batching contínuo |
| `ENABLE_PREFIX_CACHING` | `true` | Cache automático de prefixo |
| `WORKER_SHARED_SECRET` | *(obrigatório em prod)* | Token Bearer para proteger `/v1/*` (`/health` segue aberto para probes) |
| `ENABLE_LORA` | `false` | Habilita Multi-LoRA (`MAX_LORA_RANK=32`, `LORA_MODULES`) |

## Configuração Recomendada no Cloud Run GPU

- GPU: `1x nvidia-l4` (24 GB VRAM)
- CPU / RAM: `8 vCPU`, `32Gi`
- Concurrency: `--concurrency 16`
- Flags: `--no-gpu-zonal-redundancy --no-cpu-throttling --cpu-boost --min-instances 0 --max-instances 2`
- Volume GCS FUSE: `/models-cache` montado em `gs://videoturbobr-ai-models`
