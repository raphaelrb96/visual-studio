---
name: video-script-architect
description: >-
  Converts any topic, product, or idea into a beat-by-beat short-film script (Hook -> Tension -> Visual Proof -> Climax -> CTA) AND synthesizes open-source TTS voiceover narration mixed with light, studio-mastered 2-Act BGM and tactile CC0 SFX into narration_mix.wav + narration_timeline.json. Use whenever creating or remixing narration, music, or SFX for a video.
---

# Video Script Architect v3 (Roteiro + Voz PT-BR + Mixagem Leve -14 LUFS)

Structures any topic into a sharp, human-sounding script (applying `humanizer-copy`) and produces a **studio-mastered narration + light BGM + tactile SFX mix** whose exact timestamps drive the video timeline.

## Open-Source & Free TTS Engines (Windows / Node.js Friendly)

1. **`msedge-tts` (Node.js Native — Fastest PT-BR Commercial Quality)**:
   - `pt-BR-ThalitaMultilingualNeural` (conversacional e natural), `pt-BR-FranciscaNeural` (clara), `pt-BR-AntonioNeural` (grave comercial).
2. **Kokoro-82M (`kokoro-js` ONNX / Apache 2.0)** & **Piper TTS (`.exe` offline)**: Local zero-API fallbacks (`pf_dora`, `pm_alex`, `pt_BR-cadu-medium.onnx`).
3. **GPU Cloning (Optional)**: `F5-TTS` (`firstpixel/F5-TTS-pt-br`), `Voicebox`, or `CosyVoice 2` (see `assets/audio_engines_registry.json`).

## Workflow

### Step 1: Write `script_beats.json` (Separate `spoken` vs `display`)
Always keep **phonetic pronunciation** (`spoken`) separate from **on-screen written copy** (`caption` / `display`) so TTS pronounces brands/acronyms properly without leaking phonetic spellings into subtitles:
- **Brands**: `Revêndi` (spoken) → `Revendy` (display); `In-com-tec` → `Incomtec`.
- **Acronyms**: `Ó-Éle-Xis` (spoken) → `OLX` (display); `T.I.` → `TI`; `S.S.D.` → `SSD`.

### Step 2: Synthesize Voiceover + Exact Timeline (`narration_timeline.json`)
Synthesize crisp voice beats (trimmed with `silenceremove=-44dB`, `48 kHz`), measure exact durations via `ffprobe`, and write `narration_timeline.json` (`start_sec`, `speech_sec`, `end_sec`, `act4_start_sec`, `total_duration_sec`).
- **Voice Chain**: `highpass=f=85`, warm body `+1.6 dB @ 220 Hz`, vocal presence `+2.8 dB @ 3.1 kHz`, de-harsh `-1.5 dB @ 7.2 kHz`, `acompressor` (`-18 dB`, `3.2:1`), subtle `38ms` air, normalized to **`-15 LUFS`** before mixing.

### Step 3: Light 2-Act BGM & Mandatory Ear-Check (NEVER Pick by Filename Alone)
- **Avoid Heavy/Dark Tracks on Commercial VSLs**: Do NOT reuse heavy industrial/dark tracks (`Director.mp3`, `Blood City`) on upbeat commercial or fintech VSLs.
- **Commercial CC0 / CC-BY Sources**: Search Openverse (`license=cc0,pdm,by,by-sa`), Incompetech, or Archive.org for clean, modern, airy tracks (e.g., *Lo-Fi Upbeat* for Acts 1–3 crossfading smoothly over `2.4s` into bright *Pop-Acoustic Upbeat* for Acts 4–5 / CTA — pick tracks long enough to avoid artificial short loops).
- **Mandatory Short-Preview Audit**: Slice `12s @ 96 kbps` MP3 previews (`~140 KB`) of candidate BGMs, an SFX medley, and 3–4 slices of the final mix, and **listen via `read_file`** before finalizing.

### Step 4: Vocal-Pocket EQ, Tactile SFX & Master Mix (`-14 LUFS`)
1. **BGM Vocal-Pocket EQ (Keeps Music Airy & Never Heavy)**:
   - Apply `highpass=f=90,lowpass=f=13500`, carve vocal space (`equalizer=f=250:g=-1.8`, `f=1200:g=-2.2`, `f=2600:g=-3.8`), and normalize BGM to **`-28.5` to `-30 LUFS`** before ducking.
2. **Smooth Musical Sidechain Ducking**:
   - Duck BGM gently under the voice: `sidechaincompress=threshold=0.018:ratio=4.2:attack=22:release=320:knee=4` (smooth breathing, zero harsh pumping).
3. **Tactile, Polite CC0 SFX (`assets/sfx_pack/motion-graphics`)**:
   - **Use**: airy whooshes (`fs-683101-quick-woosh`, `fs-786514-swoosh-v2`), soft UI pops/plucks/clicks (`kenney-interface-pluck-001`, `fs-824189-pop-in-sfx`, `kenney-interface-click-001`), musical notification chimes (`fs-571513-soft-notifications-bell-ding-d`, `kenney-interface-confirmation-002`, `kenney-interface-glass-001`), and filtered soft thumps (`kenney-impact-impactsoft-heavy-000` with `highpass=f=100,lowpass=f=1600`).
   - **Ban on Commercial VSLs**: heavy trailer impacts (`cinematic-impact`), heavy punches (`impactpunch-heavy`), harsh cyberpunk glitches, siren-like risers (`riser-sound-effect-short`), and loud metallic typing.
   - **SFX Bus Ceiling**: Filter with `highpass=f=110,lowpass=f=9000` + subtle `42ms` air; keep SFX peaks around **`-18` to `-14 dB`** (always `6–10 dB` below voice peaks — never louder than the narrator).
4. **Master Output & Fast Audio-Only Remux**:
   - Master with `amix=inputs=3:duration=first:weights=1.0 0.72 0.58:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=7` to `render_hyperframes/assets/narration_mix.wav`.
   - When tweaking only BGM/SFX on an already-rendered video, preserve exact video quality with instant stream-copy remux:
     ```powershell
     ffmpeg -y -i output.mp4 -i render_hyperframes/assets/narration_mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 -ac 2 -movflags +faststart -shortest output_remixed.mp4
     ```

## Verification Command
```powershell
ffmpeg -hide_banner -i "projects/<project-id>/render_hyperframes/assets/narration_mix.wav" -af volumedetect -f null - 2>&1 | Select-String "mean_volume|max_volume"
```
Target: `mean_volume` around `-16` to `-18 dB`, `max_volume` around `-1.0` to `-2.0 dB` (zero clipping), with voice clearly dominant over BGM and SFX.
