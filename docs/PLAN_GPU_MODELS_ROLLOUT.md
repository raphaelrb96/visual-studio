# Plano de Implantação Modelo a Modelo — Cloud Run GPU (`ai-gpu-worker`)

> **Estratégia de Custo & Velocidade**: pré-baixar apenas os modelos essenciais (1 por vez, validado em produção) para eliminar downloads de 5 minutos durante requisições HTTP (`504 timeout`) e reduzir o custo de GPU em ~60x para escala de **500+ vídeos/dia**.

---

## Status por Modelo (Checklist Contínuo)

| Ordem | Categoria | Modelo Alvo | Repositório HuggingFace | Status |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Texto & Código (Planejamento / Enriquecimento)** | `qwen3-14b` / `qwen3-coder` (7B FP16) | `Qwen/Qwen2.5-7B-Instruct` | **Ativo em produção** (`ai-gpu-worker-00012-zhr`) |
| **2** | **Voz / TTS PT-BR** | `kokoro-82m` / `mms-tts-por` | `facebook/mms-tts-por` | **Ativo em produção** (`ai-gpu-worker-00011-r54`) |
| **3** | **Imagem** | `z-image-turbo` / `sd-3.5-medium` | `stabilityai/sdxl-turbo` | Pendente |
| **4** | **Vídeo IA** | `ltx-2.5` / `wan-2.2-5b` | `Lightricks/LTX-Video` | Pendente |
| **5** | **Lip-Sync** | `musetalk-1.5` / `latentsync-1.6` | CLI/Worker GPU | Pendente |
| **6** | **Face Swap** | `inswapper-128` / `facefusion-3` | CLI/Worker GPU | Pendente |
