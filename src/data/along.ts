import { cumulative, degrees, snap } from '../lib/geo';
import type { Place, PlaceKind, TrackPoint } from '../types';

export interface Along { place: Place; at: number; off: number }
/** Places near a route with their position on it. */
export function along(points: TrackPoint[], places: Place[], reach: Partial<Record<PlaceKind, number>> = {}): Along[] {
  if (!points.length) return []; const cum = cumulative(points), R: Record<PlaceKind, number> = { hut: 250, shelter: 300, water: 120, food: 150, transit: 200, peak: 60, view: 60, medical: 300, toilet: 120, camp: 250, bike: 150, nature: 150, guide: -1, ...reach }, out: Along[] = [];
  for (const { place: p, off } of within(points, places, Math.max(...Object.values(R)))) { if (off > R[p.kind] * 1.02) continue; const s = snap(points, cum, p); if (s && s.distance <= R[p.kind]) out.push({ place: p, at: s.along, off: s.distance }); }
  return out.sort((a, b2) => a.at - b2.at);
}
/** Longest stretch without one of the given kinds, start and end included. */
export function longestGap(total: number, xs: Along[], kinds: PlaceKind[]): { from: number; to: number } {
  const at = [0, ...xs.filter((x) => kinds.includes(x.place.kind)).map((x) => x.at), total]; let g = { from: 0, to: 0 }; for (let i = 1; i < at.length; i++) if (at[i] - at[i - 1] > g.to - g.from) g = { from: at[i - 1], to: at[i] }; return g;
}
/** How far every place lies from a line, nearest first, up to `reach` metres. Made for tens of thousands of places: the line is sorted into squares first. */
export function within(line: { lng: number; lat: number }[], places: Place[], reach: number): { place: Place; off: number }[] {
  const G = .04, grid = new Map<string, number[]>(), M = 111195, out: { place: Place; off: number }[] = [];
  for (let i = 0; i < line.length; i++) { const a = line[Math.max(0, i - 1)], b = line[i], [dx, dy] = degrees(reach * 1.01, (a.lat + b.lat) / 2); for (let x = Math.floor((Math.min(a.lng, b.lng) - dx) / G); x <= Math.floor((Math.max(a.lng, b.lng) + dx) / G); x++) for (let y = Math.floor((Math.min(a.lat, b.lat) - dy) / G); y <= Math.floor((Math.max(a.lat, b.lat) + dy) / G); y++) { const k = `${x}_${y}`, l = grid.get(k); l ? l.push(i) : grid.set(k, [i]); } }
  for (const p of places) {
    const l = grid.get(`${Math.floor(p.lng / G)}_${Math.floor(p.lat / G)}`); if (!l) continue; const kx = Math.cos(p.lat * Math.PI / 180) * M; let best = Infinity;
    for (const i of l) { const a = line[Math.max(0, i - 1)], b = line[i], ax = (a.lng - p.lng) * kx, ay = (a.lat - p.lat) * M, vx = (b.lng - a.lng) * kx, vy = (b.lat - a.lat) * M, n = vx * vx + vy * vy, f = n ? Math.max(0, Math.min(1, -(ax * vx + ay * vy) / n)) : 0, d = (ax + f * vx) ** 2 + (ay + f * vy) ** 2; if (d < best) best = d; }
    if (best <= reach * reach) out.push({ place: p, off: Math.sqrt(best) });
  }
  return out.sort((a, b) => a.off - b.off);
}
