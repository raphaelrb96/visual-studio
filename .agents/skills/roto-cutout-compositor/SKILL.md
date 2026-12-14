---
name: roto-cutout-compositor
description: >-
  Specializes in subject rotoscoping, alpha-matte extraction, multi-part exploded-view cutouts, Z-layer depth sandwiches (text behind object + outline stroke in front), ghost echo trails, helical energy wraps, and 3D screen break-out overhangs. Use whenever a video replication or edit requires clean subject isolation, foreground/background layering, or open-source AI matting pipelines (MatAnyone 2, SAM2Matting, BiRefNet, RobustVideoMatting).
---

# Rotoscoping, Cutout & Z-Layer Compositor

Standardizes how foreground subjects are isolated with clean alpha edges and layered into multi-depth motion compositions across any Style Pack.

## 1. Standard Z-Layer Compositing Patterns

1. **Text-Behind / Outline-In-Front Sandwich**:
   - `L0`: Studio backdrop or grunge paper texture
   - `L1`: Solid display typography (`#FFFFFF` or brand fill)
   - `L2`: Rotoscoped hero subject (transparent PNG sequence or alpha WebM/ProRes 4444)
   - `L3`: Hollow outline echo typography (`fill: transparent; stroke: 1.5–2px #FFFFFF`) crossing cleanly **over** the subject
   - `L4`: Film grain, dust/scratches (`Screen` blend), rounded cinema frame, and corner monospace HUD
2. **Helical 3D Energy / Saber Wrap**:
   - Split glowing spline/particle layer into `back_pass` (below `L2`) and `front_pass` (above `L2`) with complementary animated clip-path/alpha masks so energy orbits convincingly behind and in front of the subject.
3. **Exploded-View Cutout Dissection**:
   - Segment product/subject into 3–6 independent transparent PNG parts (`part_top`, `part_core`, `part_detail`, `part_base`, `debris[]`).
   - Animate along radial explosion vectors using `cubic-bezier(0.34, 1.56, 0.64, 1)` overshoot + unified directional drop shadow (`6px 10px 14px rgba(0,0,0,0.22)`).
4. **Ghost Echo / Clone Trail**:
   - Stack 3–4 copies of `L2` delayed by `-2f`, `-4f`, `-6f` with progressive `translateX` / rotation offset during high-velocity speed ramps.
5. **3D Screen Break-Out Overhang**:
   - Clip scrolling UI feed strictly inside the device bezel border-radius mask (`overflow: hidden`).
   - Place isolated hero 3D/cutout props **outside/above** the clipped container so they physically overhang the bezel, casting a soft multiplied shadow onto the UI layer beneath.

## 2. Open-Source AI Matting & Chroma-Key Toolchain

### A. Studio Chroma-Key + Despill (Fastest for Generated Assets)
When generating custom 3D/product cutouts on a flat `#00FF00` background, extract clean RGBA PNGs with FFmpeg:
```powershell
ffmpeg -y -loglevel error -i input_raw.jpg -vf "format=rgba,chromakey=0x00FF00:0.24:0.09,despill=green:mix=0.65:expand=0.25" cutout_alpha.png
```
- **CSS Stacking Rule**: Always set `position: relative; z-index: 6` (or higher) on foreground text/subject wrappers when sibling SVG ribbons/paths exist in the same scene; `z-index` is ignored on `position: static`.

### B. Open-Source AI Video/Image Matting
Consult [matting_tools.md](./references/matting_tools.md) to pick the right open-source tool:
- **Static high-res product cutouts & exploded parts**: **BiRefNet** (`ZhengPeng7/BiRefNet`) — razor-sharp edges at high resolution.
- **Complex full-video rotoscoping (hair, motion, occlusions)**: **MatAnyone 2** (`pq-yang/MatAnyone2`) or **SAM2Matting** (`FudanCVL/SAM2Matting`).
- **Fast automatic video background stripping (no prompt needed)**: **RobustVideoMatting (RVM)** (`PeterL1n/RobustVideoMatting`).

## 3. Edge Quality Verification Checklist

- Test every alpha cutout over **both** dark studio obsidian (`#0F1415`) and light paper (`#ECE9E5`) to catch dark/white fringing halos; apply `1px` matte choke + color decontamination if needed.
- Verify no Z-fighting or outline popping on single transition frames (`F-1`, `F`, `F+1`).
