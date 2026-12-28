import mlcontour from 'maplibre-contour';
import * as db from '../lib/db';
import { dist } from '../lib/geo';
import { settings } from '../lib/settings';
import type { OfflineArea, TrackPoint } from '../types';
import { request } from '../lib/net';
import { aerialUrls } from './aerial';

/** All map data goes through one store: seen tiles are kept, saved areas work without a network. */
export const DEM_MAX = 13, VEC_MAX = 14;
const HOST = { ofm: 'https://tiles.openfreemap.org', dem: 'https://tiles.mapterhorn.com' };
const OLD = { v: 21 * 864e5, d: 365 * 864e5, g: 365 * 864e5, a: 90 * 864e5 } as Record<string, number>;
let template: Promise<string> | null = null;
async function vecTemplate(): Promise<string> {
  return template ??= (async () => { try { const j = await request<{ tiles: string[] }>(`${HOST.ofm}/planet`, { tries: 2 }); await db.kv.set('ofm', j.tiles[0]); return j.tiles[0]; } catch (e) { template = null; const s = await db.kv.get<string>('ofm'); if (s) return s; throw e; } })();
}
/** pp://v/z/x/y vector · pp://d/z/x/y height · pp://a/z/x/y aerial · pp://g/font/range glyphs */
export async function sourceUrl(key: string): Promise<string> {
  const [k, a, b, c] = key.split('/');
  if (k === 'v') return (await vecTemplate()).replace('{z}', a).replace('{x}', b).replace('{y}', c);
  if (k === 'd') return `${HOST.dem}/${a}/${b}/${c}.webp`;
  if (k === 'a') return aerialUrls(a, b, c)[0] ?? '';
  return `${HOST.ofm}/fonts/${a}/${b}`;
}
export class Missing extends Error { constructor() { super('tile.missing'); } }
/** Outside its own country an aerial service answers with an error: then the satellite picture steps in. */
async function firstGood(urls: string[]): Promise<Response> { for (const [i, u] of urls.entries()) { const more = i < urls.length - 1, r = await fetch(u, more ? { signal: AbortSignal.timeout(12000) } : {}).catch((e) => { if (!more) throw e; return null; }); if (!r?.ok || !/^image\//.test(r.headers.get('content-type') ?? 'image/')) continue; if (more && u.includes('SERVICE=WMS') && (await r.clone().blob()).size < 1500) continue; return r; } // a tiny answer is a blank tile from beyond the border
   throw new Missing(); }
const flying = new Map<string, Promise<ArrayBuffer>>();
async function download(key: string, area?: string): Promise<ArrayBuffer> {
  const id = area ? `${key}@${area}` : key; let p = flying.get(id); if (p) return p;
  p = (async () => {
    const r = key[0] === 'a' ? await firstGood(aerialUrls(...key.split('/').slice(1) as [string, string, string])) : await fetch(await sourceUrl(key)); if (r.status === 404 || r.status === 204) { await save(key, new ArrayBuffer(0), area); return new ArrayBuffer(0); } if (!r.ok) throw new Error(`tile.${r.status}`);
    const data = await r.arrayBuffer(); await save(key, data, area); return data;
  })().finally(() => flying.delete(id)); flying.set(id, p); return p;
}
async function save(key: string, data: ArrayBuffer, area?: string) { const h = await db.get('tiles', key); await db.put('tiles', { key, data, type: key[0], t: Date.now(), keep: [...new Set([...(h?.keep ?? []), ...(area ? [area] : [])])] }).catch(() => undefined); }
export async function tile(key: string): Promise<ArrayBuffer> {
  const h = await db.get('tiles', key).catch(() => undefined);
  if (h) { if (navigator.onLine && Date.now() - h.t > (OLD[key[0]] ?? 30 * 864e5)) download(key).catch(() => undefined); return h.data; }
  return download(key);
}
/** Lower zoom that is stored, so a saved area still shows something when zooming in further. */
export const demSource = new mlcontour.DemSource({ url: 'pp://d/{z}/{x}/{y}', encoding: 'terrarium', maxzoom: DEM_MAX, worker: false, cacheSize: 60, timeoutMs: 20000 });
(demSource.manager as any).getTile = async (url: string) => { const d = await tile(url.replace('pp://', '')); if (!d.byteLength) throw new Missing(); return { data: new Blob([d], { type: 'image/webp' }) }; };

/** Font names arrive raw or encoded depending on the caller. */
export const normal = (k: string) => { const [a, b, c] = k.split('/'); return a === 'g' ? `g/${encodeURIComponent(decodeURIComponent(b))}/${c}` : k; };
let done = false;
export function setupProtocols(add: (id: string, f: any) => void) {
  if (done) return; done = true;
  add('pp', async (p: { url: string; type?: string }) => { const d = await tile(normal(p.url.replace('pp://', ''))); if (!d.byteLength && !p.url.startsWith('pp://v')) throw new Missing(); return { data: d.slice(0) }; });
  demSource.setupMaplibre({ addProtocol: add } as any);
}

// ---------------------------------------------------------------- offline areas
/** Limits from the OpenFreeMap terms: at most 3,000 tiles and 50 MB per download, four at a time. */
export const LIMIT = { tiles: 3000, bytes: 50e6, parallel: 4 };
const lon = (lng: number, z: number) => Math.floor((lng + 180) / 360 * 2 ** z), lat = (la: number, z: number) => { const r = la * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
export function tilesFor([w, s, e, n]: [number, number, number, number], minz: number, maxz: number): string[] {
  const out: string[] = []; for (let z = minz; z <= maxz; z++) { const x0 = lon(w, z), x1 = lon(e, z), y0 = lat(n, z), y1 = lat(s, z); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { if (z <= VEC_MAX) out.push(`v/${z}/${x}/${y}`); if (z <= DEM_MAX) out.push(`d/${z}/${x}/${y}`); } } return out;
}
export const FONTS = ['Noto Sans Regular', 'Noto Sans Bold', 'Noto Sans Italic'];
const glyphs = () => FONTS.flatMap((f) => ['0-255', '256-511', '512-767', '8192-8447'].map((r) => `g/${encodeURIComponent(f)}/${r}.pbf`));
/** Zoom range that fits the limit: details are dropped before the download is refused. */
export function planArea(bbox: [number, number, number, number]): { maxzoom: number; tiles: number; ok: boolean } {
  for (let z = VEC_MAX; z >= 11; z--) { const n = tilesFor(bbox, 6, z).length + glyphs().length; if (n <= LIMIT.tiles) return { maxzoom: z, tiles: n, ok: true }; } return { maxzoom: 11, tiles: tilesFor(bbox, 6, 11).length, ok: false };
}
export const estimate = (tiles: number) => Math.round(tiles * 21e3);
const stops = new Map<string, AbortController>();
export const cancelArea = (id: string) => stops.get(id)?.abort();
export async function loadArea(area: OfflineArea, onChange: (a: OfflineArea) => void, refresh = false): Promise<OfflineArea> {
  const keys = [...glyphs(), ...tilesFor(area.bbox, area.minzoom, area.maxzoom)], stop = new AbortController(); stops.set(area.id, stop);
  let a: OfflineArea = { ...area, tiles: keys.length, done: 0, bytes: 0, status: 'loading' }, failed = 0, i = 0, last = 0; await db.put('areas', a); onChange(a);
  const work = async () => {
    while (i < keys.length && !stop.signal.aborted) {
      const k = keys[i++]; try {
        const h = await db.get('tiles', k); let n: number;
        if (h && !refresh) { n = h.data.byteLength; if (!h.keep.includes(a.id)) await db.put('tiles', { ...h, keep: [...h.keep, a.id] }); } else n = (await download(k, a.id)).byteLength;
        a = { ...a, bytes: a.bytes + n }; if (a.bytes > LIMIT.bytes) { stop.abort(); failed++; }
      } catch { failed++; if (failed > 40 && failed > a.done / 2) stop.abort(); }
      a = { ...a, done: a.done + 1 }; if (Date.now() - last > 300) { last = Date.now(); onChange(a); }
    }
  };
  await Promise.all(Array.from({ length: LIMIT.parallel }, work)); stops.delete(area.id); if (!(await db.get('areas', area.id))) return a;
  a = { ...a, updated: Date.now(), status: failed === 0 && !stop.signal.aborted ? 'ready' : failed > a.tiles / 2 || a.done < a.tiles / 2 ? 'error' : 'partial' }; await db.put('areas', a); onChange(a); return a;
}
export function boxAround(pts: TrackPoint[], m = 1500): [number, number, number, number] { let w = 180, s = 90, e = -180, n = -90; for (const p of pts) { w = Math.min(w, p.lng); e = Math.max(e, p.lng); s = Math.min(s, p.lat); n = Math.max(n, p.lat); } const dy = m / 111320, dx = dy / Math.cos((s + n) / 2 * Math.PI / 180); return [w - dx, s - dy, e + dx, n + dy]; }

// ---------------------------------------------------------------- heights
const heights = new Map<string, Promise<Float32Array | null>>();
const DZ = 12, DS = 512;
function demTile(x: number, y: number): Promise<Float32Array | null> {
  const k = `d/${DZ}/${x}/${y}`; let p = heights.get(k); if (p) return p;
  p = (async () => { const d = await tile(k); if (!d.byteLength) return null; const b = await createImageBitmap(new Blob([d], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = c.height = DS; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0, DS, DS); const px = g.getImageData(0, 0, DS, DS).data, o = new Float32Array(DS * DS); for (let i = 0; i < o.length; i++) o[i] = px[i * 4] * 256 + px[i * 4 + 1] + px[i * 4 + 2] / 256 - 32768; return o; })().catch(() => { heights.delete(k); return null; });
  heights.set(k, p); if (heights.size > 24) heights.delete(heights.keys().next().value!); return p;
}
export async function elevation(lng: number, la: number): Promise<number | undefined> {
  const n = 2 ** DZ, fx = (lng + 180) / 360 * n, r = la * Math.PI / 180, fy = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n, t = await demTile(Math.floor(fx), Math.floor(fy)); if (!t) return undefined;
  const px = (fx % 1) * DS - .5, py = (fy % 1) * DS - .5, x = Math.min(DS - 2, Math.max(0, Math.floor(px))), y = Math.min(DS - 2, Math.max(0, Math.floor(py))), u = Math.min(1, Math.max(0, px - x)), v = Math.min(1, Math.max(0, py - y)), i = y * DS + x, h = t[i] * (1 - u) * (1 - v) + t[i + 1] * u * (1 - v) + t[i + DS] * (1 - u) * v + t[i + DS + 1] * u * v; return h > -500 && h < 9000 ? h : undefined;
}
/** Adds terrain heights to a line that came without them, resampled so climbs between far points count. */
export async function withHeights(pts: TrackPoint[]): Promise<TrackPoint[]> {
  if (!pts.length || pts.filter((p) => p.ele !== undefined).length > pts.length * .8) return pts;
  const fine: TrackPoint[] = []; pts.forEach((p, i) => { if (i && !p.gap && p.t === undefined) { const a = pts[i - 1], n = Math.min(40, Math.floor(dist(a, p) / 60)); for (let k = 1; k <= n; k++) fine.push({ lng: a.lng + (p.lng - a.lng) * k / (n + 1), lat: a.lat + (p.lat - a.lat) * k / (n + 1) }); } fine.push({ ...p }); });
  for (const p of fine) if (p.ele === undefined) { const e = await elevation(p.lng, p.lat).catch(() => undefined); if (e !== undefined) p.ele = Math.round(e * 10) / 10; } return fine;
}
export const mayUpdate = async () => { if (!navigator.onLine || !settings.value.autoUpdate) return false; if (!settings.value.wifiOnly) return true; const { Network } = await import('@capacitor/network'); return (await Network.getStatus()).connectionType !== 'cellular'; };
