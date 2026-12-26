import crypto from 'node:crypto';
import dns from 'node:dns';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface EdgeTtsWordBoundary {
  part: string;
  start: number;
  end: number;
}

export interface EdgeTtsResilientOptions {
  text: string;
  voice?: string;
  lang?: string;
  rate?: string;
  pitch?: string;
  volume?: string;
  outputFormat?: string;
  outputPath?: string;
  saveSubtitles?: boolean;
  handshakeTimeoutMs?: number;
  synthesisTimeoutMs?: number;
  jobContext?: Record<string, unknown>;
}

export interface EdgeTtsResilientResult {
  audioBuffer: Buffer;
  subtitles: EdgeTtsWordBoundary[];
  endpointUsed: string;
  voiceUsed: string;
  latencyMs: number;
  fallbackUsed: boolean;
}

interface DrmExports {
  TRUSTED_CLIENT_TOKEN: string;
  SEC_MS_GEC_VERSION_V2: string;
  CHROMIUM_FULL_VERSION: string;
  generateSecMsGecToken_V2: (unixSeconds?: number) => string;
}

const FALLBACK_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];
const DNS_CACHE_TTL_MS = 5 * 60 * 1000;
const _dnsCache = new Map<string, { ips: string[]; expiresAt: number }>();

const LIVE_EDGE_PTBR_VOICES = new Set([
  'pt-BR-AntonioNeural',
  'pt-BR-FranciscaNeural',
  'pt-BR-ThalitaMultilingualNeural',
]);

export function normalizeEdgePtBrVoice(requestedVoice?: string): string {
  const raw = String(requestedVoice || '').trim();
  const match = raw.match(/(pt-BR-[A-Za-z]+Neural)/);
  if (match && LIVE_EDGE_PTBR_VOICES.has(match[1])) {
    return match[1];
  }
  if (/francisca|thalita|giovanna|brenda|yara|leila|leticia|manuela|elza|femin/i.test(raw)) {
    return 'pt-BR-FranciscaNeural';
  }
  return 'pt-BR-AntonioNeural';
}

