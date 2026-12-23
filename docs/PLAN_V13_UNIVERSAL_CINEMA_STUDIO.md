# Visual Studio — Plano Mestre v13.0: Universal Cinema Studio
## (2D/2.5D + Cinema 3D via Código + Vídeos Realistas/IA + Face Swap + Lip-Sync Real + Novelas & Séries Multi-Episódio)

> **Propósito deste documento**: Mapeamento técnico e arquitetural **completo e granular** em todas as camadas da plataforma (**Schema Firestore/Storage, Algoritmos & Lógica, Motores de Renderização, APIs, Jobs & Workers, Frontend do Usuário e Painel Admin**) para acoplar uma nova geração de produção audiovisual cinematográfica **sem quebrar absolutamente nada** do ecossistema v12.0 atual.

---

## 1. Princípio Arquitetural Central: Sistema Universal, Motores Polimórficos

A plataforma **não** é dividida em "site 2D" e "site 3D/IA". Existe **1 único Sistema Universal** (mesma Super Timeline, mesmos Modelos de Vídeo, mesmos 41 Estilos, mesmos Textos Animados, mesmo Áudio Cloud-First, mesmo Renderizador MP4) com **3 Motores de Cena intercambiáveis por cena (`scene.engineMode`)**:

| `scene.engineMode` | Motor Interno | Uso Ideal | Custo & Velocidade |
| :--- | :--- | :--- | :--- |
| **`2d-vector`** *(atual)* | `ProceduralWorldRuntime` + `ProceduralCharacterRuntime` + `ProceduralObjectRuntime` (SVG/2.5D) | Motion graphics, explainers, infográficos, desenhos 2D | Custo zero · Tempo real (60fps) |
| **`3d-cinema`** *(novo)* | **`Cinema3DStageRuntime`** (1 único `<canvas>` Three.js unificado com ACES Filmic, PBR, HDRI, `.glb`/`.vrm`, sombras reais, câmera com FOV/easing e DoF) | Filmes 3D, animações estilo Pixar/Unreal, documentários 3D, cenários com câmera livre | Custo zero (GPU local/worker) · Determinístico |
| **`ai-video-realistic`** *(novo)* | **`RealisticVideoStageRuntime`** (Clipe gerado por IA + Face Swap + Lip-Sync realista em vídeo/foto, servido via cache Cloud Storage por hash) | Novelas realistas, comerciais cinema, apresentadores reais, troca de rosto e fala sincronizada | Custo por geração (controlado por cache hash + créditos) |

> **Regra de Ouro**: Dentro do **mesmo vídeo** (e da mesma Super Timeline), a Cena 1 pode ser `ai-video-realistic`, a Cena 2 `3d-cinema` e a Cena 3 `2d-vector` — todos recebendo os mesmos **Textos Animados (`L4`)**, **Efeitos (`L1`)**, **Transições (`SceneTransitionStage`)**, **Diálogos/Narração (`A1`)** e **SFX (`A2/A3`)**.

---

## 2. Mapeamento Completo de Schema (Cloud Firestore + Firebase Storage)

### 2.1. Extensões Retrocompatíveis nas Coleções Existentes
Nenhuma coleção atual sofre breaking change; todos os novos campos são opcionais:

