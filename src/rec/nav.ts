import { bearing, cumulative, duration, pointAt, snap, turn } from '../lib/geo';
import type { Route, Sport, TrackPoint } from '../types';
import type { Cue } from '../data/routing';

export interface NavState { index: number; along: number; off: number; offSince?: number; offRoute: boolean; wrongWay: boolean; back: number; finished: boolean; said: string[]; next?: { cue: Cue; at: number; dist: number }; left: number; up: number; down: number; eta: number; heading: number }
export interface Prepared { points: TrackPoint[]; cum: number[]; up: number[]; down: number[]; cues: { cue: Cue; at: number }[]; total: number }
export function prepare(points: TrackPoint[], cues: Cue[] = []): Prepared {
  const pts = points.map((p) => ({ ...p, gap: undefined })), cum = cumulative(pts), up: number[] = [0], down: number[] = [0]; let ref = pts[0]?.ele;
  for (let i = 1; i < pts.length; i++) { let u = 0, d = 0; const e = pts[i].ele; if (e !== undefined) { ref ??= e; if (e - ref >= 5) { u = e - ref; ref = e; } else if (ref - e >= 5) { d = ref - e; ref = e; } } up.push(up[i - 1] + u); down.push(down[i - 1] + d); }
  return { points: pts, cum, up, down, total: cum[cum.length - 1] ?? 0, cues: cues.filter((c) => c.i > 0 && c.i < pts.length).map((c) => ({ cue: c, at: cum[c.i] })).sort((a, b) => a.at - b.at) };
}
export const start = (): NavState => ({ index: 0, along: 0, off: 0, offRoute: false, wrongWay: false, back: 0, finished: false, said: [], left: 0, up: 0, down: 0, eta: 0, heading: 0 });
export type NavEvent = { type: 'turn'; turn: number; dist: number } | { type: 'off'; dist: number } | { type: 'on' } | { type: 'wrong' } | { type: 'finish' };

export function step(p: Prepared, s: NavState, pos: { lng: number; lat: number; acc: number; t: number; speed?: number }, o: { sport: Sport; offDist: number; fitness: number }): { s: NavState; events: NavEvent[] } {
  const events: NavEvent[] = []; if (p.points.length < 2) return { s, events };
  // look near the last position first: loops and there-and-back routes cross themselves
  const lo = Math.max(0, s.index - 40), hi = Math.min(p.points.length - 1, s.index + 160); let near = snap(p.points, p.cum, pos, lo, hi)!;
  if (near.distance > Math.max(60, o.offDist)) { const far = snap(p.points, p.cum, pos)!; if (far.distance < near.distance - 25) near = far; }
  const limit = o.offDist + Math.min(30, pos.acc * .6), off = near.distance > limit, fast = o.sport === 'road' || o.sport === 'gravel' || o.sport === 'mtb';
  const offSince = off ? s.offSince ?? pos.t : undefined, offRoute = off && pos.t - offSince! >= 8000;
  if (offRoute && !s.offRoute) events.push({ type: 'off', dist: near.distance }); if (!off && s.offRoute) events.push({ type: 'on' });
  let back = s.back; const moved = near.along - s.along; if (!off) back = moved < -4 ? back - moved : moved > 4 ? 0 : back; const wrongWay = back > 80; if (wrongWay && !s.wrongWay) events.push({ type: 'wrong' });
  const along = off ? s.along : near.along, index = off ? s.index : near.index, ahead = p.cues.find((c) => c.at > along + 6), said = s.said.slice();
  const next = ahead && { cue: ahead.cue, at: ahead.at, dist: ahead.at - along };
  if (next && !off) { const v = pos.speed && pos.speed > .5 ? pos.speed : fast ? 5 : 1.2, near_ = Math.max(fast ? 60 : 25, v * 12), id = `${next.cue.i}`; if (next.dist <= near_ && !said.includes(id)) { said.push(id); events.push({ type: 'turn', turn: next.cue.turn, dist: next.dist }); } }
  const left = p.total - along, up = p.up[p.up.length - 1] - p.up[index], down = p.down[p.down.length - 1] - p.down[index];
  const finished = s.finished || (left < 25 && near.distance < 40 && s.along > p.total * .5) || (left < 25 && near.distance < 40 && p.total < 200); if (finished && !s.finished) events.push({ type: 'finish' });
  const q = pointAt(p.points, p.cum, Math.min(p.total, along + 30));
  return { s: { index, along, off: near.distance, offSince, offRoute, wrongWay, back, finished, said: said.slice(-30), next, left, up, down, eta: pos.t + duration(left, up, down, o.sport, o.fitness) * 1000, heading: bearing(near, q) }, events };
}
/** Time of arrival at a point of the route. */
export const etaAt = (p: Prepared, s: NavState, at: number, now: number, o: { sport: Sport; fitness: number }) => { let i = p.cum.findIndex((c) => c >= at); if (i < 0) i = p.cum.length - 1; return now + duration(Math.max(0, at - s.along), Math.max(0, p.up[i] - p.up[s.index]), Math.max(0, p.down[i] - p.down[s.index]), o.sport, o.fitness) * 1000; };
export type TurnKind = 'straight' | 'slightLeft' | 'left' | 'sharpLeft' | 'slightRight' | 'right' | 'sharpRight' | 'back';
export const turnKind = (t: number): TurnKind => { const a = Math.abs(t); return a < 20 ? 'straight' : a >= 160 ? 'back' : `${a < 50 ? 'slight' : a > 120 ? 'sharp' : ''}${t < 0 ? 'Left' : 'Right'}`.replace(/^[LR]/, (c) => c.toLowerCase()) as TurnKind; };
export const relative = (heading: number, to: number) => turn(heading, to);
export type RouteWithCues = Route & { cues?: Cue[] };
