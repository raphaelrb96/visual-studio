const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TL = JSON.parse(fs.readFileSync(path.join(ROOT, 'narration_timeline.json'), 'utf8'));
const TOTAL = TL.total_duration_sec;

const KIT = 'c:/Users/Vaio/Desktop/Motions/assets/sfx_pack/motion-graphics/skills/sound-effects/sfx/kit';
const VOICE = path.join(__dirname, 'voice.wav');
const BGM = path.join(__dirname, 'bgm.mp3');
const OUT_MIX = path.join(ROOT, 'render_hyperframes', 'assets', 'narration_mix.wav');
const OUT_MP4 = path.join(ROOT, 'output_v3_cc0_sfx.mp4');

const sInputs = [];
const sFilters = [];
TL.beats.forEach((b, i) => {
  if (i === 2 || i === 5) {
    const rMs = Math.max(0, Math.round((b.start_sec - 0.8) * 1000));
    sInputs.push('-i', path.join(KIT, 'riser.ogg'));
    sFilters.push(`[${sInputs.length / 2 - 1}:a]aresample=48000,volume=0.55,adelay=${rMs}|${rMs}[s${sInputs.length / 2 - 1}]`);
  }
  const clip = i === 0 || i === 2 || i === 5 ? 'impact.ogg' : (i % 2 === 1 ? 'whoosh.ogg' : 'pop.ogg');
  const ms = Math.max(0, Math.round((b.start_sec - 0.04) * 1000));
  sInputs.push('-i', path.join(KIT, clip));
  sFilters.push(`[${sInputs.length / 2 - 1}:a]aresample=48000,volume=0.65,adelay=${ms}|${ms}[s${sInputs.length / 2 - 1}]`);
});

const count = sInputs.length / 2;
const sfxWav = path.join(__dirname, 'sfx_cc0.wav');
execFileSync('ffmpeg', ['-y', '-v', 'error', ...sInputs, '-filter_complex',
  `${sFilters.join(';')};${Array.from({ length: count }, (_, i) => `[s${i}]`).join('')}amix=inputs=${count}:normalize=0:duration=longest,apad=whole_dur=${TOTAL}[o]`,
  '-map', '[o]', '-ar', '48000', '-ac', '2', sfxWav]);

execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', VOICE, '-i', BGM, '-i', sfxWav, '-filter_complex',
  `[1:a]atrim=0:${TOTAL},asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:st=0:d=0.4,afade=t=out:st=${(TOTAL - 1.2).toFixed(2)}:d=1.2,volume=0.28[bgm];[0:a]asplit=2[v_sc][v_mix];[bgm][v_sc]sidechaincompress=threshold=0.022:ratio=6:attack=20:release=260[bgm_d];[v_mix][bgm_d][2:a]amix=inputs=3:duration=first:weights=1.0 0.85 0.70:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=7[m]`,
  '-map', '[m]', '-ar', '48000', '-ac', '2', OUT_MIX]);

execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', path.join(ROOT, 'output.mp4'), '-i', OUT_MIX, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-map', '0:v:0', '-map', '1:a:0', '-shortest', OUT_MP4]);
console.log('Done:', OUT_MP4);