1. **`video_models/{modelId}` → `VideoModelScene`** (`lib/video-models.ts`):
   ```ts
   engineMode?: '2d-vector' | '3d-cinema' | 'ai-video-realistic';
   // Cinema 3D:
   cameraTrack?: Array<{
     timeSec: number;
     pos: [number, number, number];
     target: [number, number, number];
     fov: number;
     easing?: 'linear' | 'easeInOutCubic' | 'easeOutExpo';
   }>;
   lightingRig3D?: {
     hdriAssetId?: string;
     keyIntensity?: number;
     fillColor?: string;
     rimIntensity?: number;
     dofFocusDist?: number;
     dofAperture?: number;
   };
   // Diálogos Multi-Personagem (Novelas / Cenas com 2+ falas):
   dialogueLines?: Array<{
     id: string;
     characterId: string;
     voiceId: string;
     text: string;
     emotion?: 'neutral' | 'angry' | 'sad' | 'happy' | 'whisper' | 'dramatic';
     startSec: number;
     durationSec: number;
     audioAssetId?: string;
     audioUrl?: string;
     textHash?: string;
     words?: SyncedWordTiming[];
   }>;
   // Vídeo Realista / IA + Face Swap + Lip-Sync:
   aiVideoSpec?: {
     provider: 'gemini-omni' | 'veo' | 'kling' | 'runway' | 'local-comfy' | 'uploaded';
     prompt: string;
     negativePrompt?: string;
     referenceImageUrl?: string;
     seed?: number;
     durationSec: number;
     motionStrength?: number;
     faceSwap?: {
       enabled: boolean;
       faceIdentityId: string;
       targetFaceIndex?: number;
       blendStrength?: number; // 0.0 - 1.0
     };
     lipSync?: {
       enabled: boolean;
       driver: 'musetalk' | 'wav2lip' | 'liveportrait' | 'heygen' | 'viseme-3d';
       sourceAudioRef: 'narration' | string; // dialogueLineId
     };
     // Cache determinístico na nuvem (evita regerar se nada mudou):
     specHash?: string;
     renderedClipStoragePath?: string;
     renderedClipUrl?: string;
     status?: 'idle' | 'generating_video' | 'swapping_face' | 'lip_syncing' | 'ready' | 'error';
   };
   ```

2. **`procedural_characters/{id}` (`CharacterBlueprint`)**:
   - Adicionar suporte a identidade completa multi-motor:
     - `model3dUrl?: string` (`.glb` / `.vrm` no Storage);
     - `vrmBlendshapeMap?: Record<LipSyncViseme, string>` (mapeamento direto dos 6 visemas PT-BR para blendshapes 3D);
     - `faceIdentityId?: string` (vínculo com identidade facial realista para Face Swap / Lip-Sync);
     - `defaultVoiceId?: string` (voz PT-BR fixa do personagem em novelas).

3. **`procedural_worlds/{id}` (`EnvironmentBlueprint`)**:
   - Adicionar `world3dSpec?: { hdriUrl?: string; glbSceneUrl?: string; proceduralKit?: 'city-noir' | 'studio-cyclorama' | 'interior-living' | 'nature-valley' | 'sci-fi-corridor'; fogColor?: string; fogDensity?: number; groundRoughness?: number }`.

### 2.2. Novas Coleções Multi-Tenant & Globais

| Coleção Firestore | Escopo | Finalidade | Campos Principais |
| :--- | :--- | :--- | :--- |
| **`users/{uid}/brands/{brandId}/series/{seriesId}`** | Usuário/Marca | **Bíblia da Novela / Série** (mantém continuidade entre episódios) | `title`, `synopsis`, `genre`, `visualStyleId`, `defaultEngineMode`, `cast[]` (`characterId`, `role`, `voiceId`, `faceIdentityId`, `wardrobeNotes`), `recurringWorldIds[]`, `storyMemorySummary`, `episodeCount`, `createdAt` |
| **`users/{uid}/brands/{brandId}/series/{seriesId}/episodes/{episodeId}`** | Usuário/Marca | **Episódio da Série** (compilável direto para `plans` / `video_models` / `jobs`) | `episodeNumber`, `title`, `cliffhanger`, `summaryForNextEp`, `scenes[]` (mesmo contrato de `VideoModelScene`), `status` (`draft \| script_ready \| assets_ready \| rendering \| done`), `outputVideoId` |
| **`users/{uid}/brands/{brandId}/face_identities/{faceId}`** | Usuário/Marca | **Cofre de Rostos / Elenco Realista** (com termo de consentimento) | `name`, `sourcePhotos[]` (`storagePath`, `angle: front\|left\|right`), `embeddingStatus`, `consentVerified: boolean`, `consentTimestamp`, `linkedCharacterId`, `isActive` |
| **`ai_media_cache/{specHash}`** | Global / Tenant | **Cache Deduplicado de Clipes IA, Face Swap & Lip-Sync** | `specHash`, `kind` (`ai_video \| face_swap \| lip_sync`), `provider`, `storagePath`, `durationSec`, `costUsd`, `createdAt`, `lastUsedAt` |
| **`global_3d_assets/{assetId}`** | Global (Admin) | **Biblioteca Oficial `.glb` / `.vrm` / `.hdr`** | `kind` (`character_vrm \| character_glb \| prop_glb \| world_glb \| hdri`), `storagePath`, `polyCount`, `sizeBytes`, `license` (`CC0 \| MIT \| Proprietary`), `thumbnailUrl`, `tags[]`, `isActive` |

