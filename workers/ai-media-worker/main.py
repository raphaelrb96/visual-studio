import base64
import concurrent.futures
import gc
import hashlib
import hmac
import io
import ipaddress
import json
import os
import shlex
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import urllib.parse
import urllib.request
from fastapi import FastAPI, Header, HTTPException, Request
from pydantic import BaseModel

_SERVICE_START_TIME = time.time()
_ACTIVE_REQUESTS = 0
_ACTIVE_REQUESTS_LOCK = threading.Lock()
_LAST_COLD_START_TIMINGS: dict = {}
_NVIDIA_SMI_CACHE: dict = {"ts": 0.0, "data": {}}

app = FastAPI(title="VideoTurbo AI Media Worker (NVIDIA L4 · Image + Voice Clone + Video)")


@app.middleware("http")
async def track_active_requests(request: Request, call_next):
    global _ACTIVE_REQUESTS
    if request.url.path in ("/health", "/models"):
        return await call_next(request)
    with _ACTIVE_REQUESTS_LOCK:
        _ACTIVE_REQUESTS += 1
    try:
        return await call_next(request)
    finally:
        with _ACTIVE_REQUESTS_LOCK:
            _ACTIVE_REQUESTS = max(0, _ACTIVE_REQUESTS - 1)
SHARED_SECRET = os.getenv("WORKER_SHARED_SECRET", "")
HF_HOME = os.getenv("HF_HOME", "/models-cache")
VRAM_BUDGET_GB = float(os.getenv("VRAM_BUDGET_GB", "21.5"))
ALLOW_UNAPPROVED_MODEL_DOWNLOADS = os.getenv("ALLOW_UNAPPROVED_MODEL_DOWNLOADS", "false").lower() in ("1", "true", "yes")
APPROVED_IMAGE_REPOS = {
    r.strip()
    for r in os.getenv(
        "APPROVED_IMAGE_REPOS",
        "Lykon/dreamshaper-xl-v2-turbo,SG161222/RealVisXL_V5.0_Lightning,stabilityai/sdxl-turbo",
    ).split(",")
    if r.strip()
}
DEFAULT_NEGATIVE_PROMPT = (
    "text, letters, words, typography, watermark, logo, signature, caption, subtitle, "
    "collage, split screen, grid layout, frame border, blurry, out of focus, low quality, "
    "deformed, mutated hands, extra fingers"
)
APPROVED_VIDEO_REPOS = {
    r.strip()
    for r in os.getenv("APPROVED_VIDEO_REPOS", "Wan-AI/Wan2.1-T2V-1.3B-Diffusers").split(",")
    if r.strip()
}
STRICT_MODEL_ALLOWLIST = os.getenv("STRICT_MODEL_ALLOWLIST", "false").lower() in ("1", "true", "yes")
os.environ["HF_HOME"] = HF_HOME

_IMAGE_PIPES: dict = {}
_VIDEO_PIPES: dict = {}
_TTS_CACHE: dict = {}
_XTTS_SPEAKER_LATENTS_CACHE: dict[str, tuple] = {}
MAX_SPEAKER_LATENT_CACHE = 32
_CUDA_OPT_CONFIGURED = False
_GPU_LOCK = threading.Lock()


def configure_cuda_optimizations() -> None:
    global _CUDA_OPT_CONFIGURED
    if _CUDA_OPT_CONFIGURED:
        return
    try:
        import torch

        if torch.cuda.is_available():
            torch.backends.cuda.matmul.allow_tf32 = True
            torch.backends.cudnn.allow_tf32 = True
        _CUDA_OPT_CONFIGURED = True
    except Exception:
        pass


def _get_cached_speaker_latents(ref_key: str):
    hit = _XTTS_SPEAKER_LATENTS_CACHE.pop(ref_key, None)
    if hit is not None:
        _XTTS_SPEAKER_LATENTS_CACHE[ref_key] = hit
    return hit


def _set_cached_speaker_latents(ref_key: str, latents: tuple) -> None:
    if ref_key in _XTTS_SPEAKER_LATENTS_CACHE:
        _XTTS_SPEAKER_LATENTS_CACHE.pop(ref_key, None)
    elif len(_XTTS_SPEAKER_LATENTS_CACHE) >= MAX_SPEAKER_LATENT_CACHE:
        oldest = next(iter(_XTTS_SPEAKER_LATENTS_CACHE))
        _XTTS_SPEAKER_LATENTS_CACHE.pop(oldest, None)
    _XTTS_SPEAKER_LATENTS_CACHE[ref_key] = latents


def upload_bytes_to_signed_url(signed_url: str, data: bytes, content_type: str) -> None:
    safe_url = assert_safe_public_url(signed_url, "uploadSignedUrl", allow_local_env="ALLOW_LOCAL_SIGNED_URL")
    try:
        req = urllib.request.Request(
            safe_url,
            data=data,
            method="PUT",
            headers={"Content-Type": content_type},
        )
        with urllib.request.urlopen(req, timeout=120) as resp:
            status = getattr(resp, "status", 200)
            if status >= 400:
                raise RuntimeError(f"HTTP {status}")
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Falha ao enviar mídia direto para o Storage: {exc}",
        )


