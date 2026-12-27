import { useEffect, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import * as db from '../lib/db';
import type { OfflineArea, TrackPoint } from '../types';
import { Btn, Empty, Head, Page, Round, Row, Toggle } from '../ui/kit';
import { ask, fail, go, say } from '../ui/nav';
import { t } from '../lib/i18n';
import { bytes, day } from '../lib/units';
import { set, settings } from '../lib/settings';
import { boxAround, cancelArea, estimate, loadArea, planArea } from '../map/tiles';
import { cellsIn, FRESH, placesIn } from '../data/places';
import { mainMap } from '../map/main';
import { upkeep } from '../data/upkeep';

const areas = signal<OfflineArea[]>([]); const read = async () => { areas.value = (await db.all('areas')).sort((a, b) => b.created - a.created); };
/** Loads map, terrain, huts and water for a box. Keeps running while the person moves on in the app. */
export async function save(box: [number, number, number, number], name: string) {
  const p = planArea(box); if (!p.ok) return say(t('maps.tooBig')); const a: OfflineArea = { id: db.uid(), name, bbox: box, minzoom: 6, maxzoom: p.maxzoom, tiles: p.tiles, bytes: 0, done: 0, created: Date.now(), updated: 0, status: 'loading' };
  say(t('maps.about', { b: bytes(estimate(p.tiles)) }), t('more'), () => go({ id: 'maps' })); areas.value = [a, ...areas.value]; navigator.storage?.persist?.().catch(() => undefined);
  try { const r = await loadArea(a, (x) => { areas.value = areas.value.map((y) => y.id === x.id ? x : y); }); for (const c of cellsIn(box, 12)) await placesIn(c).catch(() => undefined); say(`${name}: ${t(r.status === 'ready' ? 'maps.ready' : r.status === 'partial' ? 'maps.partial' : 'maps.error')}`); } catch (e) { fail(e); }
}
export const saveArea = (pts: TrackPoint[], name: string) => save(boxAround(pts, 1500), name);
export function MapsPage() {
  const s = settings.value, [old, setOld] = useState<{ n: number; all: number; t: number }>({ n: 0, all: 0, t: 0 }), [busy, setBusy] = useState(false);
  const look = async () => { await read(); const c = (await db.all('cells')).filter((x) => x.key.startsWith('p:')); setOld({ n: c.filter((x) => Date.now() - x.t > FRESH).length, all: c.length, t: c.length ? Math.min(...c.map((x) => x.t)) : 0 }); }; useEffect(() => { look(); }, []);
  const now = async () => { setBusy(true); try { const n = await upkeep(true); say(n ? t('maps.updated', { n }) : t('maps.nothing')); await look(); } catch (e) { fail(e); } setBusy(false); };
  const visible = async () => { const m = mainMap.value; if (!m) return; const n = await ask({ title: t('maps.load'), text: planArea(m.view()).ok ? t('maps.about', { b: bytes(estimate(planArea(m.view()).tiles)) }) : t('maps.tooBig'), input: t('maps.area', { n: areas.value.length + 1 }), inputLabel: t('name'), ok: t('save') }); if (n) save(m.view(), n); };
  return <Page><div class="panel"><Head tone="light" /><h1>{t(old.n ? 'maps.old' : old.all || areas.value.length ? 'maps.fresh' : 'maps.empty', { n: old.n })}</h1><p>{t('maps.sub')}</p><Btn kind="sand" icon="refresh" busy={busy} onClick={now}>{t('maps.now')}</Btn></div>
    <div class="body"><h2>{t('maps.offline')}</h2>{!areas.value.length && <Empty icon="download">{t('maps.none')}</Empty>}<div class="rows">{areas.value.map((a) => <div class="row" key={a.id}><span class="rt"><b>{a.name}</b><em>{a.status === 'loading' ? t('maps.loading', { p: Math.round(a.done / Math.max(1, a.tiles) * 100) }) : `${t(a.status === 'ready' ? 'maps.ready' : a.status === 'partial' ? 'maps.partial' : 'maps.error')}, ${bytes(a.bytes)}`}</em>{a.status === 'loading' ? <progress max={a.tiles} value={a.done} /> : <em>{t('maps.age', { d: day(a.updated) })}</em>}</span>{a.status !== 'loading' && a.status !== 'ready' && <Round icon="refresh" label={t('retry')} onClick={() => loadArea(a, (x) => { areas.value = areas.value.map((y) => y.id === x.id ? x : y); }).catch(fail)} />}<Round icon={a.status === 'loading' ? 'close' : 'trash'} label={t(a.status === 'loading' ? 'cancel' : 'delete')} onClick={async () => { if (a.status === 'loading') { cancelArea(a.id); return; } if (await ask({ title: t('maps.deleteAsk'), text: a.name, ok: t('delete'), danger: true })) { await db.dropArea(a.id); await read(); } }} /></div>)}</div>
      <Btn icon="download" class="full" onClick={visible}>{t('maps.load')}</Btn>
      <div class="rows"><Toggle title={t('maps.auto')} on={s.autoUpdate} onChange={(autoUpdate) => set({ autoUpdate })} /><Toggle title={t('maps.wifi')} on={s.wifiOnly} onChange={(wifiOnly) => set({ wifiOnly })} /></div>
      <h2>{t('maps.sources')}</h2><div class="rows"><Row title={t('maps.places')} sub="OpenStreetMap" value={old.t ? t('maps.age', { d: day(old.t, { day: 'numeric', month: 'numeric' }) }) : t('maps.weekly')} /><Row title={t('maps.tiles')} sub="OpenFreeMap" value={t('maps.weekly')} /><Row title={t('maps.weather')} sub="Open-Meteo" value={t('maps.live')} /></div></div></Page>;
}
