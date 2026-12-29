import { useEffect, useState } from 'preact/hooks';
import { warningsOn, type Warning } from '../data/warnings';
import { openUrl } from '../lib/device';
import { t } from '../lib/i18n';
import { day, time } from '../lib/units';
import { Row } from './kit';

const when = (t: number) => `${day(t, { weekday: 'short', day: 'numeric', month: 'short' })}, ${time(t)}`;
type P = { lng: number; lat: number; ele?: number };
/** Official warnings for a place or a route, unchanged and in the language of the service. Shows nothing when there are none. */
export function Warnings({ place, route }: { place?: P; route?: P[] }) {
  const [{ w, failed }, setW] = useState<{ w: Warning[]; failed: boolean }>({ w: [], failed: false }), first = place ?? route![0], last = route?.[route.length - 1];
  useEffect(() => { let on = true; setW({ w: [], failed: false }); if (first) warningsOn(route ?? [first]).then((x) => on && setW(x)); return () => { on = false; }; }, [first?.lng, first?.lat, last?.lng, last?.lat, route?.length]);
  if (!w.length && !failed) return null; const from = w.filter((x, i) => w.findIndex((y) => y.by === x.by) === i);
  return <section class="wn"><h2>{t('warn.title')}</h2>{w.map((x) => <details key={x.id} class={x.color ?? `l${x.level}`}><summary><b>{x.name}</b>{x.end && <em>{x.start && x.start > Date.now() ? `${when(x.start)} – ${when(x.end)}` : t('av.until', { t: `${day(x.end)}, ${time(x.end)}` })}</em>}</summary><div>{x.text.split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}<p class="mut">{x.area}{x.sent && `\n${t('warn.sent', { t: when(x.sent) })}`}</p></div></details>)}
    {failed && <p class="mut">{t('warn.fail')}</p>}
    {w.some((x) => x.by.startsWith('GeoSphere')) && <p class="mut">{t('warn.valley')}</p>}
    {w.some((x) => x.relay) && <p class="mut">{t('warn.delay')}</p>}
    {from.length > 0 && <div class="rows">{from.map((x) => <Row key={x.by} icon="warn" title={t('warn.open')} sub={x.by} onClick={() => openUrl(x.url)} />)}</div>}</section>;
}
