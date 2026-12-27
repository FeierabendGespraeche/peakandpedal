import { signal } from '@preact/signals';
import * as db from '../lib/db';
import { native } from '../lib/device';
import { settings } from '../lib/settings';
import { cumulative, dist, pointAt, snap } from '../lib/geo';
import { readExif } from '../lib/exif';
import type { PhotoMeta, Tour, TrackPoint } from '../types';
import { fix } from './recorder';

export const photoTick = signal(0);
/** Place on the track for a photo: by time first, by its own GPS when the time does not fit. */
export function placeOnTrack(pts: TrackPoint[], p: { t?: number; lng?: number; lat?: number }): { lng: number; lat: number; at: number } | null {
  if (!pts.length) return null; const cum = cumulative(pts), timed = pts.filter((x) => x.t !== undefined);
  if (p.lng !== undefined && p.lat !== undefined) { const s = snap(pts, cum, { lng: p.lng, lat: p.lat }); if (s && s.distance < 500) return { lng: p.lng, lat: p.lat, at: s.along }; }
  if (p.t !== undefined && timed.length > 1 && p.t >= timed[0].t! - 6e5 && p.t <= timed[timed.length - 1].t! + 6e5) {
    let i = pts.findIndex((x) => x.t !== undefined && x.t >= p.t!); if (i < 0) i = pts.length - 1; if (i === 0) return { lng: pts[0].lng, lat: pts[0].lat, at: 0 };
    const a = pts[i - 1], b = pts[i], f = b.t! > a.t! ? Math.min(1, Math.max(0, (p.t - a.t!) / (b.t! - a.t!))) : 0, at = cum[i - 1] + (cum[i] - cum[i - 1]) * f, q = b.gap ? a : pointAt(pts, cum, at); return { lng: q.lng, lat: q.lat, at };
  }
  return null;
}
async function shrink(b: Blob, max: number, q: number): Promise<{ blob: Blob; w: number; h: number }> {
  const im = await createImageBitmap(b, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height); im.close();
  return { blob: await new Promise<Blob>((ok, no) => c.toBlob((x) => x ? ok(x) : no(new Error('photo.failed')), 'image/jpeg', q)), w: c.width, h: c.height };
}
export async function store(b: Blob, tourId: string, t: number, pos?: { lng: number; lat: number; at?: number } | null): Promise<PhotoMeta> {
  const big = await shrink(b, 2048, .86), small = await shrink(big.blob, 360, .8), m: PhotoMeta = { id: db.uid(), tourId, t, w: big.w, h: big.h, ...(pos ?? {}) }; await db.put('blobs', { id: m.id, blob: big.blob, thumb: small.blob }); await db.put('photos', m); photoTick.value++; return m;
}
/** Camera during a tour. The position is known at that moment, no guessing later. */
export async function take(file?: File): Promise<PhotoMeta | null> {
  let blob: Blob | undefined = file; const f = fix.value;
  if (!blob && native()) { const { Camera } = await import('@capacitor/camera'); try { const r = await Camera.takePhoto({ quality: 88, targetWidth: 2560, targetHeight: 2560, correctOrientation: true, saveToGallery: settings.value.photosToGallery, editable: 'no' }); if (!r.webPath) return null; blob = await (await fetch(r.webPath)).blob(); } catch (e: any) { if (/cancel|no image/i.test(e?.message ?? '')) return null; throw e; } }
  if (!blob) return null; return store(blob, 'live', Date.now(), f && f.acc < 100 && Date.now() - f.t < 12e4 ? { lng: f.lng, lat: f.lat } : null);
}
export async function pick(): Promise<Blob[]> {
  if (native()) { const { Camera } = await import('@capacitor/camera'); try { const r = await Camera.chooseFromGallery({ allowMultipleSelection: true, limit: 60, includeMetadata: true } as any); return Promise.all(r.results.filter((x) => x.webPath).map(async (x) => (await fetch(x.webPath!)).blob())); } catch (e: any) { if (/cancel/i.test(e?.message ?? '')) return []; throw e; } }
  return new Promise((ok) => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true; i.onchange = () => ok([...(i.files ?? [])]); i.addEventListener('cancel', () => ok([])); i.click(); });
}
/** Photos from the gallery: matched to the tour by capture time or GPS. Returns how many fit nowhere. */
export async function addToTour(tour: Tour, blobs: Blob[]): Promise<{ added: number; unplaced: number }> {
  let added = 0, unplaced = 0; const have = new Set((await db.photosOf(tour.id)).map((p) => p.t)), ids: string[] = [];
  for (const b of blobs) { const x = readExif(await b.slice(0, 262144).arrayBuffer()), t = x.time ?? (b instanceof File ? b.lastModified : Date.now()); if (x.time && have.has(t)) continue; const pos = placeOnTrack(tour.points, { t: x.time ?? t, lng: x.lng, lat: x.lat }); if (!pos) unplaced++; const m = await store(b, tour.id, t, pos); ids.push(m.id); have.add(t); added++; }
  await db.put('tours', { ...tour, photoIds: [...tour.photoIds, ...ids] }); return { added, unplaced };
}
export async function remove(p: PhotoMeta) { await db.del('photos', p.id); await db.del('blobs', p.id); photoTick.value++; }
const urls = new Map<string, string>();
export async function photoUrl(id: string, thumb = false): Promise<string> { const k = `${id}${thumb ? 't' : ''}`; const u = urls.get(k); if (u) return u; const b = await db.get('blobs', id); if (!b) return ''; const n = URL.createObjectURL(thumb ? b.thumb ?? b.blob : b.blob); urls.set(k, n); if (urls.size > 160) { const f = urls.keys().next().value!; URL.revokeObjectURL(urls.get(f)!); urls.delete(f); } return n; }
export const near = (a: { lng: number; lat: number }, b: { lng: number; lat: number }, m: number) => dist(a, b) <= m;
export const photosNow = () => db.photosOf('live');
