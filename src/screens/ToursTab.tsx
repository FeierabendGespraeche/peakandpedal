import { useEffect, useMemo, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import * as db from '../lib/db';
import type { Route, Tour, TrackPoint } from '../types';
import { Btn, Empty, Page, Round, Seg } from '../ui/kit';
import { Icon, sportIcon } from '../ui/icons';
import { Shape } from '../ui/profile';
import { ask, fail, go } from '../ui/nav';
import { locale, t } from '../lib/i18n';
import { distance, height, join } from '../lib/units';
import { settings } from '../lib/settings';
import { climb, cumulative } from '../lib/geo';
import { yearSum } from '../data/tours';
import { snapshot } from '../map/pmap';
import * as plan from './planner';
import { dates } from './Tour';

const tab = signal<'done' | 'planned' | 'got'>('done'), year = signal(0);
/** Map pictures for the list are drawn one after another, only when the row is visible, then kept. */
let line: Promise<unknown> = Promise.resolve(); const urls = new Map<string, string>();
function Thumb({ id, points, sport }: { id: string; points: TrackPoint[]; sport: Tour['sport'] }) {
  const [u, setU] = useState(urls.get(id) ?? ''), [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => { if (u || !el || points.length < 2) return; let on = true; const o = new IntersectionObserver((e) => { if (!e[0].isIntersecting) return; o.disconnect(); line = line.then(async () => { if (!on) return; let b = await db.kv.get<Blob>(`thumb:${id}`); if (!b && navigator.onLine) { const c = await snapshot(points, 96, 96, { ratio: 3, pad: 14 }); b = c ? await new Promise<Blob | undefined>((ok) => c.toBlob((x) => ok(x ?? undefined), 'image/jpeg', .84)) : undefined; if (b) await db.kv.set(`thumb:${id}`, b); } if (b) { const x = URL.createObjectURL(b); urls.set(id, x); if (on) setU(x); } }).catch(() => undefined); }); o.observe(el); return () => { on = false; o.disconnect(); }; }, [el]);
  return <span class="thumb" ref={setEl}>{u ? <img src={u} alt="" /> : points.length > 1 ? <Shape points={points} /> : <Icon n={sportIcon(sport)} s={30} />}</span>;
}
export function ToursTab() {
  const [tours, setTours] = useState<Tour[] | null>(null), [routes, setRoutes] = useState<Route[]>([]), [q, setQ] = useState(''); const load = () => Promise.all([db.all('tours'), db.all('routes')]).then(([a, b]) => { setTours(a.sort((x, y) => y.start - x.start)); setRoutes(b.sort((x, y) => y.updated - x.updated)); }); useEffect(() => { load(); }, []);
  const years = useMemo(() => [...new Set((tours ?? []).map((x) => new Date(x.start).getFullYear()))].sort((a, b) => b - a), [tours]), y = year.value === -1 ? -1 : years.includes(year.value) ? year.value : years[0] ?? new Date().getFullYear(), sel = (tours ?? []).filter((x) => y === -1 || new Date(x.start).getFullYear() === y), sum = yearSum(sel), [d, du] = sum.distance ? distance(sum.distance) : ['0', settings.value.dist], max = Math.max(1, ...sum.months);
  const match = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase()), list = sel.filter((x) => match(x.name)), rs = routes.filter((r) => (tab.value === 'got') === (r.origin === 'received') && match(r.name)), months = Array.from({ length: 12 }, (_, i) => new Date(2026, i, 1).toLocaleDateString(locale(), { month: 'narrow' }));
  const del = async (r: Route) => { if (await ask({ title: `${r.name}: ${t('delete')}?`, ok: t('delete'), danger: true })) { await db.del('routes', r.id); await db.kv.del(`thumb:${r.id}`); load(); } };
  return <Page class="tab"><div class="panel"><div class="yr"><b>{t('tours.title')}</b>{years.length > 0 && <select value={y} aria-label={t('tours.title')} onChange={(e) => { year.value = +e.currentTarget.value; }}>{years.map((v) => <option value={v} key={v}>{v}</option>)}{years.length > 1 && <option value={-1}>{t('tours.all')}</option>}</select>}</div><p class="huge"><strong>{d.split(/[.,]\d+$/)[0]}</strong><small>{du}</small></p><p>{t(sum.n === 1 ? 'tours.sum1' : 'tours.sum', { n: sum.n, h: join(height(sum.ascent)) })}</p><div class="bars" role="img" aria-label={`${t('tours.perMonth')}: ${sum.months.map((v, i) => `${months[i]} ${v}`).join(', ')}`}>{sum.months.map((v, i) => <span key={i}><i class={v === max && v > 0 ? 'top' : ''} style={{ height: `${v ? 16 + v / max * 84 : 5}%` }} /><em>{months[i]}</em></span>)}</div></div>
    <div class="body"><Seg wide label={t('tours.title')} value={tab.value} items={[['done', t('tours.done')], ['planned', t('tours.planned')], ['got', t('tours.got')]]} onChange={(v) => { tab.value = v; }} />
      {(tours?.length ?? 0) + routes.length > 6 && <label class="find in"><Icon n="search" s={19} /><input value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder={t('tours.find')} aria-label={t('tours.find')} /></label>}
      {tab.value === 'done' ? tours && !list.length ? <Empty icon="tours" action={!q && <Btn kind="sand" icon="import" onClick={() => go({ id: 'import' })}>{t('plan.import')}</Btn>}>{q ? t('map.noHits').split('.')[0] : t('tours.emptyDone')}</Empty> : <ul class="tl">{list.map((x) => <li key={x.id}><button type="button" onClick={() => go({ id: 'tour', tour: x.id })}><Thumb id={x.id} points={x.points} sport={x.sport} /><span><b>{x.name}</b><em>{dates(x)}</em><strong class="nm">{join(distance(x.stats.distance))}<i />{join(height(x.stats.ascent))}</strong></span></button></li>)}</ul>
        : !rs.length ? <Empty icon="plan" action={<Btn kind="sand" icon={tab.value === 'got' ? 'import' : 'plan'} onClick={() => go({ id: tab.value === 'got' ? 'import' : 'plan' })}>{t(tab.value === 'got' ? 'plan.import' : 'tab.plan')}</Btn>}>{t(tab.value === 'got' ? 'tours.emptyGot' : 'tours.emptyPlanned')}</Empty> : <ul class="tl">{rs.map((r) => { const c = cumulative(r.points); return <li key={r.id}><button type="button" onClick={() => { plan.open(r); if (!r.seen) db.put('routes', { ...r, seen: true }).catch(fail); go({ id: 'plan' }); }}><Thumb id={r.id} points={r.points} sport={r.sport} /><span><b>{r.name}{r.origin === 'received' && !r.seen && <i class="new" />}</b><em>{r.source ? t('imp.from', { s: r.source }) : t(`sport.${r.sport}`)}</em><strong class="nm">{join(distance(c[c.length - 1] ?? 0))}<i />{join(height(climb(r.points).up))}</strong></span></button><Round icon="trash" kind="ghost" label={`${t('delete')}: ${r.name}`} onClick={() => del(r)} /></li>; })}</ul>}
    </div></Page>;
}
