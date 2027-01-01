#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Video Turbo — Blindagem Anti-Queda de Energia (Dell Ubuntu Bare-Metal)
# 1. Configura GRUB para nunca travar no boot apos corte brusco de energia
#    (GRUB_RECORDFAIL_TIMEOUT=3, GRUB_TIMEOUT=2, fsck.repair=yes).
# 2. Tenta habilitar "Wake on AC" / "AC Power Recovery" na BIOS Dell via Linux
#    (smbios-token-ctl / dell-bios) e reporta se o Inspiron 5480 suporta.
# 3. Confirma tampa fechada ignorada (logind) e todos os servicos ativos no boot.
# ==============================================================================

if [[ $EUID -ne 0 ]]; then
  echo "Execute como root: sudo bash ~/ubuntu-selfhosted/enable_auto_recovery.sh"
  exit 1
fi

echo "=== 1. Configurando GRUB anti-trava pos-queda de energia ==="
GRUB_FILE="/etc/default/grub"
cp -f "$GRUB_FILE" "${GRUB_FILE}.bak.$(date +%s)"

set_grub_kv() {
  local key="$1"
  local val="$2"
  if grep -qE "^${key}=" "$GRUB_FILE"; then
    sed -i "s|^${key}=.*|${key}=${val}|" "$GRUB_FILE"
  else
    echo "${key}=${val}" >> "$GRUB_FILE"
  fi
}

set_grub_kv "GRUB_TIMEOUT_STYLE" "hidden"
set_grub_kv "GRUB_TIMEOUT" "2"
set_grub_kv "GRUB_RECORDFAIL_TIMEOUT" "3"

# Garante fsck.repair=yes para corrigir sistema de arquivos automaticamente sem pedir Enter
if ! grep -q "fsck.repair=yes" "$GRUB_FILE"; then
  sed -i 's|^GRUB_CMDLINE_LINUX_DEFAULT="\(.*\)"|GRUB_CMDLINE_LINUX_DEFAULT="\1 fsck.repair=yes"|' "$GRUB_FILE"
fi

update-grub
echo "[OK] GRUB configurado (boot automatico em 3s mesmo apos puxar da tomada)."

echo "=== 2. Verificando suporte a Wake on AC na BIOS Dell (Inspiron 5480) ==="
export DEBIAN_FRONTEND=noninteractive
apt-get update -y -qq
apt-get install -y -qq smbios-utils >/dev/null 2>&1 || true

if command -v smbios-token-ctl >/dev/null 2>&1; then
  echo "Tokens de energia / AC encontrados no firmware SMBIOS:"
  smbios-token-ctl --dump-tokens 2>/dev/null | grep -iE "ac|power|wake|auto|recover" | head -n 25 || echo "(Nenhum token de Wake-on-AC exposto via SMBIOS)"

  # Tenta ativar tokens padrao Dell: AC Power Recovery = On (0x0041 / 0x033B) e Wake on AC (0x00B8 / 0x0123)
  AC_ACTIVATED="no"
  for tok_id in 0x0041 0x00b8 0x033b; do
    if smbios-token-ctl -i "$tok_id" 2>/dev/null | grep -qiE "AC|Wake|Power"; then
      echo "Tentando ativar token BIOS $tok_id..."
      if smbios-token-ctl -i "$tok_id" --activate 2>/dev/null; then
        echo "[OK] Token BIOS $tok_id ativado com sucesso!"
        AC_ACTIVATED="yes"
      fi
    fi
  done
  if [[ "$AC_ACTIVATED" == "no" ]]; then
    echo "[AVISO] Este Inspiron 5480 nao expoe ativacao de Wake-on-AC via SMBIOS no Linux."
    echo "        Para ligar sozinho ao voltar energia, ative 'Power Management -> Wake on AC' na BIOS (F2 com cabo HDMI)."
  fi
else
  echo "[AVISO] smbios-token-ctl indisponivel."
fi

echo "=== 3. Verificando tampa fechada + auto-start de todos os servicos ==="
mkdir -p /etc/systemd/logind.conf.d
cat >/etc/systemd/logind.conf.d/vturbo-lid.conf <<'EOF'
[Login]
HandleLidSwitch=ignore
HandleLidSwitchExternalPower=ignore
HandleLidSwitchDocked=ignore
IdleAction=ignore
EOF
systemctl restart systemd-logind 2>/dev/null || true

for svc in ollama tailscaled vturbo-proxy vturbo-render vturbo-media; do
  systemctl enable "$svc" >/dev/null 2>&1 || true
  state="$(systemctl is-active "$svc" 2>/dev/null || true)"
  echo "  - $svc: $state"
done

echo "AUTO_RECOVERY_CONFIGURED_OK"
