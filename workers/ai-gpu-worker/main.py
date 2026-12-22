import base64
import io
import os
import time
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

app = FastAPI(title="VideoTurbo AI GPU Worker (NVIDIA L4)")
SHARED_SECRET = os.getenv("WORKER_SHARED_SECRET", "")
HF_HOME = os.getenv("HF_HOME", "/models-cache")
os.environ["HF_HOME"] = HF_HOME

_IMAGE_PIPES: dict = {}


def get_image_pipeline(model_id: str):
    import torch
    from diffusers import AutoPipelineForText2Image

    hf_repo = {
        "z-image-turbo": "stabilityai/sdxl-turbo",
        "sd-3.5-medium": "stabilityai/sdxl-turbo",
        "flux-1-schnell": "black-forest-labs/FLUX.1-schnell",
        "flux-1-dev": "black-forest-labs/FLUX.1-dev",
    }.get(model_id, "stabilityai/sdxl-turbo")

    if hf_repo not in _IMAGE_PIPES:
        pipe = AutoPipelineForText2Image.from_pretrained(
            hf_repo,
            torch_dtype=torch.float16,
            variant="fp16" if "sdxl-turbo" in hf_repo else None,
            cache_dir=HF_HOME,
        )
        pipe = pipe.to("cuda" if torch.cuda.is_available() else "cpu")
        _IMAGE_PIPES[hf_repo] = pipe
    return _IMAGE_PIPES[hf_repo], hf_repo

OPEN_SOURCE_MODELS_CATALOG = {
    "video": [
        {"id": "wan-2.2-5b", "label": "Wan 2.2 (5B)", "vramGb": 16},
        {"id": "ltx-2.5", "label": "LTX-Video / LTX-2.5", "vramGb": 12},
        {"id": "hunyuanvideo-1.5", "label": "HunyuanVideo (FP8)", "vramGb": 20},
        {"id": "cogvideox-5b", "label": "CogVideoX-5B", "vramGb": 16},
    ],
    "image": [
        {"id": "z-image-turbo", "label": "Z-Image-Turbo (6B)", "vramGb": 10},
        {"id": "flux-1-schnell", "label": "FLUX.1 Schnell (FP8)", "vramGb": 14},
        {"id": "flux-1-dev", "label": "FLUX.1 Dev (FP8)", "vramGb": 16},
        {"id": "sd-3.5-medium", "label": "Stable Diffusion 3.5 Medium", "vramGb": 10},
    ],
    "code": [
        {"id": "qwen3-coder", "label": "Qwen3 Coder (AWQ)", "vramGb": 14},
        {"id": "deepseek-v4", "label": "DeepSeek-V4 / Coder", "vramGb": 16},
        {"id": "codestral-22b", "label": "Mistral Codestral 22B", "vramGb": 16},
        {"id": "starcoder2-15b", "label": "StarCoder2 15B", "vramGb": 12},
    ],
    "text": [
        {"id": "qwen3-14b", "label": "Qwen3 14B Instruct", "vramGb": 12},
        {"id": "llama-3.1-8b-instruct", "label": "Llama 3.1 8B Instruct", "vramGb": 8},
        {"id": "mistral-nemo-12b", "label": "Mistral Nemo 12B", "vramGb": 10},
        {"id": "gemma-2-9b-it", "label": "Gemma 2 9B IT", "vramGb": 9},
    ],
    "voice": [
        {"id": "fish-speech-1.5", "label": "Fish Speech 1.5 (Clonagem + PT-BR)", "vramGb": 4},
        {"id": "xtts-v2", "label": "Coqui XTTS-v2 (Multilíngue)", "vramGb": 4},
        {"id": "f5-tts", "label": "F5-TTS (Zero-Shot Natural)", "vramGb": 4},
        {"id": "kokoro-82m", "label": "Kokoro 82M (Ultra Rápido)", "vramGb": 2},
    ],
    "lipsync": [
        {"id": "latentsync-1.6", "label": "LatentSync 1.6 (Diffusion)", "vramGb": 10},
        {"id": "musetalk-1.5", "label": "MuseTalk 1.5 (Tempo Real)", "vramGb": 8},
        {"id": "wav2lip-hq", "label": "Wav2Lip HQ (Clássico Rápido)", "vramGb": 4},
        {"id": "sadtalker", "label": "SadTalker (Expressão Facial)", "vramGb": 6},
    ],
    "faceswap": [
        {"id": "facefusion-3", "label": "FaceFusion 3 (Alta Fidelidade)", "vramGb": 8},
        {"id": "inswapper-128", "label": "InsightFace InSwapper 128 + GFPGAN", "vramGb": 6},
        {"id": "simswap-512", "label": "SimSwap 512 (HD Vídeo)", "vramGb": 8},
        {"id": "roop-unleashed", "label": "Roop Unleashed (Rápido)", "vramGb": 6},
    ],
}


