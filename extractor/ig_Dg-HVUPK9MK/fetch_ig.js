const fs = require('fs');
const { execFileSync } = require('child_process');
const path = require('path');

const dir = __dirname;
const embedHtml = path.join(dir, 'embed.html');

execFileSync('curl.exe', [
  '-sL',
  '-A',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  'https://www.instagram.com/reel/Dg-HVUPK9MK/embed/',
  '-o',
  embedHtml,
]);

const html = fs.readFileSync(embedHtml, 'utf8');
const unescaped = html.replace(/\\u0026/g, '&').replace(/\\\//g, '/');
const mp4Matches = unescaped.match(/https:\/\/[^"'\s<>]+\.mp4[^"'\s<>]*/g) || [];
console.log('HTML_LEN:', html.length, 'MP4_COUNT:', mp4Matches.length);
if (mp4Matches.length > 0) {
  const best = mp4Matches.find((u) => u.includes('video')) || mp4Matches[0];
  console.log('FOUND_MP4:', best);
  const outMp4 = path.join(dir, 'source.mp4');
  execFileSync('curl.exe', ['-sL', best, '-o', outMp4]);
  console.log('DOWNLOADED_BYTES:', fs.statSync(outMp4).size);
} else {
  const titleM = unescaped.match(/<title[^>]*>([^<]+)<\/title>/i);
  console.log('TITLE:', titleM ? titleM[1] : 'N/A');
}
