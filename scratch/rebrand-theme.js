const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const TARGET_DIRS = [path.join(ROOT, 'app'), path.join(ROOT, 'components')];

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      // Skip API routes so backend video-style presets aren't altered
      if (full.endsWith(path.join('app', 'api'))) continue;
      walk(full, files);
    } else if (/\.(tsx|ts|css)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

function rebrandContent(content) {
  let out = content;

  // 1. Replace hardcoded dark-navy / indigo / cyan / purple hexes
  const hexMap = [
    [/#060911/gi, '#050505'],
    [/#070a12/gi, '#050505'],
    [/#090d16/gi, '#050505'],
    [/#090d18/gi, '#0a0a0a'],
    [/#0a0f1d/gi, '#0a0a0a'],
    [/#0b0f19/gi, '#0a0a0a'],
    [/#0e1424/gi, '#111111'],
    [/#111827/gi, '#111111'],
    [/#1f2937/gi, '#27272a'],
    [/#1f293d/gi, '#27272a'],
    [/#6366f1/gi, '#d4af37'],
    [/#818cf8/gi, '#e5be45'],
    [/#4f46e5/gi, '#b88e23'],
    [/#06b6d4/gi, '#d4af37'],
    [/#a855f7/gi, '#71717a'],
  ];
  for (const [re, rep] of hexMap) {
    out = out.replace(re, rep);
  }

  // 2. Preserve gold gradients where via-purple-* was bridging indigo -> cyan
  out = out.replace(/via-purple-300/g, 'via-gold-200');
  out = out.replace(/via-purple-400/g, 'via-gold-300');
  out = out.replace(/via-purple-500/g, 'via-gold-400');
  out = out.replace(/via-purple-600/g, 'via-gold-500');

  // 3. Map slate/gray -> zinc (neutral grey without blue tint)
  out = out.replace(/\bslate-/g, 'zinc-');
  out = out.replace(/\bgray-/g, 'zinc-');

  // 4. Map primary & active/success accents -> gold-
  out = out.replace(/\b(indigo|cyan|amber|yellow|emerald|green)-/g, 'gold-');

  // 5. Map secondary & remaining chromatic colors -> zinc- (strictly Black, Gold & Grey)
  out = out.replace(/\b(purple|violet|blue|sky|teal|red|rose|pink|fuchsia|orange)-/g, 'zinc-');

  // 6. Fix contrast on solid gold backgrounds: text-white -> text-black when on solid bg-gold-400/500/600 or from-gold-500/600
  out = out.replace(
    /((?:bg-gold-(?:400|500|600)|from-gold-(?:400|500|600))[^"'\n`]*?)\btext-white\b/g,
    '$1text-black'
  );
  out = out.replace(
    /\btext-white\b([^"'\n`]*?(?:bg-gold-(?:400|500|600)|from-gold-(?:400|500|600)))/g,
    'text-black$1'
  );

  return out;
}

const files = TARGET_DIRS.flatMap((d) => walk(d));
let changed = 0;

for (const file of files) {
  const orig = fs.readFileSync(file, 'utf8');
  const next = rebrandContent(orig);
  if (next !== orig) {
    fs.writeFileSync(file, next, 'utf8');
    changed++;
    console.log('Updated:', path.relative(ROOT, file));
  }
}

console.log(`Done. Updated ${changed} of ${files.length} files.`);
