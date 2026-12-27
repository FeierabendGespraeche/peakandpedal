import { Head, Page, Row, Btn } from '../ui/kit';
import { Icon } from '../ui/icons';
import { lang, t } from '../lib/i18n';
import { set } from '../lib/settings';
import { openUrl } from '../lib/device';
import de from '../../docs/datenschutz.md?raw';
import en from '../../docs/privacy.md?raw';
import notices from '../../docs/licences.txt?raw';
import { useState } from 'preact/hooks';

/** Just enough Markdown for our own texts: headings, lists, paragraphs. */
export function Text({ md }: { md: string }) { return <>{md.trim().split(/\n{2,}/).map((b, i) => /^#\s/.test(b) ? <h1 key={i}>{b.slice(2)}</h1> : /^##+\s/.test(b) ? <h2 key={i}>{b.replace(/^#+\s/, '')}</h2> : /^- /.test(b) ? <ul class="bul" key={i}>{b.split(/\n(?=- )/).map((l) => <li key={l}>{l.slice(2).replace(/\n\s*/g, ' ')}</li>)}</ul> : <p key={i}>{b.replace(/\n/g, ' ')}</p>)}</>; }
export const LegalPage = () => <Page><Head /><div class="body text"><Text md={lang() === 'de' ? de : en} /></div></Page>;
const SRC: [string, string, string][] = [['OpenStreetMap', 'ODbL 1.0', 'https://www.openstreetmap.org/copyright'], ['OpenFreeMap', 'MIT', 'https://openfreemap.org'], ['OpenMapTiles', 'BSD, CC BY 4.0', 'https://www.openmaptiles.org/'], ['Mapterhorn', 'CC BY 4.0 …', 'https://mapterhorn.com/attribution'], ['basemap.at', 'CC BY 4.0', 'https://basemap.at'], ['swisstopo SWISSIMAGE', 'OGD, © swisstopo', 'https://www.swisstopo.admin.ch'], ['IGN France, BD ORTHO', 'Licence Ouverte', 'https://geoservices.ign.fr'], ['PNOA, IGN España', 'CC BY 4.0 scne.es', 'https://www.ign.es'], ['EOxCloudless', 'CC BY-NC-SA 4.0', 'https://cloudless.eox.at'], ['Natural Earth', 'Public Domain', 'https://www.naturalearthdata.com'], ['BRouter', 'MIT', 'https://brouter.de'], ['Overpass API', 'ODbL 1.0', 'https://overpass-api.de'], ['Open-Meteo', 'CC BY 4.0', 'https://open-meteo.com'], ['Photon', 'Apache 2.0', 'https://photon.komoot.io']];
export function SourcesPage() { const [all, setAll] = useState(false); return <Page><Head /><div class="body"><h1>{t('src.title')}</h1><div class="rows">{SRC.map(([n, l, u]) => <Row title={n} sub={l} onClick={() => openUrl(u)} key={n} />)}</div><Btn kind="sand" onClick={() => setAll(!all)}>Open Source</Btn>{all && <pre class="lic">{notices}</pre>}</div></Page>; }
export function Welcome() {
  const [i, setI] = useState(0), n = i + 1; return <main class={`welcome w${n}`}><div class="art" aria-hidden="true"><Icon n={(['map', 'bike', 'shield'] as const)[i]} s={220} w={.55} /></div><div class="wt"><h1>{t(`on.${n}`)}</h1><p>{t(`on.${n}s`)}</p>{n === 3 && <p class="small">{t('on.safety')}</p>}<div class="wd" aria-hidden="true">{[0, 1, 2].map((k) => <i class={k === i ? 'on' : ''} key={k} />)}</div><Btn kind="sand" class="full" onClick={() => n < 3 ? setI(n) : set({ onboarded: true })}>{t(n < 3 ? 'on.next' : 'on.go')}</Btn></div></main>;
}
