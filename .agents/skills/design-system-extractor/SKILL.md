---
name: design-system-extractor
description: >-
  Reverse-engineers any reference video or URL (Instagram Reel, TikTok, YouTube, Pinterest, MP4, local clip) frame by frame into EIGHT decoupled Visual Studio v11.2 assets saved separately into Firestore: (1) Visual Theme & Style (styles/{id}), (2) Atomic Visual Effects (effects/{id} on 360x640 stage), (3) Sound Effects / SFX media (global_audio_assets/{id} when Admin OR users/{uid}/brands/{brandId}/assets/{id} when User/Brand), (4) Animated Texts & Captions (animated_texts/{id}), (5) 2D Environments (procedural_worlds/{id}), (6) 2D Objects (procedural_objects/{id}), (7) 2D Characters (procedural_characters/{id}), and (8) Composite Video Model (video_models/{id}) combining all extracted assets with previewTopic ALWAYS set to "Geração de Vídeos com IA". Enforces strict Admin=Global vs User=Brand scope isolation.
---

# Design System & Full Reference Video Extractor — v11.2 (Extração Completa 8-em-1)

Toda vez que o usuário ou o administrador acionar a extração a partir de **qualquer vídeo de referência ou URL**, esta skill executa a **engenharia reversa completa frame a frame** e salva **8 ativos desacoplados e reutilizáveis separadamente no Firestore**:

1. **Tema & Estilo Visual (`styles/{id}` · Schema v4.0 / Motor Estrutural v11.2)**:
   - Extrai a estética macro e o DNA estrutural: `tokens` (paleta, tipografia, bordas, raios, sombras), `surfaceFx` (`material`, `textureOverlay`, `cssFilter`, `vignetteStrength`, `grainOpacity`, `motionFeel`), `aiDirectives`, `googleFontsUrl`, `cssSkinOverride` (sem deformar o palco `360×640`), `previewHtml` e `previewCss`.
2. **Efeitos Visuais Atômicos (`effects/{id}` · Schema v3.1)**:
   - Extrai o máximo de efeitos visuais distintos presentes na referência (cards, mockups, gráficos, checklists, transições, carimbos, CTAs, tipografia cinética) no palco virtual `360×640` com margens seguras (`24px`), **zero sobreposição**, `htmlTemplate`, `cssTemplate`, `gsapTimeline` compatível com `tl.time(t)`, `timelineLayers[]` reais e `audio.sfxCues[]` sincronizados.
3. **Efeitos Sonoros / SFX & Mídias Extraídas**:
   - Identifica e cataloga cada evento sonoro da referência (whoosh, impacto, pop, clique, câmera, riser, moeda, notificação, digitação) com timestamp exato, papel (`sfxRole`), referência de áudio (`sfxAssetId` / `storage_path`) e corte `maxDurationSec`.
   - **Se extraído pelo Aplicativo Admin (`/admin`)**: salva como mídia/arquivo **GLOBAL** em `global_audio_assets/{id}` (Storage global `assets/audio/sfx/extracted/...`, `scope: "global"`, `uid: null`, `brandId: null`).
   - **Se extraído em nível de Usuário & Marca**: salva como mídia/arquivo **DA MARCA** em `users/{uid}/brands/{brandId}/assets/{id}` (Storage da marca `users/{uid}/brands/{brandId}/assets/sfx/...`, `scope: "brand"`, `uid`, `brandId`).
4. **Estilos & Presets de Textos Animados / Legendas (`animated_texts/{id}`)**:
   - Extrai estilos de legenda karaoke, headlines cinéticas, tópicos, checklists ou blocos de código observados no vídeo, salvando `AnimatedTextPresetRecord` (`kind`, `themeId`, `animation`, `position`, `timing`, `sync`).
5. **Ambientes 2D (`procedural_worlds/{id}` · Schema v9.0 / 100% 2D Dual-Color)**:
   - Extrai os cenários / fundos do vídeo como `EnvironmentBlueprint` (`mode: "2d"`, `renderMode: "2d-parallax" | "fictional-stylized"`, `preset`, `cameraMove`, `particleKind`, cores naturais fiéis + telões adaptáveis à marca, **ZERO logomarca automática**).
6. **Objetos 2D (`procedural_objects/{id}` · Schema v9.0 / 100% 2D Dual-Color)**:
   - Extrai os props e elementos gráficos recorrentes como `ProceduralObjectBlueprint` (`renderMode: "2d-vector"`, `kind`, `motionBehavior`, `motionPreset`, materiais fiéis + acentos da marca, **ZERO logomarca automática**).
7. **Personagens 2D (`procedural_characters/{id}` · Schema v9.0 / 100% 2D + 6 Visemas PT-BR)**:
   - Extrai avatares, apresentadores ou mascotes presentes na referência como `CharacterBlueprint` (`renderMode: "2d-vector-rig"`, `archetype`, `framing`, `defaultAction`, `expression`, `accessory`, `skinColor`, `hairColor`, `traits` numéricos, **ZERO logomarca automática**).
8. **Modelo de Vídeo Composto (`video_models/{id}` · Schema v2.0)**:
   - Monta automaticamente o **Modelo de Vídeo** unindo todos os ativos extraídos (`defaultStyleId`, `defaultCaptionThemeId`, `scenes[]` referenciando `worldId`, `effectId`, `characterBindings[]`, `propBindings[]`, `animatedTextLayers[]`) com zoneamento espacial `9:16` sem sobreposição.
   - **Regra Universal de Prévia**: `previewTopic: "Geração de Vídeos com IA"` — todos os títulos de cena, headlines e `narrationText` do Modelo de Vídeo DEVEM falar sobre **Geração de Vídeos com IA** (nunca copie o assunto literal do vídeo original!).

---

