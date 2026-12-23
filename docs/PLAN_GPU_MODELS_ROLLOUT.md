# Plano de Implantação Modelo a Modelo — Cloud Run GPU (`ai-gpu-worker`)

> **Estratégia de Custo & Velocidade**: pré-baixar apenas os modelos essenciais (1 por vez, validado em produção) para eliminar downloads de 5 minutos durante requisições HTTP (`504 timeout`) e reduzir o custo de GPU em ~60x para escala de **500+ vídeos/dia**.

---

## Status por Modelo (Checklist Contínuo)

| Ordem | Categoria | Modelo Alvo | Repositório HuggingFace | Status |
| :--- | :--- | :--- | :--- | :--- |
| **1** | **Texto & Código (Planejamento / Enriquecimento)** | `qwen3-coder` (1.5B rápido) | `Qwen/Qwen2.5-Coder-1.5B-Instruct` | **Ativo em produção** (`ai-gpu-worker-00009-x56`) |
| **2** | **Voz / TTS PT-BR** | `kokoro-82m` / `mms-tts-por` | `facebook/mms-tts-por` | Pendente (próximo passo) |
| **3** | **Imagem** | `z-image-turbo` / `sd-3.5-medium` | `stabilityai/sdxl-turbo` | Pendente |
| **4** | **Vídeo IA** | `ltx-2.5` / `wan-2.2-5b` | `Lightricks/LTX-Video` | Pendente |
| **5** | **Lip-Sync** | `musetalk-1.5` / `latentsync-1.6` | CLI/Worker GPU | Pendente |
| **6** | **Face Swap** | `inswapper-128` / `facefusion-3` | CLI/Worker GPU | Pendente |
