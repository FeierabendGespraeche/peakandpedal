import { useEffect, useState } from 'preact/hooks';
import { useSignalEffect } from '@preact/signals';
import type { Trail } from '../types';
import { byId, mainMap, picked, placeState, trail } from '../map/main';
import { PIN } from '../map/pmap';
import { hasSheet } from '../map/official';
import { Round } from '../ui/kit';
import { Icon } from '../ui/icons';
import { fail, go, say } from '../ui/nav';
import { t } from '../lib/i18n';
import { set, settings } from '../lib/settings';
import { distance, join } from '../lib/units';
import { openUrl } from '../lib/device';
import { dist } from '../lib/geo';
import { fix, position, problem } from '../rec/recorder';
import { inbox } from '../data/upkeep';
import { placeOf, type Hit } from '../data/search';
import { CardPicture } from '../ui/picture';
import { Search } from '../ui/search';
import { shapeOf, trailsAround } from '../data/trails';
import { makerOf } from '../data/official';
import { KindChips, LineSample, TrailFacts, TrailIcon, TrailList } from '../ui/parts';
import { SURFACES } from '../lib/surface';
import * as plan from './planner';
import { facts, title } from './Place';
import { openLocationSettings } from '../rec/recorder';

const LOOKS = ['topo', 'grey', 'night', 'aerial', 'official'] as const;
export const follow = { on: false };
export async function locate() { follow.on = true; const m = mainMap.value; if (!fix.value) say(t('rec.wait')); const f = await position(); if (f && m) m.map.easeTo({ center: [f.lng, f.lat], zoom: Math.max(14, m.map.getZoom()), duration: 700 }); else if (problem.value !== 'denied') say(t(problem.value === 'off' ? 'rec.gpsOff' : 'rec.wait')); }

