const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const timeline = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const SFX_ROOT = 'c:/Users/Vaio/Desktop/Motions/assets/sfx_pack/motion-graphics/skills/sound-effects/sfx';

const VOICE_WAV = path.join(__dirname, 'voice.wav');
const BGM1 = path.join(__dirname, 'bgm_act1_light.ogg');   // Raspberrymusic - Lofi Hip Hop Upbeat (CC-BY, 133.5s)
const BGM2 = path.join(__dirname, 'bgm_act2_upbeat.mp3');  // UNIVERSFIELD - Path To Victory (CC-BY, 98.8s)

const SFX_WAV = path.join(__dirname, 'sfx_refined.wav');
const BGM_WAV = path.join(__dirname, 'bgm_2act_light.wav');
const OUT_MIX = path.join(ROOT, 'render_hyperframes', 'assets', 'narration_mix.wav');

// Clean, tactile, modern fintech/commercial CC0 SFX palette (no heavy trailer booms, punches or harsh glitches)
const SFX = {
  whoosh: path.join(SFX_ROOT, 'whoosh', 'fs-683101-quick-woosh.ogg'),
  swoosh: path.join(SFX_ROOT, 'transition', 'fs-786514-swoosh-v2.ogg'),
  swipe: path.join(SFX_ROOT, 'transition', 'fs-702773-swipe-wav.ogg'),
  pluck: path.join(SFX_ROOT, 'pop', 'kenney-interface-pluck-001.ogg'),
  pop: path.join(SFX_ROOT, 'pop', 'fs-824189-pop-in-sfx.ogg'),
  click: path.join(SFX_ROOT, 'click', 'kenney-interface-click-001.ogg'),
  ding: path.join(SFX_ROOT, 'ding', 'fs-571513-soft-notifications-bell-ding-d.ogg'),
  confirm: path.join(SFX_ROOT, 'ding', 'kenney-interface-confirmation-002.ogg'),
  glass: path.join(SFX_ROOT, 'ding', 'kenney-interface-glass-001.ogg'),
  soft_thump: path.join(SFX_ROOT, 'impact', 'kenney-impact-impactsoft-heavy-000.ogg'),
};

const total = timeline.total_duration_sec;
const act4Start = timeline.act4_start_sec;
const beats = timeline.beats;

// 1) Build refined, lightweight, musical SFX track (kept gently underneath the voice)
const sInputs = [];
const sFilters = [];

const pushSfx = (file, sec, vol, extraFilter = '') => {
  const idx = sInputs.length / 2;
  sInputs.push('-i', file);
  const ms = Math.max(0, Math.round(sec * 1000));
  const fx = extraFilter ? `,${extraFilter}` : '';
  sFilters.push(`[${idx}:a]aresample=48000,aformat=channel_layouts=stereo${fx},volume=${vol},adelay=${ms}|${ms}[s${idx}]`);
};

beats.forEach((b) => {
  const t = b.start_sec;
  switch (b.sfx) {
    case 'riser_impact':
      // Smooth airy swoosh leading into a soft musical glass/confirm accent (no harsh siren/explosion)
      pushSfx(SFX.whoosh, t - 0.32, 0.22, 'highpass=f=180,lowpass=f=6500');
      pushSfx(SFX.soft_thump, t - 0.02, 0.20, 'highpass=f=95,lowpass=f=1600');
      pushSfx(SFX.confirm, t, 0.20, 'highpass=f=250');
      break;
    case 'impact':
      // Gentle opening tactile cue
      pushSfx(SFX.soft_thump, t - 0.02, 0.18, 'highpass=f=100,lowpass=f=1500');
      pushSfx(SFX.glass, t, 0.18, 'highpass=f=300');
      break;
    case 'punch':
      // Clean crisp pluck + subtle swoosh instead of heavy punch
      pushSfx(SFX.swoosh, t - 0.06, 0.18, 'highpass=f=220,lowpass=f=6500');
      pushSfx(SFX.pluck, t - 0.01, 0.22);
      break;
    case 'glitch':
      // Clean airy swipe + UI click instead of harsh cyberpunk glitch
      pushSfx(SFX.swipe, t - 0.05, 0.18, 'highpass=f=240,lowpass=f=6000');
      pushSfx(SFX.click, t, 0.18);
      break;
    case 'whoosh':
      pushSfx(SFX.whoosh, t - 0.05, 0.19, 'highpass=f=200,lowpass=f=6500');
      break;
    case 'swipe':
      pushSfx(SFX.swipe, t - 0.05, 0.18, 'highpass=f=220,lowpass=f=6000');
      break;
    case 'ding':
      // Soft Pix/profit notification chime
      pushSfx(SFX.ding, t - 0.02, 0.24, 'highpass=f=250,lowpass=f=8500');
      break;
    case 'pop':
      pushSfx(SFX.pop, t - 0.02, 0.20, 'highpass=f=180,lowpass=f=7000');
      break;
    case 'typing':
      // Subtle 3-tap soft UI click sequence instead of loud typewriter
      pushSfx(SFX.click, t, 0.16);
      pushSfx(SFX.click, t + 0.11, 0.13);
      pushSfx(SFX.pluck, t + 0.23, 0.15);
      break;
    default:
      pushSfx(SFX.pluck, t - 0.02, 0.16);
  }

  // Very subtle tactile pop on longer beats (> 5.8s) at mid-beat visual switch
  if (b.speech_sec > 5.8) {
    pushSfx(SFX.click, t + b.speech_sec * 0.5, 0.14);
  }
});

