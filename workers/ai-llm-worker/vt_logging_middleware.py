"""
Pure ASGI structured logging middleware for vLLM OpenAI-compatible server (ai-llm-worker).
Reads base64-encoded UTF-8 JSON from `x-vt-job-context` header and emits single-line
Cloud Logging JSON entries compatible with the legacy ai-gpu-worker log schema.
Never buffers SSE/streaming responses and never raises exceptions into request flow.
"""

import base64
import json
import os
import time
from typing import Any, Dict, Optional

_ACTIVE_REQUESTS = 0
_SKIP_PATHS = {
    "/health",
    "/ping",
    "/metrics",
    "/v1/models",
    "/version",
    "/openapi.json",
    "/docs",
    "/redoc",
    "/favicon.ico",
}
_MAX_OBSERVED_JSON_BYTES = 262_144


def _decode_job_context(headers: list) -> Dict[str, Any]:
    raw_b64 = b""
    for k, v in headers:
        if k.lower() == b"x-vt-job-context":
            raw_b64 = v
            break
    if not raw_b64:
        return {}
    try:
        decoded = base64.b64decode(raw_b64).decode("utf-8", errors="ignore")
        parsed = json.loads(decoded)
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}


def _build_prefix(ctx: Dict[str, Any], path: str) -> str:
    task_label = str(ctx.get("taskLabel") or ctx.get("feature") or "").strip()
    if not task_label:
        task_label = "LLM · " + path.strip("/")
    parts = [task_label]
    b_idx = ctx.get("batchIndex")
    b_tot = ctx.get("batchTotal")
    if b_idx is not None and b_tot is not None:
        parts.append(f"Lote {b_idx}/{b_tot}")
    scene_range = str(ctx.get("sceneRange") or "").strip()
    if scene_range:
        parts.append(f"Cenas {scene_range}")
    return "[" + " · ".join(parts) + "]"


def _emit_structured_log(
    severity: str,
    status: str,
    ctx: Dict[str, Any],
    path: str,
    extra: Optional[Dict[str, Any]] = None,
) -> None:
    try:
        extra = extra or {}
        model = str(extra.get("model") or ctx.get("modelRequested") or os.getenv("SERVED_MODEL_NAME", "qwen2.5-7b-instruct"))
        brand_id = str(ctx.get("brandId") or "").strip()
        prefix = _build_prefix(ctx, path)
        gpu_sec = extra.get("gpuSeconds")
        status_code = extra.get("statusCode")

        if status == "started":
            msg = f"{prefix} Iniciando llm ({model})"
            if brand_id:
                msg += f" · brand={brand_id}"
        elif status == "completed":
            msg = f"{prefix} Concluído llm ({model})"
            if gpu_sec is not None:
                msg += f" em {gpu_sec}s"
            pt = extra.get("promptTokens")
            ct = extra.get("completionTokens")
            cached = extra.get("cachedTokens")
            if pt is not None or ct is not None:
                msg += f" · tok={pt or 0}+{ct or 0}"
                if cached:
                    msg += f" (cache={cached})"
            if status_code is not None:
                msg += f" · HTTP {status_code}"
            if brand_id:
                msg += f" · brand={brand_id}"
        else:
            err_detail = str(extra.get("errorDetail") or "falha").strip()[:220]
            msg = f"{prefix} Erro llm ({model})"
            if status_code is not None:
                msg += f" HTTP {status_code}"
            if gpu_sec is not None:
                msg += f" em {gpu_sec}s"
            msg += f" · {err_detail}"
            if brand_id:
                msg += f" · brand={brand_id}"

        record: Dict[str, Any] = {
            "severity": severity,
            "event": "ai_llm_generation",
            "worker": "ai-llm-worker",
            "service": os.getenv("K_SERVICE", "ai-llm-worker"),
            "revision": os.getenv("K_REVISION", "local"),
            "generationType": "llm",
            "status": status,
            "path": path,
            "model": model,
            "stage": ctx.get("stage") or ctx.get("workerStage"),
            "taskLabel": ctx.get("taskLabel") or ctx.get("feature"),
            "batchIndex": ctx.get("batchIndex"),
            "batchTotal": ctx.get("batchTotal"),
            "sceneRange": ctx.get("sceneRange"),
            "planId": ctx.get("planId"),
            "jobId": ctx.get("jobId"),
            "brandId": brand_id or None,
            "schemaName": ctx.get("schemaName"),
            "activeRequests": _ACTIVE_REQUESTS,
            "message": msg,
        }
        record.update(extra)
        # Remove None keys for cleaner Cloud Logging payloads
        cleaned = {k: v for k, v in record.items() if v is not None}
        print(json.dumps(cleaned, ensure_ascii=False), flush=True)
    except Exception:
        pass


