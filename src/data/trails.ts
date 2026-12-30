import { overpass } from './places';
import { group } from './routing';
import { kv } from '../lib/db';
import { climb, cumulative, dist, duration } from '../lib/geo';
import { merge, sums } from '../lib/surface';
import { settings } from '../lib/settings';
import { withHeights } from '../map/tiles';
import { join } from './ireland';
import { officialLines, officialTrails } from './official';
import { namedQuery, namedTrails, usesNames, waysQuery } from './named';
import { lang } from '../lib/i18n';
import type { Parts, Sport, TrackPoint, Trail } from '../types';

/** Marked hiking, running, cycling, mountain bike and ski routes from OpenStreetMap relations. */
type Tags = Record<string, string | undefined>;
export function kindOfRoute(t: Tags): Trail['kind'] | null {
  switch (t.route) {
    case 'bicycle': return 'bicycle'; case 'mtb': return 'mtb'; case 'running': case 'fitness_trail': return 'running'; case 'ski': return 'ski';
    case 'piste': { const p = t['piste:type'] ?? ''; return /skitour|nordic/.test(p) ? 'ski' : /hike|snow_shoe/.test(p) ? 'hiking' : null; } // no downhill runs or toboggan tracks
    default: return 'hiking';
  }
}
const SAC: Record<string, number> = { hiking: 1, strolling: 1, mountain_hiking: 2, demanding_mountain_hiking: 3, alpine_hiking: 4, demanding_alpine_hiking: 5, difficult_alpine_hiking: 6 };
/** The sports a trail suits, best one first. Empty for a cycle route whose ground is not known yet. */
export function suits(kind: Trail['kind'], x?: { ground: Record<string, number>; sac: number; distance: number; up: number }): Sport[] {
  if (kind === 'ski') return ['ski']; if (kind === 'running') return ['run', 'hike'];
  const all = x ? Object.entries(x.ground).reduce((a, [k, v]) => k === 'other' ? a : a + v, 0) : 0, share = (k: string) => all ? (x!.ground[k] ?? 0) / all : 0;
  if (kind === 'hiking') return x && x.sac <= 1 && x.distance >= 2000 && x.distance <= 30000 && x.up / x.distance < .06 ? ['hike', 'run'] : ['hike'];
  if (kind === 'mtb') return all && share('path') < .05 ? ['mtb', 'gravel'] : ['mtb'];
  if (!all) return []; if (share('paved') >= .95) return ['road', 'gravel']; return share('path') > .2 ? ['mtb', 'gravel'] : ['gravel', 'mtb'];
}
const metres = (s?: string) => { const n = parseFloat((s ?? '').replace(',', '.')); return n > 0 ? n * (/\d\s*m$/.test(s!) ? 1 : 1000) : undefined; };
const rank = (t: Trail) => ({ lwn: 0, lcn: 0, rwn: 1, rcn: 1, nwn: 2, ncn: 2, iwn: 3, icn: 3 })[t.network ?? ''] ?? 1;
const place = (s: string) => s.replace(/^\((.*)\)$/, '$1').trim();
/** Two thirds of the Swiss routes and most of the Norwegian ones carry no name, but say where they lead. A short number stands on the signs, so it stays. */
export function nameOf(t: Tags): string | undefined {
  const own = t.name ?? t[`name:${lang()}`] ?? t['osmc:name'] ?? t['name:en']; if (own) return own; const a = place(t.from ?? ''), b = place(t.to ?? ''), stops = (t.destinations ?? '').split(';').map((x) => x.trim()).filter((x) => x && !/^(žst\.?|bus|aut)$/.test(x)), way = a && b ? a === b ? a : `${a} – ${b}` : stops.length > 1 ? `${stops[0]} – ${stops[stops.length - 1]}` : '';
  return way ? /^\d{1,4}[a-z]?$/i.test(t.ref ?? '') ? `${t.ref}, ${way}` : way : t.ref ?? ((t.description ?? '').length > 3 && t.description!.length <= 60 ? t.description : undefined);
}
export function toTrail(e: any): Trail | null {
  const t: Tags = e.tags ?? {}, kind = kindOfRoute(t), name = nameOf(t); if (!kind || !name) return null; const up = parseFloat(t.ascent ?? ''), len = parseFloat(t._len ?? '');
  return { id: String(e.id), name, ref: t.ref, kind, network: t.network, distance: metres(t.distance) ?? (len > 0 ? len : undefined), ...(up > 0 ? { up } : {}), fit: suits(kind) };
}
/** Several sections or variants with the same name and length look like one entry too many. */
const once = (xs: Trail[]) => { const seen = new Set<string>(); return xs.filter((x) => { const n = `${x.kind}:${x.name}:${x.distance ? Math.round(x.distance / 500) : x.id}`; if (seen.has(n)) return false; seen.add(n); return true; }); };
export async function trailsAround(b: [number, number, number, number], mode: 'foot' | 'bike'): Promise<Trail[]> {
  // the server measures the length itself, so the list needs no geometry
  const [r, extra] = await Promise.all([overpass(`[out:json][timeout:25];rel["type"="route"]["route"~"^(hiking|foot|walking|running|fitness_trail|bicycle|mtb|ski|piste)$"](${b[1]},${b[0]},${b[3]},${b[2]});convert r ::=::,::id=id(),_len=length();out 240;${usesNames(b) ? namedQuery(b) : ''}`), officialTrails(b)]);
  const other = (t: Trail) => (['bicycle', 'mtb'].includes(t.kind) === (mode === 'bike') ? 0 : 1) + (t.kind === 'ski' ? .5 : 0), routes = once((r.elements ?? []).filter((e: any) => !/^w/.test(e.type)).map(toTrail).filter(Boolean) as Trail[]), xs = join(usesNames(b) ? [...routes, ...namedTrails(r.elements ?? [], b, routes)] : routes, extra);
  return (await Promise.all(xs.map(async (t) => ({ ...t, ...await known(t.id) })))).sort((a, c) => other(a) - other(c) || rank(a) - rank(c) || a.name.localeCompare(c.name, undefined, { numeric: true }));
}

