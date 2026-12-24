# ai-gpu-worker (Cloud Run GPU NVIDIA L4 24GB · Scale-to-Zero · Real Inference)
FROM nvidia/cuda:12.1.1-runtime-ubuntu22.04

RUN apt-get update && apt-get install -y python3 python3-pip ffmpeg && rm -rf /var/lib/apt/lists/*
RUN pip3 install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cu121 \
    torch torchvision torchaudio \
    fastapi uvicorn pydantic pillow \
    diffusers transformers accelerate safetensors sentencepiece \
    soundfile scipy imageio imageio-ffmpeg

WORKDIR /app
ENV LOCAL_MODEL_CACHE=/app/hf-cache
RUN python3 -c "from transformers import AutoTokenizer, AutoModelForCausalLM, VitsModel; AutoTokenizer.from_pretrained('Qwen/Qwen2.5-Coder-1.5B-Instruct', cache_dir='/app/hf-cache'); AutoModelForCausalLM.from_pretrained('Qwen/Qwen2.5-Coder-1.5B-Instruct', cache_dir='/app/hf-cache'); AutoTokenizer.from_pretrained('facebook/mms-tts-por', cache_dir='/app/hf-cache'); VitsModel.from_pretrained('facebook/mms-tts-por', cache_dir='/app/hf-cache')"
COPY main.py ./main.py

ENV PORT=8080
EXPOSE 8080

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
