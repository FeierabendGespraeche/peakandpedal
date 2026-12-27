import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as db from '../lib/db';
import type { PhotoMeta, Tour, TrackPoint } from '../types';
import { Head, Num, Page } from '../ui/kit';
import { Icon } from '../ui/icons';
import { t } from '../lib/i18n';
import { distance, height, join, time } from '../lib/units';
import { cumulative, pointAt, simplify } from '../lib/geo';
import { canMap, iconSvg, pinEl, PMap } from '../map/pmap';
import { placeOnTrack } from '../rec/photos';
import { flyZoom, headings, plan, stops } from '../rec/flight';
import { bb, Photo } from './Tour';

const ease = (x: number) => x * x * (3 - 2 * x);
export function FlyPage({ id }: { id: string }) {
  const [x, setX] = useState<Tour | null>(null), [photos, setPhotos] = useState<PhotoMeta[]>([]); useEffect(() => { Promise.all([db.get('tours', id), db.photosOf(id)]).then(([a, b]) => { setPhotos(b); setX(a ?? null); }); }, [id]);
  return x && x.points.length > 1 ? <Flight x={x} photos={photos} /> : <Page><Head /></Page>;
}
/** The map stands up and scrolling walks the tour again, with a stop at every photo. */
function Flight({ x, photos }: { x: Tour; photos: PhotoMeta[] }) {
  const pts = useMemo<TrackPoint[]>(() => simplify(x.points, 4), [x]), cum = useMemo(() => cumulative(pts), [pts]), total = cum[cum.length - 1], st = useMemo(() => stops(photos.map((p) => ({ id: p.id, at: (p.at ?? placeOnTrack(x.points, p)?.at ?? undefined) })).map((p) => ({ ...p, at: p.at === undefined ? undefined : Math.min(total, p.at * total / Math.max(1, x.stats.distance)) })), total), [photos]), pl = useMemo(() => plan(total, st), [st]), head = useMemo(() => headings(pts), [pts]);
  const wrap = useRef<HTMLElement>(null), box = useRef<HTMLDivElement>(null), [f, setF] = useState({ d: 0, stop: -1, phase: 'rise', p: 0 }), [play, setPlay] = useState(false), playing = useRef(false), ok = canMap();
  useEffect(() => {
    const el = wrap.current?.closest('.page') as HTMLElement; if (!ok || !box.current || !el) return; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, b = bb(pts), m = new PMap(box.current, { box: b as any, pad: { top: 90, bottom: 190, left: 44, right: 44 }, interactive: false, look: 'topo' }); m.setLine('route', pts); m.terrain(true, 1.35);
    m.setMarks([{ ...pts[0], el: pinEl('start sm', iconSvg('go', 13)) }]); let cam: any = null, p = -1, raf = 0, last = 0, sent = -1, alive = true, held = -2, phase = ''; const z = flyZoom(total);
    m.map.once('load', () => { cam = m.map.cameraForBounds(b as any, { padding: { top: 90, bottom: 190, left: 44, right: 44 } }); });
    const draw = (now: number) => {
      if (!alive) return; raf = requestAnimationFrame(draw); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (playing.current) { el.scrollTop += dt * innerHeight * .42; if (el.scrollTop >= el.scrollHeight - innerHeight - 2) { playing.current = false; setPlay(false); } }
      const goal = Math.min(1, el.scrollTop / Math.max(1, el.scrollHeight - innerHeight)); if (!cam) return; const steps = Math.max(8, st.length * 3 + 6), next = calm ? Math.round(goal * steps) / steps : p < 0 ? goal : p + (goal - p) * (1 - Math.exp(-7 * dt)); if (Math.abs(next - p) < 1e-5) return; p = next;
      const r = pl.frame(p), q = pointAt(pts, cum, r.d), h = head(r.d), c0 = cam.center, over = { lng: c0.lng ?? c0[0], lat: c0.lat ?? c0[1] }, k = r.phase === 'rise' ? ease(r.k) : r.phase === 'land' ? 1 - ease(r.k) : 1, sway = r.phase === 'hold' ? Math.sin(r.k * Math.PI) * 10 : 0;
      m.map.jumpTo({ center: [over.lng + (q.lng - over.lng) * k, over.lat + (q.lat - over.lat) * k], zoom: cam.zoom + (z - cam.zoom) * k, pitch: 68 * k + (r.phase === 'land' ? 38 * (1 - k) : 0), bearing: (h + sway) * k, padding: { top: 0, bottom: innerHeight * .12 * k, left: 0, right: 0 } } as any); m.position(k > .5 ? q : null);
      const hold = r.phase === 'hold' && r.k > .08 && r.k < .92 ? r.stop! : -1; if (Math.abs(r.d - sent) > total / 500 || hold !== held || r.phase !== phase) { sent = r.d; held = hold; phase = r.phase; const i = cum.findIndex((c) => c >= r.d); m.setLine('track', r.d > 1 ? [...pts.slice(0, Math.max(1, i)), q] : []); setF({ d: r.d, stop: hold, phase: r.phase, p }); }
    }; raf = requestAnimationFrame(draw); const stop = () => { if (playing.current) { playing.current = false; setPlay(false); } }; el.addEventListener('wheel', stop, { passive: true }); el.addEventListener('touchstart', stop, { passive: true });
    return () => { alive = false; cancelAnimationFrame(raf); el.removeEventListener('wheel', stop); el.removeEventListener('touchstart', stop); m.remove(); };
  }, []);
  const q = pointAt(pts, cum, f.d), s = st[f.stop], jump = (d: number) => { const el = wrap.current!.closest('.page') as HTMLElement; playing.current = false; setPlay(false); el.scrollTop = pl.find(d) * (el.scrollHeight - innerHeight); };
  if (!ok) return <Page><Head /><p class="empty">{t('map.webgl')}</p></Page>;
  return <Page class="fly"><section ref={wrap} style={{ height: `${(pl.screens + 1) * 100}dvh` }}><div class="stage"><div ref={box} class="mapbox" /><Head tone="light" />
    <div class={`title ${f.phase === 'rise' ? 'on' : ''}`} aria-hidden={f.phase !== 'rise'}><h1>{x.name}</h1><p>{t('fly.hint')}</p></div>
    {s && <figure class="card shot" key={s.at}><div class={`fan n${Math.min(3, s.ids.length)}`}>{s.ids.slice(0, 3).map((k) => <Photo id={k} alt="" key={k} />)}</div><figcaption><b>{join(distance(s.at))}</b><span>{[q.ele !== undefined && join(height(q.ele)), time(photos.find((p) => p.id === s.ids[0])!.t)].filter(Boolean).join(', ')}</span></figcaption></figure>}
    <div class="flyb"><button type="button" class="round dark" aria-label={t(play ? 'fly.pause' : 'fly.play')} onClick={() => { const el = wrap.current!.closest('.page') as HTMLElement; if (!play && el.scrollTop >= el.scrollHeight - innerHeight - 4) el.scrollTop = 0; playing.current = !play; setPlay(!play); }}><Icon n={play ? 'pause' : 'play'} /></button><Num v={distance(f.d)} /><input type="range" min={0} max={Math.round(total)} step={Math.max(1, Math.round(total / 200))} value={Math.round(f.d)} aria-label={t('fly.pos')} aria-valuetext={join(distance(f.d))} onInput={(e) => jump(+e.currentTarget.value)} />{q.ele !== undefined && <Num v={height(q.ele)} />}</div>
  </div></section></Page>;
}
