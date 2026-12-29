import { useEffect, useRef, useState } from 'preact/hooks';
import { mainMap } from '../map/main';
import { snapshot } from '../map/pmap';
import { hasShape, ideaScore, ideasAround, facts, shapeOf } from '../data/trails';
import { makerOf } from '../data/official';
import { dist, duration } from '../lib/geo';
import { set, settings } from '../lib/settings';
import { distance, hours, join } from '../lib/units';
import { explain, t } from '../lib/i18n';
import type { Sport, Trail } from '../types';
import * as plan from '../screens/planner';
import { Icon } from './icons';
import { Btn, Seg } from './kit';
import { fail } from './nav';
import { TrailFacts } from './parts';

/** Marked routes in the part of the map one can see, for the chosen sport and the time or distance somebody has. */
const HOURS = [1, 1.5, 2, 3, 4, 5, 6, 8, 10, 0], FOOT = [3, 5, 8, 10, 15, 20, 25, 30, 40, 0], BIKE = [10, 20, 30, 40, 50, 60, 80, 100, 120, 0]; // 0: no limit
type Box = [number, number, number, number];
interface Idea { x: Trail; loop: boolean; img?: string }
interface Kept { key: string; rest: Trail[]; ideas: Idea[]; near?: boolean }
const onFoot = (s: Sport) => s === 'hike' || s === 'run' || s === 'ski';
/** Survives a change of tabs, so nothing is asked twice. */
let kept: Kept = { key: '', rest: [], ideas: [] }, lastBox: Box | null = null, drawing: Promise<unknown> = Promise.resolve();
/** What the sheet leaves free of the map. */
function seen(): Box | null { const m = mainMap.value?.map; if (!m) return null; const c = m.getContainer(), a = m.unproject([0, 0]), b = m.unproject([c.clientWidth, c.clientHeight * .55]); return [Math.min(a.lng, b.lng), Math.min(a.lat, b.lat), Math.max(a.lng, b.lng), Math.max(a.lat, b.lat)]; }
/** The same middle, at least this many metres wide and high. */
export const grow = ([w, s, e, n]: Box, min: number): Box => { const x = (w + e) / 2, y = (s + n) / 2, dy = Math.max((n - s) / 2, min / 2 / 111_195), dx = Math.max((e - w) / 2, min / 2 / (111_195 * Math.cos(y * Math.PI / 180))); return [x - dx, y - dy, x + dx, y + dy]; };
const moved = (a: Box | null, b: Box) => !a || Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) > (a[2] - a[0]) * .4 || Math.abs(a[1] - b[1]) + Math.abs(a[3] - b[3]) > (a[3] - a[1]) * .4;

