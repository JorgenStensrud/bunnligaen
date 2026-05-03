import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const CACHE_DIR = '.scrape-cache';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 bunnligaen/0.1';
const THROTTLE_MS = 800;

let lastReq = 0;

function cacheKey(url: string, body?: string) {
  const h = crypto.createHash('sha1').update(url + '|' + (body ?? '')).digest('hex');
  return path.join(CACHE_DIR, h.slice(0, 2), h + '.html');
}

export async function getCached(
  url: string,
  opts: { method?: 'GET' | 'POST'; body?: string; ttlHours?: number } = {},
): Promise<string> {
  const method = opts.method ?? 'GET';
  const body = opts.body;
  const ttl = (opts.ttlHours ?? 24) * 3600 * 1000;

  const key = cacheKey(url + ':' + method, body);
  if (fs.existsSync(key)) {
    const stat = fs.statSync(key);
    if (Date.now() - stat.mtimeMs < ttl) {
      return fs.readFileSync(key, 'utf8');
    }
  }

  const wait = Math.max(0, lastReq + THROTTLE_MS - Date.now());
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastReq = Date.now();

  const res = await fetch(url, {
    method,
    headers: {
      'User-Agent': UA,
      ...(method === 'POST'
        ? {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-Requested-With': 'XMLHttpRequest',
          }
        : {}),
    },
    body: method === 'POST' ? body : undefined,
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const text = await res.text();

  fs.mkdirSync(path.dirname(key), { recursive: true });
  fs.writeFileSync(key, text);
  return text;
}

export function clearCache() {
  if (fs.existsSync(CACHE_DIR)) fs.rmSync(CACHE_DIR, { recursive: true });
}
