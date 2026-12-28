import { useEffect, useRef, useState } from 'preact/hooks';
import type { Place } from '../types';
import { Btn, Head, Num, Page, Row, Round } from '../ui/kit';
import { Icon } from '../ui/icons';
import { PIN } from '../map/pmap';
import { fix, position } from '../rec/recorder';
import { BIVOUAC, osmUrl, phoneOf, waterState, webOf, winterRoom } from '../data/places';
import { photoOf, type Photo } from '../data/photo';
import { coordinates, distance, height, join, time, temperature, day } from '../lib/units';
import { bearing, dist } from '../lib/geo';
import { lang, t } from '../lib/i18n';
import { call, openUrl, shareText } from '../lib/device';
import { go, say } from '../ui/nav';
import { elevation } from '../map/tiles';
import { at, forecast, isStorm, type Forecast } from '../data/weather';
import * as plan from './planner';

const yn = (v?: string) => v === undefined ? undefined : v === 'no' ? t('no') : v === 'yes' ? t('yes') : v;
/** "yes" or the number of beds in it. */
const winter = (a: Record<string, string>) => { const n = a['capacity:winter_room'] ?? (/^[1-9]\d*$/.test(a.winter_room ?? '') ? a.winter_room : undefined); return n ? `${n} ${t('f.beds')}` : yn(a.winter_room); };
export const typeName = (p: Place) => { const a = p.tags; if (a.pp) return a.detail ?? t('one.point'); if (p.kind === 'water') return t(a.natural === 'spring' ? 'one.spring' : a.amenity === 'watering_place' ? 'one.trough' : a.amenity === 'fountain' ? 'one.fountain' : a.man_made === 'water_well' ? 'one.well' : 'one.water'); if (p.kind === 'shelter' && (/_hut$/.test(a.tourism ?? '') || a.shelter_type === 'basic_hut' || (BIVOUAC.test(p.name) && a.shelter_type !== 'lean_to'))) return t('one.bivouac'); if (p.kind === 'food' && a.shop) return t('one.shop'); if (p.kind === 'medical') { if (a.emergency === 'defibrillator') return t('one.defi'); if (a.emergency === 'phone') return t('one.phone'); if (a.emergency === 'mountain_rescue') return t('one.rescue'); if (a.amenity === 'pharmacy') return t('one.pharmacy'); if (a.amenity === 'hospital') return t('one.hospital'); } return t(`one.${p.kind}`); };
export const title = (p: Place) => p.name || typeName(p);
/** Short facts for cards and lists. Only what the entry really says. */
export function facts(p: Place): string[] {
  const o: string[] = [], a = p.tags; if (p.name && p.name !== typeName(p)) o.push(typeName(p)); if (p.ele !== undefined) o.push(join(height(p.ele)));
  if (p.kind === 'water') { o.push(t(`water.${waterState(p)}`)); if (a.intermittent === 'yes' || a.seasonal === 'yes') o.push(t('water.dry')); } if (p.kind === 'hut' && winterRoom(a)) o.push(t('f.winter')); if (p.kind === 'shelter' && a.shelter_type && a.shelter_type !== 'basic_hut') { const k = `shelter.${a.shelter_type}`; const s = t(k); o.push(s === k ? t('shelter.other') : s); } return o;
}
export function PlacePage({ place: p }: { place: Place }) {
  const a = p.tags, [ele, setEle] = useState(p.ele), [wx, setWx] = useState<Forecast | null | 'none'>(null), [pic, setPic] = useState<Photo | null>(null), [seen, setSeen] = useState(false), alive = useRef(true), f = fix.value, tel = phoneOf(p), web = webOf(p), free = !!a.pp;
  useEffect(() => { let on = true; if (ele === undefined) elevation(p.lng, p.lat).then((e) => on && e !== undefined && setEle(e)).catch(() => undefined); forecast(p.lng, p.lat, p.ele).then((r) => on && setWx(r)).catch(() => on && setWx('none')); photoOf(p).then((x) => on && setPic(x)); return () => { on = alive.current = false; }; }, []);
  const beds = a.capacity ?? a.beds, rows: [string, string | undefined][] = [['f.type', !free ? typeName(p) : undefined], ['f.winter', p.kind === 'hut' ? winter(a) : undefined], ['f.water', p.kind === 'hut' || p.kind === 'shelter' ? yn(a.drinking_water) : p.kind === 'water' ? t(`water.${waterState(p)}`) : undefined], ['f.fire', yn(a.fireplace)], ['f.hours', a.opening_hours], ['f.booking', yn(a.reservation)], ['f.wifi', yn(a.internet_access)], ['f.dog', yn(a.dog)], ['f.fee', yn(a.fee)], ['f.operator', a.operator], ['f.address', a['addr:city'] && [a['addr:street'], a['addr:housenumber'], a['addr:postcode'], a['addr:city']].filter(Boolean).join(' ')]];
  const co = coordinates(p.lat, p.lng), wp = { lng: p.lng, lat: p.lat, name: free && p.name === t('one.point') ? undefined : title(p) };
  const here = async () => { plan.clear(); if (!f) say(t('rec.wait')); const p0 = f ?? await position(); if (p0) plan.addPoint({ lng: p0.lng, lat: p0.lat, name: t('plan.here') }); else say(t('rec.gpsOff')); plan.setPoint('end', wp); go({ id: 'plan' }); }, add = () => { plan.insertPoint(wp); go({ id: 'plan' }); };
  // a picture that is gone, or only a small logo: ask the next source
  const other = () => { const s = pic!.src; setPic(null); setSeen(false); photoOf(p, s).then((x) => alive.current && setPic(x)); };
  const now = Date.now(), slots = wx && wx !== 'none' ? [0, 3, 6, 9, 12].map((h) => at(wx, now + h * 3600e3)).filter((x) => !!x) : [];
  return <Page class="place"><div class={`hero ${pic ? 'has' : ''} ${seen ? 'on' : ''}`} style={{ '--pin': PIN[p.kind] }}>{pic && <img src={pic.url} alt={title(p)} decoding="async" class={pic.view !== undefined ? 'round360' : ''} style={pic.view !== undefined ? { objectPosition: `${inRound(pic.view)}% 53%` } : undefined} onLoad={(e) => { const i = e.currentTarget, w = i.naturalWidth, h = i.naturalHeight; if (pic.src === 'web' && (w < 500 || h < 250 || w / h > 3.2 || h / w > 1.8)) other(); else setSeen(true); }} onError={other} />}<Head tone="light" right={<Round icon="share" label={t('share')} onClick={async () => { const r = await shareText(`${t('place.shareText', { name: title(p), coords: co.join(' ') })}\nhttps://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=16/${p.lat}/${p.lng}`, title(p)); if (r === 'copied') say(t('share.copied')); }} />} /><Icon n={p.kind} s={120} w={.8} /><h1>{title(p)}</h1><p>{[ele !== undefined && join(height(ele)), !free && p.name && p.name !== typeName(p) && typeName(p)].filter(Boolean).join(', ')}</p></div>
    {pic && seen && <button type="button" class="by" onClick={() => openUrl(pic.page)}>{pic.src === 'mapillary' && <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d={MAPILLARY} /></svg>}{pic.here ? t('photo.here', { a: pic.by }) : pic.src === 'street' || pic.src === 'mapillary' ? t('photo.street', { a: pic.by, d: join(distance(pic.away ?? 0)) }) : t('photo.by', { a: pic.by })}{pic.lic && `, ${pic.lic}`}</button>}
    <div class="body"><div class="nums">{beds && /^\d+$/.test(beds) && <Num v={beds} label={t('f.beds')} />}{ele !== undefined && <Num v={height(ele)} label={t('f.ele')} />}{f && <Num v={distance(dist(f, p))} label={`${t('place.away')}, ${compass(bearing(f, p))}`} />}</div>
      <div class="pair"><Btn icon="plan" onClick={here}>{t('place.route')}</Btn>{plan.via.value.length > 1 && <Btn kind="sand" icon="plus" onClick={add}>{t('place.addVia')}</Btn>}{tel && <Btn kind="sand" icon="phone" onClick={() => call(tel)}>{t('place.call')}</Btn>}</div>
      <h2>{t('plan.weather')}</h2>{wx === 'none' ? <p class="mut">{t('wx.none')}</p> : <div class="wx" aria-busy={!wx}>{slots.map((h) => <div class={isStorm(h.code) ? 'bad' : ''} key={h.t}><span>{time(h.t)}</span><strong>{join(temperature(h.temp))}</strong><em>{isStorm(h.code) ? <Icon n="storm" s={17} /> : `${Math.round(h.rainP)} %`}</em></div>)}</div>}
      <div class="rows">{rows.filter((r) => r[1]).map(([k, v]) => <Row title={t(k)} value={v} key={k} />)}<Row title={t('f.coords')} value={<span class="nm">{co[0]}{co[1] && <><br />{co[1]}</>}</span>} />{web && <Row icon="web" title={t('place.web')} sub={new URL(web).hostname.replace(/^www\./, '')} onClick={() => openUrl(web)} />}{!free && /^[nwr]\d/.test(p.id) && <Row icon="edit" title={t('place.osm')} sub="OpenStreetMap" onClick={() => openUrl(osmUrl(p))} />}</div>
      {p.kind === 'hut' && <p class="note">{t('place.verify')}</p>}{p.checked && <p class="mut">{t('place.checked', { d: day(+new Date(p.checked)) })}</p>}
    </div></Page>;
}
/** Mapillary asks for its logo next to its pictures. Unchanged from simple-icons. */
const MAPILLARY = 'M.362 11.812c-.564-.305-.46-1.099.25-1.302.602-.17 5.495-1.81 6.975-2.308a.897.897 0 0 0 .565-.558L10.528.671C10.75.02 11.555.017 11.884.65c.117.224 4.546 8.25 4.7 8.591.154.341.055.718-.295.935-.35.218-.918.544-1.117.667-.36.223-.704.068-.869-.277-.163-.346-1.427-2.577-1.942-3.525-.258-.472-1.033-.654-1.295.111-.187.553-.627 1.842-.857 2.514a.93.93 0 0 1-.567.564l-2.582.855c-.509.168-.756.948-.069 1.277.144.07 3.24 1.73 3.56 1.882.32.152.497.59.31.9-.255.425-.582.962-.7 1.138a.728.728 0 0 1-.948.224c-.34-.179-8.651-4.584-8.853-4.692zm22.528 11.91c-.334-.18-10.918-5.78-11.355-6.003-.436-.222-.542-.606-.308-1.021.118-.211.376-.633.586-.972.288-.467.709-.468.946-.33.238.138 3.598 1.906 3.816 2.025.512.284 1.27-.363.93-.93-.163-.27-1.579-2.853-2.03-3.705-.203-.387-.147-.736.31-.968a17.5 17.5 0 0 0 .98-.568c.357-.216.834-.052 1.028.27.193.325 5.926 10.887 6.109 11.215.362.651-.343 1.348-1.011.988';
/** A 360° picture is shown about 95° wide. Its edges cannot be centred, so the view stops there. */
const inRound = (v: number) => { const w = .26; return Math.round(Math.max(0, Math.min(1, (v - w / 2) / (1 - w))) * 100); };
const compass = (b: number) => ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'].map((x) => lang() === 'de' ? x : x.replace(/O/g, 'E'))[Math.round(b / 45) % 8];
