const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const SHOTS = JSON.parse(fs.readFileSync(path.join(__dirname, 'shots.json'), 'utf8'));
const TOTAL = TL.total_duration_sec;

const VOICE = path.join(__dirname, 'voice_track.wav');
const BGM = path.join(__dirname, 'bgm_bloodcity.mp3');
const SWISH = path.join(__dirname, 'scifi_swish.wav');
const METAL = path.join(__dirname, 'metal_drop.wav');
const OUT_MIX = path.join(ROOT, 'render_hyperframes', 'assets', 'narration_mix.wav');

// Extract 3 short real SFX clips from Archive.org CC0 libraries
const sfxDir = path.join(__dirname, 'sfx_clips');
fs.mkdirSync(sfxDir, { recursive: true });
const sfxWhoosh = path.join(sfxDir, 'whoosh.wav');
const sfxImpact = path.join(sfxDir, 'impact.wav');
const sfxTick = path.join(sfxDir, 'tick.wav');

execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', '4.3', '-t', '0.55', '-i', SWISH, '-af', 'afade=t=in:st=0:d=0.05,afade=t=out:st=0.35:d=0.2,volume=0.55', '-ar', '48000', '-ac', '2', sfxWhoosh]);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', '13.6', '-t', '0.55', '-i', METAL, '-af', 'afade=t=in:st=0:d=0.02,afade=t=out:st=0.30:d=0.25,volume=0.50', '-ar', '48000', '-ac', '2', sfxImpact]);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', '1.4', '-t', '0.25', '-i', METAL, '-af', 'highpass=f=1200,afade=t=out:st=0.10:d=0.15,volume=0.35', '-ar', '48000', '-ac', '2', sfxTick]);

const sfxInputs = [];
const sfxFilters = [];
SHOTS.forEach((s, idx) => {
  const clip = s.type === 'invert' || s.type === 'stat' ? sfxImpact : (s.type === 'collage' || s.type === 'exploded' ? sfxWhoosh : sfxTick);
  sfxInputs.push('-i', clip);
  const ms = Math.max(0, Math.round(s.start * 1000));
  sfxFilters.push(`[${idx}:a]adelay=${ms}|${ms}[s${idx}]`);
});

const sfxTrack = path.join(__dirname, 'sfx_track.wav');
execFileSync('ffmpeg', [
  '-y', '-v', 'error',
  ...sfxInputs,
  '-filter_complex',
  `${sfxFilters.join(';')};${SHOTS.map((_, i) => `[s${i}]`).join('')}amix=inputs=${SHOTS.length}:duration=longest:normalize=0,apad=whole_dur=${TOTAL}[sout]`,
  '-map', '[sout]', '-ar', '48000', '-ac', '2', sfxTrack
]);

// Master mix: Voice + BGM (sidechain ducking) + Real SFX -> -14 LUFS
execFileSync('ffmpeg', [
  '-y', '-v', 'error',
  '-i', VOICE,
  '-i', BGM,
  '-i', sfxTrack,
  '-filter_complex',
  [
    `[1:a]atrim=0:${TOTAL},asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:st=0:d=0.6,afade=t=out:st=${(TOTAL - 1.5).toFixed(2)}:d=1.5,volume=0.22[bgm]`,
    `[0:a]asplit=2[v_sc][v_mix]`,
    `[bgm][v_sc]sidechaincompress=threshold=0.025:ratio=6:attack=25:release=280[bgm_d]`,
    `[v_mix][bgm_d][2:a]amix=inputs=3:duration=first:weights=1.0 0.75 0.55:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=7[m]`
  ].join(';'),
  '-map', '[m]', '-ar', '48000', '-ac', '2', OUT_MIX
]);

console.log('Done:', OUT_MIX);
