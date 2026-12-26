/**
 * Baixa assets 3D reais (Blender GLB/GLTF + HDRI 1K + Texturas PBR fotográficas CC0/MIT)
 * para `public/3d/cyber-city/` (carregamento local instantâneo sem dependência externa).
 */
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(process.cwd(), 'public', '3d', 'cyber-city');
const UA = 'VideoTurbo3D/2.0 (https://videoturbo.local)';

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

async function downloadFile(url, destPath) {
  ensureDir(path.dirname(destPath));
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 256) {
    console.log('  [CACHE]', path.relative(OUT_DIR, destPath));
    return;
  }
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ao baixar ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  console.log('  [OK]   ', path.relative(OUT_DIR, destPath), `(${Math.round(buf.length / 1024)} KB)`);
}

async function downloadPolyHavenTexture(id) {
  const meta = await fetch(`https://api.polyhaven.com/files/${id}`, {
    headers: { 'User-Agent': UA },
  }).then((r) => r.json());

  const dir = path.join(OUT_DIR, 'textures', id);
  const channels = [
    { key: 'Diffuse', file: 'diff.jpg' },
    { key: 'nor_gl', file: 'nor.jpg' },
    { key: 'arm', file: 'arm.jpg' },
  ];
  for (const ch of channels) {
    const url = meta?.[ch.key]?.['1k']?.jpg?.url;
    if (url) {
      await downloadFile(url, path.join(dir, ch.file));
    }
  }
}

async function downloadPolyHavenGltfModel(id) {
  const meta = await fetch(`https://api.polyhaven.com/files/${id}`, {
    headers: { 'User-Agent': UA },
  }).then((r) => r.json());

  const entry = meta?.gltf?.['1k']?.gltf;
  if (!entry || !entry.url) {
    throw new Error(`Modelo Poly Haven ${id} não possui pacote gltf 1k`);
  }
  const baseDir = path.join(OUT_DIR, 'props', id);
  const mainFilename = path.basename(new URL(entry.url).pathname);
  await downloadFile(entry.url, path.join(baseDir, mainFilename));

  const includes = entry.include || {};
  for (const [relPath, info] of Object.entries(includes)) {
    if (info && info.url) {
      await downloadFile(info.url, path.join(baseDir, relPath));
    }
  }
}

async function main() {
  console.log('=== Baixando Assets 3D Reais (Blender GLB/GLTF + HDRI + PBR CC0/MIT) ===');
  ensureDir(OUT_DIR);

  // 1. Modelos Blender esculpidos & rigged (Three.js MIT)
  await downloadFile(
    'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Xbot.glb',
    path.join(OUT_DIR, 'models', 'Xbot.glb')
  );
  await downloadFile(
    'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
    path.join(OUT_DIR, 'models', 'RobotExpressive.glb')
  );
  await downloadFile(
    'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/PrimaryIonDrive.glb',
    path.join(OUT_DIR, 'models', 'PrimaryIonDrive.glb')
  );
  await downloadFile(
    'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/gears.glb',
    path.join(OUT_DIR, 'models', 'gears.glb')
  );

  // 2. HDRI noturno industrial real 1K (Poly Haven CC0)
  const hdriMeta = await fetch('https://api.polyhaven.com/files/modern_buildings_night', {
    headers: { 'User-Agent': UA },
  }).then((r) => r.json());
  const hdriUrl = hdriMeta?.hdri?.['1k']?.hdr?.url;
  if (hdriUrl) {
    await downloadFile(hdriUrl, path.join(OUT_DIR, 'hdri', 'modern_buildings_night_1k.hdr'));
  }

  // 3. Texturas PBR fotográficas 1K (Poly Haven CC0)
  await downloadPolyHavenTexture('asphalt_04');
  await downloadPolyHavenTexture('concrete_panels');
  await downloadPolyHavenTexture('box_profile_metal_sheet');

  // 4. Modelos industriais fotogramétricos Blender 1K (Poly Haven CC0)
  await downloadPolyHavenGltfModel('street_lamp_01');
  await downloadPolyHavenGltfModel('concrete_road_barrier');
  await downloadPolyHavenGltfModel('portable_generator');
  await downloadPolyHavenGltfModel('modular_industrial_pipes_01');
  await downloadPolyHavenGltfModel('flood_lights');

  console.log('=== Todos os assets 3D baixados com sucesso em public/3d/cyber-city/ ===');
}

main().catch((err) => {
  console.error('ERRO ao baixar assets 3D:', err);
  process.exit(1);
});
