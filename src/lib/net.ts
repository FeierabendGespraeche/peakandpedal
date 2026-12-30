import { Capacitor, CapacitorHttp } from '@capacitor/core';

/** Our own small go-between (server/bilder). Mapillary belongs to Meta, and Meta should not learn who asks: it sees the place, never the phone. It also holds the keys of official services. */
export const GO_BETWEEN = (import.meta.env?.VITE_PHOTO_URL ?? 'https://peak-and-pedal-bilder.feierabendgespraeche.workers.dev').replace(/\/$/, '');
export class NetError extends Error { constructor(public code: 'offline' | 'busy' | 'timeout' | 'server' | 'format', public status = 0) { super(`net.${code}`); } }
export const APP_UA = 'PeakAndPedal/1.0 (+https://github.com/FeierabendGespraeche/peakandpedal)';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
interface Opt { method?: 'GET' | 'POST'; body?: string; headers?: Record<string, string>; timeout?: number; tries?: number; text?: boolean; as?: 'buffer'; signal?: AbortSignal }

const bin = (b64: string) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; };
/** JSON request with timeout, back-off on busy servers and an honest User-Agent on the phone. */
export async function request<T = any>(url: string, o: Opt = {}): Promise<T> {
  const tries = o.tries ?? 2; let last: unknown;
  for (let i = 0; i < tries; i++) {
    if (i) await wait(900 * 2 ** (i - 1)); if (o.signal?.aborted) throw new DOMException('aborted', 'AbortError');
    try { return await once<T>(url, o); } catch (e) { last = e; if (e instanceof DOMException && e.name === 'AbortError') throw e; if (e instanceof NetError && (e.code === 'offline' || e.code === 'format' || (e.code === 'server' && e.status < 500))) throw e; }
  }
  throw last;
}
async function once<T>(url: string, o: Opt): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NetError('offline');
  const timeout = o.timeout ?? 20000; let status: number, body: any;
  if (Capacitor.isNativePlatform()) {
    try {
      const r = await CapacitorHttp.request({ url, method: o.method ?? 'GET', data: o.body, headers: { 'User-Agent': APP_UA, Accept: 'application/json', ...o.headers }, connectTimeout: timeout, readTimeout: timeout, responseType: o.as ? 'arraybuffer' : o.text ? 'text' : 'json' });
      status = r.status; body = r.data; if (o.as) { if (status < 300) body = bin(String(body)); } else if (!o.text && typeof body === 'string' && status < 300) { try { body = JSON.parse(body); } catch { throw new NetError('format', status); } }
    } catch (e) { if (e instanceof NetError) throw e; throw new NetError(/time/i.test(String((e as Error)?.message)) ? 'timeout' : 'offline'); }
    if (o.signal?.aborted) throw new DOMException('aborted', 'AbortError');
  } else {
    const c = new AbortController(), tm = setTimeout(() => c.abort('timeout'), timeout), stop = () => c.abort(); o.signal?.addEventListener('abort', stop);
    try {
      const r = await fetch(url, { method: o.method ?? 'GET', body: o.body, headers: o.headers, signal: c.signal }); status = r.status;
      if (r.ok) { try { body = o.as ? await r.arrayBuffer() : o.text ? await r.text() : await r.json(); } catch { throw new NetError('format', status); } }
    } catch (e) { if (e instanceof NetError) throw e; if (o.signal?.aborted) throw new DOMException('aborted', 'AbortError'); throw new NetError(c.signal.aborted ? 'timeout' : 'offline'); } finally { clearTimeout(tm); o.signal?.removeEventListener('abort', stop); }
  }
  if (status === 429 || status === 503 || status === 504) throw new NetError('busy', status);
  if (status >= 400) throw new NetError('server', status);
  return body as T;
}
