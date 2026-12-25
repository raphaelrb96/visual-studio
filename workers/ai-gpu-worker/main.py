import base64
import gc
import io
import json
import os
import shlex
import subprocess
import tempfile
import threading
import time
import urllib.request
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

app = FastAPI(title="VideoTurbo AI GPU Worker (NVIDIA L4 · Real Inference)")
SHARED_SECRET = os.getenv("WORKER_SHARED_SECRET", "")
HF_HOME = os.getenv("HF_HOME", "/models-cache")
LOCAL_MODEL_CACHE = os.getenv("LOCAL_MODEL_CACHE", "/app/hf-cache")
VRAM_BUDGET_GB = float(os.getenv("VRAM_BUDGET_GB", "21.5"))
ALLOW_UNAPPROVED_MODEL_DOWNLOADS = os.getenv("ALLOW_UNAPPROVED_MODEL_DOWNLOADS", "false").lower() in ("1", "true", "yes")
APPROVED_IMAGE_REPOS = {
    r.strip() for r in os.getenv("APPROVED_IMAGE_REPOS", "stabilityai/sdxl-turbo").split(",") if r.strip()
}
APPROVED_VIDEO_REPOS = {
    r.strip() for r in os.getenv("APPROVED_VIDEO_REPOS", "").split(",") if r.strip()
}
STRICT_MODEL_ALLOWLIST = os.getenv("STRICT_MODEL_ALLOWLIST", "false").lower() in ("1", "true", "yes")
os.environ["HF_HOME"] = HF_HOME

_IMAGE_PIPES: dict = {}
_VIDEO_PIPES: dict = {}
_LLM_CACHE: dict = {}
_TTS_CACHE: dict = {}
_GPU_LOCK = threading.Lock()


