const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const TARGET_DIRS = [path.join(ROOT, 'app'), path.join(ROOT, 'components')];

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (full.endsWith(path.join('app', 'api'))) continue;
      walk(full, files);
    } else if (/\.(tsx|ts|css)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

const HEX_REPLACEMENTS = [
  // Deepest blacks / near-black navies -> Pure Black #050505
  [/#050811/gi, '#050505'],
  [/#060913/gi, '#050505'],
  [/#070b14/gi, '#050505'],
  [/#070b15/gi, '#050505'],
  [/#080c16/gi, '#050505'],
  [/#080d1a/gi, '#050505'],

  // Dark obsidian surfaces -> #0a0a0a
  [/#090e1a/gi, '#0a0a0a'],
  [/#0b101d/gi, '#0a0a0a'],
  [/#0b1221/gi, '#0a0a0a'],
  [/#0c111e/gi, '#0a0a0a'],
  [/#0c1221/gi, '#0a0a0a'],
  [/#0c1222/gi, '#0a0a0a'],

  // Elevated card / panel surfaces -> #111111 / #141414
  [/#0d1323/gi, '#111111'],
  [/#0d1424/gi, '#111111'],
  [/#0d1528/gi, '#111111'],
  [/#0e1526/gi, '#111111'],
  [/#0e1628/gi, '#111111'],
  [/#111c33/gi, '#141414'],
  [/#182342/gi, '#18181b'],

  // Dark blue/indigo/emerald SVG fills -> Neutral Black/Charcoal/Grey
  [/#082f49/gi, '#18181b'],
  [/#0e294b/gi, '#18181b'],
  [/#1e1b4b/gi, '#18181b'],
  [/#312e81/gi, '#27272a'],
  [/#4338ca/gi, '#3f3f46'],
  [/#064e3b/gi, '#18181b'],
  [/#065f46/gi, '#27272a'],
  [/#059669/gi, '#3f3f46'],

  // Slate text hexes -> Zinc grey hexes
  [/#94a3b8/gi, '#a1a1aa'],
  [/#cbd5e1/gi, '#d4d4d8'],
  [/#f8fafc/gi, '#f4f4f5'],

  // Workflow/UI cyan/blue/purple/green SVG accents -> Gold or Silver Grey
  [/#38bdf8/gi, '#d4af37'],
  [/#22d3ee/gi, '#e5be45'],
  [/#34d399/gi, '#a1a1aa'],
  [/#a5b4fc/gi, '#d4d4d8'],
  [/#c084fc/gi, '#a1a1aa'],
  [/#60a5fa/gi, '#a1a1aa'],
];

const files = TARGET_DIRS.flatMap((d) => walk(d));
let changed = 0;

for (const file of files) {
  const orig = fs.readFileSync(file, 'utf8');
  let next = orig;
  for (const [re, rep] of HEX_REPLACEMENTS) {
    next = next.replace(re, rep);
  }
  // Keep gold-950/900/800/700 card backgrounds neutral black/grey instead of tinted brown/gold
  next = next.replace(/\bbg-gold-950(\/\d+)?/g, 'bg-[#0a0a0a]');
  next = next.replace(/\bbg-gold-900(\/\d+)?/g, 'bg-zinc-900');
  next = next.replace(/\bbg-gold-800(\/\d+)?/g, 'bg-zinc-800');
  next = next.replace(/\bfrom-gold-950(\/\d+)?/g, 'from-[#0a0a0a]');
  next = next.replace(/\bfrom-gold-900(\/\d+)?/g, 'from-zinc-900');
  next = next.replace(/\bvia-gold-950(\/\d+)?/g, 'via-[#0a0a0a]');
  next = next.replace(/\bvia-gold-900(\/\d+)?/g, 'via-zinc-900');
  next = next.replace(/\bto-gold-950(\/\d+)?/g, 'to-[#050505]');
  next = next.replace(/\bto-gold-900(\/\d+)?/g, 'to-zinc-950');

  if (next !== orig) {
    fs.writeFileSync(file, next, 'utf8');
    changed++;
    console.log('Updated:', path.relative(ROOT, file));
  }
}

console.log(`Done. Updated ${changed} of ${files.length} files.`);
