# Guia Rápido de Operação — Servidor Dell i7 (Ubuntu Server 24.04)

## 1. Descobrir o IP no Dell e Conectar do seu PC Windows via SSH
No terminal do Dell (com **espaço** entre `ip` e `a`, ou `hostname -I`):
```bash
hostname -I
```
Anote o primeiro IP (ex.: `192.168.1.45`). Depois, no **PowerShell do seu PC Windows**:
```powershell
# 1) Enviar a pasta do servidor para o Dell:
scp -r c:\Users\Vaio\Projetos\visual-studio\workers\ubuntu-selfhosted rafael@192.168.1.45:~/

# 2) Entrar no Dell por controle remoto (SSH):
ssh rafael@192.168.1.45
```

## 2. Rodar o Instalador Automático no Dell
Já dentro do SSH (`rafael@cloudturbo:~$`), rode com o **mesmo `WORKER_SHARED_SECRET`** do seu `.env.local` (ou deixe vazio para gerar um novo):
```bash
cd ~/ubuntu-selfhosted
chmod +x setup_ubuntu_vturbo.sh
sudo WORKER_SHARED_SECRET="SEU_SEGREDO_AQUI" bash setup_ubuntu_vturbo.sh
```

## 3. Publicar a API Pública HTTPS (Cloudflare Tunnel)
- **Teste imediato (gera URL `https://xxxx.trycloudflare.com` na hora)**:
  ```bash
  cloudflared tunnel --url http://127.0.0.1:8080
  ```
- **Produção fixa 24/7 (grátis com conta Cloudflare Zero Trust)**:
  ```bash
  sudo cloudflared service install <SEU_TOKEN_DO_PAINEL_CLOUDFLARE>
  ```

Depois, abra `/admin/settings` no Visual Studio → aba **Infraestrutura & Servidores** → cole a URL + `/v1` em `OSS_LLM_BASE_URL` → clique em **Testar Conexão** → **Salvar**.

---

## 4. Comandos Úteis do Dia a Dia (Cola de Linux)

| O que você quer fazer | Comando no SSH do Dell |
| :--- | :--- |
| Baixar mais modelos 100% open-source | `ollama pull gemma4:12b` · `ollama pull qwen3:14b` · `ollama pull deepseek-coder-v2:16b` |
| Ver modelos instalados e carregados na RAM | `ollama list` · `ollama ps` |
| Ver logs ao vivo da API do Video Turbo | `sudo journalctl -u vturbo-proxy -f` |
| Reiniciar Proxy ou Ollama | `sudo systemctl restart vturbo-proxy` · `sudo systemctl restart ollama` |
| Ver CPU, RAM e temperatura em tempo real | `htop` · `sensors` · ou abrir `https://IP_DO_DELL:9090` (**Cockpit**) |
| Trocar de Wi-Fi se mudar de local | `sudo nmtui` → *Activate a connection* |
| Testar saúde local do servidor | `curl http://127.0.0.1:8080/health` |
