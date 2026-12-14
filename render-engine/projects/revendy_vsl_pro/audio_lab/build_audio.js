const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('../../../studio/node_modules/msedge-tts');

const ROOT = path.resolve(__dirname, '..');
const script = JSON.parse(fs.readFileSync(path.join(ROOT, 'script_beats.json'), 'utf8'));
const SFX_ROOT = 'c:/Users/Vaio/Desktop/Motions/assets/sfx_pack/motion-graphics/skills/sound-effects/sfx';
const BGM1 = path.join(__dirname, 'bgm_act1.mp3');
const BGM2 = path.join(__dirname, 'bgm_act2.mp3');
const OUT_MIX = path.join(ROOT, 'render_hyperframes', 'assets', 'narration_mix.wav');

const SFX_MAP = {
  impact: path.join(SFX_ROOT, 'impact', 'fs-177242-cinematic-impact.ogg'),
  punch: path.join(SFX_ROOT, 'impact', 'kenney-impact-impactpunch-heavy-000.ogg'),
  whoosh: path.join(SFX_ROOT, 'transition', 'fs-786514-swoosh-v2.ogg'),
  swipe: path.join(SFX_ROOT, 'transition', 'fs-702773-swipe-wav.ogg'),
  glitch: path.join(SFX_ROOT, 'transition', 'fs-856168-cyberpunk-glitch-hologram-tran.ogg'),
  ding: path.join(SFX_ROOT, 'ding', 'fs-571513-soft-notifications-bell-ding-d.ogg'),
  pop: path.join(SFX_ROOT, 'pop', 'fs-824189-pop-in-sfx.ogg'),
  typing: path.join(SFX_ROOT, 'typing', 'fs-511418-data-reveal-sound.ogg'),
  riser: path.join(SFX_ROOT, 'riser', 'fs-685256-riser-sound-effect-short-wav.ogg'),
};

const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());

