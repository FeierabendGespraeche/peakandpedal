import { batch, computed, signal } from '@preact/signals';
import * as db from '../lib/db';
import { climb, cumulative, duration } from '../lib/geo';
import { settings } from '../lib/settings';
import { explain, t } from '../lib/i18n';
import { reversed, sums as ground } from '../lib/surface';
import type { Hurdle, Parts, Place, Route, RouteOrigin, Sport, TrackPoint, Waypoint } from '../types';
import { calculate, direct as straight, shapeCues, type Cue } from '../data/routing';
import type { RouteWithCues } from '../rec/nav';
import { withHeights } from '../map/tiles';
import { placesIn, storedAlong } from '../data/places';
import { along, type Along } from '../data/along';

export const sport = signal<Sport>(settings.value.mode === 'bike' ? 'gravel' : 'hike');
export const via = signal<Waypoint[]>([]);
/** A destination chosen before there is a start. */
export const goal = signal<Waypoint | null>(null);
export const points = signal<TrackPoint[]>([]);
export const cues = signal<Cue[]>([]);
export const info = signal<{ surface: Record<string, number>; parts?: Parts; sac?: number; ropes: boolean; hurdles?: Hurdle[] }>({ surface: {}, ropes: false });
export const busy = signal(false), error = signal(''), isDirect = signal(false);
export const id = signal<string | null>(null), name = signal(''), date = signal(''), origin = signal<RouteOrigin>('planned'), source = signal('');
export const onWay = signal<Along[]>([]), wayMissing = signal(false);
/** Places picked by hand, to take along offline. While `marking`, a tap on the map picks instead of adding a stop; it names where one came from. */
export const marks = signal<Place[]>([]), marking = signal<'' | 'plan' | 'offline'>('');
export const isMarked = (id: string) => marks.value.some((m) => m.id === id);
export const toggleMark = (p: Place) => { const on = !isMarked(p.id); marks.value = on ? [...marks.value, p] : marks.value.filter((m) => m.id !== p.id); if (id.value) save().catch(() => undefined); return on; };
/** A route from a file keeps its own line: rerouting it would change where it leads. */
export const fixed = computed(() => via.value.length === 0 && points.value.length > 1);
export const sums = computed(() => { const p = points.value, c = climb(p), cum = cumulative(p), d = cum[cum.length - 1] ?? 0; return { d, ...c, t: duration(d, c.up, c.down, sport.value, settings.value.fitness) }; });

