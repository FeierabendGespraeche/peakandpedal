import type { Hurdle, Parts, Sport, TrackPoint, Waypoint } from '../types';
import { merge } from '../lib/surface';
import { request, NetError } from '../lib/net';
import { bearing, cumulative, dist, pointAt, turn } from '../lib/geo';

/** Route calculation by BRouter (open source, OpenStreetMap data). The address can be changed at build time. */
const BASE = (import.meta.env?.VITE_BROUTER_URL ?? 'https://brouter.de/brouter').replace(/\/$/, '');
const PROFILES: Record<Sport, string[]> = { hike: ['hiking-mountain'], run: ['hiking-mountain'], ski: ['hiking-mountain'], mtb: ['mtb', 'trekking'], gravel: ['gravel', 'trekking'], road: ['fastbike', 'trekking'] };
export interface Cue { i: number; turn: number }
export interface Routed { points: TrackPoint[]; cues: Cue[]; surface: Record<string, number>; parts: Parts; sac?: number; ropes: boolean; steps: boolean; hurdles: Hurdle[] }
/** `alpine` lets the route use paths up to T5. Without it BRouter stays at T3 and rather makes a detour. */
export function url(via: Waypoint[], profile: string, alpine = false) { return `${BASE}?lonlats=${via.map((v) => `${v.lng.toFixed(6)},${v.lat.toFixed(6)}`).join('|')}&profile=${profile}&alternativeidx=0&format=geojson&timode=2${alpine && profile === 'hiking-mountain' ? '&profile:SAC_scale_limit=5' : ''}`; }
const HINT: Record<number, number> = { 2: -90, 3: -45, 4: -130, 5: 90, 6: 45, 7: 130, 8: -20, 9: 20, 10: -180, 11: 180, 12: 180, 14: 90, 15: -90, 17: -30, 18: 30 };
const SAC: Record<string, number> = { hiking: 1, strolling: 1, mountain_hiking: 2, demanding_mountain_hiking: 3, alpine_hiking: 4, demanding_alpine_hiking: 5, difficult_alpine_hiking: 6 };
export function group(t: Record<string, string>): string {
  const s = t.surface ?? '', h = t.highway ?? '';
  if (/^(asphalt|paved|concrete|paving_stones|sett|cobblestone|metal)/.test(s)) return 'paved';
  if (/^(gravel|fine_gravel|compacted|pebblestone|unpaved)/.test(s) || h === 'track') return 'gravel';
  if (/^(ground|dirt|earth|grass|mud|sand|rock|stone|wood|woodchips|scree)/.test(s) || h === 'path' || h === 'steps') return 'path';
  return ['primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service', 'cycleway'].includes(h) ? 'paved' : 'other';
}
const read = (s: unknown): Record<string, string> => Object.fromEntries(String(s ?? '').split(' ').map((x) => { const j = x.indexOf('='); return [x.slice(0, j), x.slice(j + 1)]; }));
const NODE: Record<string, Hurdle['kind']> = { cycle_barrier: 'chicane', motorcycle_barrier: 'chicane', stile: 'stile', kissing_gate: 'kissing', turnstile: 'kissing', 'full-height_turnstile': 'kissing', wicket_gate: 'kissing', gate: 'gate', swing_gate: 'gate', sliding_gate: 'gate', hampshire_gate: 'gate' };
const stretch = (t: Record<string, string>): Hurdle['kind'] | undefined => t.highway === 'steps' ? 'steps' : t.ford === 'yes' ? 'ford' : t.bicycle === 'dismount' ? 'push' : undefined;
export function parseBrouter(g: any): Routed {
  const f = g?.features?.[0], co = f?.geometry?.coordinates; if (!Array.isArray(co) || co.length < 2) throw new NetError('format');
  const points: TrackPoint[] = co.map((c: number[]) => ({ lng: c[0], lat: c[1], ...(Number.isFinite(c[2]) ? { ele: c[2] } : {}) })), pr = f.properties ?? {}, surface: Record<string, number> = {}; let sac: number | undefined, ropes = false, steps = false, parts: Parts = [], run = 0, hurdles: Hurdle[] = [];
  const m = pr.messages; if (Array.isArray(m) && m.length > 1) {
    const di = m[0].indexOf('Distance'), wi = m[0].indexOf('WayTags'), ni = m[0].indexOf('NodeTags');
    if (di >= 0 && wi >= 0) for (const r of m.slice(1)) { const t = read(r[wi]), g2 = group(t); surface[g2] = (surface[g2] ?? 0) + (+r[di] || 0); parts.push([run += +r[di] || 0, g2]); const s = SAC[t.sac_scale]; if (s && s > (sac ?? 0)) sac = s; if (t.via_ferrata_scale || t.highway === 'via_ferrata' || t.safety_rope === 'yes') ropes = true; if (t.highway === 'steps') steps = true;
      const d = +r[di] || 0, w = stretch(t), n = ni < 0 ? {} as Record<string, string> : read(r[ni]), last = hurdles[hurdles.length - 1], k2 = NODE[n.barrier] ?? (n.ford === 'yes' ? 'ford' as const : undefined);
      if (w) { if (last?.kind === w && last.len !== undefined && Math.abs(last.at + last.len - (run - d)) < 5) last.len += d; else hurdles.push({ kind: w, at: run - d, len: d }); } if (k2 && !(k2 === 'ford' && w === 'ford')) hurdles.push({ kind: k2, at: run });
    }
  }
  // BRouter rounds every stretch: scaled to the drawn line, so the last one ends where the route ends
  const cum = cumulative(points), k = run ? cum[cum.length - 1] / run : 0; parts = merge(parts.map(([e, s]) => [e * k, s])); hurdles = hurdles.filter((h) => h.kind !== 'push' || h.len! >= 30).map((h) => ({ ...h, at: h.at * k, ...(h.len === undefined ? {} : { len: h.len * k }) }));
  const cues: Cue[] = Array.isArray(pr.voicehints) ? pr.voicehints.map((v: number[]) => ({ i: v[0], turn: Number.isFinite(v[4]) && v[4] ? v[4] : HINT[v[1]] ?? 0 })).filter((c: Cue) => c.i > 0 && c.i < points.length && Math.abs(c.turn) >= 15) : [];
  return { points, cues, surface, parts, sac, ropes, steps, hurdles };
}
export async function calculate(via: Waypoint[], sport: Sport, signal?: AbortSignal, alpine = false): Promise<Routed> {
  let last: unknown;
  for (const p of PROFILES[sport]) { try { return parseBrouter(await request(url(via, p, alpine), { timeout: 30000, tries: 2, signal })); } catch (e) { last = e; if (!(e instanceof NetError) || e.code === 'offline' || e.code === 'busy' || e.code === 'timeout') throw e; } }
  throw last;
}
/** Turns from the shape of a line, for imported tracks without instructions. Hairpins on a climb are no junctions. */
export function shapeCues(points: TrackPoint[]): Cue[] {
  const cum = cumulative(points), total = cum[cum.length - 1] ?? 0, out: Cue[] = []; let lastAt = -100;
  for (let i = 1; i < points.length - 1; i++) {
    const at = cum[i]; if (at < 25 || at > total - 25 || at - lastAt < 45) continue;
    const a = pointAt(points, cum, at - 22), b = pointAt(points, cum, at + 22); if (dist(a, points[i]) < 8 || dist(b, points[i]) < 8) continue;
    const t = turn(bearing(a, points[i]), bearing(points[i], b)); if (Math.abs(t) >= 55 && Math.abs(t) <= 135) { out.push({ i, turn: Math.round(t) }); lastAt = at; }
  }
  return out;
}
/** Straight line between points, for ground without mapped paths. */
export function direct(via: Waypoint[]): TrackPoint[] {
  const out: TrackPoint[] = []; for (let i = 1; i < via.length; i++) { const a = via[i - 1], b = via[i], n = Math.max(1, Math.ceil(dist(a, b) / 50)); for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push({ lng: a.lng + (b.lng - a.lng) * k / n, lat: a.lat + (b.lat - a.lat) * k / n }); } return out;
}
