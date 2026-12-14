// Sintetiza a narraÃ§Ã£o por beat (frases completas, prosÃ³dia natural) e monta a voz + timeline exata.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('../../../studio/node_modules/msedge-tts');

const ROOT = path.resolve(__dirname, '..');
const script = JSON.parse(fs.readFileSync(path.join(ROOT, 'script_beats.json'), 'utf8'));
const OUT = path.join(__dirname, 'voice');
fs.mkdirSync(OUT, { recursive: true });
const GAP = 0.18;      // respiro entre beats
const LEAD = 0.35;     // silÃªncio inicial
const TAIL = 1.6;      // cauda final (outro)

const dur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());

(async () => {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(script.voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const beats = [];
  let t = LEAD;
  for (const b of script.beats) {
    const mp3 = path.join(OUT, b.id + '.mp3');
    const { audioStream } = tts.toStream(b.spoken, { rate: script.rate });
    const chunks = [];
    for await (const c of audioStream) chunks.push(c);
    fs.writeFileSync(mp3, Buffer.concat(chunks));
    const wav = path.join(OUT, b.id + '.wav');
    // remove silÃªncios nas pontas para sincronismo exato
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', mp3, '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,aresample=48000', '-ac', '1', wav]);
    const d = dur(wav);
    beats.push({ ...b, file: wav, start_sec: +t.toFixed(3), speech_sec: +d.toFixed(3) });
    t += d + GAP;
  }
  const total = +(t - GAP + TAIL).toFixed(3);
  beats.forEach((b, i) => { b.end_sec = +((beats[i + 1] ? beats[i + 1].start_sec - GAP / 2 : total)).toFixed(3); });

  // Voz: concatena com silÃªncios exatos
  const inputs = []; const fl = [];
  beats.forEach((b, i) => { inputs.push('-i', b.file); const ms = Math.round(b.start_sec * 1000); fl.push(`[${i}:a]adelay=${ms}|${ms}[v${i}]`); });
  const mix = beats.map((_, i) => `[v${i}]`).join('');
  execFileSync('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex',
    `${fl.join(';')};${mix}amix=inputs=${beats.length}:normalize=0:duration=longest,highpass=f=80,equalizer=f=3200:t=q:w=1.1:g=2.5,equalizer=f=220:t=q:w=1:g=1.5,acompressor=threshold=-19dB:ratio=3:attack=6:release=80:makeup=2,apad=whole_dur=${total}[o]`,
    '-map', '[o]', '-ar', '48000', '-ac', '2', path.join(__dirname, 'voice_track.wav')]);

  fs.writeFileSync(path.join(ROOT, 'narration_timeline.json'), JSON.stringify({ total_duration_sec: total, beats: beats.map(({ file, ...r }) => r) }, null, 2));
  console.log('total', total, beats.map((b) => `${b.id}:${b.start_sec}+${b.speech_sec}`).join(' | '));
})();