class GpuVramManager:
    """Serializa e gerencia o orçamento de VRAM na NVIDIA L4 com eviction LRU."""

    def __init__(self, budget_gb: float = VRAM_BUDGET_GB):
        self.budget_gb = budget_gb
        self._slots: dict[tuple[str, str], dict] = {}
        self._caches: dict[str, dict] = {
            "llm": _LLM_CACHE,
            "image": _IMAGE_PIPES,
            "video": _VIDEO_PIPES,
            "tts": _TTS_CACHE,
        }

    def _cuda_mem_gb(self) -> tuple[float | None, float | None]:
        try:
            import torch

            if not torch.cuda.is_available():
                return None, None
            free_b, total_b = torch.cuda.mem_get_info()
            gb = 1024 ** 3
            return round(free_b / gb, 2), round(total_b / gb, 2)
        except Exception:
            return None, None

    def _unload_slot(self, kind: str, key: str) -> None:
        cache = self._caches.get(kind)
        if cache is not None and key in cache:
            obj = cache.pop(key, None)
            try:
                if isinstance(obj, tuple):
                    for item in obj:
                        if hasattr(item, "to"):
                            try:
                                item.to("cpu")
                            except Exception:
                                pass
                elif hasattr(obj, "to"):
                    obj.to("cpu")
            except Exception:
                pass
            del obj
        self._slots.pop((kind, key), None)
        gc.collect()
        try:
            import torch

            if torch.cuda.is_available():
                torch.cuda.empty_cache()
                torch.cuda.ipc_collect()
        except Exception:
            pass
        print(
            json.dumps(
                {
                    "severity": "INFO",
                    "event": "vram_eviction",
                    "evictedKind": kind,
                    "evictedKey": key,
                    "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                },
                ensure_ascii=False,
            ),
            flush=True,
        )

    def ensure_headroom(self, needed_gb: float, protect_slot: tuple[str, str] | None = None) -> None:
        while True:
            candidates = [slot for slot in self._slots if slot != protect_slot]
            if not candidates:
                break
            loaded_gb = sum(
                float(meta.get("est_vram_gb", 0.0))
                for slot, meta in self._slots.items()
                if slot != protect_slot
            )
            free_gb, _ = self._cuda_mem_gb()
            over_budget = (loaded_gb + needed_gb) > self.budget_gb
            low_cuda_free = free_gb is not None and free_gb < needed_gb
            if not over_budget and not low_cuda_free:
                break
            lru_slot = min(candidates, key=lambda s: float(self._slots[s].get("last_used", 0.0)))
            self._unload_slot(lru_slot[0], lru_slot[1])

    def evict_all(self) -> None:
        for kind, key in list(self._slots.keys()):
            self._unload_slot(kind, key)

    def touch(self, kind: str, key: str, est_vram_gb: float) -> None:
        self._slots[(kind, key)] = {
            "last_used": time.time(),
            "est_vram_gb": float(est_vram_gb),
        }

    def snapshot(self) -> dict:
        free_gb, total_gb = self._cuda_mem_gb()
        return {
            "vramBudgetGb": self.budget_gb,
            "estimatedLoadedGb": round(sum(float(m.get("est_vram_gb", 0.0)) for m in self._slots.values()), 2),
            "loadedSlots": [
                {
                    "kind": k,
                    "key": key,
                    "estVramGb": meta.get("est_vram_gb"),
                    "lastUsed": meta.get("last_used"),
                }
                for (k, key), meta in self._slots.items()
            ],
            "cudaFreeGb": free_gb,
            "cudaTotalGb": total_gb,
        }


vram_manager = GpuVramManager()


def get_image_pipeline(model_id: str):
    import torch
    from diffusers import AutoPipelineForText2Image

    hf_repo = {
        "z-image-turbo": "stabilityai/sdxl-turbo",
        "sd-3.5-medium": "stabilityai/sdxl-turbo",
        "flux-1-schnell": "black-forest-labs/FLUX.1-schnell",
        "flux-1-dev": "black-forest-labs/FLUX.1-dev",
    }.get(model_id, "stabilityai/sdxl-turbo")

    if hf_repo not in APPROVED_IMAGE_REPOS and not ALLOW_UNAPPROVED_MODEL_DOWNLOADS:
        if STRICT_MODEL_ALLOWLIST:
            raise HTTPException(
                status_code=503,
                detail=f"Modelo de imagem '{model_id}' ({hf_repo}) bloqueado pela allowlist de GPU. Configure APPROVED_IMAGE_REPOS ou use sdxl-turbo.",
            )
        log_gpu_event(
            "image",
            model_id,
            "allowlist-guard",
            "completed",
            {
                "fallbackFrom": hf_repo,
                "fallbackTo": "stabilityai/sdxl-turbo",
                "reason": "unapproved_heavy_model_blocked",
            },
        )
        hf_repo = "stabilityai/sdxl-turbo"

    est_vram = 18.0 if "flux" in hf_repo.lower() else 7.5
    if hf_repo not in _IMAGE_PIPES:
        vram_manager.ensure_headroom(est_vram, protect_slot=("image", hf_repo))
        pipe = AutoPipelineForText2Image.from_pretrained(
            hf_repo,
            torch_dtype=torch.float16 if torch.cuda.is_available() else torch.float32,
            variant="fp16" if ("sdxl-turbo" in hf_repo and torch.cuda.is_available()) else None,
            low_cpu_mem_usage=False,
            cache_dir=HF_HOME,
        )
        pipe = pipe.to("cuda" if torch.cuda.is_available() else "cpu")
        _IMAGE_PIPES[hf_repo] = pipe
    vram_manager.touch("image", hf_repo, est_vram)
    return _IMAGE_PIPES[hf_repo], hf_repo


def get_llm_pipeline(model_id: str):
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    hf_repo = {
        "qwen3-coder": "Qwen/Qwen2.5-7B-Instruct",
        "deepseek-v4": "Qwen/Qwen2.5-7B-Instruct",
        "codestral-22b": "Qwen/Qwen2.5-7B-Instruct",
        "starcoder2-15b": "Qwen/Qwen2.5-7B-Instruct",
        "qwen3-14b": "Qwen/Qwen2.5-7B-Instruct",
        "llama-3.1-8b-instruct": "Qwen/Qwen2.5-7B-Instruct",
        "mistral-nemo-12b": "Qwen/Qwen2.5-7B-Instruct",
        "gemma-2-9b-it": "Qwen/Qwen2.5-7B-Instruct",
    }.get(model_id, "Qwen/Qwen2.5-7B-Instruct")

    if hf_repo not in _LLM_CACHE:
        vram_manager.ensure_headroom(14.5, protect_slot=("llm", hf_repo))
        use_local_ssd = os.path.isdir(LOCAL_MODEL_CACHE)
        cache_path = LOCAL_MODEL_CACHE if use_local_ssd else HF_HOME
        tokenizer = AutoTokenizer.from_pretrained(hf_repo, cache_dir=cache_path, local_files_only=use_local_ssd)
        model = AutoModelForCausalLM.from_pretrained(
            hf_repo,
            torch_dtype=torch.float16 if torch.cuda.is_available() else torch.float32,
            device_map="auto" if torch.cuda.is_available() else None,
            cache_dir=cache_path,
            local_files_only=use_local_ssd,
        )
        _LLM_CACHE[hf_repo] = (tokenizer, model)
    vram_manager.touch("llm", hf_repo, 14.5)
    return _LLM_CACHE[hf_repo], hf_repo


def get_tts_pipeline(_voice_id: str = "xtts-v2"):
    import torch
    from TTS.api import TTS

    model_name = "tts_models/multilingual/multi-dataset/xtts_v2"
    if model_name not in _TTS_CACHE:
        vram_manager.ensure_headroom(4.5, protect_slot=("tts", model_name))
        os.environ["COQUI_TOS_AGREED"] = "1"
        tts = TTS(model_name)
        if torch.cuda.is_available():
            tts = tts.to("cuda")
        _TTS_CACHE[model_name] = tts
    vram_manager.touch("tts", model_name, 4.5)
    return _TTS_CACHE[model_name], model_name


def get_video_pipeline(model_id: str):
    import torch
    from diffusers import DiffusionPipeline

    hf_repo = {
        "wan-2.2-5b": "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
        "ltx-2.5": "Lightricks/LTX-Video",
        "hunyuanvideo-1.5": "tencent/HunyuanVideo",
        "cogvideox-5b": "THUDM/CogVideoX-2b",
    }.get(model_id, "Lightricks/LTX-Video")

    if hf_repo not in APPROVED_VIDEO_REPOS and not ALLOW_UNAPPROVED_MODEL_DOWNLOADS:
        raise HTTPException(
            status_code=503,
            detail=f"Modelo de vídeo '{model_id}' ({hf_repo}) ainda não está habilitado neste worker GPU. Configure APPROVED_VIDEO_REPOS para liberar.",
        )

    if hf_repo not in _VIDEO_PIPES:
        vram_manager.ensure_headroom(14.0, protect_slot=("video", hf_repo))
        pipe = DiffusionPipeline.from_pretrained(
            hf_repo,
            torch_dtype=torch.float16 if torch.cuda.is_available() else torch.float32,
            cache_dir=HF_HOME,
        )
        pipe = pipe.to("cuda" if torch.cuda.is_available() else "cpu")
        _VIDEO_PIPES[hf_repo] = pipe
    vram_manager.touch("video", hf_repo, 14.0)
    return _VIDEO_PIPES[hf_repo], hf_repo


def run_external_media_cmd(env_var: str, replacements: dict[str, str], friendly_name: str):
    cmd_template = os.getenv(env_var, "").strip()
    if not cmd_template:
        raise HTTPException(
            status_code=503,
            detail=f"O motor {friendly_name} ainda não está configurado no servidor GPU ({env_var}).",
        )
    cmd = cmd_template
    for k, v in replacements.items():
        cmd = cmd.replace(f"{{{k}}}", v)
    proc = subprocess.run(shlex.split(cmd), capture_output=True, text=True, timeout=600)
    if proc.returncode != 0:
        raise HTTPException(
            status_code=500,
            detail=f"Falha ao executar {friendly_name}: {(proc.stderr or proc.stdout)[-300:]}",
        )


OPEN_SOURCE_MODELS_CATALOG = {
    "video": [],
    "image": [
        {"id": "sdxl-turbo", "label": "SDXL-Turbo (FP16 · ~2s)", "vramGb": 7},
    ],
    "code": [
        {"id": "qwen2.5-7b-instruct", "label": "Qwen 2.5 7B Instruct", "vramGb": 14},
    ],
    "text": [
        {"id": "qwen2.5-7b-instruct", "label": "Qwen 2.5 7B Instruct", "vramGb": 14},
    ],
    "voice": [
        {"id": "xtts-v2", "label": "Coqui XTTS-v2 (Clonagem + PT-BR)", "vramGb": 4},
    ],
    "lipsync": [],
    "faceswap": [],
}


def log_gpu_event(
    generation_type: str,
    model_id: str,
    engine: str,
    status: str,
    extra: dict | None = None,
    job_context: dict | None = None,
):
    ctx = job_context if isinstance(job_context, dict) else {}
    task_label = str(ctx.get("taskLabel") or ctx.get("stage") or generation_type).strip()
    batch_part = ""
    if ctx.get("batchIndex") and ctx.get("batchTotal"):
        batch_part = f" · Lote {ctx['batchIndex']}/{ctx['batchTotal']}"
    scene_part = f" · Cenas {ctx['sceneRange']}" if ctx.get("sceneRange") else ""
    test_part = f" · Teste {ctx['testIndex']}/{ctx['testTotal']}" if ctx.get("testIndex") and ctx.get("testTotal") else ""
    brand_part = f" · brand={ctx['brandId']}" if ctx.get("brandId") else ""
    action_label = "Iniciando" if status == "started" else "Concluído" if status == "completed" else "Erro em"
    gpu_part = f" em {extra['gpuSeconds']}s" if extra and extra.get("gpuSeconds") is not None else ""
    chars_part = f" · {extra['outputChars']} chars" if extra and extra.get("outputChars") is not None else ""

    human_message = (
        f"[{task_label}{test_part}{batch_part}{scene_part}] "
        f"{action_label} {generation_type} ({model_id}){gpu_part}{chars_part}{brand_part}"
    )

    payload = {
        "severity": "ERROR" if status == "error" else "INFO",
        "message": human_message,
        "event": "ai_gpu_generation",
        "generationType": generation_type,
        "model": model_id,
        "engine": engine,
        "status": status,
        "stage": ctx.get("stage"),
        "taskLabel": task_label,
        "batchIndex": ctx.get("batchIndex"),
        "batchTotal": ctx.get("batchTotal"),
        "sceneRange": ctx.get("sceneRange"),
        "testIndex": ctx.get("testIndex"),
        "testTotal": ctx.get("testTotal"),
        "planId": ctx.get("planId"),
        "jobId": ctx.get("jobId"),
        "brandId": ctx.get("brandId"),
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    if extra:
        payload.update(extra)
    print(json.dumps({k: v for k, v in payload.items() if v is not None}, ensure_ascii=False), flush=True)


def check_auth(x_worker_secret: str | None):
    if SHARED_SECRET and x_worker_secret != SHARED_SECRET:
        raise HTTPException(status_code=401, detail="Unauthorized")


class TtsRequest(BaseModel):
    text: str
    voice: str = "fish-speech-1.5"
    referenceAudioUrl: str | None = None
    jobContext: dict | None = None


class ImageRequest(BaseModel):
    prompt: str
    model: str = "z-image-turbo"
    aspectRatio: str = "9:16"
    jobContext: dict | None = None


class VideoRequest(BaseModel):
    prompt: str
    model: str = "wan-2.2-5b"
    durationSec: float = 4.0
    jobContext: dict | None = None


class LipSyncRequest(BaseModel):
    videoUrl: str
    audioUrl: str
    model: str = "latentsync-1.6"
    jobContext: dict | None = None


class FaceSwapRequest(BaseModel):
    sourceFaceUrl: str
    targetVideoUrl: str
    model: str = "facefusion-3"
    enhanceFace: bool = True
    jobContext: dict | None = None


class LlmRequest(BaseModel):
    prompt: str
    model: str = "qwen3-coder"
    responseFormat: str = "json"
    maxNewTokens: int = 1024
    jobContext: dict | None = None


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
        "vram": vram_manager.snapshot(),
        "allowUnapprovedDownloads": ALLOW_UNAPPROVED_MODEL_DOWNLOADS,
        "approvedImageRepos": sorted(APPROVED_IMAGE_REPOS),
    }


@app.get("/models")
def list_models():
    return {
        "ok": True,
        "gpuModel": "nvidia-l4",
        "modelsCacheDir": HF_HOME,
        "catalog": OPEN_SOURCE_MODELS_CATALOG,
    }


def clean_pt_text_for_tts(raw_text: str) -> str:
    import re
    t = str(raw_text or "").strip()
    t = re.sub(r"[*_`#~|]+", " ", t)
    t = re.sub(r"\.{2,}", ", ", t)
    t = re.sub(r"\s*[;:]\s*", ", ", t)
    t = re.sub(r"\s*\n+\s*", ", ", t)
    t = re.sub(r"\s*\.\s*", ", ", t)
    t = re.sub(r",\s*,+", ", ", t)
    t = re.sub(r"\s{2,}", " ", t).strip(" ,")
    return t


@app.post("/tts/fish")
@app.post("/tts/generate")
def tts_fish(req: TtsRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    cleaned_text = clean_pt_text_for_tts(req.text)
    if not cleaned_text:
        raise HTTPException(status_code=400, detail="Texto da narração vazio.")
    t0 = time.time()
    log_gpu_event("tts", req.voice, "coqui-xtts-v2", "started", {"textLength": len(cleaned_text), "hasReferenceAudio": bool(req.referenceAudioUrl)}, req.jobContext)
    import torch
    import soundfile as sf

    speaker_map = {
        "xtts-damien": "Damien Black",
        "xtts-claribel": "Claribel Dervla",
        "xtts-andrew": "Andrew Chipper",
        "xtts-gracie": "Gracie Wise",
        "fish-speech-1.5": "Damien Black",
        "xtts-v2": "Damien Black",
    }
    speaker_name = speaker_map.get(req.voice, "Damien Black")

    with tempfile.TemporaryDirectory() as tmpdir:
        out_wav = os.path.join(tmpdir, "out.wav")
        ref_wav = None
        if req.referenceAudioUrl:
            ref_wav = os.path.join(tmpdir, "ref.wav")
            urllib.request.urlretrieve(req.referenceAudioUrl, ref_wav)
        with _GPU_LOCK:
            tts, model_name = get_tts_pipeline(req.voice)
            with torch.inference_mode():
                if ref_wav:
                    tts.tts_to_file(text=cleaned_text, speaker_wav=ref_wav, language="pt", split_sentences=True, file_path=out_wav)
                else:
                    tts.tts_to_file(text=cleaned_text, speaker=speaker_name, language="pt", split_sentences=True, file_path=out_wav)
        data, sr = sf.read(out_wav)
        duration_sec = round(len(data) / float(sr), 3)
        with open(out_wav, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("utf-8")

    gpu_seconds = round(max(0.1, time.time() - t0), 3)
    log_gpu_event("tts", req.voice, "coqui-xtts-v2", "completed", {"gpuSeconds": gpu_seconds, "durationSec": duration_sec, "hfRepo": model_name}, req.jobContext)

    return {
        "ok": True,
        "engine": f"xtts-v2 ({speaker_name})",
        "hfRepo": model_name,
        "durationSec": duration_sec,
        "audioDataUrl": f"data:audio/wav;base64,{b64}",
        "gpuModel": "nvidia-l4",
        "gpuSeconds": gpu_seconds,
    }


@app.post("/image/generate")
def generate_image(req: ImageRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    log_gpu_event("image", req.model, "diffusers", "started", {"aspectRatio": req.aspectRatio}, req.jobContext)
    import torch

    with _GPU_LOCK:
        pipe, hf_repo = get_image_pipeline(req.model)
        width, height = (768, 1344) if req.aspectRatio == "9:16" else (1344, 768) if req.aspectRatio == "16:9" else (1024, 1024)
        with torch.inference_mode():
            if "sdxl-turbo" in hf_repo:
                width, height = (512, 896) if req.aspectRatio == "9:16" else (896, 512) if req.aspectRatio == "16:9" else (512, 512)
                image = pipe(prompt=req.prompt, num_inference_steps=4, guidance_scale=0.0, width=width, height=height).images[0]
            else:
                image = pipe(prompt=req.prompt, num_inference_steps=4, width=width, height=height).images[0]

    buf = io.BytesIO()
    image.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    gpu_seconds = round(max(0.1, time.time() - t0), 3)
    log_gpu_event("image", req.model, "diffusers", "completed", {"gpuSeconds": gpu_seconds, "hfRepo": hf_repo}, req.jobContext)

    return {
        "ok": True,
        "model": req.model,
        "hfRepo": hf_repo,
        "gpuModel": "nvidia-l4",
        "gpuSeconds": gpu_seconds,
        "imageDataUrl": f"data:image/png;base64,{b64}",
    }


@app.post("/video/generate")
def generate_video(req: VideoRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    log_gpu_event("video", req.model, "diffusers-video", "started", {"durationSec": req.durationSec}, req.jobContext)
    import torch
    from diffusers.utils import export_to_video

    num_frames = max(16, min(65, int(req.durationSec * 8)))
    with _GPU_LOCK:
        pipe, hf_repo = get_video_pipeline(req.model)
        with torch.inference_mode():
            output = pipe(prompt=req.prompt, num_frames=num_frames, num_inference_steps=20)
        frames = list(output.frames[0])
        del output

    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp:
        out_path = tmp.name
    try:
        export_to_video(frames, out_path, fps=8)
        with open(out_path, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("utf-8")
    finally:
        if os.path.exists(out_path):
            os.remove(out_path)

    gpu_seconds = round(max(0.1, time.time() - t0), 3)
    log_gpu_event("video", req.model, "diffusers-video", "completed", {"gpuSeconds": gpu_seconds, "hfRepo": hf_repo}, req.jobContext)

    return {
        "ok": True,
        "model": req.model,
        "hfRepo": hf_repo,
        "durationSec": req.durationSec,
        "videoDataUrl": f"data:video/mp4;base64,{b64}",
        "gpuModel": "nvidia-l4",
        "gpuSeconds": gpu_seconds,
    }


@app.post("/lipsync/latentsync")
def lipsync(req: LipSyncRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    log_gpu_event("lipsync", req.model, "latentsync-cli", "started")
    with tempfile.TemporaryDirectory() as tmpdir:
        in_video = os.path.join(tmpdir, "in.mp4")
        in_audio = os.path.join(tmpdir, "in.wav")
        out_video = os.path.join(tmpdir, "out.mp4")
        urllib.request.urlretrieve(req.videoUrl, in_video)
        urllib.request.urlretrieve(req.audioUrl, in_audio)
        with _GPU_LOCK:
            vram_manager.evict_all()
            run_external_media_cmd(
                "LATENTSYNC_CMD",
                {"video": in_video, "audio": in_audio, "output": out_video, "model": req.model},
                f"LipSync ({req.model})",
            )
        with open(out_video, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("utf-8")

    return {
        "ok": True,
        "model": req.model,
        "videoDataUrl": f"data:video/mp4;base64,{b64}",
        "gpuModel": "nvidia-l4",
        "gpuSeconds": round(max(0.1, time.time() - t0), 3),
    }


@app.post("/faceswap/video")
def faceswap_video(req: FaceSwapRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    log_gpu_event("faceswap", req.model, "facefusion-cli", "started", {"enhanceFace": req.enhanceFace})
    with tempfile.TemporaryDirectory() as tmpdir:
        src_face = os.path.join(tmpdir, "face.png")
        tgt_video = os.path.join(tmpdir, "target.mp4")
        out_video = os.path.join(tmpdir, "out.mp4")
        urllib.request.urlretrieve(req.sourceFaceUrl, src_face)
        urllib.request.urlretrieve(req.targetVideoUrl, tgt_video)
        with _GPU_LOCK:
            vram_manager.evict_all()
            run_external_media_cmd(
                "FACEFUSION_CMD",
                {"face": src_face, "video": tgt_video, "output": out_video, "model": req.model},
                f"FaceSwap ({req.model})",
            )
        with open(out_video, "rb") as f:
            b64 = base64.b64encode(f.read()).decode("utf-8")

    return {
        "ok": True,
        "model": req.model,
        "enhanceFace": req.enhanceFace,
        "videoDataUrl": f"data:video/mp4;base64,{b64}",
        "gpuModel": "nvidia-l4",
        "gpuSeconds": round(max(0.1, time.time() - t0), 3),
    }


@app.post("/llm/generate")
def llm_generate(req: LlmRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    t0 = time.time()
    log_gpu_event(
        "llm",
        req.model,
        "transformers-cuda",
        "started",
        {"responseFormat": req.responseFormat, "maxNewTokens": req.maxNewTokens, "promptChars": len(req.prompt)},
        req.jobContext,
    )
    import torch

    with _GPU_LOCK:
        (tokenizer, model), hf_repo = get_llm_pipeline(req.model)
        messages = [
            {"role": "system", "content": "Você é um assistente especialista do Visual Studio. Responda apenas no formato solicitado."},
            {"role": "user", "content": req.prompt},
        ]
        if hasattr(tokenizer, "apply_chat_template"):
            formatted_prompt = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        else:
            formatted_prompt = req.prompt
        inputs = tokenizer(formatted_prompt, return_tensors="pt")
        if torch.cuda.is_available():
            inputs = {k: v.to("cuda") for k, v in inputs.items()}

        with torch.inference_mode():
            output_ids = model.generate(
                **inputs,
                max_new_tokens=max(64, min(4096, req.maxNewTokens)),
                do_sample=False,
            )

        prompt_tokens = int(inputs["input_ids"].shape[1])
        completion_tokens = int(max(0, output_ids.shape[1] - prompt_tokens))
        total_tokens = prompt_tokens + completion_tokens
        generated_text = tokenizer.decode(output_ids[0][prompt_tokens:], skip_special_tokens=True).strip()
        del inputs, output_ids
    parsed_json = None
    if req.responseFormat == "json":
        try:
            start = generated_text.find("{")
            end = generated_text.rfind("}")
            if start != -1 and end > start:
                parsed_json = json.loads(generated_text[start : end + 1])
        except Exception:
            parsed_json = None

    gpu_seconds = round(max(0.1, time.time() - t0), 3)
    log_gpu_event(
        "llm",
        req.model,
        "transformers-cuda",
        "completed",
        {
            "gpuSeconds": gpu_seconds,
            "hfRepo": hf_repo,
            "outputChars": len(generated_text),
            "parsedOk": parsed_json is not None,
            "promptTokens": prompt_tokens,
            "completionTokens": completion_tokens,
        },
        req.jobContext,
    )

    return {
        "ok": True,
        "model": req.model,
        "hfRepo": hf_repo,
        "responseFormat": req.responseFormat,
        "text": generated_text,
        "parsedJson": parsed_json,
        "usage": {
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "total_tokens": total_tokens,
        },
        "gpuModel": "nvidia-l4",
        "gpuSeconds": gpu_seconds,
    }
