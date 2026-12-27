import { dist } from '../lib/geo';
import type { TrackPoint } from '../types';

export interface Fix { lng: number; lat: number; acc: number; ele?: number; t: number; speed?: number; heading?: number }
export type RecState = 'idle' | 'recording' | 'paused';
export interface Live { distance: number; up: number; down: number; moving: number; ref?: number; last?: TrackPoint; ele?: number; auto: boolean; still: number; stillSince?: number; odd?: { p: TrackPoint; n: number } }
export const fresh = (): Live => ({ distance: 0, up: 0, down: 0, moving: 0, auto: false, still: 0 });

/**
 * Decides whether a GPS fix joins the track. Drops poor fixes, impossible jumps and jitter while standing.
 * Pure, so it can be tested without a phone.
 */
export function accept(s: Live, f: Fix, o: { autoPause: boolean; gap?: boolean; max?: number } = { autoPause: true }): { s: Live; point?: TrackPoint } {
  if (!Number.isFinite(f.lng) || !Number.isFinite(f.lat) || f.acc > 50) return { s };
  const p: TrackPoint = { lng: +f.lng.toFixed(6), lat: +f.lat.toFixed(6), t: f.t, acc: Math.round(f.acc) }; if (f.ele !== undefined) p.ele = Math.round(f.ele * 10) / 10;
  const a = s.last; if (!a || o.gap) { if (o.gap && a) p.gap = true; return { s: { ...s, last: p, ele: p.ele ?? s.ele, ref: s.ref ?? p.ele, auto: false, stillSince: undefined }, point: p }; }
  const dt = (f.t - a.t!) / 1000; if (dt <= 0) return { s };
  const d = dist(a, p), v = d / dt, max = o.max ?? 45;
  if (v > max || (v > max / 3 && d > 60 && f.speed !== undefined && f.speed < v / 3)) {
    // one stray fix is dropped; three that agree with each other mean the first position was wrong
    const near = s.odd && dist(s.odd.p, p) <= Math.max(60, max * (f.t - s.odd.p.t!) / 1000), n = near ? s.odd!.n + 1 : 1; if (n < 4) return { s: { ...s, odd: { p, n } } };
    p.gap = true; return { s: { ...s, odd: undefined, last: p, ele: p.ele ?? s.ele, ref: p.ele ?? s.ref, auto: false, still: 0, stillSince: undefined }, point: p };
  }
  const min = Math.max(3, Math.min(12, f.acc * .5));
  if (d < min) { const since = s.stillSince ?? a.t!, still = (f.t - since) / 1000; return { s: { ...s, stillSince: since, still, auto: o.autoPause && still > 25, ele: p.ele ?? s.ele } }; }
  // smoothed height with a 5 m threshold, the same rule as for the finished tour
  let { ref, up, down } = s; const ele = p.ele === undefined ? s.ele : s.ele === undefined ? p.ele : s.ele + (p.ele - s.ele) * .3;
  if (ele !== undefined) { ref ??= ele; if (ele - ref >= 5) { up += ele - ref; ref = ele; } else if (ref - ele >= 5) { down += ref - ele; ref = ele; } }
  const standing = s.stillSince !== undefined && (f.t - s.stillSince) / 1000 > 25;
  return { s: { ...s, odd: undefined, distance: s.distance + d, moving: s.moving + (standing ? Math.min(dt, d / 1.1) : Math.min(dt, 120)), up, down, ref, ele, last: p, auto: false, still: 0, stillSince: undefined }, point: p };
}
