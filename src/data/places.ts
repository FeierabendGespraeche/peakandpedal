import type { Place, PlaceKind } from '../types';
import * as db from '../lib/db';
import { request } from '../lib/net';

/**
 * Huts, shelters, water, food and transit come from OpenStreetMap.
 * First choice is the weekly feed built by this repository (one download for everybody),
 * then a public Overpass server. Every cell is stored with its age and refreshed by itself.
 */
export const CELL = 0.25;
export const FEED = (import.meta.env?.VITE_FEED_URL ?? '').replace(/\/$/, '');
const OVERPASS = (import.meta.env?.VITE_OVERPASS_URLS ?? 'https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter').split(',');
export const FRESH = 7 * 864e5;
export type Cell = { x: number; y: number };
export const cellKey = (c: Cell) => `p:${c.x}_${c.y}`;
export const cellAt = (lng: number, lat: number): Cell => ({ x: Math.floor(lng / CELL), y: Math.floor(lat / CELL) });
export const cellBox = (c: Cell): [number, number, number, number] => [c.x * CELL, c.y * CELL, (c.x + 1) * CELL, (c.y + 1) * CELL];
export function cellsIn([w, s, e, n]: [number, number, number, number], max = 6): Cell[] {
  const a = cellAt(w, s), b = cellAt(e, n), out: Cell[] = []; if ((b.x - a.x + 1) * (b.y - a.y + 1) > max) return [];
  for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) out.push({ x, y }); return out;
}
export const query = (c: Cell) => queryBox(cellBox(c));
export function queryBox([w, s, e, n]: [number, number, number, number], timeout = 25): string {
  const b = `(${s},${w},${n},${e})`;
  return `[out:json][timeout:${timeout}];(nwr["tourism"~"^(alpine_hut|wilderness_hut|viewpoint)$"]${b};nwr["amenity"~"^(shelter|drinking_water|restaurant|cafe|biergarten|pharmacy|hospital)$"]${b};node["natural"~"^(spring|peak)$"]${b};nwr["man_made"~"^(water_tap|water_well)$"]["drinking_water"="yes"]${b};node["emergency"~"^(phone|defibrillator|mountain_rescue)$"]${b};nwr["shop"~"^(supermarket|convenience|bicycle|farm)$"]${b};node["highway"="bus_stop"]["name"]${b};nwr["railway"~"^(station|halt)$"]${b};nwr["aerialway"="station"]["name"]${b};);out center tags qt;`;
}
const KEEP = ['name:de', 'name:en', 'ele', 'phone', 'contact:phone', 'website', 'contact:website', 'email', 'opening_hours', 'operator', 'capacity', 'beds', 'winter_room', 'drinking_water', 'fireplace', 'shelter_type', 'access', 'fee', 'reservation', 'seasonal', 'intermittent', 'internet_access', 'cuisine', 'shop', 'amenity', 'tourism', 'natural', 'emergency', 'highway', 'railway', 'aerialway', 'man_made', 'check_date', 'description', 'wheelchair', 'dog', 'addr:street', 'addr:housenumber', 'addr:city'];
export function kindOf(t: Record<string, string>): PlaceKind | null {
  if (t.access === 'private') return null;
  if (t.tourism === 'alpine_hut') return 'hut';
  if (t.tourism === 'wilderness_hut') return 'shelter';
  if (t.amenity === 'shelter') return ['public_transport', 'picnic_shelter', 'changing_rooms', 'field_shelter'].includes(t.shelter_type) ? null : 'shelter';
  if (t.emergency || t.amenity === 'pharmacy' || t.amenity === 'hospital') return 'medical';
  if (t.amenity === 'drinking_water' || t.natural === 'spring' || t.man_made) return t.drinking_water === 'no' && t.natural !== 'spring' ? null : 'water';
  if (t.natural === 'peak') return t.name ? 'peak' : null;
  if (t.tourism === 'viewpoint') return 'view';
  if (t.highway === 'bus_stop' || t.railway || t.aerialway) return 'transit';
  if (t.shop || ['restaurant', 'cafe', 'biergarten'].includes(t.amenity)) return 'food';
  return null;
}
/** Water that must be treated: springs and wells without an explicit "drinking water" tag. */
export const waterState = (p: Place): 'yes' | 'no' | 'unknown' => p.tags.amenity === 'drinking_water' || p.tags.drinking_water === 'yes' ? 'yes' : p.tags.drinking_water === 'no' ? 'no' : 'unknown';
export const phoneOf = (p: Place) => (p.tags.phone ?? p.tags['contact:phone'])?.split(';')[0].trim();
export function webOf(p: Place): string | undefined { const w = (p.tags.website ?? p.tags['contact:website'])?.split(';')[0].trim(); if (!w) return undefined; const u = /^https?:\/\//i.test(w) ? w : `https://${w}`; try { return new URL(u).href; } catch { return undefined; } }
export const osmUrl = (p: Place) => `https://www.openstreetmap.org/${{ n: 'node', w: 'way', r: 'relation' }[p.id[0]]}/${p.id.slice(1)}`;

export function toPlace(e: any): Place | null {
  const t = e.tags ?? {}, kind = kindOf(t), lng = e.lon ?? e.center?.lon, lat = e.lat ?? e.center?.lat; if (!kind || typeof lng !== 'number' || typeof lat !== 'number') return null;
  const tags: Record<string, string> = {}; for (const k of KEEP) if (t[k]) tags[k] = String(t[k]).slice(0, 300);
  const ele = parseFloat(t.ele), p: Place = { id: `${e.type[0]}${e.id}`, kind, lng: +lng.toFixed(6), lat: +lat.toFixed(6), name: t.name ?? '', tags }; if (Number.isFinite(ele)) p.ele = Math.round(ele); if (t.check_date) p.checked = t.check_date; return p;
}
let queue: Promise<unknown> = Promise.resolve(), blockedUntil = 0;
/** One Overpass request at a time, and a pause after the server says it is busy. */
async function overpass(q: string): Promise<any> {
  const run = async () => { if (Date.now() < blockedUntil) throw new Error('net.busy'); let last: unknown; for (const u of OVERPASS) { try { return await request(u.trim(), { method: 'POST', body: `data=${encodeURIComponent(q)}`, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 40000, tries: 1 }); } catch (e) { last = e; } } blockedUntil = Date.now() + 60e3; throw last; };
  const p = queue.then(run, run); queue = p.catch(() => undefined); return p;
}
export { overpass };

async function fetchCell(c: Cell): Promise<{ places: Place[]; t: number }> {
  if (FEED) try { const r = await request<{ t: number; places: Place[] }>(`${FEED}/places/${c.x}_${c.y}.json`, { tries: 1 }); if (Array.isArray(r.places)) return { places: r.places, t: r.t }; } catch { /* not in the feed: ask Overpass */ }
  const r = await overpass(query(c)); if (!Array.isArray(r?.elements)) throw new Error('net.format'); if (r.remark && !r.elements.length) throw new Error('net.busy');
  return { places: r.elements.map(toPlace).filter(Boolean) as Place[], t: Date.now() };
}
const running = new Map<string, Promise<Place[]>>();
/** Stored places at once; fetches when they are missing or older than a week. A failed update keeps the old data. */
export async function placesIn(c: Cell, opts: { force?: boolean; onUpdate?: (p: Place[]) => void } = {}): Promise<{ places: Place[]; t: number; stale: boolean }> {
  const k = cellKey(c), have = await db.get('cells', k), old = !have || Date.now() - have.t > FRESH;
  const load = () => { let p = running.get(k); if (!p) { p = fetchCell(c).then(async (r) => { await db.put('cells', { key: k, t: Date.now(), places: r.places }); return r.places; }).finally(() => running.delete(k)); running.set(k, p); } return p; };
  if (!have || opts.force) { try { const places = await load(); return { places, t: Date.now(), stale: false }; } catch (e) { if (have) return { places: have.places ?? [], t: have.t, stale: true }; throw e; } }
  if (old) load().then((p) => opts.onUpdate?.(p)).catch(() => undefined);
  return { places: have.places ?? [], t: have.t, stale: old };
}
/** Places along a route within `m` metres, sorted by the distance walked. Used by planning and navigation. */
export async function storedPlaces(bbox: [number, number, number, number]): Promise<{ places: Place[]; missing: Cell[] }> {
  const cs = cellsIn(bbox, 40), out: Place[] = [], missing: Cell[] = []; for (const c of cs) { const h = await db.get('cells', cellKey(c)); if (h) out.push(...(h.places ?? [])); else missing.push(c); }
  return { places: out.filter((p) => p.lng >= bbox[0] && p.lng <= bbox[2] && p.lat >= bbox[1] && p.lat <= bbox[3]), missing };
}
export async function refreshStored(limit = 12): Promise<number> {
  const old = (await db.all('cells')).filter((c) => c.key.startsWith('p:') && Date.now() - c.t > FRESH).sort((a, b) => a.t - b.t).slice(0, limit); let n = 0;
  for (const o of old) { const [x, y] = o.key.slice(2).split('_').map(Number); const r = await placesIn({ x, y }, { force: true }).catch(() => null); if (!r || r.stale) break; n++; }
  return n;
}
