---
description: Arquitetura Oficial v7.0 Desacoplada (Marca Global com Logomarca x 27 Estilos x 50+ Efeitos x Textos Animados x Mundos 2D/3D/HDRI x Objetos PBR/GLB x Personagens Rigados GLB/VRM/2D x Modelos de Vídeo v2) e guardrails de mídia no Windows.
---

# Visual Studio — Arquitetura Oficial v7.0

## 1. Ecossistema em Camadas 100% Desacopladas
O antigo conceito de "estilo extraído de vídeo-matriz" foi **definitivamente extinto**. Toda produção audiovisual — vídeos curtos, histórias, desenhos animados, documentários, curtas e longa-metragens — combina camadas independentes sincronizadas sob um **Clock Mestre Único (`t`)**:

1. **Efeitos Visuais (`/effects` · Firestore `effects` · 50+ ativos)**:
   - Componentes atômicos de movimento, layout e som sincronizado em palco virtual fixo **`360×640` (9:16)** (escala exata `3x` para `1080×1920`).
   - Clock Mestre Único (`FX_READY` + `FX_SEEK` → `tl.time(t)`) com decodificação Web Audio API e corte de silêncio inicial (`< 1ms`).

2. **Textos Animados & Legendas (`/animated-texts` · Firestore `animated_texts` · 14 presets + 10 temas)**:
   - Camada de primeira classe `AnimatedTextLayer` suportando 7 tipos: `caption`, `headline`, `description`, `text`, `topic`, `code-block`, `checklist-block`.
   - Posição livre no quadro, janela `startSec`/`endSec`, animações (`enterFx`, `emphasisFx`, `exitFx`) e sincronização (`speech-word`, `speech-phrase`, `sfx-cue`, `fixed`).

3. **Mundos & Ambientes (`/worlds` · Firestore `procedural_worlds`)**:
   - Multi-modal: `2d-parallax` (camadas + partículas), `3d-procedural` (Three.js PBR + HDRI 360° CC0 da Poly Haven + terreno heightmap + `FogExp2` + sombras macias), `ultrarealistic-photo-2.5d`, `ultrarealistic-video-bg` e `fictional-stylized`.

4. **Objetos & Primitivas (`/objects` · Firestore `procedural_objects`)**:
   - Multi-modal: `2d-vector` (SVG editorial animado), `3d-procedural` (malhas Three.js PBR com texturas procedurais/CC0 + HDRI + sombras), `3d-model-gltf` (modelos `.glb`/`.gltf` reais da Poly Haven CC0) e `ultrarealistic-cutout` (PNG recortado 2.5D); suporta `simple | complex` e `static | animated`.

5. **Personagens & Rigging (`/characters` · Firestore `procedural_characters`)**:
   - Multi-modal: `2d-vector-rig` (14 juntas hierárquicas + solver IK 2 ossos + piscar + lip-sync), `3d-procedural-rig` (Three.js PBR articulado), `3d-avatar-gltf` (`.glb` rigados CC0 como `RobotExpressive.glb`, Quaternius/Kenney com `AnimationMixer`), `3d-vrm-avatar` (`@pixiv/three-vrm` com Spring Bones + lip-sync nativo), `ultrarealistic-photo-rig` e `ultrarealistic-video-avatar`.

6. **Temas & Estilos Visuais (`/styles` · Firestore `styles` · 27 estilos v4.0)**:
   - Design System visual que reveste efeitos, textos, objetos (e adapta shaders/acabamento de mundos e personagens: PBR Realista, Toon/Anime, Claymation fosco, Comic Book, Neon/Cyber) sem deformar layout nem áudio.

7. **Modelos de Vídeo (`/templates` · Firestore `video_models` · v2.0)**:
   - Compostos que unificam `defaultStyleId`, `defaultCaptionThemeId`, `aspectRatio`, `narrativeFormat`, `cast[]`, `worlds[]`, `props[]` e `scenes[]` no `SceneMasterCompositor`.
   - **Regra Universal de Prévia de Modelos**: toda prévia demonstrativa utiliza obrigatoriamente o tema **"Geração de Vídeos com IA"**.

