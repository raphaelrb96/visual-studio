# Motion, Rotoscoping & Editing Taxonomy

Use this reference vocabulary when authoring `design_system.json` so extracted styles translate directly into code (Remotion, After Effects ExtendScript, CSS/WebGL, FFmpeg) or NLE timelines.

## 1. Easing Curves & Motion Physics

| Archetype | CSS / Bezier Approximation | Typical Duration | Visual Feel & Use Case |
| :--- | :--- | :--- | :--- |
| **Whip Slam (Expo Out)** | `cubic-bezier(0.16, 1, 0.3, 1)` | 4–8 frames (130–280ms) | Instant violent snap with rapid settle; kinetic type hits, impact cuts |
| **Pop Overshoot (Back Out)** | `cubic-bezier(0.34, 1.56, 0.64, 1)` | 6–12 frames (200–420ms) | Snappy recoil past target then settle; exploded cutouts, stat pops |
| **Speed Ramp (Expo In-Out)** | `cubic-bezier(0.76, 0, 0.24, 1)` | 12–24 frames (450–900ms) | Slow build → hyper-fast midpoint → smooth settle; 360° spins, whip-pans |
| **Editorial Glide (Sine In-Out)** | `cubic-bezier(0.45, 0, 0.55, 1)` | 60–180 frames (2–6s) | Weightless luxury camera orbit, spatial UI drift, zero jarring stops |
| **Beat Strobe (Step)** | `steps(1, end)` | 1–5 frames (33–200ms) | Instant frame-locked flash: RGB invert, hue strobe, hard glitch cuts |

## 2. Rotoscoping & Cutout Z-Layer Patterns

1. **Text-Behind-Object Sandwich**: `L0 Background → L1 Solid Display Type → L2 Rotoscoped Alpha Subject → L3 Optional Hollow Outline Stroke Type (in front)`.
2. **Helical Energy / Saber Wrap**: Split glowing spline/particle pass into `back_mask` (behind subject) and `front_mask` (in front of subject) so energy orbits in 3D space.
3. **Exploded-View Dissection**: Separate subject into 3–6 independent masked parts + debris shards on high-contrast surface (e.g., grunge paper `#ECE9E5`), animate radially with staggered overshoot + directional drop shadows.
4. **Ghost Echo / Trail Clones**: Duplicate rotoscoped subject layer 2–4 times offset by `-2f, -4f, -6f` with horizontal offset or reduced opacity during fast spins.
5. **Screen Break-Out (3D Overhang)**: Extend foreground isolated product/subject outside a floating smartphone/card bezel mask, casting a soft shadow back onto the UI viewport.
6. **Multi-Plane Z-Parallax + DoF Blur**: Assign distinct parallax multipliers (`1.0x` main plane, `1.3x` orbiting cards, `1.6x` foreground hero) and Gaussian blur (`2px–8px`) proportional to Z distance from focal plane.

## 3. High-Frequency Transition & FX Recipes

- **RGB Invert Impact Flash**: Full-frame `negate` / `invert(100%)` for `3–5 frames` locked to a bass transient; flips dark obsidian to light studio gray and amber/yellow to electric cyan.
- **Subject Hue-Shift Strobe**: 1–2 frame `hue-rotate(+160deg to +200deg)` applied only to the rotoscoped subject mask on percussion hits.
- **Directional Whip Motion Blur**: Horizontal or vertical 1D blur (`40–90px`) peaking on the 2–3 frames spanning a text entrance or cut.
- **White Block Glitch Split**: Brief `3–5 frame` overlay of stark white horizontal bars + RGB/X-displacement slice across text/subject.
- **Radial Zoom / Kaleidoscope Tunnel**: `3–5 frame` radial zoom blur (`zoom > 1.8`) + mirrored tile edges pulling camera into the center focal point.
- **Film / CRT Matte Overlay**: Rounded black border (`radius ~28px`) + organic dust/hair scratch texture blended in `Screen` mode + corner monospace HUD counters.

## 4. Mapping Telemetry to Style Profile

- **`avg_motion_mafd < 1.5` & `scene_count <= 2`**: Smooth luxury/architectural one-take (editorial orbit, 3D spatial UI, parallax showcase).
- **`avg_motion_mafd > 4.5` & `avg_cut_duration_sec < 1.2`**: High-octane commercial / social ad (beat-synced speed ramps, impact flashes, kinetic type).
- **`peak_scd_score > 40` with `frame_count <= 6`**: High-probability invert flash, strobe hit, or hard contrast-mode flip (dark ↔ light paper).
