const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const TOTAL = TL.total_duration_sec;

const VOICE = path.join(__dirname, 'voice.wav');
const BGM = path.join(__dirname, 'bgm.mp3');
const SFX_WHOOSH = path.join(__dirname, 'sfx_clips', 'whoosh.wav');
const SFX_IMPACT = path.join(__dirname, 'sfx_clips', 'impact.wav');
const SFX_TICK = path.join(__dirname, 'sfx_clips', 'tick.wav');
const OUT_MIX = path.join(ROOT, 'render_hyperframes', 'assets', 'narration_mix.wav');

// Create a 0.8s filtered noise riser + 0.45s sub-drop
const riserWav = path.join(__dirname, 'sfx_clips', 'riser.wav');
const subDropWav = path.join(__dirname, 'sfx_clips', 'subdrop.wav');
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anoisesrc=color=pink:duration=0.8:sample_rate=48000', '-af', 'bandpass=f=900:w=800,afade=t=in:st=0:d=0.75,afade=t=out:st=0.75:d=0.05,volume=0.38', '-ar', '48000', '-ac', '2', riserWav]);
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', SFX_IMPACT, '-af', 'lowpass=f=180,volume=0.85', '-ar', '48000', '-ac', '2', subDropWav]);

const sInputs = [];
const sFilters = [];
TL.beats.forEach((b, i) => {
  // Riser 0.75s before key beats (counter & cta)
  if (i === 2 || i === 5) {
    const rMs = Math.max(0, Math.round((b.start_sec - 0.75) * 1000));
    sInputs.push('-i', riserWav);
    sFilters.push(`[${sInputs.length / 2 - 1}:a]adelay=${rMs}|${rMs}[s${sInputs.length / 2 - 1}]`);
  }
  const clip = i === 0 || i === 2 || i === 5 ? subDropWav : (i % 2 === 1 ? SFX_WHOOSH : SFX_TICK);
  const ms = Math.max(0, Math.round((b.start_sec - 0.04) * 1000));
  sInputs.push('-i', clip);
  sFilters.push(`[${sInputs.length / 2 - 1}:a]adelay=${ms}|${ms}[s${sInputs.length / 2 - 1}]`);
});

const count = sInputs.length / 2;
const sfxWav = path.join(__dirname, 'sfx_v2.wav');
execFileSync('ffmpeg', ['-y', '-v', 'error', ...sInputs, '-filter_complex',
  `${sFilters.join(';')};${Array.from({ length: count }, (_, i) => `[s${i}]`).join('')}amix=inputs=${count}:normalize=0:duration=longest,apad=whole_dur=${TOTAL}[o]`,
  '-map', '[o]', '-ar', '48000', '-ac', '2', sfxWav]);

execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', VOICE, '-i', BGM, '-i', sfxWav, '-filter_complex',
  `[1:a]atrim=0:${TOTAL},asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:st=0:d=0.4,afade=t=out:st=${(TOTAL - 1.2).toFixed(2)}:d=1.2,volume=0.28[bgm];[0:a]asplit=2[v_sc][v_mix];[bgm][v_sc]sidechaincompress=threshold=0.022:ratio=6:attack=20:release=260[bgm_d];[v_mix][bgm_d][2:a]amix=inputs=3:duration=first:weights=1.0 0.85 0.65:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=7[m]`,
  '-map', '[m]', '-ar', '48000', '-ac', '2', OUT_MIX]);

console.log('Mixed v2 audio:', OUT_MIX);
