---
description: Arquitetura Oficial v12.0 — Admin Manager Studio (7 Editores Imersivos + Super Timeline Interativa Bidirecional + Storage Explorer + Métricas + Cofre AES-256-GCM + Usuários 360°), 100% Cloud-First (Firebase Storage + Cloud Firestore como única fonte da verdade), Direção Visual Cinematográfica (`cartoon-world-director`), Ecossistema 2D/2.5D com 33 Estilos Estruturais, Pipeline Cinematográfico de 8 Camadas para Ambientes e Narrativa-Primeiro.
---

# Visual Studio — Arquitetura Oficial v12.0 (Admin Manager Studio · Cloud-First · 2D/2.5D · 8 Camadas · Narrativa-Primeiro)

## 1. Lei Fundamental: Cloud-First + Narrativa-Primeiro (Narration-First)
> **Regra Absoluta v11.9**:
> 1. **Nuvem como Única Fonte da Verdade**: **NUNCA** hardcodar narrações `.mp3` ou manifestos estáticos no código! Modelos (`video_models`), narrações (`global_audio_assets` + Firebase Storage), ambientes (`procedural_worlds`), objetos (`procedural_objects`), personagens (`procedural_characters`), efeitos (`effects`), textos animados (`animated_texts`) e estilos (`styles`) vivem no **Cloud Firestore + Firebase Storage**. Qualquer edição feita no **Aplicativo do ADM** (`PUT/PATCH /api/admin/catalog`) surte efeito imediato em toda a plataforma (respeitando `isActive` e nunca sobrescrevendo edições da nuvem com fallbacks locais).
> 2. **Narrativa-Primeiro**: A duração real da narração na nuvem (`scene.narrationDurationSec`) SEMPRE comanda `scene.durationSec`, `startSec`, animações de texto, efeitos, personagens, objetos e gatilhos de SFX — nunca o inverso!
- **Motor Cloud de Narração (`lib/server/model-narration-cloud.ts` + `app/api/studio/narrations/[assetId]/route.ts`)**:
  - `syncModelNarrationsToCloud(model)` calcula `narrationTextHash = sha1(voice|narrationText)` por cena: reaproveita em 0ms cenas inalteradas e sintetiza/sobe para o Firebase Storage (`global/model-narrations/<modelId>/s<order>-<hash>.mp3`) **apenas** cenas criadas ou editadas pelo ADM, atualizando `narrationAudioUrl`, `narrationStoragePath`, `narrationDurationSec` e `narrationWords` no Firestore automaticamente em `PUT /api/admin/catalog` e `POST /api/studio/models`.
  - `GET /api/studio/narrations/[assetId]` faz streaming same-origin com suporte a HTTP `Range` (`206 Partial Content`) e cache imutável por hash para seek instantâneo na Super Timeline.
  - `lib/video-models.ts` (`resolveSceneSfxCues`) garante SFX coerentes em 100% das cenas de todos os modelos.

## 2. Ecossistema 2D/2.5D & Pipeline Cinematográfico de 8 Camadas para Ambientes
> **Decisão Arquitetural 2D/2.5D & Three.js**: Suporte híbrido a renderização vetorial 2D/SVG e **Three.js / WebGL (`.glb` / `.vrm` / malhas procedurais 3D)** exibidos em 2.5D no palco. Todos os **33 Temas & Estilos** transformam estruturalmente geometria, contorno, materiais, tipografia e FPS em Personagens, Objetos, Textos, Efeitos e Ambientes.
- **Ambientes 2D/2.5D (`lib/procedural-world/environments.ts` + `lib/procedural-world/environment-pipeline.ts` + `components/studio/runtimes/ProceduralWorldRuntime.tsx`)**:
  - **6 Palcos Minimalistas de Estúdio + 1 Cenário 2.5D Gerado por IA**: `world-minimal-dark-studio`, `world-editorial-paper`, `world-blueprint-grid`, `world-infinity-cyclorama` (chão fixo oficial de avatares), `world-cinema-bokeh`, `world-minimal-collage-layers` e `world-ai-scenic-25d` (foto/vídeo 2.5D com `groundPlane.groundY` calibrado).
  - **Pipeline de 8 Camadas Independentes (`EnvironmentRenderPipeline` em `environment-pipeline.ts`)**: `1 model` (com `inkOutlines` em plum `#241726`), `2 base colour`, `3 texture` (inclui `painted-toon`), `4 shading` (sombras coloridas violeta `#5B5173`, nunca cinza morto), `5 lighting` (nuvens pintadas em 3 tons + sol contraluz `#FFCF9E`), `6 fog`, `7 rain` (clima + respingos no chão), `8 post-processing` (DoF seletivo `dofBlur` apenas no plano de fundo distante, `warmBlackLift` `#231314`, bloom, LUT, vinheta, film grain, aberração cromática) — funcionando tanto no render vetorial **2D** (`environments.ts`) quanto em overlay atmosférico **2.5D** (`ProceduralWorldRuntime.tsx`).
  - **Integração de Luz da Cena (`SceneLightContext` + Skill `.agents/skills/cartoon-world-director/SKILL.md`)**: `extractSceneLightContext(world)` extrai direção, cor de luz principal, rim light e cor de sombra do ambiente ativo e propaga automaticamente para `ProceduralCharacterRuntime` (`characters.ts`: contorno plum `#241726` ponderado, meia-lua pintada de forma, piscada em 4 estágios e walk bounce plantado) e `ProceduralObjectRuntime` (`objects.ts`) via `SceneMasterCompositor.tsx` e `/video-editor`.
  - **Inspetor 1→8 (`components/studio/EnvironmentPipelineInspector.tsx`)**: toggle ON/OFF por camada, **8 presets de look** (incluindo *Dia Pintado Toon* e *Golden Hour Pintado*), controles de `inkOutlines`, `dofBlur` e `warmBlackLift`, e slider **Comparar 1→8** no modal fullscreen de `/worlds`.
