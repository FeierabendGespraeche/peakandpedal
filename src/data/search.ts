import { request } from '../lib/net';
import * as db from '../lib/db';
import type { Place, PlaceKind } from '../types';
import { kindOf } from './places';

export interface Hit { id: string; name: string; detail: string; lng: number; lat: number; type?: string; /** what OpenStreetMap calls it, such as amenity=cafe */ tag?: [string, string] }
/** 47.2866 13.7796, 47° 17.193' N 13° 46.776' E, 47°17'11"N 13°46'46"E */
export function parseCoords(s: string): { lat: number; lng: number } | null {
  const q = s.trim().replace(/(\d),(\d)/g, '$1.$2').toUpperCase(); let m = q.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/); const ok = (lat: number, lng: number) => Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null; if (m) return ok(+m[1], +m[2]);
  m = q.match(/^(\d{1,2})\s*°\s*(?:(\d{1,2}(?:\.\d+)?)\s*['′’])?\s*(?:(\d{1,2}(?:\.\d+)?)\s*["″”])?\s*([NS])[\s,;]*(\d{1,3})\s*°\s*(?:(\d{1,2}(?:\.\d+)?)\s*['′’])?\s*(?:(\d{1,2}(?:\.\d+)?)\s*["″”])?\s*([EOW])$/); if (!m) return null;
  const f = (d: string, a?: string, b?: string) => +d + +(a ?? 0) / 60 + +(b ?? 0) / 3600; return ok(f(m[1], m[2], m[3]) * (m[4] === 'S' ? -1 : 1), f(m[5], m[6], m[7]) * (m[8] === 'W' ? -1 : 1));
}
export function parsePhoton(r: any): Hit[] {
  return (r?.features ?? []).map((f: any) => { const p = f.properties ?? {}, c = f.geometry?.coordinates ?? []; return { id: `${String(p.osm_type ?? 'x').toLowerCase()}${p.osm_id}`, name: p.name ?? [p.street, p.housenumber].filter(Boolean).join(' '), detail: [...new Set([p.district, p.city ?? p.county, p.state, p.country].filter((x) => x && x !== p.name))].slice(0, 3).join(', '), lng: c[0], lat: c[1], type: p.osm_value, ...(p.osm_key ? { tag: [String(p.osm_key), String(p.osm_value)] as [string, string] } : {}) }; }).filter((h: Hit) => h.name && Number.isFinite(h.lng));
}
export async function search(q: string, near: { lng: number; lat: number }, lang: string, signal?: AbortSignal): Promise<Hit[]> {
  const c = parseCoords(q); if (c) return [{ id: 'c', name: `${c.lat.toFixed(5)}, ${c.lng.toFixed(5)}`, detail: '', ...c }];
  const local = await searchStored(q);
  try { const r = parsePhoton(await request(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lang=${['de', 'en', 'fr'].includes(lang) ? lang : 'default'}&lat=${near.lat.toFixed(2)}&lon=${near.lng.toFixed(2)}`, { timeout: 10000, tries: 1, signal })); const seen = new Set(local.map((h) => h.name.toLowerCase())); return [...local, ...r.filter((h) => !seen.has(h.name.toLowerCase()))].slice(0, 10); } catch (e) { if (local.length || (e instanceof DOMException && e.name === 'AbortError')) return local; throw e; }
}
/** A hit as a place, so it gets the right pin, facts and picture. `pp` marks it until the full entry is loaded. */
export function placeOf(h: Hit): Place {
  const kind = (h.tag ? kindOf({ name: h.name, [h.tag[0]]: h.tag[1] }) : null) ?? (['hut', 'shelter', 'peak'].includes(h.type ?? '') ? h.type as PlaceKind : 'view');
  return { id: h.id, kind, name: h.name, lng: h.lng, lat: h.lat, tags: { ...(h.tag ? { [h.tag[0]]: h.tag[1] } : {}), pp: 'point', ...(h.detail ? { detail: h.detail } : {}) } };
}
/** Works without a network: names from the places already stored on the phone. */
export async function searchStored(q: string): Promise<Hit[]> {
  const n = q.trim().toLowerCase(); if (n.length < 2) return []; const out: Hit[] = []; for (const c of await db.all('cells')) for (const p of c.places ?? []) if (['hut', 'shelter', 'peak'].includes(p.kind) && p.name.toLowerCase().includes(n)) out.push({ id: p.id, name: p.name, detail: p.ele ? `${p.ele} m` : '', lng: p.lng, lat: p.lat, type: p.kind });
  return [...new Map(out.map((h) => [h.id, h])).values()].sort((a, b) => a.name.length - b.name.length).slice(0, 5);
}