### 2.3. Estrutura no Firebase Storage
```text
global/
  ├── 3d-assets/{characters,props,worlds,hdri}/<assetId>.{glb,vrm,hdr}
  └── model-narrations/<modelId>/s<order>-<hash>.mp3
users/{uid}/brands/{brandId}/
  ├── face-identities/<faceId>/{front,left,right}.png
  ├── series/<seriesId>/ep<num>/
  │     ├── dialogues/<lineId>-<hash>.mp3
  │     ├── ai-clips/<sceneOrder>-<specHash>.mp4
  │     ├── swapped/<sceneOrder>-<specHash>.mp4
  │     └── lipsync/<sceneOrder>-<specHash>.mp4
  └── videos/<jobId>.mp4
```

---

## 3. Algoritmos, Lógica & Engenharia de Renderização

### 3.1. Motor Cinema 3D Unificado (`lib/cinema-3d/` + `Cinema3DStageRuntime.tsx`)
- **Regra do Canvas Único**: Quando `scene.engineMode === '3d-cinema'`, `SceneMasterCompositor.tsx` monta **1 único `<canvas>` WebGL** em `L0–L3` compartilhado por Mundo 3D + Objetos `.glb` + Personagens `.glb`/`.vrm`.
- **Pipeline Look Dev 3D**:
  1. `THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true })` com `ACESFilmicToneMapping` e `SRGBColorSpace`;
  2. `PMREMGenerator` carregando HDRI da cena para reflexos PBR reais;
  3. **Iluminação 3 Pontos** (`DirectionalLight` com shadow map `2048×2048` + `HemisphereLight` com sombra colorida violeta/fria + `SpotLight` de recorte/rim);
  4. **Estilos 41 → Shaders 3D**: tradutor `applyVisualStyleTo3DScene(scene, activeStyle)` (ex.: estilos cartoon/anime trocam para `MeshToonMaterial` + outline invertido; cinema usa PBR completo; neon usa emissivo + UnrealBloomPass);
  5. **Pós-Processamento (`EffectComposer`)**: `RenderPass` → `BokehPass` (DoF focado no personagem) → `UnrealBloomPass` → `OutputPass`.
- **Clock 100% Determinístico**:
  - `seekTo(t)` calcula interpolação de `cameraTrack`, executa `mixer.setTime(t)` em todos os personagens/objetos e aplica visemas PT-BR diretamente nos morph targets (`aa`, `ee`, `ih`, `oh`, `ou`).
  - **Barreira Assíncrona**: incrementa `window.__VT_PENDING_3D_ASSETS` ao carregar `.glb`/`.vrm`/`.hdr` e decrementa após `renderer.compile()`, garantindo captura perfeita no `v8_deterministic_renderer.js`.

