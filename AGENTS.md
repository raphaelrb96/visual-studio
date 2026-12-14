---
description: Arquitetura escalonada de Motion Design Systems, taxonomia de estilos, separacao Estilo x Variaveis e guardrails de midia no Windows.
---

# Motion Studio — Arquitetura e Regras Universais

## 1. Invariante de Desacoplamento (3 Camadas)
Nunca acople conteudo, copy ou ativos de um tema dentro da logica de animacao. Todo video combina tres camadas independentes:
1. **Style Pack (`styles/<style-id>/`)**: 100% agnostico de tema, classificado em `styles/registry.json` com `category`, `subcategory`, `video_type` e `attributes` extras. Contem:
   - `tokens.json` — cores semanticas (`surface.*`, `accent.*`, `fx.*`), tipografia, iluminacao, materiais e canvas (`fps`, `aspect_ratio`).
   - `motion.json` — curvas bezier/spring/senoidais, biblioteca de transicoes, fisica de camera e regras de audio-sync.
   - `logic.json` — scene graph frame-exato com pilha `z_layers[]` e placeholders `{{variavel}}`.
   - `variables.schema.json` — contrato de variaveis de entrada para qualquer tema novo.
2. **Project Variables (`projects/<project-id>/variables.json`)**: Tema, headlines, metricas, sobrescrita opcional de paleta da marca, recortes/ativos e trilha de audio.
3. **Render Engine (Multi-Motor Gratuito)**: Consome `Style Pack + Project Variables` via adaptadores gratuitos — prioridade para **HyperFrames (Apache 2.0)**, **Remotion**, **Motion Canvas (MIT)**, **Revideo (MIT)** e **FFmpeg**.

## 2. Granularidade e Taxonomia Obrigatorias
- Use sempre **tokens semanticos** (`surface.primary`, `accent.hero`, `fx.invertBg`), nunca nomes presos ao objeto da referencia.
- Expresse tempos em **frames + segundos** no FPS nativo (`24` ou `30`), com curvas explicitas (`cubic-bezier(...)`, `spring(...)`, `steps(1, end)` ou formula).
- Declare explicitamente a **pilha de profundidade Z (`L0`..`Ln`)** em toda cena com rotoscopia, texto atras de objeto ou recorte 3D.
- Todo estilo novo deve ser catalogado em `styles/registry.json` com `category`, `subcategory`, `video_type`, `tags` e `attributes` (ex.: `energy_level`, `cutout_complexity`, `recommended_engines`).

## 3. Guardrails de Execucao (Windows / Midia)
- **Runtime**: Prefira scripts **Node.js (`.js`) + `ffmpeg` / `ffprobe` + `curl.exe`**. Nao presuma que `python`/`python3` estejam instalados (aliases do WindowsApps podem falhar) e evite scripts complexos inline dentro de aspas no PowerShell.
- **Resolucao de URLs**: Use `curl.exe -sL` para seguir redirecionamentos (`pin.it` -> HLS `.m3u8` -> `ffmpeg -c copy`).
- **Filtros FFmpeg no Windows**: Para `metadata=print:file=...`, execute `ffmpeg` com `cwd` na pasta de destino e nome de arquivo relativo (evita erro de parsing no `C:`).
- **Contact Sheets**: Aplique `drawtext` **antes** de `select='eq(n,...)'` para gravar o numero real de cada frame.

## 4. Roteamento de Skills (Sob Demanda)
- **Buscar referencias visuais, B-roll, texturas analogicas, comerciais ou VJ loops no Archive.org**: ative `archive-org-visual-db` (DB padrao de referencias visuais gratuitas).
- **Extrair nova referencia em Style Pack catalogado**: ative `design-system-extractor`.
- **Replicar um Style Pack (ou hibridizar estilos) em novo tema/motor**: ative `motion-style-replicator`.
- **Executar recortes, rotoscopia, alpha mattes, explosoes ou break-out 3D**: ative `roto-cutout-compositor`.
- Consulte `styles/registry.json` antes de criar um estilo do zero para reutilizar ou combinar estilos existentes.
