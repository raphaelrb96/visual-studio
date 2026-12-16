---
name: design-system-extractor
description: >-
  Reverse-engineers any reference video (Instagram Reel, TikTok, Pinterest, MP4, local clip) frame by frame into THREE decoupled Visual Studio v4.0 assets saved directly to Firestore: (1) a Visual Theme & Style Design System (styles/{id} v4.0), (2) the maximum number of complete atomic Visual Effects with rich illustration/SVG/UI + synchronized global SFX (effects/{id} v3.1 on 360x640 stage), and (3) a complete composite Video Model (video_models/{id} v1.0) combining the extracted Style + Effects sequence with demonstration narration ALWAYS about "Geração de Vídeos com IA".
---

# Design System, Effects & Video Model Extractor — v4.0 (Extração Tripla)

Todo vídeo de referência enviado para extração gera **3 entregas desacopladas e multiplicáveis** no padrão **Visual Studio v4.0** (o antigo conceito de `styles/registry.json` de vídeo-matriz foi extinto):

1. **Tema & Estilo Visual (`POST /api/studio/styles` → Firestore `styles/{id}` · Schema v4.0)**:
   - Identifica a identidade estética macro da referência (ex.: *Neon Line*, *Pixar 3D*, *Comic Book*, *Claymation*, *Pixel Art*, *Editorial Collage*, *Cinematic 3D*, etc.) e extrai a "capa visual / Design System" completa:
     - `tokens`: `canvasBg`, `surfaceBg`, `surfaceAlt`, `primary`, `secondary`, `accent`, `textPrimary`, `textMuted`, `borderColor`, `borderWidthPx`, `borderStyle`, `radiusPx`, `shadowStyle`, `fontDisplay`, `fontBody`, `letterSpacing`, `textShadow`.
     - `surfaceFx`: `material`, `textureOverlay`, `cssFilter`, `vignetteStrength`, `grainOpacity`, `motionFeel`.
     - `aiDirectives`: `imagePromptPrefix`, `imagePromptNegative`, `lightingDirective`, `colorGradingLut`.
     - `variablesSchema[]`, `googleFontsUrl`, `cssSkinOverride` (CSS injetável por cima de qualquer efeito sem quebrar o palco `360×640`), `previewHtml` e `previewCss`.

2. **Efeitos Visuais Completos (`POST /api/studio/effects` → Firestore `effects/{id}` · Schema v3.1)**:
   - Absorve e extrai **o máximo possível de efeitos visuais distintos** do vídeo de referência (cada corte, entrada de card, gráfico, mockup, transição, tipografia cinética, carimbo, checklist, CTA).
   - **Palco Virtual Obrigatório `360×640` (9:16)** com margens seguras de `24px` e **zero sobreposição** entre elementos.
   - **Código rico com ilustração/SVG/UI real** (`htmlTemplate`, `cssTemplate`, `gsapTimeline` pausável e controlável via `tl.time(t)`).
   - **`timelineLayers[]` reais**: cada camada (`camera`, `backdrop`, `lighting`, `subject`, `typography`, `overlay`) com `startSec` e `endSec` espelhando exatamente os timestamps do `gsapTimeline`.
   - **`audio.sfxCues[]` coerentes e sincronizados**: vinculando cada movimento visual a IDs reais de `global_audio_assets` (ex.: `kit/pop.ogg`, `kit/whoosh.ogg`, `click/fs788933.ogg`, `camera/mixkit_1430_modern_camera_shutter.ogg`, `ding/kenney-interface-confirmation-002.ogg`, `impact/kenney-impact-impactpunch-heavy-000.ogg`, `tick/fs384187.ogg`, `typing/mixkit_1392_fast_laptop_typing.ogg`).
     - Impactos físicos (`power4.in`, carimbos) disparam no frame exato da colisão (`startSec + duration`).
     - Sons contínuos (`typing`, `riser`) incluem `maxDurationSec` igual à duração visual da ação.

3. **Modelo de Vídeo Composto (`POST /api/studio/models` → Firestore `video_models/{id}` · Schema v1.0)**:
   - Monta automaticamente um **Modelo de Vídeo** unindo o **Tema & Estilo extraído (`defaultStyleId`)** + a **sequência ordenada de todos os Efeitos Visuais extraídos (`scenes[]`)**.
   - **Regra Universal de Prévia**: a `narrationText`, os títulos das cenas e o `previewTopic` do Modelo de Vídeo extraído devem falar **SEMPRE sobre `"Geração de Vídeos com IA"`**, nunca copiando o assunto literal do vídeo original!

---

## Prerequisites & Windows Pitfall Guards

- Stack nativo: **Node.js (v20+)**, **FFmpeg**, **FFprobe** e **`curl.exe`** (PowerShell 5.1: use `;` em vez de `&&`).
- **Nunca** presuma `python`/`python3` instalado.
- Sempre execute `ffmpeg` com `cwd` na pasta de destino e caminhos relativos.
- Sempre aplique `drawtext` **antes** de `select`/`tile` nos contact sheets para preservar o número real de cada frame.

---

## Workflow (5 Passos)

### Passo 1: Baixar e Probar o Vídeo de Referência
1. Salve o vídeo em `extractor/<slug>/source.mp4` (via download direto, `resolve_media.js` ou arquivo enviado pelo usuário).
2. Execute `ffprobe` para registrar resolução, FPS, duração exata e total de frames em `extractor/<slug>/probe.json`.

### Passo 2: Contact Sheets Numerados & Análise Frame a Frame
1. Gere contact sheets numerados (`sheet_01.jpg`, `sheet_02.jpg`...) com `ffmpeg` (`drawtext` + `tile=6x6`) e inspecione visualmente cada folha com `read_file`.
2. Mapeie:
   - A estética macro do vídeo (cores dominantes, materiais, texturas, tipografia, iluminação) → **Tema & Estilo v4.0**.
   - Cada cena / micro-efeito individual com timestamps reais de entrada, movimento, impacto e transição → **Lista de Efeitos Visuais v3.1**.
   - A estrutura narrativa (Hook → Tensão → Demo/Prova → Clímax → CTA) → **Modelo de Vídeo v1.0**.

### Passo 3: Extrair e Salvar o Tema & Estilo Visual (`POST /api/studio/styles`)
Compile o documento `VisualStyleRecord` (`schemaVersion: "4.0.0"`) totalmente agnóstico de marca/assunto e envie via `POST /api/studio/styles`.

### Passo 4: Extrair e Salvar Todos os Efeitos Visuais (`POST /api/studio/effects`)
Compile cada efeito no `VisualEffectRecord` (`schemaVersion: "3.1.0"`) em palco `360×640` com ilustrações SVG/UI ricas, `variablesSchema[]` completas, `timelineLayers[]` exatas e `audio.sfxCues[]` apontando para IDs reais de `global_audio_assets`, e envie via `POST /api/studio/effects`.

### Passo 5: Montar e Salvar o Modelo de Vídeo (`POST /api/studio/models`)
Una `defaultStyleId` (do Passo 3) + `scenes[]` (todos os efeitos do Passo 4 em ordem narrativa) com `previewTopic: "Geração de Vídeos com IA"` e narração demonstrativa original sobre geração de vídeos com IA, e envie via `POST /api/studio/models`.

### Validação Final Obrigatória
Confirme ao usuário os 3 registros salvos no Firestore:
- **Estilo criado**: `/styles` (`styles/{styleId}`)
- **Efeitos extraídos**: `/effects` (`effects/{id}` × N)
- **Modelo de Vídeo criado**: `/templates` (`video_models/{modelId}` com prévia sobre *Geração de Vídeos com IA*)