### 3.2. Algoritmo de Diálogos Multi-Personagem & Narrativa-Primeiro (Novelas)
- Em cenas com `dialogueLines[]`, o algoritmo `computeMultiSpeakerPacing(dialogueLines)` substitui a narração única:
  1. Calcula `hash = sha1(voiceId + emotion + text)` para cada fala;
  2. Reaproveita em `0ms` falas já sintetizadas no Storage e sintetiza apenas falas novas/editadas;
  3. Encadeia automaticamente `startSec` de cada fala com pausa dramática configurável (`0.18s–0.45s` entre personagens);
  4. `scene.durationSec = sum(dialogueLines) + tailPadding`, disparando automaticamente:
     - **Lip-Sync** apenas no `characterId` que está falando naquele milissegundo;
     - **Corte / Foco de Câmera Automático** (`cameraTrack` alterna plano/close para quem está falando!);
     - **Legenda Karaoke** com cor/badge do personagem falante.

### 3.3. Pipeline de Vídeo Realista + Face Swap + Lip-Sync (Cache por Hash)
- Algoritmo de execução idempotente (nunca desperdiça créditos):
  1. `videoHash = sha1(provider + prompt + refImg + seed + duration)` → busca em `ai_media_cache/{videoHash}`; se existir, reutiliza em `0ms`; senão gera o clipe base;
  2. Se `faceSwap.enabled`: `swapHash = sha1(videoHash + faceIdentityId + blendStrength)` → aplica Face Swap sobre o clipe base e salva no cache;
  3. Se `lipSync.enabled`: `lipHash = sha1(swapHash_or_videoHash + audioHash + driver)` → sincroniza a boca do vídeo com o áudio PT-BR exato da fala/narração e salva o MP4 final da cena;
  4. O `RealisticVideoStageRuntime.tsx` faz `video.currentTime = currentTimeSec` (determinístico) no preview e no `/stage-render`.

---

## 4. Mapeamento Completo de APIs

### 4.1. APIs do Studio (Usuário)
| Rota | Método | Responsabilidade |
| :--- | :--- | :--- |
| `/api/studio/series` | `GET / POST / PATCH / DELETE` | CRUD da Bíblia da Novela/Série (elenco fixo, cenários, memória narrativa) |
| `/api/studio/series/[seriesId]/episodes/generate` | `POST` | Gera roteiro estruturado de novo episódio via Gemini usando `storyMemorySummary` + elenco fixo |
| `/api/studio/faces` | `GET / POST / DELETE` | Upload e gestão de `face_identities` com registro obrigatório de consentimento |
| `/api/studio/ai-video/generate` | `POST` | Enfileira geração de clipe realista (`aiVideoSpec`) com checagem de créditos + cache `ai_media_cache` |
| `/api/studio/ai-video/face-swap` | `POST` | Enfileira troca de rosto em vídeo/foto usando `faceIdentityId` |
| `/api/studio/ai-video/lip-sync` | `POST` | Enfileira Lip-Sync realista combinando clipe/avatar + áudio PT-BR da nuvem |
| `/api/studio/assets-3d` | `GET` | Lista `.glb` / `.vrm` / `.hdr` ativos de `global_3d_assets` |

### 4.2. APIs do Admin
| Rota | Método | Responsabilidade |
| :--- | :--- | :--- |
| `/api/admin/assets-3d` | `GET / POST / PATCH / DELETE` | Upload, preview, validação de polígonos/tamanho e publicação de `.glb`/`.vrm`/`.hdr` |
| `/api/admin/integrations` *(evolução)* | `GET / POST` | Adicionar conectores criptografados (`AES-256-GCM`) para **Video Gen** (Gemini Omni/Veo/Kling/Runway), **Lip-Sync** (MuseTalk/HeyGen) e **Face Swap** (Worker GPU/Replicate/Fal) |
| `/api/admin/pricing/ai-media` | `GET / PUT` | Tabela de custos em créditos por segundo de Vídeo IA, Face Swap e Lip-Sync |

---

## 5. Arquitetura de Jobs & Workers (`worker/src/`)

Evolução do `worker/` para suportar **DAG (Grafo de Etapas)** por Job, em vez de fluxo linear único:

