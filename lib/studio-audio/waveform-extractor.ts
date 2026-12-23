/**
 * WaveformExtractor (v13.0) — Extração e Cache de Picos de Onda Sonora (0..1)
 * Produz arrays leves para renderização 60fps em <canvas> dentro da SuperVideoTimeline.
 */

const waveformCache = new Map<string, number[]>();

export function extractPeaksFromAudioBuffer(
  buffer: AudioBuffer,
  samplesPerSecond = 24
): number[] {
  const duration = Math.max(0.1, buffer.duration);
  const totalBuckets = Math.max(16, Math.min(2400, Math.round(duration * samplesPerSecond)));
  const channelData = buffer.getChannelData(0);
  const blockSize = Math.max(1, Math.floor(channelData.length / totalBuckets));
  const peaks: number[] = new Array(totalBuckets);

  let maxPeak = 0.001;
  for (let i = 0; i < totalBuckets; i++) {
    const start = i * blockSize;
    const end = Math.min(channelData.length, start + blockSize);
    let peak = 0;
    // Amostragem com passo adaptativo para manter extração sub-10ms mesmo em áudios longos
    const step = Math.max(1, Math.floor((end - start) / 64));
    for (let j = start; j < end; j += step) {
      const abs = Math.abs(channelData[j]);
      if (abs > peak) peak = abs;
    }
    peaks[i] = peak;
    if (peak > maxPeak) maxPeak = peak;
  }

  for (let i = 0; i < totalBuckets; i++) {
    peaks[i] = Number((peaks[i] / maxPeak).toFixed(3));
  }
  return peaks;
}

export function getCachedWaveform(url: string): number[] | null {
  return waveformCache.get(url) ?? null;
}

export function setCachedWaveform(url: string, peaks: number[]): void {
  waveformCache.set(url, peaks);
}

/**
 * Gera uma waveform determinística de fallback enquanto o áudio real ainda está carregando.
 */
export function buildPlaceholderWaveform(seedKey: string, count = 48): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    hash = Math.imul(hash ^ (i + 13), 16777619);
    const norm = ((hash >>> 0) % 1000) / 1000;
    out.push(Number((0.18 + norm * 0.72).toFixed(3)));
  }
  return out;
}
