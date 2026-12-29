import { signal } from '@preact/signals';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';
import * as db from '../lib/db';
import { findRests, tourStats } from '../lib/geo';
import { settings } from '../lib/settings';
import { spoken, t } from '../lib/i18n';
import type { Sport, Tour, TrackPoint } from '../types';
import { accept, fresh, type Fix, type Live, type RecState } from './track';
import { prepare, start as navStart, step, turnKind, type NavEvent, type NavState, type Prepared, type RouteWithCues } from './nav';
import { distance, join } from '../lib/units';
import { buzz, notify, speak } from '../lib/device';

const BG = registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');
export const state = signal<RecState>('idle');
export const live = signal<Live>(fresh());
export const path = signal<TrackPoint[]>([]);
export const fix = signal<Fix | null>(null);
export const nav = signal<NavState | null>(null);
export const route = signal<RouteWithCues | null>(null);
export const sport = signal<Sport>('hike');
export const began = signal(0);
export const problem = signal<'' | 'denied' | 'off' | 'weak'>('');
export let prepared: Prepared | null = null;
/** Fastest believable speed in m/s. */
const MAX: Record<Sport, number> = { hike: 9, run: 12, mtb: 28, gravel: 28, road: 34, ski: 40 };
let gap = false, stopWatch: (() => void) | null = null, watchMode: '' | 'view' | 'track' = '', want: '' | 'view' | 'track' = '', busy: Promise<void> = Promise.resolve();

/** 'view' shows the position while the app is open, 'track' keeps going with the screen off. */
function watch(mode: '' | 'view' | 'track'): Promise<void> {
  want = mode; busy = busy.then(async () => {
    if (want === watchMode) return; stopWatch?.(); stopWatch = null; watchMode = want; if (!want) return;
    const on = (f: Fix) => { problem.value = f.acc > 60 ? 'weak' : ''; receive(f); }, fail = (code: string) => { problem.value = code === 'NOT_AUTHORIZED' || code === '1' ? 'denied' : 'off'; };
    if (Capacitor.isNativePlatform()) {
      const track = want === 'track'; try {
        const id = await BG.addWatcher({ ...(track ? { backgroundTitle: t('rec.bgTitle'), backgroundMessage: t('rec.bgText') } : {}), requestPermissions: true, stale: !track, distanceFilter: settings.value.saver ? 12 : track ? 3 : 0 }, (l, e) => { if (e) return fail((e as any).code ?? ''); if (l) on({ lng: l.longitude, lat: l.latitude, acc: l.accuracy, ele: l.altitude ?? undefined, t: l.time ?? Date.now(), speed: l.speed ?? undefined, heading: l.bearing ?? undefined }); });
        stopWatch = () => { BG.removeWatcher({ id }).catch(() => undefined); };
      } catch (e: any) { watchMode = ''; fail(e?.code ?? ''); }
    } else if (navigator.geolocation) {
      const id = navigator.geolocation.watchPosition((p) => on({ lng: p.coords.longitude, lat: p.coords.latitude, acc: p.coords.accuracy, ele: p.coords.altitude ?? undefined, t: p.timestamp, speed: p.coords.speed ?? undefined, heading: p.coords.heading ?? undefined }), (e) => fail(String(e.code)), { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 }); stopWatch = () => navigator.geolocation.clearWatch(id);
    } else fail('off');
  }); return busy;
}
export const showPosition = () => state.value === 'idle' ? watch('view') : Promise.resolve();
/** The current position, or the next one that arrives within `ms`. */
export async function position(ms = 12000): Promise<Fix | null> { await showPosition(); const old = fix.value; if (old && Date.now() - old.t < 60e3) return old; return new Promise((ok) => { const x = setTimeout(() => { off(); ok(fix.value); }, ms), off = fix.subscribe((f) => { if (f && f !== old) { clearTimeout(x); queueMicrotask(() => off()); ok(f); } }); }); }
export const hidePosition = () => state.value === 'idle' ? watch('') : Promise.resolve();
export const openLocationSettings = () => BG.openSettings().catch(() => undefined);

