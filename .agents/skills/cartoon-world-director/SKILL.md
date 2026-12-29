---
name: cartoon-world-director
description: Direção de arte cinematográfica inspirada na skill cartoon-3d-short (mromidev/claude-animated-shorts), adaptada à arquitetura 100% Cloud-First 2D/2.5D + Pipeline de 8 Camadas + Narrativa-Primeiro do Visual Studio. Use sempre que criar, aprimorar ou estilizar ambientes 2D/2.5D, personagens 2D, objetos 2D ou cenas narrativas que precisem de aparência de animação de estúdio (tinta ameixa ponderada, luz quente + sombra azul-violeta, integração de luz de cena nos personagens, Depth-of-Field óptico no fundo, texturas pintadas e movimento vivo sem travamentos).
---

# Cartoon World Director — Direção de Arte 2D/2.5D de Estúdio (Visual Studio v11.10)

Esta skill absorve as métricas medidas em produção da referência **`cartoon-3d-short`** (`STYLE_BIBLE.md`, `lighting.md`, `outlines.md`, `textures.md`, `depth.md`, `grade.md`, `motion.md`, `cardshade.ts` e `toon.ts`) e as traduz diretamente para os motores do Visual Studio (`environments.ts`, `environment-pipeline.ts`, `characters.ts`, `objects.ts`, `ProceduralWorldRuntime.tsx` e `SceneMasterCompositor.tsx`).

---

## 1. Regras de Cor, Sombra & Tinta (Adeus Preto Morto / Cinza Sujo)
- **Tinta principal quente (Plum Ink)**: usar `#241726` em vez de `#000000` puro. Em personagens e objetos, aplicar **peso de contorno variável** (2×–3× mais encorpado na base e no lado oposto à luz).
- **Ponto preto elevado (Warm Black Lift)**: nunca esmagar grandes áreas para preto absoluto (`L* < 10`); sombras mantêm cor e saturação (`rgb(35, 19, 20)` no piso mínimo).
- **Paletas calibradas de cena (`ENVIRONMENT_LOOK_PRESETS`)**:
  - **`painted-toon-day` (Dia Pintado)**: céu de alto contraste `#3e7fd2` (topo) → `#b8d0ec` (horizonte), nuvens em 3 tons com base lavanda (`#d6d1e8`), luz principal `#fff3e0` e sombras saturadas que nunca ficam cinza-barro.
  - **`painted-toon-golden` (Pôr do Sol / Golden Hour)**: céu `#6a4f8c` → `#ffd08a`, disco solar em contra-luz (`#ffcf9e`), neblina `#efb489` e **sombras estilizadas azul-violeta (`#5b5173`)** contra luz âmbar quente (`#db9044`).

## 2. Integração de Luz de Cena em Personagens & Objetos (`SceneLightContext`)
- Personagens e objetos 2D **jamais** podem parecer "adesivos colados" sobre o fundo.
- `extractSceneLightContext(resolvedWorld)` extrai automaticamente a luz ativa do ambiente (`keyColor`, `shadowColor`, `tintColor`, `lightSide`, `shadowOffsetX`) e injeta em `ProceduralCharacterRuntime` e `ProceduralObjectRuntime`:
  - **Crescente de volume**: borda quente voltada para `lightSide` + crescente frio lavanda/violeta (`rgba(91,81,115,0.24)`) no lado oposto;
  - **Lavagem de luz da cena (`tintColor`)**: personagens em *Golden Hour*, *Dia Pintado* ou *Cyber Neon* absorvem sutilmente o tom ambiente mantendo pele limpa e legível;
  - **Sombra blob de contato direcional**: deslocada no sentido oposto à luz (`shadowOffsetX`), em tom ameixa/violeta suave (nunca preto duro recortado).

## 3. Ordem Rigorosa do Pipeline de 8 Camadas + Depth-of-Field (DoF)
1. **`1 model`** — Geometria arquitetônica + **arestas/vincos ink (`inkOutlines`) renderizados ANTES do blur**;
2. **`2 base colour`** — Campos de cor limpos e saturados (desligar = Clay Blockout neutro);
3. **`3 texture`** — Textura pintada (`painted-toon`) com juntas finas de 3–5px, `wet-asphalt`, `concrete`, `editorial-paper`, `wood-floor` ou `snow-frost`;
4. **`4 shading`** — Sombreamento 2 tons + oclusão de contato + reflexo/poças no piso;
5. **`5 lighting`** — Luz principal direcional + feixes volumétricos + rim light;
6. **`6 fog`** — Perspectiva aérea (neblina puxada para a cor exata do horizonte, reduzindo contraste do fundo distante em 35–40%);
7. **`7 rain`** — Chuva em 2 planos + respingos elípticos no chão, neve, poeira iluminada, bokeh ou brasas;
8. **`8 post-processing`** — **Desfoque óptico de lente (`dofBlur`) aplicado apenas aos planos distantes** (mantendo chão e personagem 100% nítidos!), Bloom em fontes emissivas, LUT, vinheta sutil e *warm black lift*.

## 4. Movimento Vivo, Atuação & Narrativa-Primeiro
- **Narrativa-Primeiro**: toda cena deriva sua duração real do áudio na nuvem (`narrationDurationSec` + `narrationWords`); reações visuais e SFX entram em sincronia (0–3 frames antes da palavra-chave).
- **Câmera nunca congelada**: mesmo em planos calmos, aplicar *push-in* suave contínuo e deslocamentos ease-in-out macios.
- **Atuação natural de personagens**: piscar em 4 estágios (`aberto → meio → fechado → meio`) a cada ~1.7s, caminhada com quique elástico (`3–6%` de altura) com pé de apoio plantado no piso (`groundPlane.groundY`) e zero *skating*.
- **Armadilhas de legibilidade proibidas**: nunca cortar props em primeiro plano pela metade na borda do quadro, nunca atravessar corrimãos na altura do peito/rosto do avatar e nunca usar film grain pesado que destrua nitidez.


## Declarative Procedural Scene-Graph v2 (JSON em Camadas — Vídeo Turbo v13.0)
- **Ambientes (`world_create_edit`)**: retornar `proposedPatch.sceneGraph` com `sky` + 3–5 `parallaxLayers[]` (profundidade `0.2..0.95`, `blurPx`, `shapes[]` declarativos) + `groundPlane` (`groundY` 74–82%) + `lighting` + `atmosphere`. Compilado por `renderWorldSceneGraphSvg` em `lib/procedural-world/scene-graph-renderer.ts`.
- **Personagens (`character_create_edit`)**: retornar `proposedPatch.modularRig` (`framing`, `proportions`, `anatomy` com cores naturais fiéis, `outfit` na paleta da marca) com `transparentBackground: true`. Compilado por `renderCharacterModularSvg`.
- **Objetos (`object_create_edit`)**: retornar `proposedPatch.compositeSpec` com 5–12 peças declarativas em `parts[]` (`240×240`, materiais e animações) com `transparentBackground: true`. Compilado por `renderObjectCompositeSvg`.
- **Regra Estrita**: NUNCA depender de presets clonados da biblioteca nem de `<path>` SVG cru alucinado por LLMs 7B.
