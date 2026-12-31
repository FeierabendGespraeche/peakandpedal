import mlcontour from 'maplibre-contour';
import * as db from '../lib/db';
import { degrees, dist, walk } from '../lib/geo';
import { settings } from '../lib/settings';
import type { LngLat, OfflineArea, TrackPoint } from '../types';
import { request } from '../lib/net';
import { aerialUrls, neighbours, satellite } from './aerial';
import { sheet } from './official';

/** All map data goes through one store: seen tiles are kept, saved areas work without a network. */
export const DEM_MAX = 13, VEC_MAX = 14;
const HOST = { ofm: 'https://tiles.openfreemap.org', dem: 'https://tiles.mapterhorn.com' };
const OLD = { v: 21 * 864e5, d: 365 * 864e5, g: 365 * 864e5, a: 90 * 864e5, o: 120 * 864e5 } as Record<string, number>;
let template: Promise<string> | null = null;
async function vecTemplate(): Promise<string> {
  return template ??= (async () => { try { const j = await request<{ tiles: string[] }>(`${HOST.ofm}/planet`, { tries: 2 }); await db.kv.set('ofm', j.tiles[0]); return j.tiles[0]; } catch (e) { template = null; const s = await db.kv.get<string>('ofm'); if (s) return s; throw e; } })();
}
/** pp://v/z/x/y vector · pp://d/z/x/y height · pp://a/z/x/y aerial · pp://o/z/x/y official map · pp://g/font/range glyphs */
export async function sourceUrl(key: string): Promise<string> {
  const [k, a, b, c] = key.split('/');
  if (k === 'v') return (await vecTemplate()).replace('{z}', a).replace('{x}', b).replace('{y}', c);
  if (k === 'd') return `${HOST.dem}/${a}/${b}/${c}.webp`;
  if (k === 'a') return aerialUrls(a, b, c)[0] ?? '';
  return `${HOST.ofm}/fonts/${a}/${b}`;
}
export class Missing extends Error { constructor() { super('tile.missing'); } }
/** A picture, or null when the service has none here. */
async function picture(u: string, ms = 12000): Promise<Blob | null> { const r = await fetch(u, { signal: AbortSignal.timeout(ms) }); if (!r.ok || !/^image\//.test(r.headers.get('content-type') ?? 'image/')) return null; return r.blob(); }
/** Outside its own country an aerial service answers with an error: then the satellite picture steps in. */
async function firstGood(urls: string[]): Promise<Blob> {
  for (const [i, u] of urls.entries()) { const last = i === urls.length - 1, b = await picture(u, last ? 30000 : 12000).catch((e) => { if (last) throw e; return null; }); if (b && !(/SERVICE=WMS|\/luft\//.test(u) && b.size < 1000)) return b; } // a tiny answer is a blank tile from beyond the border
  throw new Missing();
}
/** The satellite picture for one tile, cut out of zoom 14 when the map is closer. */
async function ground(z: number, x: number, y: number): Promise<{ b: Blob; cut: [number, number, number] } | null> { const d = Math.max(0, z - 14), n = 2 ** d, b = await picture(satellite(String(z - d), String(Math.floor(x / n)), String(Math.floor(y / n)))).catch(() => null); return b && { b, cut: [x % n / n, y % n / n, 1 / n] }; }
/** Which pixels a service left empty: transparent or pure white. Single white pixels are snow. */
export function empty(d: Uint8ClampedArray): Uint8Array { const o = new Uint8Array(d.length / 4); for (let i = 0; i < o.length; i++) { const k = i * 4; if (d[k + 3] < 128 || (d[k] > 253 && d[k + 1] > 253 && d[k + 2] > 253)) o[i] = 1; } return o; }
/** At a border: the own picture first, then every neighbour where it is still empty, the satellite at last. */
async function patchwork(key: string, more: string[]): Promise<Blob> {
  const [, z, x, y] = key.split('/'), S = 256, cv = new OffscreenCanvas(S, S), g = cv.getContext('2d', { willReadFrequently: true })!, out = g.createImageData(S, S); let left = S * S; out.data.fill(255); const open = new Uint8Array(S * S).fill(1);
  const lay = async (b: Blob | null, cut: [number, number, number] = [0, 0, 1]) => { if (!b) return; const im = await createImageBitmap(b); g.clearRect(0, 0, S, S); g.drawImage(im, cut[0] * im.width, cut[1] * im.height, cut[2] * im.width, cut[2] * im.height, 0, 0, S, S); im.close(); const d = g.getImageData(0, 0, S, S).data, e = empty(d); for (let i = 0; i < e.length; i++) if (open[i] && !e[i]) { open[i] = 0; left--; const k = i * 4; out.data[k] = d[k]; out.data[k + 1] = d[k + 1]; out.data[k + 2] = d[k + 2]; } };
  const own = aerialUrls(z, x, y).filter((u) => !u.includes('tiles.maps.eox.at')); for (const u of [...own, ...more.filter(Boolean)]) { if (left < S * S / 400) break; await lay(await picture(u).catch(() => null)); }
  if (left >= S * S / 400) { const s = await ground(+z, +x, +y); if (s) await lay(s.b, s.cut); } if (left === S * S) throw new Missing(); g.putImageData(out, 0, 0); return cv.convertToBlob({ type: 'image/jpeg', quality: .88 });
}
async function aerial(key: string): Promise<ArrayBuffer> { const p = key.split('/').slice(1) as [string, string, string], more = typeof OffscreenCanvas === 'undefined' ? [] : neighbours(...p); return (await (more.length ? patchwork(key, more) : firstGood(aerialUrls(...p)))).arrayBuffer(); }
const flying = new Map<string, Promise<ArrayBuffer>>();
async function download(key: string, area?: string): Promise<ArrayBuffer> {
  const id = area ? `${key}@${area}` : key; let p = flying.get(id); if (p) return p;
  p = (async () => {
    if (key[0] === 'o') { const [z, x, y] = key.split('/').slice(1).map(Number), s = await sheet(z, x, y, picture); if (!s) throw new Missing(); if (s.keep) await save(key, s.data, area); return s.data; }
    if (key[0] === 'a') { const data = await aerial(key); await save(key, data, area); return data; }
    const r = await fetch(await sourceUrl(key)); if (r.status === 404 || r.status === 204) { await save(key, new ArrayBuffer(0), area); return new ArrayBuffer(0); } if (!r.ok) throw new Error(`tile.${r.status}`);
    const data = await r.arrayBuffer(); await save(key, data, area); return data;
  })().finally(() => flying.delete(id)); flying.set(id, p); return p;
}
async function save(key: string, data: ArrayBuffer, area?: string) { const h = await db.get('tiles', key); await db.put('tiles', { key, data, type: key[0], t: Date.now(), keep: [...new Set([...(h?.keep ?? []), ...(area ? [area] : [])])] }).catch((e) => { if (area) throw e; }); } // for a saved area a full phone is an error, not a shrug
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
/** Limits from the OpenFreeMap terms: at most 3,000 tiles and 50 MB per download, four at a time. The terrain comes from another service and is held to the same. */
export const LIMIT = { tiles: 3000, bytes: 50e6, parallel: 4 };
const lon = (lng: number, z: number) => Math.floor((lng + 180) / 360 * 2 ** z), lat = (la: number, z: number) => { const r = la * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
export function tilesFor([w, s, e, n]: [number, number, number, number], minz: number, maxz: number, demz = DEM_MAX): string[] {
  const out: string[] = []; for (let z = minz; z <= Math.max(maxz, demz); z++) { const x0 = lon(w, z), x1 = lon(e, z), y0 = lat(n, z), y1 = lat(s, z); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { if (z <= Math.min(maxz, VEC_MAX)) out.push(`v/${z}/${x}/${y}`); if (z <= Math.min(maxz, demz)) out.push(`d/${z}/${x}/${y}`); } } return out;
}
/** Only what lies within `m` metres of a line. A rectangle around a long route would mostly hold land nobody walks through. */
export function tilesAlong(line: LngLat[], m: number, minz: number, maxz: number, demz = DEM_MAX): string[] {
  const pts = [...walk(line.map(([lng, la]) => ({ lng, lat: la })), Math.min(m, 400))], out: string[] = [];
  for (let z = minz; z <= Math.max(maxz, demz); z++) { const own = new Set<string>(); for (const p of pts) { const [dx, dy] = degrees(m, p.lat), x0 = lon(p.lng - dx, z), x1 = lon(p.lng + dx, z), y0 = lat(p.lat + dy, z), y1 = lat(p.lat - dy, z); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) own.add(`${z}/${x}/${y}`); } for (const k of own) { if (z <= Math.min(maxz, VEC_MAX)) out.push(`v/${k}`); if (z <= demz) out.push(`d/${k}`); } } return out;
}
export const FONTS = ['Noto Sans Regular', 'Noto Sans Bold', 'Noto Sans Italic'];
const glyphs = () => FONTS.flatMap((f) => ['0-255', '256-511', '512-767', '8192-8447'].map((r) => `g/${encodeURIComponent(f)}/${r}.pbf`));
/** Measured in kB on five routes, December 2026. A tile in the middle of a city can weigh ten times as much. */
const SIZE: Record<string, number[]> = { v: [442, 390, 275, 230, 115, 72, 55, 38, 65], d: [244, 228, 190, 150, 110, 85, 95, 95] };
const typical = (k: string) => k[0] === 'g' ? 86e3 : (SIZE[k[0]]?.[+k.split('/')[1] - 6] ?? 70) * 1e3, guess = (ks: string[]) => ks.reduce((a, k) => a + typical(k), 0), terrain = (k: string) => k[0] === 'd';
export type Spot = Pick<OfflineArea, 'bbox' | 'minzoom' | 'maxzoom' | 'demzoom' | 'line' | 'strip'>;
/** Coarse tiles first: if a download breaks off, there is still a map of everything. */
export const keysOf = (a: Spot): string[] => [...glyphs(), ...(a.line ? tilesAlong(a.line, a.strip ?? 500, a.minzoom, a.maxzoom, a.demzoom) : tilesFor(a.bbox, a.minzoom, a.maxzoom, a.demzoom))];
/** Zoom range that fits the limit: details are dropped before the download is refused. */
function plan(keys: (v: number, d: number) => string[]): { maxzoom: number; demzoom: number; tiles: number; bytes: number; ok: boolean } {
  const all = [...glyphs(), ...keys(VEC_MAX, DEM_MAX)], upTo = (z: number, d: boolean) => all.filter((k) => terrain(k) === d && (k[0] === 'g' || +k.split('/')[1] <= z)), fits = (ks: string[]) => ks.length <= LIMIT.tiles && guess(ks) <= LIMIT.bytes * .9;
  let v = VEC_MAX, d = DEM_MAX; while (v > 11 && !fits(upTo(v, false))) v--; while (d > 11 && !fits(upTo(d, true))) d--; d = Math.min(d, v); const own = [...upTo(v, false), ...upTo(d, true)];
  return { maxzoom: v, demzoom: d, tiles: own.length, bytes: Math.round(guess(own)), ok: fits(upTo(v, false)) && fits(upTo(d, true)) };
}
export const planArea = (bbox: [number, number, number, number]) => { const n = 2 ** VEC_MAX, w = (bbox[2] - bbox[0]) / 360 * n; if (w > 400) return { maxzoom: 11, demzoom: 11, tiles: 0, bytes: 0, ok: false }; return plan((v, d) => tilesFor(bbox, 6, v, d)); };
export const planLine = (line: LngLat[], m: number) => plan((v, d) => tilesAlong(line, m, 6, v, d));
/** What the tiles weigh. A few are looked at where most of the weight lies: they belong to the download anyway and stay on the phone. */
export async function weigh(keys: string[], look = true): Promise<number> {
  const g = new Map<string, string[]>(), jobs: string[] = [], got = new Map<string, number>(), id = (k: string) => k.split('/', 2).join('/'); for (const k of keys) if (k[0] !== 'g') { const l = g.get(id(k)); l ? l.push(k) : g.set(id(k), [k]); }
  const all = guess(keys), heavy = (l: string[]) => look && guess(l) > all * .08;
  for (const l of g.values()) { const n = Math.min(l.length, heavy(l) ? guess(l) > all * .2 ? 8 : 4 : 2); for (let i = 0; i < n; i++) jobs.push(l[Math.floor((i + .5) * l.length / n)]); }
  const work = async () => { for (let k = jobs.shift(); k; k = jobs.shift()) { const h = await db.get('tiles', k).catch(() => undefined), n = h ? h.data.byteLength : heavy(g.get(id(k))!) ? await tile(k).then((d) => d.byteLength).catch(() => undefined) : undefined; if (n !== undefined) got.set(k, n); } }; await Promise.all(Array.from({ length: LIMIT.parallel }, work));
  let sum = guess(keys.filter((k) => k[0] === 'g')); for (const l of g.values()) { const s = l.map((k) => got.get(k)).filter((n) => n !== undefined); sum += s.length ? s.reduce((a, b) => a + b, 0) / s.length * l.length : guess(l); } return Math.round(sum);
}
/** Loads what is not there yet, and with `refresh` what is more than a week old; mountains and letters do not change that fast. `missing` counts every tile that is not on the phone afterwards, whatever the reason; `old` those that could not be renewed. */
export async function loadTiles(a: OfflineArea, o: { signal: AbortSignal; refresh?: boolean; step: (bytes: number) => void }): Promise<{ missing: number; old: number }> {
  const keys = keysOf(a), sum = { map: 0, dem: 0 }; let i = 0, missing = 0, old = 0, give = false;
  const work = async () => {
    while (i < keys.length && !o.signal.aborted && !give) {
      const k = keys[i++], s = terrain(k) ? 'dem' : 'map'; let n = 0; try {
        const h = await db.get('tiles', k), stay = async () => { if (h && !h.keep.includes(a.id)) await db.put('tiles', { ...h, keep: [...h.keep, a.id] }); return h!.data.byteLength; };
        if (h && !(o.refresh && Date.now() - h.t > (k[0] === 'v' ? 7 * 864e5 : OLD[k[0]]))) n = await stay(); else if (sum[s] > LIMIT.bytes) h ? (n = await stay(), old++) : missing++; else { try { n = (await download(k, a.id)).byteLength; sum[s] += n; } catch (e) { if (!h) throw e; n = await stay(); old++; } }
      } catch (e) { missing++; if ((e as Error)?.name === 'QuotaExceededError' || (missing > 40 && missing > i / 2)) give = true; }
      o.step(n);
    }
  };
  await Promise.all(Array.from({ length: LIMIT.parallel }, work)); return { missing: missing + keys.length - i, old };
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
