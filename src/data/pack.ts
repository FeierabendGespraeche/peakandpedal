import * as db from '../lib/db';
import { request } from '../lib/net';
import { simplify } from '../lib/geo';
import type { LngLat, Missing, OfflineArea, Pack, Place, PlaceKind, TrackPoint } from '../types';
import { boxAround, keysOf, loadTiles, planLine } from '../map/tiles';
import { within } from './along';
import { find, type Photo, type Source } from './photo';
import { cellBox, cellsAlong, cellsIn, forgetKept, keep, placesIn, placesOf, type Cell } from './places';

/** Everything a route needs without reception: a strip of map and terrain, the places beside it, and pictures of some. */
export const STRIP = 500, REACHES = [0, 500, 1000, 2000, 5000];
/** Of these a picture helps to find or to choose them. A bus stop does not need one. Marked places always get theirs. */
export const PICTURED: PlaceKind[] = ['hut', 'shelter', 'peak', 'view', 'nature'];
/** Wikimedia and the others give their pictures away for free, so nobody takes thousands at once. Measured: a picture weighs about 240 kB, and well under half of the places have one. */
export const PHOTO_MAX = 200, PHOTO_BYTES = 240e3, PHOTO_SHARE = .4;
const WIDTH = 960;
/** A rectangle with more squares than this gets no places: that would be hundreds of kilometres. */
export const BOX_CELLS = 24;

export const lineOf = (pts: TrackPoint[]): LngLat[] => simplify(pts, 25).map((p) => [+p.lng.toFixed(5), +p.lat.toFixed(5)]);
const points = (l: LngLat[]) => l.map(([lng, lat]) => ({ lng, lat }));
/** Which of all known places come along, and of which a picture. Marked ones first, then the nearest. */
export function choose(line: LngLat[], known: Place[], p: Pack): { places: Place[]; pictures: Place[] } {
  const all = new Map(known.map((x) => [x.id, x])), marks = p.marks.map((m) => all.get(m.id) ?? m), ids = new Set(marks.map((m) => m.id)), near = p.reach ? within(points(line), [...all.values()].filter((x) => !ids.has(x.id)), p.reach).map((x) => x.place) : [];
  return { places: [...marks, ...near], pictures: p.photos ? [...marks, ...near.filter((x) => PICTURED.includes(x.kind))].slice(0, PHOTO_MAX) : [] };
}
export const cellsFor = (line: LngLat[], reach: number): Cell[] => reach ? cellsAlong(points(line), reach) : [];

export const areaFor = (o: { id: string; name: string; route: string; line: LngLat[]; pack: Pack }): OfflineArea => {
  const p = planLine(o.line, STRIP); return { ...o, bbox: boxAround(points(o.line), STRIP), strip: STRIP, minzoom: 6, maxzoom: p.maxzoom, demzoom: p.demzoom, tiles: p.tiles, bytes: 0, done: 0, created: Date.now(), updated: 0, status: 'loading' };
};

const running = new Map<string, AbortController>();
export const isLoading = (id: string) => running.has(id);
export const cancel = (id: string) => running.get(id)?.abort();
const wait = (ms: number, s: AbortSignal) => new Promise<void>((ok) => { const x = setTimeout(ok, ms); s.addEventListener('abort', () => { clearTimeout(x); ok(); }, { once: true }); });