## Regra Obrigatória de Escopo (Admin Global vs Usuário & Marca)

| Origem da Extração | `targetScope` | Validação | Destino dos 7 Catálogos | Destino de Áudio/SFX & Arquivos |
|---|---|---|---|---|
| **App Admin (`/admin`)** | `"global"` | Sessão Admin (`requireAdmin`) | `scope: "global"`, `uid: null`, `brandId: null` | `global_audio_assets/{id}` (Global da Plataforma) |
| **App do Usuário (`/templates`, `/effects`, `/media`)** | `"brand"` | `uid` + `brandId` da Marca Ativa | `scope: "brand"`, `uid`, `brandId` (ID prefixado pela marca) | `users/{uid}/brands/{brandId}/assets/{id}` (Cofre da Marca) |

---

## Prerequisites & Windows Pitfall Guards

- Stack nativo: **Node.js (v20+)**, **FFmpeg**, **FFprobe** e **`curl.exe`** (PowerShell 5.1: use `;` em vez de `&&`).
- **Nunca** presuma `python`/`python3` instalado.
- Sempre execute `ffmpeg` com `cwd` na pasta de destino e caminhos relativos.
- Sempre aplique `drawtext` **antes** de `select`/`tile` nos contact sheets para preservar o número real de cada frame.
- Arquitetura **100% 2D** (nunca gere `.glb`, Three.js ou WebGL).

---

## Workflow Completo (6 Passos)

### Passo 1: Baixar e Probar o Vídeo de Referência
1. Salve o vídeo em `extractor/<slug>/source.mp4` (via download direto, `resolve_media.js` ou arquivo enviado).
2. Execute `ffprobe` para registrar resolução, FPS, duração exata, trilha de áudio e total de frames em `extractor/<slug>/probe.json`.
3. Se houver trilha de áudio, extraia `extractor/<slug>/audio.wav` com `ffmpeg` para mapear picos de SFX e ritmo de cortes.

### Passo 2: Contact Sheets Numerados & Decomposição 8-em-1 Frame a Frame
1. Gere contact sheets numerados (`sheet_01.jpg`, `sheet_02.jpg`...) com `ffmpeg` (`drawtext` + `tile=6x6`) e inspecione visualmente cada folha com `read_file`.
2. Decomponha nos **8 pilares independentes**:
   - **Estilo & Tema** (geometria, contornos, materiais, tipografia, iluminação, FPS).
   - **Efeitos Visuais** (cada cena/micro-interação no palco `360×640` + `timelineLayers[]`).
   - **Efeitos Sonoros / SFX** (cada impacto/whoosh/clique com timestamp exato em ms).
   - **Textos Animados & Legendas** (tipografia cinética, karaoke, headlines, checklists).
   - **Ambientes 2D** (cenários de fundo, paralaxe, câmera, partículas).
   - **Objetos 2D** (props, gráficos, dispositivos, ícones animados).
   - **Personagens 2D** (apresentadores, mascotes, expressões, ações e `traits` numéricos).
   - **Modelo de Vídeo** (estrutura narrativa completa combinando tudo sem sobreposição).

### Passo 3: Identificar o Escopo (`global` vs `brand`)
- Se a extração foi iniciada pelo **App Admin**, defina `targetScope: "global"` (`scope: "global"`, `uid: null`, `brandId: null`).
- Se a extração foi iniciada pelo **App do Usuário**, defina `targetScope: "brand"` com `uid` e `brandId` da marca ativa.

### Passo 4: Persistir via Endpoint Unificado `POST /api/studio/effects/extract` (ou Endpoints Individuais)
- Envie o JSON estruturado (UTF-8) para `POST /api/studio/effects/extract` (que salva separadamente nas 8 coleções respeitando o escopo) OU envie individualmente para:
  - `POST /api/studio/styles` → `styles/{id}`
  - `POST /api/studio/effects` → `effects/{id}`
  - `global_audio_assets` (Admin) ou `users/{uid}/brands/{brandId}/assets` (Usuário/Marca)
  - `POST /api/studio/animated-texts` → `animated_texts/{id}`
  - `POST /api/studio/worlds` → `procedural_worlds/{id}`
  - `POST /api/studio/objects` → `procedural_objects/{id}`
  - `POST /api/studio/characters` → `procedural_characters/{id}`
  - `POST /api/studio/models` → `video_models/{id}`

### Passo 5: Validação Obrigatória de Zoneamento & Sincronia
- Confirme que nenhum elemento se sobrepõe no palco `9:16` (`360×640`).
- Confirme que `previewTopic` do Modelo de Vídeo é `"Geração de Vídeos com IA"`.
- Confirme que Ambientes, Objetos e Personagens não possuem injeção automática de logomarca.

### Passo 6: Relatório Final dos 8 Ativos Salvos
Confirme ao usuário/admin o escopo aplicado (`Global` ou `Marca: <brandId>`) e os IDs salvos em cada coleção:
- **Estilo**: `styles/{styleId}` (`/styles`)
- **Efeitos Visuais**: `effects/{id}` × N (`/media` → Efeitos Visuais)
- **Efeitos Sonoros / SFX**: `global_audio_assets/{id}` ou `users/{uid}/brands/{brandId}/assets/{id}` × N
- **Textos Animados**: `animated_texts/{id}` × N (`/media` → Textos Animados)
- **Ambientes 2D**: `procedural_worlds/{id}` × N (`/media` → Ambientes 2D)
- **Objetos 2D**: `procedural_objects/{id}` × N (`/media` → Objetos 2D)
- **Personagens 2D**: `procedural_characters/{id}` × N (`/media` → Personagens 2D)
- **Modelo de Vídeo**: `video_models/{modelId}` (`/templates` com Super Timeline em modo visualização)
