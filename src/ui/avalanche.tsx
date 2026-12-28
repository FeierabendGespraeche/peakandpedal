import { useEffect, useState } from 'preact/hooks';
import { dangerAt, dangerOn, officialPage, type Answer } from '../data/avalanche';
import { openUrl } from '../lib/device';
import { lang, t } from '../lib/i18n';
import { day, height, join, time } from '../lib/units';
import { Row } from './kit';

type P = { lng: number; lat: number; ele?: number };
const KNOWN = ['new_snow', 'wind_slab', 'persistent_weak_layers', 'wet_snow', 'gliding_snow'], ORDER = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const at = (h?: string) => !h ? '' : /^\d+$/.test(h) ? join(height(+h)) : t('av.tree'), side = (a: string) => lang() === 'de' ? a.replace('E', 'O') : a;
/** An excerpt of the official bulletin for one place, or the highest danger on a route. Shows nothing where there is no bulletin. */
export function Avalanche({ place, route }: { place?: P; route?: P[] }) {
  const [d, setD] = useState<Answer>(null), first = place ?? route![0], last = route?.[route.length - 1];
  useEffect(() => { let on = true; setD(null); (place ? dangerAt(place.lng, place.lat) : dangerOn(route!)).then((x) => on && setD(x)).catch(() => undefined); return () => { on = false; }; }, [first?.lng, first?.lat, last?.lng, last?.lat, route?.length]);
  if (!d || !first) return null; if (d === 'link') return <div class="rows"><Row icon="warn" title={t('av.official')} sub={new URL(officialPage(first.lng, first.lat)).hostname.replace('www.', '')} onClick={() => openUrl(officialPage(first.lng, first.lat))} /></div>;
  const s = d.split; return <section class="av"><h2>{t('av.title')}</h2><div class={`avl l${d.level}`}><i>{d.level}{d.sub}</i><span><b>{t(`av.${d.level}`)}</b><em>{d.region}</em></span></div>
    {s && <p>{t('av.above', { h: at(s.at) })}: {s.high}, {t(`av.${s.high}`)}<br />{t('av.below', { h: at(s.at) })}: {s.low}, {t(`av.${s.low}`)}</p>}
    {d.problems.filter((p) => KNOWN.includes(p.type)).length > 0 && <ul>{d.problems.filter((p) => KNOWN.includes(p.type)).map((p, i) => <li key={i}><b>{t(`av.p.${p.type}`)}</b><em>{[p.aspects.length === 8 ? t('av.all') : ORDER.filter((a) => p.aspects.includes(a)).map(side).join(' '), p.from && t('av.above', { h: at(p.from) }), p.to && t('av.below', { h: at(p.to) })].filter(Boolean).join(', ')}</em></li>)}</ul>}
    <p class="mut">{t('av.until', { t: `${day(d.end)}, ${time(d.end)}` })} {t('av.note', { a: d.by })}</p><div class="rows"><Row icon="warn" title={t('av.open')} sub={new URL(d.url).hostname.replace('www.', '')} onClick={() => openUrl(d.url)} />{d.partial && <Row icon="warn" title={t('av.official')} sub="avalanches.org" onClick={() => openUrl('https://www.avalanches.org/')} />}</div></section>;
}
