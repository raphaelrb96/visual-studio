import http from 'node:http';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.PORT || 8080);
const SHARED_SECRET = process.env.WORKER_SHARED_SECRET || '';
const STARTED_AT = Date.now();
const SERVICE_NAME = process.env.K_SERVICE || 'render-worker';
const REVISION_NAME = process.env.K_REVISION || 'local';
let activeJobs = 0;
let cachedFfmpegVersion = 'unknown';

function logRenderEvent(action, status, extra = {}) {
  try {
    const jobId = extra.jobId ? ` jobId=${extra.jobId}` : '';
    const dur = extra.durationSec !== undefined ? ` em ${extra.durationSec}s` : '';
    const size = extra.sizeBytes !== undefined ? ` · ${Math.round(extra.sizeBytes / 1024)}KB` : '';
    const errPart = extra.error ? ` · ${String(extra.error).slice(0, 220)}` : '';
    const record = {
      severity: status === 'error' ? 'ERROR' : 'INFO',
      event: 'render_worker_job',
      worker: 'render-worker',
      service: SERVICE_NAME,
      revision: REVISION_NAME,
      action,
      status,
      activeJobs,
      message: `[render-worker · ${action}] ${status}${jobId}${dur}${size}${errPart}`,
      timestamp: new Date().toISOString(),
      ...extra,
    };
    console.log(JSON.stringify(record));
  } catch {
    // never crash worker on logging
  }
}

execFileAsync('ffmpeg', ['-version'], { timeout: 4000 })
  .then(({ stdout }) => {
    cachedFfmpegVersion = (stdout || '').split('\n')[0]?.trim() || 'ffmpeg';
  })
  .catch(() => {});

function isPrivateIp(ip) {
  const clean = String(ip || '').trim().toLowerCase();
  if (!clean) return true;
  if (clean.startsWith('::ffff:')) {
    const mapped = clean.slice(7);
    if (net.isIPv4(mapped)) return isPrivateIp(mapped);
    const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateIp(ipv4);
    }
  }
  if (net.isIPv4(clean)) {
    const p = clean.split('.').map(Number);
    if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    if (p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224) return true;
    if (p[0] === 100 && p[1] >= 64 && p[1] <= 127) return true;
    if (p[0] === 169 && p[1] === 254) return true;
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    return (
      clean === '::' ||
      clean === '::1' ||
      clean.startsWith('fe8') ||
      clean.startsWith('fe9') ||
      clean.startsWith('fea') ||
      clean.startsWith('feb') ||
      clean.startsWith('fc') ||
      clean.startsWith('fd') ||
      clean.startsWith('ff')
    );
  }
  return true;
}

function makeHttpError(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function assertSafePublicUrl(rawUrl, fieldName = 'url') {
  let parsed;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw makeHttpError(400, `URL inválida em ${fieldName}`);
  }
  if (parsed.username || parsed.password) {
    throw makeHttpError(400, `Credenciais não permitidas em ${fieldName}`);
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const allowLocal = process.env.ALLOW_LOCAL_SIGNED_URL === 'true' && (host === 'localhost' || host === '127.0.0.1');
  if (parsed.protocol !== 'https:' && !(allowLocal && parsed.protocol === 'http:')) {
    throw makeHttpError(400, `Protocolo não permitido em ${fieldName} (use HTTPS)`);
  }
  if (!allowLocal) {
    if (
      host === 'localhost' ||
      host === 'metadata.google.internal' ||
      host === '169.254.169.254' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      throw makeHttpError(400, `Host interno bloqueado em ${fieldName}`);
    }
    if (net.isIP(host)) {
      if (isPrivateIp(host)) throw makeHttpError(400, `IP privado bloqueado em ${fieldName}`);
      return parsed.toString();
    }
    const recs = await dns.lookup(host, { all: true }).catch(() => []);
    if (!recs || recs.length === 0) throw makeHttpError(400, `Host sem DNS em ${fieldName}`);
    for (const r of recs) {
      if (isPrivateIp(r.address)) throw makeHttpError(400, `IP privado bloqueado em ${fieldName}`);
    }
  }
  return parsed.toString();
}

async function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  let totalBytes = 0;
  let raw = '';
  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > maxBytes) {
      throw makeHttpError(413, 'Payload JSON excede o limite permitido.');
    }
    raw += chunk;
  }
  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw makeHttpError(400, 'JSON deve ser um objeto.');
    }
    return parsed;
  } catch (err) {
    if (err && err.statusCode) throw err;
    throw makeHttpError(400, 'JSON inválido no corpo da requisição.');
  }
}

