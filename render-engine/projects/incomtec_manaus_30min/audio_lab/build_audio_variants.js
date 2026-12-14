const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { MsEdgeTTS, OUTPUT_FORMAT } = require('../../../studio/node_modules/msedge-tts');

const PROJECT_DIR = path.resolve(__dirname, '..');
const TIMELINE_PATH = path.join(PROJECT_DIR, 'narration_timeline.json');
const VIDEO_IN = path.join(PROJECT_DIR, 'output.mp4');
const BGM_IN = path.join(__dirname, 'bgm.mp3');

const timeline = JSON.parse(fs.readFileSync(TIMELINE_PATH, 'utf8'));
const beats = timeline.beats;
const totalDur = timeline.total_duration_sec;

async function synthBeat(text, voice, rate, pitch, outFile) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text, { rate, pitch });
  const chunks = [];
  for await (const c of audioStream) chunks.push(c);
  fs.writeFileSync(outFile, Buffer.concat(chunks));
}

function makeWhooshWav(outFile, dur = 0.28, freqStart = 220, freqEnd = 2400) {
  // Organic filtered pink-noise whoosh (no harsh sine beeps)
  execFileSync('ffmpeg', [
    '-y',
    '-f', 'lavfi',
    '-i', `anoisesrc=color=pink:duration=${dur}:sample_rate=48000`,
    '-af', `afade=t=in:st=0:d=${(dur * 0.45).toFixed(3)},afade=t=out:st=${(dur * 0.45).toFixed(3)}:d=${(dur * 0.55).toFixed(3)},bandpass=f=${Math.round((freqStart + freqEnd) / 2)}:w=1200,volume=0.35`,
    '-ar', '48000', '-ac', '2',
    outFile
  ], { stdio: 'ignore' });
}

function makeClickWav(outFile) {
  // Short tactile mechanical click
  execFileSync('ffmpeg', [
    '-y',
    '-f', 'lavfi',
    '-i', 'anoisesrc=color=white:duration=0.045:sample_rate=48000',
    '-af', 'highpass=f=1800,lowpass=f=5500,afade=t=out:st=0.005:d=0.04,volume=0.28',
    '-ar', '48000', '-ac', '2',
    outFile
  ], { stdio: 'ignore' });
}

function buildVariant({ id, voice, rate, pitch, sfxType, bgmGain, outMp4 }) {
  const varDir = path.join(__dirname, id);
  fs.mkdirSync(varDir, { recursive: true });

  return (async () => {
    console.log(`\n=== Building ${id} (${voice}, ${sfxType}) ===`);
    const voiceInputs = [];
    const voiceFilters = [];

    for (let i = 0; i < beats.length; i++) {
      const b = beats[i];
      const mp3Path = path.join(varDir, `beat_${i}.mp3`);
      await synthBeat(b.spoken, voice, rate, pitch, mp3Path);
      voiceInputs.push('-i', mp3Path);
      const delayMs = Math.round(b.start_sec * 1000);
      voiceFilters.push(`[${i}:a]aresample=48000,adelay=${delayMs}|${delayMs}[v${i}]`);
    }

    const voiceMixInputs = beats.map((_, i) => `[v${i}]`).join('');
    const voiceTrack = path.join(varDir, 'voice_track.wav');
    execFileSync('ffmpeg', [
      '-y',
      ...voiceInputs,
      '-filter_complex',
      `${voiceFilters.join(';')};${voiceMixInputs}amix=inputs=${beats.length}:duration=longest:normalize=0,highpass=f=85,equalizer=f=3000:t=q:w=1.2:g=3,acompressor=threshold=-18dB:ratio=3:attack=5:release=60,apad=whole_dur=${totalDur}[vout]`,
      '-map', '[vout]',
      '-ar', '48000', '-ac', '2',
      voiceTrack
    ], { stdio: 'ignore' });

    // Build SFX track aligned to beat starts
    const whooshWav = path.join(varDir, 'whoosh.wav');
    const clickWav = path.join(varDir, 'click.wav');
    makeWhooshWav(whooshWav);
    makeClickWav(clickWav);

    const sfxInputs = [];
    const sfxFilters = [];
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i];
      const sfxFile = (sfxType === 'whoosh_click' && i % 2 === 1) ? clickWav : whooshWav;
      sfxInputs.push('-i', sfxFile);
      const delayMs = Math.max(0, Math.round((b.start_sec - 0.05) * 1000));
      sfxFilters.push(`[${i}:a]adelay=${delayMs}|${delayMs}[s${i}]`);
    }
    const sfxMixInputs = beats.map((_, i) => `[s${i}]`).join('');
    const sfxTrack = path.join(varDir, 'sfx_track.wav');
    execFileSync('ffmpeg', [
      '-y',
      ...sfxInputs,
      '-filter_complex',
      `${sfxFilters.join(';')};${sfxMixInputs}amix=inputs=${beats.length}:duration=longest:normalize=0,apad=whole_dur=${totalDur}[sout]`,
      '-map', '[sout]',
      '-ar', '48000', '-ac', '2',
      sfxTrack
    ], { stdio: 'ignore' });

    // Master mix: BGM with sidechain ducking from voice + SFX + Voice -> -14 LUFS loudnorm
    const masterWav = path.join(varDir, 'master_mix.wav');
    execFileSync('ffmpeg', [
      '-y',
      '-i', voiceTrack,
      '-i', BGM_IN,
      '-i', sfxTrack,
      '-filter_complex',
      [
        `[1:a]atrim=0:${totalDur},asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:st=0:d=0.6,afade=t=out:st=${(totalDur - 1.2).toFixed(2)}:d=1.2,volume=${bgmGain}[bgm]`,
        `[0:a]asplit=2[v_sc][v_mix]`,
        `[bgm][v_sc]sidechaincompress=threshold=0.025:ratio=6:attack=25:release=280[bgm_ducked]`,
        `[v_mix][bgm_ducked][2:a]amix=inputs=3:duration=first:weights=1.0 0.75 0.55:normalize=0,loudnorm=I=-14:TP=-1.0:LRA=7[master]`
      ].join(';'),
      '-map', '[master]',
      '-ar', '48000', '-ac', '2',
      masterWav
    ], { stdio: 'ignore' });

    // Mux onto existing output.mp4 without re-encoding video
    const outPath = path.join(PROJECT_DIR, outMp4);
    execFileSync('ffmpeg', [
      '-y',
      '-i', VIDEO_IN,
      '-i', masterWav,
      '-c:v', 'copy',
      '-c:a', 'aac', '-b:a', '192k',
      '-map', '0:v:0', '-map', '1:a:0',
      '-shortest',
      outPath
    ], { stdio: 'ignore' });

    console.log(`Done: ${outPath}`);
  })();
}

(async () => {
  await buildVariant({
    id: 'v1_francisca_pro',
    voice: 'pt-BR-FranciscaNeural',
    rate: '+10%',
    pitch: '+2Hz',
    sfxType: 'whoosh_click',
    bgmGain: 0.24,
    outMp4: 'output_v1_francisca_pro.mp4'
  });

  await buildVariant({
    id: 'v2_antonio_impact',
    voice: 'pt-BR-AntonioNeural',
    rate: '+10%',
    pitch: '-2Hz',
    sfxType: 'whoosh_only',
    bgmGain: 0.28,
    outMp4: 'output_v2_antonio_impact.mp4'
  });
})();
