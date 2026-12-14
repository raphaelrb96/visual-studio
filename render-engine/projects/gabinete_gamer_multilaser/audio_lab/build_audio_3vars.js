const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('../../../studio/node_modules/msedge-tts');

const ROOT = path.resolve(__dirname, '..');
const script = JSON.parse(fs.readFileSync(path.join(ROOT, 'script_beats.json'), 'utf8'));
const BGM = path.join(__dirname, 'bgm.mp3');
const SFX_WHOOSH = path.join(__dirname, 'sfx_clips', 'whoosh.wav');
const SFX_IMPACT = path.join(__dirname, 'sfx_clips', 'impact.wav');
const SFX_TICK = path.join(__dirname, 'sfx_clips', 'tick.wav');
const OUT_MIX = path.join(ROOT, 'render_hyperframes', 'assets', 'narration_mix.wav');

const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());

async function buildVoiceAndMix({ id, voice, rate, pitch, bgmVol, outWav, saveTimeline }) {
  const dir = path.join(__dirname, id);
  fs.mkdirSync(dir, { recursive: true });
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

  const beats = [];
  let t = 0.35;
  const GAP = 0.20;
  for (const b of script.beats) {
    const mp3 = path.join(dir, `${b.id}.mp3`);
    const { audioStream } = tts.toStream(b.spoken, { rate, pitch });
    const chunks = [];
    for await (const c of audioStream) chunks.push(c);
    fs.writeFileSync(mp3, Buffer.concat(chunks));
    const wav = path.join(dir, `${b.id}.wav`);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', mp3, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,aresample=48000', '-ac', '1', wav]);
    const d = dur(wav);
    beats.push({ ...b, file: wav, start_sec: +t.toFixed(3), speech_sec: +d.toFixed(3) });
    t += d + GAP;
  }
  const total = +(t - GAP + 1.5).toFixed(3);
  beats.forEach((b, i) => { b.end_sec = +((beats[i + 1] ? beats[i + 1].start_sec - GAP / 2 : total)).toFixed(3); });

  if (saveTimeline) {
    fs.writeFileSync(path.join(ROOT, 'narration_timeline.json'), JSON.stringify({ total_duration_sec: total, beats: beats.map(({ file, ...r }) => r) }, null, 2));
  }

  const vInputs = []; const vFilters = [];
  beats.forEach((b, i) => { vInputs.push('-i', b.file); vFilters.push(`[${i}:a]adelay=${Math.round(b.start_sec * 1000)}|${Math.round(b.start_sec * 1000)}[v${i}]`); });
  const voiceWav = path.join(dir, 'voice.wav');
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...vInputs, '-filter_complex',
    `${vFilters.join(';')};${beats.map((_, i) => `[v${i}]`).join('')}amix=inputs=${beats.length}:normalize=0:duration=longest,highpass=f=80,equalizer=f=3200:t=q:w=1.1:g=2.5,acompressor=threshold=-19dB:ratio=3:attack=6:release=80:makeup=2,apad=whole_dur=${total}[o]`,
    '-map', '[o]', '-ar', '48000', '-ac', '2', voiceWav]);

  const sInputs = []; const sFilters = [];
  beats.forEach((b, i) => {
    const clip = i === 0 || i === 5 ? SFX_IMPACT : (i % 2 === 1 ? SFX_WHOOSH : SFX_TICK);
    sInputs.push('-i', clip);
    sFilters.push(`[${i}:a]adelay=${Math.max(0, Math.round((b.start_sec - 0.05) * 1000))}|${Math.max(0, Math.round((b.start_sec - 0.05) * 1000))}[s${i}]`);
  });
  const sfxWav = path.join(dir, 'sfx.wav');
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...sInputs, '-filter_complex',
    `${sFilters.join(';')};${beats.map((_, i) => `[s${i}]`).join('')}amix=inputs=${beats.length}:normalize=0:duration=longest,apad=whole_dur=${total}[o]`,
    '-map', '[o]', '-ar', '48000', '-ac', '2', sfxWav]);

  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', voiceWav, '-i', BGM, '-i', sfxWav, '-filter_complex',
    `[1:a]atrim=0:${total},asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:st=0:d=0.6,afade=t=out:st=${(total - 1.4).toFixed(2)}:d=1.4,volume=${bgmVol}[bgm];[0:a]asplit=2[v_sc][v_mix];[bgm][v_sc]sidechaincompress=threshold=0.025:ratio=6:attack=25:release=280[bgm_d];[v_mix][bgm_d][2:a]amix=inputs=3:duration=first:weights=1.0 0.75 0.55:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=7[m]`,
    '-map', '[m]', '-ar', '48000', '-ac', '2', outWav]);

  console.log(`Built ${id}: ${total}s -> ${outWav}`);
}

(async () => {
  await buildVoiceAndMix({ id: 'v1_thalita', voice: 'pt-BR-ThalitaMultilingualNeural', rate: '+6%', pitch: '+0Hz', bgmVol: 0.22, outWav: OUT_MIX, saveTimeline: true });
  await buildVoiceAndMix({ id: 'v2_francisca', voice: 'pt-BR-FranciscaNeural', rate: '+8%', pitch: '+2Hz', bgmVol: 0.24, outWav: path.join(__dirname, 'mix_v2_francisca.wav'), saveTimeline: false });
  await buildVoiceAndMix({ id: 'v3_antonio', voice: 'pt-BR-AntonioNeural', rate: '+8%', pitch: '-2Hz', bgmVol: 0.26, outWav: path.join(__dirname, 'mix_v3_antonio.wav'), saveTimeline: false });
})();
