import type { LngLat, Rest, Sport, TourStats, TrackPoint } from '../types';

const R = 6371008.8, rad = Math.PI / 180;
type P = { lng: number; lat: number };

export function dist(a: P, b: P): number {
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}
export function bearing(a: P, b: P): number {
  const y = Math.sin((b.lng - a.lng) * rad) * Math.cos(b.lat * rad);
  const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lng - a.lng) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}
/** Signed difference of two headings, -180..180. */
export const turn = (from: number, to: number) => ((to - from + 540) % 360) - 180;

/** Distance from the start for every point, in metres. Recording gaps do not count. */
export function cumulative(pts: TrackPoint[]): number[] {
  const out = new Array<number>(pts.length); let s = 0;
  for (let i = 0; i < pts.length; i++) { if (i && !pts[i].gap) s += dist(pts[i - 1], pts[i]); out[i] = s; }
  return out;
}

/** Ascent and descent with a threshold, so GPS and DEM noise is not counted as climbing. */
export function climb(pts: TrackPoint[], threshold = 5): { up: number; down: number; max?: number; min?: number } {
  let ref: number | undefined, up = 0, down = 0, max: number | undefined, min: number | undefined;
  const e = smoothEle(pts);
  for (const v of e) {
    if (v === undefined) continue;
    if (max === undefined || v > max) max = v;
    if (min === undefined || v < min) min = v;
    if (ref === undefined) { ref = v; continue; }
    const d = v - ref;
    if (d >= threshold) { up += d; ref = v; } else if (d <= -threshold) { down -= d; ref = v; }
  }
  return { up: Math.round(up), down: Math.round(down), max, min };
}
export function smoothEle(pts: TrackPoint[]): (number | undefined)[] {
  return pts.map((p, i) => {
    if (p.ele === undefined) return undefined;
    let s = 0, n = 0;
    for (let j = Math.max(0, i - 2); j <= Math.min(pts.length - 1, i + 2); j++) { const v = pts[j].ele; if (v !== undefined) { s += v; n++; } }
    return s / n;
  });
}

/** Speeds in the style of DIN 33466: horizontal km/h, climb m/h, descent m/h. */
const PACE: Record<Sport, [number, number, number]> = { hike: [4, 300, 500], run: [8, 700, 1000], mtb: [14, 600, 2500], gravel: [20, 700, 4000], road: [25, 800, 6000], ski: [4, 400, 1500] };
/** Walking or riding time in seconds, without breaks. `fitness` 1 = normal, above 1 = faster. */
export function duration(distance: number, up: number, down: number, sport: Sport, fitness = 1): number {
  const [v, u, d] = PACE[sport];
  const flat = distance / 1000 / v, vert = up / u + down / d;
  return (Math.max(flat, vert) + Math.min(flat, vert) / 2) * 3600 / fitness;
}

export function bounds(pts: P[]): [number, number, number, number] | null {
  if (!pts.length) return null;
  let w = 180, s = 90, e = -180, n = -90;
  for (const p of pts) { if (p.lng < w) w = p.lng; if (p.lng > e) e = p.lng; if (p.lat < s) s = p.lat; if (p.lat > n) n = p.lat; }
  return [w, s, e, n];
}

/** Points along a line, never further apart than `step` metres. */
export function* walk(line: P[], step: number): Generator<P> {
  if (line.length) yield line[0]; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(dist(a, b) / step)); for (let k = 1; k <= n; k++) yield { lng: a.lng + (b.lng - a.lng) * k / n, lat: a.lat + (b.lat - a.lat) * k / n }; }
}
/** Metres as degrees at this latitude. */
export const degrees = (m: number, lat: number): [number, number] => { const y = m / 111195; return [y / Math.max(.05, Math.cos(lat * rad)), y]; };

export interface Snap { index: number; frac: number; distance: number; along: number; lng: number; lat: number }
/** Nearest place on a line. `from`/`to` limit the search, so crossing paths do not make the position jump. */
export function snap(pts: TrackPoint[], cum: number[], p: P, from = 0, to = pts.length - 1): Snap | null {
  if (!pts.length) return null;
  if (pts.length === 1) return { index: 0, frac: 0, distance: dist(pts[0], p), along: 0, lng: pts[0].lng, lat: pts[0].lat };
  const kx = Math.cos(p.lat * rad); let best: Snap | null = null;
  for (let i = Math.max(0, from); i < Math.min(pts.length - 1, to); i++) {
    const a = pts[i], b = pts[i + 1], bx = (b.lng - a.lng) * kx, by = b.lat - a.lat, px = (p.lng - a.lng) * kx, py = p.lat - a.lat, l = bx * bx + by * by;
    const f = l ? Math.min(1, Math.max(0, (px * bx + py * by) / l)) : 0;
    const q = { lng: a.lng + (b.lng - a.lng) * f, lat: a.lat + (b.lat - a.lat) * f }, d = dist(q, p);
    if (!best || d < best.distance) best = { index: i, frac: f, distance: d, along: cum[i] + (cum[i + 1] - cum[i]) * f, ...q };
  }
  return best;
}
/** Point at a distance along the line. */
export function pointAt(pts: TrackPoint[], cum: number[], m: number): TrackPoint {
  if (m <= 0 || pts.length < 2) return pts[0];
  if (m >= cum[cum.length - 1]) return pts[pts.length - 1];
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= m) lo = mid; else hi = mid; }
  const a = pts[lo], b = pts[hi], f = (m - cum[lo]) / (cum[hi] - cum[lo] || 1), mix = (x?: number, y?: number) => x === undefined || y === undefined ? x ?? y : x + (y - x) * f;
  return { lng: a.lng + (b.lng - a.lng) * f, lat: a.lat + (b.lat - a.lat) * f, ele: mix(a.ele, b.ele), t: mix(a.t, b.t), h: mix(a.h, b.h) };
}