// Subtle celebratory final chime on the last beat CTA landing
const lastBeat = beats[beats.length - 1];
pushSfx(SFX.confirm, lastBeat.start_sec + lastBeat.speech_sec - 0.15, 0.22, 'highpass=f=250');

const sCount = sInputs.length / 2;
execFileSync('ffmpeg', [
  '-y', '-v', 'error', ...sInputs,
  '-filter_complex',
  `${sFilters.join(';')};${Array.from({ length: sCount }, (_, i) => `[s${i}]`).join('')}amix=inputs=${sCount}:normalize=0:duration=longest,highpass=f=110,lowpass=f=9000,aecho=0.8:0.85:42:0.08,apad=whole_dur=${total}[o]`,
  '-map', '[o]', '-ar', '48000', '-ac', '2', SFX_WAV
]);

// 2) Build light, uplifting 2-Act BGM with vocal-pocket EQ
//    Acts 1-3 (0..101.6s): Light modern Lo-Fi Upbeat groove (no loop needed, 133.5s track)
//    Acts 4-5 (101.6..148.7s): Bright optimistic commercial pop-acoustic "Path To Victory" (no loop needed, 98.8s track)
const crossfade = 2.4;
const d1 = +(act4Start + crossfade * 0.5).toFixed(3);
const d2 = +(total - act4Start + crossfade * 0.5 + 1.0).toFixed(3);

// Normalize both BGM sources gently first via loudnorm to -28 LUFS so their energy is perfectly matched,
// then carve out sub-bass (<85Hz) and vocal presence (1-3.5kHz) so the track feels airy, light, and never heavy.
execFileSync('ffmpeg', [
  '-y', '-v', 'error',
  '-i', BGM1,
  '-i', BGM2,
  '-filter_complex',
  [
    `[0:a]atrim=0:${d1},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,highpass=f=90,lowpass=f=13500,equalizer=f=250:t=q:w=1.0:g=-1.8,equalizer=f=1200:t=q:w=1.0:g=-2.2,equalizer=f=2600:t=q:w=0.9:g=-3.8,loudnorm=I=-30:TP=-6:LRA=9[b1]`,
    `[1:a]atrim=0:${d2},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,highpass=f=95,lowpass=f=14000,equalizer=f=220:t=q:w=1.0:g=-2.0,equalizer=f=1200:t=q:w=1.0:g=-2.2,equalizer=f=2600:t=q:w=0.9:g=-3.8,loudnorm=I=-28.5:TP=-6:LRA=9[b2]`,
    `[b1][b2]acrossfade=d=${crossfade}:c1=qsin:c2=qsin,atrim=0:${total},afade=t=in:st=0:d=0.6,afade=t=out:st=${(total - 2.2).toFixed(2)}:d=2.2[bgm]`
  ].join(';'),
  '-map', '[bgm]', '-ar', '48000', '-ac', '2', BGM_WAV
]);

// 3) Final broadcast-grade studio master:
//    - Crisp lead voice (normalized clearly around -15 LUFS)
//    - Smooth musical sidechain ducking on the light BGM (gentle 4-5 dB dip during speech, smooth 320ms release)
//    - Subtle, airy SFX sitting ~8-12 dB under the voice
//    - Final master at -14 LUFS, -1.0 dBTP true peak
execFileSync('ffmpeg', [
  '-y', '-v', 'error',
  '-i', VOICE_WAV,
  '-i', BGM_WAV,
  '-i', SFX_WAV,
  '-filter_complex',
  [
    `[0:a]loudnorm=I=-15:TP=-1.5:LRA=7,asplit=2[v_sc][v_mix]`,
    `[1:a][v_sc]sidechaincompress=threshold=0.018:ratio=4.2:attack=22:release=320:knee=4[bgm_d]`,
    `[v_mix][bgm_d][2:a]amix=inputs=3:duration=first:weights=1.0 0.72 0.58:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=7[m]`
  ].join(';'),
  '-map', '[m]', '-ar', '48000', '-ac', '2', OUT_MIX
]);

console.log(`Remixed Revendy VSL Light Audio: ${total}s (${beats.length} beats, ${sCount} subtle SFX cues, act4 crossfade@${act4Start}s)`);