8. **Marca Ativa Global (`users/{uid}/brands` · `ActiveBrandContext`)**:
   - Seletor global no cabeçalho exibe a **logomarca oficial da marca (`logoUrl`)** + swatches da paleta.

---

## 2. Matriz Oficial de Herança de Paleta da Marca Global & Estilos (v7.0)

| Camada / Catálogo | Herda Paleta da Marca Ativa (Global)? | Aceita Seletor de 27 Estilos? | Regra |
| :--- | :---: | :---: | :--- |
| **Textos Animados (`/animated-texts`)** | **SIM** | **SIM** | Aplica `--st-primary` / `--st-accent` da marca com contraste WCAG. |
| **Efeitos Visuais (`/effects`)** | **SIM** | **SIM** | Todos os 50+ efeitos herdam a marca ativa ao vivo. |
| **Objetos 2D & 3D (`/objects`)** | **SIM** | **SIM** | Objetos gráficos/procedurais adotam a paleta da marca (cutouts fotográficos preservam foto). |
| **Temas & Estilos (`/styles`)** | **SIM** | — | Pôsteres e testes mostram os 27 estilos com a marca ativa. |
| **Modelos de Vídeo (`/templates`)** | **SIM** | **SIM** | Aplica a marca em efeitos, objetos e legendas do modelo. |
| **Mundos & Ambientes (`/worlds`)** | **NÃO** | **SIM** | **Preserva cores naturais próprias do cenário**; apenas o acabamento/shader/LUT muda com o Estilo. |
| **Personagens (`/characters`)** | **NÃO** | **SIM** | **Preserva pele, cabelo e vestimenta próprios**; apenas o acabamento/shader/LUT muda com o Estilo. |

- **Fallback sem marca ativa**: paleta secundária neutra da plataforma (**prata, cinza claro, cinza escuro, branco e preto** — zero azul e zero dourado nas prévias animadas).

---

## 3. Como a IA Orquestra Todas as Peças (Fluxo v7.0)
1. **Showrunner & Bíblia**: lê Marca (logo + paleta + voz + cofre), Estilo Visual (shader + `aiDirectives`) e índices compactos de Efeitos, Textos, Mundos, Objetos e Personagens; trava `cast[]`, `worlds[]` e `props[]` para continuidade entre cenas.
2. **Roteiro & Coreografia**: gera `fullNarration` (ou diálogos) e `scenes[]` conectando `worldId`, `cameraMove`, `characterBindings[]`, `propBindings[]`, `effectId`, `captionThemeId` e `animatedTextLayers[]`.
3. **Sincronia por Áudio Mestre**: timestamps de palavra (`wordTimings[]`) do TTS dirigem simultaneamente **Karaoke**, **Lip-Sync** dos personagens e cortes de cena; SFX reais (efeitos + cues de texto/ação) disparam no milissegundo exato da colisão.
4. **Fontes 3D/Mídia 100% Grátis sem API Key**: Poly Haven API (`api.polyhaven.com` — HDRIs 360°, PBR Textures, Modelos `.glb` CC0), ambientCG (`ambientcg.com/api/v2/full_json`), Three.js CC0 (`RobotExpressive.glb`), `@pixiv/three-vrm`, Openverse CC, Wikimedia Commons e Archive.org.

---

## 4. Regras de Sincronia, Brand Lock, Zero Deformação & Guardrails Windows
- **Slots `[data-media-slot]`**: obrigatórios nos efeitos atômicos com `object-fit: cover`.
- **Zero Deformação**: estilos usam apenas `--st-*` e classes semânticas `.fx-*`.
- **Áudio**: coerência sonora > aleatoriedade; impacto físico no frame exato (`startSec + duration`); `maxDurationSec` em sons contínuos (`typing`, `riser`); rota same-origin `/api/studio/effects/audio/[assetId]`.
- **Windows / PowerShell 5.1**: prefira Node.js (`.js`) + `ffmpeg`/`ffprobe` + `curl.exe`; use `;` em vez de `&&`.
- **Roteamento de Skills**: `studio-assets-craftsman` (ativos individuais), `archive-org-visual-db` (B-roll/texturas), `roto-cutout-compositor` (recortes/3D breakout), HyperFrames + GSAP + Three.js + FFmpeg (render local).
