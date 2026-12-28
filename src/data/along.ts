import { bounds, cumulative, snap } from '../lib/geo';
import type { Place, PlaceKind, TrackPoint } from '../types';

export interface Along { place: Place; at: number; off: number }
/** Places near a route with their position on it. */
export function along(points: TrackPoint[], places: Place[], reach: Partial<Record<PlaceKind, number>> = {}): Along[] {
  const cum = cumulative(points), b = bounds(points); if (!b) return []; const R: Record<PlaceKind, number> = { hut: 250, shelter: 300, water: 120, food: 150, transit: 200, peak: 60, view: 60, medical: 300, toilet: 120, camp: 250, bike: 150, nature: 150, guide: -1, ...reach }, out: Along[] = [];
  for (const p of places) {
    const r = R[p.kind], d = r / 70000; if (p.lng < b[0] - d || p.lng > b[2] + d || p.lat < b[1] - d || p.lat > b[3] + d) continue;
    const s = snap(points, cum, p); if (s && s.distance <= r) out.push({ place: p, at: s.along, off: s.distance });
  }
  return out.sort((a, b2) => a.at - b2.at);
}
/** Longest stretch without one of the given kinds, start and end included. */
export function longestGap(total: number, xs: Along[], kinds: PlaceKind[]): { from: number; to: number } {
  const at = [0, ...xs.filter((x) => kinds.includes(x.place.kind)).map((x) => x.at), total]; let g = { from: 0, to: 0 }; for (let i = 1; i < at.length; i++) if (at[i] - at[i - 1] > g.to - g.from) g = { from: at[i - 1], to: at[i] }; return g;
}