class StructuredJobLogMiddleware:
    """Pure ASGI middleware compatible with vLLM `--middleware`."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        global _ACTIVE_REQUESTS
        if scope.get("type") != "http":
            return await self.app(scope, receive, send)

        path = str(scope.get("path") or "")
        method = str(scope.get("method") or "").upper()
        if path in _SKIP_PATHS or method == "OPTIONS":
            return await self.app(scope, receive, send)

        ctx = _decode_job_context(scope.get("headers") or [])
        t0 = time.monotonic()
        status_code = 500
        is_json_response = False
        body_buf = bytearray()
        body_overflow = False

        _ACTIVE_REQUESTS += 1
        _emit_structured_log("INFO", "started", ctx, path)

        async def send_wrapper(message):
            nonlocal status_code, is_json_response, body_overflow
            try:
                msg_type = message.get("type")
                if msg_type == "http.response.start":
                    status_code = int(message.get("status") or 200)
                    resp_headers = message.get("headers") or []
                    for hk, hv in resp_headers:
                        if hk.lower() == b"content-type":
                            is_json_response = b"application/json" in hv.lower()
                            break
                elif msg_type == "http.response.body" and is_json_response and not body_overflow:
                    chunk = message.get("body") or b""
                    if chunk:
                        if len(body_buf) + len(chunk) <= _MAX_OBSERVED_JSON_BYTES:
                            body_buf.extend(chunk)
                        else:
                            body_overflow = True
            except Exception:
                pass
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        except Exception as exc:
            gpu_seconds = round(max(0.0, time.monotonic() - t0), 3)
            _ACTIVE_REQUESTS = max(0, _ACTIVE_REQUESTS - 1)
            _emit_structured_log(
                "ERROR",
                "error",
                ctx,
                path,
                {
                    "statusCode": 500,
                    "gpuSeconds": gpu_seconds,
                    "errorDetail": str(exc)[:300],
                },
            )
            raise

        gpu_seconds = round(max(0.0, time.monotonic() - t0), 3)
        _ACTIVE_REQUESTS = max(0, _ACTIVE_REQUESTS - 1)

        extra: Dict[str, Any] = {
            "statusCode": status_code,
            "gpuSeconds": gpu_seconds,
        }
        if is_json_response and not body_overflow and body_buf:
            try:
                payload = json.loads(bytes(body_buf).decode("utf-8", errors="ignore"))
                if isinstance(payload, dict):
                    if payload.get("model"):
                        extra["model"] = str(payload.get("model"))
                    usage = payload.get("usage")
                    if isinstance(usage, dict):
                        if usage.get("prompt_tokens") is not None:
                            extra["promptTokens"] = int(usage["prompt_tokens"])
                        if usage.get("completion_tokens") is not None:
                            extra["completionTokens"] = int(usage["completion_tokens"])
                        if usage.get("total_tokens") is not None:
                            extra["totalTokens"] = int(usage["total_tokens"])
                        ptd = usage.get("prompt_tokens_details")
                        if isinstance(ptd, dict) and ptd.get("cached_tokens") is not None:
                            extra["cachedTokens"] = int(ptd["cached_tokens"])
                    if status_code >= 400:
                        err_obj = payload.get("error")
                        err_msg = (
                            err_obj.get("message")
                            if isinstance(err_obj, dict)
                            else payload.get("message") or payload.get("detail") or f"HTTP {status_code}"
                        )
                        extra["errorDetail"] = str(err_msg)[:300]
            except Exception:
                pass

        if status_code >= 400:
            _emit_structured_log("ERROR", "error", ctx, path, extra)
        else:
            _emit_structured_log("INFO", "completed", ctx, path, extra)
