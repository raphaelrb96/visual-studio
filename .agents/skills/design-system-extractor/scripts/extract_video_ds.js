#!/usr/bin/env node
/**
 * extract_video_ds.js
 * Frame-by-frame Video Motion & Design System Telemetry Extractor
 *
 * Extracts from each video directory (containing video.mp4) or direct video path:
 *  - Every single frame as PNG -> ./frames/frame_0001.png ...
 *  - Per-frame motion delta (scdet), luminance, saturation, hue, and audio RMS -> telemetry.json
 *  - Scene cuts, dominant + high-saturation accent HEX palettes (area %), audio transients -> summary.json
 *  - Timestamped storyboard contact sheets (original frame # + seconds burned in) -> ./sheets/
 *
 * Usage:
 *   node extract_video_ds.js [--skip-all-frames] [--step 4] <dir_or_video_1> [dir_or_video_2 ...]
 */
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

function runFFmpeg(args, opts = {}) {
  const res = spawnSync('ffmpeg', args, {
    encoding: opts.binary ? undefined : 'utf8',
    cwd: opts.cwd,
    maxBuffer: 150 * 1024 * 1024,
  });
  if (res.status !== 0 && !opts.allowFail) {
    const errText = opts.binary ? (res.stderr ? res.stderr.toString('utf8') : '') : res.stderr;
    throw new Error(`ffmpeg failed: ${errText}`);
  }
  return res;
}

