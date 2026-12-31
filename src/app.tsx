import { computed, effect, untracked, useSignalEffect } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import { Capacitor } from '@capacitor/core';
import { back, fail, go, page, stack, tabOf, type Tab } from './ui/nav';
import { Dialogs, Toasts } from './ui/kit';
import { Icon } from './ui/icons';
import { lang, t } from './lib/i18n';
import { set, settings } from './lib/settings';
import { prepareChannels, platform } from './lib/device';
import { hours } from './lib/units';
import * as rec from './rec/recorder';
import * as strava from './data/strava';
import { checkRoutes, loadInbox, upkeep } from './data/upkeep';
import { cellAt, cellsIn, placesIn } from './data/places';
import { mainMap, picked, placeState, shown, trail } from './map/main';
import { canMap, PMap } from './map/pmap';
import type { Place } from './types';
import * as plan from './screens/planner';
import { dropPoint, MapTab } from './screens/MapTab';
import { PlanTab } from './screens/PlanTab';
import { GoTab, wasRestored } from './screens/GoTab';
import { ToursTab } from './screens/ToursTab';
import { DataPage, DevicesPage, MoreTab } from './screens/More';
import { PlacePage } from './screens/Place';
import { fromLink, ImportPage, receive } from './screens/Import';
import { TourPage } from './screens/Tour';
import { FlyPage } from './screens/Fly';
import { SharePage } from './screens/Share';
import { SosPage } from './screens/Sos';
import { InboxPage, openLink } from './screens/Inbox';
import { MapsPage } from './screens/Maps';
import { OfflinePage } from './screens/Offline';
import { LegalPage, SourcesPage, Welcome } from './screens/Docs';

