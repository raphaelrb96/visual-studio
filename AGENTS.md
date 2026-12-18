---
description: Arquitetura Oficial v8.0 Desacoplada (Marca Global com Upload Logo/Auto-Paleta x 27 Estilos x 50 Efeitos x Textos Animados + Edge TTS WordBoundary x Mundos HDRI 360° + PBR Real CC0 x Objetos Poly Haven x Personagens GLB/VRM + Visemas x Shared WebGL Pool x Renderizador Determinístico v8 x Guia de Instruções /guide).
---

# Visual Studio — Arquitetura Oficial v8.0

## 1. Ecossistema em Camadas 100% Desacopladas
> **NOTA DE ARQUIVAMENTO UI (`lib/feature-flags.ts` · `SHOW_PROCEDURAL_WORLDS_CHARS_OBJECTS = false`)**: Os módulos de **Mundos/Ambientes (`/worlds`)**, **Objetos 2D/3D (`/objects`)** e **Personagens (`/characters`)** foram **ocultados da interface** (sidebar, `/create`, `/templates`, `/video-editor`, `/effects`, `/guide`), mantendo **100% da arquitetura, rotas, motores Three.js/PBR/GLB/VRM, APIs e coleções Firestore intactos e arquivados** para reativação futura em 1 linha.

Toda produção audiovisual ativa combina camadas independentes sincronizadas sob um **Clock Mestre Único (`t`)**:

1. **Efeitos Visuais (`/effects` · Firestore `effects` · 50 ativos)**:
   - Componentes atômicos de movimento, layout e som sincronizado em palco virtual fixo **`360×640` (9:16)** (escala exata `3x` para `1080×1920`).
   - Clock Mestre Único (`FX_READY` + `FX_SEEK` → `tl.time(t)`) com decodificação Web Audio API e corte de silêncio inicial (`< 1ms`).

2. **Textos Animados & Legendas (`/animated-texts` · Firestore `animated_texts` · 14 presets + 10 temas)**:
   - Camada `AnimatedTextLayer` suportando 7 tipos: `caption`, `headline`, `description`, `text`, `topic`, `code-block`, `checklist-block`.
   - Sincronia real palavra-a-palavra via **`/api/studio/tts-sync`** (`edge-tts-universal` `WordBoundary` + `lib/tts-viseme-sync.ts`).

3. **Mundos & Ambientes (`/worlds` · Firestore `procedural_worlds` · 12 presets)**:
   - Multi-modal: `2d-parallax`, `3d-procedural` (Three.js PBR + HDRI 360° Poly Haven CC0 + texturas PBR 1K reais + `FogExp2` + sombras macias), `ultrarealistic-photo-2.5d`, `ultrarealistic-video-bg` e `fictional-stylized`.
   - Upload privado de `.hdr`, fotos 2.5D e vídeos `.mp4` + explorador ao vivo de 1.004 HDRIs Poly Haven CC0.

4. **Objetos & Primitivas (`/objects` · Firestore `procedural_objects` · 19 ativos)**:
   - Multi-modal: `2d-vector`, `3d-procedural` (PBR), `3d-model-gltf` (7 modelos reais Poly Haven/Khronos CC0 + buscador de 522 modelos) e `ultrarealistic-cutout` + upload privado `.glb`/`.png`.

5. **Personagens & Rigging (`/characters` · Firestore `procedural_characters` · 15 ativos)**:
   - Multi-modal: `3d-avatar-gltf` (6 modelos 3D rigados reais com `AnimationMixer` e mapeamento `matchGltfClipForAction`), `3d-vrm-avatar` (`@pixiv/three-vrm` com Spring Bones + visemas fonéticos PT-BR `aa`/`ee`/`ih`/`oh`/`ou`), `3d-procedural-rig` PBR, `2d-vector-rig` editorial 14 juntas + IK 2 ossos, `ultrarealistic-photo-rig`, `ultrarealistic-video-avatar` + upload privado `.glb`/`.vrm`.

