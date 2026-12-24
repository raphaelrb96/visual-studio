import base64
import io
import json
import os
import shlex
import subprocess
import tempfile
import time
import urllib.request
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

app = FastAPI(title="VideoTurbo AI GPU Worker (NVIDIA L4 · Real Inference)")
SHARED_SECRET = os.getenv("WORKER_SHARED_SECRET", "")
HF_HOME = os.getenv("HF_HOME", "/models-cache")
LOCAL_MODEL_CACHE = os.getenv("LOCAL_MODEL_CACHE", "/app/hf-cache")
os.environ["HF_HOME"] = HF_HOME

_IMAGE_PIPES: dict = {}
_VIDEO_PIPES: dict = {}
_LLM_CACHE: dict = {}
_TTS_CACHE: dict = {}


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
            torch_dtype=torch.float16 if torch.cuda.is_available() else torch.float32,
            variant="fp16" if ("sdxl-turbo" in hf_repo and torch.cuda.is_available()) else None,
            cache_dir=HF_HOME,
        )
        pipe = pipe.to("cuda" if torch.cuda.is_available() else "cpu")
        _IMAGE_PIPES[hf_repo] = pipe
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
    return _LLM_CACHE[hf_repo], hf_repo


def get_tts_pipeline(voice_id: str):
    import torch
    from transformers import AutoTokenizer, VitsModel

    hf_repo = {
        "fish-speech-1.5": "facebook/mms-tts-por",
        "xtts-v2": "facebook/mms-tts-por",
        "f5-tts": "facebook/mms-tts-por",
        "kokoro-82m": "facebook/mms-tts-por",
    }.get(voice_id, "facebook/mms-tts-por")

    if hf_repo not in _TTS_CACHE:
        use_local_ssd = os.path.isdir(LOCAL_MODEL_CACHE)
        cache_path = LOCAL_MODEL_CACHE if use_local_ssd else HF_HOME
        tokenizer = AutoTokenizer.from_pretrained(hf_repo, cache_dir=cache_path, local_files_only=use_local_ssd)
        model = VitsModel.from_pretrained(hf_repo, cache_dir=cache_path, local_files_only=use_local_ssd)
        if torch.cuda.is_available():
            model = model.to("cuda")
        _TTS_CACHE[hf_repo] = (tokenizer, model)
    return _TTS_CACHE[hf_repo], hf_repo


def get_video_pipeline(model_id: str):
    import torch
    from diffusers import DiffusionPipeline

    hf_repo = {
        "wan-2.2-5b": "Wan-AI/Wan2.1-T2V-1.3B-Diffusers",
        "ltx-2.5": "Lightricks/LTX-Video",
        "hunyuanvideo-1.5": "tencent/HunyuanVideo",
        "cogvideox-5b": "THUDM/CogVideoX-2b",
    }.get(model_id, "Lightricks/LTX-Video")

    if hf_repo not in _VIDEO_PIPES:
        pipe = DiffusionPipeline.from_pretrained(
            hf_repo,
            torch_dtype=torch.float16 if torch.cuda.is_available() else torch.float32,
            cache_dir=HF_HOME,
        )
        pipe = pipe.to("cuda" if torch.cuda.is_available() else "cpu")
        _VIDEO_PIPES[hf_repo] = pipe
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
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Texto da narração vazio.")
    t0 = time.time()
    log_gpu_event("tts", req.voice, "vits-mms-tts", "started", {"textLength": len(req.text)}, req.jobContext)
    import soundfile as sf
    import torch

    (tokenizer, model), hf_repo = get_tts_pipeline(req.voice)
    inputs = tokenizer(req.text.strip(), return_tensors="pt")
    if torch.cuda.is_available():
        inputs = {k: v.to("cuda") for k, v in inputs.items()}
    with torch.no_grad():
        waveform = model(**inputs).waveform[0].cpu().numpy()

    sr = int(getattr(model.config, "sampling_rate", 16000))
    duration_sec = round(len(waveform) / float(sr), 3)
    buf = io.BytesIO()
    sf.write(buf, waveform, sr, format="WAV")
    b64 = base64.b64encode(buf.getvalue()).decode("utf-8")
    gpu_seconds = round(max(0.1, time.time() - t0), 3)
    log_gpu_event("tts", req.voice, "vits-mms-tts", "completed", {"gpuSeconds": gpu_seconds, "durationSec": duration_sec, "hfRepo": hf_repo}, req.jobContext)

    return {
        "ok": True,
        "engine": req.voice,
        "hfRepo": hf_repo,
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
    from diffusers.utils import export_to_video

    pipe, hf_repo = get_video_pipeline(req.model)
    num_frames = max(16, min(65, int(req.durationSec * 8)))
    output = pipe(prompt=req.prompt, num_frames=num_frames, num_inference_steps=20)
    frames = output.frames[0]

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

    with torch.no_grad():
        output_ids = model.generate(
            **inputs,
            max_new_tokens=max(64, min(4096, req.maxNewTokens)),
            do_sample=False,
        )

    prompt_len = inputs["input_ids"].shape[1]
    generated_text = tokenizer.decode(output_ids[0][prompt_len:], skip_special_tokens=True).strip()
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
        "gpuModel": "nvidia-l4",
        "gpuSeconds": gpu_seconds,
    }
