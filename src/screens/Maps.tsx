import { useEffect, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import * as db from '../lib/db';
import type { OfflineArea } from '../types';
import { Btn, Empty, Head, Page, Round, Row, Toggle } from '../ui/kit';
import { ask, fail, go, say } from '../ui/nav';
import { locale, t } from '../lib/i18n';
import { bytes, day } from '../lib/units';
import { set, settings } from '../lib/settings';
import { planArea } from '../map/tiles';
import { cellsIn, isOld } from '../data/places';
import { BOX_CELLS, cancel, drop, load, settle } from '../data/pack';
import { mainMap } from '../map/main';
import { upkeep } from '../data/upkeep';

const areas = signal<OfflineArea[]>([]); const read = async () => { areas.value = (await settle()).sort((a, b) => b.created - a.created); };
const show = (x: OfflineArea) => { areas.value = areas.value.some((y) => y.id === x.id) ? areas.value.map((y) => y.id === x.id ? x : y) : [x, ...areas.value]; };
/** What a saved area holds, and in plain words what it does not. */
const holds = (a: OfflineArea) => a.places === undefined ? t(a.status === 'ready' ? 'maps.ready' : a.status === 'partial' ? 'maps.partial' : 'maps.error') : [t('off.map'), `${t('off.places')}: ${a.places.toLocaleString(locale())}`, ...(a.photos ? [`${t('off.pics')}: ${a.photos}`] : [])].join(', ');
const lacks = (a: OfflineArea) => { const m = a.missing; return m ? [m.tiles && t('miss.tiles', { n: m.tiles }), m.cells && t('miss.cells', { n: m.cells }), m.photos && t('miss.photos', { n: m.photos })].filter(Boolean).join('. ') : ''; };
/** Loads an area while the person moves on in the app, and says in the end what is there and what is missing. An older copy of the same route goes once the new one is complete. */
export async function start(a: OfflineArea) {
  show(a); navigator.storage?.persist?.().catch(() => undefined);
  try { const r = await load(a, show); if (r.status === 'ready' && r.route) { for (const o of areas.value) if (o.route === r.route && o.id !== r.id && o.created < r.created) await drop(o.id); await read(); } const l = lacks(r); say(`${r.name}: ${l || holds(r)}`, l ? t('more') : undefined, () => go({ id: 'maps' })); } catch (e) { fail(e); }
}
/** Map, terrain and places for the part of the map on the screen. */
export async function save(box: [number, number, number, number], name: string) {
  const p = planArea(box); if (!p.ok || !cellsIn(box, BOX_CELLS).length) return say(t('maps.tooBig')); say(t('maps.about', { b: bytes(p.bytes) }));
  await start({ id: db.uid(), name, bbox: box, minzoom: 6, maxzoom: p.maxzoom, demzoom: p.demzoom, tiles: p.tiles, bytes: 0, done: 0, created: Date.now(), updated: 0, status: 'loading' });
}
export function MapsPage() {
  const s = settings.value, [old, setOld] = useState<{ n: number; all: number; t: number }>({ n: 0, all: 0, t: 0 }), [busy, setBusy] = useState(false);
  const look = async () => { await read(); const c = (await db.all('cells')).filter((x) => x.key.startsWith('p:')); setOld({ n: c.filter((x) => isOld(x)).length, all: c.length, t: c.length ? Math.min(...c.map((x) => x.t)) : 0 }); }; useEffect(() => { look(); }, []);
  const now = async () => { setBusy(true); try { const n = await upkeep(true); say(n ? t('maps.updated', { n }) : t('maps.nothing')); await look(); } catch (e) { fail(e); } setBusy(false); };
  const visible = async () => { const m = mainMap.value; if (!m) return; const p = planArea(m.view()); if (!p.ok || !cellsIn(m.view(), BOX_CELLS).length) return say(t('maps.tooBig')); const n = await ask({ title: t('maps.load'), text: t('maps.about', { b: bytes(p.bytes) }), input: t('maps.area', { n: areas.value.length + 1 }), inputLabel: t('name'), ok: t('save') }); if (n) save(m.view(), n); };
  return <Page><div class="panel"><Head tone="light" /><h1>{t(old.n ? 'maps.old' : old.all || areas.value.length ? 'maps.fresh' : 'maps.empty', { n: old.n })}</h1><p>{t('maps.sub')}</p><Btn kind="sand" icon="refresh" busy={busy} onClick={now}>{t('maps.now')}</Btn></div>
    <div class="body"><h2>{t('maps.offline')}</h2>{!areas.value.length && <Empty icon="download">{t('maps.none')}</Empty>}<div class="rows">{areas.value.map((a) => <div class="row" key={a.id}><span class="rt"><b>{a.name}</b><em>{a.status === 'loading' ? t('maps.loading', { p: Math.round(a.done / Math.max(1, a.tiles) * 100) }) : `${holds(a)}, ${bytes(a.bytes)}`}</em>{a.status !== 'loading' && lacks(a) && <em class="bad">{lacks(a)}</em>}{a.status === 'loading' ? <progress max={a.tiles} value={a.done} /> : a.updated > 0 && <em>{t('maps.age', { d: day(a.updated) })}</em>}</span>{a.status !== 'loading' && a.status !== 'ready' && <Round icon="refresh" label={t('retry')} onClick={() => start(a)} />}<Round icon={a.status === 'loading' ? 'close' : 'trash'} label={t(a.status === 'loading' ? 'cancel' : 'delete')} onClick={async () => { if (a.status === 'loading') { cancel(a.id); return; } if (await ask({ title: t('maps.deleteAsk'), text: a.name, ok: t('delete'), danger: true })) { await drop(a.id); await read(); } }} /></div>)}</div>
      <Btn icon="download" class="full" onClick={visible}>{t('maps.load')}</Btn>
      <div class="rows"><Toggle title={t('maps.auto')} on={s.autoUpdate} onChange={(autoUpdate) => set({ autoUpdate })} /><Toggle title={t('maps.wifi')} on={s.wifiOnly} onChange={(wifiOnly) => set({ wifiOnly })} /></div>
      <h2>{t('maps.sources')}</h2><div class="rows"><Row title={t('maps.places')} sub="OpenStreetMap" value={old.t ? t('maps.age', { d: day(old.t, { day: 'numeric', month: 'numeric' }) }) : t('maps.weekly')} /><Row title={t('maps.tiles')} sub="OpenFreeMap" value={t('maps.weekly')} /><Row title={t('maps.weather')} sub="Open-Meteo" value={t('maps.live')} /></div></div></Page>;
}
