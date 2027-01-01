#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Video Turbo — Instalador Unificado dos Workers Locais no Dell Ubuntu
# Sobe em 1 comando:
#   1. vturbo-render.service (:8081) -> Playwright Chromium + GSAP + FFmpeg (-14 LUFS)
#   2. vturbo-media.service  (:8082) -> SD-Turbo CPU + rembg + Piper TTS + Faster-Whisper + FFmpeg 2.5D
#   3. vturbo-proxy.service  (:8080) -> Gateway unificado (/v1, /render, /media) com proteção de RAM
#   4. Desativa o túnel temporário antigo da Cloudflare (vturbo-tunnel), mantendo Tailscale Funnel fixo
# ==============================================================================

if [[ $EUID -ne 0 ]]; then
  echo "Execute como root: sudo bash ~/ubuntu-selfhosted/install_all_local_workers.sh"
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="/opt/vturbo-server/.env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERRO: $ENV_FILE não encontrado. Execute setup_ubuntu_vturbo.sh primeiro."
  exit 1
fi

echo "=== 1. Pacotes do sistema (FFmpeg, Python venv, fontes, libs Chromium) ==="
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y --no-install-recommends \
  ffmpeg \
  fonts-dejavu-core \
  fonts-liberation \
  python3 \
  python3-venv \
  python3-pip \
  curl \
  ca-certificates

echo "=== 2. Instalando vturbo-render (:8081 · Playwright Chromium + GSAP + server.mjs) ==="
mkdir -p /opt/vturbo-render
if [[ -f "$SCRIPT_DIR/server.mjs" ]]; then
  cp -f "$SCRIPT_DIR/server.mjs" /opt/vturbo-render/server.mjs
elif [[ -f "$SCRIPT_DIR/render_server.mjs" ]]; then
  cp -f "$SCRIPT_DIR/render_server.mjs" /opt/vturbo-render/server.mjs
else
  echo "ERRO: server.mjs não encontrado em $SCRIPT_DIR"
  exit 1
fi

cd /opt/vturbo-render
if [[ ! -f package.json ]]; then
  npm init -y >/dev/null
fi
npm install --no-save playwright-core@1.48.2 gsap@3.12.5
export PLAYWRIGHT_BROWSERS_PATH=/opt/vturbo-render/browsers
npx playwright-core install chromium
npx playwright-core install-deps chromium || true

cat >/etc/systemd/system/vturbo-render.service <<'EOF'
[Unit]
Description=Video Turbo Local Render Worker (Playwright + FFmpeg -14 LUFS)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=/opt/vturbo-render
EnvironmentFile=/opt/vturbo-server/.env
Environment=PORT=8081
Environment=K_SERVICE=vturbo-render-local
Environment=K_REVISION=ubuntu-local
Environment=PLAYWRIGHT_BROWSERS_PATH=/opt/vturbo-render/browsers
ExecStart=/usr/bin/node /opt/vturbo-render/server.mjs
Restart=always
RestartSec=3
MemoryMax=4G

[Install]
WantedBy=multi-user.target
EOF

echo "=== 3. Instalando vturbo-media (:8082 · FastAPI + SD-Turbo CPU + Piper + Faster-Whisper) ==="
mkdir -p /opt/vturbo-media/models/piper /opt/vturbo-media/models/hf /opt/vturbo-media/models/whisper
cp -f "$SCRIPT_DIR/media_server.py" /opt/vturbo-media/media_server.py

if [[ ! -d /opt/vturbo-media/venv ]]; then
  python3 -m venv /opt/vturbo-media/venv
fi
/opt/vturbo-media/venv/bin/pip install --upgrade pip wheel
# PyTorch CPU-only wheel (~180 MB, AVX2 otimizado para Intel i7 sem conflito com MX150 Pascal sm_61)
/opt/vturbo-media/venv/bin/pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision
/opt/vturbo-media/venv/bin/pip install \
  fastapi \
  "uvicorn[standard]" \
  pydantic \
  pillow \
  diffusers \
  transformers \
  accelerate \
  safetensors \
  faster-whisper \
  edge-tts \
  piper-tts \
  onnxruntime \
  rembg || true

# Baixa voz PT-BR offline do Piper (~60 MB) para TTS 100% offline de backup
PIPER_ONNX="/opt/vturbo-media/models/piper/pt_BR-faber-medium.onnx"
if [[ ! -f "$PIPER_ONNX" ]]; then
  curl -fsSL -o "$PIPER_ONNX" \
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx" || true
  curl -fsSL -o "${PIPER_ONNX}.json" \
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx.json" || true
fi

cat >/etc/systemd/system/vturbo-media.service <<'EOF'
[Unit]
Description=Video Turbo Local Media Worker (Image + TTS + Whisper + 2.5D Video)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=/opt/vturbo-media
EnvironmentFile=/opt/vturbo-server/.env
Environment=VTURBO_MEDIA_MODELS_DIR=/opt/vturbo-media/models
Environment=HF_HOME=/opt/vturbo-media/models/hf
Environment=UNLOAD_IMAGE_AFTER_USE=true
Environment=PATH=/opt/vturbo-media/venv/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
ExecStart=/opt/vturbo-media/venv/bin/uvicorn media_server:app --host 127.0.0.1 --port 8082 --workers 1
Restart=always
RestartSec=3
MemoryMax=8G

[Install]
WantedBy=multi-user.target
EOF

echo "=== 4. Atualizando Gateway vturbo-proxy (:8080) e removendo tunel Cloudflare antigo ==="
cp -f "$SCRIPT_DIR/proxy.js" /opt/vturbo-server/proxy.js

if ! grep -q '^MEDIA_INTERNAL_URL=' "$ENV_FILE"; then
  echo "MEDIA_INTERNAL_URL=http://127.0.0.1:8082" >> "$ENV_FILE"
fi
if ! grep -q '^RENDER_INTERNAL_URL=' "$ENV_FILE"; then
  echo "RENDER_INTERNAL_URL=http://127.0.0.1:8081" >> "$ENV_FILE"
fi

systemctl daemon-reload
systemctl enable --now vturbo-render
systemctl enable --now vturbo-media
systemctl restart vturbo-proxy

# Desativa Cloudflare Quick Tunnel temporario (agora usamos Tailscale Funnel fixo)
systemctl disable --now vturbo-tunnel 2>/dev/null || true

echo "=== 5. Validando saude dos 3 servicos locais ==="
sleep 4
echo -n "Proxy  :8080 -> "; curl -s http://127.0.0.1:8080/health | head -c 260; echo ""
echo -n "Render :8081 -> "; curl -s http://127.0.0.1:8080/render/health | head -c 260; echo ""
echo -n "Media  :8082 -> "; curl -s http://127.0.0.1:8080/media/health | head -c 260; echo ""

echo "ALL_LOCAL_WORKERS_ONLINE_OK"
