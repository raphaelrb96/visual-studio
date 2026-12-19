---
name: cinema-director-opus
description: >-
  Gramática de Direção Cinematográfica, Ritmo, Transições Nativas, Tempo de Leitura (readcheck) e Matemática Determinística absorvidas da engenharia reversa do lemomo-ai/lemo-opuscar e adaptadas à arquitetura desacoplada 100% 2D/2.5D Cloud-First do Visual Studio v12.0. Use sempre que planejar roteiros, criar efeitos atômicos, montar modelos de vídeo ou refinar prompts Cloud-First.
---

# Cinema Director Opus (Visual Studio v12.0)

Consolida as leis de direção de cinema, física determinística e validação de legibilidade que elevam vídeos gerados em código ao nível de estúdio.

## 1. Regra de Ouro da Arquitetura Desacoplada
- **Estilo Visual (`styles/{id}`) ≠ Modelo de Vídeo (`video_models/{id}`)**:
  - **Estilo Visual** é apenas capa estética (paleta, contorno, textura, material, tipografia, cadência FPS).
  - **Modelo de Vídeo** é o formato narrativo (ex.: *Investigação Visual*, *Keynote Tech*, *Whiteboard Explainer*, *Teardown*, *Data Storytelling*, *Fábula Xilogravura*).
  - **Efeitos Atômicos (`effects/{id}`)** são os *Native Moves* reutilizáveis (ex.: `forensic-circle-loupe`, `keynote-bento-snap`, `exploded-teardown-layers`).

## 2. Leis de Direção (Obrigatórias em Roteiros e Modelos)
1. **Hook em <= 3 segundos**: abra direto no conflito/transformação — nunca desperdice o começo com logo lenta.
2. **Um Movimento Nativo ("Native Move") no Clímax**: reserve o momento visual assinatura para a virada emocional/técnica.
3. **Variação de Ritmo**: alterne batidas rápidas com pelo menos 1 respiro ou silêncio breve antes da virada principal.
4. **Câmera com Propósito**: varie pelo menos 4 movimentos/enquadramentos distintos (`dolly-in`, `pull-back`, `pan-parallax`, `tracking-shot`, `crane-up`).
5. **Transições Coerentes sem Repetição**: use as 15 transições cinematográficas de `lib/studio-2d/motion-transitions.ts` (`whip-up`, `whip-left`, `diagonal-wipe`, `match-cut-iris`, `track-matte-zoom`, `glitch-slice`, `pull-back-morph`, `zoom-through`, `blur-dissolve`, `paper-peel`, `evidence-flash`, `ink-bloom`, `board-whip`, `crt-shutoff`, `panel-split`).
6. **Áudio J-Cut / L-Cut (`audioCutStyle`)**: use `j-cut` ou `l-cut` em pelo menos 2 trocas de cena para fluidez editorial.
7. **Tempo de Leitura (`readcheck`)**: valide com `validateTextReadingDuration()` (`max(1.8s, chars/15 + 1.5s)`).

## 3. Física & Determinismo (100% Frame-Reprodutível)
- **Proibido `Math.random()` sem seed** em efeitos, ambientes ou personagens: use `mulberry32(seed)` / `vnoise(x)` (`lib/studio-2d/motion-principles.ts` ou `window.VS_MOTION.mulberry`).
- **Curvas sem overshoot robótico**: use `monotone()`, `keyframeTrack()` e `springEase(t, k, z)`.
- **Animação "On Twos" + Câmera "On Ones"**: estilos artesanais (`woodcut-print`, `risograph-zine`, `rubber-hose`, `crayon-drawing`) podem quantizar personagens em 12fps enquanto transições e câmera permanecem suaves em 30fps.