function rgbToHex(r, g, b) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let h = 0,
    s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
        break;
      case g:
        h = ((b - r) / d + 2) / 6;
        break;
      case b:
        h = ((r - g) / d + 4) / 6;
        break;
    }
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function colorDist(a, b) {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function extractColorStats(videoPath, startSec, endSec, topDominant = 8, topAccents = 6) {
  const args = ['-loglevel', 'error'];
  if (startSec !== null) args.push('-ss', String(startSec));
  if (endSec !== null) args.push('-to', String(endSec));
  args.push('-i', videoPath, '-vf', 'fps=6,scale=90:-1:flags=area', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-');
  const res = runFFmpeg(args, { binary: true, allowFail: true });
  if (res.status !== 0 || !res.stdout || res.stdout.length < 3) {
    return { dominant: [], accents: [] };
  }
  const buf = res.stdout;
  const totalPixels = Math.floor(buf.length / 3);
  const bins = new Map();
  for (let i = 0; i < totalPixels; i++) {
    const r = buf[i * 3];
    const g = buf[i * 3 + 1];
    const b = buf[i * 3 + 2];
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let entry = bins.get(key);
    if (!entry) {
      entry = { count: 0, rSum: 0, gSum: 0, bSum: 0 };
      bins.set(key, entry);
    }
    entry.count++;
    entry.rSum += r;
    entry.gSum += g;
    entry.bSum += b;
  }

  const clusters = [];
  for (const e of bins.values()) {
    const rgb = [e.rSum / e.count, e.gSum / e.count, e.bSum / e.count];
    clusters.push({ count: e.count, rgb, hsl: rgbToHsl(rgb[0], rgb[1], rgb[2]) });
  }
  clusters.sort((a, b) => b.count - a.count);

  const merged = [];
  for (const c of clusters) {
    let found = null;
    for (const m of merged) {
      if (colorDist(c.rgb, m.rgb) < 34) {
        found = m;
        break;
      }
    }
    if (found) {
      const total = found.count + c.count;
      found.rgb = [
        (found.rgb[0] * found.count + c.rgb[0] * c.count) / total,
        (found.rgb[1] * found.count + c.rgb[1] * c.count) / total,
        (found.rgb[2] * found.count + c.rgb[2] * c.count) / total,
      ];
      found.count = total;
      found.hsl = rgbToHsl(found.rgb[0], found.rgb[1], found.rgb[2]);
    } else {
      merged.push({ ...c });
    }
  }
  merged.sort((a, b) => b.count - a.count);

  const fmt = (c) => ({
    hex: rgbToHex(c.rgb[0], c.rgb[1], c.rgb[2]),
    rgb: c.rgb.map((v) => Math.round(v)),
    hsl: c.hsl,
    area_pct: Number(((c.count / totalPixels) * 100).toFixed(2)),
  });

  const dominant = merged.slice(0, topDominant).map(fmt);
  const accents = merged
    .filter((c) => c.hsl.s >= 40 && c.hsl.l >= 18 && c.hsl.l <= 85 && c.count / totalPixels >= 0.0008)
    .sort((a, b) => b.count * (b.hsl.s / 100) - a.count * (a.hsl.s / 100))
    .slice(0, topAccents)
    .map(fmt);

  return { dominant, accents };
}

function extractAudioEnergyPerFrame(videoPath, fps, numFrames) {
  const sr = 16000;
  const res = runFFmpeg(
    ['-loglevel', 'error', '-i', videoPath, '-ac', '1', '-ar', String(sr), '-f', 's16le', '-'],
    { binary: true, allowFail: true }
  );
  if (res.status !== 0 || !res.stdout || res.stdout.length === 0) {
    return new Array(numFrames).fill(0);
  }
  const buf = res.stdout;
  const totalSamples = Math.floor(buf.length / 2);
  const samplesPerFrame = sr / fps;
  const rmsArr = [];
  for (let f = 0; f < numFrames; f++) {
    const start = Math.floor(f * samplesPerFrame);
    const end = Math.min(totalSamples, Math.floor((f + 1) * samplesPerFrame));
    if (start >= end) {
      rmsArr.push(0);
      continue;
    }
    let sumSq = 0;
    for (let s = start; s < end; s++) {
      const val = buf.readInt16LE(s * 2) / 32768;
      sumSq += val * val;
    }
    rmsArr.push(Number(Math.sqrt(sumSq / (end - start)).toFixed(4)));
  }
  return rmsArr;
}

function detectFontOption() {
  if (process.platform === 'win32' && fs.existsSync('C:\\Windows\\Fonts\\arial.ttf')) {
    return "fontfile='C\\:/Windows/Fonts/arial.ttf':";
  }
  return '';
}

function processTarget(targetPath, opts) {
  let dir = path.resolve(targetPath);
  let videoPath = path.join(dir, 'video.mp4');
  let videoFileName = 'video.mp4';

  if (fs.existsSync(dir) && fs.statSync(dir).isFile()) {
    videoPath = dir;
    videoFileName = path.basename(dir);
    dir = path.join(path.dirname(dir), path.basename(dir, path.extname(dir)) + '_extracted');
    fs.mkdirSync(dir, { recursive: true });
    const copied = path.join(dir, 'video.mp4');
    if (!fs.existsSync(copied)) fs.copyFileSync(videoPath, copied);
    videoPath = copied;
    videoFileName = 'video.mp4';
  }

  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video not found at ${videoPath}`);
  }

  const framesDir = path.join(dir, 'frames');
  const sheetsDir = path.join(dir, 'sheets');
  fs.mkdirSync(framesDir, { recursive: true });
  fs.mkdirSync(sheetsDir, { recursive: true });

  console.log(`\n========================================`);
  console.log(`Extracting Design System Telemetry: ${videoPath}`);

  const probeRaw = execFileSync(
    'ffprobe',
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', videoPath],
    { encoding: 'utf8' }
  );
  fs.writeFileSync(path.join(dir, 'metadata.json'), probeRaw);
  const meta = JSON.parse(probeRaw);
  const vStream = meta.streams.find((s) => s.codec_type === 'video');
  const aStream = meta.streams.find((s) => s.codec_type === 'audio');
  const [fpsNum, fpsDen] = (vStream.r_frame_rate || '30/1').split('/').map(Number);
  const fps = fpsNum / (fpsDen || 1);
  const width = vStream.width;
  const height = vStream.height;
  const duration = parseFloat(vStream.duration || meta.format.duration);

  // 1. Export all individual PNG frames (unless --skip-all-frames)
  if (!opts.skipAllFrames) {
    console.log(`Exporting all PNG frames (${fps} fps, ${duration.toFixed(2)}s)...`);
    runFFmpeg(['-y', '-loglevel', 'error', '-i', videoPath, '-vsync', '0', path.join(framesDir, 'frame_%04d.png')]);
  }
  const pngFrames = fs.readdirSync(framesDir).filter((f) => f.endsWith('.png')).sort();

  // 2. Per-frame telemetry via scdet + signalstats
  console.log(`Computing per-frame motion delta, luminance, saturation, hue, and audio RMS...`);
  runFFmpeg(
    ['-y', '-loglevel', 'error', '-i', videoFileName, '-vf', 'scdet=t=100,signalstats,metadata=print:file=raw_telemetry.txt', '-f', 'null', '-'],
    { cwd: dir }
  );

  const metaTxtPath = path.join(dir, 'raw_telemetry.txt');
  const rawLines = fs.readFileSync(metaTxtPath, 'utf8').split(/\r?\n/);
  const framesTelemetry = [];
  let cur = null;
  for (const line of rawLines) {
    const frameMatch = line.match(/^frame:(\d+)\s+pts:(\d+)\s+pts_time:([0-9.]+)/);
    if (frameMatch) {
      if (cur) framesTelemetry.push(cur);
      cur = {
        frame: parseInt(frameMatch[1], 10) + 1,
        pts_time: Number(parseFloat(frameMatch[3]).toFixed(4)),
        scd_score: 0,
        scd_mafd: 0,
        y_avg: 0,
        y_min: 0,
        y_max: 0,
        sat_avg: 0,
        sat_max: 0,
        hue_avg: 0,
      };
      continue;
    }
    if (!cur) continue;
    const kv = line.split('=');
    if (kv.length !== 2) continue;
    const [k, v] = kv;
    const num = parseFloat(v);
    if (k === 'lavfi.scd.score') cur.scd_score = Number(num.toFixed(3));
    else if (k === 'lavfi.scd.mafd') cur.scd_mafd = Number(num.toFixed(3));
    else if (k === 'lavfi.signalstats.YAVG') cur.y_avg = Number(num.toFixed(2));
    else if (k === 'lavfi.signalstats.YMIN') cur.y_min = Number(num.toFixed(2));
    else if (k === 'lavfi.signalstats.YMAX') cur.y_max = Number(num.toFixed(2));
    else if (k === 'lavfi.signalstats.SATAVG') cur.sat_avg = Number(num.toFixed(2));
    else if (k === 'lavfi.signalstats.SATMAX') cur.sat_max = Number(num.toFixed(2));
    else if (k === 'lavfi.signalstats.HUEAVG') cur.hue_avg = Number(num.toFixed(2));
  }
  if (cur) framesTelemetry.push(cur);
  try { fs.unlinkSync(metaTxtPath); } catch {}

  const totalFrames = framesTelemetry.length || pngFrames.length;
  const audioRms = extractAudioEnergyPerFrame(videoPath, fps, framesTelemetry.length);
  for (let i = 0; i < framesTelemetry.length; i++) {
    framesTelemetry[i].audio_rms = audioRms[i] || 0;
  }

  // 3. Detect scene cuts
  const cuts = [0];
  for (let i = 1; i < framesTelemetry.length; i++) {
    const f = framesTelemetry[i];
    const prev = framesTelemetry[i - 1];
    if (
      (f.scd_score >= 10.0 || Math.abs(f.y_avg - prev.y_avg) >= 35) &&
      i - cuts[cuts.length - 1] >= Math.max(3, Math.round(fps * 0.14))
    ) {
      cuts.push(i);
    }
  }

  const scenes = cuts.map((startIdx, idx) => {
    const endIdx = idx + 1 < cuts.length ? cuts[idx + 1] - 1 : framesTelemetry.length - 1;
    const startF = framesTelemetry[startIdx];
    const endF = framesTelemetry[endIdx];
    const slice = framesTelemetry.slice(startIdx, endIdx + 1);
    const colors = extractColorStats(videoPath, startF.pts_time, Math.max(startF.pts_time + 0.08, endF.pts_time + 1 / fps), 5, 3);
    return {
      scene_id: idx + 1,
      start_frame: startF.frame,
      end_frame: endF.frame,
      frame_count: endIdx - startIdx + 1,
      start_time: Number(startF.pts_time.toFixed(3)),
      end_time: Number((endF.pts_time + 1 / fps).toFixed(3)),
      duration_sec: Number(((endIdx - startIdx + 1) / fps).toFixed(3)),
      avg_motion_mafd: Number((slice.reduce((a, x) => a + x.scd_mafd, 0) / Math.max(1, slice.length)).toFixed(2)),
      peak_scd_score: Number(Math.max(...slice.map((x) => x.scd_score)).toFixed(2)),
      avg_luminance: Number((slice.reduce((a, x) => a + x.y_avg, 0) / Math.max(1, slice.length)).toFixed(1)),
      avg_saturation: Number((slice.reduce((a, x) => a + x.sat_avg, 0) / Math.max(1, slice.length)).toFixed(1)),
      peak_audio_rms: Number(Math.max(...slice.map((x) => x.audio_rms)).toFixed(4)),
      dominant_colors: colors.dominant,
      accent_colors: colors.accents,
    };
  });

  const globalColors = extractColorStats(videoPath, null, null, 8, 6);
  const audioPeaks = [];
  for (let i = 1; i < framesTelemetry.length - 1; i++) {
    const prev = framesTelemetry[i - 1].audio_rms;
    const curR = framesTelemetry[i].audio_rms;
    const next = framesTelemetry[i + 1].audio_rms;
    if (curR > 0.1 && curR > prev * 1.3 && curR >= next) {
      audioPeaks.push({ frame: framesTelemetry[i].frame, time: Number(framesTelemetry[i].pts_time.toFixed(3)), rms: curR });
    }
  }

  const summary = {
    video_file: videoPath,
    technical: {
      width,
      height,
      aspect_ratio: `${width}:${height}`,
      fps: Number(fps.toFixed(3)),
      total_frames: totalFrames,
      duration_sec: Number(duration.toFixed(3)),
      video_codec: vStream.codec_name,
      color_space: vStream.color_space || 'unknown',
      has_audio: Boolean(aStream),
      audio_sample_rate: aStream ? Number(aStream.sample_rate) : null,
      audio_channels: aStream ? aStream.channels : null,
    },
    global_colors: globalColors,
    scene_count: scenes.length,
    avg_cut_duration_sec: Number((scenes.reduce((a, s) => a + s.duration_sec, 0) / Math.max(1, scenes.length)).toFixed(3)),
    scenes,
    audio_transients: audioPeaks,
  };

  fs.writeFileSync(path.join(dir, 'summary.json'), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(dir, 'telemetry.json'), JSON.stringify(framesTelemetry, null, 2));

  // 4. Timestamped storyboard contact sheets
  for (const f of fs.readdirSync(sheetsDir)) fs.unlinkSync(path.join(sheetsDir, f));
  const step = opts.step || Math.max(1, Math.round(totalFrames / 56));
  const sampled = [];
  for (let i = 0; i < totalFrames; i += step) sampled.push(i + 1);
  if (sampled[sampled.length - 1] !== totalFrames) sampled.push(totalFrames);

  const perSheet = 20;
  const sheetCount = Math.ceil(sampled.length / perSheet);
  const fontOpt = detectFontOption();

  for (let s = 0; s < sheetCount; s++) {
    const batch = sampled.slice(s * perSheet, (s + 1) * perSheet);
    const selectExpr = batch.map((fn) => `eq(n\\,${fn - 1})`).join('+');
    const outSheet = path.join(
      sheetsDir,
      `sheet_${String(s + 1).padStart(2, '0')}_f${String(batch[0]).padStart(4, '0')}-f${String(batch[batch.length - 1]).padStart(4, '0')}.jpg`
    );
    const vfWithText = `scale=270:-1,drawbox=x=0:y=0:w=270:h=28:color=black@0.75:t=fill,drawtext=${fontOpt}text='F%{eif\\:n+1\\:d}  %{pts\\:flt}s':x=6:y=6:fontsize=16:fontcolor=white,select='${selectExpr}',tile=5x4:padding=4:color=0x111111`;
    const r = runFFmpeg(['-y', '-loglevel', 'error', '-i', videoPath, '-vf', vfWithText, '-frames:v', '1', '-q:v', '3', outSheet], { allowFail: true });
    if (r.status !== 0) {
      const vfNoText = `scale=270:-1,select='${selectExpr}',tile=5x4:padding=4:color=0x111111`;
      runFFmpeg(['-y', '-loglevel', 'error', '-i', videoPath, '-vf', vfNoText, '-frames:v', '1', '-q:v', '3', outSheet]);
    }
  }

  console.log(`Done! Frames=${totalFrames}, Scenes=${scenes.length}, Sheets=${sheetCount}`);
  console.log(`  Dominant: ${globalColors.dominant.slice(0, 6).map((c) => `${c.hex}(${c.area_pct}%)`).join(', ')}`);
  console.log(`  Accents:  ${globalColors.accents.slice(0, 5).map((c) => `${c.hex}(${c.area_pct}%)`).join(', ')}`);
}

function main() {
  const args = process.argv.slice(2);
  const opts = { skipAllFrames: false, step: null };
  const targets = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--skip-all-frames') opts.skipAllFrames = true;
    else if (args[i] === '--step' && args[i + 1]) opts.step = parseInt(args[++i], 10);
    else targets.push(args[i]);
  }
  if (targets.length === 0) {
    console.error('Usage: node extract_video_ds.js [--skip-all-frames] [--step N] <dir_or_video> ...');
    process.exit(1);
  }
  for (const t of targets) processTarget(t, opts);
}

main();
