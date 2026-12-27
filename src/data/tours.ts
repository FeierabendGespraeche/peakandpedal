import * as db from '../lib/db';
import type { Tour } from '../types';

/** The same outing from two sources: times overlap by most of the shorter one. */
export function duplicateOf(tours: Tour[], c: Pick<Tour, 'start' | 'end' | 'id'> & { stats?: Tour['stats'] }): Tour | undefined {
  return tours.find((t) => { if (t.id === c.id) return true; const over = Math.min(t.end, c.end) - Math.max(t.start, c.start), short = Math.min(t.end - t.start, c.end - c.start); if (short <= 0 || over / short < .6) return false; const a = t.stats.distance, b = c.stats?.distance ?? 0; return !a || !b || Math.min(a, b) / Math.max(a, b) > .6; });
}
/** Keeps the richer track and fills in what it lacks. */
export function merge(a: Tour, b: Tour): Tour {
  const [main, extra] = b.points.length > a.points.length * 1.2 && !a.photoIds.length ? [b, a] : [a, b], pts = main.points.map((p) => ({ ...p }));
  if (!pts.some((p) => p.h) && extra.points.some((p) => p.h)) { const h = extra.points.filter((p) => p.h && p.t); let j = 0; for (const p of pts) { if (!p.t) continue; while (j < h.length - 1 && Math.abs(h[j + 1].t! - p.t) <= Math.abs(h[j].t! - p.t)) j++; if (h[j] && Math.abs(h[j].t! - p.t) < 60e3) p.h = h[j].h; } }
  const s = { ...main.stats }; for (const k of ['hrAvg', 'hrMax', 'kcal'] as const) s[k] ??= extra.stats[k];
  return { ...main, id: a.id, name: a.name, note: a.note ?? b.note, points: pts, stats: s, photoIds: [...new Set([...a.photoIds, ...b.photoIds])], mergedFrom: [...(a.mergedFrom ?? []), b.sourceName ?? b.source] };
}
export async function addTour(t: Tour): Promise<'added' | 'duplicate'> { const d = duplicateOf(await db.all('tours'), t); if (d) { await db.put('tours', merge(d, t)); return 'duplicate'; } await db.put('tours', t); return 'added'; }
export function yearSum(ts: Tour[]) { return { n: ts.length, distance: ts.reduce((a, t) => a + t.stats.distance, 0), ascent: ts.reduce((a, t) => a + t.stats.ascent, 0), months: Array.from({ length: 12 }, (_, m) => ts.filter((t) => new Date(t.start).getMonth() === m).length) }; }
