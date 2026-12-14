#!/usr/bin/env node
/**
 * build_voiceover.js
 * Generates per-beat open-source TTS narration (Kokoro-82M via HyperFrames TTS or Piper TTS),
 * measures exact spoken duration of each beat via ffprobe, synthesizes subtle transition SFX
 * (sub-bass hit + air whoosh) at beat boundaries, and mixes everything into narration_mix.wav
 * + narration_timeline.json.
 *
 * Usage:
 *   node build_voiceover.js --script projects/<id>/script_beats.json --out-dir projects/<id>/render_hyperframes/assets
 */
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

function parseArgs(argv) {
  const out = { engine: 'kokoro', speed: '1.05', lang: 'pt-br', voice: 'ef_dora' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const k = argv[i].slice(2);
      const v = argv[i + 1];
      if (v !== undefined && !v.startsWith('--')) {
        out[k] = v;
        i++;
      } else out[k] = true;
    }
  }
  return out;
}

function getWavDuration(wavPath) {
  const raw = execFileSync(
    'ffprobe',
    ['-v', 'quiet', '-print_format', 'json', '-show_format', wavPath],
    { encoding: 'utf8' }
  );
  const meta = JSON.parse(raw);
  return parseFloat(meta.format?.duration || '1.5');
}

function synthBeatTTS(text, outWav, opts) {
  if (opts.engine === 'piper') {
    if (!opts['piper-bin'] || !opts.model) {
      throw new Error('Piper engine requires --piper-bin <piper.exe> and --model <voice.onnx>');
    }
    const res = spawnSync(opts['piper-bin'], ['--model', opts.model, '--output_file', outWav], {
      input: text,
      encoding: 'utf8',
      cwd: path.dirname(opts['piper-bin']),
    });
    if (!fs.existsSync(outWav) || fs.statSync(outWav).size < 1000) {
      throw new Error(`Piper TTS failed: ${res.stderr}`);
    }
    return;
  }

  // Default: Kokoro-82M (Apache 2.0) via HyperFrames TTS CLI
  const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const txtFile = outWav.replace(/\.wav$/i, '.txt');
  fs.writeFileSync(txtFile, text, 'utf8');
  const res = spawnSync(
    npxBin,
    [
      '--yes',
      'hyperframes',
      'tts',
      '--text-file',
      txtFile,
      '-l',
      opts.lang,
      '-v',
      opts.voice,
      '-s',
      String(opts.speed),
      '-o',
      outWav,
    ],
    { encoding: 'utf8', shell: process.platform === 'win32' }
  );
  try { fs.unlinkSync(txtFile); } catch {}
  if (res.status !== 0 || !fs.existsSync(outWav)) {
    throw new Error(`Kokoro TTS failed: ${res.stderr || res.stdout}`);
  }
}

function generateSfxBed(beatStarts, totalDur, outSfxWav) {
  const sr = 44100;
  const numSamples = Math.max(sr, Math.ceil(totalDur * sr));
  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);

  const addSubHit = (tSec, freqStart = 88, freqEnd = 36, dur = 0.34, gain = 0.28) => {
    const start = Math.floor(tSec * sr);
    const len = Math.floor(dur * sr);
    let phase = 0;
    for (let i = 0; i < len && start + i < numSamples; i++) {
      const p = i / len;
      phase += (2 * Math.PI * (freqStart + (freqEnd - freqStart) * Math.pow(p, 0.5))) / sr;
      const env = Math.pow(1 - p, 2.2) * Math.min(1, i / 120);
      const val = Math.sin(phase) * env * gain;
      left[start + i] += val;
      right[start + i] += val;
    }
  };

  beatStarts.forEach((t, idx) => addSubHit(t, idx % 2 === 0 ? 88 : 74, 36, 0.32, 0.25));

  const dataSize = numSamples * 4;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < numSamples; i++) {
    buf.writeInt16LE(Math.round(Math.max(-0.95, Math.min(0.95, left[i])) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(Math.max(-0.95, Math.min(0.95, right[i])) * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(outSfxWav, buf);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.script || !args['out-dir']) {
    console.error('Usage: node build_voiceover.js --script <script_beats.json> --out-dir <assets_dir> [--engine kokoro|piper]');
    process.exit(1);
  }

  const scriptData = JSON.parse(fs.readFileSync(path.resolve(args.script), 'utf8'));
  const outDir = path.resolve(args['out-dir']);
  const tmpDir = path.join(outDir, '_tts_beats');
  fs.mkdirSync(tmpDir, { recursive: true });

  const opts = {
    engine: args.engine || scriptData.engine || 'kokoro',
    lang: scriptData.lang || args.lang,
    voice: scriptData.voice || args.voice,
    speed: scriptData.speed || args.speed,
    'piper-bin': args['piper-bin'],
    model: args.model,
  };

  const timeline = [];
  const concatParts = [];
  let cursorSec = 0;

  for (let i = 0; i < (scriptData.beats || []).length; i++) {
    const b = scriptData.beats[i];
    const beatWav = path.join(tmpDir, `${String(i + 1).padStart(2, '0')}_${b.id}.wav`);
    console.log(`[TTS ${i + 1}/${scriptData.beats.length}] (${opts.engine}) "${b.text}"`);
    synthBeatTTS(b.text, beatWav, opts);

    const speechDur = getWavDuration(beatWav);
    const pauseSec = Number(b.pause_after_sec ?? 0.18);
    const normWav = path.join(tmpDir, `${String(i + 1).padStart(2, '0')}_norm.wav`);

    // Pad trailing pause and normalize to 44.1kHz stereo
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', beatWav,
      '-af', `apad=pad_dur=${pauseSec},aresample=44100`,
      '-ac', '2', '-c:a', 'pcm_s16le', normWav,
    ]);

    const fullDur = Number((speechDur + pauseSec).toFixed(3));
    timeline.push({
      id: b.id,
      text: b.text,
      on_screen: b.on_screen || '',
      start_sec: Number(cursorSec.toFixed(3)),
      speech_sec: Number(speechDur.toFixed(3)),
      duration_sec: fullDur,
    });
    concatParts.push(normWav);
    cursorSec += fullDur;
  }

  // Concatenate all spoken beats
  const listFile = path.join(tmpDir, 'concat.txt');
  fs.writeFileSync(listFile, concatParts.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'));
  const voiceOnlyWav = path.join(tmpDir, 'voice_only.wav');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', voiceOnlyWav]);

  // Generate SFX bed locked to beat starts & mix with voiceover
  const sfxWav = path.join(tmpDir, 'sfx_bed.wav');
  generateSfxBed(timeline.map((t) => t.start_sec), cursorSec, sfxWav);

  const finalMix = path.join(outDir, 'narration_mix.wav');
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-i', voiceOnlyWav, '-i', sfxWav,
    '-filter_complex', '[0:a]loudnorm=I=-16:TP=-1.5:LRA=11[v];[1:a]volume=0.55[s];[v][s]amix=inputs=2:duration=first:dropout_transition=2',
    '-ar', '44100', '-ac', '2', finalMix,
  ]);

  const timelinePath = path.join(path.dirname(path.resolve(args.script)), 'narration_timeline.json');
  fs.writeFileSync(
    timelinePath,
    JSON.stringify({ project_id: scriptData.project_id, engine: opts.engine, voice: opts.voice, total_duration_sec: Number(cursorSec.toFixed(3)), beats: timeline }, null, 2)
  );

  console.log(`Done! Audio mix: ${finalMix} (${cursorSec.toFixed(2)}s)`);
  console.log(`Timeline saved: ${timelinePath}`);
}

main();