- **Motor de Imersão 2D (`lib/studio-2d/`)**:
  - `style-shader-2d.ts` (33 estilos → 18 modos estruturais + `quantizeStyleTime`), `use-style-font.ts` (Google Fonts dinâmicas), `dual-palette.ts` (cor da marca prioritária + contraste oposto garantido; **ZERO logomarca automática** em ambientes, objetos ou personagens globais).

## 3. Palco Responsivo Full-Bleed (`9:16 | 16:9 | 1:1`) & Interface Limpa
- **Responsividade Real (não apenas letterbox!)**:
  - `components/studio/StudioFullscreenPreviewModal.tsx`: modal 100vw×100vh com palco full-bleed sem bordas/margens desperdiçadas, seletor de formato `9:16 | 16:9 | 1:1` e Super Timeline redimensionável (`min 184px` / `max min(440px, 50vh)`).
  - `components/studio/VirtualStageCanvas.tsx` + `components/effects/EffectStageFrame.tsx` + `components/studio/SceneMasterCompositor.tsx`: resolução lógica nativa por formato (`360×640`, `640×360`, `480×480`) com **reflow horizontal inteligente em `16:9`** (realoca personagens/objetos e textos lado a lado, expande cards/grids para 2 colunas e mantém backgrounds 2D/2.5D 100% edge-to-edge sem faixas laterais vazias).
- **Sidebar & Páginas Limpas**:
  - Sidebar com `/styles` promovido + Biblioteca de Mídia (`/media`) em 2 containers sem card de marca duplicado nem switch de paleta.
  - Páginas de usuário (`/effects`, `/animated-texts`, `/worlds`, `/objects`, `/characters`, `/styles`, `/templates`) sem botões administrativos de *Sincronizar* ou *Extrair*.

---

## 4. Admin Manager Studio v12.0 (`/admin`)
- **7 Editores Imersivos + Super Timeline Interativa (`AdminAssetWorkbenchShell.tsx` + `AdminInteractiveTimeline.tsx` + `lib/admin/studio-timeline-adapters.ts`)**: edição ao vivo de `video_models`, `effects`, `procedural_worlds`, `procedural_characters`, `procedural_objects`, `styles` e `animated_texts` com prévia fiel (`9:16 | 16:9 | 1:1`), SFX sincronizados no playhead, Assistente IA (`/api/admin/catalog/ai-edit`) e persistência direta no Firestore + `data_ledger`.
- **Storage Explorer (`/admin/media`)**: navegação real diretório-por-diretório (`adminStorage` / `getAdminBucket`), streaming `Range 206`, upload, edição de metadados/renomear, exclusão sincronizada e auditoria de órfãos.
- **Operação, Métricas, Usuários 360° & Cofre de Integrações**: Dashboard (`/admin` com OKRs editáveis em `platform_config/admin_goals`), Métricas (`/admin/metrics` com `count()` aggregations e exportação CSV/JSON), Jobs multi-tenant (`collectionGroup('jobs'|'plans'|'videos')`), Usuários 360° (Auth + Firestore + Custom Claims) e Central de Integrações (`/admin/integrations` com cofre `AES-256-GCM` em `platform_config/integrations_vault`).

---

## 5. Infraestrutura, Render Determinístico & Verificação
- **Renderizador Offline Determinístico**: `app/stage-render/page.tsx` + `render-engine/v8_deterministic_renderer.js` + `worker/src/services/hyperframes.ts`.
- **Sincronizar Catálogo Inicial na Nuvem**: `node scripts/sync_cloud_catalog.js`.
- **Verificação Automatizada**: `node scripts/verify_studio_integrity.js` + `npx tsc --noEmit`.
- **Windows / PowerShell 5.1**: use `;` em vez de `&&`; prefira Node.js (`.js`) + `ffmpeg`/`ffprobe` + `curl.exe`.
