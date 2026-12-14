---
name: design-system-extractor
description: >-
  Reverse-engineers reference videos (Pinterest pin.it, MP4, HLS/M3U8, local clips) and visual UI references frame by frame into a categorized, theme-agnostic Motion Style Pack (tokens.json, motion.json, logic.json, variables.schema.json) registered in styles/registry.json with category, subcategory, video_type, and extra attributes. Use whenever the user shares video links, reels, ads, or visual references to extract their editing style, colors, movements, rotoscoping, or design system for scalable replication across new topics.
---

# Design System Extractor v2 (Granular Style-Pack Compiler)

Reverse-engineers any reference video or visual mockup into:
1. **Raw forensic evidence** in `references/<slug>/` (original video, all PNG frames, per-frame telemetry, audio beat map, timestamped contact sheets, `summary.json`).
2. **A theme-agnostic, categorized Style Pack** in `styles/<style-id>/` (`tokens.json`, `motion.json`, `logic.json`, `variables.schema.json`) registered in `styles/registry.json` with **Category**, **Subcategory**, **Video Type**, and **Extra Attributes** so any future theme or render engine can instantiate it cleanly.

## Prerequisites & Windows Pitfall Guards

- Verified native stack: **Node.js (v22+)**, **FFmpeg**, **FFprobe**, and **`curl.exe`** (Windows) / `curl` (Unix).
- **Never** rely on WindowsApps `python` stubs; use the bundled Node.js scripts in `./scripts/`.
- Always run FFmpeg `metadata=print:file=raw_telemetry.txt` with `cwd` set to the target folder and a relative filename (avoids `C:` filter colon errors).
- Always place `drawtext` **before** `select` in contact-sheet filtergraphs so original frame numbers stay accurate.

## Workflow

### Step 1: Resolve & Download Source Media

Run [resolve_media.js](./scripts/resolve_media.js) to resolve redirects (Pinterest `pin.it`, direct `.mp4`, `.m3u8`, or local paths) and download max quality + audio:

```powershell
node ".agents/skills/design-system-extractor/scripts/resolve_media.js" --out "./references" "<URL_OR_LOCAL_PATH>"
```

- **Validation**: Confirm `video.mp4` and `metadata.json` exist with valid resolution, FPS, and frame count.

### Step 2: Frame-by-Frame Extraction, Telemetry & Contact Sheets

Run [extract_video_ds.js](./scripts/extract_video_ds.js) on the downloaded reference folder:

```powershell
node ".agents/skills/design-system-extractor/scripts/extract_video_ds.js" "./references/<slug>"
```

Flags: `--skip-all-frames` (for clips > 60s), `--step <N>` (override storyboard tile interval).

Outputs: `frames/frame_XXXX.png`, `sheets/sheet_XX_*.jpg`, `telemetry.json` (per-frame `scd_score`, `scd_mafd`, `y_avg`, `sat_avg`, `hue_avg`, `audio_rms`), and `summary.json` (cuts, dominant + high-saturation accent HEX palettes with area %, audio transient peaks).

### Step 3: Multimodal Forensic Analysis

Combine telemetry with direct inspection:
1. Read `summary.json` for exact technical specs, HEX palettes, cut cadence, and audio transient frames.
2. Inspect `video.mp4` (`read_file`) to observe true timing, easing feel, and sound design.
3. Inspect all sheets in `sheets/` and key transition/cutout PNGs in `frames/` to confirm Z-layer stacking, rotoscoping edges, stroke widths, drop shadows, blend modes, and HUD details.
4. Classify primitives using [motion_taxonomy.md](./references/motion_taxonomy.md).

### Step 4: Compile Granular Theme-Agnostic Style Pack (`styles/<style-id>/`)

Abstract every literal element of the reference into reusable slots so **zero** reference-specific copy, brand, or central object names remain hardcoded:
- **Regra de Desacoplamento Total do Objeto Central**: Nunca nomeie `style_id`, `tokens.json`, `logic.json` ou `variables.schema.json` com o objeto específico do vídeo de referência (ex.: nunca use `laptop_cutout`, `shoe_spin`, `coffee_pour`). Use sempre **slots semânticos universais** (`{{subject_hero_alpha}}`, `{{subject_secondary_alpha}}`, `{{headline_hook}}`, `{{metric_primary}}`, `{{cta_text}}`, `{{accent.hero}}`), garantindo que o mesmo modelo funcione para qualquer produto, serviço ou assunto.

1. **`tokens.json`** — Semantic color slots (`surface.*`, `accent.*`, `fx.*`), typography hierarchy, lighting/materials, and canvas (`fps`, `aspect_ratio`).
2. **`motion.json`** — Named easing curves (`cubic-bezier`, `spring`, `steps`, `sin`), camera rigs, transition primitives, and audio-transient sync rules.
3. **`logic.json`** — Frame-accurate parameterized **Scene Graph** (`scenes[]`): each beat specifies `id`, `frame_range`, `duration_frames`, `mode`, ordered `z_layers[]`, `fx[]`, `transitions`, and `{{variable_slot}}` bindings.
4. **`variables.schema.json`** — Strict JSON Schema defining all texts, stats, color overrides, cutout assets, and audio inputs required to instantiate this style on any new theme.

### Step 5: Categorize & Register in `styles/registry.json`

Register (or update) the compiled Style Pack in `styles/registry.json` using [register_style.js](./scripts/register_style.js) with full taxonomy metadata:

```powershell
node ".agents/skills/design-system-extractor/scripts/register_style.js" `
  --id "<style-id>" `
  --name "<Display Name>" `
  --category "<e.g. Product Commercial | UI Showcase | Storytelling | Editorial>" `
  --subcategory "<e.g. Industrial Kinetic Collage | Spatial 3D Floating UI>" `
  --video-type "<e.g. Short-Form Ad 9:16 | Reel | SaaS Demo | Explainer>" `
  --fps 24 `
  --aspect "9:16" `
  --energy "high" `
  --engines "hyperframes,remotion,ffmpeg" `
  --tags "rotoscoping,kinetic-type,exploded-view,invert-flash" `
  --extra '{"cutout_complexity":"high","audio_sync_required":true,"reference_url":"..."}'
```

- **Validation**: Verify `styles/<style-id>/{tokens,motion,logic,variables.schema}.json` all parse as valid JSON and the entry appears cleanly in `styles/registry.json`.