export function MapTab() {
  const s = settings.value, m = mainMap.value, [open, setOpen] = useState<'' | 'look' | 'search' | 'trails'>(''), [list, setList] = useState<Trail[] | null>(null), [three, setThree] = useState(!!m?.is3d), [turned, setTurned] = useState(0);
  useSignalEffect(() => { const p = problem.value; if (p === 'denied' && follow.on) { follow.on = false; say(t('rec.denied'), t('rec.allow'), openLocationSettings); } });
  useEffect(() => { if (!m) return; const r = () => setTurned(Math.round(m.map.getBearing())); m.map.on('rotate', r); return () => { m.map.off('rotate', r); }; }, [m]);
  const stand = () => { if (!m) return; const on = !m.is3d; setThree(on); m.terrain(on); m.map.easeTo({ pitch: on ? 62 : 0, bearing: on ? m.map.getBearing() || -20 : 0, zoom: on ? Math.max(12, m.map.getZoom()) : m.map.getZoom(), duration: 1100 }); };
  const trails = async () => { setOpen('trails'); setList(null); try { setList(await trailsAround(m!.view(), s.mode)); } catch (e) { setOpen(''); fail(e); } };
  const take = async (x: Trail) => { setOpen(''); picked.value = null; trail.value = { ...x, points: undefined }; try { const y = await shapeOf(x); if (trail.value?.id !== x.id) return; trail.value = y; m!.fit(y.points, { top: 170, bottom: 260, left: 40, right: 70 }); } catch (e) { if (trail.value?.id === x.id) trail.value = null; fail(e); } };
  const useTrail = async () => { const x = trail.value!; if (!x.points) return; await plan.openLine(x.name, x.points, x.fit[0] ?? 'gravel', 'trail', x.source ?? 'OpenStreetMap', x.parts); trail.value = null; go({ id: 'plan' }); };
  // a place found by text shows its full entry as soon as the map around it is loaded
  useSignalEffect(() => { const x = picked.value, y = x?.tags.pp ? byId(x.id) : undefined; if (y) picked.value = y; });
  const unread = inbox.value.filter((x) => !x.read).length, p = picked.value;
  return <div class="over">
    {open === 'search' ? <MapSearch onClose={() => setOpen('')} /> : <>
      <div class="top"><button type="button" class="find" onClick={() => setOpen('search')}><Icon n="search" s={20} /><span>{t('map.search')}</span></button>
        <div class="mode" role="radiogroup" aria-label={t('go.title')}>{(['foot', 'bike'] as const).map((k) => <button type="button" role="radio" aria-checked={s.mode === k} aria-label={t(`map.${k}`)} onClick={() => { set({ mode: k }); plan.sport.value = k === 'bike' ? 'gravel' : 'hike'; }} key={k}><Icon n={k === 'foot' ? 'hike' : 'bike'} s={21} /></button>)}</div></div>
      <KindChips />
      {placeState.value && placeState.value !== 'loading' && <p class="hint">{t(placeState.value === 'far' ? 'map.closer' : 'map.placesFail')}</p>}{placeState.value === 'loading' && <p class="hint"><i class="spin" />{t('loading')}</p>}
      <div class="tools"><div class="stackb"><Round icon="layers" label={t('map.look')} pressed={open === 'look'} onClick={() => setOpen(open === 'look' ? '' : 'look')} /><Round icon="plus" label={t('map.zoomin')} onClick={() => m?.map.zoomIn()} /><Round icon="minus" label={t('map.zoomout')} onClick={() => m?.map.zoomOut()} /></div>
        <button type="button" class="round dark txt" aria-pressed={three} aria-label={t('map.3d')} onClick={stand}>{three ? '2D' : '3D'}</button><Round icon="locate" label={t('map.locate')} onClick={() => { locate(); }} />{turned !== 0 && <button type="button" class="round" aria-label={t('map.north')} onClick={() => m?.map.resetNorth()}><span style={{ transform: `rotate(${-turned}deg)`, display: 'grid' }}><Icon n="go" s={20} /></span></button>}
        <button type="button" class="round" aria-label={`${t('map.inbox')}${unread ? ` (${unread})` : ''}`} onClick={() => go({ id: 'inbox' })}><Icon n="bell" />{unread > 0 && <i class="dot" />}</button></div>
      {open === 'look' && <div class="pop" role="radiogroup" aria-label={t('map.look')}>{LOOKS.filter((k) => k !== 'official' || s.map === k || (() => { const c = m!.map.getCenter(); return hasSheet(c.lng, c.lat); })()).map((k) => <button type="button" role="radio" aria-checked={s.map === k} class={`lk ${k}`} onClick={() => { set({ map: k }); setOpen(''); }} key={k}><i /><span>{t(`look.${k}`)}</span></button>)}<div class="lines"><b>{t('plan.surface')}</b>{SURFACES.slice(0, 3).map((k) => <span key={k}><LineSample s={k} color="currentColor" />{t(`surface.${k}`)}</span>)}</div></div>}
      <div class="bottom">
        {open === 'trails' && <div class="card list"><div class="ch"><b>{t('map.trails')}</b><Round icon="close" label={t('close')} onClick={() => setOpen('')} /></div>{list === null ? <p class="wait"><i class="spin" />{t('loading')}</p> : !list.length ? <p>{t('map.noTrails')}</p> : <TrailList list={list} onChange={setList} onPick={take} />}</div>}
        {!open && trail.value && <div class="card pc tc"><TrailIcon x={trail.value} /><span class="pt"><b>{trail.value.name}</b><em>{trail.value.fit.map((k) => t(`sport.${k}`)).join(', ')}</em><TrailFacts x={trail.value} busy />{trail.value.noDogs && <em>{`${t('f.dog')}: ${t('no')}`}</em>}{trail.value.note && <em class="tn">{trail.value.note}</em>}{makerOf(trail.value) && <button type="button" class="link" onClick={() => openUrl(trail.value!.web ?? makerOf(trail.value!)!.url)}>{makerOf(trail.value)!.name}</button>}</span><Round icon="close" label={t('close')} onClick={() => { trail.value = null; }} /><Round icon="next" kind="dark" label={t('tab.plan')} disabled={!trail.value.points} onClick={useTrail} /></div>}
        {!open && !trail.value && p && <button type="button" class="card pc wp" aria-label={[title(p), ...facts(p).slice(0, 2)].join(', ')} style={{ '--pin': PIN[p.kind] }} onClick={() => go({ id: 'place', place: p })}><CardPicture p={p} key={p.id + (p.tags.pp ?? '')} /><span class="pt"><b>{title(p)}</b><em>{facts(p).slice(0, 2).join(', ')}</em>{fix.value && <strong>{join(distance(dist(fix.value, p)))}</strong>}</span><span class="round dark"><Icon n="next" /></span></button>}
        {!open && !trail.value && !p && <button type="button" class="trails" onClick={trails}><Icon n="plan" s={18} />{t('map.trails')}</button>}
      </div></>}
  </div>;
}
function MapSearch({ onClose }: { onClose: () => void }) {
  const take = (h: Hit) => { onClose(); const m = mainMap.value; m?.map.flyTo({ center: [h.lng, h.lat], zoom: Math.max(14, m.map.getZoom()), duration: 1100 }); picked.value = byId(h.id) ?? placeOf(h); };
  return <Search hint={t('map.search')} onTake={take} onClose={onClose} />;
}
/** A long press sets a free point on the map. */
export async function dropPoint(lng: number, lat: number) { picked.value = { id: `x${lng.toFixed(5)},${lat.toFixed(5)}`, kind: 'view', name: t('one.point'), lng, lat, tags: { pp: 'point' } }; }
