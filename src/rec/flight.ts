import { bearing, cumulative, pointAt, turn } from '../lib/geo';
import type { TrackPoint } from '../types';

export interface Stop { at: number; ids: string[] }
export interface Frame { phase: 'rise' | 'fly' | 'hold' | 'land'; d: number; k: number; stop?: number }
/** Photos close together share one stop, so the flight does not stutter. */
export function stops(ps: { id: string; at?: number }[], total: number, max = 14): Stop[] {
  const xs = ps.filter((p): p is { id: string; at: number } => p.at !== undefined).sort((a, b) => a.at - b.at), min = Math.max(total * .025, 120), out: Stop[] = [];
  for (const p of xs) { const l = out[out.length - 1]; if (l && p.at - l.at < min) l.ids.push(p.id); else out.push({ at: p.at, ids: [p.id] }); }
  while (out.length > max) { let b = 1; for (let i = 2; i < out.length; i++) if (out[i].at - out[i - 1].at < out[b].at - out[b - 1].at) b = i; out[b - 1].ids.push(...out[b].ids); out.splice(b, 1); } return out;
}
/** Scroll plan in screen heights: stand up, fly, hold at every photo, land. */
export function plan(total: number, st: Stop[]) {
  const seg: { len: number; a: number; b: number; phase: Frame['phase']; stop?: number }[] = [{ len: 1.3, a: 0, b: 0, phase: 'rise' }], fly = Math.min(14, Math.max(5, total / 1500)); let at = 0;
  st.forEach((s, i) => { if (s.at > at) seg.push({ len: Math.max(.5, (s.at - at) / total * fly), a: at, b: s.at, phase: 'fly' }); seg.push({ len: .9, a: s.at, b: s.at, phase: 'hold', stop: i }); at = s.at; });
  if (at < total) seg.push({ len: Math.max(.5, (total - at) / total * fly), a: at, b: total, phase: 'fly' }); seg.push({ len: 1.2, a: total, b: total, phase: 'land' }); const all = seg.reduce((a, s) => a + s.len, 0);
  return { screens: all, frame(p: number): Frame { let x = Math.min(1, Math.max(0, p)) * all; for (const s of seg) { if (x <= s.len || s === seg[seg.length - 1]) { const k = Math.min(1, x / s.len); return { phase: s.phase, d: s.a + (s.b - s.a) * k, k, stop: s.stop }; } x -= s.len; } return { phase: 'land', d: total, k: 1 }; }, /** scroll position for a distance */ find(d: number): number { let x = seg[0].len; for (const s of seg.slice(1)) { if (s.phase === 'fly' && d <= s.b) return (x + (d - s.a) / (s.b - s.a) * s.len) / all; x += s.len; } return 1; } };
}
/** Camera heading along the way, smoothed so switchbacks do not spin the view. */
export function headings(pts: TrackPoint[], n = 240) {
  const cum = cumulative(pts), total = cum[cum.length - 1] || 1, w = Math.max(total * .035, 150), raw: number[] = []; for (let i = 0; i <= n; i++) { const d = total * i / n, a = pointAt(pts, cum, Math.max(0, d - w * .5)), b = pointAt(pts, cum, Math.min(total, d + w)), h = bearing(a, b); raw.push(i ? raw[i - 1] + turn(raw[i - 1], h) : h); }
  let v = raw; for (let r = 0; r < 4; r++) v = v.map((_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 7); j <= Math.min(n, i + 7); j++) { s += v[j]; c++; } return s / c; });
  return (d: number) => { const x = Math.min(1, Math.max(0, d / total)) * n, i = Math.min(n - 1, Math.floor(x)); return v[i] + (v[i + 1] - v[i]) * (x - i); };
}
export const flyZoom = (total: number) => Math.min(14.4, Math.max(11.6, 14.4 - Math.log2(Math.max(1, total / 6000)) * .55));
