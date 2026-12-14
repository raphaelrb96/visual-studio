// Recorta bordas transparentes: node trim.js  (usa ffmpeg para ler alpha e calcular bbox)
const { execFileSync } = require('child_process');
const path = require('path');
const dir = path.resolve(__dirname, '..', 'render_hyperframes', 'assets');
const items = { hero: 'hero_alpha.png', top: 'top_alpha.png', side: 'side_alpha.png', sensor: 'sensor_alpha.png',
  part_battery: 'part_battery.png', part_shell: 'part_shell.png', part_wheel: 'part_wheel.png', part_pcb: 'part_pcb.png', part_bottom: 'part_bottom.png' };
for (const [name, file] of Object.entries(items)) {
  const src = path.join(dir, file);
  const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', src]).toString().trim().split(',').map(Number);
  const [W, H] = probe;
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', src, '-vf', 'alphaextract,format=gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 });
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (raw[y * W + x] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const pad = 4; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-vf', `crop=${w}:${h}:${x0}:${y0}`, path.join(dir, name + '_t.png')]);
  console.log(name, `${W}x${H} -> ${w}x${h} (aspect ${(w / h).toFixed(2)})`);
}