class GpuVramManager:
    """Serializa e gerencia o orçamento de VRAM na NVIDIA L4 com eviction LRU para mídia."""

    def __init__(self, budget_gb: float = VRAM_BUDGET_GB):
        self.budget_gb = budget_gb
        self._slots: dict[tuple[str, str], dict] = {}
        self._caches: dict[str, dict] = {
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
                if hasattr(obj, "to"):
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


def resolve_local_or_hf(local_subdir: str, hf_repo: str) -> tuple[str, bool]:
    local_dir = os.path.join(HF_HOME, local_subdir)
    try:
        if os.path.isdir(local_dir) and any(os.scandir(local_dir)):
            if local_subdir.startswith("image/") and not os.path.isfile(os.path.join(local_dir, "model_index.json")):
                return hf_repo, False
            return local_dir, True
    except Exception:
        pass
    return hf_repo, False


def stage_gcs_model_to_tmp(gcs_dir: str, local_subdir: str) -> str:
    tmp_dir = os.path.join("/tmp/local-models", local_subdir)
    marker = os.path.join(tmp_dir, ".staged_ok")
    if os.path.isfile(marker):
        return tmp_dir
    t_stage = time.time()
    os.makedirs(tmp_dir, exist_ok=True)
    copy_jobs: list[tuple[str, str]] = []
    for root, dirs, files in os.walk(gcs_dir):
        dirs[:] = [d for d in dirs if d != ".cache"]
        rel = os.path.relpath(root, gcs_dir)
        dst_root = tmp_dir if rel == "." else os.path.join(tmp_dir, rel)
        os.makedirs(dst_root, exist_ok=True)
        for fname in files:
            src_f = os.path.join(root, fname)
            dst_f = os.path.join(dst_root, fname)
            if not os.path.isfile(dst_f):
                copy_jobs.append((src_f, dst_f))

    def _copy_atomic(pair: tuple[str, str]) -> None:
        src_f, dst_f = pair
        tmp_f = f"{dst_f}.tmp"
        try:
            with open(src_f, "rb") as fin, open(tmp_f, "wb") as fout:
                while True:
                    buf = fin.read(8 * 1024 * 1024)
                    if not buf:
                        break
                    fout.write(buf)
            os.replace(tmp_f, dst_f)
        except Exception:
            if os.path.exists(tmp_f):
                try:
                    os.remove(tmp_f)
                except OSError:
                    pass
            raise

    if copy_jobs:
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
            list(pool.map(_copy_atomic, copy_jobs))

    with open(marker, "w", encoding="utf-8") as mf:
        mf.write(str(time.time()))

    stage_sec = round(time.time() - t_stage, 2)
    _LAST_COLD_START_TIMINGS["stageTmpSec"] = stage_sec
    _LAST_COLD_START_TIMINGS["stagedSubdir"] = local_subdir
    _LAST_COLD_START_TIMINGS["stagedFiles"] = len(copy_jobs)
    print(json.dumps({"event": "image_stage_tmp", "subdir": local_subdir, "files": len(copy_jobs), "elapsedSec": stage_sec}), flush=True)
    return tmp_dir


def assert_safe_public_url(raw_url: str, field_name: str = "url", allow_local_env: str = "") -> str:
    clean = str(raw_url or "").strip()
    parsed = urllib.parse.urlparse(clean)
    host = (parsed.hostname or "").lower()
    allow_local = bool(allow_local_env and os.getenv(allow_local_env, "false").lower() in ("1", "true", "yes"))
    is_local_host = host in ("localhost", "127.0.0.1")
    if parsed.scheme != "https" and not (allow_local and parsed.scheme == "http" and is_local_host):
        raise HTTPException(status_code=400, detail=f"URL inválida ou protocolo não permitido em {field_name} (use HTTPS).")
    if parsed.username or parsed.password:
        raise HTTPException(status_code=400, detail=f"Credenciais embutidas não permitidas em {field_name}.")
    if not allow_local:
        if host in ("localhost", "localhost.localdomain", "metadata.google.internal", "metadata", "169.254.169.254") or host.endswith((".local", ".internal", ".localhost")):
            raise HTTPException(status_code=400, detail=f"Host interno bloqueado em {field_name}.")
        try:
            infos = socket.getaddrinfo(host, None)
        except Exception:
            raise HTTPException(status_code=400, detail=f"Host inacessível em {field_name}: {host}")
        if not infos:
            raise HTTPException(status_code=400, detail=f"Host sem DNS em {field_name}: {host}")
        for info in infos:
            ip_str = info[4][0].split("%")[0]
            ip_obj = ipaddress.ip_address(ip_str)
            if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_multicast or ip_obj.is_reserved or ip_obj.is_unspecified:
                raise HTTPException(status_code=400, detail=f"IP privado/reservado bloqueado em {field_name}.")
    return clean


def ensure_local_sdxl_fp16(local_subdir: str, hf_repo: str) -> str:
    """Garante download limpo apenas dos pesos FP16 (6.95 GB) direto no bucket GCS sem symlinks."""
    local_dir = os.path.join(HF_HOME, local_subdir)
    complete_marker = os.path.join(local_dir, ".download_complete")
    unet_fp16 = os.path.join(local_dir, "unet", "diffusion_pytorch_model.fp16.safetensors")
    model_idx = os.path.join(local_dir, "model_index.json")
    if os.path.isfile(model_idx) and os.path.isfile(unet_fp16) and (
        os.path.isfile(complete_marker) or local_subdir == "image/sdxl-turbo"
    ):
        return local_dir

    from huggingface_hub import snapshot_download

    t_dl = time.time()
    os.makedirs(local_dir, exist_ok=True)
    print(
        json.dumps(
            {
                "severity": "INFO",
                "event": "image_hf_download_start",
                "repo": hf_repo,
                "localDir": local_dir,
            },
            ensure_ascii=False,
        ),
        flush=True,
    )
    snapshot_download(
        repo_id=hf_repo,
        local_dir=local_dir,
        allow_patterns=[
            "model_index.json",
            "scheduler/*.json",
            "text_encoder/config.json",
            "text_encoder/model.fp16.safetensors",
            "text_encoder_2/config.json",
            "text_encoder_2/model.fp16.safetensors",
            "tokenizer/*",
            "tokenizer_2/*",
            "unet/config.json",
            "unet/diffusion_pytorch_model.fp16.safetensors",
            "vae/config.json",
            "vae/diffusion_pytorch_model.fp16.safetensors",
        ],
        max_workers=4,
    )
    with open(complete_marker, "w", encoding="utf-8") as mf:
        mf.write(str(time.time()))
    dl_sec = round(time.time() - t_dl, 2)
    _LAST_COLD_START_TIMINGS["hfDownloadSec"] = dl_sec
    print(
        json.dumps(
            {
                "severity": "INFO",
                "event": "image_hf_download_done",
                "repo": hf_repo,
                "elapsedSec": dl_sec,
            },
            ensure_ascii=False,
        ),
        flush=True,
    )
    return local_dir


def get_image_pipeline(model_id: str):
    import torch
    from diffusers import AutoPipelineForText2Image, DPMSolverMultistepScheduler

    model_key = (model_id or "dreamshaper-xl-v2-turbo").strip().lower()
    if model_key in ("flux-1-schnell", "flux-1-dev"):
        hf_token = (os.getenv("HF_TOKEN") or os.getenv("HUGGING_FACE_HUB_TOKEN") or "").strip()
        flux_local = os.path.join(HF_HOME, "image", "flux-1-schnell", "model_index.json")
        if not hf_token and not os.path.isfile(flux_local):
            raise HTTPException(
                status_code=503,
                detail=(
                    f"Modelo '{model_key}' exige HF_TOKEN configurado no Cloud Run (repositório restrito no Hugging Face). "
                    "Use 'dreamshaper-xl-v2-turbo' ou 'realvisxl-v5-lightning' (modelos abertos em HD ativos na GPU)."
                ),
            )

    repo_map = {
        "dreamshaper-xl-v2-turbo": ("Lykon/dreamshaper-xl-v2-turbo", "image/dreamshaper-xl-v2-turbo"),
        "realvisxl-v5-lightning": ("SG161222/RealVisXL_V5.0_Lightning", "image/realvisxl-v5-lightning"),
        "sdxl-turbo": ("stabilityai/sdxl-turbo", "image/sdxl-turbo"),
        "z-image-turbo": ("stabilityai/sdxl-turbo", "image/sdxl-turbo"),
        "sd-3.5-medium": ("stabilityai/sdxl-turbo", "image/sdxl-turbo"),
        "flux-1-schnell": ("black-forest-labs/FLUX.1-schnell", "image/flux-1-schnell"),
        "flux-1-dev": ("black-forest-labs/FLUX.1-dev", "image/flux-1-dev"),
    }
    hf_repo, local_subdir = repo_map.get(
        model_key, ("Lykon/dreamshaper-xl-v2-turbo", "image/dreamshaper-xl-v2-turbo")
    )

    if hf_repo not in APPROVED_IMAGE_REPOS and not ALLOW_UNAPPROVED_MODEL_DOWNLOADS:
        raise HTTPException(
            status_code=503,
            detail=f"Modelo de imagem '{model_id}' ({hf_repo}) não está habilitado em APPROVED_IMAGE_REPOS na GPU.",
        )

    is_flux = "flux" in hf_repo.lower()
    is_sdxl_fp16 = not is_flux
    est_vram = 18.0 if is_flux else 7.8

    if hf_repo not in _IMAGE_PIPES:
        configure_cuda_optimizations()
        vram_manager.ensure_headroom(est_vram, protect_slot=("image", hf_repo))
        if is_sdxl_fp16:
            gcs_model_dir = ensure_local_sdxl_fp16(local_subdir, hf_repo)
            model_source = stage_gcs_model_to_tmp(gcs_model_dir, local_subdir)
            is_local = True
        else:
            model_source, is_local = resolve_local_or_hf(local_subdir, hf_repo)
            if is_local and local_subdir:
                model_source = stage_gcs_model_to_tmp(model_source, local_subdir)

        t_load_start = time.time()
        pipe = AutoPipelineForText2Image.from_pretrained(
            model_source,
            torch_dtype=(torch.bfloat16 if is_flux else torch.float16) if torch.cuda.is_available() else torch.float32,
            variant="fp16" if (is_sdxl_fp16 and torch.cuda.is_available()) else None,
            use_safetensors=True,
            low_cpu_mem_usage=True,
            cache_dir=HF_HOME,
            local_files_only=is_local,
        )
        if "dreamshaper-xl-v2-turbo" in hf_repo.lower():
            pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)
        elif "realvisxl" in hf_repo.lower():
            pipe.scheduler = DPMSolverMultistepScheduler.from_config(
                pipe.scheduler.config,
                algorithm_type="sde-dpmsolver++",
                use_karras_sigmas=True,
            )

        from_pretrained_sec = round(time.time() - t_load_start, 2)
        _LAST_COLD_START_TIMINGS["fromPretrainedSec"] = from_pretrained_sec
        print(
            json.dumps(
                {
                    "event": "image_from_pretrained",
                    "model": model_key,
                    "hfRepo": hf_repo,
                    "isLocal": is_local,
                    "elapsedSec": from_pretrained_sec,
                }
            ),
            flush=True,
        )
        t_cuda_start = time.time()
        if is_flux and torch.cuda.is_available() and hasattr(pipe, "enable_model_cpu_offload"):
            pipe.enable_model_cpu_offload()
        else:
            pipe = pipe.to("cuda" if torch.cuda.is_available() else "cpu")
        to_cuda_sec = round(time.time() - t_cuda_start, 2)
        _LAST_COLD_START_TIMINGS["toCudaSec"] = to_cuda_sec
        _LAST_COLD_START_TIMINGS["model"] = model_key
        _LAST_COLD_START_TIMINGS["recordedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        print(json.dumps({"event": "image_to_cuda", "model": model_key, "hfRepo": hf_repo, "elapsedSec": to_cuda_sec}), flush=True)
        try:
            if hasattr(pipe, "enable_vae_slicing"):
                pipe.enable_vae_slicing()
            if hasattr(pipe, "unet"):
                from diffusers.models.attention_processor import AttnProcessor2_0

                pipe.unet.set_attn_processor(AttnProcessor2_0())
        except Exception:
            pass
        _IMAGE_PIPES[hf_repo] = pipe
    vram_manager.touch("image", hf_repo, est_vram)
    return _IMAGE_PIPES[hf_repo], hf_repo


def get_tts_pipeline(_voice_id: str = "xtts-v2"):
    import torch
    from TTS.api import TTS

    model_name = "tts_models/multilingual/multi-dataset/xtts_v2"
    if model_name not in _TTS_CACHE:
        vram_manager.ensure_headroom(4.5, protect_slot=("tts", model_name))
        os.environ["COQUI_TOS_AGREED"] = "1"
        tts_local_dir = os.path.join(HF_HOME, "tts", "xtts-v2")
        if os.path.isdir(tts_local_dir) and os.path.isfile(os.path.join(tts_local_dir, "config.json")):
            staged_tts = stage_gcs_model_to_tmp(tts_local_dir, "tts/xtts-v2")
            tts = TTS(
                model_path=staged_tts,
                config_path=os.path.join(staged_tts, "config.json"),
            )
        else:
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
        "wan-2.1-t2v-1.3b": "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
        "wan-2.2-5b": "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
        "ltx-2.5": "Lightricks/LTX-Video",
        "hunyuanvideo-1.5": "tencent/HunyuanVideo",
        "cogvideox-5b": "THUDM/CogVideoX-2b",
    }.get(model_id, "Wan-AI/Wan2.1-T2V-1.3B-Diffusers")

    if hf_repo not in APPROVED_VIDEO_REPOS and not ALLOW_UNAPPROVED_MODEL_DOWNLOADS:
        raise HTTPException(
            status_code=503,
            detail=f"Modelo de vídeo '{model_id}' ({hf_repo}) ainda não está habilitado neste worker GPU. Configure APPROVED_VIDEO_REPOS para liberar.",
        )

    if hf_repo not in _VIDEO_PIPES:
        vram_manager.ensure_headroom(14.0, protect_slot=("video", hf_repo))
        pipe = DiffusionPipeline.from_pretrained(
            hf_repo,
            torch_dtype=torch.bfloat16 if torch.cuda.is_available() else torch.float32,
            cache_dir=HF_HOME,
        )
        if torch.cuda.is_available() and hasattr(pipe, "enable_model_cpu_offload"):
            pipe.enable_model_cpu_offload()
        else:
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
    "video": [
        {"id": "wan-2.1-t2v-1.3b", "label": "Wan 2.1 T2V (1.3B · Apache 2.0)", "vramGb": 12},
    ],
    "image": [
        {"id": "dreamshaper-xl-v2-turbo", "label": "DreamShaper XL v2 Turbo (HD · 3D + Cinema + Ilustração · ~2.5s)", "vramGb": 7.8},
        {"id": "realvisxl-v5-lightning", "label": "RealVisXL V5.0 Lightning (HD · Fotorrealismo · ~2.5s)", "vramGb": 7.8},
        {"id": "sdxl-turbo", "label": "SDXL-Turbo (FP16 · Rascunho ~1.5s)", "vramGb": 7},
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

    human_message = (
        f"[{task_label}{test_part}{batch_part}{scene_part}] "
        f"{action_label} {generation_type} ({model_id}){gpu_part}{brand_part}"
    )

    payload = {
        "severity": "ERROR" if status == "error" else "INFO",
        "message": human_message,
        "event": "ai_media_generation",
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
    if not SHARED_SECRET:
        if os.getenv("ALLOW_INSECURE_DEV_AUTH", "false").lower() in ("1", "true", "yes"):
            return
        raise HTTPException(status_code=503, detail="WORKER_SHARED_SECRET not configured")
    if not hmac.compare_digest(x_worker_secret or "", SHARED_SECRET):
        raise HTTPException(status_code=401, detail="Unauthorized")


class TtsRequest(BaseModel):
    text: str
    voice: str = "xtts-v2"
    referenceAudioUrl: str | None = None
    uploadSignedUrl: str | None = None
    uploadContentType: str | None = None
    jobContext: dict | None = None


class ImageRequest(BaseModel):
    prompt: str
    negativePrompt: str | None = None
    model: str = "dreamshaper-xl-v2-turbo"
    aspectRatio: str = "9:16"
    outputFormat: str = "webp"
    uploadSignedUrl: str | None = None
    uploadContentType: str | None = None
    jobContext: dict | None = None


class VideoRequest(BaseModel):
    prompt: str
    model: str = "wan-2.2-5b"
    durationSec: float = 4.0
    uploadSignedUrl: str | None = None
    uploadContentType: str | None = None
    jobContext: dict | None = None


class LipSyncRequest(BaseModel):
    videoUrl: str
    audioUrl: str
    model: str = "latentsync-1.6"
    uploadSignedUrl: str | None = None
    uploadContentType: str | None = None
    jobContext: dict | None = None


class FaceSwapRequest(BaseModel):
    sourceFaceUrl: str
    targetVideoUrl: str
    model: str = "facefusion-3"
    enhanceFace: bool = True
    uploadSignedUrl: str | None = None
    uploadContentType: str | None = None
    jobContext: dict | None = None


def _collect_runtime_telemetry() -> dict:
    rss_mb = None
    try:
        with open("/proc/self/status", "r", encoding="utf-8") as f:
            for line in f:
                if line.startswith("VmRSS:"):
                    rss_kb = int(line.split()[1])
                    rss_mb = round(rss_kb / 1024.0, 1)
                    break
    except Exception:
        pass

    host_ram_total_gb = None
    host_ram_used_gb = None
    try:
        meminfo: dict[str, int] = {}
        with open("/proc/meminfo", "r", encoding="utf-8") as f:
            for line in f:
                parts = line.split()
                if len(parts) >= 2:
                    meminfo[parts[0].rstrip(":")] = int(parts[1])
        total_kb = meminfo.get("MemTotal", 0)
        avail_kb = meminfo.get("MemAvailable", meminfo.get("MemFree", 0))
        if total_kb > 0:
            host_ram_total_gb = round(total_kb / 1024.0 / 1024.0, 2)
            host_ram_used_gb = round((total_kb - avail_kb) / 1024.0 / 1024.0, 2)
    except Exception:
        pass

    tmpfs_used_gb = None
    tmpfs_free_gb = None
    try:
        du = shutil.disk_usage("/tmp")
        tmpfs_used_gb = round(du.used / (1024 ** 3), 2)
        tmpfs_free_gb = round(du.free / (1024 ** 3), 2)
    except Exception:
        pass

    cpu_load_1m = None
    try:
        cpu_load_1m = round(os.getloadavg()[0], 2)
    except Exception:
        pass

    cuda_allocated_gb = None
    cuda_reserved_gb = None
    try:
        import torch
        if torch.cuda.is_available():
            cuda_allocated_gb = round(torch.cuda.memory_allocated() / (1024 ** 3), 2)
            cuda_reserved_gb = round(torch.cuda.memory_reserved() / (1024 ** 3), 2)
    except Exception:
        pass

    now_ts = time.time()
    if now_ts - float(_NVIDIA_SMI_CACHE.get("ts", 0.0)) > 3.0:
        smi_data: dict = {}
        try:
            proc = subprocess.run(
                ["nvidia-smi", "--query-gpu=utilization.gpu,temperature.gpu", "--format=csv,noheader,nounits"],
                capture_output=True,
                text=True,
                timeout=2,
            )
            if proc.returncode == 0 and proc.stdout.strip():
                vals = [v.strip() for v in proc.stdout.strip().splitlines()[0].split(",")]
                if len(vals) >= 2:
                    smi_data = {"gpuUtilPct": float(vals[0]), "gpuTempC": float(vals[1])}
        except Exception:
            pass
        _NVIDIA_SMI_CACHE["ts"] = now_ts
        _NVIDIA_SMI_CACHE["data"] = smi_data

    return {
        "service": os.getenv("K_SERVICE", "ai-media-worker"),
        "revision": os.getenv("K_REVISION", "local"),
        "uptimeSec": round(now_ts - _SERVICE_START_TIME, 1),
        "activeRequests": _ACTIVE_REQUESTS,
        "processRssMb": rss_mb,
        "hostRamUsedGb": host_ram_used_gb,
        "hostRamTotalGb": host_ram_total_gb,
        "tmpfsUsedGb": tmpfs_used_gb,
        "tmpfsFreeGb": tmpfs_free_gb,
        "cpuLoad1m": cpu_load_1m,
        "cudaAllocatedGb": cuda_allocated_gb,
        "cudaReservedGb": cuda_reserved_gb,
        "xttsLatentsCachedCount": len(_XTTS_SPEAKER_LATENTS_CACHE),
        "lastColdStartTimings": _LAST_COLD_START_TIMINGS or None,
        **(_NVIDIA_SMI_CACHE.get("data") or {}),
    }


@app.get("/health")
def health():
    return {
        "ok": True,
        "worker": "ai-media-worker",
        "gpuModel": "nvidia-l4",
        "vramGb": 24,
        "scaleToZero": True,
        "modelsCacheDir": HF_HOME,
        "modelsCacheMounted": os.path.isdir(HF_HOME),
        "vram": vram_manager.snapshot(),
        "allowUnapprovedDownloads": ALLOW_UNAPPROVED_MODEL_DOWNLOADS,
        "approvedImageRepos": sorted(APPROVED_IMAGE_REPOS),
        "telemetry": _collect_runtime_telemetry(),
    }


@app.get("/models")
def list_models():
    return {
        "ok": True,
        "worker": "ai-media-worker",
        "gpuModel": "nvidia-l4",
        "modelsCacheDir": HF_HOME,
        "catalog": OPEN_SOURCE_MODELS_CATALOG,
    }


@app.post("/llm/generate")
def llm_deprecated():
    raise HTTPException(
        status_code=410,
        detail="O motor LLM foi migrado para o serviço dedicado ai-llm-worker (vLLM). Configure OSS_LLM_BASE_URL.",
    )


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
    ref_url = (req.referenceAudioUrl or "").strip()
    if ref_url:
        assert_safe_public_url(ref_url, "referenceAudioUrl")
    if req.uploadSignedUrl:
        assert_safe_public_url(req.uploadSignedUrl, "uploadSignedUrl", allow_local_env="ALLOW_LOCAL_SIGNED_URL")
    t0 = time.time()
    log_gpu_event("tts", req.voice, "coqui-xtts-v2", "started", {"textLength": len(cleaned_text), "hasReferenceAudio": bool(req.referenceAudioUrl)}, req.jobContext)
    try:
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

        latent_cache_hit = False
        with tempfile.TemporaryDirectory() as tmpdir:
            out_wav = os.path.join(tmpdir, "out.wav")
            ref_key = hashlib.sha1(ref_url.encode("utf-8")).hexdigest() if ref_url else ""
            cached_latents = _get_cached_speaker_latents(ref_key) if ref_key else None

            with _GPU_LOCK:
                tts, model_name = get_tts_pipeline(req.voice)
                with torch.inference_mode():
                    if ref_url:
                        xtts_model = getattr(getattr(tts, "synthesizer", None), "tts_model", None)
                        can_fast_clone = bool(
                            xtts_model is not None
                            and hasattr(xtts_model, "get_conditioning_latents")
                            and hasattr(xtts_model, "inference")
                        )
                        if can_fast_clone:
                            if cached_latents is not None:
                                gpt_cond_latent, speaker_embedding = cached_latents
                                latent_cache_hit = True
                            else:
                                safe_ref_url = assert_safe_public_url(ref_url, "referenceAudioUrl")
                                ref_wav = os.path.join(tmpdir, "ref.wav")
                                urllib.request.urlretrieve(safe_ref_url, ref_wav)
                                gpt_cond_latent, speaker_embedding = xtts_model.get_conditioning_latents(audio_path=[ref_wav])
                                _set_cached_speaker_latents(ref_key, (gpt_cond_latent, speaker_embedding))
                            out = xtts_model.inference(
                                text=cleaned_text,
                                language="pt",
                                gpt_cond_latent=gpt_cond_latent,
                                speaker_embedding=speaker_embedding,
                            )
                            sf.write(out_wav, out["wav"], 24000)
                        else:
                            safe_ref_url = assert_safe_public_url(ref_url, "referenceAudioUrl")
                            ref_wav = os.path.join(tmpdir, "ref.wav")
                            urllib.request.urlretrieve(safe_ref_url, ref_wav)
                            tts.tts_to_file(text=cleaned_text, speaker_wav=ref_wav, language="pt", split_sentences=True, file_path=out_wav)
                    else:
                        tts.tts_to_file(text=cleaned_text, speaker=speaker_name, language="pt", split_sentences=True, file_path=out_wav)
            data, sr = sf.read(out_wav)
            duration_sec = round(len(data) / float(sr), 3)
            with open(out_wav, "rb") as f:
                wav_bytes = f.read()
    except HTTPException:
        raise
    except Exception as exc:
        log_gpu_event("tts", req.voice, "coqui-xtts-v2", "error", {"error": str(exc)[:300], "gpuSeconds": round(max(0.0, time.time() - t0), 3)}, req.jobContext)
        raise

    gpu_seconds = round(max(0.1, time.time() - t0), 3)
    log_gpu_event(
        "tts",
        req.voice,
        "coqui-xtts-v2",
        "completed",
        {
            "gpuSeconds": gpu_seconds,
            "durationSec": duration_sec,
            "hfRepo": model_name,
            "speakerEmbeddingCached": latent_cache_hit,
            "uploadedDirect": bool(req.uploadSignedUrl),
        },
        req.jobContext,
    )

    if req.uploadSignedUrl:
        used_mime = req.uploadContentType or "audio/wav"
        upload_bytes_to_signed_url(req.uploadSignedUrl, wav_bytes, used_mime)
        return {
            "ok": True,
            "engine": f"xtts-v2 ({speaker_name})",
            "hfRepo": model_name,
            "durationSec": duration_sec,
            "speakerEmbeddingCached": latent_cache_hit,
            "uploadedDirect": True,
            "bytes": len(wav_bytes),
            "contentType": used_mime,
            "gpuModel": "nvidia-l4",
            "gpuSeconds": gpu_seconds,
        }

    b64 = base64.b64encode(wav_bytes).decode("utf-8")
    return {
        "ok": True,
        "engine": f"xtts-v2 ({speaker_name})",
        "hfRepo": model_name,
        "durationSec": duration_sec,
        "speakerEmbeddingCached": latent_cache_hit,
        "audioDataUrl": f"data:audio/wav;base64,{b64}",
        "gpuModel": "nvidia-l4",
        "gpuSeconds": gpu_seconds,
    }


@app.post("/image/generate")
def generate_image(req: ImageRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    if req.uploadSignedUrl:
        assert_safe_public_url(req.uploadSignedUrl, "uploadSignedUrl", allow_local_env="ALLOW_LOCAL_SIGNED_URL")
    t0 = time.time()
    log_gpu_event("image", req.model, "diffusers", "started", {"aspectRatio": req.aspectRatio}, req.jobContext)
    try:
        import torch

        with _GPU_LOCK:
            pipe, hf_repo = get_image_pipeline(req.model)
            width, height = (768, 1344) if req.aspectRatio == "9:16" else (1344, 768) if req.aspectRatio == "16:9" else (1024, 1024)
            neg_prompt = (req.negativePrompt or "").strip() or DEFAULT_NEGATIVE_PROMPT
            repo_lower = hf_repo.lower()
            with torch.inference_mode():
                if "sdxl-turbo" in repo_lower:
                    width, height = (512, 896) if req.aspectRatio == "9:16" else (896, 512) if req.aspectRatio == "16:9" else (512, 512)
                    image = pipe(prompt=req.prompt, num_inference_steps=4, guidance_scale=0.0, width=width, height=height).images[0]
                elif "dreamshaper-xl-v2-turbo" in repo_lower:
                    image = pipe(
                        prompt=req.prompt,
                        negative_prompt=neg_prompt,
                        num_inference_steps=6,
                        guidance_scale=2.0,
                        width=width,
                        height=height,
                    ).images[0]
                elif "realvisxl" in repo_lower:
                    image = pipe(
                        prompt=req.prompt,
                        negative_prompt=neg_prompt,
                        num_inference_steps=6,
                        guidance_scale=1.5,
                        width=width,
                        height=height,
                    ).images[0]
                elif "flux" in repo_lower:
                    image = pipe(
                        prompt=req.prompt,
                        num_inference_steps=4,
                        guidance_scale=0.0,
                        max_sequence_length=256,
                        width=width,
                        height=height,
                    ).images[0]
                else:
                    image = pipe(
                        prompt=req.prompt,
                        negative_prompt=neg_prompt,
                        num_inference_steps=6,
                        guidance_scale=2.0,
                        width=width,
                        height=height,
                    ).images[0]
    except HTTPException:
        raise
    except Exception as exc:
        log_gpu_event("image", req.model, "diffusers", "error", {"error": str(exc)[:300], "gpuSeconds": round(max(0.0, time.time() - t0), 3)}, req.jobContext)
        raise HTTPException(
            status_code=500,
            detail=f"Erro ao gerar imagem ({req.model}): {str(exc)[:300]}",
        )

    fmt = (req.outputFormat or "webp").strip().lower()
    buf = io.BytesIO()
    if fmt == "webp":
        image.save(buf, format="WEBP", quality=90, method=4)
        default_mime = "image/webp"
    elif fmt in ("jpeg", "jpg"):
        image.convert("RGB").save(buf, format="JPEG", quality=92, optimize=True)
        default_mime = "image/jpeg"
    else:
        image.save(buf, format="PNG")
        default_mime = "image/png"

    raw_bytes = buf.getvalue()
    gpu_seconds = round(max(0.1, time.time() - t0), 3)
    log_gpu_event(
        "image",
        req.model,
        "diffusers",
        "completed",
        {"gpuSeconds": gpu_seconds, "hfRepo": hf_repo, "outputFormat": fmt, "uploadedDirect": bool(req.uploadSignedUrl)},
        req.jobContext,
    )

    if req.uploadSignedUrl:
        used_mime = req.uploadContentType or default_mime
        upload_bytes_to_signed_url(req.uploadSignedUrl, raw_bytes, used_mime)
        return {
            "ok": True,
            "model": req.model,
            "hfRepo": hf_repo,
            "gpuModel": "nvidia-l4",
            "gpuSeconds": gpu_seconds,
            "uploadedDirect": True,
            "bytes": len(raw_bytes),
            "contentType": used_mime,
        }

    b64 = base64.b64encode(raw_bytes).decode("utf-8")
    return {
        "ok": True,
        "model": req.model,
        "hfRepo": hf_repo,
        "gpuModel": "nvidia-l4",
        "gpuSeconds": gpu_seconds,
        "imageDataUrl": f"data:{default_mime};base64,{b64}",
    }


@app.post("/video/generate")
def generate_video(req: VideoRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    if req.uploadSignedUrl:
        assert_safe_public_url(req.uploadSignedUrl, "uploadSignedUrl", allow_local_env="ALLOW_LOCAL_SIGNED_URL")
    t0 = time.time()
    log_gpu_event("video", req.model, "diffusers-video", "started", {"durationSec": req.durationSec}, req.jobContext)
    try:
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
                video_bytes = f.read()
        finally:
            if os.path.exists(out_path):
                os.remove(out_path)
    except HTTPException:
        raise
    except Exception as exc:
        log_gpu_event("video", req.model, "diffusers-video", "error", {"error": str(exc)[:300], "gpuSeconds": round(max(0.0, time.time() - t0), 3)}, req.jobContext)
        raise

    gpu_seconds = round(max(0.1, time.time() - t0), 3)
    log_gpu_event("video", req.model, "diffusers-video", "completed", {"gpuSeconds": gpu_seconds, "hfRepo": hf_repo, "uploadedDirect": bool(req.uploadSignedUrl)}, req.jobContext)

    if req.uploadSignedUrl:
        used_mime = req.uploadContentType or "video/mp4"
        upload_bytes_to_signed_url(req.uploadSignedUrl, video_bytes, used_mime)
        return {
            "ok": True,
            "model": req.model,
            "hfRepo": hf_repo,
            "durationSec": req.durationSec,
            "uploadedDirect": True,
            "bytes": len(video_bytes),
            "contentType": used_mime,
            "gpuModel": "nvidia-l4",
            "gpuSeconds": gpu_seconds,
        }

    b64 = base64.b64encode(video_bytes).decode("utf-8")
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
    if req.uploadSignedUrl:
        assert_safe_public_url(req.uploadSignedUrl, "uploadSignedUrl", allow_local_env="ALLOW_LOCAL_SIGNED_URL")
    t0 = time.time()
    log_gpu_event("lipsync", req.model, "latentsync-cli", "started", None, req.jobContext)
    try:
        safe_video_url = assert_safe_public_url(req.videoUrl, "videoUrl")
        safe_audio_url = assert_safe_public_url(req.audioUrl, "audioUrl")
        with tempfile.TemporaryDirectory() as tmpdir:
            in_video = os.path.join(tmpdir, "in.mp4")
            in_audio = os.path.join(tmpdir, "in.wav")
            out_video = os.path.join(tmpdir, "out.mp4")
            urllib.request.urlretrieve(safe_video_url, in_video)
            urllib.request.urlretrieve(safe_audio_url, in_audio)
            with _GPU_LOCK:
                vram_manager.evict_all()
                run_external_media_cmd(
                    "LATENTSYNC_CMD",
                    {"video": in_video, "audio": in_audio, "output": out_video, "model": req.model},
                    f"LipSync ({req.model})",
                )
            with open(out_video, "rb") as f:
                video_bytes = f.read()
    except HTTPException:
        raise
    except Exception as exc:
        log_gpu_event("lipsync", req.model, "latentsync-cli", "error", {"error": str(exc)[:300], "gpuSeconds": round(max(0.0, time.time() - t0), 3)}, req.jobContext)
        raise

    gpu_seconds = round(max(0.1, time.time() - t0), 3)
    log_gpu_event("lipsync", req.model, "latentsync-cli", "completed", {"gpuSeconds": gpu_seconds, "uploadedDirect": bool(req.uploadSignedUrl)}, req.jobContext)
    if req.uploadSignedUrl:
        used_mime = req.uploadContentType or "video/mp4"
        upload_bytes_to_signed_url(req.uploadSignedUrl, video_bytes, used_mime)
        return {
            "ok": True,
            "model": req.model,
            "uploadedDirect": True,
            "bytes": len(video_bytes),
            "contentType": used_mime,
            "gpuModel": "nvidia-l4",
            "gpuSeconds": gpu_seconds,
        }

    return {
        "ok": True,
        "model": req.model,
        "videoDataUrl": f"data:video/mp4;base64,{base64.b64encode(video_bytes).decode('utf-8')}",
        "gpuModel": "nvidia-l4",
        "gpuSeconds": gpu_seconds,
    }


@app.post("/faceswap/video")
def faceswap_video(req: FaceSwapRequest, x_worker_secret: str | None = Header(default=None)):
    check_auth(x_worker_secret)
    if req.uploadSignedUrl:
        assert_safe_public_url(req.uploadSignedUrl, "uploadSignedUrl", allow_local_env="ALLOW_LOCAL_SIGNED_URL")
    t0 = time.time()
    log_gpu_event("faceswap", req.model, "facefusion-cli", "started", {"enhanceFace": req.enhanceFace}, req.jobContext)
    try:
        safe_face_url = assert_safe_public_url(req.sourceFaceUrl, "sourceFaceUrl")
        safe_target_url = assert_safe_public_url(req.targetVideoUrl, "targetVideoUrl")
        with tempfile.TemporaryDirectory() as tmpdir:
            src_face = os.path.join(tmpdir, "face.png")
            tgt_video = os.path.join(tmpdir, "target.mp4")
            out_video = os.path.join(tmpdir, "out.mp4")
            urllib.request.urlretrieve(safe_face_url, src_face)
            urllib.request.urlretrieve(safe_target_url, tgt_video)
            with _GPU_LOCK:
                vram_manager.evict_all()
                run_external_media_cmd(
                    "FACEFUSION_CMD",
                    {"face": src_face, "video": tgt_video, "output": out_video, "model": req.model},
                    f"FaceSwap ({req.model})",
                )
            with open(out_video, "rb") as f:
                video_bytes = f.read()
    except HTTPException:
        raise
    except Exception as exc:
        log_gpu_event("faceswap", req.model, "facefusion-cli", "error", {"error": str(exc)[:300], "gpuSeconds": round(max(0.0, time.time() - t0), 3)}, req.jobContext)
        raise

    gpu_seconds = round(max(0.1, time.time() - t0), 3)
    log_gpu_event("faceswap", req.model, "facefusion-cli", "completed", {"gpuSeconds": gpu_seconds, "enhanceFace": req.enhanceFace, "uploadedDirect": bool(req.uploadSignedUrl)}, req.jobContext)
    if req.uploadSignedUrl:
        used_mime = req.uploadContentType or "video/mp4"
        upload_bytes_to_signed_url(req.uploadSignedUrl, video_bytes, used_mime)
        return {
            "ok": True,
            "model": req.model,
            "enhanceFace": req.enhanceFace,
            "uploadedDirect": True,
            "bytes": len(video_bytes),
            "contentType": used_mime,
            "gpuModel": "nvidia-l4",
            "gpuSeconds": gpu_seconds,
        }

    return {
        "ok": True,
        "model": req.model,
        "enhanceFace": req.enhanceFace,
        "videoDataUrl": f"data:video/mp4;base64,{base64.b64encode(video_bytes).decode('utf-8')}",
        "gpuModel": "nvidia-l4",
        "gpuSeconds": gpu_seconds,
    }
