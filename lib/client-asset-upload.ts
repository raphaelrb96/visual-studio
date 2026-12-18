'use client';

/**
 * Visual Studio v8.0 — Etapa 19: Upload Direto de Logomarca Oficial + Extração de Paleta + Upload 3D (.GLB/.VRM/.HDR)
 */
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/app/lib/firebase';

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/**
 * Extrai até 3 cores dominantes de uma imagem/logo (PNG/JPG/WebP/SVG) usando Canvas local (0 API key).
 */
export async function extractDominantPaletteFromFile(file: File): Promise<string[]> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return [];
  const objUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objUrl;
    });

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    // Quantiza cores em buckets de 24 passos e pontua por frequência + saturação
    const buckets = new Map<string, { r: number; g: number; b: number; weight: number }>();
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 140) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      // Ignora branco puro e preto puro para achar as cores reais da marca
      if (lum > 0.94 || lum < 0.06) continue;

      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const sat = max === 0 ? 0 : (max - min) / max;

      const qr = Math.round(r / 24) * 24;
      const qg = Math.round(g / 24) * 24;
      const qb = Math.round(b / 24) * 24;
      const key = `${qr},${qg},${qb}`;
      const w = 1 + sat * 2.5;
      const prev = buckets.get(key);
      if (prev) {
        prev.r += r * w;
        prev.g += g * w;
        prev.b += b * w;
        prev.weight += w;
      } else {
        buckets.set(key, { r: r * w, g: g * w, b: b * w, weight: w });
      }
    }

    const sorted = Array.from(buckets.values())
      .sort((a, b) => b.weight - a.weight)
      .map((entry) => ({
        r: entry.r / entry.weight,
        g: entry.g / entry.weight,
        b: entry.b / entry.weight,
      }));

    // Seleciona até 3 cores suficientemente distintas entre si
    const picked: Array<{ r: number; g: number; b: number }> = [];
    for (const c of sorted) {
      const tooClose = picked.some(
        (p) => Math.hypot(p.r - c.r, p.g - c.g, p.b - c.b) < 58
      );
      if (!tooClose) picked.push(c);
      if (picked.length >= 3) break;
    }

    return picked.map((c) => rgbToHex(c.r, c.g, c.b));
  } catch {
    return [];
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

/**
 * Faz upload direto da Logomarca Oficial para Firebase Storage e extrai a paleta dominante automaticamente.
 */
export async function uploadBrandLogoFile(
  uid: string,
  brandId: string,
  file: File
): Promise<{ downloadUrl: string; extractedColors: string[] }> {
  const maxBytes = 10 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('A logomarca deve ter no máximo 10 MB.');
  }
  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
  const safePath = `users/${uid}/brands/${brandId}/logo_${Date.now()}.${ext || 'png'}`;

  const [extractedColors, snap] = await Promise.all([
    extractDominantPaletteFromFile(file),
    uploadBytes(ref(storage, safePath), file, {
      contentType: file.type || 'image/png',
    }),
  ]);
  const downloadUrl = await getDownloadURL(snap.ref);
  return { downloadUrl, extractedColors };
}

const ALLOWED_3D_EXTS = new Set(['glb', 'gltf', 'vrm', 'hdr', 'png', 'jpg', 'jpeg', 'webp', 'mp4']);

/**
 * Faz upload privado de modelo 3D (.glb, .gltf, .vrm), ambiente (.hdr, .jpg, .mp4) ou recorte (.png)
 * direto para o Firebase Storage da conta do usuário.
 */
export async function uploadStudio3DAssetFile(
  uid: string,
  folder: 'objects' | 'characters' | 'worlds',
  file: File
): Promise<{ downloadUrl: string; storagePath: string; ext: string }> {
  const maxBytes = 45 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error('Arquivo muito grande (limite: 45 MB).');
  }
  const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!ALLOWED_3D_EXTS.has(ext)) {
    throw new Error(`Formato .${ext} não suportado. Use .glb, .vrm, .hdr, .png, .jpg ou .mp4.`);
  }
  const safeBase = file.name
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]/g, '-')
    .slice(0, 42);
  const storagePath = `users/${uid}/studio-3d/${folder}/${Date.now()}_${safeBase || 'asset'}.${ext}`;

  const snap = await uploadBytes(ref(storage, storagePath), file, {
    contentType: file.type || 'application/octet-stream',
  });
  const downloadUrl = await getDownloadURL(snap.ref);
  return { downloadUrl, storagePath, ext };
}