function checkWorkerAuth(req, res) {
  if (!SHARED_SECRET) {
    if (process.env.ALLOW_INSECURE_DEV_AUTH === 'true') return true;
    res.writeHead(503);
    res.end(JSON.stringify({ error: 'WORKER_SHARED_SECRET not configured' }));
    return false;
  }
  const provided = String(req.headers['x-worker-secret'] || '');
  const a = crypto.createHash('sha256').update(provided).digest();
  const b = crypto.createHash('sha256').update(SHARED_SECRET).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    res.writeHead(401);
    res.end(JSON.stringify({ error: 'Unauthorized' }));
    return false;
  }
  return true;
}

async function sendTelemetry(callbackUrl, payload) {
  if (!callbackUrl) return;
  try {
    const safeUrl = await assertSafePublicUrl(callbackUrl, 'telemetryCallbackUrl');
    await fetch(safeUrl, {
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

  activeJobs += 1;
  logRenderEvent('render_async', 'started', { jobId: jobId || null, aspectRatio, size });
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
    const durationSec = Number(((Date.now() - t0) / 1000).toFixed(2));
    logRenderEvent('render_async', 'completed', {
      jobId: jobId || null,
      aspectRatio,
      sizeBytes: stat.size,
      durationSec,
    });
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
    logRenderEvent('render_async', 'error', {
      jobId: jobId || null,
      aspectRatio,
      durationSec: Number(((Date.now() - t0) / 1000).toFixed(2)),
      error: err?.message || 'falha desconhecida',
    });
    await sendTelemetry(telemetryCallbackUrl, {
      uid,
      brandId,
      jobToken,
      status: 'failed',
      progress: 0,
      currentStep: `Erro no render-worker: ${err?.message || 'falha desconhecida'}`,
    });
  } finally {
    activeJobs = Math.max(0, activeJobs - 1);
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  try {

  if (req.method === 'GET' && req.url === '/health') {
    const mem = process.memoryUsage();
    res.writeHead(200);
    res.end(
      JSON.stringify({
        ok: true,
        worker: 'render-worker',
        type: 'cpu-only',
        runtime: process.version,
        rssMb: Math.round(mem.rss / 1024 / 1024),
        heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
        heapTotalMb: Math.round(mem.heapTotal / 1024 / 1024),
        osFreeMemMb: Math.round(os.freemem() / 1024 / 1024),
        osTotalMemMb: Math.round(os.totalmem() / 1024 / 1024),
        cpuCount: os.cpus().length,
        loadAvg: os.loadavg().map((n) => Number(n.toFixed(2))),
        uptimeSec: Math.round((Date.now() - STARTED_AT) / 1000),
        activeJobs,
        service: process.env.K_SERVICE || 'render-worker',
        revision: process.env.K_REVISION || 'local',
        ffmpegVersion: cachedFfmpegVersion,
        checkedAt: new Date().toISOString(),
      })
    );
    return;
  }

  if (req.method === 'POST' && req.url === '/render/sync') {
    if (!checkWorkerAuth(req, res)) return;
    const payload = await readJsonBody(req);
    const {
      jobId = `job_${Date.now()}`,
      aspectRatio = '9:16',
      narrationAudioUrl = '',
      durationSec = 10,
      uploadSignedUrl = '',
      thumbUploadSignedUrl = '',
    } = payload;

    const safeAudioUrl = narrationAudioUrl ? await assertSafePublicUrl(narrationAudioUrl, 'narrationAudioUrl') : '';
    const safeVideoPut = uploadSignedUrl ? await assertSafePublicUrl(uploadSignedUrl, 'uploadSignedUrl') : '';
    const safeThumbPut = thumbUploadSignedUrl ? await assertSafePublicUrl(thumbUploadSignedUrl, 'thumbUploadSignedUrl') : '';

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), `vt-sync-${jobId}-`));
    const outMp4 = path.join(tmpDir, 'final.mp4');
    const outThumb = path.join(tmpDir, 'thumb.jpg');
    const audioPath = path.join(tmpDir, 'narration.audio');
    const size = aspectRatio === '16:9' ? '1280x720' : aspectRatio === '1:1' ? '1080x1080' : '720x1280';

    const syncT0 = Date.now();
    activeJobs += 1;
    logRenderEvent('render_sync', 'started', {
      jobId,
      aspectRatio,
      size,
      hasAudioUrl: Boolean(safeAudioUrl),
      hasSignedUpload: Boolean(safeVideoPut),
    });
    try {
      let hasAudio = false;
      if (safeAudioUrl) {
        const audioRes = await fetch(safeAudioUrl, { signal: AbortSignal.timeout(30_000) });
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

      if (safeVideoPut) {
        const putRes = await fetch(safeVideoPut, {
          method: 'PUT',
          headers: { 'Content-Type': 'video/mp4' },
          body: mp4Buf,
          signal: AbortSignal.timeout(60_000),
        });
        if (!putRes.ok) {
          throw new Error(`Falha ao enviar MP4 via Signed URL: HTTP ${putRes.status}`);
        }
        if (safeThumbPut) {
          await fetch(safeThumbPut, {
            method: 'PUT',
            headers: { 'Content-Type': 'image/jpeg' },
            body: thumbBuf,
            signal: AbortSignal.timeout(30_000),
          }).catch(() => {});
        }
        logRenderEvent('render_sync', 'completed', {
          jobId,
          hasAudio,
          sizeBytes: mp4Buf.byteLength,
          uploadedDirect: true,
          durationSec: Number(((Date.now() - syncT0) / 1000).toFixed(2)),
        });
        res.writeHead(200);
        res.end(
          JSON.stringify({
            ok: true,
            worker: 'render-worker',
            jobId,
            hasAudio,
            sizeBytes: mp4Buf.byteLength,
            uploadedDirect: true,
          })
        );
        return;
      }

      logRenderEvent('render_sync', 'completed', {
        jobId,
        hasAudio,
        sizeBytes: mp4Buf.byteLength,
        uploadedDirect: false,
        durationSec: Number(((Date.now() - syncT0) / 1000).toFixed(2)),
      });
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
      logRenderEvent('render_sync', 'error', {
        jobId,
        durationSec: Number(((Date.now() - syncT0) / 1000).toFixed(2)),
        error: err?.message || 'Erro ao renderizar MP4.',
      });
      res.writeHead(500);
      res.end(JSON.stringify({ ok: false, error: err?.message || 'Erro ao renderizar MP4.' }));
    } finally {
      activeJobs = Math.max(0, activeJobs - 1);
      await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
    return;
  }

  if (req.method === 'POST' && req.url === '/render') {
    if (!checkWorkerAuth(req, res)) return;
    const payload = await readJsonBody(req);
    if (payload.telemetryCallbackUrl) {
      await assertSafePublicUrl(payload.telemetryCallbackUrl, 'telemetryCallbackUrl');
    }

    logRenderEvent('render_async', 'accepted', {
      jobId: payload.jobId || null,
      aspectRatio: payload.aspectRatio || '9:16',
    });

    // Executa pipeline em background e responde 202 imediatamente
    runRenderPipeline(payload).catch((err) =>
      logRenderEvent('render_async', 'error', { jobId: payload.jobId || null, error: err?.message || String(err) })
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
  } catch (err) {
    const code = Number(err?.statusCode) || 500;
    if (req.url !== '/health' && code >= 400) {
      logRenderEvent('http_request', 'error', {
        method: req.method,
        path: req.url,
        statusCode: code,
        error: err?.message || 'Internal worker error',
      });
    }
    if (!res.headersSent) {
      res.writeHead(code);
    }
    res.end(JSON.stringify({ ok: false, error: err?.message || 'Internal worker error' }));
  }
});

server.listen(PORT, () => {
  logRenderEvent('startup', 'ready', { port: PORT, ffmpegVersion: cachedFfmpegVersion });
});
