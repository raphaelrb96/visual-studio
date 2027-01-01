#!/usr/bin/env bash
# ==============================================================================
# Video Turbo — Ativador de URL Pública HTTPS Fixa 24/7 via Tailscale Funnel
# Grátis · Sem comprar domínio · Sobrevive a reboots e trocas de Wi-Fi
#
# Expõe o Proxy Autenticado local (127.0.0.1:8080) em:
#   https://<hostname>.<sua-tailnet>.ts.net
# ==============================================================================

set -euo pipefail

if [[ $EUID -ne 0 ]]; then
  echo "[ERRO] Execute com: sudo bash enable_tailscale_funnel.sh"
  exit 1
fi

echo "=== 1. Instalando Tailscale oficial ==="
if ! command -v tailscale >/dev/null 2>&1; then
  curl -fsSL https://tailscale.com/install.sh | sh
fi
systemctl enable --now tailscaled

echo ""
echo "=== 2. Conectando o Dell na sua conta Tailscale ==="
echo "(Se aparecer um link abaixo, abra no navegador do PC/celular e clique em Connect com sua conta Google)"
tailscale up

echo ""
echo "=== 3. Ativando HTTPS Publico Permanente (Tailscale Funnel -> porta 8080) ==="
echo "(Se pedir para habilitar Funnel na primeira vez, clique no link que aparecer e aguarde alguns segundos)"
tailscale funnel --bg 8080

echo ""
echo "=== 4. Status do Funnel & URL Fixa Permanente ==="
tailscale funnel status
FIXED_HOST="$(tailscale status --json | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log((d.Self&&d.Self.DNSName||'').replace(/\.$/,''));" 2>/dev/null || true)"

if [[ -n "${FIXED_HOST}" ]]; then
  echo ""
  echo "================================================================"
  echo "  URL PUBLICA FIXA PERMANENTE ATIVA:"
  echo "  https://${FIXED_HOST}"
  echo "  Endpoint LLM Visual Studio:"
  echo "  https://${FIXED_HOST}/v1"
  echo "================================================================"
fi