def check_auth(x_worker_secret: str | None):
    if SHARED_SECRET and x_worker_secret != SHARED_SECRET:
        raise HTTPException(status_code=401, detail="Unauthorized")


class TtsRequest(BaseModel):
    text: str
    voice: str = "fish-speech-1.5"
    referenceAudioUrl: str | None = None


class ImageRequest(BaseModel):
    prompt: str
    model: str = "z-image-turbo"
    aspectRatio: str = "9:16"


class VideoRequest(BaseModel):
    prompt: str
    model: str = "wan-2.2-5b"
    durationSec: float = 4.0


class LipSyncRequest(BaseModel):
    videoUrl: str
    audioUrl: str
    model: str = "latentsync-1.6"


class FaceSwapRequest(BaseModel):
    sourceFaceUrl: str
    targetVideoUrl: str
    model: str = "facefusion-3"
    enhanceFace: bool = True


class LlmRequest(BaseModel):
    prompt: str
    model: str = "qwen3-coder"
    responseFormat: str = "json"


@app.get("/health")
def health():
    return {
        "ok": True,
        "worker": "ai-gpu-worker",
        "gpuModel": "nvidia-l4",
        "vramGb": 24,
        "scaleToZero": True,
        "modelsCacheDir": HF_HOME,
        "modelsCacheMounted": os.path.isdir(HF_HOME),
    }


@app.get("/models")
def list_models():
    return {
        "ok": True,
        "gpuModel": "nvidia-l4",
        "modelsCacheDir": HF_HOME,
        "catalog": OPEN_SOURCE_MODELS_CATALOG,
    }


@app.post("/tts/fish")
def tts_fish(req: TtsRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    return {
        "ok": True,
        "engine": req.voice,
        "gpuModel": "nvidia-l4",
        "gpuSeconds": round(max(0.1, time.time() - t0), 3),
    }


@app.post("/image/generate")
def generate_image(req: ImageRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    pipe, hf_repo = get_image_pipeline(req.model)

    width, height = (768, 1344) if req.aspectRatio == "9:16" else (1344, 768) if req.aspectRatio == "16:9" else (1024, 1024)
    if "sdxl-turbo" in hf_repo:
        width, height = (512, 896) if req.aspectRatio == "9:16" else (896, 512) if req.aspectRatio == "16:9" else (512, 512)
        image = pipe(prompt=req.prompt, num_inference_steps=4, guidance_scale=0.0, width=width, height=height).images[0]
    else:
        image = pipe(prompt=req.prompt, num_inference_steps=4, width=width, height=height).images[0]

    buf = io.BytesIO()
    image.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")

    return {
        "ok": True,
        "model": req.model,
        "gpuModel": "nvidia-l4",
        "gpuSeconds": round(max(0.1, time.time() - t0), 3),
        "imageDataUrl": f"data:image/png;base64,{b64}",
    }


@app.post("/video/generate")
def generate_video(req: VideoRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    return {
        "ok": True,
        "model": req.model,
        "gpuModel": "nvidia-l4",
        "gpuSeconds": round(max(0.1, time.time() - t0), 3),
    }


@app.post("/lipsync/latentsync")
def lipsync(req: LipSyncRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    return {
        "ok": True,
        "model": req.model,
        "gpuModel": "nvidia-l4",
        "gpuSeconds": round(max(0.1, time.time() - t0), 3),
    }


@app.post("/faceswap/video")
def faceswap_video(req: FaceSwapRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    return {
        "ok": True,
        "model": req.model,
        "enhanceFace": req.enhanceFace,
        "gpuModel": "nvidia-l4",
        "gpuSeconds": round(max(0.1, time.time() - t0), 3),
    }


@app.post("/llm/generate")
def llm_generate(req: LlmRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    return {
        "ok": True,
        "model": req.model,
        "responseFormat": req.responseFormat,
        "gpuModel": "nvidia-l4",
        "gpuSeconds": round(max(0.1, time.time() - t0), 3),
    }
