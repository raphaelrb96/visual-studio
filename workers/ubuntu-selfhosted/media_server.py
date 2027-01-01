#!/usr/bin/env python3
"""
Video Turbo — Worker de Mídia Local Self-Hosted (Ubuntu Server Bare-Metal · :8082)

Substitui 100% o antigo `ai-media-worker` do Cloud Run GPU L4 rodando localmente no Dell
(i7-8565U + 15 GiB RAM + 477 GB NVMe) a custo R$ 0,00.

Rotas 100% compatíveis com o contrato do Visual Studio:
  - GET  /health
  - GET  /models
  - POST /image/generate      (diffusers CPU SD-Turbo / DreamShaper + rembg RGBA opcional)
  - POST /video/generate      (imagem base local + FFmpeg 2.5D Cinematic Motion 30fps MP4)
  - POST /tts/generate        (Piper TTS offline PT-BR + fallback edge-tts)
  - POST /tts/fish            (alias compatível)
  - POST /transcribe          (Faster-Whisper small int8 CPU com timestamps por palavra)
  - POST /lipsync/latentsync  (hook opcional LATENTSYNC_CMD)
  - POST /faceswap/video      (hook opcional FACEFUSION_CMD)

Gestão de RAM:
  - Carregamento sob demanda (lazy): consome < 100 MB de RAM quando ocioso.
  - Lock global `_MEDIA_LOCK`: executa 1 geração pesada por vez sem disputar memória.
  - Descarrega pipeline de imagem após o uso se `UNLOAD_IMAGE_AFTER_USE=true` (padrão).
"""

import base64
import gc
import hmac
import io
import ipaddress
import json
import os
import re
import shlex
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import urllib.parse
import urllib.request
from typing import Optional

from fastapi import FastAPI, Header, HTTPException, Request
from pydantic import BaseModel

_START_TIME = time.time()
_MEDIA_LOCK = threading.Lock()
_ACTIVE_REQUESTS = 0
_ACTIVE_LOCK = threading.Lock()

SHARED_SECRET = os.getenv("WORKER_SHARED_SECRET", "").strip()
MODELS_DIR = os.getenv("VTURBO_MEDIA_MODELS_DIR", "/opt/vturbo-media/models")
HF_HOME = os.getenv("HF_HOME", os.path.join(MODELS_DIR, "hf"))
os.environ["HF_HOME"] = HF_HOME
UNLOAD_IMAGE_AFTER_USE = os.getenv("UNLOAD_IMAGE_AFTER_USE", "true").lower() in ("1", "true", "yes")
DEFAULT_IMAGE_REPO = os.getenv("LOCAL_DEFAULT_IMAGE_REPO", "stabilityai/sd-turbo")
PIPER_VOICE_MODEL = os.getenv(
    "PIPER_VOICE_MODEL",
    os.path.join(MODELS_DIR, "piper", "pt_BR-faber-medium.onnx"),
)
DEFAULT_NEGATIVE_PROMPT = (
    "text, letters, words, typography, watermark, logo, signature, caption, subtitle, "
    "collage, split screen, grid layout, frame border, blurry, out of focus, low quality, "
    "deformed, mutated hands, extra fingers"
)

_IMAGE_PIPE_CACHE: dict = {}
_WHISPER_MODEL = None

app = FastAPI(title="VideoTurbo Local Media Worker (Self-Hosted · R$ 0)")


@app.middleware("http")
async def track_requests(request: Request, call_next):
    global _ACTIVE_REQUESTS
    if request.url.path in ("/health", "/models"):
        return await call_next(request)
    with _ACTIVE_LOCK:
        _ACTIVE_REQUESTS += 1
    try:
        return await call_next(request)
    finally:
        with _ACTIVE_LOCK:
            _ACTIVE_REQUESTS = max(0, _ACTIVE_REQUESTS - 1)


