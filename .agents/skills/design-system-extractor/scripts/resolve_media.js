#!/usr/bin/env node
/**
 * resolve_media.js
 * Resolves Pinterest (pin.it / pinterest.com), direct MP4, HLS (.m3u8), or local videos,
 * downloads the highest-quality video+audio stream via curl + ffmpeg, and probes metadata.
 *
 * Usage:
 *   node resolve_media.js --out "./references" "https://pin.it/..." "https://..."
 */
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

function slugify(str) {
  return (str || 'video')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'video';
}

function getCurlBin() {
  return process.platform === 'win32' ? 'curl.exe' : 'curl';
}

function resolveUrl(rawUrl) {
  const curl = getCurlBin();
  if (/\.(mp4|mov|webm|mkv)(\?.*)?$/i.test(rawUrl)) {
    return { title: path.basename(rawUrl.split('?')[0], path.extname(rawUrl.split('?')[0])), finalUrl: rawUrl, mp4: rawUrl, m3u8: null };
  }
  if (/\.m3u8(\?.*)?$/i.test(rawUrl)) {
    return { title: 'hls_stream', finalUrl: rawUrl, mp4: null, m3u8: rawUrl };
  }

  // Fetch HTML following redirects (works for pin.it, pinterest.com, and generic video pages)
  const tmpHtml = path.join(require('os').tmpdir(), `dse_page_${Date.now()}_${Math.random().toString(36).slice(2)}.html`);
  try {
    const finalUrl = execFileSync(
      curl,
      [
        '-sL',
        '-A',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        '-H',
        'Accept-Language: en-US,en;q=0.9',
        '-w',
        '%{url_effective}',
        '-o',
        tmpHtml,
        rawUrl,
      ],
      { encoding: 'utf8', timeout: 30000 }
    ).trim();

    const html = fs.readFileSync(tmpHtml, 'utf8');
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = titleMatch ? titleMatch[1].split('|')[0].trim() : 'reference_video';

    const cleanHtml = html.replace(/\\u002F/g, '/').replace(/\\\//g, '/');
    const mp4s = [...new Set(cleanHtml.match(/https:\/\/[^"'\s<>\\]+\.mp4(?:\?[^"'\s<>\\]*)?/gi) || [])];
    const m3u8s = [...new Set(cleanHtml.match(/https:\/\/[^"'\s<>\\]+\.m3u8(?:\?[^"'\s<>\\]*)?/gi) || [])];

    const preferredM3u8 = m3u8s.find((u) => u.includes('pinimg.com')) || m3u8s[0] || null;
    const preferredMp4 = mp4s.find((u) => u.includes('720w') || u.includes('1080')) || mp4s[0] || null;

    return { title, finalUrl, mp4: preferredMp4, m3u8: preferredM3u8 };
  } finally {
    try {
      fs.unlinkSync(tmpHtml);
    } catch {}
  }
}

function downloadStream(resolved, outVideoPath) {
  const curl = getCurlBin();
  if (resolved.m3u8) {
    // HLS usually carries highest resolution + audio track
    const r1 = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', resolved.m3u8, '-c', 'copy', '-bsf:a', 'aac_adtstoasc', outVideoPath], {
      encoding: 'utf8',
    });
    if (r1.status === 0 && fs.existsSync(outVideoPath) && fs.statSync(outVideoPath).size > 1000) {
      return 'hls';
    }
    const r2 = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', resolved.m3u8, '-c', 'copy', outVideoPath], {
      encoding: 'utf8',
    });
    if (r2.status === 0 && fs.existsSync(outVideoPath) && fs.statSync(outVideoPath).size > 1000) {
      return 'hls_plain';
    }
  }
  if (resolved.mp4) {
    execFileSync(curl, ['-sL', '-o', outVideoPath, resolved.mp4], { timeout: 60000 });
    return 'mp4';
  }
  throw new Error(`No downloadable MP4 or M3U8 video stream found at ${resolved.finalUrl}`);
}

function main() {
  const args = process.argv.slice(2);
  let outRoot = path.resolve('./references');
  const inputs = [];

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out' && args[i + 1]) {
      outRoot = path.resolve(args[++i]);
    } else {
      inputs.push(args[i]);
    }
  }

  if (inputs.length === 0) {
    console.error('Usage: node resolve_media.js [--out ./references] <url_or_local_file> ...');
    process.exit(1);
  }

  fs.mkdirSync(outRoot, { recursive: true });
  const results = [];

  inputs.forEach((inp, idx) => {
    const n = idx + 1;
    console.log(`\n[${n}/${inputs.length}] Processing: ${inp}`);
    if (fs.existsSync(inp) && fs.statSync(inp).isFile()) {
      const slug = `ref_${n}_${slugify(path.basename(inp, path.extname(inp)))}`;
      const dir = path.join(outRoot, slug);
      fs.mkdirSync(dir, { recursive: true });
      const dest = path.join(dir, 'video.mp4');
      fs.copyFileSync(inp, dest);
      const probe = execFileSync('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', dest], { encoding: 'utf8' });
      fs.writeFileSync(path.join(dir, 'metadata.json'), probe);
      fs.writeFileSync(path.join(dir, 'source.json'), JSON.stringify({ input: inp, type: 'local' }, null, 2));
      console.log(`  Copied local file -> ${dir}`);
      results.push({ slug, dir });
      return;
    }

    const resolved = resolveUrl(inp);
    const slug = `ref_${n}_${slugify(resolved.title)}`;
    const dir = path.join(outRoot, slug);
    fs.mkdirSync(dir, { recursive: true });
    const outVideo = path.join(dir, 'video.mp4');
    const mode = downloadStream(resolved, outVideo);
    const probe = execFileSync('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', outVideo], { encoding: 'utf8' });
    fs.writeFileSync(path.join(dir, 'metadata.json'), probe);
    fs.writeFileSync(path.join(dir, 'source.json'), JSON.stringify({ input: inp, ...resolved, download_mode: mode }, null, 2));

    const meta = JSON.parse(probe);
    const v = meta.streams.find((s) => s.codec_type === 'video');
    const a = meta.streams.find((s) => s.codec_type === 'audio');
    console.log(`  Saved (${mode}) -> ${dir}`);
    console.log(`  Specs: ${v?.width}x${v?.height} @ ${v?.r_frame_rate} fps, ${v?.nb_frames} frames, audio=${Boolean(a)}`);
    results.push({ slug, dir });
  });

  console.log('\nResolved directories:');
  results.forEach((r) => console.log(`  ${r.dir}`));
}

main();
