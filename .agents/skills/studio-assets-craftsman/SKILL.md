---
name: studio-assets-craftsman
description: >-
  Creates, refines, and polishes Visual Studio v5.0 decoupled assets one by one: atomic Visual Effects (effects/{id} on 360x640 stage with [data-media-slot] and exact SFX sync), Visual Themes & Styles (styles/{id} with zero-deformation --st-* CSS skins), and composite Video Models (video_models/{id} with "Geração de Vídeos com IA" previews). Use whenever creating new effects/styles/models or polishing existing ones individually.
---

# Studio Assets Craftsman (v5.0)

Padroniza a criação e a lapidação individual (um a um) dos três ativos desacoplados da plataforma Visual Studio, garantindo zero deformação, slots reais de mídia, sincronia exata de áudio e compatibilidade imediata com o Motor Local e Nuvem.

> Para a tabela completa de tokens `--st-*`, classes `.fx-*`, limites `maxChars` e os 21 IDs de SFX reais verificados, leia `references/contracts_v5.md`.

---

## 1. Mapa de Arquivos Oficiais

| Camada | Código-Fonte | Sincronização Firestore | Coleção |
| :--- | :--- | :--- | :--- |
| **Efeitos Visuais (50+)** | `extractor/batch_1..6_*.js` + `lib/builtin-effects.ts` + `lib/compact-effects-index.ts` | `node extractor/run_all_45_effects_jobs.js` | `effects/{id}` |
| **Temas & Estilos (27+)** | `lib/visual-styles.ts` | `node extractor/sync_v4_styles_and_models.js` | `styles/{id}` |
| **Textos Animados (14+)** | `lib/animated-text.ts` + `AnimatedTextRuntime.tsx` | `node extractor/sync_v4_styles_and_models.js` | `animated_texts/{id}` |
| **Mundos & Ambientes (12+)** | `lib/procedural-world/environments.ts` + `ProceduralWorldRuntime.tsx` | `node extractor/sync_v4_styles_and_models.js` | `procedural_worlds/{id}` |
| **Objetos 2D/3D (16+)** | `lib/procedural-world/objects.ts` + `ProceduralObjectRuntime.tsx` | `node extractor/sync_v4_styles_and_models.js` | `procedural_objects/{id}` |
| **Personagens (10+)** | `lib/procedural-world/characters.ts` + `ProceduralCharacterRuntime.tsx` | `node extractor/sync_v4_styles_and_models.js` | `procedural_characters/{id}` |
| **Modelos de Vídeo (10+)** | `lib/video-models.ts` + `SceneMasterCompositor.tsx` | `node extractor/sync_v4_styles_and_models.js` | `video_models/{id}` |

> **Regra de Marca Global (v7.0)**: Textos Animados, Efeitos Visuais, Objetos 2D/3D, Estilos e Modelos herdam automaticamente a paleta da Marca Ativa (`useActiveBrand()`). **Mundos e Personagens NÃO herdam a cor da marca** (preservam cores naturais próprias), mas aceitam o seletor de 27 Estilos para trocar shader/acabamento visual.

---

## 2. Fluxo de Criação / Lapidação — Efeito Visual (`effects/{id}`)

1. **Palco e Responsividade**: projete exclusivamente em **`360×640` (9:16)** usando `.fx-stage` com margem interna segura (`22px`) e **zero sobreposição** de elementos.
2. **Slots de Mídia Obrigatórios (`[data-media-slot]`)**:
   - Todo efeito DEVE ter ao menos 1 container visual real (`.fx-media-box` com `<img class="fx-media-img" data-media-slot="hero" ...>`) e suporte a `bg`, `card-1..3` ou `sticker` conforme o layout.
   - Use placeholders de `extractor/media_slot_helpers.js` (`draftPhotoWide`, `draftPhotoPortrait`, `draftPhotoSquare`, `draftBgPhoto`, `draftSticker`) para prévia instantânea em `/effects`.
   - Declare `supportsMedia: true` e `mediaSlots: [{ slot, aspectRatio, kind, label }]`.
