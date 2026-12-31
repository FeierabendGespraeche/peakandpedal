import type { Photo } from '../data/photo';
import type { Message, OfflineArea, PhotoMeta, Place, Route, Tour, TrackPoint, Trail } from '../types';

/** Everything lives in IndexedDB on this device. Nothing here is ever sent to a server of ours. */
interface Stores {
  routes: Route; tours: Tour; photos: PhotoMeta; blobs: { id: string; blob: Blob; thumb?: Blob }; messages: Message; areas: OfflineArea;
  tiles: { key: string; data: ArrayBuffer; type: string; t: number; keep: string[]; /** Whose picture it is, for the key p/<place>. */ photo?: Photo }; cells: { key: string; t: number; rules?: number; etag?: string; places?: Place[]; trails?: Trail[] };
  live: { id: number; p: TrackPoint }; kv: { key: string; value: unknown };
}
export type StoreName = keyof Stores;
const KEYS: Record<StoreName, string> = { routes: 'id', tours: 'id', photos: 'id', blobs: 'id', messages: 'id', areas: 'id', tiles: 'key', cells: 'key', live: 'id', kv: 'key' };
let open_: Promise<IDBDatabase> | null = null;
export function db(): Promise<IDBDatabase> {
  return open_ ??= new Promise((ok, no) => {
    const r = indexedDB.open('peakandpedal', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      for (const s of Object.keys(KEYS) as StoreName[]) if (!d.objectStoreNames.contains(s)) {
        const o = d.createObjectStore(s, { keyPath: KEYS[s], autoIncrement: s === 'live' });
        if (s === 'photos') o.createIndex('tour', 'tourId'); if (s === 'tours') o.createIndex('start', 'start'); if (s === 'tiles') { o.createIndex('t', 't'); o.createIndex('keep', 'keep', { multiEntry: true }); }
      }
    };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); open_ = null; }; ok(r.result); };
    r.onerror = () => { open_ = null; no(r.error); };
  });
}
const req = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const done = (t: IDBTransaction) => new Promise<void>((ok, no) => { t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error ?? new Error('aborted')); });

export async function get<S extends StoreName>(s: S, key: IDBValidKey): Promise<Stores[S] | undefined> { return req((await db()).transaction(s).objectStore(s).get(key)); }
export async function all<S extends StoreName>(s: S): Promise<Stores[S][]> { return req((await db()).transaction(s).objectStore(s).getAll()); }
/** Everything whose key starts with `prefix`. */
export async function starting<S extends StoreName>(s: S, prefix: string): Promise<Stores[S][]> { return req((await db()).transaction(s).objectStore(s).getAll(IDBKeyRange.bound(prefix, `${prefix}\uffff`))); }
export async function put<S extends StoreName>(s: S, v: Stores[S] | Stores[S][]): Promise<void> { const t = (await db()).transaction(s, 'readwrite'), o = t.objectStore(s); for (const x of Array.isArray(v) ? v : [v]) o.put(x); return done(t); }
export async function del(s: StoreName, key: IDBValidKey | IDBKeyRange): Promise<void> { const t = (await db()).transaction(s, 'readwrite'); t.objectStore(s).delete(key); return done(t); }
export async function clear(...s: StoreName[]): Promise<void> { const t = (await db()).transaction(s, 'readwrite'); s.forEach((x) => t.objectStore(x).clear()); return done(t); }
export async function count(s: StoreName): Promise<number> { return req((await db()).transaction(s).objectStore(s).count()); }
export const kv = { get: async <T>(k: string) => (await get('kv', k))?.value as T | undefined, set: (k: string, value: unknown) => put('kv', { key: k, value }), del: (k: string) => del('kv', k) };

export async function photosOf(tourId: string): Promise<PhotoMeta[]> { return (await req((await db()).transaction('photos').objectStore('photos').index('tour').getAll(tourId))).sort((a, b) => a.t - b.t); }
/** The running recording is written point by point, so a crash or an empty battery loses nothing. */
export async function appendLive(p: TrackPoint): Promise<void> { const t = (await db()).transaction('live', 'readwrite'); t.objectStore('live').add({ p } as any); return done(t); }
export const live = async () => (await all('live')).map((x) => x.p);
export async function removeTour(id: string): Promise<void> {
  const ps = await photosOf(id), t = (await db()).transaction(['tours', 'photos', 'blobs'], 'readwrite'); t.objectStore('tours').delete(id); ps.forEach((p) => { t.objectStore('photos').delete(p.id); t.objectStore('blobs').delete(p.id); }); return done(t);
}
/** Drops map tiles that belong to no offline area, oldest first, until the cache is below `max` entries. */
export async function trimTiles(max = 4000, sheets = 700): Promise<void> {
  // official maps are pictures of 100 KB and more, so fewer of them stay
  const old: string[] = await new Promise(async (ok) => { const xs: string[] = [], c = (await db()).transaction('tiles').objectStore('tiles').index('t').openKeyCursor(); c.onsuccess = () => { const k = c.result; if (!k) return ok(xs); if (String(k.primaryKey).startsWith('o/')) xs.push(String(k.primaryKey)); k.continue(); }; c.onerror = () => ok([]); });
  if (old.length > sheets) { const x = (await db()).transaction('tiles', 'readwrite'); old.slice(0, old.length - sheets).forEach((k) => x.objectStore('tiles').delete(k)); await done(x); }
  const d = await db(), o = d.transaction('tiles').objectStore('tiles'), [a, kept] = await Promise.all([req(o.count()), req(o.index('keep').count())]), n = a - kept; if (n <= max) return; // saved areas do not eat up the room for what was merely seen
  const t = d.transaction('tiles', 'readwrite'), c = t.objectStore('tiles').index('t').openCursor(); let left = n - max;
  c.onsuccess = () => { const k = c.result; if (!k || left <= 0) return; if (!k.value.keep.length) { k.delete(); left--; } k.continue(); }; return done(t);
}
export async function dropArea(id: string): Promise<void> {
  const d = await db(), t = d.transaction(['tiles', 'areas', 'cells'], 'readwrite'), c = t.objectStore('tiles').index('keep').openCursor(IDBKeyRange.only(id));
  c.onsuccess = () => { const k = c.result; if (!k) return; const keep = k.value.keep.filter((x: string) => x !== id); if (keep.length) k.update({ ...k.value, keep }); else k.delete(); k.continue(); };
  t.objectStore('areas').delete(id); t.objectStore('cells').delete(`r:${id}`); return done(t);
}
export const uid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);
