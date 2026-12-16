---
description: Arquitetura v4.0 em 4 Camadas Desacopladas (Efeitos Visuais x Temas & Estilos x Modelos de Vídeo x Variáveis da Marca) e guardrails de mídia no Windows.
---

# Visual Studio — Arquitetura Oficial v4.0

## 1. Arquitetura em 4 Camadas 100% Desacopladas
O antigo conceito de "estilo extraído de vídeo-matriz" foi **definitivamente extinto**. Toda produção audiovisual na plataforma combina quatro camadas independentes e multiplicáveis:

1. **Efeitos Visuais (`/effects` · Firestore `effects` · 45 ativos)**:
   - Componentes atômicos de movimento, layout e som sincronizado em palco virtual fixo **`360×640` (9:16)** (escala exata `3x` para `1080×1920`).
   - Cada documento contém: `htmlTemplate`, `cssTemplate`, `gsapTimeline`, `timelineLayers[]`, `audio.sfxCues[]` (vinculados a IDs reais de `global_audio_assets` com `maxDurationSec`), `camera`, `lighting`, `environment`, `physics`, `typography`, `colorGrading` e `variablesSchema[]`.
   - A sincronização na prévia e no motor usa **Clock Mestre Único (`FX_READY` + `FX_SEEK` -> `tl.time(t)`)** com decodificação Web Audio API e corte automático de silêncio inicial (`< 1ms` de latência).

2. **Temas & Estilos Visuais (`/styles` · Firestore `styles` · v4.0)**:
   - **Estilo é a "Capa Visual / Design System"** que reveste qualquer Efeito Visual e orienta a geração de imagens IA.
   - Um Tema/Estilo nunca fixa roteiro nem sequência de vídeo — ele define exclusivamente estética visual:
     - `tokens`: paleta (`canvasBg`, `surfaceBg`, `primary`, `secondary`, `accent`, `textPrimary`, `borderColor`, `radiusPx`, `shadowStyle`, `fontDisplay`, `fontBody`).
     - `surfaceFx`: material (`neon-line`, `pixar-3d`, `claymation`, `pixel-art`, `comic-book`, `lcd-green`, etc.), `textureOverlay`, `cssFilter`, `grainOpacity`, `motionFeel`.
     - `aiDirectives`: `imagePromptPrefix`, `imagePromptNegative`, `lightingDirective`, `colorGradingLut` (usados pelo motor ao gerar B-rolls/ilustrações via `image-generator`).
     - `cssSkinOverride`: folha de estilo CSS injetada dinamicamente sobre qualquer um dos 45 Efeitos Visuais sem quebrar layout `360×640` nem áudio.
     - `variablesSchema[]`: variáveis editáveis do estilo.
     - `previewHtml` / `previewCss`: prévia visual em código de alta fidelidade exibida no catálogo `/styles`.

3. **Modelos de Vídeo (`/templates` · Firestore `video_models` · v1.0)**:
   - Templates compostos que unem **1 Tema/Estilo Visual** (aplicado a todas as cenas) + **uma sequência ordenada de Efeitos Visuais** (ex.: 12 cenas × 5s = 60s).
   - **Regra Universal de Prévia de Modelos**: toda prévia demonstrativa de Modelo de Vídeo utiliza obrigatoriamente o tema **"Geração de Vídeos com IA"** na copy/narração de demonstração.
   - O usuário pode trocar o Tema/Estilo do modelo em 1 clique no player e ver todas as cenas mudarem de estética instantaneamente, ou aplicar o modelo a qualquer marca em `/create`.

4. **Marca & Projeto (`users/{uid}/brands`, `plans`, `jobs`)**:
   - Injeta o conteúdo real do cliente (tema, roteiro, headlines, paleta opcional da marca, mídias privadas e áudios favoritos) nas variáveis dos Efeitos e do Tema/Estilo em tempo de execução.

---

## 2. Regras de Sincronia, Mídia Real, Brand Lock e Zero Deformação (v4.2)
- **Slots de Imagem Obrigatórios (`[data-media-slot]`)**: TODOS os 45 efeitos v4.2 possuem containers dedicados (`hero`, `bg`, `card-1..3`, `sticker`) com `object-fit: cover` e placeholder visual limpo no catálogo `/effects`. No `/templates` e no motor local, toda cena recebe foto/sticker real via buscador público **sem API key** (`/api/media/search` + `scripts/fetch_public_media.js` usando Openverse CC + Wikimedia Commons HD + Iconify Vector + Archive.org, com hooks opcionais para Pexels/Pixabay).
- **Zero Deformação de Skinning**: Estilos (`styles/{id}`) aplicam skin apenas via variáveis CSS `--st-*` e classes semânticas `.fx-*` (`.fx-stage`, `.fx-card`, `.fx-media-box`, `.fx-pill`, `.fx-bar`) — nunca seletores genéricos destrutivos que distorcem dimensões ou grids.
- **Brand Palette Lock**: Na renderização de vídeos de cliente (`compile_v4_video.js`), a paleta oficial da Marca (`brandKit.palette` / `primaryColor` / `accentColor`) SEMPRE sobrescreve `--st-primary`, `--st-accent` e a legenda karaoke (`#karaoke-bar .kw.active`), garantindo contraste WCAG automático.
- **Coerência Sonora > Aleatoriedade**: repetir o mesmo som (`pop.ogg`) em itens sequenciais de uma lista é correto e desejável; nunca aplicar som incompatível com a ação visual.
- **Impacto Físico Exato**: para animações com desaceleração/aceleração (`power4.in`, carimbos), disparar o SFX no frame exato da colisão (`startSec + duration`), e limitar sons contínuos (`typing`, `riser`) com `maxDurationSec` igual à duração visual da ação.
- **Rota Same-Origin de Áudio**: `/api/studio/effects/audio/[assetId]` serve os arquivos de `global_audio_assets` com cache imutável e zero CORS.

---

## 3. Guardrails de Execução (Windows / Mídia)
- **Runtime**: Prefira scripts **Node.js (`.js`) + `ffmpeg` / `ffprobe` + `curl.exe`**. Não presuma que `python`/`python3` estejam instalados e evite scripts complexos inline em PowerShell 5.1 (use `;` em vez de `&&`).
- **Filtros FFmpeg no Windows**: Para `metadata=print:file=...`, execute `ffmpeg` com `cwd` na pasta de destino e nome de arquivo relativo.
- **Contact Sheets**: Aplique `drawtext` antes de `select='eq(n,...)'` para gravar o número real de cada frame.

---

## 4. Roteamento de Skills (Sob Demanda)
- **Extrair novos Efeitos Visuais atômicos de vídeos de referência**: usar o extrator de efeitos (`Schema v3.1`, palco `360×640`) salvando em `effects/{id}`.
- **Buscar B-roll, texturas analógicas ou referências públicas**: ativar `archive-org-visual-db`.
- **Recortes, rotoscopia, alpha mattes ou break-out 3D**: ativar `roto-cutout-compositor`.
- **Renderização local**: HyperFrames (Apache 2.0) + GSAP + FFmpeg.