3. **Zero Deformação de Skinning**:
   - Use **apenas** variáveis `var(--st-*)` e classes semânticas (`.fx-stage`, `.fx-card`, `.fx-card-alt`, `.fx-media-box`, `.fx-pill`, `.fx-cta`, `.fx-title`, `.fx-muted`, `.fx-bar`).
   - Nunca hardcode cores que impeçam a troca de estilo ou o **Brand Palette Lock**.
4. **Duração Natural & Animação GSAP + Timeline + Áudio 1:1**:
   - **Proibido engessar em 5s fixos**: defina a duração natural em `extractor/natural_pacing_v5.js` e `lib/video-models.ts` (`2.6s–3.4s` para impactos/transições rápidas, `3.8s–4.5s` para editoriais médios, `5.6s–6.5s` para UI/checklists/gráficos multi-etapas). Zero tempo morto congelado e zero correria!
   - Cada tween principal em `gsapTimeline` deve espelhar uma entrada em `timelineLayers[]` e um cue coerente em `audio.sfxCues[]` usando IDs reais de `SFX` (ver `references/contracts_v5.md`).
   - Impactos físicos (`power4.in`, carimbos): disparar SFX no frame exato da colisão (`startSec + duration`).
   - Sons contínuos (`typing`, `riser`): informar `maxDurationSec` igual à duração visual.
5. **Índice Compacto**: ao criar um efeito novo ou alterar variáveis, atualize `lib/compact-effects-index.ts` com `slots` e `maxChars`.

---

## 3. Fluxo de Criação / Lapidação — Tema & Estilo (`styles/{id}`)

1. **Estilo é Capa Visual (Design System)** — nunca roteiro ou sequência de cenas.
2. Edite ou adicione um `StyleSeed` em `lib/visual-styles.ts`:
   - Garanta contraste WCAG explícito em 3 pares: `canvasBg` ↔ `textPrimary`, `surfaceBg` ↔ `surfaceText`, `primary` ↔ `onPrimary`.
   - Defina `aiDirectives` completos (`imagePromptPrefix`, `imagePromptNegative`, `lightingDirective`, `colorGradingLut`).
   - Crie um `artSvg` marcante para o pôster de prévia em `/styles`.
3. **Proibição Absoluta**: nunca adicione seletores genéricos destrutivos (`[class*="box"]`, `[class*="row"]`, `.c`, `.b`) no `cssSkinOverride` — apenas `--st-*` e classes `.fx-*`.

---

## 4. Fluxo de Criação / Lapidação — Modelo de Vídeo (`video_models/{id}`)

1. **Regra Universal de Prévia**: toda cópia demonstrativa (`title`, `headline`, `caption`, `narrationText`) DEVE falar sobre **"Geração de Vídeos com IA"**.
2. **Sequência Dinâmica**:
   - Combine efeitos variados de `effects/{id}` sem repetir o mesmo `effectId` em cenas consecutivas.
   - Defina `mediaQuery` (em inglês, descritivo e fotográfico) para cada cena preencher automaticamente os `[data-media-slot]` na prévia em `/templates`.
   - Escolha um `defaultStyleId` válido de `lib/visual-styles.ts` (o player permite trocar entre todos os 27 estilos ao vivo).

---

## 5. Verificação Obrigatória Pós-Lapidação

Execute sempre no workspace `c:\Users\Vaio\Projetos\visual-studio` (PowerShell 5.1 — use `;`):

```powershell
node extractor/run_all_45_effects_jobs.js; if ($LASTEXITCODE -eq 0) { node extractor/sync_v4_styles_and_models.js }; if ($LASTEXITCODE -eq 0) { npx tsc --noEmit }
```

Confirme antes de encerrar:
- `ALL_45_EFFECTS_VERIFIED_AND_SYNCED_OK` (ou nova contagem se adicionou efeitos; atualize o check de contagem em `run_all_45_effects_jobs.js` ao expandir além de 45).
- `SYNC_V4_OK` com a contagem exata de `styles`, `video_models` e `effects`.
- `npx tsc --noEmit` encerrando com `exit code 0`.
