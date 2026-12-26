#!/usr/bin/env python3
"""
Pipeline reproduzível de Fine-Tuning QLoRA (4-bit NF4) sobre Qwen 2.5 7B Instruct
para gerar o adaptador `vt-planner-v1` compatível com vLLM Multi-LoRA.

Uso:
  python3 training/train_qlora_qwen.py --dry-run
  python3 training/train_qlora_qwen.py --train-file training/datasets/train.jsonl --val-file training/datasets/val.jsonl --gcs-upload-uri gs://videoturbobr-ai-models/loras/vt-planner-v1/
"""
import argparse
import json
import os
import subprocess
import sys

TARGET_MODULES = ["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"]


def parse_args():
    parser = argparse.ArgumentParser(description="QLoRA Fine-Tuning para Qwen 2.5 7B Instruct")
    parser.add_argument("--base-model", default="Qwen/Qwen2.5-7B-Instruct")
    parser.add_argument("--train-file", default="training/datasets/train.jsonl")
    parser.add_argument("--val-file", default="training/datasets/val.jsonl")
    parser.add_argument("--output-dir", default="training/outputs/vt-planner-v1")
    parser.add_argument("--lora-r", type=int, default=16)
    parser.add_argument("--lora-alpha", type=int, default=32)
    parser.add_argument("--lora-dropout", type=float, default=0.05)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--lr", type=float, default=2e-4)
    parser.add_argument("--batch-size", type=int, default=2)
    parser.add_argument("--grad-accum", type=int, default=8)
    parser.add_argument("--max-seq-len", type=int, default=4096)
    parser.add_argument("--use-unsloth", action="store_true")
    parser.add_argument("--gcs-upload-uri", default="")
    parser.add_argument("--dry-run", action="store_true")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    config_summary = {
        "base_model": args.base_model,
        "train_file": args.train_file,
        "val_file": args.val_file,
        "output_dir": args.output_dir,
        "quantization": "nf4_4bit_double_quant",
        "compute_dtype": "bf16",
        "lora": {
            "r": args.lora_r,
            "alpha": args.lora_alpha,
            "dropout": args.lora_dropout,
            "target_modules": TARGET_MODULES,
        },
        "training": {
            "epochs": args.epochs,
            "learning_rate": args.lr,
            "per_device_train_batch_size": args.batch_size,
            "gradient_accumulation_steps": args.grad_accum,
            "max_seq_len": args.max_seq_len,
            "use_unsloth": args.use_unsloth,
            "early_stopping_patience": 2,
        },
        "gcs_upload_uri": args.gcs_upload_uri,
    }

    if args.dry_run:
        print(json.dumps(config_summary, indent=2))
        print("QLORA_DRY_RUN_OK")
        return 0

    import torch
    from datasets import load_dataset
    from peft import LoraConfig
    from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig, EarlyStoppingCallback
    from trl import SFTConfig, SFTTrainer

    data_files = {"train": args.train_file}
    if args.val_file and os.path.isfile(args.val_file) and os.path.getsize(args.val_file) > 0:
        data_files["validation"] = args.val_file
    dataset = load_dataset("json", data_files=data_files)

    if args.use_unsloth:
        from unsloth import FastLanguageModel

        model, tokenizer = FastLanguageModel.from_pretrained(
            model_name=args.base_model,
            max_seq_length=args.max_seq_len,
            dtype=None,
            load_in_4bit=True,
        )
        model = FastLanguageModel.get_peft_model(
            model,
            r=args.lora_r,
            target_modules=TARGET_MODULES,
            lora_alpha=args.lora_alpha,
            lora_dropout=args.lora_dropout,
            bias="none",
        )
        peft_config = None
    else:
        bnb_config = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_use_double_quant=True,
            bnb_4bit_compute_dtype=torch.bfloat16,
        )
        tokenizer = AutoTokenizer.from_pretrained(args.base_model)
        if tokenizer.pad_token is None:
            tokenizer.pad_token = tokenizer.eos_token
        model = AutoModelForCausalLM.from_pretrained(
            args.base_model,
            quantization_config=bnb_config,
            device_map="auto",
        )
        peft_config = LoraConfig(
            r=args.lora_r,
            lora_alpha=args.lora_alpha,
            lora_dropout=args.lora_dropout,
            bias="none",
            task_type="CAUSAL_LM",
            target_modules=TARGET_MODULES,
        )

    def format_chat(example):
        return tokenizer.apply_chat_template(example["messages"], tokenize=False, add_generation_prompt=False)

    has_val = "validation" in dataset
    sft_config = SFTConfig(
        output_dir=args.output_dir,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        gradient_accumulation_steps=args.grad_accum,
        learning_rate=args.lr,
        bf16=True,
        logging_steps=10,
        save_strategy="epoch",
        eval_strategy="epoch" if has_val else "no",
        load_best_model_at_end=has_val,
        max_seq_length=args.max_seq_len,
        report_to="none",
    )

    callbacks = [EarlyStoppingCallback(early_stopping_patience=2)] if has_val else []
    trainer = SFTTrainer(
        model=model,
        processing_class=tokenizer,
        train_dataset=dataset["train"],
        eval_dataset=dataset["validation"] if has_val else None,
        peft_config=peft_config,
        formatting_func=format_chat,
        args=sft_config,
        callbacks=callbacks,
    )

    trainer.train()
    os.makedirs(args.output_dir, exist_ok=True)
    trainer.save_model(args.output_dir)
    tokenizer.save_pretrained(args.output_dir)
    print(f"Adaptador LoRA salvo em: {args.output_dir}")

    if args.gcs_upload_uri:
        subprocess.run(["gcloud", "storage", "rsync", "-r", args.output_dir, args.gcs_upload_uri], check=True)
        print(f"Adaptador LoRA enviado para: {args.gcs_upload_uri}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
