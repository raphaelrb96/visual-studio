#!/usr/bin/env node
/**
 * register_style.js
 * Adds or updates a Style Pack entry in styles/registry.json with Category, Subcategory,
 * Video Type, and extensible extra attributes.
 */
const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const out = { extra: {} };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k.startsWith('--')) {
      const key = k.slice(2);
      const val = argv[i + 1];
      if (val !== undefined && !val.startsWith('--')) {
        out[key] = val;
        i++;
      } else {
        out[key] = true;
      }
    }
  }
  return out;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const registryPath = path.resolve(args.registry || './styles/registry.json');

  if (!args.id || !args.name || !args.category || !args.subcategory) {
    console.error('Required: --id <slug> --name "<Name>" --category "<Cat>" --subcategory "<Subcat>"');
    process.exit(1);
  }

  let registry = { version: '2.0', updated_at: new Date().toISOString(), taxonomy: { categories: [] }, styles: [] };
  if (fs.existsSync(registryPath)) {
    registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  }

  let extraAttrs = {};
  if (typeof args.extra === 'string') {
    extraAttrs = JSON.parse(args.extra);
  }

  const entry = {
    id: args.id,
    name: args.name,
    category: args.category,
    subcategory: args.subcategory,
    video_type: args['video-type'] || 'Short-Form Vertical (9:16)',
    description: args.description || '',
    path: `styles/${args.id}`,
    reference_dir: args['reference-dir'] || null,
    preview_video: args['preview-video'] || null,
    preview_sheet: args['preview-sheet'] || null,
    attributes: {
      fps: Number(args.fps || 30),
      aspect_ratio: args.aspect || '9:16',
      energy_level: args.energy || 'medium',
      recommended_engines: (args.engines || 'hyperframes,remotion,ffmpeg').split(',').map((s) => s.trim()).filter(Boolean),
      ...extraAttrs,
    },
    tags: (args.tags || '').split(',').map((s) => s.trim()).filter(Boolean),
    updated_at: new Date().toISOString(),
  };

  const idx = registry.styles.findIndex((s) => s.id === entry.id);
  if (idx >= 0) {
    registry.styles[idx] = { ...registry.styles[idx], ...entry };
  } else {
    registry.styles.push(entry);
  }

  // Rebuild taxonomy index automatically
  const catMap = new Map();
  for (const s of registry.styles) {
    if (!catMap.has(s.category)) catMap.set(s.category, new Set());
    catMap.get(s.category).add(s.subcategory);
  }
  registry.taxonomy = {
    categories: Array.from(catMap.entries()).map(([name, subs]) => ({
      name,
      subcategories: Array.from(subs),
    })),
  };
  registry.updated_at = new Date().toISOString();

  fs.mkdirSync(path.dirname(registryPath), { recursive: true });
  fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2));
  console.log(`Registered style "${entry.id}" under ${entry.category} > ${entry.subcategory}`);
}

main();
