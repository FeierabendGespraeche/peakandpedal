import { useEffect, useState } from 'preact/hooks';
import { hasWarnings, warningsAt, warningsOn, type Warning } from '../data/warnings';
import { openUrl } from '../lib/device';
import { t } from '../lib/i18n';
import { landAt } from '../data/land';
import { day, time } from '../lib/units';
import { Row } from './kit';

const when = (t: number) => `${day(t, { weekday: 'short', day: 'numeric', month: 'short' })}, ${time(t)}`;
type P = { lng: number; lat: number; ele?: number };
/** Official warnings for a place or a route, unchanged and in the language of the service. Shows nothing when there are none. */
export function Warnings({ place, route }: { place?: P; route?: P[] }) {
  const [w, setW] = useState<Warning[] | 'none'>([]), first = place ?? route![0], last = route?.[route.length - 1];
  useEffect(() => { let on = true; setW([]); if (first && hasWarnings(first.lng, first.lat)) (place ? warningsAt(place.lng, place.lat) : warningsOn(route!)).then((x) => on && setW(x)).catch(() => on && setW('none')); return () => { on = false; }; }, [first?.lng, first?.lat, last?.lng, last?.lat, route?.length]);
  if (w === 'none') return <><h2>{t('warn.title')}</h2><p class="mut">{t('warn.fail')}</p></>; if (!w.length) return null;
  return <section class="wn"><h2>{t('warn.title')}</h2>{w.map((x) => <details key={x.id} class={x.color ?? `l${x.level}`}><summary><b>{x.name}</b>{x.end && <em>{x.start && x.start > Date.now() ? `${when(x.start)} – ${when(x.end)}` : t('av.until', { t: `${day(x.end)}, ${time(x.end)}` })}</em>}</summary><div>{x.text.split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}<p class="mut">{x.area}</p></div></details>)}
    {[first!, last].some((p) => p && landAt(p.lng, p.lat) === 'AT') && <p class="mut">{t('warn.valley')}</p>}
    <div class="rows"><Row icon="warn" title={t('warn.open')} sub={w[0].by} onClick={() => openUrl(w[0].url)} /></div></section>;
}