1. **Novos Serviços em `worker/src/services/`**:
   - `ai-video.ts`: adaptador unificado para provedores de vídeo IA (cloud API ou ComfyUI local) com polling e upload automático ao Storage;
   - `face-swap.ts`: adaptador para troca de rosto (InsightFace/ReActor local GPU ou API externa) com preservação de resolução;
   - `lip-sync.ts`: adaptador para Lip-Sync realista (MuseTalk / Wav2Lip / LivePortrait / API) sincronizado ao `.mp3` exato da cena;
   - `cinema-3d.ts`: pré-validação de assets `.glb`/`.vrm`/`.hdr` antes de disparar o Chromium WebGL no `v8_deterministic_renderer.js`.
2. **Orquestração por Etapas no Job (`status` granular)**:
   - `queued` → `tts_dialogues` → `generating_ai_clips` → `swapping_faces` → `lip_syncing` → `rendering_frames` (`/stage-render` 2D + 3D + Vídeo Realista) → `ffmpeg_mastering` (`-14 LUFS`) → `qa_check` → `done`.
   - Cada sub-etapa reporta progresso em tempo real para `/api/studio/jobs/[jobId]/telemetry`, visível tanto para o usuário quanto em `/admin/jobs`.
   - **Retomada Inteligente (Resume on Failure)**: se o render falhar na etapa 6, o botão `Retry` no Admin/User pula as etapas 1–5 graças ao `ai_media_cache/{specHash}`!

---

## 6. Experiência de Frontend (Usuário vs Admin)

### 6.1. Frontend do Usuário (`app/(dashboard)/`)
1. **Novo Módulo `/series` (Estúdio de Novelas & Séries)**:
   - Criação da Bíblia da Série (Elenco com rosto + voz PT-BR + avatar 2D/3D, Cenários fixos, Estilo visual);
   - Linha do tempo de Episódios (`Ep. 01`, `Ep. 02`...) com botão **"Gerar Próximo Episódio com IA"** mantendo continuidade automática da história;
   - Botão **"Abrir no Editor"** levando o episódio inteiro para `/video-editor`.
2. **Upgrade no `/video-editor` & `/templates`**:
   - Seletor de motor por cena (`2D/2.5D | Cinema 3D | Vídeo IA Realista`);
   - Editor visual de **Diálogos Multi-Personagem** (lista de falas com avatar, emoção, voz e preview imediato);
   - Controles de **Câmera 3D** (presets de plano: *Plano Geral, Médio, Close, Travelling, Drone*) + **Toggle Face Swap / Lip-Sync** por cena.
3. **Aba "Elenco & Rostos" em `/brands` (ou `/media`)**:
   - Cadastro de identidades faciais da marca (com checkbox de consentimento obrigatório e aviso ético).

### 6.2. Frontend do Admin (`app/(admin)/admin/`)
1. **Central de Integrações (`/admin/integrations`)**: novos cards para Provedores de Vídeo IA, Face Swap, Lip-Sync e Worker GPU (com teste de latência e fallback).
2. **Catálogo 3D (`/admin/catalog/assets-3d` ou aba em `/admin/media`)**: upload e curadoria de `.glb`, `.vrm` e `.hdr` com preview Three.js ao vivo e limite de peso (MB).
3. **Monitor de Custos & Créditos (`/admin/metrics` & `/admin/ia/modelos`)**: precificação por segundo de vídeo IA / Lip-Sync / Face Swap e trava de orçamento por plano de usuário.
4. **Governança & Compliance (`/admin/flags` & `/admin/ledger`)**: feature flags independentes (`enableCinema3D`, `enableAiVideoGen`, `enableFaceSwap`, `enableRealisticLipSync`, `enableSeriesStudio`) + auditoria obrigatória de uso de Face Swap no `dataLedger`.

---

## 7. Roadmap de Implementação em Fases (Para Executar em Breve)

