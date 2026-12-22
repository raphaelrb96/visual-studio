import os
import time
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

app = FastAPI(title="VideoTurbo AI GPU Worker (NVIDIA L4)")
SHARED_SECRET = os.getenv("WORKER_SHARED_SECRET", "")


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


@app.get("/health")
def health():
    return {
        "ok": True,
        "worker": "ai-gpu-worker",
        "gpuModel": "nvidia-l4",
        "vramGb": 24,
        "scaleToZero": True,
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
    return {
        "ok": True,
        "model": req.model,
        "gpuModel": "nvidia-l4",
        "gpuSeconds": round(max(0.1, time.time() - t0), 3),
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
