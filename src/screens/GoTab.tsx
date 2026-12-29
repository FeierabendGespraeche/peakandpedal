import { hasSheet } from '../map/official';
import { signal, useSignalEffect } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import * as db from '../lib/db';
import type { Sport } from '../types';
import { mainMap } from '../map/main';
import { iconSvg, pinEl } from '../map/pmap';
import { Btn, Num, Round, Sheet } from '../ui/kit';
import { Icon, sportIcon, type IconName } from '../ui/icons';
import { Profile } from '../ui/profile';
import { ask, fail, go, say, stack } from '../ui/nav';
import { t } from '../lib/i18n';
import { distance, height, hours, join, speed, time } from '../lib/units';
import { set, settings } from '../lib/settings';
import { askNotify, awake, native } from '../lib/device';
import * as rec from '../rec/recorder';
import { etaAt, turnKind, type RouteWithCues, type TurnKind } from '../rec/nav';
import { photosNow, take } from '../rec/photos';
import { storedPlaces } from '../data/places';
import { along } from '../data/along';
import { boxAround } from '../map/tiles';
import { cumulative } from '../lib/geo';
import { heartFor } from '../data/health';
import { Sports } from './PlanTab';
import { follow } from './MapTab';
import { title } from './Place';

const sport = signal<Sport>(settings.value.mode === 'bike' ? 'gravel' : 'hike'), chosen = signal<RouteWithCues | null>(null), restored = signal(false);
export const wasRestored = () => { restored.value = true; };
export async function startTour(r: RouteWithCues | null, s?: Sport) {
  if (rec.state.value !== 'idle') { go({ id: 'go' }); return; } if (r) { const h = await db.get('routes', r.id); if (!h) await db.put('routes', r); }
  askNotify(); try { await rec.begin({ route: r, sport: s ?? r?.sport ?? sport.value }); } catch (e) { return fail(e); } follow.on = true; go({ id: 'go' }); const f = rec.fix.value; if (f) mainMap.value?.map.jumpTo({ center: [f.lng, f.lat], zoom: 15 });
}
export const GoTab = () => rec.state.value === 'idle' ? <Ready /> : <Running />;

