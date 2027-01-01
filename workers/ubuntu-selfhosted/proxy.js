#!/usr/bin/env node
/**
 * Video Turbo — Gateway Unificado Autenticado (Ubuntu Server Bare-Metal · v2)
 *
 * Responsabilidades:
 * 1. Escuta em 127.0.0.1:8080 (exposto com HTTPS fixo via Tailscale Funnel).
 * 2. Protege TODAS as rotas privadas com Authorization: Bearer ou x-worker-secret (timing-safe).
 * 3. Roteia os 3 workers locais do Dell em um único domínio permanente:
 *    - /v1/*     -> Ollama (127.0.0.1:11434) · LLM Texto & Código (qwen3:8b, qwen2.5-coder:7b)
 *    - /render/* -> vturbo-render (127.0.0.1:8081) · Playwright Chromium + GSAP + FFmpeg (-14 LUFS)
 *    - /media/*  -> vturbo-media  (127.0.0.1:8082) · Imagens, TTS offline, Transcrição e Vídeo 2.5D
 * 4. Injeta x-worker-secret internamente ao encaminhar para :8081 e :8082 após autenticar o cliente.
 * 5. Proteção de RAM (15 GiB): antes de tarefas pesadas de difusão (/media/image/generate ou
 *    /media/video/generate), descarrega modelos residentes no Ollama (keep_alive: 0) para
 *    garantir ~13 GiB livres sem swap nem OOM.
 */

const http = require('node:http');
const os = require('node:os');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { execSync } = require('node:child_process');