/** Loads or completes a saved area. What is there already is not loaded again, except with `refresh`. */
export async function load(area: OfflineArea, onChange: (a: OfflineArea) => void, refresh = false, pause = 62e3): Promise<OfflineArea> {
  if (running.has(area.id)) return area; const stop = new AbortController(), s = stop.signal; running.set(area.id, stop);
  try {
    const cells = area.line ? cellsFor(area.line, area.pack?.reach ?? 0) : cellsIn(area.bbox, BOX_CELLS), far = area.line || cells.length ? 0 : cellsIn(area.bbox, 1e6).length, keys = keysOf(area).length; let last = 0, bytes = 0, a: OfflineArea = { ...area, status: 'loading', done: 0, tiles: keys + cells.length }; await db.put('areas', a); onChange(a);
    const step = (n = 0) => { bytes += n; a = { ...a, done: a.done + 1 }; if (Date.now() - last > 300) { last = Date.now(); onChange(a); } };
    const map = await loadTiles(a, { signal: s, refresh, step });
    // Overpass is often busy for a minute. Then the cells that are left get another try.
    const known: Place[] = [], before = await placesOf(a.id); let left = cells, old = map.old;
    for (let round = 0; round < 3 && left.length && !s.aborted; round++) {
      if (round) await wait(pause, s); const again: Cell[] = [];
      for (const c of left) { if (s.aborted) { again.push(c); continue; } try { let r = await placesIn(c); if (r.stale || r.part || refresh) r = await placesIn(c, { force: true }); if (r.stale) old++; known.push(...r.places); step(); } catch { again.push(c); } }
      left = again; if (navigator.onLine === false) break;
    }
    for (const c of left) { const [w, so, e, n] = cellBox(c); known.push(...before.filter((p) => p.lng >= w && p.lng < e && p.lat >= so && p.lat < n)); }
    const { places, pictures } = area.line ? choose(area.line, known, area.pack ?? { reach: 0, marks: [], photos: false }) : { places: known.filter((p) => p.lng >= area.bbox[0] && p.lng <= area.bbox[2] && p.lat >= area.bbox[1] && p.lat <= area.bbox[3]), pictures: [] };
    if (!(await db.get('areas', a.id))) return a; bytes += await keep(a.id, places);
    a = { ...a, tiles: a.tiles + pictures.length }; const list = [...pictures]; let photos = 0, gone = 0;
    const work = async () => { for (let p = list.shift(); p; p = list.shift()) { if (s.aborted) { gone++; continue; } try { const n = await savePhoto(p, a.id, s); if (n) photos++; step(n); } catch { gone++; step(); } } }; await Promise.all([work(), work()]);
    if (!(await db.get('areas', a.id))) return a;
    const missing: Missing = { tiles: map.missing, cells: left.length + far, photos: gone }, none = !missing.tiles && !missing.cells && !missing.photos;
    a = { ...a, bytes, places: places.length, photos, missing, updated: refresh && old ? area.updated : Date.now(), done: a.tiles, status: map.missing > keys / 2 ? 'error' : none ? 'ready' : 'partial' }; await db.put('areas', a); onChange(a); return a;
  } finally { running.delete(area.id); }
}
/** An app that was closed in the middle leaves areas behind that still say "loading". */
export async function settle(): Promise<OfflineArea[]> { const l = await db.all('areas'); for (const [i, a] of l.entries()) if (a.status === 'loading' && !running.has(a.id)) { l[i] = { ...a, status: 'error' }; await db.put('areas', l[i]); } return l; }
export async function drop(id: string) { await db.dropArea(id); forgetKept(); }

// ---------------------------------------------------------------- pictures
const key = (p: Place) => `p/${p.id}`;
/** A picture that was saved with a route. */
export async function savedPhoto(p: Place): Promise<{ photo: Photo; blob: Blob } | null> { if (p.tags.pp) return null; const h = await db.get('tiles', key(p)).catch(() => undefined); return h?.photo ? { photo: h.photo, blob: new Blob([h.data], { type: 'image/jpeg' }) } : null; }
/** Large pictures are made as wide as the app shows them. A 360° picture keeps its size, because only a part of it is seen. */
async function shrink(data: ArrayBuffer, x: Photo): Promise<ArrayBuffer> {
  if (x.view !== undefined || data.byteLength < 260e3 || typeof OffscreenCanvas === 'undefined') return data;
  try { const b = await createImageBitmap(new Blob([data])), k = Math.min(1, WIDTH / b.width), c = new OffscreenCanvas(Math.round(b.width * k), Math.round(b.height * k)); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height); b.close(); const o = await (await c.convertToBlob({ type: 'image/jpeg', quality: .82 })).arrayBuffer(); return o.byteLength < data.byteLength ? o : data; } catch { return data; }
}
/** Bytes on the phone, or 0 when nobody has a picture. Preview pictures of websites stay out: their owners show them, but have not given them away. */
async function savePhoto(p: Place, area: string, s: AbortSignal): Promise<number> {
  const h = await db.get('tiles', key(p)); if (h) { if (!h.keep.includes(area)) await db.put('tiles', { ...h, keep: [...h.keep, area] }); return h.data.byteLength; }
  let after: Source | undefined; for (let i = 0; i < 4; i++) {
    const x = await find(p, after, false, false); if (x === undefined) throw new Error('photo.unasked'); if (!x) return 0; after = x.src;
    let raw: ArrayBuffer; try { raw = await request<ArrayBuffer>(x.url, { as: 'buffer', timeout: 30000, tries: 2, signal: s, headers: { Accept: 'image/*' } }); } catch (e: any) { if (e?.code === 'server' && e.status < 500) continue; throw e; }
    const data = await shrink(raw, x); await db.put('tiles', { key: key(p), data, type: 'p', t: Date.now(), keep: [area], photo: x }); return data.byteLength;
  } return 0;
}
