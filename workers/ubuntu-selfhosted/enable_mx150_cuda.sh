#!/usr/bin/env bash
# ==============================================================================
# Video Turbo — Ativador Seguro de CUDA para NVIDIA GeForce MX150 (Pascal GP108M)
#
# Por que este script existe?
# - A MX150 é arquitetura Pascal (GP108M): ela NÃO funciona com drivers `-open`
#   (que só suportam placas Turing/RTX 20xx+).
# - Este script detecta automaticamente o driver PROPRIETÁRIO correto (sem `-open`),
#   instala com segurança, verifica serviços com falha no systemd e prepara o Ollama
#   para fazer offload parcial de camadas para a GPU MX150 após o reboot.
# ==============================================================================

set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "[ERRO] Execute com: sudo bash enable_mx150_cuda.sh"
  exit 1
fi

echo "=== 1. Corrigindo aviso inofensivo do Cockpit (systemd-networkd-wait-online) ==="
systemctl --failed --no-pager || true
if systemctl is-failed --quiet systemd-networkd-wait-online.service; then
  systemctl disable systemd-networkd-wait-online.service || true
  systemctl mask systemd-networkd-wait-online.service || true
  systemctl reset-failed systemd-networkd-wait-online.service || true
  echo "[OK] systemd-networkd-wait-online desativado (evita espera de cabo Ethernet desconectado no boot)."
fi

echo ""
echo "=== 2. Detectando GPU NVIDIA MX150 (Pascal) ==="
lspci | grep -i nvidia || { echo "[ERRO] Nenhuma GPU NVIDIA detectada no PCI."; exit 1; }

echo ""
echo "=== 3. Instalando utilitario ubuntu-drivers-common ==="
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y ubuntu-drivers-common pciutils

echo ""
echo "=== 4. Selecionando driver PROPRIETARIO compativel com Pascal (excluindo -open) ==="
DRIVERS_LIST="$(ubuntu-drivers list 2>/dev/null || true)"
echo "Drivers disponiveis detectados:"
echo "${DRIVERS_LIST}"

# Extrai apenas o nome do pacote antes da virgula (ex: nvidia-driver-580-server), excluindo -open
PICKED_DRIVER="$(echo "${DRIVERS_LIST}" | cut -d',' -f1 | awk '{print $1}' | grep -E '^nvidia-driver-[0-9]+' | grep -v -- '-open' | sort -Vr | head -n 1 || true)"

if [[ -z "${PICKED_DRIVER}" ]]; then
  echo "[AVISO] Nenhum driver proprietario listado automaticamente. Tentando nvidia-driver-580-server..."
  PICKED_DRIVER="nvidia-driver-580-server"
fi

echo "Driver selecionado (compativel com MX150 Pascal): ${PICKED_DRIVER}"
# Remove resquicios de drivers -open 620 que conflitam com arquivos do 580-server
apt-get purge -y 'nvidia-*-open' cuda-drivers libnvidia-cfg1 libnvidia-egl-gbm1 libnvidia-egl-wayland21 libnvidia-egl-xcb1 libnvidia-egl-xlib1 libnvidia-gpucomp nvidia-firmware 2>/dev/null || true
apt-get -f install -y
apt-get install -y "${PICKED_DRIVER}"

echo ""
echo "=== 5. Atualizando /opt/vturbo-server/proxy.js (think:false + num_ctx 8192) ==="
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [[ -f "${SCRIPT_DIR}/proxy.js" ]]; then
  cp "${SCRIPT_DIR}/proxy.js" /opt/vturbo-server/proxy.js
  sed -i 's|^OLLAMA_DEFAULT_NUM_CTX=.*|OLLAMA_DEFAULT_NUM_CTX=8192|' /opt/vturbo-server/.env || true
  systemctl restart vturbo-proxy || true
fi

echo ""
echo "================================================================"
echo "  DRIVER NVIDIA (${PICKED_DRIVER}) INSTALADO COM SUCESSO!"
echo "  Rode 'sudo reboot' agora para carregar o modulo CUDA no kernel."
echo "  Apos reiniciar (~30s), confira com: nvidia-smi"
echo "  (O vturbo-proxy e o vturbo-tunnel sobem sozinhos no boot!)"
echo "================================================================"
