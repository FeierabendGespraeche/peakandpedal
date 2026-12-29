import { landAt } from './land';
import { plain } from './ireland';
import type { Trail } from '../types';

/** In North America and New Zealand most trails in OpenStreetMap are no routes, only paths with a name. Paths with the same name that touch are one trail. */
type Box = [number, number, number, number]; type Tags = Record<string, string | undefined>;
interface Way { id: number; name: string; tags: Tags; box: Box; len: number }
const MARGIN = 5000, NEAR = .0006, WAYS = '["highway"~"^(path|footway|bridleway|cycleway|track)$"]', NOT = /\b(road|street|avenue|drive|lane|sidewalk|crosswalk|driveway|parking|alley|highway|rd|st|fr|fs|nfsr)\b/i,
  // approaches of climbers, closed paths and ski trails are no hikes
  NOHIKE = /\b(climb\w*|approach|descent|closed|abandoned|decommissioned|ski|nordic|snowshoe|snowmobile|snomo)\b/i;
export const usesNames = ([w, s, e, n]: Box) => ['US', 'CA', 'NZ'].includes(landAt((w + e) / 2, (s + n) / 2) ?? '');
const wider = ([w, s, e, n]: Box): Box => { const y = MARGIN / 111_195, x = y / Math.cos((s + n) / 2 * Math.PI / 180); return [w - x, s - y, e + x, n + y]; };
/** One more part for a question to the server: boundaries first, then the length of the same paths. */
export const namedQuery = (b: Box) => { const [w, s, e, n] = wider(b).map((v) => +v.toFixed(4)); return `way${WAYS}["name"](${s},${w},${n},${e})->.a;.a out tags bb 2500;.a convert w ::id=id(),_len=length();out 2500;`; };
const meets = (a: Box, b: Box, d = 0) => a[0] - d <= b[2] && a[2] + d >= b[0] && a[1] - d <= b[3] && a[3] + d >= b[1];
export function namedTrails(elements: any[], view: Box, routes: Trail[]): Trail[] {
  const len = new Map<number, number>(), ways: Way[] = [], [W, S, E, N] = wider(view); for (const e of elements) if (e.type === 'w') len.set(Number(e.id), parseFloat(e.tags?._len ?? '') || 0);
  for (const e of elements) { const g: Tags = e.tags ?? {}, b = e.bounds; if (e.type !== 'way' || !b || !g.name || NOT.test(g.name) || NOHIKE.test(g.name) || /^(demanding|difficult)_alpine/.test(g.sac_scale ?? '') || g.trail_visibility === 'no' || g.footway === 'sidewalk' || g.footway === 'crossing' || g.access === 'private' || g.access === 'no' || (g.highway === 'track' && !/\b(trail|track|path|loop|route|walk|way)\b/i.test(g.name))) continue; ways.push({ id: e.id, name: g.name, tags: g, box: [b.minlon, b.minlat, b.maxlon, b.maxlat], len: len.get(e.id) ?? 0 }); }
  const names = new Map<string, Way[]>(), taken = new Set(routes.map((r) => plain(r.name))), out: Trail[] = []; for (const w of ways) names.set(w.name, [...names.get(w.name) ?? [], w]);
  for (const [name, all] of names) {
    if (taken.has(plain(name)) && plain(name)) continue; const left = new Set(all);
    while (left.size) {
      const first = left.values().next().value!, group = [first]; left.delete(first); for (let i = 0; i < group.length; i++) for (const w of left) if (meets(group[i].box, w.box, NEAR)) { group.push(w); left.delete(w); }
      if (!group.some((w) => meets(w.box, view))) continue; const total = group.reduce((a, w) => a + w.len, 0), open = group.some((w) => w.box[0] < W || w.box[1] < S || w.box[2] > E || w.box[3] > N); if (total < 400) continue;
      const share = (f: (t: Tags) => boolean) => group.reduce((a, w) => a + (f(w.tags) ? w.len : 0), 0) > total / 2, wheels = share((t) => t.highway === 'cycleway'), rough = share((t) => !!t['mtb:scale'] || !!t['mtb:scale:imba'] || (/^(yes|designated)$/.test(t.bicycle ?? '') && !/^(yes|designated)$/.test(t.foot ?? 'yes'))), kind = wheels ? 'bicycle' : rough ? 'mtb' : 'hiking';
      // a trail that leaves the wider surroundings is longer than what is known of it, so no length is shown
      out.push({ id: `w:${Math.min(...group.map((w) => w.id))}`, ways: group.map((w) => w.id), name, kind, network: 'lwn', ...(open ? { open: true } : { distance: total }), fit: kind === 'hiking' ? ['hike'] : kind === 'mtb' ? ['mtb'] : [] });
    }
  }
  return out;
}
/** The course of such a trail. One that goes on beyond the surroundings is followed by its name. */
export const waysQuery = (x: Trail) => { const all = `way(id:${x.ways!.join(',')})`; return x.open ? `${all};complete(25){way${WAYS}["name"=${JSON.stringify(x.name)}](around:60);};out geom;` : `${all};out geom;`; };