/** Douglas-Peucker in metres, iterative so long tracks do not overflow the stack. */
export function simplify<T extends TrackPoint>(pts: T[], tol: number): T[] {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const kx = Math.cos(pts[0].lat * rad) * R * rad, ky = R * rad, stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!; let m = 0, k = -1;
    const ax = pts[a].lng * kx, ay = pts[a].lat * ky, dx = pts[b].lng * kx - ax, dy = pts[b].lat * ky - ay, l = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const x = pts[i].lng * kx - ax, y = pts[i].lat * ky - ay, f = l ? Math.min(1, Math.max(0, (x * dx + y * dy) / l)) : 0, d = Math.hypot(x - f * dx, y - f * dy);
      if (d > m) { m = d; k = i; }
    }
    if (m > tol && k > 0) { keep[k] = 1; stack.push([a, k], [k, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Breaks: stays within `radius` metres for at least `minMs`. Six hours or more counts as a night. */
export function findRests(pts: TrackPoint[], minMs = 5 * 60e3, radius = 40): Rest[] {
  const out: Rest[] = []; let i = 0;
  while (i < pts.length - 1) {
    const a = pts[i]; if (a.t === undefined) { i++; continue; }
    let j = i + 1; while (j < pts.length && dist(a, pts[j]) <= radius) j++;
    const last = pts[Math.min(j, pts.length) - 1];
    const next = pts[j];
    // a paused recording leaves a time gap between two neighbouring points
    const end = next?.gap && next.t !== undefined && dist(last, next) < 200 ? next.t : last.t ?? a.t;
    if (end - a.t >= minMs) { out.push({ start: a.t, end, lng: a.lng, lat: a.lat, kind: end - a.t >= 6 * 3600e3 ? 'night' : 'rest' }); i = Math.max(j, i + 1); } else i++;
  }
  return out;
}

export function tourStats(pts: TrackPoint[], opts: { weight?: number; sport?: Sport } = {}): TourStats {
  const cum = cumulative(pts), distance = cum[cum.length - 1] ?? 0, c = climb(pts), t0 = pts.find((p) => p.t !== undefined)?.t, t1 = [...pts].reverse().find((p) => p.t !== undefined)?.t;
  let moving = 0, maxSpeed = 0, hs = 0, hn = 0, hm = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]; if (a.t === undefined || b.t === undefined || b.gap) continue;
    const dt = (b.t - a.t) / 1000, d = cum[i] - cum[i - 1]; if (dt <= 0) continue;
    const v = d / dt; if (v > 0.25 && dt < 120) moving += dt;
    if (dt >= 2 && v < 35 && v > maxSpeed) maxSpeed = v;
  }
  for (const p of pts) if (p.h && p.h > 25 && p.h < 240) { hs += p.h; hn++; if (p.h > hm) hm = p.h; }
  const elapsed = t0 !== undefined && t1 !== undefined ? (t1 - t0) / 1000 : 0;
  const out: TourStats = { distance, ascent: c.up, descent: c.down, moving, elapsed, paused: Math.max(0, elapsed - moving), max: c.max, min: c.min, avgSpeed: moving ? distance / moving : 0, maxSpeed };
  if (hn) { out.hrAvg = Math.round(hs / hn); out.hrMax = Math.round(hm); }
  if (opts.weight) out.kcal = calories(out, opts.weight, opts.sport ?? 'hike');
  return out;
}
/** Rough energy use from distance and climbing (Pandolf-style constants, rounded to 10 kcal). */
export function calories(s: Pick<TourStats, 'distance' | 'ascent'>, kg: number, sport: Sport): number {
  const perKm = { hike: 0.75, run: 1, ski: 0.9, mtb: 0.45, gravel: 0.33, road: 0.28 }[sport];
  return Math.round((perKm * kg * s.distance / 1000 + kg * 9.81 * s.ascent / 4184 / 0.22) / 10) * 10;
}
export const toLine = (pts: P[]): LngLat[] => pts.map((p) => [p.lng, p.lat]);

/** Cuts the first and last metres off, to hide home addresses when sharing. */
export function trimEnds(pts: TrackPoint[], m: number): TrackPoint[] {
  const cum = cumulative(pts), total = cum[cum.length - 1] ?? 0; if (total <= 2 * m) return [];
  return [pointAt(pts, cum, m), ...pts.filter((_, i) => cum[i] > m && cum[i] < total - m), pointAt(pts, cum, total - m)];
}