const PORT = Number(process.env.VTURBO_PROXY_PORT || 8080);
const HOST = process.env.VTURBO_PROXY_HOST || '127.0.0.1';
const OLLAMA_HOST = (process.env.OLLAMA_INTERNAL_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
const RENDER_HOST = (process.env.RENDER_INTERNAL_URL || 'http://127.0.0.1:8081').replace(/\/$/, '');
const MEDIA_HOST = (process.env.MEDIA_INTERNAL_URL || 'http://127.0.0.1:8082').replace(/\/$/, '');
const SHARED_SECRET = String(process.env.WORKER_SHARED_SECRET || '').trim();
const DEFAULT_NUM_CTX = Number(process.env.OLLAMA_DEFAULT_NUM_CTX || 8192);
const DEFAULT_KEEP_ALIVE = process.env.OLLAMA_KEEP_ALIVE || '45m';

function log(level, event, extra = {}) {
  console.log(
    JSON.stringify({
      severity: level,
      worker: 'ubuntu-selfhosted-proxy',
      event,
      ts: new Date().toISOString(),
      ...extra,
    })
  );
}

function timingSafeMatch(provided, expected) {
  if (!expected) return true;
  const a = Buffer.from(String(provided || ''), 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isAuthorized(req) {
  if (!SHARED_SECRET) return true;
  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const xSecret = String(req.headers['x-worker-secret'] || '').trim();
  return timingSafeMatch(bearer, SHARED_SECRET) || timingSafeMatch(xSecret, SHARED_SECRET);
}

function readCpuTemperatureC() {
  try {
    const zones = fs.readdirSync('/sys/class/thermal').filter((f) => f.startsWith('thermal_zone'));
    let maxC = null;
    for (const z of zones) {
      const raw = fs.readFileSync(`/sys/class/thermal/${z}/temp`, 'utf8').trim();
      const val = Number(raw) / 1000;
      if (Number.isFinite(val) && val > 10 && val < 120) {
        maxC = maxC === null ? val : Math.max(maxC, val);
      }
    }
    return maxC !== null ? Number(maxC.toFixed(1)) : null;
  } catch {
    return null;
  }
}

function readNvidiaGpuSummary() {
  try {
    const out = execSync(
      'nvidia-smi --query-gpu=name,memory.used,memory.total,temperature.gpu,utilization.gpu --format=csv,noheader,nounits',
      { encoding: 'utf8', timeout: 2000 }
    ).trim();
    const line = out.split(/\r?\n/)[0] || '';
    const parts = line.split(',').map((s) => s.trim());
    if (parts.length >= 5) {
      return {
        name: parts[0],
        vramUsedMb: Number(parts[1]) || 0,
        vramTotalMb: Number(parts[2]) || 0,
        tempC: Number(parts[3]) || null,
        utilPct: Number(parts[4]) || 0,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function readDiskRootSummary() {
  try {
    const out = execSync('df -BG --output=size,used,avail,pcent / | tail -n 1', {
      encoding: 'utf8',
      timeout: 2000,
    }).trim();
    const parts = out.split(/\s+/);
    return {
      totalGb: Number(String(parts[0] || '').replace('G', '')) || null,
      usedGb: Number(String(parts[1] || '').replace('G', '')) || null,
      availGb: Number(String(parts[2] || '').replace('G', '')) || null,
      usedPercent: parts[3] || null,
    };
  } catch {
    return null;
  }
}

async function fetchJsonSafe(url, timeoutMs = 4000) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Libera RAM de modelos carregados no Ollama antes de disparar geração de imagem/vídeo
 * no vturbo-media, prevenindo swap pesado ou OOM em máquinas de 16 GB.
 */
async function unloadOllamaModelsForMedia() {
  try {
    const ps = await fetchJsonSafe(`${OLLAMA_HOST}/api/ps`, 2500);
    const loaded = Array.isArray(ps?.models) ? ps.models : [];
    if (loaded.length === 0) return;
    await Promise.all(
      loaded.map((m) =>
        fetch(`${OLLAMA_HOST}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: m.name, keep_alive: 0 }),
          signal: AbortSignal.timeout(5000),
        }).catch(() => {})
      )
    );
    log('INFO', 'ollama_unloaded_for_media', { models: loaded.map((m) => m.name) });
  } catch {
    // non-fatal
  }
}

function readBodyBuffer(req, maxBytes = 32 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res, status, obj) {
  const payload = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

async function handleProxyForward(
  req,
  res,
  targetBaseUrl,
  targetPath,
  opts = { injectOllamaOptions: false, forwardSecret: false, unloadOllamaFirst: false }
) {
  const startedAt = Date.now();
  try {
    if (opts.unloadOllamaFirst) {
      await unloadOllamaModelsForMedia();
    }

    const isBodyMethod = !['GET', 'HEAD'].includes(String(req.method || 'GET').toUpperCase());
    let bodyBuf = isBodyMethod ? await readBodyBuffer(req) : null;
    let modelRequested = null;

    if (opts.injectOllamaOptions && bodyBuf && bodyBuf.length > 0) {
      try {
        const parsed = JSON.parse(bodyBuf.toString('utf8'));
        modelRequested = parsed.model || null;
        if (parsed && typeof parsed === 'object') {
          if (!parsed.options || typeof parsed.options !== 'object') {
            parsed.options = {};
          }
          if (!parsed.options.num_ctx) {
            parsed.options.num_ctx = DEFAULT_NUM_CTX;
          }
          if (!parsed.keep_alive) {
            parsed.keep_alive = DEFAULT_KEEP_ALIVE;
          }
          if (parsed.response_format && parsed.think === undefined) {
            parsed.think = false;
            if (!parsed.reasoning_effort) {
              parsed.reasoning_effort = 'none';
            }
            if (
              /qwen3/i.test(String(parsed.model || '')) &&
              Array.isArray(parsed.messages) &&
              parsed.messages.length > 0
            ) {
              const lastMsg = parsed.messages[parsed.messages.length - 1];
              if (
                lastMsg &&
                lastMsg.role === 'user' &&
                typeof lastMsg.content === 'string' &&
                !lastMsg.content.includes('/no_think')
              ) {
                lastMsg.content = `${lastMsg.content}\n/no_think`;
              }
            }
          }
          bodyBuf = Buffer.from(JSON.stringify(parsed), 'utf8');
        }
      } catch {
        // mantém payload original se não for JSON
      }
    }

    const upstreamUrl = `${targetBaseUrl}${targetPath}`;
    const fwdHeaders = {
      'Content-Type': req.headers['content-type'] || 'application/json',
    };
    if (req.headers['x-vt-job-context']) {
      fwdHeaders['x-vt-job-context'] = String(req.headers['x-vt-job-context']);
    }
    if (opts.forwardSecret && SHARED_SECRET) {
      fwdHeaders['x-worker-secret'] = SHARED_SECRET;
      fwdHeaders.authorization = `Bearer ${SHARED_SECRET}`;
    }

    const upstream = await fetch(upstreamUrl, {
      method: req.method || 'POST',
      headers: fwdHeaders,
      ...(bodyBuf ? { body: bodyBuf } : {}),
      signal: AbortSignal.timeout(900_000), // 15 min para render/difusão longa
    });

    const respBuf = Buffer.from(await upstream.arrayBuffer());
    const elapsedMs = Date.now() - startedAt;

    log(upstream.ok ? 'INFO' : 'WARNING', 'proxy_request', {
      method: req.method,
      upstream: targetBaseUrl,
      path: targetPath,
      model: modelRequested,
      status: upstream.status,
      elapsedMs,
      responseBytes: respBuf.length,
    });

    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
      'Content-Length': respBuf.length,
      'x-vturbo-worker': 'ubuntu-selfhosted',
      'x-vturbo-elapsed-ms': String(elapsedMs),
    });
    res.end(respBuf);
  } catch (err) {
    const elapsedMs = Date.now() - startedAt;
    const message = err instanceof Error ? err.message : String(err);
    log('ERROR', 'proxy_error', { upstream: targetBaseUrl, path: targetPath, elapsedMs, message });
    sendJson(res, 502, {
      ok: false,
      error: 'Upstream local indisponível',
      detail: message,
    });
  }
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  // 1. Health Check público unificado (LLM + Render + Mídia)
  if (pathname === '/health' && req.method === 'GET') {
    const [tags, ps, renderHealth, mediaHealth] = await Promise.all([
      fetchJsonSafe(`${OLLAMA_HOST}/api/tags`, 3000),
      fetchJsonSafe(`${OLLAMA_HOST}/api/ps`, 3000),
      fetchJsonSafe(`${RENDER_HOST}/health`, 2500),
      fetchJsonSafe(`${MEDIA_HOST}/health`, 2500),
    ]);
    const totalMemGb = Number((os.totalmem() / 1024 ** 3).toFixed(2));
    const freeMemGb = Number((os.freemem() / 1024 ** 3).toFixed(2));
    return sendJson(res, tags ? 200 : 503, {
      ok: Boolean(tags),
      service: 'vturbo-ubuntu-selfhosted',
      hostname: os.hostname(),
      uptimeSec: Math.round(os.uptime()),
      ram: { totalGb: totalMemGb, freeGb: freeMemGb, usedGb: Number((totalMemGb - freeMemGb).toFixed(2)) },
      cpuTempC: readCpuTemperatureC(),
      gpu: readNvidiaGpuSummary(),
      installedModels: Array.isArray(tags?.models) ? tags.models.map((m) => m.name) : [],
      loadedModels: Array.isArray(ps?.models) ? ps.models.map((m) => m.name) : [],
      services: {
        llm: { ok: Boolean(tags) },
        render: { ok: Boolean(renderHealth?.ok || renderHealth?.status === 'ok'), detail: renderHealth || null },
        media: { ok: Boolean(mediaHealth?.ok), detail: mediaHealth || null },
      },
    });
  }

  // Health Checks públicos específicos para /render/health e /media/health
  if (pathname === '/render/health' && req.method === 'GET') {
    return handleProxyForward(req, res, RENDER_HOST, '/health', {
      injectOllamaOptions: false,
      forwardSecret: false,
      unloadOllamaFirst: false,
    });
  }
  if (pathname === '/media/health' && req.method === 'GET') {
    return handleProxyForward(req, res, MEDIA_HOST, '/health', {
      injectOllamaOptions: false,
      forwardSecret: false,
      unloadOllamaFirst: false,
    });
  }

  // 2. Autenticação obrigatória para todas as rotas privadas
  if (!isAuthorized(req)) {
    log('WARNING', 'auth_rejected', { path: pathname, ip: req.socket.remoteAddress });
    return sendJson(res, 401, { error: 'Unauthorized: Bearer token ou x-worker-secret inválido.' });
  }

  // 3. Métricas detalhadas para o painel /admin/cloud e /admin/cache do Visual Studio
  if (pathname === '/metrics' && req.method === 'GET') {
    const [tags, ps, renderHealth, mediaHealth] = await Promise.all([
      fetchJsonSafe(`${OLLAMA_HOST}/api/tags`, 3000),
      fetchJsonSafe(`${OLLAMA_HOST}/api/ps`, 3000),
      fetchJsonSafe(`${RENDER_HOST}/health`, 2500),
      fetchJsonSafe(`${MEDIA_HOST}/health`, 2500),
    ]);
    const totalMemGb = Number((os.totalmem() / 1024 ** 3).toFixed(2));
    const freeMemGb = Number((os.freemem() / 1024 ** 3).toFixed(2));
    return sendJson(res, 200, {
      ok: true,
      service: 'vturbo-ubuntu-selfhosted',
      hostname: os.hostname(),
      platform: `${os.type()} ${os.release()} (${os.arch()})`,
      cpuModel: os.cpus()?.[0]?.model || 'Intel CPU',
      cpuCores: os.cpus()?.length || 0,
      loadAvg: os.loadavg().map((n) => Number(n.toFixed(2))),
      cpuTempC: readCpuTemperatureC(),
      gpu: readNvidiaGpuSummary(),
      ram: {
        totalGb: totalMemGb,
        usedGb: Number((totalMemGb - freeMemGb).toFixed(2)),
        freeGb: freeMemGb,
      },
      disk: readDiskRootSummary(),
      uptimeSec: Math.round(os.uptime()),
      ollama: {
        reachable: Boolean(tags),
        installedModels: Array.isArray(tags?.models)
          ? tags.models.map((m) => ({ name: m.name, sizeGb: Number(((m.size || 0) / 1024 ** 3).toFixed(2)) }))
          : [],
        loadedModels: Array.isArray(ps?.models)
          ? ps.models.map((m) => ({ name: m.name, sizeGb: Number(((m.size || 0) / 1024 ** 3).toFixed(2)) }))
          : [],
      },
      renderWorker: {
        reachable: Boolean(renderHealth?.ok || renderHealth?.status === 'ok'),
        detail: renderHealth || null,
      },
      mediaWorker: {
        reachable: Boolean(mediaHealth?.ok),
        detail: mediaHealth || null,
      },
    });
  }

  // 4. Ponte OpenAI-Compatível -> Ollama local (:11434)
  if (pathname.startsWith('/v1/')) {
    const injectOpts = pathname === '/v1/chat/completions' || pathname === '/v1/completions';
    return handleProxyForward(req, res, OLLAMA_HOST, `${pathname}${urlObj.search}`, {
      injectOllamaOptions: injectOpts,
      forwardSecret: false,
      unloadOllamaFirst: false,
    });
  }

  // 5. Ponte Render Worker local (/render/* -> porta 8081)
  if (pathname.startsWith('/render/')) {
    const stripped = pathname.replace(/^\/render/, '') || '/';
    return handleProxyForward(req, res, RENDER_HOST, `${stripped}${urlObj.search}`, {
      injectOllamaOptions: false,
      forwardSecret: true,
      unloadOllamaFirst: false,
    });
  }

  // 6. Ponte Media Worker local (/media/* -> porta 8082)
  if (pathname.startsWith('/media/')) {
    const stripped = pathname.replace(/^\/media/, '') || '/';
    const isHeavyDiffusion =
      req.method === 'POST' && (stripped === '/image/generate' || stripped === '/video/generate');
    return handleProxyForward(req, res, MEDIA_HOST, `${stripped}${urlObj.search}`, {
      injectOllamaOptions: false,
      forwardSecret: true,
      unloadOllamaFirst: isHeavyDiffusion,
    });
  }

  return sendJson(res, 404, { error: `Rota não encontrada: ${pathname}` });
});

server.listen(PORT, HOST, () => {
  log('INFO', 'proxy_started', {
    listen: `http://${HOST}:${PORT}`,
    ollamaUpstream: OLLAMA_HOST,
    renderUpstream: RENDER_HOST,
    mediaUpstream: MEDIA_HOST,
    authEnabled: Boolean(SHARED_SECRET),
    defaultNumCtx: DEFAULT_NUM_CTX,
  });
});
