import { useEffect, useState } from 'preact/hooks';
import { areaAt, dayIn, days, firstDay, metres, noon, reportFor, type Report, type Spot } from '../data/mountain';
import { openUrl } from '../lib/device';
import { t } from '../lib/i18n';
import { settings } from '../lib/settings';
import { day, height, join, temperature, time } from '../lib/units';
import { side } from '../lib/compass';
import { Row, Seg } from './kit';

const wind = (s: string) => { const m = s.match(/^([NESW]{1,2}) (\d+) km\/h$/); const mi = settings.value.dist === 'mi'; return m ? `${side(m[1])} ${Math.round(+m[2] / (mi ? 1.609344 : 1))}\u00a0${mi ? 'mph' : 'km/h'}` : s; }, zero = (s: string) => { const m = metres(s); return m === undefined ? s : join(height(m)); };
const span = (a: number | null, b: number | null) => [a, b].filter((x): x is number => x !== null).map((x) => join(temperature(x))).join(' … ');
const under = (s: Spot) => [s.ele !== undefined && join(height(s.ele)), (s.feelMin ?? s.feelMax) !== null && t('mt.feel', { v: span(s.feelMin, s.feelMax) })].filter(Boolean).join(', ');
/** The official mountain forecast where there is one, for a place or the highest point of a route. `date`: the planned day. */
export function Mountain({ lng, lat, ele, date }: { lng: number; lat: number; ele?: number; date?: string }) {
  const a = areaAt(lng, lat, ele), want = date ? dayIn(+new Date(date)) : firstDay(), list = days(), [d, setD] = useState(want), [r, setR] = useState<{ d: string; r: Report | null } | null>(null), [seen, setSeen] = useState(false);
  useEffect(() => { setD(want); }, [want]); useEffect(() => { setSeen(false); setR(null); }, [a?.id]);
  useEffect(() => { if (!a || !list.includes(d)) return; let on = true; reportFor(a.id, d).then((x) => { if (on) { setR({ d, r: x }); if (x) setSeen(true); } }).catch(() => on && setR({ d, r: null })); return () => { on = false; }; }, [a?.id, d]);
  if (!a || !list.includes(d) || !seen || !r) return null; const x = r.r;
  return <section class="mt"><h2>{t('mt.title')}</h2><p class="mut">{a.name}</p><Seg wide value={d} items={list.map((k) => [k, day(noon(k), { weekday: 'short', day: 'numeric' })] as [string, string])} onChange={setD} label={t('mt.title')} />
    <div aria-live="polite" aria-busy={r.d !== d}>{x ? <><div class="rows">{x.zero && <Row title={t('mt.zero')} value={zero(x.zero)} />}{x.winds.map(([h, w]) => <Row key={h} title={t('mt.wind', { h: join(height(h)) })} value={wind(w)} />)}</div>
      <div lang="es">{x.say.map(([h, s]) => <p key={h}><b>{h}</b><br />{s}</p>)}</div>
      {x.spots.length > 0 && <details><summary><b>{t('mt.places')}</b></summary><div class="rows">{x.spots.map((s) => <Row key={s.name} title={s.name} sub={under(s)} value={span(s.min, s.max)} />)}</div></details>}
      <p class="mut">{t('mt.lang')} {Number.isFinite(x.made) && `${t('warn.sent', { t: `${day(x.made, { day: 'numeric', month: 'short' })}, ${time(x.made)}` })}. `}© AEMET</p></> : <p class="mut">{t('mt.none')}</p>}</div>
    <div class="rows"><Row icon="web" title={t('warn.open')} sub="aemet.es" onClick={() => openUrl(`https://www.aemet.es/es/eltiempo/prediccion/montana?w=&p=${a.id}`)} /></div></section>;
}
