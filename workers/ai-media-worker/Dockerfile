# ai-media-worker (Cloud Run GPU NVIDIA L4 24GB · Scale-to-Zero · Image + Voice Clone + Video)
# Sem pré-download de LLM na imagem (~5-6 GB em vez de ~18 GB para cold start muito mais rápido).
FROM nvidia/cuda:12.1.1-runtime-ubuntu22.04

RUN apt-get update && apt-get install -y python3 python3-pip ffmpeg git && rm -rf /var/lib/apt/lists/*
RUN pip3 install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cu121 \
    torch torchvision torchaudio \
    fastapi uvicorn pydantic pillow \
    diffusers transformers accelerate safetensors sentencepiece \
    soundfile scipy imageio imageio-ffmpeg \
    "coqui-tts[codec]"

WORKDIR /app
COPY main.py ./main.py

ENV PORT=8080 \
    HF_HOME=/models-cache \
    TTS_HOME=/models-cache/tts \
    COQUI_TOS_AGREED=1 \
    VRAM_BUDGET_GB=21.5 \
    ALLOW_UNAPPROVED_MODEL_DOWNLOADS=false \
    APPROVED_IMAGE_REPOS=Lykon/dreamshaper-xl-v2-turbo,SG161222/RealVisXL_V5.0_Lightning,stabilityai/sdxl-turbo

EXPOSE 8080

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