const night = matchMedia('(prefers-color-scheme: dark)');
effect(() => { const s = settings.value, r = document.documentElement, dark = s.theme === 'dark' || (s.theme === 'auto' && night.matches); r.dataset.theme = dark ? 'dark' : 'light'; r.dataset.text = s.text; r.lang = lang(); document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#141613' : '#edebe9'); });
night.addEventListener('change', () => set({}));

const TABS: Tab[] = ['map', 'plan', 'go', 'tours', 'more'];
export function App() {
  const s = settings.value, p = page(), ran = useRef(false); useEffect(() => { if (!ran.current) { ran.current = true; boot(); } }, []);
  if (!s.onboarded) return <Welcome />;
  const running = rec.state.value !== 'idle', inTab = tabOf(p), overMap = inTab && (p.id === 'map' || p.id === 'plan' || p.id === 'go');
  return <><BigMap active={overMap} />{view()}{inTab && !(p.id === 'go' && running) && <nav class="nav" aria-label={t('nav.main')}>{TABS.map((k) => <button type="button" aria-current={p.id === k ? 'page' : undefined} aria-label={t(`tab.${k}`)} onClick={() => go({ id: k })} key={k}><Icon n={k} s={23} />{p.id === k && <span>{t(`tab.${k}`)}</span>}{k === 'go' && running && <i class="live" />}</button>)}</nav>}
    {p.id === 'go' && running && <button type="button" class="round tomap" aria-label={t('tab.map')} onClick={() => go({ id: 'map' })}><Icon n="map" /></button>}{running && p.id !== 'go' && p.id !== 'sos' && <button type="button" class={`runpill ${p.id === 'map' ? 'high' : inTab ? '' : 'low'}`} onClick={() => go({ id: 'go' })}><i />{t(rec.state.value === 'paused' ? 'rec.paused' : 'rec.bgTitle')}<b class="nm">{hours(rec.live.value.moving)}</b></button>}<Toasts /><Dialogs /></>;
}
function view() {
  const p = page(); switch (p.id) {
    case 'map': return <MapTab />; case 'plan': return <PlanTab />; case 'go': return <GoTab />; case 'tours': return <ToursTab />; case 'more': return <MoreTab />;
    case 'place': return <PlacePage place={p.place} key={p.place.id} />; case 'import': return <ImportPage file={p.file} key={p.file ? 'f' : 'c'} />; case 'tour': return <TourPage id={p.tour} key={p.tour} />; case 'fly': return <FlyPage id={p.tour} />; case 'share': return <SharePage tour={p.tour} route={p.route} />;
    case 'sos': return <SosPage />; case 'inbox': return <InboxPage />; case 'data': return <DataPage />; case 'maps': return <MapsPage />; case 'offline': return <OfflinePage />; case 'devices': return <DevicesPage />; case 'legal': return <LegalPage doc={p.doc} key={p.doc} />; case 'sources': return <SourcesPage />;
  }
}
/** Picked for the tour that runs, else for the one being planned. */
const marked = computed(() => (rec.state.value !== 'idle' ? rec.route.value?.marks : plan.marks.value) ?? []);
function BigMap({ active }: { active: boolean }) {
  const el = useRef<HTMLDivElement>(null), ok = canMap();
  useEffect(() => {
    if (!ok || !el.current) return; const m = new PMap(el.current); mainMap.value = m; let have = new Map<string, Place[]>(), want = '', last: string[] = []; const part = new Set<string>();
    const show = (keys: string[]) => { last = keys; const ms = marked.value, ps = keys.flatMap((k) => have.get(k) ?? []), ids = new Set(ps.map((p) => p.id)); shown.value = [...ps, ...ms.filter((x) => !ids.has(x.id))]; m.setPlaces(shown.value, new Set(ms.map((x) => x.id))); }, ring = effect(() => { marked.value; untracked(() => show(last)); });
    const load = async () => {
      if (stack.value[stack.value.length - 1].id === 'fly') return; const c = m.map.getCenter(); set({ center: [+c.lng.toFixed(5), +c.lat.toFixed(5), +m.map.getZoom().toFixed(2)] }); if (m.map.getZoom() < 9.5) { placeState.value = 'far'; return; }
      const mid = cellAt(c.lng, c.lat), cs = cellsIn(m.view(), 9).sort((a, b) => Math.hypot(a.x - mid.x, a.y - mid.y) - Math.hypot(b.x - mid.x, b.y - mid.y)); if (!cs.length) { placeState.value = 'far'; return; } const keys = cs.map((x) => `${x.x}_${x.y}`), id = want = keys.join(); let bad = 0; if (keys.some((k) => !have.has(k))) placeState.value = 'loading';
      for (const x of cs) { const k = `${x.x}_${x.y}`; if (have.has(k) && !part.has(k)) continue; try { const r = await placesIn(x, { onUpdate: (ps) => { have.set(k, ps); if (want === id) show(keys); } }); have.set(k, r.places); r.part ? part.add(k) : part.delete(k); } catch { bad++; } if (want !== id) return; show(keys); if (bad > 1) break; }
      if (have.size > 60) have = new Map([...have].filter(([k]) => keys.includes(k))); show(keys); placeState.value = bad ? 'fail' : '';
    };
    let tm: ReturnType<typeof setTimeout>; m.map.on('moveend', () => { clearTimeout(tm); tm = setTimeout(load, 350); }); m.map.once('load', load); addEventListener('online', load);
    m.map.on('click', (e) => { const id = page().id, pl = shown.value.find((x) => x.id === m.placeAt(e)); if (id === 'plan') { if (plan.marking.value) { if (pl) plan.toggleMark(pl); return; } if (plan.fixed.value) { if (pl) go({ id: 'place', place: pl }); return; } plan.addPoint(pl ? { lng: pl.lng, lat: pl.lat, name: pl.name || undefined } : { lng: e.lngLat.lng, lat: e.lngLat.lat }); } else if (id === 'map') { trail.value = null; picked.value = pl ?? null; const over = e.point.y - (innerHeight - 400); if (pl && over > 0) m.map.panBy([0, over], { duration: 350 }); } });
    m.map.on('contextmenu', (e) => { if (page().id === 'map') dropPoint(e.lngLat.lng, e.lngLat.lat); }); hold(m);
    return () => { ring(); removeEventListener('online', load); clearTimeout(tm); mainMap.value = null; m.remove(); };
  }, []);
  const s = settings.value, first = useRef(true); useEffect(() => { if (first.current) { first.current = false; return; } mainMap.value?.setLook(s.map); }, [s.map, s.mode, s.high, s.lang]);
  useEffect(() => { mainMap.value?.setHidden(s.hidden); }, [s.hidden, mainMap.value]);
  useSignalEffect(() => { mainMap.value?.position(rec.fix.value); }); useSignalEffect(() => { const x = trail.value; mainMap.value?.setLine('trail', x?.points ?? [], x?.parts); });
  return <div class="bigmap" data-on={active} inert={!active}>{ok ? <div ref={el} class="mapbox" aria-label={t('tab.map')} /> : <p class="empty">{t('map.webgl')}</p>}</div>;
}
/** Long press on a touch screen, where 'contextmenu' does not always arrive. */
function hold(m: PMap) { let x: ReturnType<typeof setTimeout>; const stop = () => clearTimeout(x); m.map.on('touchstart', (e) => { stop(); if (e.points.length === 1 && page().id === 'map') x = setTimeout(() => { dropPoint(e.lngLat.lng, e.lngLat.lat); }, 620); }); for (const k of ['touchend', 'touchmove', 'touchcancel', 'dragstart', 'zoomstart'] as const) m.map.on(k as any, stop); }

async function openUrlIn(url: string) {
  try {
    if (await strava.callback(url)) { const { Browser } = await import('@capacitor/browser'); Browser.close().catch(() => undefined); go({ id: 'devices' }); return; }
    if (url.startsWith('peakandpedal://')) { const u = new URL(url.replace('peakandpedal://', 'https://')).searchParams.get('url'); if (u && /^https?:/.test(u)) await fromLink(u); return; }
    if (/^https?:/.test(url)) { await fromLink(url); return; }
    const r = await fetch(Capacitor.convertFileSrc(url)); if (!r.ok) throw new Error('file.broken'); await receive(decodeURIComponent(url.split('/').pop() ?? 'route').split('/').pop()!, await r.arrayBuffer());
  } catch (e) { fail(e); }
}
async function boot() {
  try {
    await loadInbox(); if (await rec.restore()) { wasRestored(); if (settings.value.onboarded) go({ id: 'go' }); }
    if (Capacitor.isNativePlatform()) {
      const [{ App: A }, { SplashScreen }, { StatusBar, Style }, { LocalNotifications }] = await Promise.all([import('@capacitor/app'), import('@capacitor/splash-screen'), import('@capacitor/status-bar'), import('@capacitor/local-notifications')]);
      SplashScreen.hide().catch(() => undefined); prepareChannels(); effect(() => { settings.value; StatusBar.setStyle({ style: document.documentElement.dataset.theme === 'dark' ? Style.Dark : Style.Light }).catch(() => undefined); });
      A.addListener('backButton', () => { if (!back()) rec.state.value === 'idle' ? A.exitApp() : A.minimizeApp(); }); A.addListener('appUrlOpen', (e) => { openUrlIn(e.url); }); A.addListener('resume', () => { loadInbox(); checkRoutes(); upkeep(); }); LocalNotifications.addListener('localNotificationActionPerformed', (e) => { openLink(e.notification.extra?.link); });
      if (platform() === 'android') { const u = await A.getLaunchUrl(); if (u?.url) await openUrlIn(u.url); }
    }
    setTimeout(() => { checkRoutes().then(() => upkeep()).catch(() => undefined); }, 4000);
  } catch (e) { fail(e); }
}
