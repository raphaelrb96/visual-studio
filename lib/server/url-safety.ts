import crypto from 'node:crypto';
import dns from 'node:dns';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
]);

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let val = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    val = (val << 8) | n;
  }
  return val >>> 0;
}

export function isPrivateIpAddress(ip: string): boolean {
  const clean = String(ip || '').trim().toLowerCase();
  if (!clean) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1 or ::ffff:a9fe:a9fe (WHATWG URL normalized)
  if (clean.startsWith('::ffff:')) {
    const mapped = clean.slice(7);
    if (net.isIPv4(mapped)) return isPrivateIpAddress(mapped);
    const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateIpAddress(ipv4);
    }
  }

  if (net.isIPv4(clean)) {
    const intVal = ipv4ToInt(clean);
    if (intVal === null) return true;
    const first = (intVal >>> 24) & 0xff;
    const second = (intVal >>> 16) & 0xff;

    if (first === 0) return true; // 0.0.0.0/8
    if (first === 10) return true; // 10.0.0.0/8
    if (first === 100 && second >= 64 && second <= 127) return true; // 100.64.0.0/10 CGNAT
    if (first === 127) return true; // 127.0.0.0/8 loopback
    if (first === 169 && second === 254) return true; // 169.254.0.0/16 link-local & GCP metadata
    if (first === 172 && second >= 16 && second <= 31) return true; // 172.16.0.0/12
    if (first === 192 && second === 168) return true; // 192.168.0.0/16
    if (first === 198 && (second === 18 || second === 19)) return true; // 198.18.0.0/15 benchmark
    if (first >= 224) return true; // multicast & reserved
    return false;
  }

  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fe80:') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true; // link-local fe80::/10
    }
    if (clean.startsWith('fc') || clean.startsWith('fd')) {
      return true; // ULA fc00::/7
    }
    if (clean.startsWith('ff')) {
      return true; // multicast ff00::/8
    }
    return false;
  }

  return true;
}

export async function assertSafePublicUrl(
  rawUrl: string,
  opts?: { allowHttpLocalhost?: boolean; fieldName?: string }
): Promise<URL> {
  const field = opts?.fieldName || 'url';
  let parsed: URL;
  try {
    parsed = new URL(String(rawUrl || '').trim());
  } catch {
    throw new Error(`URL inválida para ${field}.`);
  }

  if (parsed.username || parsed.password) {
    throw new Error(`Credenciais embutidas não são permitidas em ${field}.`);
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const isLocalDev = opts?.allowHttpLocalhost && (host === 'localhost' || host === '127.0.0.1');
  if (parsed.protocol !== 'https:' && !(isLocalDev && parsed.protocol === 'http:')) {
    throw new Error(`Protocolo não permitido para ${field}: use HTTPS.`);
  }

  if (!isLocalDev) {
    if (
      BLOCKED_HOSTNAMES.has(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      throw new Error(`Host interno bloqueado em ${field}: ${host}`);
    }

    if (net.isIP(host)) {
      if (isPrivateIpAddress(host)) {
        throw new Error(`IP privado/reservado bloqueado em ${field}: ${host}`);
      }
      return parsed;
    }

    const records = await dns.promises.lookup(host, { all: true }).catch(() => []);
    if (!records || records.length === 0) {
      throw new Error(`Não foi possível resolver o host em ${field}: ${host}`);
    }
    for (const rec of records) {
      if (isPrivateIpAddress(rec.address)) {
        throw new Error(`Host ${host} resolveu para IP privado/reservado bloqueado.`);
      }
    }
  }

  return parsed;
}

export function constantTimeSecretMatch(provided: string | null | undefined, expected: string | null | undefined): boolean {
  const a = String(provided || '');
  const b = String(expected || '');
  if (!a || !b) return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}
