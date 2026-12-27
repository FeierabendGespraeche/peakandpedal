import { useEffect, useRef, useState } from 'preact/hooks';
import { useSignalEffect } from '@preact/signals';
import type { Trail } from '../types';
import { byId, mainMap, picked, placeState, trail } from '../map/main';
import { PIN } from '../map/pmap';
import { Round } from '../ui/kit';
import { Icon } from '../ui/icons';
import { fail, go, say } from '../ui/nav';
import { lang, t } from '../lib/i18n';
import { set, settings } from '../lib/settings';
import { distance, join } from '../lib/units';
import { dist, toLine } from '../lib/geo';
import { fix, position, problem } from '../rec/recorder';
import { inbox } from '../data/upkeep';
import { search, searchStored, type Hit } from '../data/search';
import { stitch, trailsAround, trailShape } from '../data/trails';
import * as plan from './planner';
import { facts, title } from './Place';
import { openLocationSettings } from '../rec/recorder';

const KINDS = ['hut', 'shelter', 'water', 'food', 'transit', 'peak', 'view', 'medical'] as const;
const LOOKS = ['topo', 'grey', 'night', 'aerial'] as const;
export const follow = { on: false };
export async function locate() { follow.on = true; const m = mainMap.value; if (!fix.value) say(t('rec.wait')); const f = await position(); if (f && m) m.map.easeTo({ center: [f.lng, f.lat], zoom: Math.max(14, m.map.getZoom()), duration: 700 }); else if (problem.value !== 'denied') say(t(problem.value === 'off' ? 'rec.gpsOff' : 'rec.wait')); }