| Fase | Escopo | Entregável Principal |
| :--- | :--- | :--- |
| **Fase 0 — Estabilização** | Corrigir a asserção pendente de `EffectStageFrame.tsx` (`16:9`/`1:1`) em `verify_studio_integrity.js` e garantir suíte 100% verde. | Base v12.0 100% estável |
| **Fase 1 — Motor Cinema 3D Unificado** | `lib/cinema-3d/` + `Cinema3DStageRuntime.tsx` + câmera determinística + `.glb`/`.vrm`/HDRI + integração em `SceneMasterCompositor` e `/stage-render`. | Cenas 3D cinematográficas reais renderizando em MP4 1080p |
| **Fase 2 — Diálogos Multi-Personagem & Novelas** | `series/{id}` + `episodes/{id}` + `computeMultiSpeakerPacing` + `/series` Studio + câmera automática por falante. | Criação de séries e novelas multi-episódio |
| **Fase 3 — Vídeos IA Realistas & Cache Cloud** | `ai_media_cache` + `RealisticVideoStageRuntime` + `worker/src/services/ai-video.ts` + conectores no `/admin/integrations`. | Cenas realistas geradas por IA dentro da mesma timeline |
| **Fase 4 — Face Swap & Lip-Sync Realista** | `face_identities` (com consentimento) + `worker/src/services/{face-swap,lip-sync}.ts` + integração com áudio PT-BR da nuvem. | Troca de rosto + fala realista sincronizada |
| **Fase 5 — Governança Admin, Custos & QA Final** | Precificação por créditos, flags v13, auditoria Ledger, testes automatizados em `verify_studio_integrity.js`. | Universal Cinema Studio v13.0 completo em produção |

---

## 8. Melhorias de Enriquecimento Visual & Coesão Cinematográfica (v13.1)

Para garantir que cortes entre **2D/2.5D**, **Cinema 3D** e **Vídeo IA Realista** pareçam parte do **mesmo filme** (e não três ferramentas coladas), o plano incorpora 5 camadas de enriquecimento visual direto sobre a engenharia atual:

1. **Color Grading & Look-Dev Unificado (`environment-pipeline.ts` Pass 8 → 3 Motores)**:
   - Todos os 3 motores passam pelo mesmo perfil de pós-processamento (`warmBlackLift` `#231314`, LUT cinematográfica, vinheta óptica e film grain sutil).
   - Evita preto morto (`#000000`) e garante que uma cena `ai-video-realistic` tenha exatamente a mesma temperatura de cor da cena `3d-cinema` seguinte.
2. **Continuidade de Luz (`SceneLightContext` → 3D & Prompt IA)**:
   - `extractSceneLightContext()` (já ativo no 2D) passa a alimentar também as luzes do `Cinema3DStageRuntime` (`keyColor`, `shadowColor`, `lightSide`) e a enriquecer automaticamente `aiVideoSpec.prompt` com `aiDirectives.lightingDirective` + `colorGradingLut` do estilo ativo.
3. **Gramática Automática de Planos & Câmera (IA Diretora de Fotografia)**:
   - `universal-prompt-engine.ts` gera `cameraTrack` seguindo regras reais de cinema: *Establishing Shot (Plano Geral)* na abertura → *Medium Shot* no desenvolvimento → *Over-the-Shoulder / Close-Up* nos diálogos de novela → *Slow Dolly-In* no clímax.
4. **Transições Cinematográficas Nativas entre Motores (`motion-transitions.ts` + `SceneTransitionStage.tsx`)**:
   - Usar as **16 transições** já existentes (`pickSmartSceneTransition`) para conectar cortes entre `2d-vector`, `3d-cinema` e `ai-video-realistic` (incluindo *Whip-Pan*, *Zoom-Through*, *Light-Leak* e *Match-Cut* sincronizados com SFX).
5. **Micro-Vida & Imperfeição Orgânica**:
   - No `3d-cinema`: micro-respiração de câmera (*handheld* sutil de 0.3°), partículas atmosféricas em suspensão (poeira/bokeh) e profundidade de campo (`BokehPass`) focada no rosto do falante.
   - No `ai-video-realistic`: estabilização de cor pré-composição + *fade* de borda suave quando houver elementos `L4` (Textos/Legendas) sobrepostos, garantindo leitura 100% nítida.