6. **Temas & Estilos Visuais (`/styles` · Firestore `styles` · 27 estilos v4.0)**:
   - Reveste efeitos, textos, objetos, mundos e personagens traduzindo automaticamente para shaders 3D (`pbr-realistic`, `toon-cel` com Inverted-Hull Ink Outline, `clay-matte`, `wireframe-neon` com `EdgesGeometry`, `retro-pixel`).

7. **Modelos de Vídeo (`/templates` · Firestore `video_models` · 10 modelos v2.0)** & **Editor NLE (`/video-editor`)**:
   - Compostos unificados no `SceneMasterCompositor` com keyframes suaves (`posX/Y/scale → endPosX/Y/endScale`), waveform de áudio visual e exportação de manifesto determinístico v8.0.
   - **Regra Universal de Prévia de Modelos**: toda prévia demonstrativa utiliza obrigatoriamente o tema **"Geração de Vídeos com IA"**.

8. **Marca Ativa Global (`/brands` · `ActiveBrandContext`)**:
   - Seletor global no cabeçalho com **logomarca oficial**, upload direto para Firebase Storage + extração automática das 3 cores dominantes da logo.

9. **Guia de Instruções Interativo (`/guide`)**:
   - Documentação prática em linguagem super simples dentro da plataforma ensinando todos os conceitos e o passo a passo de uso.

---

## 2. Matriz Oficial de Herança de Paleta da Marca Global & Estilos (v8.0)

| Camada / Catálogo | Herda Paleta da Marca Ativa (Global)? | Aceita Seletor de 27 Estilos? | Regra |
| :--- | :---: | :---: | :--- |
| **Textos Animados (`/animated-texts`)** | **SIM** | **SIM** | Aplica `--st-primary` / `--st-accent` da marca com contraste WCAG. |
| **Efeitos Visuais (`/effects`)** | **SIM** | **SIM** | Todos os 50 efeitos herdam a marca ativa ao vivo. |
| **Objetos 2D & 3D (`/objects`)** | **SIM** | **SIM** | Objetos gráficos/procedurais adotam a paleta da marca (cutouts fotográficos preservam foto). |
| **Temas & Estilos (`/styles`)** | **SIM** | — | Pôsteres e testes mostram os 27 estilos com a marca ativa. |
| **Modelos de Vídeo (`/templates`)** | **SIM** | **SIM** | Aplica a marca em efeitos, objetos e legendas do modelo. |
| **Mundos & Ambientes (`/worlds`)** | **NÃO** | **SIM** | **Preserva cores naturais próprias do cenário**; apenas o acabamento/shader/LUT muda com o Estilo. |
| **Personagens (`/characters`)** | **NÃO** | **SIM** | **Preserva pele, cabelo e vestimenta próprios**; apenas o acabamento/shader/LUT muda com o Estilo. |

- **Fallback sem marca ativa**: paleta secundária neutra da plataforma (**prata, cinza claro, cinza escuro, branco e preto** — zero azul e zero dourado nas prévias animadas).

---

## 3. Infraestrutura v8.0 (Performance, Render Offline & Qualidade)
- **Pool Único WebGL (`lib/procedural-world/shared-webgl-pool.ts`) + Cache Persistente (`asset-cache.ts`)**: 1 único `THREE.WebGLRenderer` compartilhado + Cache API (`visual-studio-3d-cache-v8`) para `.hdr`/`.glb`/`.gltf`/`.vrm` — **0 erros de contexto WebGL perdido**.
- **Renderizador Offline Determinístico (`app/stage-render/page.tsx` + `render-engine/v8_deterministic_renderer.js` + `worker/src/services/hyperframes.ts`)**: seek frame-a-frame (`window.__VT_SEEK(t)`) + FFmpeg `libx264` + masterização de áudio `-14 LUFS`.
- **Verificação Automatizada**: `npm run verify` (`node scripts/verify_studio_integrity.js [--live]`) + `npx tsc --noEmit`.
- **Windows / PowerShell 5.1**: use `;` em vez de `&&`; prefira Node.js (`.js`) + `ffmpeg`/`ffprobe` + `curl.exe`.
