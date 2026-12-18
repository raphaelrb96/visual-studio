---
description: Arquitetura Oficial v10.0 — Motor de Imersão Ultra-Granulada dos 27 Estilos (16 Arquétipos Artísticos SVG/CSS + Google Fonts Dinâmicas + Quantização FPS 12fps/8fps/Organic-Boil + Camada L5 Unificadora) × Dual-Color 2D × Logomarcas Full-Bleed 100% × Seletor de Paleta na Sub-Sidebar de /media × Sidebar Limpa (9 itens).
---

# Visual Studio — Arquitetura Oficial v10.0 (Imersão Ultra-Granulada 2D × 27 Estilos)

## 1. Ecossistema 100% 2D Ultra-Granulado & Biblioteca de Mídia Unificada
> **Decisão Arquitetural v10.0**: Todos os 27 Temas & Estilos transformam **de forma ultra-granulada** (não apenas a cor!) cada camada da plataforma — **Ambientes 2D**, **Objetos 2D**, **Personagens 2D**, **Textos Animados**, **Efeitos Visuais** e **Cenas Compostas** — preservando 0 contextos WebGL e 60 FPS fluidos (ou 12fps/8fps/10fps quando o estilo pedir stop-motion, 8-bit ou traço manual animado).

### Motor de Imersão v10.0 (`lib/studio-2d/`)
- **`style-shader-2d.ts` (16 arquétipos cobrindo todos os 27 Estilos)**:
  - **Traço, Borda & Silhueta**: contorno ink grosso em *Comic HQ/Cartoon/Anime/Rubber Hose*, costura tracejada (`stroke-dasharray`) em *Needle Felt* e *Crayon*, brilho duplo `feGaussianBlur` em *Neon Line*, bordas nítidas `crispEdges` em *Pixel Art/8-Bit/LCD/Voxel*, borda dupla editorial em *Storybook*.
  - **Filtros SVG de Estúdio**: `feDisplacementMap` animado (line boil real 10fps em *Crayon*, *Rubber Hose*, *Hand-Painted Indie*), `feColorMatrix` autêntico (*Green LCD Game Boy 4 tons*, *Rubber Hose Sépia 1930*, *Sand Animation Âmbar*), sombras sólidas deslocadas `5px 5px 0` (*Comic HQ / Cartoon / Toy Bricks*).
  - **Quantização Temporal (`quantizeStyleTime`)**: `stop-motion-12fps` (*Claymation*, *Needle Felt*, *Toy Bricks*, *Tin Toy*, *3D Cel-Shaded*), `stepped-8bit` 8fps (*Pixel Art*, *Arcade*, *8-Bit*, *Green LCD*, *Low-Poly 90s*), `organic-boil` (*Crayon*, *Rubber Hose*, *Indie*).
  - **Atmosfera & Camada L5 (`SceneMasterCompositor.tsx`)**: halftone Ben-Day, scanlines CRT, matriz LCD, grão de papel/areia, riscos de película 1930, flare anamórfico de cinema, moldura HQ / livro / feltro e vinheta unificadora em toda a cena.
- **`use-style-font.ts`**: carrega dinamicamente a **Google Font real** do estilo ativo (`Bangers`, `Press Start 2P`, `Patrick Hand`, `Fraunces`, `Fredoka`, `JetBrains Mono`) para SVGs, Textos Animados e Cards.
- **`dual-palette.ts` & `motion-principles.ts`**: mantém o **Sistema Dual-Color** (pele, cabelo, céu, madeira e metal sempre fiéis + roupas, telões, placas e telas na cor da marca ativa) com **logomarcas 100% full-bleed sem margens** (`pad = 0`, `object-cover` / `xMidYMid slice`).

### Navegação Limpa, `/media` em 2 Containers & Logomarcas Full-Bleed
- **Sidebar (`app/(dashboard)/layout.tsx`) — 9 itens essenciais**: `Dashboard`, `Guia de Instruções`, `Planejamentos`, `Trabalhos`, `Vídeos Gerados`, `Modelos de Vídeo`, `Biblioteca de Mídia`, `Minhas Marcas`, `Agentes e Skills`.
- **Biblioteca de Mídia (`/media` em 2 Containers)**:
  - **Sub-Sidebar Esquerda**: contém o card da marca ativa (com logo **100% full-bleed sem padding**) + o **Switch único "Paleta nas prévias"** (`brandThemeEnabled`) + as 7 abas verticais (`Efeitos Visuais`, `Textos Animados`, `Temas & Estilos`, `Ambientes 2D`, `Objetos 2D`, `Personagens 2D`, `Arquivos & Cofre`).
  - **Container Direito (`MediaHubProvider`)**: oculta controles duplicados da marca no cabeçalho dos módulos (`StylePreviewToolbar` / `styles/page.tsx`) deixando o filtro de estilos super limpo.
- **Resolução de Logomarca (`lib/brands-db.ts` · `scoreBrandLogoCandidate` + `resolveBrandLogoAsync`)**: prioriza ícones sólidos full-bleed (`_bg.`, `*-logo.png`, `*-logo.svg`) sobre arquivos `_alpha.png` escuros invisíveis em fundo dark, garantindo 100% das marcas com logo nítida no cabeçalho, `/media`, `/brands` e palcos 2D.

---

## 2. Infraestrutura, Render Determinístico & Verificação
- **Renderizador Offline Determinístico**: `app/stage-render/page.tsx` + `render-engine/v8_deterministic_renderer.js` + `worker/src/services/hyperframes.ts`.
- **Verificação Automatizada**: `node extractor/sync_v4_styles_and_models.js` + `node scripts/verify_studio_integrity.js` + `npx tsc --noEmit`.
- **Windows / PowerShell 5.1**: use `;` em vez de `&&`; prefira Node.js (`.js`) + `ffmpeg`/`ffprobe` + `curl.exe`.
