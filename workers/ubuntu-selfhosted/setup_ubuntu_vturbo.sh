#!/usr/bin/env bash
# ==============================================================================
# Video Turbo — Instalador Automático Bare-Metal (Ubuntu Server 24.04 LTS)
# Alvo: Notebook Dell Core i7 · 16 GB RAM Integrais (Zero Windows · Custo R$ 0)
#
# O que este script faz passo a passo:
#   1. Atualiza Ubuntu e instala utilitários, Firewall (UFW), zram e Cockpit (:9090)
#   2. Configura operação 24/7 com tampa fechada (sem suspender/hibernar)
#   3. Cria Swap de segurança (4 GB) para evitar OOM em picos simultâneos
#   4. Instala Node.js 20 LTS + FFmpeg
#   5. Instala Ollama preso em 127.0.0.1:11434 com Flash Attention + KV Cache q8_0
#   6. Baixa os modelos essenciais open-source (qwen3:8b + qwen2.5-coder:7b)
#   7. Configura o Proxy Autenticado (/opt/vturbo-server/proxy.js) como serviço systemd
#   8. Instala o Cloudflare Tunnel (cloudflared) para exposição pública HTTPS
# ==============================================================================

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
INSTALL_DIR="/opt/vturbo-server"

echo "================================================================"
echo "  Video Turbo — Setup Servidor Bare-Metal Ubuntu 24.04 (16 GB)"
echo "================================================================"

if [[ $EUID -ne 0 ]]; then
  echo "[ERRO] Execute como root usando: sudo bash setup_ubuntu_vturbo.sh"
  exit 1
fi

# 1. Segredo compartilhado (usa variável de ambiente ou gera automaticamente)
WORKER_SECRET="${WORKER_SHARED_SECRET:-}"
if [[ -z "$WORKER_SECRET" ]]; then
  if [[ -f "${INSTALL_DIR}/.env" ]]; then
    WORKER_SECRET="$(grep '^WORKER_SHARED_SECRET=' "${INSTALL_DIR}/.env" | cut -d'=' -f2- || true)"
  fi
fi
if [[ -z "$WORKER_SECRET" ]]; then
  WORKER_SECRET="vt_dell_$(openssl rand -hex 20)"
  echo "[INFO] Novo WORKER_SHARED_SECRET gerado automaticamente."
fi

echo ""
echo "[1/8] Atualizando pacotes e instalando ferramentas base + Cockpit..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get upgrade -y
apt-get install -y \
  curl git htop lm-sensors ufw ca-certificates gnupg openssl \
  ffmpeg zram-tools cockpit network-manager

echo ""
echo "[2/8] Configurando operação 24/7 com tampa fechada (sem suspensão)..."
mkdir -p /etc/systemd/logind.conf.d
cat <<'EOF' > /etc/systemd/logind.conf.d/vturbo-lid.conf
[Login]
HandleLidSwitch=ignore
HandleLidSwitchExternalPower=ignore
HandleLidSwitchDocked=ignore
IdleAction=ignore
EOF
systemctl restart systemd-logind
systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target || true

echo ""
echo "[3/8] Configurando zram + Swap de proteção (4 GB)..."
cat <<'EOF' > /etc/default/zramswap
ALGO=lz4
PERCENT=25
PRIORITY=100
EOF
systemctl restart zramswap || true

if [[ ! -f /swapfile ]]; then
  fallocate -l 4G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo ""
echo "[4/8] Configurando Firewall (UFW) + Painel Web Cockpit (:9090)..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH Controle Remoto'
ufw allow 9090/tcp comment 'Cockpit Painel Web Local'
ufw --force enable
systemctl enable --now cockpit.socket

echo ""
echo "[5/8] Instalando Node.js 20 LTS..."
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | cut -d. -f1)" != "v20" ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
echo "Node instalado: $(node -v) | FFmpeg: $(ffmpeg -version | head -n 1)"

