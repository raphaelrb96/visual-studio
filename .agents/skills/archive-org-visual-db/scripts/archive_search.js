#!/usr/bin/env node
/**
 * archive_search.js
 * Queries archive.org Advanced Search & Metadata APIs for visual/video references.
 *
 * Usage:
 *   node archive_search.js --q "glitch" --collection ANALOG_RECYCLING_VJ_LOOPS --rows 8
 *   node archive_search.js --info <identifier>
 */
function parseArgs(argv) {
  const out = {};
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

async function inspectItem(id) {
  const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const meta = data.metadata || {};
  const files = (data.files || []).filter((f) => /\.(mp4|mov|webm|ogv|gif)$/i.test(f.name || ''));
  const mp4s = files
    .filter((f) => /\.mp4$/i.test(f.name))
    .map((f) => ({
      name: f.name,
      size_mb: f.size ? Number((Number(f.size) / 1048576).toFixed(2)) : null,
      width: f.width || null,
      height: f.height || null,
      length: f.length || null,
      url: `https://archive.org/download/${id}/${encodeURIComponent(f.name)}`,
    }));

  console.log(
    JSON.stringify(
      {
        identifier: id,
        title: meta.title,
        year: meta.year || meta.date || null,
        license: meta.licenseurl || meta.rights || 'check item page',
        collections: meta.collection || [],
        thumbnail: `https://archive.org/services/img/${id}`,
        details_url: `https://archive.org/details/${id}`,
        mp4_files: mp4s,
      },
      null,
      2
    )
  );
}

async function searchArchive(args) {
  const parts = [`mediatype:(${args.mediatype || 'movies'})`];
  if (args.collection) parts.push(`collection:(${args.collection})`);
  if (args.q) parts.push(`(${args.q})`);
  if (args.publicdomain) parts.push(`licenseurl:*publicdomain*`);

  const params = new URLSearchParams();
  params.set('q', parts.join(' AND '));
  ['identifier', 'title', 'year', 'downloads', 'licenseurl', 'collection'].forEach((f) => params.append('fl[]', f));
  params.append('sort[]', args.sort || 'downloads desc');
  params.set('rows', String(args.rows || 10));
  params.set('page', String(args.page || 1));
  params.set('output', 'json');

  const url = `https://archive.org/advancedsearch.php?${params.toString()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const docs = (data.response?.docs || []).map((d) => ({
    identifier: d.identifier,
    title: d.title,
    year: d.year || null,
    downloads: d.downloads || 0,
    license: d.licenseurl || null,
    thumbnail: `https://archive.org/services/img/${d.identifier}`,
    details_url: `https://archive.org/details/${d.identifier}`,
  }));

  console.log(JSON.stringify({ total_found: data.response?.numFound || 0, results: docs }, null, 2));
}

(async () => {
  try {
    const args = parseArgs(process.argv.slice(2));
    if (args.info) await inspectItem(args.info);
    else await searchArchive(args);
  } catch (err) {
    console.error('Archive.org error:', err.message);
    process.exit(1);
  }
})();