export function Ideas({ sport }: { sport: Sport }) {
  const s = settings.value, foot = onFoot(sport), time = s.ideaBy === 'time', steps = time ? HOURS : foot ? FOOT : BIKE, at = time ? s.ideaTime : s.ideaDist, max = steps[at], [box, setBox] = useState<Box | null>(() => lastBox ?? seen()), [ideas, setIdeas] = useState<Idea[]>([]), [state, setState] = useState<'' | 'busy' | 'far' | 'fail'>(''), [again, setAgain] = useState(0), [why, setWhy] = useState(''), tries = useRef(0), [open, setOpen] = useState(''), run = useRef(0), m = mainMap.value;
  // longest route that can fit: without a limit up to 60 km on foot and 160 km by bike
  const cap = foot ? 60_000 : 160_000, secs = max * 3600, far = !max ? cap : Math.min(cap, time ? secs / duration(1000, 0, 0, sport, s.fitness) * 1000 : max * 1000), key = box ? [sport, s.ideaBy, max, s.fitness, ...box.map((v) => v.toFixed(3))].join() : '';
  const fits = (x: Trail) => !!x.distance && x.distance <= far * 1.02 && x.fit.includes(sport) && (!time || !max || x.up === undefined || duration(x.distance, x.up, x.down || x.up, sport, s.fitness) <= secs);
  useEffect(() => { if (!m) return; let k: ReturnType<typeof setTimeout>; const f = () => { clearTimeout(k); k = setTimeout(() => { const b = seen(); if (b && moved(lastBox, b)) { lastBox = b; setBox(b); } }, 900); }; f(); m.map.on('moveend', f); return () => { clearTimeout(k); m.map.off('moveend', f); }; }, [m]);
  /** Works through the best candidates until a few of them fit. Their course is needed for climb, time and picture. */
  const more = async (id: number, want: number) => {
    setState('busy'); let bad = 0; const own = kept;
    try {
      while (run.current === id && own.rest.length && own.ideas.length < want && bad < 2) {
        const next = own.rest.splice(0, foot ? 4 : 2); let got: Trail[]; try { got = await facts(next); } catch (e) { bad++; if (bad > 1) { own.rest.unshift(...next); throw e; } continue; }
        if (run.current !== id) { own.rest.unshift(...next); return; } for (const x of got) if (hasShape(x.id) && fits(x)) { const p = (await shapeOf(x)).points; kept.ideas = [...kept.ideas, { x: { ...x, fit: [sport, ...x.fit.filter((y) => y !== sport)] }, loop: dist(p[0], p[p.length - 1]) < 250 }]; } setIdeas(kept.ideas); paint(id);
      }
      if (run.current === id) setState('');
    } catch (e) { if (run.current === id) { if (kept.ideas.length) setState(''); else lost(e); } }
  };
  /** The public server is busy now and then. The app tries again by itself after its pause. */
  const lost = (e: unknown) => { setWhy(explain(e)); setState('fail'); };
  const retry = () => { kept.key = ''; setAgain((x) => x + 1); };
  useEffect(() => { if (state !== 'fail' || tries.current > 2) return; const k = setTimeout(() => { tries.current++; retry(); }, 62_000); return () => clearTimeout(k); }, [state]);
  const paint = (id: number) => { for (const i of kept.ideas.filter((x) => x.img === undefined)) { i.img = ''; drawing = drawing.then(async () => { if (run.current !== id) { i.img = undefined; return; } const p = (await shapeOf(i.x).catch(() => null))?.points, c = p && await snapshot(p, 360, 168, { ratio: 2, pad: 24, look: 'topo', ends: true }); const u = c ? c.toDataURL('image/jpeg', .82) : 'none'; kept.ideas = kept.ideas.map((x) => x.x.id === i.x.id ? { ...x, img: u } : x); if (run.current === id) setIdeas(kept.ideas); }).catch(() => undefined); } };
  useEffect(() => {
    const id = ++run.current; if (!box) return; if (kept.key === key) { setIdeas(kept.ideas); setState(''); paint(id); if (kept.ideas.length < 5 && kept.rest.length) more(id, 5); return; } setIdeas([]); setState('busy');
    const wide = dist({ lng: box[0], lat: box[1] }, { lng: box[2], lat: box[1] }); if (wide > (foot ? 45_000 : 110_000)) { kept = { key: '', rest: [], ideas: [] }; setState('far'); return; }
    const k = setTimeout(async () => { try { const load = async (b: Box, near: boolean) => { const all = await ideasAround(b, sport); if (run.current !== id) return; kept = { key, near, rest: all.filter((x) => x.distance! <= far * 1.02).sort((a, c) => ideaScore(a, max ? far : 0, foot) - ideaScore(c, max ? far : 0, foot)), ideas: [] }; await more(id, 5); };
      await load(box, false); const min = foot ? 12_000 : 30_000; if (run.current === id && !kept.ideas.length && !kept.rest.length && wide < min) { setState('busy'); await load(grow(box, min), true); } } catch (e) { if (run.current === id) lost(e); } }, 450);
    return () => { clearTimeout(k); };
  }, [key, again]);
  useEffect(() => () => { run.current++; }, []);
  const take = async (i: Idea) => { setOpen(i.x.id); try { const y = await shapeOf(i.x); await plan.openLine(i.x.name, y.points, sport, 'trail', i.x.source ?? 'OpenStreetMap', y.parts); } catch (e) { fail(e); } setOpen(''); };
  const label = !max ? t('idea.any') : t('idea.max', { v: time ? `${hours(max * 3600)} h` : join(distance(max * 1000)) });
  return <section class="ideas"><h2>{t('idea.title')}</h2>
    <Seg wide label={t('idea.title')} value={s.ideaBy} items={[['time', t('plan.time')], ['dist', t('set.dist')]]} onChange={(ideaBy) => set({ ideaBy })} />
    <label class="idl"><input type="range" min={0} max={steps.length - 1} step={1} value={at} aria-label={t(time ? 'plan.time' : 'set.dist')} aria-valuetext={label} onInput={(e) => set(time ? { ideaTime: +e.currentTarget.value } : { ideaDist: +e.currentTarget.value })} /><b>{label}</b></label>
    {ideas.length > 0 && kept.near && <p class="mut">{t('idea.near')}</p>}
    {ideas.length > 0 && <ul>{ideas.map((i) => <li key={i.x.id}><button type="button" class="idea" disabled={!!open} onClick={() => take(i)}><span class="im">{i.img && i.img !== 'none' ? <img src={i.img} alt="" /> : i.img === 'none' ? <Icon n="plan" s={34} /> : <i class="spin" />}</span><b>{i.x.name}</b><TrailFacts x={i.x} />{i.x.note && <em>{i.x.note}</em>}{i.loop && <em><Icon n="loop" s={15} />{t('plan.loop')}</em>}{open === i.x.id && <i class="spin" />}</button></li>)}</ul>}
    {state === 'busy' && <p class="wait" role="status"><i class="spin" />{t('loading')}</p>}
    {state === 'far' && <p class="mut">{t('idea.far')}</p>}
    {state === 'fail' && <p class="mut">{why} <button type="button" class="link" onClick={retry}>{t('retry')}</button></p>}
    {state === '' && !ideas.length && box && <p class="mut">{t('idea.none')}</p>}
    {state === '' && ideas.length > 0 && kept.rest.length > 0 && <Btn kind="sand" class="full" onClick={() => more(run.current, ideas.length + 5)}>{t('idea.more')}</Btn>}
    {ideas.length > 0 && <p class="src">© OpenStreetMap, OpenFreeMap, OpenMapTiles, Mapterhorn{[...new Set(ideas.map((i) => makerOf(i.x)?.name).filter(Boolean))].map((n) => `, ${n}`).join('')}</p>}</section>;
}
