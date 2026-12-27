import { overpass } from './places';
import { dist } from '../lib/geo';
import type { LngLat, TrackPoint, Trail } from '../types';

/** Marked hiking, cycling and mountain bike routes from OpenStreetMap relations. */
export function kindOfRoute(r: string): Trail['kind'] { return r === 'bicycle' ? 'bicycle' : r === 'mtb' ? 'mtb' : 'hiking'; }
export async function trailsAround(b: [number, number, number, number], mode: 'foot' | 'bike'): Promise<Trail[]> {
  const re = mode === 'bike' ? 'bicycle|mtb' : 'hiking|foot', r = await overpass(`[out:json][timeout:25];rel["type"="route"]["route"~"^(${re})$"](${b[1]},${b[0]},${b[3]},${b[2]});out tags 80;`);
  return (r.elements ?? []).map((e: any) => ({ id: String(e.id), name: e.tags?.name ?? e.tags?.ref ?? '', ref: e.tags?.ref, kind: kindOfRoute(e.tags?.route), network: e.tags?.network, distance: parseFloat(e.tags?.distance) * 1000 || undefined, website: e.tags?.website, lines: [] })).filter((t: Trail) => t.name).sort((a: Trail, c: Trail) => rank(a) - rank(c) || a.name.localeCompare(c.name));
}
const rank = (t: Trail) => ({ lwn: 0, lcn: 0, rwn: 1, rcn: 1, nwn: 2, ncn: 2, iwn: 3, icn: 3 })[t.network ?? ''] ?? 1;
export async function trailShape(id: string): Promise<LngLat[][]> {
  if (!/^\d+$/.test(id)) throw new Error('net.format');
  const r = await overpass(`[out:json][timeout:25];rel(${id});out geom;`), rel = r.elements?.[0]; if (!rel) throw new Error('net.format');
  return (rel.members ?? []).filter((m: any) => m.type === 'way' && m.geometry && !/alternat|excursion|approach|connection/.test(m.role ?? '')).map((m: any) => m.geometry.filter(Boolean).map((g: any) => [g.lon, g.lat] as LngLat)).filter((l: LngLat[]) => l.length > 1);
}
/** Joins the ways of a relation into one line. Pieces that do not touch start a new part. */
export function stitch(lines: LngLat[][]): TrackPoint[] {
  const p = (c: LngLat) => ({ lng: c[0], lat: c[1] }), rest = lines.map((l) => l.slice()), out: LngLat[][] = []; if (!rest.length) return [];
  let cur = rest.shift()!;
  while (rest.length) {
    const end = p(cur[cur.length - 1]), start = p(cur[0]); let best = -1, how = 0, bd = 60;
    rest.forEach((l, i) => { const c: [number, number][] = [[dist(end, p(l[0])), 1], [dist(end, p(l[l.length - 1])), 2], [dist(start, p(l[l.length - 1])), 3], [dist(start, p(l[0])), 4]]; for (const [d, h] of c) if (d < bd - 1e-6) { bd = d; best = i; how = h; } });
    if (best < 0) { out.push(cur); cur = rest.shift()!; continue; }
    const l = rest.splice(best, 1)[0]; if (how === 1) cur = cur.concat(l.slice(1)); else if (how === 2) cur = cur.concat(l.reverse().slice(1)); else if (how === 3) cur = l.concat(cur.slice(1)); else cur = l.reverse().concat(cur.slice(1));
  }
  out.push(cur); out.sort((a, b) => b.length - a.length);
  return out.flatMap((l, i) => l.map((c, j) => ({ ...p(c), ...(i && !j ? { gap: true } : {}) })));
}
