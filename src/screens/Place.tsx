import { useEffect, useState } from 'preact/hooks';
import type { Place } from '../types';
import { Btn, Head, Num, Page, Row, Round } from '../ui/kit';
import { Icon } from '../ui/icons';
import { fix, position } from '../rec/recorder';
import { osmUrl, phoneOf, waterState, webOf, winterRoom } from '../data/places';
import { steep } from '../data/avalanche';
import { Avalanche } from '../ui/avalanche';
import { Mountain } from '../ui/mountain';
import { docOf, type Doc } from '../data/doc';
import { refugeOf, type Refuge } from '../data/refuges';
import { Warnings } from '../ui/warnings';
import { Credit, Picture, isBivouac, usePicture } from '../ui/picture';
import { coordinates, distance, height, join, time, temperature, day } from '../lib/units';
import { bearing, dist } from '../lib/geo';
import { side } from '../lib/compass';
import { t } from '../lib/i18n';
import { call, openUrl, shareText } from '../lib/device';
import { go, say } from '../ui/nav';
import { elevation } from '../map/tiles';
import { at, forecast, isStorm, type Forecast } from '../data/weather';
import * as plan from './planner';

const yn = (v?: string) => v === undefined ? undefined : v === 'no' ? t('no') : v === 'yes' ? t('yes') : v;
/** "yes" or the number of beds in it. */
const winter = (a: Record<string, string>) => { const n = a['capacity:winter_room'] ?? (/^[1-9]\d*$/.test(a.winter_room ?? '') ? a.winter_room : undefined); return n ? `${n} ${t('f.beds')}` : yn(a.winter_room); };
export const typeName = (p: Place) => { const a = p.tags; if (a.pp) return a.detail ?? t('one.point'); if (p.kind === 'water') return t(a.natural === 'spring' ? 'one.spring' : a.amenity === 'watering_place' ? 'one.trough' : a.amenity === 'fountain' ? 'one.fountain' : a.man_made === 'water_well' ? 'one.well' : 'one.water'); if (p.kind === 'shelter' && isBivouac(p)) return t('one.bivouac'); if (p.kind === 'food' && a.shop) return t(a.shop === 'bakery' ? 'one.bakery' : 'one.shop'); if (p.kind === 'peak' && (a.natural === 'saddle' || a.mountain_pass === 'yes')) return t('one.pass'); if (p.kind === 'toilet') return t(a.amenity === 'shower' ? 'one.shower' : 'one.toilet'); if (p.kind === 'camp') return t(a.tourism === 'picnic_site' ? 'one.picnic' : a.leisure === 'firepit' ? 'one.fire' : a.backcountry === 'yes' ? 'one.trek' : 'one.camp'); if (p.kind === 'bike') return t(a.shop ? 'one.bikeshop' : a.amenity === 'compressed_air' ? 'one.pump' : a.amenity === 'charging_station' ? 'one.charge' : 'one.repair'); if (p.kind === 'nature') return t(a.ford ? 'one.ford' : a.waterway ? 'one.waterfall' : a.natural === 'cave_entrance' ? 'one.cave' : a.highway ? 'one.ferrata' : 'one.bathing'); if (p.kind === 'guide') return t(a.amenity === 'atm' ? 'one.atm' : a.amenity === 'parking' ? 'one.parking' : a.highway === 'trailhead' ? 'one.trailhead' : a.information === 'guidepost' ? 'one.guidepost' : a.amenity === 'ranger_station' ? 'one.ranger' : 'one.info'); if (p.kind === 'medical') { if (a.emergency === 'defibrillator') return t('one.defi'); if (a.emergency === 'access_point' || a.highway === 'emergency_access_point') return t('one.access'); if (a.emergency === 'phone') return t('one.phone'); if (a.emergency === 'mountain_rescue') return t('one.rescue'); if (a.amenity === 'pharmacy') return t('one.pharmacy'); if (a.amenity === 'hospital') return t('one.hospital'); } return t(`one.${p.kind}`); };
export const title = (p: Place) => p.name || typeName(p);
/** Short facts for cards and lists. Only what the entry really says. */
export function facts(p: Place): string[] {
  const o: string[] = [], a = p.tags; if (p.name && p.name !== typeName(p)) o.push(typeName(p)); if (p.ele !== undefined) o.push(join(height(p.ele)));
  if (p.kind === 'water') { o.push(t(`water.${waterState(p)}`)); if (a.intermittent === 'yes' || a.seasonal === 'yes') o.push(t('water.dry')); } if (p.kind === 'hut' && winterRoom(a)) o.push(t('f.winter')); if (a.highway === 'via_ferrata' && /^[0-6]$/.test(a.via_ferrata_scale ?? '')) o.push(`K${a.via_ferrata_scale}`); if (p.kind === 'toilet' && a.fee === 'yes') o.push(t('f.fee')); if (p.kind === 'shelter' && a.shelter_type && a.shelter_type !== 'basic_hut') { const k = `shelter.${a.shelter_type}`; const s = t(k); o.push(s === k ? t('shelter.other') : s); } return o;
}
export function PlacePage({ place: p }: { place: Place }) {
  const a = p.tags, [ele, setEle] = useState(p.ele), [wx, setWx] = useState<Forecast | null | 'none'>(null), v = usePicture(p), [doc, setDoc] = useState<Doc | null>(null), [ref, setRef] = useState<Refuge | null>(null), f = fix.value, tel = phoneOf(p), web = webOf(p), free = !!a.pp;
  useEffect(() => { let on = true; if (ele === undefined) elevation(p.lng, p.lat).then((e) => on && e !== undefined && setEle(e)).catch(() => undefined); docOf(p).then((d) => on && setDoc(d)).catch(() => undefined); refugeOf(p).then((d) => on && setRef(d)).catch(() => undefined); forecast(p.lng, p.lat, p.ele).then((r) => on && setWx(r)).catch(() => on && setWx('none')); return () => { on = false; }; }, []);
  const said = (v?: boolean) => v === undefined ? undefined : t(v ? 'yes' : 'no'), sleeps = p.kind === 'hut' || p.kind === 'shelter', beds = sleeps ? a.capacity ?? a.beds ?? (ref?.beds ? String(ref.beds) : undefined) : a.beds, rows: [string, string | undefined][] = [['f.type', !free ? typeName(p) : undefined], ['f.winter', p.kind === 'hut' ? winter(a) : undefined], ['f.water', p.kind === 'hut' || p.kind === 'shelter' ? yn(a.drinking_water) : p.kind === 'water' ? t(`water.${waterState(p)}`) : undefined], ['f.fire', yn(a.fireplace) ?? said(ref?.fire)], ['f.state', ref?.state], ['f.stove', said(ref?.stove)], ['f.blankets', said(ref?.blankets)], ['f.near', said(ref?.water)], ['f.openside', ref?.open ? t('yes') : undefined], ['f.spaces', a.amenity === 'parking' ? a.capacity : undefined], ['f.hours', a.opening_hours], ['f.facilities', doc?.facilities || undefined], ['f.booking', yn(a.reservation) ?? (doc?.bookable === undefined ? undefined : t(doc.bookable ? 'yes' : 'no'))], ['f.wifi', yn(a.internet_access)], ['f.dog', yn(a.dog)], ['f.fee', yn(a.fee)], ['f.operator', a.operator], ['f.address', a['addr:city'] && [a['addr:street'], a['addr:housenumber'], a['addr:postcode'], a['addr:city']].filter(Boolean).join(' ')]];
  const co = coordinates(p.lat, p.lng), wp = { lng: p.lng, lat: p.lat, name: free && p.name === t('one.point') ? undefined : title(p) };
  const here = async () => { plan.clear(); if (!f) say(t('rec.wait')); const p0 = f ?? await position(); if (p0) plan.addPoint({ lng: p0.lng, lat: p0.lat, name: t('plan.here') }); else say(t('rec.gpsOff')); plan.setPoint('end', wp); go({ id: 'plan' }); }, add = () => { plan.insertPoint(wp); go({ id: 'plan' }); };
  const marked = plan.isMarked(p.id), now = Date.now(), slots = wx && wx !== 'none' ? [0, 3, 6, 9, 12].map((h) => at(wx, now + h * 3600e3)).filter((x) => !!x) : [];
  return <Page class="place"><div class="hero has on"><Picture p={p} v={v} alt={title(p)} /><Head tone="light" right={<Round icon="share" label={t('share')} onClick={async () => { const r = await shareText(`${t('place.shareText', { name: title(p), coords: co.join(' ') })}\nhttps://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=16/${p.lat}/${p.lng}`, title(p)); if (r === 'copied') say(t('share.copied')); }} />} /><h1>{title(p)}</h1><p>{[ele !== undefined && join(height(ele)), !free && p.name && p.name !== typeName(p) && typeName(p)].filter(Boolean).join(', ')}</p></div>
    <Credit p={p} v={v} />
    <div class="body"><div class="nums">{beds && /^\d+$/.test(beds) && <Num v={beds} label={t('f.beds')} />}{ele !== undefined && <Num v={height(ele)} label={t('f.ele')} />}{f && <Num v={distance(dist(f, p))} label={`${t('place.away')}, ${compass(bearing(f, p))}`} />}</div>
      <div class="pair"><Btn icon="plan" onClick={here}>{t('place.route')}</Btn>{plan.via.value.length > 1 && <Btn kind="sand" icon="plus" onClick={add}>{t('place.addVia')}</Btn>}{plan.points.value.length > 1 && !free && <Btn kind="sand" icon="mark" aria-pressed={marked} onClick={() => plan.toggleMark(p)}>{t(marked ? 'off.marked' : 'off.mark')}</Btn>}{tel && <Btn kind="sand" icon="phone" onClick={() => call(tel)}>{t('place.call')}</Btn>}</div>
      <h2>{t('plan.weather')}</h2>{wx === 'none' ? <p class="mut">{t('wx.none')}</p> : <div class="wx" aria-busy={!wx}>{slots.map((h) => <div class={isStorm(h.code) ? 'bad' : ''} key={h.t}><span>{time(h.t)}</span><strong>{join(temperature(h.temp))}</strong><em>{isStorm(h.code) ? <Icon n="storm" s={17} /> : `${Math.round(h.rainP)} %`}</em></div>)}</div>}
      <Warnings place={{ lng: p.lng, lat: p.lat }} />
      <Mountain lng={p.lng} lat={p.lat} ele={ele} />
      {steep(p.lng, p.lat, ele) && !['food', 'transit', 'medical', 'bike', 'toilet'].includes(p.kind) && <Avalanche place={{ lng: p.lng, lat: p.lat, ele }} />}
      <div class="rows">{rows.filter((r) => r[1]).map(([k, v]) => <Row title={t(k)} value={v} key={k} />)}<Row title={t('f.coords')} value={<span class="nm">{co[0]}{co[1] && <><br />{co[1]}</>}</span>} />{doc && <Row icon="web" title="Department of Conservation" sub={t('doc.sub')} onClick={() => openUrl(doc.url)} />}{ref && <Row icon="web" title="refuges.info, CC BY-SA 2.0" sub={t('ref.sub')} onClick={() => openUrl(ref.url)} />}{web && <Row icon="web" title={t('place.web')} sub={new URL(web).hostname.replace(/^www\./, '')} onClick={() => openUrl(web)} />}{!free && /^[nwr]\d/.test(p.id) && <Row icon="edit" title={t('place.osm')} sub="OpenStreetMap" onClick={() => openUrl(osmUrl(p))} />}</div>
      {a.ford && p.kind === 'nature' && <p class="note">{t('ford.note')}</p>}{p.kind === 'hut' && <p class="note">{t('place.verify')}</p>}{p.checked && <p class="mut">{t('place.checked', { d: day(+new Date(p.checked)) })}</p>}
    </div></Page>;
}
const compass = (b: number) => side(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(b / 45) % 8]);
