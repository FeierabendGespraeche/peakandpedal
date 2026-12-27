import { useMemo, useRef, useState } from 'preact/hooks';
import { cumulative, smoothEle } from '../lib/geo';
import { distance, height, join } from '../lib/units';
import { t } from '../lib/i18n';
import { limitsFor, runs, zone, zoneClass } from '../lib/slope';
import { Icon } from './icons';
import type { Sport, TrackPoint } from '../types';

export interface Mark { at: number; label: string; kind?: 'photo' | 'spot'; onClick?: () => void }
/** Elevation profile, coloured by how steep it is. Drag along it to read distance and height; the map shows the same place. */
export function Profile({ points, marks = [], onPick, at, h = 150, done, sport = 'hike', zones }: { points: TrackPoint[]; marks?: Mark[]; onPick?: (m: number | null) => void; at?: number | null; h?: number; done?: number; sport?: Sport; zones?: boolean }) {
  const g = useMemo(() => {
    const cum = cumulative(points), e = smoothEle(points), total = cum[cum.length - 1] ?? 0, xs = e.map((v, i) => [cum[i], v] as [number, number | undefined]).filter((x): x is [number, number] => x[1] !== undefined); if (xs.length < 2 || !total) return null;
    let lo = 1e9, hi = -1e9; for (const [, v] of xs) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const pad = Math.max(20, (hi - lo) * .08), a = lo - pad, b = Math.max(hi, lo + 60) + pad * .5, n = 220, col: [number, number][] = [];
    // widest value per column so narrow summits stay visible
    let j = 0; for (let i = 0; i <= n; i++) { const d = total * i / n; while (j < xs.length - 2 && xs[j + 1][0] < d) j++; const p = xs[j], q = xs[Math.min(xs.length - 1, j + 1)], f = q[0] > p[0] ? Math.min(1, Math.max(0, (d - p[0]) / (q[0] - p[0]))) : 0; col.push([i / n * 1000, p[1] + (q[1] - p[1]) * f]); }
    const y = (v: number) => (1 - (v - a) / (b - a)) * 100, step = total / n, reach = Math.max(1, Math.round(60 / step)), lim = limitsFor(sport);
    const z = Array.from({ length: n }, (_, i) => { const p = Math.max(0, i + 1 - reach), q = Math.min(n, i + reach); return zone((col[q][1] - col[p][1]) / ((q - p) * step) * 100, lim); }), r = runs(z), len: Record<number, number> = {}; for (const [f, e, k] of r) len[k] = (len[k] ?? 0) + (e - f) * step;
    return { total, col, y, lo, hi, r, len, lim };
  }, [points, sport]);
  const box = useRef<HTMLDivElement>(null), [own, setOwn] = useState<number | null>(null); if (!g) return null;
  const cur = at ?? own, val = (m: number) => g.col[Math.min(220, Math.max(0, Math.round(m / g.total * 220)))][1], line = g.col.map(([x, v], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${g.y(v).toFixed(2)}`).join('');
  const pick = (x: number) => { const r = box.current!.getBoundingClientRect(), m = Math.min(1, Math.max(0, (x - r.left) / r.width)) * g.total; setOwn(m); onPick?.(m); }, out = () => { setOwn(null); onPick?.(null); };
  return <div class={`profile ${marks.some((m) => m.onClick) ? 'marked' : ''}`}><div ref={box} class="pbox" style={{ height: `${h}px` }} role="slider" tabIndex={0} aria-label={t('plan.profile')} aria-valuemin={0} aria-valuemax={Math.round(g.total)} aria-valuenow={Math.round(cur ?? 0)} aria-valuetext={cur !== null && cur !== undefined ? `${join(distance(cur))}, ${join(height(val(cur)))}` : `${join(height(g.lo))} – ${join(height(g.hi))}`}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e.clientX); }} onPointerMove={(e) => { if (e.buttons) pick(e.clientX); }} onPointerUp={out} onPointerCancel={out} onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); const m = Math.min(g.total, Math.max(0, (own ?? 0) + d * g.total / 50)); setOwn(m); onPick?.(m); } }} onBlur={out}>
    <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">{g.r.map(([f, e, k]) => <path class={`area ${zoneClass(k)}`} d={`M${g.col[f][0].toFixed(1)} 100${g.col.slice(f, e + 1).map(([x, v]) => `L${x.toFixed(1)} ${g.y(v).toFixed(2)}`).join('')}L${g.col[e][0].toFixed(1)} 100Z`} key={f} />)}{done !== undefined && <clipPath id="pdone"><rect x="0" y="0" width={done / g.total * 1000} height="100" /></clipPath>}<path class="ln" d={line} vector-effect="non-scaling-stroke" />{done !== undefined && <path class="dn" d={line} clip-path="url(#pdone)" vector-effect="non-scaling-stroke" />}</svg>
    {marks.map((m, i) => { const s = { left: `${m.at / g.total * 100}%`, top: `${g.y(val(m.at))}%` }; return m.onClick ? <button type="button" class={`mk ${m.kind ?? ''}`} style={s} aria-label={m.label} onPointerDown={(e) => e.stopPropagation()} onClick={m.onClick} key={i}>{i + 1}</button> : <i class={`mk ${m.kind ?? ''}`} style={s} title={m.label} key={i} />; })}
    {done !== undefined && <i class="here" style={{ left: `${Math.min(100, done / g.total * 100)}%`, top: `${g.y(val(done))}%` }} />}
    {cur !== null && cur !== undefined && <><i class="cur" style={{ left: `${cur / g.total * 100}%` }} /><output class="tip" style={{ left: `clamp(52px, ${cur / g.total * 100}%, calc(100% - 52px))` }}>{join(distance(cur))} · {join(height(val(cur)))}</output></>}
  </div><div class="pax"><span>{join(height(g.lo))} – {join(height(g.hi))}</span><span>{join(distance(g.total))}</span></div>{zones && <Slopes len={g.len} lim={g.lim} />}</div>;
}
/** How far it climbs and falls in each zone, in the colours of the profile. */
function Slopes({ len, lim }: { len: Record<number, number>; lim: readonly number[] }) {
  const names = lim.map((x, i) => i < 3 ? `${x}–${lim[i + 1]} %` : `> ${x} %`); if (!Object.keys(len).some((k) => +k)) return null;
  return <table class="slope"><thead><tr><th><span class="vh">%</span></th>{names.map((n) => <th scope="col" key={n}>{n}</th>)}</tr></thead><tbody>{[1, -1].map((s) => <tr key={s}><th scope="row" aria-label={t(s > 0 ? 'plan.up' : 'plan.down')}><Icon n={s > 0 ? 'ascend' : 'descend'} s={18} /></th>{[1, 2, 3, 4].map((i) => <td class={len[s * i] ? zoneClass(s * i) : 'no'} key={i}>{len[s * i] ? join(distance(len[s * i])) : '–'}</td>)}</tr>)}</tbody></table>;
}
/** The shape of a track, used where no map picture exists yet. */
export function Shape({ points }: { points: { lng: number; lat: number }[] }) {
  if (points.length < 2) return null; const k = Math.cos(points[0].lat * Math.PI / 180); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const step = Math.max(1, Math.floor(points.length / 160)), xs = points.filter((_, i) => i % step === 0 || i === points.length - 1).map((p) => [p.lng * k, -p.lat]);
  for (const [x, y] of xs) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } const s = 72 / Math.max(c - a, d - b, 1e-6), ox = 50 - (a + c) / 2 * s, oy = 50 - (b + d) / 2 * s;
  return <svg class="shape" viewBox="0 0 100 100" aria-hidden="true"><path d={xs.map(([x, y], i) => `${i ? 'L' : 'M'}${(x * s + ox).toFixed(1)} ${(y * s + oy).toFixed(1)}`).join('')} /></svg>;
}