function Ready() {
  const [routes, setRoutes] = useState<RouteWithCues[] | null>(null); useEffect(() => { db.all('routes').then((r) => setRoutes((r as RouteWithCues[]).sort((a, b) => b.updated - a.updated))); rec.showPosition(); }, []);
  useSignalEffect(() => { mainMap.value?.setLine('route', chosen.value?.points ?? [], chosen.value?.parts); }); useEffect(() => () => { if (rec.state.value === 'idle') mainMap.value?.setLine('route', []); }, []);
  const c = chosen.value, f = rec.fix.value, pr = rec.problem.value;
  return <div class="over"><Sheet name="go" half={58} foot={<Btn icon="go" class="full" onClick={() => { const r = chosen.value; chosen.value = null; startTour(r, r ? r.sport : sport.value); }}>{t('go.start')}</Btn>}>
    <h1>{t('go.title')}</h1><Sports value={c?.sport ?? sport.value} onChange={(s) => { sport.value = s; if (c) chosen.value = { ...c, sport: s }; }} />
    <p class={`gps ${f && f.acc < 30 ? 'ok' : ''}`} role="status"><i />{pr === 'denied' ? <>{t('rec.denied')} <button type="button" class="link" onClick={() => rec.openLocationSettings()}>{t('rec.allow')}</button></> : pr === 'off' ? t('rec.gpsOff') : f ? t('rec.gps', { d: join(distance(f.acc)) }) : t('rec.wait')}</p>
    <h2>{t('go.with')}</h2><ul class="opts" role="radiogroup" aria-label={t('go.with')}><li><button type="button" role="radio" aria-checked={!c} onClick={() => { chosen.value = null; }}><i class="ric"><Icon n="play" s={18} /></i><span class="rt"><b>{t('go.free')}</b></span></button></li>
      {routes?.slice(0, 30).map((r) => { const cum = cumulative(r.points); return <li key={r.id}><button type="button" role="radio" aria-checked={c?.id === r.id} onClick={() => { chosen.value = r; mainMap.value?.fit(r.points, { top: 80, bottom: innerHeight * .6 + 20, left: 40, right: 40 }); }}><i class="ric"><Icon n={sportIcon(r.sport)} s={20} /></i><span class="rt"><b>{r.name}</b><em>{join(distance(cum[cum.length - 1] ?? 0))}</em></span></button></li>; })}</ul>
    {routes && !routes.length && <p class="mut">{t('go.noRoutes')} <button type="button" class="link" onClick={() => go({ id: 'plan' })}>{t('tab.plan')}</button></p>}
    {native() && <p class="mut">{t('go.perm')}</p>}
  </Sheet></div>;
}
const ARROW: Record<TurnKind, IconName> = { straight: 'straight', slightLeft: 'slightLeft', left: 'left', sharpLeft: 'sharpLeft', slightRight: 'slightRight', right: 'right', sharpRight: 'sharpRight', back: 'turnback' };
function Running() {
  const s = settings.value, l = rec.live.value, n = rec.nav.value, f = rec.fix.value, r = rec.route.value, paused = rec.state.value === 'paused', [now, setNow] = useState(Date.now()), [big, setBig] = useState(true), [shots, setShots] = useState(0), [stops, setStops] = useState<{ name: string; at: number }[]>([]), [free, setFree] = useState(false);
  useEffect(() => { const x = setInterval(() => setNow(Date.now()), 5000); photosNow().then((p) => setShots(p.length)); return () => clearInterval(x); }, []);
  useEffect(() => { awake(s.awake); return () => { awake(false); }; }, [s.awake]);
  useEffect(() => { if (!r) return setStops([]); storedPlaces(boxAround(r.points, 700)).then((x) => setStops(along(r.points, x.places).filter((a) => a.place.kind === 'hut' || a.place.kind === 'shelter' || a.place.kind === 'food').map((a) => ({ name: title(a.place), at: a.at })))); }, [r]);
  useSignalEffect(() => { const m = mainMap.value; if (!m) return; m.setLine('track', rec.path.value); });
  useEffect(() => { const m = mainMap.value; if (!m) return; m.setLine('route', r?.points ?? [], r?.parts); m.setMarks(r ? [{ ...r.points[r.points.length - 1], el: pinEl('end', iconSvg('check')) }] : []); const off = () => { follow.on = false; setFree(true); }; m.map.on('dragstart', off); return () => { m.map.off('dragstart', off); m.setMarks([]); if (rec.state.value === 'idle') { m.setLine('route', []); m.setLine('track', []); } m.map.easeTo({ pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 400 }); }; }, [r]);
  useEffect(() => { const m = mainMap.value; if (!m || !f || !follow.on) return; m.map.easeTo({ center: [f.lng, f.lat], padding: { top: 120, bottom: 300, left: 0, right: 0 }, duration: 900, easing: (x) => x, ...(m.map.getZoom() < 13 ? { zoom: 15 } : {}) }); }, [f]);
  const moving = l.moving, dir = n?.next ? turnKind(n.next.cue.turn) : 'straight', ahead = n && rec.prepared ? stops.find((x) => x.at > n.along + 80) : undefined;
  const stop = async () => {
    const short = l.distance < 30, a = await ask({ title: short ? t('rec.tooShort') : t('rec.stopAsk'), text: short ? undefined : t('rec.stopSub'), ok: short ? t('rec.discard') : t('rec.stop'), danger: short }); if (!a) return;
    try { const tour = await rec.finish(); if (short && tour) { await db.removeTour(tour.id); return; } if (!tour) return; stack.value = [{ id: 'map' }, { id: 'tours' }, { id: 'tour', tour: tour.id }]; if (s.health) heartFor(tour, s.weight).catch(() => undefined); } catch (e) { fail(e); }
  };
  const shoot = async (file?: File) => { try { if (await take(file)) { setShots((x) => x + 1); say(t('rec.photoSaved')); } } catch (e) { fail(e); } };
  return <div class={`over run ${n?.offRoute ? 'off' : ''}`}>
    {restored.value ? <div class="cue"><span class="rt"><b>{t('go.restore')}</b><em>{t('go.restoreSub')}</em></span><Btn kind="sand" onClick={() => { restored.value = false; rec.resume(); }}>{t('go.continue')}</Btn></div>
      : n && (n.offRoute ? <div class="cue red" role="alert"><Icon n="warn" s={34} /><span><strong>{t('nav.off')}</strong><em>{t('nav.offSub', { d: join(distance(n.off)) })}</em></span></div> : n.wrongWay ? <div class="cue red" role="alert"><Icon n="turnback" s={34} /><span><strong>{t('nav.wrong')}</strong></span></div> : n.finished ? <div class="cue"><i><Icon n="check" s={34} /></i><span><strong>{t('nav.finish')}</strong></span></div>
        : <div class="cue"><i><Icon n={ARROW[dir]} s={34} w={2.4} /></i><span><strong class="nm">{n.next ? join(distance(n.next.dist)) : join(distance(n.left))}</strong><em>{n.next ? t(`turn.${dir}`) : t('nav.follow')}</em></span></div>)}
    {!restored.value && ahead && n && !n.offRoute && <p class="hint l">{ahead.name}, {t('nav.in', { d: join(distance(ahead.at - n.along)) })}, {t('plan.arrive', { t: time(etaAt(rec.prepared!, n, ahead.at, now, { sport: rec.sport.value, fitness: s.fitness })) })}</p>}
    <div class="tools"><Round icon="layers" label={t('map.look')} onClick={() => { { const c = mainMap.value?.map.getCenter(), o = (['topo', 'grey', 'night', 'aerial', 'official'] as const).filter((k) => k !== 'official' || (c && hasSheet(c.lng, c.lat))); set({ map: o[(o.indexOf(s.map) + 1) % o.length] }); } }} />{free && <Round icon="locate" kind="dark" label={t('rec.recenter')} onClick={() => { follow.on = true; setFree(false); if (f) mainMap.value?.map.easeTo({ center: [f.lng, f.lat], zoom: Math.max(15, mainMap.value.map.getZoom()) }); }} />}</div>
    <section class="hud" aria-label={t('rec.bgTitle')}>
      <button type="button" class="grip" aria-expanded={big} aria-label={t('more')} onClick={() => setBig(!big)}><i /></button>
      <div class="nums three">{n && !n.finished ? <><Num v={n.left || f ? time(n.eta || now) : '–'} label={t('nav.eta')} /><Num v={distance(n.left || rec.prepared?.total || 0)} label={t('nav.left')} /></> : <><Num v={distance(l.distance)} label={t('rec.distance')} /><Num v={[hours(moving), 'h']} label={t('rec.time')} /></>}<Num v={paused || l.auto || !f ? speed(0) : speed(f.speed ?? 0)} label={t('rec.speed')} /></div>
      {big && r && n && <Profile points={r.points} done={n.along} h={62} sport={r.sport} />}
      {big && <div class="nums three sm">{n && !n.finished ? <><Num v={distance(l.distance)} label={t('rec.distance')} /><Num v={[hours(moving), 'h']} label={t('rec.time')} /></> : <Num v={height(l.ele)} label={t('f.ele')} />}<Num v={height(l.up)} label={t('rec.up')} /></div>}
      <p class="st" role="status">{paused ? t('rec.paused') : l.auto ? t('rec.auto') : rec.problem.value === 'denied' ? t('rec.denied') : rec.problem.value === 'off' ? t('rec.gpsOff') : !f ? t('rec.wait') : rec.problem.value === 'weak' ? t('rec.weak') : t('rec.gps', { d: join(distance(f.acc)) })}{shots > 0 && <span>{t(shots === 1 ? 'rev.photo1' : 'rev.photos', { n: shots })}</span>}</p>
      <div class="keys">{native() ? <button type="button" aria-label={t('rec.photo')} onClick={() => shoot()}><Icon n="camera" s={26} /></button> : <label class="key" aria-label={t('rec.photo')}><Icon n="camera" s={26} /><input type="file" accept="image/*" capture="environment" onChange={(e) => { const x = e.currentTarget.files?.[0]; if (x) shoot(x); e.currentTarget.value = ''; }} /></label>}<button type="button" class={paused ? 'lit' : ''} aria-label={t(paused ? 'rec.resume' : 'rec.pause')} onClick={() => { restored.value = false; paused ? rec.resume() : rec.pause(); }}><Icon n={paused ? 'play' : 'pause'} s={26} /></button><button type="button" aria-label={t('rec.stop')} onClick={stop}><Icon n="stop" s={26} /></button><button type="button" class="red" aria-label={t('rec.sos')} onClick={() => go({ id: 'sos' })}><Icon n="warn" s={26} /></button></div>
    </section></div>;
}
