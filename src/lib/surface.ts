import { cumulative, pointAt } from './geo';
import type { Parts, TrackPoint } from '../types';

/** What the ground of a line is made of, as stretches: each entry ends at so many metres from the start. */
export const SURFACES = ['paved', 'gravel', 'path', 'other'] as const;
export type Surface = (typeof SURFACES)[number];
/** Joins neighbouring stretches of the same kind. */
export function merge(p: Parts): Parts { const out: Parts = []; for (const [end, s] of p) { const l = out[out.length - 1]; if (l && l[1] === s) l[0] = end; else if (end > (l?.[0] ?? 0)) out.push([end, s]); } return out; }
export function sums(p: Parts): Record<string, number> { const o: Record<string, number> = {}; let a = 0; for (const [end, s] of p) { o[s] = (o[s] ?? 0) + end - a; a = end; } return o; }
export function reversed(p: Parts): Parts { const total = p[p.length - 1]?.[0] ?? 0; return merge(p.map(([, s], i) => [total - (p[i - 1]?.[0] ?? 0), s] as [number, string]).reverse()); }
/** Cuts a line where the ground changes, with a shared point on both sides so no gap shows on the map. */
export function split(pts: TrackPoint[], parts?: Parts): { s: string; points: TrackPoint[] }[] {
  if (!parts?.length || pts.length < 2) return [{ s: '', points: pts }];
  const cum = cumulative(pts), out: { s: string; points: TrackPoint[] }[] = []; let k = 0, cur: TrackPoint[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    while (k < parts.length - 1 && parts[k][0] < cum[i]) { if (parts[k][0] > cum[i - 1] && !pts[i].gap) cur.push(pointAt(pts, cum, parts[k][0])); const l = cur[cur.length - 1]; out.push({ s: parts[k][1], points: cur }); cur = [{ ...l, gap: undefined }]; k++; }
    cur.push(pts[i]);
  }
  out.push({ s: parts[k][1], points: cur }); return out.filter((x) => x.points.length > 1);
}