export function receive(f: Fix) {
  fix.value = f; if (state.value !== 'recording') return;
  const r = accept(live.value, f, { autoPause: settings.value.autoPause, gap, max: MAX[sport.value] }); live.value = r.s;
  if (r.point) { gap = false; path.value = [...path.value, r.point]; db.appendLive(r.point).catch(() => undefined); }
  if (prepared && route.value && f.acc <= 60) { const n = step(prepared, nav.value ?? navStart(), { ...f }, { sport: sport.value, offDist: settings.value.offDist, fitness: settings.value.fitness }); nav.value = n.s; n.events.forEach(announce); }
}
function announce(e: NavEvent) {
  const s = settings.value; if (e.type === 'turn') { buzz(e.turn < 0 ? 1 : 2); if (s.voice) speak(spoken('say.turn', { d: join(distance(e.dist)), dir: spoken(`turn.${turnKind(e.turn)}`) })); return; }
  if (e.type === 'off' || e.type === 'wrong') { if (!s.offAlarm) return; buzz(3); const x = e.type === 'off' ? t('say.off', { d: join(distance(e.dist)) }) : t('say.wrong'); if (s.voice) speak(e.type === 'off' ? spoken('say.off', { d: join(distance(e.dist)) }) : spoken('say.wrong')); if (document.hidden) notify({ id: 21, title: t(e.type === 'off' ? 'nav.off' : 'nav.wrong'), body: x }); return; }
  if (s.voice) speak(spoken(e.type === 'on' ? 'say.on' : 'say.finish')); buzz(1);
}
const saveMeta = () => db.kv.set('rec', { state: state.value, sport: sport.value, began: began.value, routeId: route.value?.id ?? null });
let metaTimer: ReturnType<typeof setInterval> | undefined;
export async function begin(o: { route?: RouteWithCues | null; sport: Sport }) {
  if (state.value !== 'idle') return; await db.clear('live'); live.value = fresh(); path.value = []; nav.value = o.route ? navStart() : null; sport.value = o.sport; began.value = Date.now(); gap = false; setRoute(o.route ?? null); state.value = 'recording'; await saveMeta(); metaTimer = setInterval(saveMeta, 15000); await watch('track');
}
export function setRoute(r: RouteWithCues | null) { route.value = r; prepared = r && r.points.length > 1 ? prepare(r.points, r.cues) : null; nav.value = prepared ? navStart() : null; if (state.value !== 'idle') saveMeta(); }
export async function pause() { if (state.value !== 'recording') return; state.value = 'paused'; await saveMeta(); }
export async function resume() { if (state.value !== 'paused') return; gap = path.value.length > 0; state.value = 'recording'; await saveMeta(); await watch('track'); }
/** After a crash or restart: the points are still in the database, the tour can go on. */
export async function restore(): Promise<boolean> {
  const m = await db.kv.get<any>('rec'); if (!m || m.state === 'idle') return false; path.value = await db.live(); const st = tourStats(path.value), last = path.value[path.value.length - 1]; live.value = { ...fresh(), distance: st.distance, up: st.ascent, down: st.descent, moving: st.moving, last, ele: last?.ele, ref: last?.ele }; sport.value = m.sport; began.value = m.began; if (m.routeId) { const r = await db.get('routes', m.routeId); if (r) setRoute(r as RouteWithCues); } state.value = 'paused'; metaTimer = setInterval(saveMeta, 15000); return true;
}
export async function finish(name?: string): Promise<Tour | null> {
  const pts = path.value, r = route.value; clearInterval(metaTimer); state.value = 'idle'; await watch('');
  let tour: Tour | null = null;
  if (pts.length > 1) { const id = db.uid(); tour = { id, name: name || r?.name || t(`tour.name.${sport.value}`), sport: sport.value, points: pts, start: began.value, end: pts[pts.length - 1].t ?? Date.now(), stats: tourStats(pts, { weight: settings.value.weight, sport: sport.value }), rests: findRests(pts), routeId: r?.id, source: 'recorded', photoIds: [] }; const loose = await db.photosOf('live'); tour.photoIds = loose.map((p) => p.id); await db.put('tours', tour); if (loose.length) await db.put('photos', loose.map((p) => ({ ...p, tourId: id }))); }
  else { const loose = await db.photosOf('live'); for (const p of loose) { await db.del('photos', p.id); await db.del('blobs', p.id); } }
  await db.clear('live'); await db.kv.del('rec'); live.value = fresh(); path.value = []; nav.value = null; route.value = null; prepared = null; return tour;
}
