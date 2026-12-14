---
name: impeccable-visual-qa
description: >-
  Enforces agency-grade visual finish, readable scene pacing (no rapid <3s flashing), anti-repetition variety, UI screenshot clarity, motion easing hygiene, and lightweight contact-sheet QA (never loading full long MP4s into context) before finalizing any video render or UI build.
---

# Impeccable Visual QA (Acabamento de Agência)

Final quality gate for every rendered video and UI surface.

## Checklist Before Delivery

1. **Readable Pacing (Zero Confusão Visual)**:
   - Macro-scenes in VSLs and explainers MUST hold **`>= 4.0s`** (`4.2s–8.5s` ideal, up to `13s` for multi-tier ladders/progressions) so viewers comfortably read headlines, UI, and captions.
   - Keep motion alive **inside** each scene (staggered card reveals, SVG `stroke-dashoffset` graphs, live number counters, 3D flips, subtle camera drift) instead of cutting every `1.5–2.5s`.
   - Avoid abrupt `opacity: 0 → 1` hard cuts and harsh white/RGB invert flashes in commercial VSLs; use smooth `0.42s–0.62s` transitions (`iris`, `wipe`, `slide`, `zoom-in`).
2. **Anti-Repetition & Palette Discipline**:
   - Never recycle the same 3–4 templates or cutouts back-to-back. Give each beat a bespoke visual archetype (3D device mockups, real app UI frames, interactive chats, logistics pipelines, live simulators, tier ladders, animated org charts).
   - Alternate dark surfaces (`#070B14`) with clean editorial light surfaces (`#F5F7FB` + subtle grid) and adaptive dark/light HUD polarity to prevent visual fatigue.
3. **Typography, Subtitles & Safe Margins**:
   - Clear contrast between Display (`-0.02em` to `-0.03em` tracking), Editorial Serif accents, Body, and Micro-HUD monospace (`0.10–0.14em`). Keep `>= 36–40px` horizontal padding on 9:16 mobile.
   - Group subtitles into natural readable phrases (`5–7` words, avoiding choppy 2–3 word fragments) and sanitize TTS phonetic spellings (`Ó-Éle-Xis` → `OLX`, `Revêndi` → `Revendy`) before rendering text.
4. **UI Screenshots, Cutouts & B-Roll Hygiene**:
   - Brighten dark-mode app screenshots (`filter: brightness(1.18–1.26) contrast(1.08–1.1)`) inside crisp device frames so UI details stay legible on mobile.
   - Inspect alpha cutouts over dark and light frames (zero green/white halos). Reject off-topic B-rolls, outdated foreign-language charts, or fake checkerboard PNGs.
5. **Motion & Contract Hygiene**:
   - Pair entrances with `expo.out` / `back.out(1.6)` and editorial glides with `sine.inOut`.
   - Zero HyperFrames `StaticGuard` warnings: animate GPU transforms (`x`, `y`, `scale`, `rotation`, `opacity`) and `clip-path`, never layout/text-reflow properties like `letterSpacing`.

## 2-Stage Lightweight Visual Proof (CRITICAL — Prevents API Timeouts)

> **NEVER** call `read_file` directly on a full rendered `.mp4` over ~10 MB or ~30s (it bloats conversation context and triggers `stream idle timeout (5m0s)`).

1. **Pre-Render QA (`hyperframes snapshot`)**: Before running a full multi-minute render, capture representative frames across all scenes (`npx --yes hyperframes snapshot <dir> --at "<t1,t2,...>" -o <qa_dir>`), inspect the generated `contact-sheet*.jpg`, and fix any alignment, text, or `StaticGuard` issue first.
2. **Post-Render QA (`ffprobe` + Contact Sheet)**: Validate streams/loudness with `ffprobe` + `ffmpeg volumedetect` and inspect a single lightweight `4×4` contact sheet (`~120 KB`):
   ```powershell
   ffmpeg -y -v error -i output.mp4 -vf "fps=1/9,scale=270:-1,drawtext=text='%{pts\:hms}':x=8:y=8:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.7,tile=4x4" -frames:v 1 qa_sheet.jpg
   ```