echo ""
echo "[6/8] Instalando e otimizando Ollama (KV Cache q8_0 + Flash Attention)..."
if ! command -v ollama >/dev/null 2>&1; then
  curl -fsSL https://ollama.com/install.sh | sh
fi

mkdir -p /etc/systemd/system/ollama.service.d
cat <<'EOF' > /etc/systemd/system/ollama.service.d/override.conf
[Service]
Environment="OLLAMA_HOST=127.0.0.1:11434"
Environment="OLLAMA_KEEP_ALIVE=45m"
Environment="OLLAMA_FLASH_ATTENTION=1"
Environment="OLLAMA_KV_CACHE_TYPE=q8_0"
Environment="OLLAMA_NUM_PARALLEL=2"
Environment="OLLAMA_MAX_LOADED_MODELS=1"
EOF
systemctl daemon-reload
systemctl enable --now ollama
sleep 3

echo "Baixando modelos base 100% Open-Source (qwen3:8b + qwen2.5-coder:7b)..."
ollama pull qwen3:8b
ollama pull qwen2.5-coder:7b
echo "(Dica: depois você também pode baixar 'ollama pull gemma4:12b' e 'ollama pull qwen3:14b'.)"

echo ""
echo "[7/8] Instalando Proxy Autenticado Video Turbo (:8080)..."
mkdir -p "${INSTALL_DIR}"
cp "${SCRIPT_DIR}/proxy.js" "${INSTALL_DIR}/proxy.js"
chmod +x "${INSTALL_DIR}/proxy.js"

cat <<EOF > "${INSTALL_DIR}/.env"
VTURBO_PROXY_HOST=127.0.0.1
VTURBO_PROXY_PORT=8080
OLLAMA_INTERNAL_URL=http://127.0.0.1:11434
RENDER_INTERNAL_URL=http://127.0.0.1:8081
OLLAMA_DEFAULT_NUM_CTX=16384
OLLAMA_KEEP_ALIVE=45m
WORKER_SHARED_SECRET=${WORKER_SECRET}
EOF
chmod 600 "${INSTALL_DIR}/.env"

cat <<EOF > /etc/systemd/system/vturbo-proxy.service
[Unit]
Description=Video Turbo Authenticated AI Proxy (Ollama + Render)
After=network-online.target ollama.service
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=${INSTALL_DIR}
EnvironmentFile=${INSTALL_DIR}/.env
ExecStart=/usr/bin/node ${INSTALL_DIR}/proxy.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now vturbo-proxy.service

echo ""
echo "[8/8] Instalando Cloudflare Tunnel (cloudflared)..."
if ! command -v cloudflared >/dev/null 2>&1; then
  curl -fsSL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb -o /tmp/cloudflared.deb
  dpkg -i /tmp/cloudflared.deb
  rm -f /tmp/cloudflared.deb
fi

LOCAL_IP="$(hostname -I | awk '{print $1}')"
echo ""
echo "================================================================"
echo "  INSTALACAO CONCLUIDA COM SUCESSO!"
echo "================================================================"
echo "  IP Local do Dell      : ${LOCAL_IP}"
echo "  Painel Visual Cockpit : https://${LOCAL_IP}:9090"
echo "  Proxy Local           : http://127.0.0.1:8080/health"
echo "  Segredo salvo em      : ${INSTALL_DIR}/.env (use 'sudo cat ${INSTALL_DIR}/.env')"
echo ""
echo "  PROXIMO PASSO — Publicar API HTTPS Publica (Cloudflare Tunnel):"
echo "    Modo rapido (teste imediato):"
echo "      cloudflared tunnel --url http://127.0.0.1:8080"
echo ""
echo "    Modo fixo 24/7 (Cloudflare Zero Trust -> Tunnels):"
echo "      sudo cloudflared service install <SEU_TOKEN_CLOUDFLARE>"
echo "================================================================"