export function sanitizeEdgeTtsText(rawText: string): string {
  return (
    String(rawText || '')
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .replace(/[<>&]/g, (ch) => (ch === '&' ? ' e ' : ' '))
      .replace(/[\uD800-\uDFFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim() || 'Narração do vídeo.'
  );
}

function escapeXml(unsafe: string): string {
  return unsafe.replace(/[<>&"']/g, (c) => {
    switch (c) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case '"':
        return '&quot;';
      case "'":
        return '&apos;';
      default:
        return c;
    }
  });
}

function logEdgeEvent(
  status: 'started' | 'completed' | 'fallback' | 'error',
  extra: Record<string, unknown>,
  jobContext?: Record<string, unknown>
): void {
  try {
    const record = {
      severity: status === 'error' ? 'ERROR' : status === 'fallback' ? 'WARNING' : 'INFO',
      event: 'edge_tts_synthesis',
      worker: 'nextjs-server',
      status,
      ...(jobContext?.jobId ? { jobId: jobContext.jobId } : {}),
      ...(jobContext?.brandId ? { brandId: jobContext.brandId } : {}),
      ...(jobContext?.stage ? { stage: jobContext.stage } : {}),
      ...extra,
      timestamp: new Date().toISOString(),
    };
    console.log(JSON.stringify(record));
  } catch {
    // never fail synthesis on log formatting
  }
}

function loadDrm(): DrmExports {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('node-edge-tts/dist/drm') as DrmExports;
}

function loadWebSocketCtor(): new (url: string, opts: Record<string, unknown>) => {
  readyState: number;
  send: (data: string) => void;
  close: () => void;
  terminate: () => void;
  once: (ev: string, fn: (...args: unknown[]) => void) => void;
  on: (ev: string, fn: (...args: unknown[]) => void) => void;
  off: (ev: string, fn: (...args: unknown[]) => void) => void;
} {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('ws') as unknown as {
    default?: unknown;
    WebSocket?: unknown;
  };
  const ctor = (mod.WebSocket || mod.default || mod) as new (
    url: string,
    opts: Record<string, unknown>
  ) => {
    readyState: number;
    send: (data: string) => void;
    close: () => void;
    terminate: () => void;
    once: (ev: string, fn: (...args: unknown[]) => void) => void;
    on: (ev: string, fn: (...args: unknown[]) => void) => void;
    off: (ev: string, fn: (...args: unknown[]) => void) => void;
  };
  return ctor;
}

async function resolveHostWithFallback(hostname: string, osTimeoutMs = 2000): Promise<string[]> {
  const cached = _dnsCache.get(hostname);
  if (cached && cached.expiresAt > Date.now() && cached.ips.length > 0) {
    return cached.ips;
  }

  // Tentativa 1: DNS do sistema operacional com limite curto (evita pendurar 10-11s em ISP lento)
  try {
    const osIps = await Promise.race<string[]>([
      dns.promises.resolve4(hostname),
      new Promise<string[]>((_, reject) =>
        setTimeout(() => reject(new Error('os_dns_timeout')), osTimeoutMs)
      ),
    ]);
    if (osIps.length > 0) {
      _dnsCache.set(hostname, { ips: osIps, expiresAt: Date.now() + DNS_CACHE_TTL_MS });
      return osIps;
    }
  } catch {
    // cai imediatamente para DNS público
  }

  // Tentativa 2: DNS público (8.8.8.8 / 1.1.1.1) — resolve api.msedgeservices.com em <150ms
  const resolver = new dns.promises.Resolver();
  resolver.setServers(FALLBACK_DNS_SERVERS);
  const publicIps = await Promise.race<string[]>([
    resolver.resolve4(hostname),
    new Promise<string[]>((_, reject) =>
      setTimeout(() => reject(new Error('public_dns_timeout')), 3500)
    ),
  ]);
  if (publicIps.length > 0) {
    _dnsCache.set(hostname, { ips: publicIps, expiresAt: Date.now() + DNS_CACHE_TTL_MS });
  }
  return publicIps;
}

function buildPinnedLookup(targetHost: string, ip: string) {
  return (
    hostname: string,
    opts: dns.LookupOptions | ((err: NodeJS.ErrnoException | null, address: string, family: number) => void),
    cb?: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void
  ) => {
    const callback = typeof opts === 'function' ? opts : cb!;
    const options = typeof opts === 'function' ? {} : opts || {};
    if (hostname === targetHost) {
      if (options.all) {
        (callback as unknown as (err: NodeJS.ErrnoException | null, addresses: dns.LookupAddress[]) => void)(
          null,
          [{ address: ip, family: 4 }]
        );
        return;
      }
      (callback as unknown as (err: NodeJS.ErrnoException | null, address: string, family: number) => void)(
        null,
        ip,
        4
      );
      return;
    }
    dns.lookup(
      hostname,
      options,
      callback as (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family: number) => void
    );
  };
}

async function runSingleEdgeSynthesis(params: {
  endpointName: string;
  hostname: string;
  url: string;
  voice: string;
  lang: string;
  rate: string;
  pitch: string;
  volume: string;
  outputFormat: string;
  text: string;
  saveSubtitles: boolean;
  handshakeTimeoutMs: number;
  synthesisTimeoutMs: number;
  majorChromeVersion: string;
}): Promise<{ audioBuffer: Buffer; subtitles: EdgeTtsWordBoundary[]; dnsFallbackUsed: boolean }> {
  const WS = loadWebSocketCtor();
  let dnsFallbackUsed = false;
  let lookupFn: ReturnType<typeof buildPinnedLookup> | undefined;

  if (params.hostname === 'api.msedgeservices.com') {
    const ips = await resolveHostWithFallback(params.hostname, 2000).catch(() => []);
    if (ips.length > 0) {
      lookupFn = buildPinnedLookup(params.hostname, ips[0]);
      dnsFallbackUsed = true;
    }
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let opened = false;
    let synthesisTimer: NodeJS.Timeout | null = null;
    const audioChunks: Buffer[] = [];
    const subtitles: EdgeTtsWordBoundary[] = [];

    const ws = new WS(params.url, {
      origin: 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      headers: {
        Pragma: 'no-cache',
        'Cache-Control': 'no-cache',
        'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${params.majorChromeVersion}.0.0.0 Safari/537.36 Edg/${params.majorChromeVersion}.0.0.0`,
        'Accept-Encoding': 'gzip, deflate, br, zstd',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      handshakeTimeout: params.handshakeTimeoutMs,
      ...(lookupFn ? { lookup: lookupFn } : {}),
    });

    const cleanupTimers = () => {
      clearTimeout(handshakeTimer);
      if (synthesisTimer) clearTimeout(synthesisTimer);
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanupTimers();
      try {
        ws.terminate();
      } catch {
        // ignore
      }
      reject(err);
    };

    const succeed = () => {
      if (settled) return;
      settled = true;
      cleanupTimers();
      try {
        ws.close();
      } catch {
        // ignore
      }
      const audioBuffer = Buffer.concat(audioChunks);
      if (audioBuffer.byteLength < 256) {
        reject(new Error(`Edge TTS (${params.endpointName}) retornou áudio vazio (${audioBuffer.byteLength} bytes).`));
        return;
      }
      resolve({ audioBuffer, subtitles, dnsFallbackUsed });
    };

    const handshakeTimer = setTimeout(() => {
      fail(new Error(`Timed out while connecting to Edge TTS (${params.endpointName}, ${params.handshakeTimeoutMs}ms)`));
    }, params.handshakeTimeoutMs + 500);

    ws.once('open', () => {
      opened = true;
      clearTimeout(handshakeTimer);
      synthesisTimer = setTimeout(() => {
        fail(new Error(`Timed out waiting for Edge TTS synthesis (${params.endpointName}, ${params.synthesisTimeoutMs}ms)`));
      }, params.synthesisTimeoutMs);

      ws.send(
        `Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
          JSON.stringify({
            context: {
              synthesis: {
                audio: {
                  metadataoptions: {
                    sentenceBoundaryEnabled: 'false',
                    wordBoundaryEnabled: 'true',
                  },
                  outputFormat: params.outputFormat,
                },
              },
            },
          })
      );

      const requestId = crypto.randomBytes(16).toString('hex');
      ws.send(
        `X-RequestId:${requestId}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n` +
          `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="${params.lang}">` +
          `<voice name="${params.voice}">` +
          `<prosody rate="${params.rate}" pitch="${params.pitch}" volume="${params.volume}">` +
          `${escapeXml(params.text)}` +
          `</prosody></voice></speak>`
      );
    });

    ws.on('message', (data: unknown, isBinary: unknown) => {
      if (isBinary && Buffer.isBuffer(data)) {
        if (data.length < 2) {
          fail(new Error('Invalid audio frame header from Edge TTS'));
          return;
        }
        const payloadOffset = data.readUInt16BE(0) + 2;
        if (payloadOffset > data.length) {
          fail(new Error('Invalid audio frame header length from Edge TTS'));
          return;
        }
        const audioData = data.subarray(payloadOffset);
        if (audioData.length > 0) audioChunks.push(audioData);
        return;
      }
      const msg = String(data || '');
      if (msg.includes('Path:turn.end')) {
        succeed();
      } else if (msg.includes('Path:audio.metadata') && params.saveSubtitles) {
        try {
          const splitIdx = msg.indexOf('\r\n\r\n');
          if (splitIdx !== -1) {
            const metadata = JSON.parse(msg.slice(splitIdx + 4)) as {
              Metadata?: Array<{
                Type?: string;
                Data?: { text?: { Text?: string }; Offset?: number; Duration?: number };
              }>;
            };
            for (const el of metadata.Metadata || []) {
              if (el.Type === 'WordBoundary' && el.Data?.text?.Text) {
                const startMs = Math.floor((el.Data.Offset || 0) / 10000);
                const endMs = Math.floor(((el.Data.Offset || 0) + (el.Data.Duration || 0)) / 10000);
                subtitles.push({ part: el.Data.text.Text, start: startMs, end: endMs });
              }
            }
          }
        } catch {
          // ignora metadado parcial
        }
      }
    });

    ws.on('unexpected-response', (_req: unknown, res: unknown) => {
      const r = res as { statusCode?: number; statusMessage?: string };
      fail(new Error(`Edge TTS (${params.endpointName}) HTTP ${r.statusCode || 'ERR'} ${r.statusMessage || ''}`.trim()));
    });

    ws.on('error', (err: unknown) => {
      fail(err instanceof Error ? err : new Error(String(err)));
    });

    ws.on('close', (code: unknown) => {
      if (!settled) {
        fail(
          new Error(
            opened
              ? `WebSocket closed before turn.end (${params.endpointName}, code ${String(code)})`
              : `WebSocket closed before open (${params.endpointName}, code ${String(code)})`
          )
        );
      }
    });
  });
}

/**
 * Síntese Edge TTS resiliente (roda no servidor Next.js, custo $0 GPU):
 * 1) Resolve `api.msedgeservices.com` com timeout curto (2s) no DNS do SO e fallback automático para 8.8.8.8/1.1.1.1;
 * 2) Usa token Sec-MS-GEC v2 (obrigatório pela Microsoft);
 * 3) Faz failover automático para `speech.platform.bing.com` (Sec-MS-GEC v2) e voz garantida se o 1º endpoint falhar;
 * 4) Emite logs JSON estruturados em stdout para visibilidade imediata.
 */
export async function synthesizeEdgeTtsResilient(
  options: EdgeTtsResilientOptions
): Promise<EdgeTtsResilientResult> {
  const startedAt = Date.now();
  const drm = loadDrm();
  const majorChromeVersion = drm.CHROMIUM_FULL_VERSION.split('.')[0] || '143';
  const primaryVoice = normalizeEdgePtBrVoice(options.voice);
  const lang = options.lang || 'pt-BR';
  const rate = options.rate && options.rate !== 'default' ? options.rate : 'default';
  const pitch = options.pitch || 'default';
  const volume = options.volume || 'default';
  const outputFormat = options.outputFormat || 'audio-24khz-48kbitrate-mono-mp3';
  const cleanText = sanitizeEdgeTtsText(options.text);
  const handshakeTimeoutMs = options.handshakeTimeoutMs ?? 8000;
  const synthesisTimeoutMs =
    options.synthesisTimeoutMs ?? Math.min(90_000, Math.max(30_000, cleanText.length * 12));

  logEdgeEvent(
    'started',
    {
      voice: primaryVoice,
      textLength: cleanText.length,
      rate,
      message: `[Edge TTS] Iniciando síntese (${primaryVoice}, ${cleanText.length} chars) no servidor Next.js`,
    },
    options.jobContext
  );

  const secToken = drm.generateSecMsGecToken_V2();
  const secVer = drm.SEC_MS_GEC_VERSION_V2;
  const connId = crypto.randomUUID().replace(/-/g, '');

  const attempts = [
    {
      endpointName: 'api.msedgeservices.com',
      hostname: 'api.msedgeservices.com',
      url: `wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1?Ocp-Apim-Subscription-Key=${drm.TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secToken}&Sec-MS-GEC-Version=${secVer}`,
      voice: primaryVoice,
      rate,
      text: cleanText,
    },
    {
      endpointName: 'speech.platform.bing.com',
      hostname: 'speech.platform.bing.com',
      url: `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${drm.TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${secToken}&Sec-MS-GEC-Version=${secVer}&ConnectionId=${connId}`,
      voice: primaryVoice,
      rate,
      text: cleanText,
    },
    {
      endpointName: 'speech.platform.bing.com (retry-clean)',
      hostname: 'speech.platform.bing.com',
      url: `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${drm.TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${drm.generateSecMsGecToken_V2()}&Sec-MS-GEC-Version=${secVer}&ConnectionId=${crypto.randomUUID().replace(/-/g, '')}`,
      voice: 'pt-BR-AntonioNeural',
      rate: 'default',
      text:
        cleanText.replace(/[^\p{L}\p{N}\s.,!?;:()\-]/gu, ' ').replace(/\s+/g, ' ').trim() ||
        'Narração do vídeo.',
    },
  ];

  let lastError: Error | null = null;
  for (let idx = 0; idx < attempts.length; idx++) {
    const attempt = attempts[idx];
    try {
      const out = await runSingleEdgeSynthesis({
        endpointName: attempt.endpointName,
        hostname: attempt.hostname,
        url: attempt.url,
        voice: attempt.voice,
        lang,
        rate: attempt.rate,
        pitch,
        volume,
        outputFormat,
        text: attempt.text,
        saveSubtitles: Boolean(options.saveSubtitles),
        handshakeTimeoutMs,
        synthesisTimeoutMs,
        majorChromeVersion,
      });

      if (options.outputPath) {
        await fs.mkdir(path.dirname(options.outputPath), { recursive: true });
        await fs.writeFile(options.outputPath, out.audioBuffer);
        if (options.saveSubtitles && out.subtitles.length > 0) {
          await fs.writeFile(
            `${options.outputPath}.json`,
            JSON.stringify(out.subtitles, null, 2),
            'utf8'
          );
        }
      }

      const latencyMs = Date.now() - startedAt;
      const fallbackUsed = idx > 0 || out.dnsFallbackUsed;
      logEdgeEvent(
        'completed',
        {
          endpointUsed: attempt.endpointName,
          voiceUsed: attempt.voice,
          bytes: out.audioBuffer.byteLength,
          latencyMs,
          fallbackUsed,
          dnsFallbackUsed: out.dnsFallbackUsed,
          message: `[Edge TTS] Concluído via ${attempt.endpointName} (${attempt.voice}) em ${(latencyMs / 1000).toFixed(2)}s · ${Math.round(out.audioBuffer.byteLength / 1024)}KB${fallbackUsed ? ' (fallback)' : ''}`,
        },
        options.jobContext
      );

      return {
        audioBuffer: out.audioBuffer,
        subtitles: out.subtitles,
        endpointUsed: attempt.endpointName,
        voiceUsed: attempt.voice,
        latencyMs,
        fallbackUsed,
      };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (idx < attempts.length - 1) {
        logEdgeEvent(
          'fallback',
          {
            failedEndpoint: attempt.endpointName,
            nextEndpoint: attempts[idx + 1].endpointName,
            reason: lastError.message.slice(0, 220),
            message: `[Edge TTS] Falha em ${attempt.endpointName}: ${lastError.message.slice(0, 140)} → tentando ${attempts[idx + 1].endpointName}`,
          },
          options.jobContext
        );
      }
    }
  }

  logEdgeEvent(
    'error',
    {
      voice: primaryVoice,
      latencyMs: Date.now() - startedAt,
      error: lastError?.message || 'Falha desconhecida no Edge TTS',
      message: `[Edge TTS] Erro após ${attempts.length} tentativas: ${lastError?.message || 'desconhecido'}`,
    },
    options.jobContext
  );
  throw lastError || new Error('Timed out while connecting to Edge TTS');
}