def log_event(action: str, status: str, extra: Optional[dict] = None) -> None:
    payload = {
        "severity": "ERROR" if status == "error" else "INFO",
        "worker": "vturbo-media-local",
        "action": action,
        "status": status,
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    if extra:
        payload.update(extra)
    print(json.dumps(payload, ensure_ascii=False), flush=True)


def check_auth(x_worker_secret: Optional[str], authorization: Optional[str] = None) -> None:
    if not SHARED_SECRET:
        return
    provided = (x_worker_secret or "").strip()
    if not provided and authorization and authorization.lower().startswith("bearer "):
        provided = authorization[7:].strip()
    if not provided or not hmac.compare_digest(provided, SHARED_SECRET):
        raise HTTPException(status_code=401, detail="Unauthorized worker secret.")


def assert_safe_public_url(raw_url: str, field_name: str = "url") -> str:
    clean = str(raw_url or "").strip()
    parsed = urllib.parse.urlparse(clean)
    host = (parsed.hostname or "").lower()
    if parsed.scheme != "https":
        raise HTTPException(status_code=400, detail=f"URL inválida em {field_name} (use HTTPS).")
    if parsed.username or parsed.password:
        raise HTTPException(status_code=400, detail=f"Credenciais não permitidas em {field_name}.")
    if host in ("localhost", "localhost.localdomain", "metadata.google.internal", "169.254.169.254") or host.endswith(
        (".local", ".internal", ".localhost")
    ):
        raise HTTPException(status_code=400, detail=f"Host interno bloqueado em {field_name}.")
    try:
        infos = socket.getaddrinfo(host, None)
    except Exception:
        raise HTTPException(status_code=400, detail=f"Host inacessível em {field_name}: {host}")
    for info in infos:
        ip_obj = ipaddress.ip_address(info[4][0].split("%")[0])
        if (
            ip_obj.is_private
            or ip_obj.is_loopback
            or ip_obj.is_link_local
            or ip_obj.is_multicast
            or ip_obj.is_reserved
            or ip_obj.is_unspecified
        ):
            raise HTTPException(status_code=400, detail=f"IP privado bloqueado em {field_name}.")
    return clean


def upload_bytes_to_signed_url(signed_url: str, data: bytes, content_type: str) -> None:
    safe_url = assert_safe_public_url(signed_url, "uploadSignedUrl")
    try:
        req = urllib.request.Request(
            safe_url,
            data=data,
            method="PUT",
            headers={"Content-Type": content_type},
        )
        with urllib.request.urlopen(req, timeout=120) as resp:
            if getattr(resp, "status", 200) >= 400:
                raise RuntimeError(f"HTTP {resp.status}")
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Falha ao enviar mídia para Storage: {exc}")


def _check_module(name: str) -> bool:
    try:
        __import__(name)
        return True
    except Exception:
        return False


def _read_ram_gb() -> dict:
    try:
        mem_total = 0
        mem_avail = 0
        with open("/proc/meminfo", "r", encoding="utf-8") as f:
            for line in f:
                if line.startswith("MemTotal:"):
                    mem_total = int(line.split()[1]) * 1024
                elif line.startswith("MemAvailable:"):
                    mem_avail = int(line.split()[1]) * 1024
        gb = 1024 ** 3
        total_gb = round(mem_total / gb, 2)
        free_gb = round(mem_avail / gb, 2)
        return {"totalGb": total_gb, "freeGb": free_gb, "usedGb": round(total_gb - free_gb, 2)}
    except Exception:
        return {}


class ImageRequest(BaseModel):
    prompt: str
    negativePrompt: Optional[str] = None
    model: Optional[str] = "sd-turbo"
    aspectRatio: Optional[str] = "9:16"
    outputFormat: Optional[str] = "webp"
    transparentBackground: Optional[bool] = False
    removeBackground: Optional[bool] = False
    uploadSignedUrl: Optional[str] = None
    uploadContentType: Optional[str] = None
    jobContext: Optional[dict] = None


class VideoRequest(BaseModel):
    prompt: str
    model: Optional[str] = "kenburns-25d"
    durationSec: Optional[float] = 4.0
    aspectRatio: Optional[str] = "9:16"
    uploadSignedUrl: Optional[str] = None
    uploadContentType: Optional[str] = None
    jobContext: Optional[dict] = None


class TtsRequest(BaseModel):
    text: str
    voice: Optional[str] = "piper-ptbr-faber"
    referenceAudioUrl: Optional[str] = None
    uploadSignedUrl: Optional[str] = None
    uploadContentType: Optional[str] = None
    jobContext: Optional[dict] = None


class TranscribeRequest(BaseModel):
    audioUrl: str
    language: Optional[str] = "pt"
    model: Optional[str] = "small"


class LipSyncRequest(BaseModel):
    videoUrl: str
    audioUrl: str
    model: Optional[str] = "wav2lip-local"
    uploadSignedUrl: Optional[str] = None
    uploadContentType: Optional[str] = None
    jobContext: Optional[dict] = None


class FaceSwapRequest(BaseModel):
    sourceFaceUrl: str
    targetVideoUrl: str
    model: Optional[str] = "inswapper-128"
    enhanceFace: Optional[bool] = True
    uploadSignedUrl: Optional[str] = None
    uploadContentType: Optional[str] = None
    jobContext: Optional[dict] = None


def _resolve_image_repo(requested_model: Optional[str]) -> tuple[str, int, float]:
    """Mapeia o modelo solicitado para o pipeline CPU-friendly mais rápido e limpo."""
    key = (requested_model or "").strip().lower()
    if key in ("dreamshaper-8-lcm", "dreamshaper-8"):
        return "Lykon/dreamshaper-8", 8, 5.0
    return DEFAULT_IMAGE_REPO, 4, 0.0


def _generate_pil_image(prompt: str, negative_prompt: str, model_id: Optional[str], aspect_ratio: str):
    import torch
    from diffusers import AutoPipelineForText2Image

    torch.set_num_threads(max(2, (os.cpu_count() or 4)))
    hf_repo, steps, guidance = _resolve_image_repo(model_id)

    if hf_repo not in _IMAGE_PIPE_CACHE:
        log_event("image_load_model", "started", {"repo": hf_repo})
        pipe = AutoPipelineForText2Image.from_pretrained(
            hf_repo,
            torch_dtype=torch.float32,
            use_safetensors=True,
            safety_checker=None,
        )
        if hasattr(pipe, "enable_attention_slicing"):
            pipe.enable_attention_slicing()
        pipe.to("cpu")
        _IMAGE_PIPE_CACHE[hf_repo] = pipe
        log_event("image_load_model", "ready", {"repo": hf_repo})

    pipe = _IMAGE_PIPE_CACHE[hf_repo]
    if aspect_ratio == "16:9":
        width, height = 640, 384
    elif aspect_ratio == "1:1":
        width, height = 512, 512
    else:
        width, height = 384, 640

    kwargs = {
        "prompt": prompt,
        "num_inference_steps": steps,
        "guidance_scale": guidance,
        "width": width,
        "height": height,
    }
    if guidance > 0.0 and negative_prompt:
        kwargs["negative_prompt"] = negative_prompt

    with torch.inference_mode():
        image = pipe(**kwargs).images[0]

    # Upscale limpo (Lanczos) para 768x1280 / 1280x768 / 1024x1024 sem gastar RAM de difusão
    from PIL import Image as PilImage

    target_size = (1280, 720) if aspect_ratio == "16:9" else (1024, 1024) if aspect_ratio == "1:1" else (720, 1280)
    image = image.resize(target_size, PilImage.Resampling.LANCZOS)

    if UNLOAD_IMAGE_AFTER_USE:
        _IMAGE_PIPE_CACHE.pop(hf_repo, None)
        del pipe
        gc.collect()

    return image, hf_repo


@app.get("/health")
def health():
    return {
        "ok": True,
        "service": "vturbo-media-local",
        "worker": "vturbo-media-local",
        "gpuModel": "ubuntu-selfhosted",
        "costPerSecUsd": 0,
        "uptimeSec": round(time.time() - _START_TIME, 1),
        "activeRequests": _ACTIVE_REQUESTS,
        "ram": _read_ram_gb(),
        "capabilities": {
            "diffusers": _check_module("diffusers"),
            "torch": _check_module("torch"),
            "rembg": _check_module("rembg"),
            "fasterWhisper": _check_module("faster_whisper"),
            "piperCli": bool(shutil.which("piper")),
            "piperVoiceReady": os.path.isfile(PIPER_VOICE_MODEL),
            "edgeTts": bool(shutil.which("edge-tts")),
            "ffmpeg": bool(shutil.which("ffmpeg")),
        },
    }


@app.get("/models")
def list_models():
    return {
        "ok": True,
        "worker": "vturbo-media-local",
        "gpuModel": "ubuntu-selfhosted",
        "models": [
            {"id": "sd-turbo", "category": "image", "repo": DEFAULT_IMAGE_REPO},
            {"id": "kenburns-25d", "category": "video", "engine": "sd-turbo+ffmpeg"},
            {"id": "piper-ptbr-faber", "category": "tts", "engine": "piper-offline"},
            {"id": "faster-whisper-small", "category": "transcription", "engine": "faster-whisper-int8"},
        ],
    }


@app.post("/image/generate")
def generate_image(
    req: ImageRequest,
    x_worker_secret: Optional[str] = Header(default=None),
    authorization: Optional[str] = Header(default=None),
):
    check_auth(x_worker_secret, authorization)
    if req.uploadSignedUrl:
        assert_safe_public_url(req.uploadSignedUrl, "uploadSignedUrl")
    t0 = time.time()
    log_event("image_generate", "started", {"model": req.model, "aspectRatio": req.aspectRatio})

    try:
        with _MEDIA_LOCK:
            neg = (req.negativePrompt or "").strip() or DEFAULT_NEGATIVE_PROMPT
            image, hf_repo = _generate_pil_image(req.prompt, neg, req.model, req.aspectRatio or "9:16")

            want_alpha = bool(req.transparentBackground or req.removeBackground)
            if want_alpha and _check_module("rembg"):
                from rembg import remove as rembg_remove

                image = rembg_remove(image)

        fmt = (req.outputFormat or ("png" if want_alpha else "webp")).strip().lower()
        buf = io.BytesIO()
        if fmt == "webp":
            image.save(buf, format="WEBP", quality=90, method=4)
            default_mime = "image/webp"
        elif fmt in ("jpeg", "jpg") and not want_alpha:
            image.convert("RGB").save(buf, format="JPEG", quality=92, optimize=True)
            default_mime = "image/jpeg"
        else:
            image.save(buf, format="PNG")
            default_mime = "image/png"

        raw_bytes = buf.getvalue()
        elapsed_sec = round(max(0.1, time.time() - t0), 2)
        log_event("image_generate", "completed", {"elapsedSec": elapsed_sec, "bytes": len(raw_bytes), "hfRepo": hf_repo})

        if req.uploadSignedUrl:
            used_mime = req.uploadContentType or default_mime
            upload_bytes_to_signed_url(req.uploadSignedUrl, raw_bytes, used_mime)
            return {
                "ok": True,
                "model": req.model or "sd-turbo",
                "hfRepo": hf_repo,
                "gpuModel": "ubuntu-selfhosted",
                "gpuSeconds": 0,
                "computeSeconds": elapsed_sec,
                "uploadedDirect": True,
                "bytes": len(raw_bytes),
                "contentType": used_mime,
            }

        b64 = base64.b64encode(raw_bytes).decode("utf-8")
        return {
            "ok": True,
            "model": req.model or "sd-turbo",
            "hfRepo": hf_repo,
            "gpuModel": "ubuntu-selfhosted",
            "gpuSeconds": 0,
            "computeSeconds": elapsed_sec,
            "imageDataUrl": f"data:{default_mime};base64,{b64}",
        }
    except HTTPException:
        raise
    except Exception as exc:
        log_event("image_generate", "error", {"error": str(exc)[:300]})
        raise HTTPException(status_code=500, detail=f"Falha ao gerar imagem local: {str(exc)[:300]}")


@app.post("/video/generate")
def generate_video(
    req: VideoRequest,
    x_worker_secret: Optional[str] = Header(default=None),
    authorization: Optional[str] = Header(default=None),
):
    """Gera imagem base HD localmente + animação 2.5D cinematográfica suave (30fps MP4 via FFmpeg)."""
    check_auth(x_worker_secret, authorization)
    if req.uploadSignedUrl:
        assert_safe_public_url(req.uploadSignedUrl, "uploadSignedUrl")
    t0 = time.time()
    dur = max(2.0, min(10.0, float(req.durationSec or 4.0)))
    fps = 30
    total_frames = int(round(dur * fps))
    aspect = req.aspectRatio or "9:16"
    out_w, out_h = (1280, 720) if aspect == "16:9" else (720, 720) if aspect == "1:1" else (720, 1280)
    log_event("video_generate", "started", {"model": req.model, "durationSec": dur, "aspect": aspect})

    try:
        with tempfile.TemporaryDirectory() as tmpdir:
            img_path = os.path.join(tmpdir, "base.png")
            mp4_path = os.path.join(tmpdir, "motion.mp4")

            with _MEDIA_LOCK:
                image, hf_repo = _generate_pil_image(req.prompt, DEFAULT_NEGATIVE_PROMPT, "sd-turbo", aspect)
                image.save(img_path, format="PNG")

            # Zoom suave cinematográfico (1.0 -> 1.12) + vinheta leve + H.264 compatível com todos players
            vf = (
                f"scale={out_w * 2}:{out_h * 2}:force_original_aspect_ratio=increase,"
                f"crop={out_w * 2}:{out_h * 2},"
                f"zoompan=z='min(zoom+0.0010,1.14)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
                f"d={total_frames}:s={out_w}x{out_h}:fps={fps},"
                "vignette=PI/6,format=yuv420p"
            )
            cmd = [
                "ffmpeg",
                "-y",
                "-loop",
                "1",
                "-i",
                img_path,
                "-vf",
                vf,
                "-t",
                str(dur),
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-crf",
                "20",
                "-movflags",
                "+faststart",
                mp4_path,
            ]
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
            if proc.returncode != 0 or not os.path.isfile(mp4_path):
                raise RuntimeError(f"FFmpeg falhou: {proc.stderr[-300:]}")
            with open(mp4_path, "rb") as f:
                video_bytes = f.read()

        elapsed_sec = round(max(0.1, time.time() - t0), 2)
        log_event("video_generate", "completed", {"elapsedSec": elapsed_sec, "bytes": len(video_bytes)})

        if req.uploadSignedUrl:
            used_mime = req.uploadContentType or "video/mp4"
            upload_bytes_to_signed_url(req.uploadSignedUrl, video_bytes, used_mime)
            return {
                "ok": True,
                "model": "kenburns-25d",
                "hfRepo": hf_repo,
                "durationSec": dur,
                "gpuModel": "ubuntu-selfhosted",
                "gpuSeconds": 0,
                "computeSeconds": elapsed_sec,
                "uploadedDirect": True,
                "bytes": len(video_bytes),
                "contentType": used_mime,
            }

        b64 = base64.b64encode(video_bytes).decode("utf-8")
        return {
            "ok": True,
            "model": "kenburns-25d",
            "hfRepo": hf_repo,
            "durationSec": dur,
            "gpuModel": "ubuntu-selfhosted",
            "gpuSeconds": 0,
            "computeSeconds": elapsed_sec,
            "videoDataUrl": f"data:video/mp4;base64,{b64}",
        }
    except HTTPException:
        raise
    except Exception as exc:
        log_event("video_generate", "error", {"error": str(exc)[:300]})
        raise HTTPException(status_code=500, detail=f"Falha ao gerar vídeo 2.5D local: {str(exc)[:300]}")


def _clean_pt_text(raw: str) -> str:
    t = str(raw or "").strip()
    t = re.sub(r"[*_`#~|]+", " ", t)
    t = re.sub(r"\s{2,}", " ", t).strip()
    return t


@app.post("/tts/fish")
@app.post("/tts/generate")
def tts_generate(
    req: TtsRequest,
    x_worker_secret: Optional[str] = Header(default=None),
    authorization: Optional[str] = Header(default=None),
):
    check_auth(x_worker_secret, authorization)
    cleaned = _clean_pt_text(req.text)
    if not cleaned:
        raise HTTPException(status_code=400, detail="Texto da narração vazio.")
    if req.uploadSignedUrl:
        assert_safe_public_url(req.uploadSignedUrl, "uploadSignedUrl")
    t0 = time.time()

    try:
        with tempfile.TemporaryDirectory() as tmpdir:
            out_wav = os.path.join(tmpdir, "out.wav")
            out_mp3 = os.path.join(tmpdir, "out.mp3")
            engine_used = "piper-ptbr"
            used_path = out_wav
            default_mime = "audio/wav"

            if shutil.which("piper") and os.path.isfile(PIPER_VOICE_MODEL):
                proc = subprocess.run(
                    ["piper", "--model", PIPER_VOICE_MODEL, "--output_file", out_wav],
                    input=cleaned.encode("utf-8"),
                    capture_output=True,
                    timeout=90,
                )
                if proc.returncode != 0 or not os.path.isfile(out_wav):
                    raise RuntimeError(f"Piper TTS falhou: {proc.stderr.decode('utf-8', 'ignore')[:200]}")
            elif shutil.which("edge-tts"):
                engine_used = "edge-tts-local-cli"
                voice_name = "pt-BR-FranciscaNeural" if "fem" in str(req.voice or "").lower() else "pt-BR-AntonioNeural"
                proc = subprocess.run(
                    ["edge-tts", "--voice", voice_name, "--text", cleaned, "--write-media", out_mp3],
                    capture_output=True,
                    text=True,
                    timeout=60,
                )
                if proc.returncode != 0 or not os.path.isfile(out_mp3):
                    raise RuntimeError(f"edge-tts falhou: {proc.stderr[:200]}")
                used_path = out_mp3
                default_mime = "audio/mpeg"
            else:
                raise HTTPException(
                    status_code=503,
                    detail="Nenhum motor TTS local encontrado (instale piper ou edge-tts).",
                )

            # Mede duração real via ffprobe
            duration_sec = 0.0
            try:
                p_dur = subprocess.run(
                    [
                        "ffprobe",
                        "-v",
                        "error",
                        "-show_entries",
                        "format=duration",
                        "-of",
                        "default=noprint_wrappers=1:nokey=1",
                        used_path,
                    ],
                    capture_output=True,
                    text=True,
                    timeout=10,
                )
                duration_sec = round(float(p_dur.stdout.strip()), 3)
            except Exception:
                duration_sec = round(max(1.0, len(cleaned.split()) / 2.5), 2)

            with open(used_path, "rb") as f:
                audio_bytes = f.read()

        elapsed_sec = round(max(0.1, time.time() - t0), 2)
        log_event("tts_generate", "completed", {"engine": engine_used, "durationSec": duration_sec, "elapsedSec": elapsed_sec})

        if req.uploadSignedUrl:
            used_mime = req.uploadContentType or default_mime
            upload_bytes_to_signed_url(req.uploadSignedUrl, audio_bytes, used_mime)
            return {
                "ok": True,
                "engine": engine_used,
                "durationSec": duration_sec,
                "uploadedDirect": True,
                "bytes": len(audio_bytes),
                "contentType": used_mime,
                "gpuModel": "ubuntu-selfhosted",
                "gpuSeconds": 0,
            }

        b64 = base64.b64encode(audio_bytes).decode("utf-8")
        return {
            "ok": True,
            "engine": engine_used,
            "durationSec": duration_sec,
            "audioDataUrl": f"data:{default_mime};base64,{b64}",
            "gpuModel": "ubuntu-selfhosted",
            "gpuSeconds": 0,
        }
    except HTTPException:
        raise
    except Exception as exc:
        log_event("tts_generate", "error", {"error": str(exc)[:300]})
        raise HTTPException(status_code=500, detail=f"Falha no TTS local: {str(exc)[:300]}")


@app.post("/transcribe")
def transcribe_audio(
    req: TranscribeRequest,
    x_worker_secret: Optional[str] = Header(default=None),
    authorization: Optional[str] = Header(default=None),
):
    global _WHISPER_MODEL
    check_auth(x_worker_secret, authorization)
    safe_audio_url = assert_safe_public_url(req.audioUrl, "audioUrl")
    t0 = time.time()
    try:
        from faster_whisper import WhisperModel

        with tempfile.TemporaryDirectory() as tmpdir:
            in_audio = os.path.join(tmpdir, "input_audio")
            urllib.request.urlretrieve(safe_audio_url, in_audio)
            with _MEDIA_LOCK:
                if _WHISPER_MODEL is None:
                    _WHISPER_MODEL = WhisperModel(
                        req.model or "small",
                        device="cpu",
                        compute_type="int8",
                        download_root=os.path.join(MODELS_DIR, "whisper"),
                    )
                segments, info = _WHISPER_MODEL.transcribe(
                    in_audio,
                    language=req.language or "pt",
                    word_timestamps=True,
                    vad_filter=True,
                )
                words = []
                text_parts = []
                for seg in segments:
                    text_parts.append(seg.text.strip())
                    if seg.words:
                        for w in seg.words:
                            words.append(
                                {
                                    "word": w.word.strip(),
                                    "startSec": round(float(w.start), 3),
                                    "endSec": round(float(w.end), 3),
                                }
                            )
        return {
            "ok": True,
            "text": " ".join(text_parts).strip(),
            "language": info.language,
            "durationSec": round(float(info.duration), 3),
            "words": words,
            "elapsedSec": round(time.time() - t0, 2),
            "gpuModel": "ubuntu-selfhosted",
            "gpuSeconds": 0,
        }
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Erro na transcrição local: {str(exc)[:300]}")


def _run_optional_cli(env_key: str, placeholders: dict, label: str) -> None:
    tpl = os.getenv(env_key, "").strip()
    if not tpl:
        raise HTTPException(
            status_code=503,
            detail=f"{label} não habilitado neste nó local (configure {env_key} se desejar ativar o módulo opcional).",
        )
    parts = [arg.format(**placeholders) for arg in shlex.split(tpl)]
    proc = subprocess.run(parts, capture_output=True, text=True, timeout=300)
    if proc.returncode != 0:
        raise HTTPException(status_code=500, detail=f"{label} falhou: {proc.stderr[-300:]}")


@app.post("/lipsync/latentsync")
def lipsync_local(
    req: LipSyncRequest,
    x_worker_secret: Optional[str] = Header(default=None),
    authorization: Optional[str] = Header(default=None),
):
    check_auth(x_worker_secret, authorization)
    safe_v = assert_safe_public_url(req.videoUrl, "videoUrl")
    safe_a = assert_safe_public_url(req.audioUrl, "audioUrl")
    if req.uploadSignedUrl:
        assert_safe_public_url(req.uploadSignedUrl, "uploadSignedUrl")
    with tempfile.TemporaryDirectory() as tmpdir:
        in_v = os.path.join(tmpdir, "in.mp4")
        in_a = os.path.join(tmpdir, "in.wav")
        out_v = os.path.join(tmpdir, "out.mp4")
        urllib.request.urlretrieve(safe_v, in_v)
        urllib.request.urlretrieve(safe_a, in_a)
        with _MEDIA_LOCK:
            _run_optional_cli("LATENTSYNC_CMD", {"video": in_v, "audio": in_a, "output": out_v, "model": req.model}, "LipSync")
        with open(out_v, "rb") as f:
            video_bytes = f.read()
    if req.uploadSignedUrl:
        upload_bytes_to_signed_url(req.uploadSignedUrl, video_bytes, req.uploadContentType or "video/mp4")
        return {"ok": True, "uploadedDirect": True, "bytes": len(video_bytes), "gpuModel": "ubuntu-selfhosted", "gpuSeconds": 0}
    return {
        "ok": True,
        "videoDataUrl": f"data:video/mp4;base64,{base64.b64encode(video_bytes).decode('utf-8')}",
        "gpuModel": "ubuntu-selfhosted",
        "gpuSeconds": 0,
    }


@app.post("/faceswap/video")
def faceswap_local(
    req: FaceSwapRequest,
    x_worker_secret: Optional[str] = Header(default=None),
    authorization: Optional[str] = Header(default=None),
):
    check_auth(x_worker_secret, authorization)
    safe_f = assert_safe_public_url(req.sourceFaceUrl, "sourceFaceUrl")
    safe_v = assert_safe_public_url(req.targetVideoUrl, "targetVideoUrl")
    if req.uploadSignedUrl:
        assert_safe_public_url(req.uploadSignedUrl, "uploadSignedUrl")
    with tempfile.TemporaryDirectory() as tmpdir:
        in_f = os.path.join(tmpdir, "face.png")
        in_v = os.path.join(tmpdir, "target.mp4")
        out_v = os.path.join(tmpdir, "out.mp4")
        urllib.request.urlretrieve(safe_f, in_f)
        urllib.request.urlretrieve(safe_v, in_v)
        with _MEDIA_LOCK:
            _run_optional_cli("FACEFUSION_CMD", {"face": in_f, "video": in_v, "output": out_v, "model": req.model}, "FaceSwap")
        with open(out_v, "rb") as f:
            video_bytes = f.read()
    if req.uploadSignedUrl:
        upload_bytes_to_signed_url(req.uploadSignedUrl, video_bytes, req.uploadContentType or "video/mp4")
        return {"ok": True, "uploadedDirect": True, "bytes": len(video_bytes), "gpuModel": "ubuntu-selfhosted", "gpuSeconds": 0}
    return {
        "ok": True,
        "videoDataUrl": f"data:video/mp4;base64,{base64.b64encode(video_bytes).decode('utf-8')}",
        "gpuModel": "ubuntu-selfhosted",
        "gpuSeconds": 0,
    }