/** One question for all sports on foot and one for all bikes, so changing the sport asks nothing new. */
const WALK = 'hiking|foot|walking|running|fitness_trail', RIDE = 'bicycle|mtb', FOR: Record<Sport, string> = { hike: WALK, run: WALK, mtb: RIDE, gravel: RIDE, road: RIDE, ski: 'ski|piste' };
const asked = new Map<string, { t: number; xs: Trail[] }>();
/** Everything marked in a part of the map that could suit one sport. The length comes from the server, so most routes can be ruled out without their course. */
export async function ideasAround(b: [number, number, number, number], sport: Sport): Promise<Trail[]> {
  const max = ['hike', 'run', 'ski'].includes(sport) ? 61_000 : 163_000, k = `${FOR[sport]}:${b.map((v) => v.toFixed(3)).join()}`; let h = asked.get(k);
  if (!h || Date.now() - h.t > 36e5) {
    const [r, extra] = await Promise.all([overpass(`[out:json][timeout:25];rel["type"="route"]["route"~"^(${FOR[sport]})$"](${b[1]},${b[0]},${b[3]},${b[2]})(if:length()>800&&length()<${max});convert r ::=::,::id=id(),_len=length();out 400;${sport !== 'ski' && usesNames(b) ? namedQuery(b) : ''}`), sport === 'ski' ? [] : officialTrails(b)]), own = (r.elements ?? []).filter((e: any) => !/^w/.test(e.type)).map(toTrail).filter(Boolean) as Trail[], foot = FOR[sport] === WALK;
    h = { t: Date.now(), xs: join([...own.filter((x) => (x.kind !== 'ski') === (sport !== 'ski')), ...sport !== 'ski' && usesNames(b) ? namedTrails(r.elements ?? [], b, own).filter((x) => (x.kind === 'hiking') === foot && x.distance! > 800 && x.distance! < max) : []].filter((x) => x.distance), extra.filter((x) => (x.kind === 'hiking') === foot && x.distance! > 800 && x.distance! < max)) }; asked.set(k, h); if (asked.size > 20) asked.delete(asked.keys().next().value!);
  }
  const seen = new Set<string>(); return h.xs.filter((x) => (x.kind !== 'hiking' || sport !== 'ski') && (x.kind !== 'mtb' || sport !== 'road')).filter((x) => { const n = `${x.name}:${Math.round(x.distance! / 500)}`; if (seen.has(n)) return false; seen.add(n); return true; });
}
/** Best first: uses most of the time there is, local before long-distance, a real name before a bare number. */
export const ideaScore = (x: Trail, max: number, foot: boolean) => { const want = max ? max * .62 : foot ? 11_000 : 38_000; return Math.abs(x.distance! - want) / want + rank(x) * .15 + (/\p{L}{4}/u.test(x.name) ? 0 : .5); };

