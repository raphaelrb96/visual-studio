---
name: motion-style-replicator
description: >-
  Instantiates any categorized Motion Style Pack (styles/<style-id>/) onto a new topic, product, or brand using structured project variables (projects/<project-id>/variables.json) and compiles it to free open-source render engines (HyperFrames, Remotion, Motion Canvas, Revideo, or FFmpeg). Use whenever the user wants to replicate an extracted video style with different text, colors, assets, or audio, or hybridize beats across multiple styles.
---

# Motion Style Replicator (Multi-Engine)

Compiles **`Style Pack (tokens + motion + logic)` + `Project Variables`** into a deterministic, frame-accurate video across free open-source render engines.

## Supported Free Render Engines (See `./references/engine_adapters.md`)

1. **HyperFrames (`heygen-com/hyperframes`, Apache 2.0 — 100% Free Commercial)**: Default for AI-authored HTML/CSS/SVG/Canvas2D/GSAP/**Three.js** motion graphics and 3D spatial UI. Uses paused seekable timelines rendered frame-by-frame via headless Chrome + FFmpeg.
2. **Remotion (`remotion-dev/remotion`)**: React/TypeScript component libraries and Studio scrubbing.
3. **Motion Canvas (`motion-canvas/motion-canvas`, MIT)**: Procedural 2D vector kinetics and explainers.
4. **Revideo (`redotvideo/revideo`, MIT)**: Headless server-side batch rendering queues.
5. **FFmpeg Native Filtergraph (Free)**: Fast beat-synced cutting, remuxing (`-c:v copy`), and audio mastering.

## Workflow

### Step 1: Select or Hybridize Style Packs
1. Read `styles/registry.json` and filter by `category`, `subcategory`, `video_type`, `energy_level`, or `tags`.
2. Load `tokens.json`, `motion.json`, `logic.json`, and `variables.schema.json` from the chosen Style Pack(s).
3. For **hybrid edits**, compose a unified scene array cherry-picking aesthetics while normalizing target `fps` (24 or 30) and color tokens.

### Step 2: Script, Narration & Theme Variables
1. Invoke **`video-script-architect`** (with `humanizer-copy`) to generate the script (`spoken` phonetic + `display` clean copy) and synthesize the light, balanced audio mix (`narration_mix.wav` + `narration_timeline.json`).
2. Create `projects/<project-id>/variables.json` conforming strictly to `variables.schema.json`. Never mutate `styles/<style-id>/` for project-specific overrides.

### Step 3: Prepare Real UI, Cutouts & Curated Assets
1. **Show Real Product UI First**: Prioritize real product screenshots (brightened with `brightness(1.18–1.26) contrast(1.08–1.1)` inside sleek device/browser mockups) and bespoke vector/SVG/Canvas graphics over generic stock filler.
2. **Curated Public B-Rolls (`archive-org-visual-db` / Openverse)**: Inspect every fetched image before embedding; discard low-res photos, English spreadsheets/charts, or fake checkerboard PNGs.
3. If scenes use `roto_alpha` or `breakout_3d`, invoke **`roto-cutout-compositor`** for clean transparent PNG alpha layers. Never reuse the same 3D cutout more than 1–2 times across a video.

### Step 4: Compile into HyperFrames (Cinema Pacing & Zero Repetition)
Consult [engine_adapters.md](./references/engine_adapters.md) and follow these mandatory composition rules:

- **Progressive Macro-Scenes (`4.2s–8.5s`, Zero Rapid `<3s` Flashing)**:
  - Group short adjacent beats that share one idea into a single cohesive macro-scene (`>= 4.0s`, up to `13s` for progressive tier ladders).
  - Create continuous life **inside** the scene (staggered card reveals, animated SVG curves `stroke-dashoffset`, live numeric counters, 3D card flips, animated cursors, simulated WhatsApp chats, logistics routes, Pix notification cascades, org charts) rather than hard-cutting every 2 seconds.
- **Anti-Repetition & Light/Dark Rhythm**:
  - Give every macro-scene its own bespoke layout and alternate deep dark stages with bright editorial light stages (`#F5F7FB` + subtle grid) using an adaptive top HUD (`hud-dark` / `hud-light`).
- **Cinematic Overlapping Transitions (`0.42s–0.62s`)**:
  - Replace hard `opacity: 0 → 1` cuts and harsh invert flashes with smooth `clip-path` wipes (`wipe-up`, `wipe-right`, `iris`), `slide`, and `zoom-in` overlaps (hiding the outgoing scene only after the incoming scene covers it).
- **Natural Readable Subtitles (Safe Zone)**:
  - Render subtitles in natural `5–7` word phrases (avoiding choppy 2–3 word orphans) inside the bottom safe zone with smooth per-word highlight, always using sanitized `display` spelling (`OLX`, `Revendy`) rather than phonetic TTS strings.
- **Deterministic Effects & HyperFrames Contract**:
  - Use a seeded deterministic Canvas 2D layer driven purely by `tl.time()` for ambient bokeh/particles tinted per Act (zero `Math.random()` unseeded, `Date.now()`, or `repeat: -1`).
  - Always set `id` on `<audio id="master-audio" src="assets/narration_mix.wav" data-start="0" data-duration="<total>"></audio>` and `position: relative; z-index: 6+` on foreground containers.
  - Never tween layout/reflow properties like `letterSpacing` in GSAP (triggers HyperFrames `StaticGuard`); animate `x`, `y`, `scale`, `rotation`, `opacity`, and `clipPath`.

### Step 5: Pre-QA Snapshot, Render & Lightweight Post-QA (`impeccable-visual-qa`)
1. **Pre-Render QA (Required)**: Run `npx --yes hyperframes snapshot <dir> --at "<timestamps>" -o <qa_dir>` covering all scene archetypes, verify zero `StaticGuard` warnings, and inspect `contact-sheet*.jpg` before committing to the full render.
2. **Full Render**: Render with `--low-memory-mode` on 8 GB Windows machines:
   ```powershell
   npx --yes hyperframes render "<dir>" --low-memory-mode --fps 24 -o "projects/<project-id>/output.mp4"
   ```
3. **Post-Render QA (Lightweight Only)**: Validate the rendered MP4 with `ffprobe`, `ffmpeg volumedetect`, and a `4×4` contact sheet (`~120 KB`) via `read_file` — **never** pass a long `.mp4` directly to `read_file`.
4. **Audio-Only Iteration Fast Path**: If only BGM/SFX changes after render, update `narration_mix.wav` and remux with `ffmpeg -i output.mp4 -i narration_mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -movflags +faststart`.
