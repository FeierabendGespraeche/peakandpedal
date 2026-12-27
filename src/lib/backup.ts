import { strFromU8, strToU8, unzip, zip, type AsyncZippable } from 'fflate';
import * as db from './db';
import { clean, settings } from './settings';
import { locked, seal, unseal } from './seal';
import { fileName, writeGpx } from './formats';
import type { PhotoMeta, Route, Tour } from '../types';

/** One zip with everything: GPX files, data.json for this app, and the photos. It leaves the app only encrypted; older plain zips can still be read. */
interface Data { app: 'peakandpedal'; version: 1; created: string; settings: unknown; routes: Route[]; tours: Tour[]; photos: PhotoMeta[] }
export interface Result { tours: number; routes: number; photos: number }

export async function makeBackup(password: string, opts: { photos: boolean } = { photos: true }): Promise<Blob> {
  const [routes, tours, photos] = await Promise.all([db.all('routes'), db.all('tours'), db.all('photos')]);
  const { stravaId: _s, ...pub } = settings.value;
  const data: Data = { app: 'peakandpedal', version: 1, created: new Date().toISOString(), settings: pub, routes, tours, photos: opts.photos ? photos : [] };
  const f: AsyncZippable = { 'data.json': strToU8(JSON.stringify(data)) }, used = new Set<string>();
  const path = (dir: string, n: string) => { let p = `${dir}/${n}.gpx`, i = 2; while (used.has(p)) p = `${dir}/${n}-${i++}.gpx`; used.add(p); return p; };
  for (const t of tours) f[path('touren', `${new Date(t.start).toISOString().slice(0, 10)}-${fileName(t.name)}`)] = strToU8(writeGpx({ ...t, heart: true }));
  for (const r of routes) f[path('routen', fileName(r.name))] = strToU8(writeGpx({ ...r, times: false }));
  if (opts.photos) for (const p of photos) { const b = await db.get('blobs', p.id); if (b) f[`fotos/${p.id}.jpg`] = [new Uint8Array(await b.blob.arrayBuffer()), { level: 0 }]; }
  return seal(await new Promise<Uint8Array<ArrayBuffer>>((ok, no) => zip(f, { level: 6 }, (e, u) => e ? no(e) : ok(u as Uint8Array<ArrayBuffer>))), password);
}
/** Adds what is missing. Newer routes win, existing tours stay, so reading a file twice changes nothing. */
export async function readBackup(buf: ArrayBuffer, password = '', opts: { settings: boolean } = { settings: true }): Promise<Result> {
  if (locked(buf)) buf = await unseal(buf, password);
  const files = await new Promise<Record<string, Uint8Array>>((ok, no) => unzip(new Uint8Array(buf), (e, d) => e ? no(new Error('backup.broken')) : ok(d)));
  let d: Data; try { d = JSON.parse(strFromU8(files['data.json'])); } catch { throw new Error('backup.broken'); }
  if (d.app !== 'peakandpedal' || !Array.isArray(d.tours) || !Array.isArray(d.routes)) throw new Error('backup.broken'); if (d.version > 1) throw new Error('backup.newer');
  const haveT = new Set((await db.all('tours')).map((t) => t.id)), haveR = new Map((await db.all('routes')).map((r) => [r.id, r.updated])), haveP = new Set((await db.all('photos')).map((p) => p.id));
  const ok = (x: any) => x && typeof x.id === 'string' && Array.isArray(x.points);
  const tours = d.tours.filter((t) => ok(t) && !haveT.has(t.id)), routes = d.routes.filter((r) => ok(r) && (haveR.get(r.id) ?? -1) < r.updated), photos = (d.photos ?? []).filter((p) => !haveP.has(p.id) && files[`fotos/${p.id}.jpg`]);
  await db.put('tours', tours); await db.put('routes', routes);
  for (const p of photos) { await db.put('blobs', { id: p.id, blob: new Blob([files[`fotos/${p.id}.jpg`] as BlobPart], { type: 'image/jpeg' }) }); await db.put('photos', p); }
  if (opts.settings) settings.value = clean({ ...settings.value, ...(d.settings as object) });
  return { tours: tours.length, routes: routes.length, photos: photos.length };
}