type Cut = (number | string | undefined)[];
/** Joins the ways of a relation into one line. Pieces that do not touch start a new part. A third value is the ground of the way. */
export function stitch(lines: Cut[][]): (TrackPoint & { s?: string })[] {
  const p = (c: Cut) => ({ lng: c[0] as number, lat: c[1] as number, ...(c[2] ? { s: c[2] as string } : {}) }), rest = lines.map((l) => l.slice()), out: Cut[][] = []; if (!rest.length) return [];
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
export const partsOf = (pts: (TrackPoint & { s?: string })[]): Parts => { const cum = cumulative(pts); return pts.some((p) => p.s && p.s !== 'other') ? merge(pts.slice(1).map((p, i) => [cum[i + 1], p.s ?? 'other'] as [number, string])) : []; };

export interface Shape { points: TrackPoint[]; parts: Parts }
type Facts = Pick<Trail, 'up' | 'down' | 'fit' | 'distance'>;
const shapes = new Map<string, Shape>(), done = new Map<string, Facts>(), KEEP = 60 * 864e5;
const known = async (id: string): Promise<Partial<Facts>> => { const k = await kv.get<{ t: number; f: Facts }>(`trail:${id}`).catch(() => undefined); return k && Date.now() - k.t < KEEP ? k.f : {}; };
/** Longer trails show their length only: their whole course would be a large download for one line in a list. */
export const LONG = 60000;
export const wantsFacts = (t: Trail) => t.down === undefined && !!t.distance && t.distance <= LONG;
/** Climb and descent of every connected piece on its own, so a jump between two pieces is not counted as a climb. */
function climbs(points: TrackPoint[]) { let up = 0, down = 0, from = 0; for (let i = 1; i <= points.length; i++) if (i === points.length || points[i].gap) { const c = climb(points.slice(from, i)); up += c.up; down += c.down; from = i; } return { up, down }; }
const own = (x: Trail) => /^(ie|se|sco|pne):/.test(x.id);
/** Tours in the Écrins are high mountain country, so nobody is sent running there. A trail of a public body: its course comes from there, the heights from the terrain. Numbers can change there, so nothing is stored for long. */
async function register(x: Trail): Promise<Trail> {
  if (shapes.has(x.id) && done.has(x.id)) return { ...x, ...done.get(x.id) }; const line = stitch((await officialLines(x.id)).filter((l) => l.length > 1)); if (line.length < 2) return { ...x, down: 0 };
  const points = await withHeights(line), length = cumulative(points).at(-1) ?? 0, { up, down } = climbs(points), f: Facts = { distance: x.distance ?? length, up: x.up ?? Math.round(up), down: Math.round(down), fit: x.id.startsWith('pne:') ? x.fit : x.kind === 'hiking' ? suits('hiking', { ground: {}, sac: 1, distance: length, up }) : x.fit }; shapes.set(x.id, { points, parts: [] }); done.set(x.id, f); return { ...x, ...f };
}
/** Course, ground, climbing and best sport of a few trails with one question to the server. */
export async function facts(xs: Trail[]): Promise<Trail[]> {
  if (!xs.length || xs.some((x) => !/^(\d+$|w:\d+$|ie:|se:|sco:|pne:)/.test(x.id))) return xs;
  if (xs.some((x) => own(x))) { const got = new Map((await facts(xs.filter((x) => !own(x)))).map((x) => [x.id, x])); for (const x of xs) if (own(x)) got.set(x.id, await register(x)); return xs.map((x) => got.get(x.id) ?? x); }
  const have = (x: Trail) => shapes.has(x.id) && done.has(x.id); if (xs.some(have)) { const got = new Map((await facts(xs.filter((x) => !have(x)))).map((x) => [x.id, x])); return xs.map((x) => got.get(x.id) ?? { ...x, ...done.get(x.id) }); }
  const rs = xs.filter((x) => !x.ways), r = await overpass(`[out:json][timeout:25];${rs.length ? `rel(id:${rs.map((x) => x.id).join(',')});out geom;way(r);out tags;` : ''}${xs.filter((x) => x.ways).map(waysQuery).join('')}`), ways = new Map<number, Tags>(), rels = new Map<string, any>();
  for (const e of r.elements ?? []) if (e.type === 'way') ways.set(e.id, e.tags ?? {}); else if (e.type === 'relation') rels.set(String(e.id), e);
  const drawn = new Map<number, any>((r.elements ?? []).filter((e: any) => e.type === 'way' && e.geometry).map((e: any) => [e.id, e])), followed = [...drawn.values()].map((e) => e.id as number).filter((id) => !xs.some((x) => x.ways?.includes(id)));
  for (const x of xs) if (x.ways) rels.set(x.id, { members: [...x.ways, ...x.open ? followed.filter((id) => drawn.get(id).tags?.name === x.name) : []].filter((id) => drawn.has(id)).map((ref) => ({ type: 'way', ref, geometry: drawn.get(ref).geometry })) });
  const out: Trail[] = [];
  for (const x of xs) {
    const rel = rels.get(x.id), used = (rel?.members ?? []).filter((m: any) => m.type === 'way' && m.geometry && !/alternat|excursion|approach|connection/.test(m.role ?? '')); if (!used.length) { out.push({ ...x, down: 0 }); continue; }
    const line = stitch(used.map((m: any) => { const s = ways.has(m.ref) ? group(ways.get(m.ref) as Record<string, string>) : undefined; return m.geometry.filter(Boolean).map((g: any) => [g.lon, g.lat, s]); }).filter((l: Cut[]) => l.length > 1)); if (line.length < 2) { out.push({ ...x, down: 0 }); continue; }
    const parts = partsOf(line), points = await withHeights(line.map(({ s: _s, ...p }) => p)), cum = cumulative(points), length = cum[cum.length - 1] ?? 0; shapes.set(x.id, { points, parts }); if (shapes.size > 90) shapes.delete(shapes.keys().next().value!);
    const { up, down } = climbs(points);
    const sac = Math.max(SAC[rel.tags?.sac_scale] ?? 0, ...used.map((m: any) => SAC[ways.get(m.ref)?.sac_scale ?? ''] ?? 0)), distance = x.distance && Math.abs(x.distance - length) < length * .15 ? x.distance : length;
    const f: Facts = { distance, up: x.up ?? Math.round(up), down: Math.round(down), fit: suits(x.kind, { ground: sums(parts), sac, distance, up }) }; if (points.some((p) => p.ele !== undefined)) await kv.set(`trail:${x.id}`, { t: Date.now(), f }).catch(() => undefined); else { delete f.up; f.down = 0; } done.set(x.id, f); out.push({ ...x, ...f });
  }
  return out;
}
export const hasShape = (id: string) => shapes.has(id);
export async function shapeOf(x: Trail): Promise<Trail & Shape> { const have = shapes.get(x.id), y = have ? x : (await facts([x]))[0], s = shapes.get(x.id); if (!s) throw new Error('net.format'); return { ...y, ...s }; }
/** Time for the sport the trail suits best, or nothing while its climbing is unknown. */
export const timeOf = (t: Trail): number | undefined => t.distance && t.up !== undefined ? duration(t.distance, t.up, t.down || t.up, t.fit[0] ?? 'gravel', settings.value.fitness) : undefined;
