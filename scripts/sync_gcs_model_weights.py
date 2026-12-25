#!/usr/bin/env python3
"""
Sincroniza e pré-aquece os pesos dos modelos aprovados no bucket GCS (gs://videoturbobr-ai-models)
para eliminar downloads em runtime e acelerar o Cold Start via GCS FUSE.

Uso:
  python3 scripts/sync_gcs_model_weights.py --dry-run
  python3 scripts/sync_gcs_model_weights.py --bucket videoturbobr-ai-models --only all
"""
import argparse
import os
import subprocess
import sys

MODEL_SPECS = {
    "llm": {
        "source": "Qwen/Qwen2.5-7B-Instruct-AWQ",
        "gcs_subdir": "llm/qwen2.5-7b-instruct-awq",
        "allow_patterns": None,
        "ignore_patterns": ["*.msgpack", "*.h5", "original/*"],
    },
    "image": {
        "source": "stabilityai/sdxl-turbo",
        "gcs_subdir": "image/sdxl-turbo",
        "allow_patterns": ["*.fp16.safetensors", "*.json", "*.txt", "merges.txt", "vocab.json"],
        "ignore_patterns": ["*.bin", "*.msgpack", "*.onnx", "*.onnx_data"],
    },
    "tts": {
        "source": "tts_models/multilingual/multi-dataset/xtts_v2",
        "gcs_subdir": "tts/xtts-v2",
        "allow_patterns": None,
        "ignore_patterns": None,
    },
    "loras": {
        "source": "marker:loras/.keep",
        "gcs_subdir": "loras",
        "allow_patterns": None,
        "ignore_patterns": None,
    },
}


def run_cmd(cmd: list[str]) -> None:
    print(f"[cmd] {' '.join(cmd)}", flush=True)
    proc = subprocess.run(cmd, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"Comando falhou ({proc.returncode}): {' '.join(cmd)}")


def sync_target(key: str, bucket: str, staging_dir: str, dry_run: bool) -> None:
    spec = MODEL_SPECS[key]
    gcs_uri = f"gs://{bucket}/{spec['gcs_subdir']}/"
    print(
        f"-> [{key}] origem={spec['source']} -> destino={gcs_uri} "
        f"(allow={spec['allow_patterns']}, ignore={spec['ignore_patterns']})"
    )
    if dry_run:
        return

    local_dir = os.path.join(staging_dir, spec["gcs_subdir"])
    os.makedirs(local_dir, exist_ok=True)

    if key == "loras":
        keep_path = os.path.join(local_dir, ".keep")
        with open(keep_path, "w", encoding="utf-8") as f:
            f.write("placeholder for Stage 7 LoRA adapters\n")
    elif key == "tts":
        os.environ["COQUI_TOS_AGREED"] = "1"
        os.environ["TTS_HOME"] = local_dir
        from TTS.utils.manage import ModelManager

        manager = ModelManager()
        model_path, config_path, _ = manager.download_model(spec["source"])
        print(f"   XTTS baixado em: {model_path} / {config_path}")
        src_sync = os.path.dirname(model_path) if os.path.isfile(model_path) else local_dir
        run_cmd(["gcloud", "storage", "rsync", "-r", src_sync, gcs_uri])
        return
    else:
        from huggingface_hub import snapshot_download

        snapshot_download(
            repo_id=spec["source"],
            local_dir=local_dir,
            local_dir_use_symlinks=False,
            allow_patterns=spec["allow_patterns"],
            ignore_patterns=spec["ignore_patterns"],
        )

    run_cmd(["gcloud", "storage", "rsync", "-r", local_dir, gcs_uri])


def main() -> int:
    parser = argparse.ArgumentParser(description="Sync de pesos de modelos para GCS")
    parser.add_argument("--bucket", default=os.getenv("MODELS_BUCKET", "videoturbobr-ai-models"))
    parser.add_argument("--only", choices=["all", "llm", "image", "tts", "loras"], default="all")
    parser.add_argument("--staging-dir", default="/tmp/vt-models-staging")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    targets = ["llm", "image", "tts", "loras"] if args.only == "all" else [args.only]
    print(f"=== Sync GCS Model Weights (bucket=gs://{args.bucket}, only={args.only}, dry_run={args.dry_run}) ===")
    for key in targets:
        sync_target(key, args.bucket, args.staging_dir, args.dry_run)
    print("SYNC_GCS_WEIGHTS_DONE")
    return 0


if __name__ == "__main__":
    sys.exit(main())
