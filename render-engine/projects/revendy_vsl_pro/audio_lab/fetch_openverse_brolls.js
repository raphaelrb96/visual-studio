const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const OUT = path.resolve(__dirname, '..', 'render_hyperframes', 'assets', 'brolls');
fs.mkdirSync(OUT, { recursive: true });

const QUERIES = [
  { id: 'b01_phone_home', q: 'smartphone hand' },
  { id: 'b02_traffic', q: 'city traffic jam' },
  { id: 'b03_warehouse', q: 'warehouse shelves boxes' },
  { id: 'b04_packing', q: 'cardboard box shipping' },
  { id: 'b05_delivery', q: 'delivery courier motorcycle' },
  { id: 'b06_ecommerce', q: 'laptop desk workspace' },
  { id: 'b07_social', q: 'mobile phone screen' },
  { id: 'b08_gadgets', q: 'bluetooth speaker headphones' },
  { id: 'b09_gaming', q: 'gaming setup neon' },
  { id: 'b10_work_home', q: 'home office laptop' },
  { id: 'b11_money_growth', q: 'financial chart graph' },
  { id: 'b12_team_leader', q: 'business team meeting' },
  { id: 'b13_network', q: 'network technology abstract' },
  { id: 'b14_handshake', q: 'business handshake' },
  { id: 'b15_celebration', q: 'happy person smartphone' },
  { id: 'b16_paper_tex', q: 'paper texture vintage' },
  { id: 'b17_city_brasil', q: 'Sao Paulo skyline' },
  { id: 'b18_support', q: 'headset laptop office' },
];

async function searchWikimedia(q) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1080&format=json`;
  const res = await fetch(url, { headers: { 'User-Agent': 'MotionStudioBot/1.0 (https://github.com/motion-studio)' } });
  if (!res.ok) return [];
  const data = await res.json();
  const pages = Object.values((data.query && data.query.pages) || {});
  return pages
    .map(p => (p.imageinfo && p.imageinfo[0]) || null)
    .filter(ii => ii && /^image\/(jpeg|png|webp)/.test(ii.mime || '') && (ii.width || 0) >= 600)
    .map(ii => ({ url: ii.thumburl || ii.url, title: ii.url }));
}

async function searchOpenverse(q) {
  try {
    const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=6`;
    const res = await fetch(url, { headers: { 'User-Agent': 'MotionStudioBot/1.0' } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results || []).filter(r => r.url).map(r => ({ url: r.url, title: r.title, license: r.license }));
  } catch { return []; }
}

async function fetchOne({ id, q }) {
  const target = path.join(OUT, `${id}.jpg`);
  const candidates = [
    ...(await searchOpenverse(q)).slice(0, 3),
    ...(await searchWikimedia(q)).slice(0, 4),
  ];
  for (const c of candidates) {
    try {
      execFileSync('curl.exe', ['-sL', '--max-time', '12', '-A', 'MotionStudioBot/1.0 (Mozilla/5.0)', c.url, '-o', target + '.raw'], { stdio: 'ignore' });
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', target + '.raw', '-vf', 'scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280', '-q:v', '4', '-frames:v', '1', target], { stdio: 'ignore' });
      fs.unlinkSync(target + '.raw');
      if (fs.existsSync(target) && fs.statSync(target).size > 8000) {
        return { id, ok: true, url: c.url };
      }
    } catch (_) {
      if (fs.existsSync(target + '.raw')) fs.unlinkSync(target + '.raw');
    }
  }
  return { id, ok: false };
}

(async () => {
  const results = [];
  for (let i = 0; i < QUERIES.length; i += 3) {
    const batch = await Promise.all(QUERIES.slice(i, i + 3).map(fetchOne));
    results.push(...batch);
  }
  const okCount = results.filter(r => r.ok).length;
  fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify({ total: results.length, ok: okCount, results }, null, 2));
  console.log(`Public B-rolls fetched: ${okCount}/${results.length}`);
  results.forEach(r => console.log(`  ${r.ok ? 'OK' : 'FAIL'} ${r.id}`));
})();