let stop: AbortController | null = null, timer: ReturnType<typeof setTimeout>;
function changed() { clearTimeout(timer); stop?.abort(); error.value = ''; if (via.value.length < 2) { batch(() => { points.value = []; cues.value = []; busy.value = false; onWay.value = []; isDirect.value = false; }); return; } busy.value = true; timer = setTimeout(route, 250); }
async function route() {
  const s = stop = new AbortController(), v = via.value; try { const r = await calculate(v, sport.value, s.signal, settings.value.alpine); if (s.signal.aborted) return; batch(() => { points.value = r.points; cues.value = r.cues; info.value = { surface: r.surface, parts: r.parts, sac: r.sac, ropes: r.ropes, hurdles: r.hurdles }; isDirect.value = false; busy.value = false; }); lookAlong(); }
  catch (e: any) { if (s.signal.aborted || e?.name === 'AbortError') return; batch(() => { busy.value = false; error.value = e?.message === 'net.server' ? t('plan.fail') : explain(e); points.value = []; cues.value = []; }); }
}
export const recalc = changed;
export async function drawDirect() { const p = await withHeights(straight(via.value)); batch(() => { points.value = p; cues.value = shapeCues(p); info.value = { surface: {}, ropes: false }; isDirect.value = true; error.value = ''; }); lookAlong(); }
export async function lookAlong() {
  const p = points.value; if (p.length < 2) { onWay.value = []; return; } const use = async () => { const r = await storedAlong(p, 700); if (points.value === p) { onWay.value = along(p, r.places); wayMissing.value = r.missing.length > 0; } return r; };
  const r = await use(); for (const c of r.missing.slice(0, 6)) { try { await placesIn(c); } catch { break; } if (points.value !== p) return; } if (r.missing.length) await use();
}
export const addPoint = (w: Waypoint) => { if (fixed.value) return; const g = via.value.length ? null : goal.value; batch(() => { via.value = [...via.value, w, ...(g ? [g] : [])]; goal.value = null; }); changed(); };
export const addStart = (w: Waypoint) => via.value.length ? (via.value = [w, ...via.value], changed()) : addPoint(w);
export type Slot = 'start' | 'end' | 'stop' | number;
/** Puts a place found by text where it was asked for, in whatever order people fill in the fields. */
export const setPoint = (s: Slot, w: Waypoint) => { const n = via.value.length; if (s === 'stop') insertPoint(w); else if (s === 'start') n ? movePoint(0, w) : addPoint(w); else if (s === 'end') n > 1 ? movePoint(n - 1, w) : n ? addPoint(w) : goal.value = w; else movePoint(s, w); };
/** Puts a point between the two it lies closest to, not simply at the end. */
export const insertPoint = (w: Waypoint) => { const v = via.value; if (v.length < 2) return addPoint(w); let best = 1, cost = Infinity; const d = (a: Waypoint, b: Waypoint) => Math.hypot((a.lng - b.lng) * Math.cos(a.lat * Math.PI / 180), a.lat - b.lat); for (let i = 1; i < v.length; i++) { const c = d(v[i - 1], w) + d(w, v[i]) - d(v[i - 1], v[i]); if (c < cost) { cost = c; best = i; } } via.value = [...v.slice(0, best), w, ...v.slice(best)]; changed(); };
export const movePoint = (i: number, w: Waypoint) => { via.value = via.value.map((x, j) => j === i ? w : x); changed(); };
/** Without its start, a route of two keeps the destination as destination. */
export const removePoint = (i: number) => { const v = via.value; batch(() => { goal.value = i === 0 && v.length === 2 ? v[1] : null; via.value = goal.value ? [] : v.filter((_, j) => j !== i); }); changed(); };
export const raisePoint = (i: number) => { const v = via.value.slice(); if (i < 1) return; [v[i - 1], v[i]] = [v[i], v[i - 1]]; via.value = v; changed(); };
export const reverse = () => { if (fixed.value) { const p = points.value.map(({ t: _t, gap: _g, ...x }) => x).reverse(); batch(() => { points.value = p; cues.value = shapeCues(p); info.value = { ...info.value, parts: info.value.parts && reversed(info.value.parts), hurdles: info.value.hurdles?.map((h) => ({ ...h, at: Math.max(0, sums.value.d - h.at - (h.len ?? 0)) })).reverse() }; }); lookAlong(); return; } via.value = [...via.value].reverse(); changed(); };
export const closeLoop = () => { const v = via.value; if (v.length > 1) { via.value = [...v, { ...v[0] }]; changed(); } };
export const setSport = (s: Sport) => { sport.value = s; if (!fixed.value) changed(); };
export function clear() { stop?.abort(); clearTimeout(timer); batch(() => { via.value = []; goal.value = null; points.value = []; cues.value = []; info.value = { surface: {}, ropes: false }; busy.value = false; error.value = ''; isDirect.value = false; id.value = null; name.value = ''; date.value = ''; origin.value = 'planned'; source.value = ''; onWay.value = []; marks.value = []; marking.value = ''; }); }
export function open(r: RouteWithCues) { clear(); batch(() => { sport.value = r.sport; via.value = r.via.length > 1 ? r.via : []; points.value = r.points; cues.value = r.cues ?? shapeCues(r.points); info.value = { surface: r.surface ?? {}, parts: r.parts, ropes: false, hurdles: r.hurdles }; id.value = r.id; name.value = r.name; date.value = r.date ?? ''; origin.value = r.origin; source.value = r.source ?? ''; marks.value = r.marks ?? []; }); lookAlong(); }
export async function openLine(n: string, p: TrackPoint[], s: Sport, o: RouteOrigin, src = '', parts?: Parts) { const pts = await withHeights(p.map(({ t: _t, h: _h, ...x }) => x)); clear(); batch(() => { sport.value = s; points.value = pts; cues.value = shapeCues(pts); name.value = n; origin.value = o; source.value = src; if (parts?.length) info.value = { surface: ground(parts), parts, ropes: false }; }); lookAlong(); }
export function current(): RouteWithCues { const now = Date.now(), v = via.value; return { id: id.value ?? db.uid(), name: name.value || [v[0]?.name, v[v.length - 1]?.name].filter((x) => x && x !== t('plan.here')).join(' – ') || t('plan.title'), sport: sport.value, points: points.value, via: v, origin: origin.value, source: source.value || undefined, created: now, updated: now, date: date.value || undefined, surface: info.value.surface, parts: info.value.parts, hurdles: info.value.hurdles, cues: cues.value, seen: true, ...(marks.value.length ? { marks: marks.value } : {}) }; }
export async function save(n?: string): Promise<Route> { const r = current(); if (n) r.name = n; const h = await db.get('routes', r.id); if (h) r.created = h.created; await db.put('routes', r); id.value = r.id; name.value = r.name; return r; }