(async () => {
  const dir = path.join(__dirname, 'voice');
  fs.mkdirSync(dir, { recursive: true });
  const tts = new MsEdgeTTS();
  await tts.setMetadata(script.voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

  const beats = [];
  let t = 0.25;
  const GAP = 0.12; // Cortes secos de VSL!
  for (const b of script.beats) {
    const mp3 = path.join(dir, `${b.id}.mp3`);
    const { audioStream } = tts.toStream(b.spoken, { rate: script.rate });
    const chunks = [];
    for await (const c of audioStream) chunks.push(c);
    fs.writeFileSync(mp3, Buffer.concat(chunks));
    const wav = path.join(dir, `${b.id}.wav`);
    execFileSync('ffmpeg', [
      '-y', '-v', 'error', '-i', mp3,
      '-af', 'silenceremove=start_periods=1:start_threshold=-44dB,areverse,silenceremove=start_periods=1:start_threshold=-44dB,areverse,aresample=48000',
      '-ac', '1', wav
    ]);
    const d = dur(wav);
    beats.push({ ...b, file: wav, start_sec: +t.toFixed(3), speech_sec: +d.toFixed(3) });
    t += d + GAP;
  }
  const total = +(t - GAP + 1.8).toFixed(3);
  beats.forEach((b, i) => { b.end_sec = +((beats[i + 1] ? beats[i + 1].start_sec - GAP / 2 : total)).toFixed(3); });

  const act4Start = (beats.find(b => b.act === 4) || { start_sec: total * 0.72 }).start_sec;
  fs.writeFileSync(path.join(ROOT, 'narration_timeline.json'), JSON.stringify({ total_duration_sec: total, act4_start_sec: act4Start, beats: beats.map(({ file, ...r }) => r) }, null, 2));

  // Build crisp studio-treated voice track (warm low + presence + compression + subtle 40ms studio air)
  const vInputs = []; const vFilters = [];
  beats.forEach((b, i) => {
    vInputs.push('-i', b.file);
    const ms = Math.round(b.start_sec * 1000);
    vFilters.push(`[${i}:a]adelay=${ms}|${ms}[v${i}]`);
  });
  const voiceWav = path.join(__dirname, 'voice.wav');
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', ...vInputs, '-filter_complex',
    `${vFilters.join(';')};${beats.map((_, i) => `[v${i}]`).join('')}amix=inputs=${beats.length}:normalize=0:duration=longest,highpass=f=85,equalizer=f=220:t=q:w=1.0:g=1.6,equalizer=f=3100:t=q:w=1.2:g=2.8,equalizer=f=7200:t=q:w=1.5:g=-1.5,acompressor=threshold=-18dB:ratio=3.2:attack=5:release=70:makeup=2,aecho=0.8:0.88:38:0.06,apad=whole_dur=${total}[o]`,
    '-map', '[o]', '-ar', '48000', '-ac', '2', voiceWav
  ]);

  // Build rich multi-layer CC0 SFX track
  const sInputs = []; const sFilters = [];
  const pushSfx = (file, sec, vol = 0.6) => {
    const idx = sInputs.length / 2;
    sInputs.push('-i', file);
    const ms = Math.max(0, Math.round(sec * 1000));
    sFilters.push(`[${idx}:a]aresample=48000,volume=${vol},adelay=${ms}|${ms}[s${idx}]`);
  };
  beats.forEach((b) => {
    if (b.sfx === 'riser_impact') {
      pushSfx(SFX_MAP.riser, b.start_sec - 0.78, 0.52);
      pushSfx(SFX_MAP.impact, b.start_sec - 0.03, 0.65);
    } else if (SFX_MAP[b.sfx]) {
      const vol = b.sfx === 'ding' ? 0.68 : (b.sfx === 'punch' || b.sfx === 'impact' ? 0.60 : 0.50);
      pushSfx(SFX_MAP[b.sfx], b.start_sec - 0.04, vol);
    }
    // Mid-beat subtle pop/click on longer beats (> 5.5s) aligned to visual sub-scene switch!
    if (b.speech_sec > 5.2) {
      pushSfx(SFX_MAP.pop, b.start_sec + b.speech_sec * 0.5, 0.42);
    }
  });
  const sCount = sInputs.length / 2;
  const sfxWav = path.join(__dirname, 'sfx.wav');
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', ...sInputs, '-filter_complex',
    `${sFilters.join(';')};${Array.from({ length: sCount }, (_, i) => `[s${i}]`).join('')}amix=inputs=${sCount}:normalize=0:duration=longest,apad=whole_dur=${total}[o]`,
    '-map', '[o]', '-ar', '48000', '-ac', '2', sfxWav
  ]);

  // 2-Act dynamic BGM: Director.mp3 for Acts 1-3 (80% operation), crossfading into BloodCity.mp3 for Act 4-5 (Scale + CTA)!
  const bgmWav = path.join(__dirname, 'bgm_2act.wav');
  const d1 = +(act4Start + 1.5).toFixed(2);
  const d2 = +(total - act4Start + 1.5).toFixed(2);
  execFileSync('ffmpeg', [
    '-y', '-v', 'error',
    '-stream_loop', '-1', '-i', BGM1,
    '-stream_loop', '-1', '-i', BGM2,
    '-filter_complex',
    `[0:a]atrim=0:${d1},asetpts=PTS-STARTPTS,aresample=48000,volume=0.25[b1];[1:a]atrim=0:${d2},asetpts=PTS-STARTPTS,aresample=48000,volume=0.28[b2];[b1][b2]acrossfade=d=1.5:c1=tri:c2=tri,atrim=0:${total},afade=t=in:st=0:d=0.4,afade=t=out:st=${(total - 1.6).toFixed(2)}:d=1.6[bgm]`,
    '-map', '[bgm]', '-ar', '48000', '-ac', '2', bgmWav
  ]);

  // Final studio master: Voice + Sidechain-Ducked 2-Act BGM + Real CC0 SFX -> -14 LUFS
  execFileSync('ffmpeg', [
    '-y', '-v', 'error', '-i', voiceWav, '-i', bgmWav, '-i', sfxWav,
    '-filter_complex',
    `[0:a]asplit=2[v_sc][v_mix];[1:a][v_sc]sidechaincompress=threshold=0.020:ratio=6.5:attack=18:release=240[bgm_d];[v_mix][bgm_d][2:a]amix=inputs=3:duration=first:weights=1.0 0.85 0.72:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=7[m]`,
    '-map', '[m]', '-ar', '48000', '-ac', '2', OUT_MIX
  ]);

  console.log(`Built Revendy VSL Audio: ${total}s (${beats.length} beats, ${sCount} SFX hits, act4@${act4Start}s)`);
})();
