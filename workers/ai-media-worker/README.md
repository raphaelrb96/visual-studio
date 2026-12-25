# ai-media-worker (NVIDIA L4 24GB · Imagem, Voz Clonada & Vídeo)

Worker GPU dedicado exclusivamente a **mídia**, desacoplado do motor LLM (`ai-llm-worker`):
- **Imagem**: `stabilityai/sdxl-turbo` (FP16 · ~7.5 GB VRAM · ~2s)
- **Voz (Clonagem)**: `Coqui XTTS-v2` (~4.5 GB VRAM) — usado apenas quando há clonagem (`referenceAudioUrl`) ou perfil GPU explícito; síntese padrão usa Edge TTS na CPU (`$0` GPU).
- **Vídeo / Lip-Sync / FaceSwap**: protegidos por `APPROVED_VIDEO_REPOS` e eviction completa de VRAM antes de CLIs externos.
- **Imagem Docker enxuta**: sem pesos de Qwen embutidos, lendo preferencialmente de `/models-cache/{image,tts}` via GCS FUSE.

## Estrutura esperada no GCS (`/models-cache`)
- `/models-cache/image/sdxl-turbo/`
- `/models-cache/tts/xtts-v2/`

## Configuração Recomendada no Cloud Run GPU
- GPU: `1x nvidia-l4` (24 GB VRAM)
- CPU / RAM: `8 vCPU`, `32Gi`
- Concurrency: `--concurrency 2`
- Flags: `--no-gpu-zonal-redundancy --no-cpu-throttling --cpu-boost --min-instances 0 --max-instances 2`
