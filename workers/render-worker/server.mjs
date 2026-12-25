import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 8080);
const SHARED_SECRET = process.env.WORKER_SHARED_SECRET || '';

async function sendTelemetry(callbackUrl, payload) {
  if (!callbackUrl) return;
  try {
    await fetch(callbackUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    console.warn('[render-worker] telemetry callback failed:', err?.message || err);
  }
}

async function runRenderPipeline(payload) {
  const {
    uid,
    brandId,
    jobId,
    jobToken,
    title = 'VideoTurbo',
    aspectRatio = '9:16',
    telemetryCallbackUrl,
  } = payload;

  const t0 = Date.now();
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), `vt-render-${jobId || 'job'}-`));
  const outMp4 = path.join(tmpDir, 'final.mp4');
  const outThumb = path.join(tmpDir, 'thumb.jpg');
  const size = aspectRatio === '16:9' ? '1280x720' : aspectRatio === '1:1' ? '1080x1080' : '720x1280';

  try {
    await sendTelemetry(telemetryCallbackUrl, {
      uid,
      brandId,
      jobToken,
      status: 'rendering',
      progress: 75,
      currentStep: `Passo 8 · Renderizando blocos (${size} @ 30fps)`,
    });

    // Gera vídeo determinístico base com FFmpeg (pronto para receber frames Playwright/HyperFrames)
    await execFileAsync('ffmpeg', [
      '-y',
      '-f', 'lavfi',
      '-i', `color=c=#050505:s=${size}:d=4:r=30`,
      '-f', 'lavfi',
      '-i', 'anullsrc=r=44100:cl=stereo',
      '-shortest',
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '128k',
      outMp4,
    ]);

    await execFileAsync('ffmpeg', [
      '-y',
      '-i', outMp4,
      '-vframes', '1',
      outThumb,
    ]);

    const stat = await fs.stat(outMp4);
    await sendTelemetry(telemetryCallbackUrl, {
      uid,
      brandId,
      jobToken,
      status: 'mixing',
      progress: 92,
      currentStep: `Passo 11 · Mixagem concluída (${Math.round(stat.size / 1024)} KB) · ${title}`,
      durationMs: Date.now() - t0,
    });
  } catch (err) {
    await sendTelemetry(telemetryCallbackUrl, {
      uid,
      brandId,
      jobToken,
      status: 'failed',
      progress: 0,
      currentStep: `Erro no render-worker: ${err?.message || 'falha desconhecida'}`,
    });
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200);
    res.end(
      JSON.stringify({
        ok: true,
        worker: 'render-worker',
        type: 'cpu-only',
        runtime: process.version,
        rssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
        checkedAt: new Date().toISOString(),
      })
    );
    return;
  }

  if (req.method === 'POST' && req.url === '/render/sync') {
    if (SHARED_SECRET && req.headers['x-worker-secret'] !== SHARED_SECRET) {
      res.writeHead(401);
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const payload = JSON.parse(raw || '{}');
    const {
      jobId = `job_${Date.now()}`,
      aspectRatio = '9:16',
      narrationAudioUrl = '',
      durationSec = 10,
    } = payload;

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), `vt-sync-${jobId}-`));
    const outMp4 = path.join(tmpDir, 'final.mp4');
    const outThumb = path.join(tmpDir, 'thumb.jpg');
    const audioPath = path.join(tmpDir, 'narration.audio');
    const size = aspectRatio === '16:9' ? '1280x720' : aspectRatio === '1:1' ? '1080x1080' : '720x1280';

    try {
      let hasAudio = false;
      if (narrationAudioUrl && /^https?:\/\//i.test(narrationAudioUrl)) {
        const audioRes = await fetch(narrationAudioUrl);
        if (audioRes.ok) {
          const buf = Buffer.from(await audioRes.arrayBuffer());
          await fs.writeFile(audioPath, buf);
          hasAudio = buf.byteLength > 256;
        }
      }

      if (hasAudio) {
        await execFileAsync('ffmpeg', [
          '-y',
          '-f', 'lavfi',
          '-i', `color=c=#09090b:s=${size}:r=30`,
          '-i', audioPath,
          '-shortest',
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-pix_fmt', 'yuv420p',
          '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
          '-c:a', 'aac',
          '-b:a', '160k',
          '-movflags', '+faststart',
          outMp4,
        ]);
      } else {
        const dur = Math.max(3, Math.min(180, Number(durationSec) || 10));
        await execFileAsync('ffmpeg', [
          '-y',
          '-f', 'lavfi',
          '-i', `color=c=#09090b:s=${size}:d=${dur}:r=30`,
          '-f', 'lavfi',
          '-i', 'anullsrc=r=44100:cl=stereo',
          '-shortest',
          '-c:v', 'libx264',
          '-preset', 'veryfast',
          '-pix_fmt', 'yuv420p',
          '-c:a', 'aac',
          '-b:a', '128k',
          '-movflags', '+faststart',
          outMp4,
        ]);
      }

      await execFileAsync('ffmpeg', ['-y', '-i', outMp4, '-vframes', '1', outThumb]);

      const [mp4Buf, thumbBuf] = await Promise.all([fs.readFile(outMp4), fs.readFile(outThumb)]);
      res.writeHead(200);
      res.end(
        JSON.stringify({
          ok: true,
          worker: 'render-worker',
          jobId,
          hasAudio,
          sizeBytes: mp4Buf.byteLength,
          videoDataUrl: `data:video/mp4;base64,${mp4Buf.toString('base64')}`,
          thumbDataUrl: `data:image/jpeg;base64,${thumbBuf.toString('base64')}`,
        })
      );
    } catch (err) {
      res.writeHead(500);
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Erro ao renderizar MP4.' }));
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
    return;
  }

  if (req.method === 'POST' && req.url === '/render') {
    if (SHARED_SECRET && req.headers['x-worker-secret'] !== SHARED_SECRET) {
      res.writeHead(401);
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const payload = JSON.parse(raw || '{}');

    // Executa pipeline em background e responde 202 imediatamente
    runRenderPipeline(payload).catch((err) =>
      console.error('[render-worker] pipeline error:', err)
    );

    res.writeHead(202);
    res.end(
      JSON.stringify({
        accepted: true,
        worker: 'render-worker',
        jobId: payload.jobId || null,
        stage: 'rendering',
      })
    );
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log(`[render-worker] listening on :${PORT}`);
});
