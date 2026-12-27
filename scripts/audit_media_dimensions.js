#!/usr/bin/env node
/**
 * Varredura Global de Dimensões, Aspect Ratio, Tipo Visual e Filtro Anti-Thumbnail
 * em todo o acervo de artefatos no Cloud Firestore:
 * - `global_media_assets` (se existir)
 * - `users/{uid}/brands/{brandId}/assets` (collectionGroup `assets`)
 *
 * Para cada imagem/vídeo, lê o cabeçalho binário real (PNG, JPEG, WebP, GIF) via Range HTTP
 * para gravar `width`, `height`, `aspectRatio`, `orientation`, `mediaType`, `isThumbnail` e `reusableForSlots`.
 * Bloqueia automaticamente thumbnails (<320px ou `_thumb`) e imagens corrompidas salvas como ambiente/personagem/objeto.
 */
const fs = require('fs');
const path = require('path');
const admin = require('firebase-admin');

const ROOT = path.resolve(__dirname, '..');
const envPath = path.join(ROOT, '.env.local');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (!m) continue;
    let val = m[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = val;
  }
}

if (!admin.apps.length) {
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
    ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
    : undefined;
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && privateKey) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey,
      }),
    });
  } else {
    admin.initializeApp();
  }
}

const adminDb = admin.firestore();

function parseImageDimensions(buf) {
  if (!buf || buf.length < 24) return null;
  // PNG
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  // GIF
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  // WebP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X' && buf.length >= 30) {
      const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { width: w, height: h };
    }
    if (chunk === 'VP8 ' && buf.length >= 30) {
      const w = buf.readUInt16LE(26) & 0x3fff;
      const h = buf.readUInt16LE(28) & 0x3fff;
      return { width: w, height: h };
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      const bits = buf.readUInt32LE(21);
      const w = (bits & 0x3fff) + 1;
      const h = ((bits >> 14) & 0x3fff) + 1;
      return { width: w, height: h };
    }
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 8 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buf[offset + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return {
          height: buf.readUInt16BE(offset + 5),
          width: buf.readUInt16BE(offset + 7),
        };
      }
      const segLen = buf.readUInt16BE(offset + 2);
      if (segLen < 2) break;
      offset += 2 + segLen;
    }
  }
  return null;
}

function classifyAspect(width, height) {
  if (!width || !height) return { aspectRatio: '9:16', orientation: 'portrait' };
  const r = width / height;
  if (r <= 0.65) return { aspectRatio: '9:16', orientation: 'portrait' };
  if (r <= 0.78) return { aspectRatio: '3:4', orientation: 'portrait' };
  if (r <= 0.9) return { aspectRatio: '4:5', orientation: 'portrait' };
  if (r <= 1.15) return { aspectRatio: '1:1', orientation: 'square' };
  if (r <= 1.5) return { aspectRatio: '4:3', orientation: 'landscape' };
  return { aspectRatio: '16:9', orientation: 'landscape' };
}

async function probeImageUrl(url) {
  try {
    const res = await fetch(url, {
      headers: { Range: 'bytes=0-65535' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return parseImageDimensions(Buffer.from(arr));
  } catch {
    return null;
  }
}

async function auditDocs(docs, label) {
  let scanned = 0;
  let updated = 0;
  let thumbnailsBlocked = 0;
  let corruptedProcBlocked = 0;

  for (const docSnap of docs) {
    scanned++;
    const data = docSnap.data() || {};
    const url = String(data.mediaUrl || data.url || '').trim();
    const name = String(data.name || docSnap.id).trim();
    const rawKind = String(data.kind || data.category || '').toLowerCase();
    const isProcKind = ['environment', 'character', 'object'].includes(rawKind);
    const hasProcSpec = data.format === 'procedural_code' || Boolean(data.proceduralSpec);
    const isVideo = rawKind === 'video' || /\.(mp4|webm|mov)(\?|$)/i.test(url);
    const isAudio = rawKind === 'audio' || rawKind === 'bgm' || rawKind === 'sfx' || /\.(mp3|wav|ogg|m4a)(\?|$)/i.test(url);
    if (isAudio) continue;

    // 1. Ativo procedural corrompido (ambiente/personagem/objeto salvo como imagem .webp sem proceduralSpec)
    if (isProcKind && !hasProcSpec && url) {
      await docSnap.ref.set(
        {
          reusable: false,
          reusableForSlots: false,
          corruptedLegacyProceduralImage: true,
          mediaAuditedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      corruptedProcBlocked++;
      updated++;
      continue;
    }

    // 2. Ativo procedural válido (código 2D/2.5D)
    if (hasProcSpec) {
      const dims = rawKind === 'environment' ? { width: 1080, height: 1920 } : { width: 1024, height: 1024 };
      const { aspectRatio, orientation } = classifyAspect(dims.width, dims.height);
      await docSnap.ref.set(
        {
          mediaType: rawKind,
          width: dims.width,
          height: dims.height,
          aspectRatio,
          orientation,
          isThumbnail: false,
          reusableForSlots: true,
          mediaAuditedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      updated++;
      continue;
    }

    if (!url || !url.startsWith('http')) continue;

    let width = Number(data.width || 0);
    let height = Number(data.height || 0);
    if ((!width || !height) && !isVideo) {
      const probed = await probeImageUrl(url);
      if (probed) {
        width = probed.width;
        height = probed.height;
      }
    }
    if (isVideo && (!width || !height)) {
      width = 1080;
      height = 1920;
    }

    const looksLikeThumb =
      /thumb|thumbnail|preview_small|_thumb/i.test(name) ||
      /thumb|thumbnail|_thumb/i.test(url) ||
      (width > 0 && height > 0 && Math.min(width, height) < 320);

    const { aspectRatio, orientation } = classifyAspect(width, height);
    await docSnap.ref.set(
      {
        mediaType: isVideo ? 'video' : 'image',
        ...(width > 0 && height > 0 ? { width, height } : {}),
        aspectRatio,
        orientation,
        isThumbnail: looksLikeThumb,
        reusableForSlots: !looksLikeThumb,
        ...(looksLikeThumb ? { reusable: false } : {}),
        mediaAuditedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    if (looksLikeThumb) thumbnailsBlocked++;
    updated++;
  }

  console.log(
    `[${label}] Escaneados: ${scanned} | Atualizados: ${updated} | Thumbnails bloqueadas: ${thumbnailsBlocked} | Procedurais corrompidos bloqueados: ${corruptedProcBlocked}`
  );
  return { scanned, updated, thumbnailsBlocked, corruptedProcBlocked };
}

async function main() {
  console.log('Iniciando varredura global de dimensões, aspectRatio e filtro anti-thumbnail...');
  const [brandAssetsSnap, globalMediaSnap] = await Promise.all([
    adminDb.collectionGroup('assets').get().catch(() => ({ docs: [] })),
    adminDb.collection('global_media_assets').get().catch(() => ({ docs: [] })),
  ]);

  const r1 = await auditDocs(brandAssetsSnap.docs, 'brands/*/assets');
  const r2 = await auditDocs(globalMediaSnap.docs, 'global_media_assets');

  console.log('\n✅ Varredura de mídia concluída:', {
    totalScanned: r1.scanned + r2.scanned,
    totalUpdated: r1.updated + r2.updated,
    thumbnailsBlocked: r1.thumbnailsBlocked + r2.thumbnailsBlocked,
    corruptedProcBlocked: r1.corruptedProcBlocked + r2.corruptedProcBlocked,
  });
}

main().catch((err) => {
  console.error('❌ Erro na varredura de mídia:', err);
  process.exit(1);
});
