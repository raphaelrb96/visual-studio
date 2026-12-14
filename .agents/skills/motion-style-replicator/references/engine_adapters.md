# Free & Open-Source Multi-Engine Render Adapters

Mapping `Style Pack (tokens.json + motion.json + logic.json)` + `variables.json` across free video rendering engines.

## 1. HyperFrames (Apache 2.0 — Recommended Default for HTML/CSS/GSAP/3D)
- **Repo**: `heygen-com/hyperframes` · **Official Skills**: `npx skills add heygen-com/hyperframes --all` (`hyperframes-core`, `hyperframes-cli`, `hyperframes-animation`).
- **Bootstrap**: `npx hyperframes init projects/<project-id>/render_hf`
- **Mapping**:
  - `tokens.json` → CSS custom properties (`:root { --surface-primary: ...; --accent-hero: ...; }`)
  - `logic.json` scenes → `<div class="scene" data-start="..." data-duration="..." data-track-index="...">`
  - `motion.json` curves → Paused GSAP timelines (`gsap.timeline({ paused: true })`) seeked deterministically by HyperFrames' frame clock; CSS `perspective` + `transform-style: preserve-3d` or Three.js for `SpatialOrbit3D`.
  - `roto_alpha` Z-sandwiches → Exact DOM `z-index` stack (`L0` bg, `L1` solid text, `L2` `<img class="roto-subject">`, `L3` `-webkit-text-stroke` outline echo).
- **Render**: `npx hyperframes render` (or `--quality draft` for rapid QA).

## 2. Remotion (React / TypeScript — Best for Component Libraries)
- **Repo**: `remotion-dev/remotion` · **Official Skills**: `npx skills add remotion-dev/skills` (`remotion-best-practices`, `remotion-markup`, `remotion-render`).
- **Mapping**:
  - `logic.json` scenes → `<Sequence from={startFrame} durationInFrames={durationFrames}>`
  - `motion.json` curves → `interpolate(frame, [0, dur], [from, to], { easing: Easing.bezier(...), extrapolateRight: 'clamp' })` and `spring({ frame, fps, config })`.
  - `variables.json` → Strongly typed `defaultProps` passed via `--props=projects/<id>/variables.json` (zero code changes between themes!).
- **Render**: `npx remotion render src/index.ts MainComp out/video.mp4 --props=projects/<id>/variables.json`

## 3. Motion Canvas (MIT — Best for Procedural Vector & Tech Explainers)
- **Repo**: `motion-canvas/motion-canvas`
- **Mapping**:
  - `logic.json` scenes → Generator functions (`export default makeScene2D(function* (view) { ... })`) with `yield* all(...)` and `yield* chain(...)`.
  - `motion.json` curves → `@motion-canvas/core/lib/tweening` (`easeOutExpo`, `easeOutBack`, `easeInOutSine`).

## 4. Revideo (MIT — Best for Batch Server-Side API Rendering)
- **Repo**: `redotvideo/revideo`
- **Mapping**: Same generator syntax as Motion Canvas, invoked headlessly via Node API (`renderVideo({ projectFile, variables })`) to batch-generate dozens of variations from JSON arrays.

## 5. FFmpeg Native Filtergraph (Free — Fast Mastering & Post-FX)
- **Use for**:
  - **RGB Invert Impact Flash (4–5f)**: `negate=enable='between(n,88,91)'`
  - **Beat-Synced Hue Strobe (1–2f)**: `hue=h=190:enable='between(n,188,189)'`
  - **Radial / Directional Whip Blur**: `boxblur` / `avgblur` gated by `enable='between(n,...)'`
  - **Film Dust/Scratches Overlay**: `[base][dust]blend=all_mode=screen`
  - **Final Muxing & Loudness**: `-c:v libx264 -crf 17 -pix_fmt yuv420p -c:a aac -b:a 192k`
