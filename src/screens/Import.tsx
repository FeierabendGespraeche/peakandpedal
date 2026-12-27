import { useEffect, useRef, useState } from 'preact/hooks';
import * as db from '../lib/db';
import type { Route, Sport, Tour } from '../types';
import { Btn, Head, Num, Page, Row } from '../ui/kit';
import { Profile } from '../ui/profile';
import { ask, fail, go, page, replace, say, stack } from '../ui/nav';
import { t } from '../lib/i18n';
import { day, distance, height, hours } from '../lib/units';
import { climb, cumulative, duration, findRests, tourStats } from '../lib/geo';
import { settings } from '../lib/settings';
import { parseFile, type Imported } from '../lib/formats';
import { request } from '../lib/net';
import { canMap, iconSvg, pinEl, PMap } from '../map/pmap';
import { withHeights } from '../map/tiles';
import { duplicateOf, merge } from '../data/tours';
import { shapeCues } from '../data/routing';
import { locked } from '../lib/seal';
import { restore } from '../ui/restore';
import { Sports } from './PlanTab';
import { bb } from './Tour';
import * as plan from './planner';

/** Any incoming file: a route, a recorded tour, or a backup of this app. */
export async function receive(name: string, buf: ArrayBuffer) { const u = new Uint8Array(buf), own = locked(buf); if (own || (u[0] === 0x50 && u[1] === 0x4b)) try { const r = await restore(buf); if (!r) return; say(t('data.done', { t: r.tours, r: r.routes, p: r.photos })); go({ id: 'tours' }); return; } catch (e: any) { if (own || e?.message === 'backup.newer') throw e; } const file = await parseFile(name, buf); (page().id === 'import' ? replace : go)({ id: 'import', file }); }
export async function fromLink(url: string) { let b: ArrayBuffer; try { b = await request<ArrayBuffer>(url, { as: 'buffer' }); } catch (e: any) { throw e?.message === 'net.offline' ? e : new Error('imp.linkBad'); } try { await receive(decodeURIComponent(new URL(url).pathname.split('/').pop() || 'route'), b); } catch { throw new Error('imp.linkBad'); } }
export const ImportPage = ({ file }: { file?: Imported }) => file ? <Preview f={file} /> : <Choose />;
function Choose() {
  const i = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false);
  return <Page><Head /><div class="body"><h1>{t('imp.title')}</h1><input ref={i} type="file" hidden multiple aria-label={t('imp.file')} onChange={async (e) => { const fs = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; if (!fs.length) return; setBusy(true); try { if (fs.length === 1) await receive(fs[0].name, await fs[0].arrayBuffer()); else { let n = 0; for (const f of fs) try { const x = await parseFile(f.name, await f.arrayBuffer()); x.timed ? await keepTour(x, x.sport ?? 'hike', true) : await keepRoute(x, x.sport ?? 'hike'); n++; } catch { /* skip the unreadable one */ } say(`${n}/${fs.length} ${t('imp.done')}`); go({ id: 'tours' }); } } catch (x) { fail(x); } setBusy(false); }} />
    <div class="rows"><Row icon="file" title={t('imp.file')} sub={t('imp.fileSub')} onClick={() => i.current?.click()} /><Row icon="web" title={t('imp.link')} sub={t('imp.linkSub')} onClick={async () => { const u = await ask({ title: t('imp.link'), input: 'https://', ok: t('imp.file') }); if (!u || !/^https?:\/\/.+\..+/.test(u)) return; setBusy(true); try { await fromLink(u); } catch (e) { fail(e); } setBusy(false); }} /><Row icon="share" title={t('imp.other')} sub={t('imp.otherSub')} /></div>{busy && <p class="wait" role="status"><i class="spin" />{t('loading')}</p>}</div></Page>;
}
export async function keepRoute(f: Imported, sport: Sport): Promise<Route> { const points = await withHeights(f.points.map(({ t: _t, h: _h, ...p }) => p)), now = Date.now(), r = { id: db.uid(), name: f.name, sport, points, via: [], origin: 'received' as const, source: f.source, created: now, updated: now, seen: false, cues: shapeCues(points) }; await db.put('routes', r); return r; }
export async function keepTour(f: Imported, sport: Sport, quiet = false): Promise<Tour | null> {
  const pts = f.points, start = pts.find((p) => p.t)!.t!, end = [...pts].reverse().find((p) => p.t)!.t!, x: Tour = { id: db.uid(), name: f.name, sport, points: pts, start, end, stats: tourStats(pts, { weight: settings.value.weight, sport }), rests: findRests(pts), source: 'import', sourceName: f.source, photoIds: [] }, d = duplicateOf(await db.all('tours'), x);
  if (d) { const a = quiet ? 'ok' : await ask({ title: t('imp.dup', { name: d.name }), text: day(d.start), ok: t('imp.merge'), second: t('imp.keep') }); if (!a) return null; if (a === 'ok') { const m = merge(d, x); await db.put('tours', m); return m; } } await db.put('tours', x); return x;
}
function Preview({ f }: { f: Imported }) {
  const [sport, setSport] = useState<Sport>(f.sport ?? (settings.value.mode === 'bike' ? 'gravel' : 'hike')), [busy, setBusy] = useState(''), box = useRef<HTMLDivElement>(null), cum = cumulative(f.points), d = cum[cum.length - 1] ?? 0, c = climb(f.points);
  useEffect(() => { if (!box.current || !canMap()) return; const m = new PMap(box.current, { box: bb(f.points) as any, pad: 50 }); m.setLine('route', f.points); m.setMarks([{ ...f.points[0], el: pinEl('start sm', iconSvg('go', 13)) }]); return () => m.remove(); }, []);
  const asRoute = async () => { setBusy('r'); try { const r = await keepRoute(f, sport); plan.open(r); await db.put('routes', { ...r, seen: true }); say(t('imp.done')); stack.value = [{ id: 'map' }, { id: 'plan' }]; } catch (e) { fail(e); } setBusy(''); }, asTour = async () => { setBusy('t'); try { const x = await keepTour(f, sport); if (x) { say(t('imp.done')); replace({ id: 'tour', tour: x.id }); } } catch (e) { fail(e); } setBusy(''); };
  return <Page class="tour"><div class="maph"><div ref={box} class="mapbox" /><Head tone="light" /></div><div class="body up"><p class="mut">{t('imp.received')}, {t('imp.from', { s: f.source })}</p><h1>{f.name}</h1><div class="nums"><Num v={distance(d)} label={t('set.dist')} />{c.up > 0 && <Num v={height(c.up)} label={t('plan.up')} />}{f.timed ? <Num v={[hours(tourStats(f.points).moving), 'h']} label={t('rev.moving')} /> : <Num v={[hours(duration(d, c.up, c.down, sport, settings.value.fitness)), 'h']} label={t('plan.time')} />}</div><Profile points={f.points} /><Sports value={sport} onChange={setSport} /><div class="col">{f.timed && <Btn icon="check" busy={busy === 't'} onClick={asTour}>{t('imp.asTour')}</Btn>}<Btn kind={f.timed ? 'sand' : 'dark'} icon="plan" busy={busy === 'r'} onClick={asRoute}>{t('imp.asRoute')}</Btn></div></div></Page>;
}
