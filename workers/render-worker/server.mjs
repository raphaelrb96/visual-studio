import http from 'node:http';

const PORT = Number(process.env.PORT || 8080);
const SHARED_SECRET = process.env.WORKER_SHARED_SECRET || '';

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

  if (req.method === 'POST' && req.url === '/render') {
    if (SHARED_SECRET && req.headers['x-worker-secret'] !== SHARED_SECRET) {
      res.writeHead(401);
      res.end(JSON.stringify({ error: 'Unauthorized' }));
      return;
    }
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const payload = JSON.parse(raw || '{}');
    // Passos 8 → 11: Compilação HyperFrames / Playwright + FFmpeg (-14 LUFS) + Upload Storage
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