export function MapTab() {
  const s = settings.value, m = mainMap.value, [open, setOpen] = useState<'' | 'look' | 'search' | 'trails'>(''), [list, setList] = useState<Trail[] | null>(null), [three, setThree] = useState(!!m?.is3d), [turned, setTurned] = useState(0);
  useSignalEffect(() => { const p = problem.value; if (p === 'denied' && follow.on) { follow.on = false; say(t('rec.denied'), t('rec.allow'), openLocationSettings); } });
  useEffect(() => { if (!m) return; const r = () => setTurned(Math.round(m.map.getBearing())); m.map.on('rotate', r); return () => { m.map.off('rotate', r); }; }, [m]);
  const pick = (k: string) => set({ hidden: s.hidden.includes(k) ? s.hidden.filter((x) => x !== k) : [...s.hidden, k] });
  const stand = () => { if (!m) return; const on = !m.is3d; setThree(on); m.terrain(on); m.map.easeTo({ pitch: on ? 62 : 0, bearing: on ? m.map.getBearing() || -20 : 0, zoom: on ? Math.max(12, m.map.getZoom()) : m.map.getZoom(), duration: 1100 }); };
  const trails = async () => { setOpen('trails'); setList(null); try { setList(await trailsAround(m!.view(), s.mode)); } catch (e) { setOpen(''); fail(e); } };
  const take = async (x: Trail) => { setOpen(''); try { const p = stitch(await trailShape(x.id)); trail.value = { ...x, lines: [toLine(p)] }; m!.fit(p, { top: 170, bottom: 260, left: 40, right: 70 }); picked.value = null; } catch (e) { fail(e); } };
  const useTrail = async () => { const x = trail.value!; await plan.openLine(x.name, x.lines[0].map(([lng, lat]) => ({ lng, lat })), s.mode === 'bike' ? x.kind === 'mtb' ? 'mtb' : 'gravel' : 'hike', 'trail', 'OpenStreetMap'); trail.value = null; go({ id: 'plan' }); };
  const unread = inbox.value.filter((x) => !x.read).length, p = picked.value;
  return <div class="over">
    {open === 'search' ? <Search onClose={() => setOpen('')} /> : <>
      <div class="top"><button type="button" class="find" onClick={() => setOpen('search')}><Icon n="search" s={20} /><span>{t('map.search')}</span></button>
        <div class="mode" role="radiogroup" aria-label={t('go.title')}>{(['foot', 'bike'] as const).map((k) => <button type="button" role="radio" aria-checked={s.mode === k} aria-label={t(`map.${k}`)} onClick={() => { set({ mode: k }); plan.sport.value = k === 'bike' ? 'gravel' : 'hike'; }} key={k}><Icon n={k === 'foot' ? 'hike' : 'bike'} s={21} /></button>)}</div></div>
      <div class="chips" role="group" aria-label={t('plan.along')}>{KINDS.map((k) => <button type="button" class="chip" aria-pressed={!s.hidden.includes(k)} onClick={() => pick(k)} key={k}><i style={{ background: PIN[k] }} />{t(`kind.${k}`)}</button>)}</div>
      {placeState.value && placeState.value !== 'loading' && <p class="hint">{t(placeState.value === 'far' ? 'map.closer' : 'map.placesFail')}</p>}{placeState.value === 'loading' && <p class="hint"><i class="spin" />{t('loading')}</p>}
      <div class="tools"><div class="stackb"><Round icon="layers" label={t('map.look')} pressed={open === 'look'} onClick={() => setOpen(open === 'look' ? '' : 'look')} /><Round icon="plus" label={t('map.zoomin')} onClick={() => m?.map.zoomIn()} /><Round icon="minus" label={t('map.zoomout')} onClick={() => m?.map.zoomOut()} /></div>
        <button type="button" class="round dark txt" aria-pressed={three} aria-label={t('map.3d')} onClick={stand}>{three ? '2D' : '3D'}</button><Round icon="locate" label={t('map.locate')} onClick={() => { locate(); }} />{turned !== 0 && <button type="button" class="round" aria-label={t('map.north')} onClick={() => m?.map.resetNorth()}><span style={{ transform: `rotate(${-turned}deg)`, display: 'grid' }}><Icon n="go" s={20} /></span></button>}
        <button type="button" class="round" aria-label={`${t('map.inbox')}${unread ? ` (${unread})` : ''}`} onClick={() => go({ id: 'inbox' })}><Icon n="bell" />{unread > 0 && <i class="dot" />}</button></div>
      {open === 'look' && <div class="pop" role="radiogroup" aria-label={t('map.look')}>{LOOKS.map((k) => <button type="button" role="radio" aria-checked={s.map === k} class={`lk ${k}`} onClick={() => { set({ map: k }); setOpen(''); }} key={k}><i /><span>{t(`look.${k}`)}{k === 'aerial' && <small>{t('look.aerialNote')}</small>}</span></button>)}</div>}
      <div class="bottom">
        {open === 'trails' && <div class="card list"><div class="ch"><b>{t('map.trails')}</b><Round icon="close" label={t('close')} onClick={() => setOpen('')} /></div>{list === null ? <p class="wait"><i class="spin" />{t('loading')}</p> : !list.length ? <p>{t('map.noTrails')}</p> : <ul>{list.map((x) => <li key={x.id}><button type="button" onClick={() => take(x)}><b>{x.name}</b><em>{[x.ref !== x.name && x.ref, x.distance && join(distance(x.distance))].filter(Boolean).join(', ')}</em></button></li>)}</ul>}</div>}
        {!open && trail.value && <div class="card pc"><span class="ph" style={{ background: '#485564' }}><Icon n="plan" s={26} /></span><span class="pt"><b>{trail.value.name}</b><em>{[trail.value.ref, trail.value.distance && join(distance(trail.value.distance))].filter(Boolean).join(', ')}</em></span><Round icon="close" label={t('close')} onClick={() => { trail.value = null; }} /><Round icon="next" kind="dark" label={t('tab.plan')} onClick={useTrail} /></div>}
        {!open && !trail.value && p && <button type="button" class="card pc" onClick={() => go({ id: 'place', place: p })}><span class="ph" style={{ background: PIN[p.kind] }}><Icon n={p.kind} s={28} /></span><span class="pt"><b>{title(p)}</b><em>{facts(p).slice(0, 2).join(', ')}</em>{fix.value && <strong>{join(distance(dist(fix.value, p)))}</strong>}</span><span class="round dark"><Icon n="next" /></span></button>}
        {!open && !trail.value && !p && <button type="button" class="trails" onClick={trails}><Icon n="plan" s={18} />{t('map.trails')}</button>}
      </div></>}
  </div>;
}
function Search({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState(''), [hits, setHits] = useState<Hit[]>([]), [st, setSt] = useState<'' | 'busy' | 'none' | string>(''), box = useRef<HTMLInputElement>(null); useEffect(() => { box.current?.focus(); }, []);
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); setSt(''); return; } const c = new AbortController(), x = setTimeout(async () => { setSt('busy'); const own = await searchStored(q); if (c.signal.aborted) return; setHits(own); const g = mainMap.value?.map.getCenter() ?? { lng: 13.8, lat: 47.3 };
      try { const r = await search(q, g, lang(), c.signal); if (c.signal.aborted) return; const all = [...own, ...r.filter((h) => !own.some((o) => o.name === h.name && dist(o, h) < 300))]; setHits(all); setSt(all.length ? '' : 'none'); } catch (e: any) { if (!c.signal.aborted) setSt(own.length ? '' : e?.message?.startsWith('net.') ? e.message : 'none'); } }, 300); return () => { clearTimeout(x); c.abort(); };
  }, [q]);
  const take = (h: Hit) => { onClose(); const m = mainMap.value; m?.map.flyTo({ center: [h.lng, h.lat], zoom: Math.max(14, m.map.getZoom()), duration: 1100 }); picked.value = byId(h.id) ?? { id: h.id, kind: h.type === 'peak' ? 'peak' : 'view', name: h.name, lng: h.lng, lat: h.lat, tags: { pp: 'point', ...(h.detail ? { detail: h.detail } : {}) } }; };
  return <div class="search"><form class="find" role="search" onSubmit={(e) => { e.preventDefault(); if (hits[0]) take(hits[0]); }}><Icon n="search" s={20} /><input ref={box} value={q} onInput={(e) => setQ(e.currentTarget.value)} placeholder={t('map.search')} aria-label={t('map.search')} enterkeyhint="search" autocomplete="off" /><Round icon="close" label={t('close')} onClick={onClose} /></form>
    <ul aria-live="polite">{hits.map((h) => <li key={h.id}><button type="button" onClick={() => take(h)}><b>{h.name}</b><em>{h.detail}</em></button></li>)}{st === 'busy' && !hits.length && <li class="wait"><i class="spin" />{t('loading')}</li>}{st && st !== 'busy' && <li class="wait">{t(st === 'none' ? 'map.noHits' : st)}</li>}</ul></div>;
}
/** A long press sets a free point on the map. */
export async function dropPoint(lng: number, lat: number) { picked.value = { id: `x${lng.toFixed(5)},${lat.toFixed(5)}`, kind: 'view', name: t('one.point'), lng, lat, tags: { pp: 'point' } }; }
