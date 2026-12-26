# ai-llm-worker (Cloud Run GPU NVIDIA L4 24GB · vLLM OpenAI-Compatible · AWQ/FP8 + Prefix Caching + Multi-LoRA)
FROM vllm/vllm-openai:v0.7.3

WORKDIR /app
COPY start.sh /app/start.sh
COPY vt_logging_middleware.py /app/vt_logging_middleware.py
RUN sed -i 's/\r$//' /app/start.sh /app/vt_logging_middleware.py && chmod +x /app/start.sh

ENV PORT=8080 \
    PYTHONPATH=/app \
    HF_HOME=/models-cache \
    LLM_MODEL=Qwen/Qwen2.5-7B-Instruct-AWQ \
    MODEL_LOCAL_PATH=/models-cache/llm/qwen2.5-7b-instruct-awq \
    LOAD_FORMAT=auto \
    SERVED_MODEL_NAME=qwen2.5-7b-instruct \
    QUANTIZATION=awq_marlin \
    MAX_MODEL_LEN=8192 \
    GPU_MEMORY_UTILIZATION=0.90 \
    MAX_NUM_SEQS=16 \
    GUIDED_DECODING_BACKEND=xgrammar \
    ENABLE_PREFIX_CACHING=true \
    ENABLE_LORA=false \
    MAX_LORA_RANK=32

EXPOSE 8080

ENTRYPOINT ["/app/start.sh"]
