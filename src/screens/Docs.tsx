import { Head, LangSelect, Page, Round, Row, Btn } from '../ui/kit';
import { Icon } from '../ui/icons';
import { lang, t } from '../lib/i18n';
import { set, type Lang } from '../lib/settings';
import { openUrl } from '../lib/device';
import privacyDe from '../../docs/recht/datenschutz.md?raw';
import privacyEn from '../../docs/recht/privacy.md?raw';
import termsDe from '../../docs/recht/nutzungsbedingungen.md?raw';
import termsEn from '../../docs/recht/terms.md?raw';
import imprintDe from '../../docs/recht/impressum.md?raw';
import imprintEn from '../../docs/recht/imprint.md?raw';
import helpDe from '../../docs/recht/hilfe.md?raw';
import helpEn from '../../docs/recht/support.md?raw';
import { fill, html } from '../lib/legal';
import notices from '../../docs/licences.txt?raw';
import { useState } from 'preact/hooks';

export type Doc = 'privacy' | 'terms' | 'imprint' | 'help';
const DE: Record<Doc, string> = { privacy: privacyDe, terms: termsDe, imprint: imprintDe, help: helpDe }, EN: Record<Doc, string> = { privacy: privacyEn, terms: termsEn, imprint: imprintEn, help: helpEn };
const REST = import.meta.glob('../../docs/recht/*/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
export const legalText = (doc: Doc, l: Lang) => fill(l === 'de' ? DE[doc] : l === 'en' ? EN[doc] : REST[`../../docs/recht/${l}/${doc}.md`], l, t);
/** Our own texts only, escaped before they become HTML. */
const Text = ({ doc }: { doc: Doc }) => <div class="body text" dangerouslySetInnerHTML={{ __html: html(legalText(doc, lang())) }} />;
export const LegalPage = ({ doc }: { doc: Doc }) => <Page><Head /><Text doc={doc} /></Page>;
const SRC: [string, string, string][] = [['OpenStreetMap', 'ODbL 1.0', 'https://www.openstreetmap.org/copyright'], ['OpenFreeMap', 'MIT', 'https://openfreemap.org'], ['OpenMapTiles', 'BSD, CC BY 4.0', 'https://www.openmaptiles.org/'], ['Mapterhorn', 'CC BY 4.0 …', 'https://mapterhorn.com/attribution'], ['basemap.at', 'CC BY 4.0', 'https://basemap.at'], ['swisstopo SWISSIMAGE', 'OGD, © swisstopo', 'https://www.swisstopo.admin.ch'], ['IGN France, BD ORTHO', 'Licence Ouverte', 'https://geoservices.ign.fr'], ['PNOA, IGN España', 'CC BY 4.0 scne.es', 'https://www.ign.es'], ['Bayerische Vermessungsverwaltung, DOP20', 'CC BY 4.0', 'https://www.geodaten.bayern.de'], ['LGL Baden-Württemberg', 'dl-de/by-2-0', 'https://www.lgl-bw.de'], ['HVBG Hessen', 'dl-de/zero-2-0', 'https://hvbg.hessen.de'], ['GeoSN Sachsen', 'dl-de/by-2-0', 'https://www.geosn.sachsen.de'], ['LVermGeo Rheinland-Pfalz', 'dl-de/by-2-0', 'https://lvermgeo.rlp.de'], ['LGLN Niedersachsen', 'CC BY 4.0', 'https://www.lgln.niedersachsen.de'], ['ČÚZK, Ortofoto ČR', 'CC BY 4.0', 'https://www.cuzk.gov.cz'], ['GURS, Slovenija', 'CC BY 4.0', 'https://www.e-prostor.gov.si'], ['WSL-Institut für Schnee- und Lawinenforschung SLF', 'CC BY 4.0', 'https://www.slf.ch'], ['Lawinen.report', 'CC BY 4.0', 'https://lawinen.report/more/open-data'], ['Lawinenwarndienst Vorarlberg, lawinen-warnung.eu', 'CC BY 4.0', 'https://lawinen-warnung.eu/more/open-data'], ['Varsler fra Snøskredvarslingen i Norge og www.varsom.no, NVE', 'NLOD 2.0', 'https://www.varsom.no'], ['USGS The National Map, Orthoimagery', 'U.S. public domain', 'https://www.usgs.gov/programs/national-geospatial-program/national-map'], ['GeoSphere Austria', 'CC BY 4.0', 'https://data.hub.geosphere.at'], ['MET Norway', 'CC BY 4.0', 'https://www.met.no'], ['National Weather Service (NOAA)', 'U.S. public domain', 'https://www.weather.gov/documentation/services-web-api'], ['Data Source: Environment and Climate Change Canada', 'ECCC Data Servers End-use Licence', 'https://eccc-msc.github.io/open-data/licence/readme_en/'], ['Department of Conservation, New Zealand', 'CC BY 3.0 NZ', 'https://www.doc.govt.nz/our-work/maps-and-data/terms-and-conditions/'], ['EAWS micro-regions', 'CC0 1.0', 'https://gitlab.com/eaws/eaws-regions'], ['EOxCloudless', 'CC BY-NC-SA 4.0', 'https://cloudless.eox.at'], ['Natural Earth', 'Public Domain', 'https://www.naturalearthdata.com'], ['BRouter', 'MIT', 'https://brouter.de'], ['Overpass API', 'ODbL 1.0', 'https://overpass-api.de'], ['Open-Meteo', 'CC BY 4.0', 'https://open-meteo.com'], ['Photon', 'Apache 2.0', 'https://photon.komoot.io'], ['Wikimedia Commons', 'CC …', 'https://commons.wikimedia.org'], ['Wikidata', 'CC0 1.0', 'https://www.wikidata.org'], ['Panoramax', 'CC BY-SA 4.0, Licence Ouverte', 'https://panoramax.fr'], ['Mapillary', 'CC BY-SA 4.0', 'https://www.mapillary.com']];
export function SourcesPage() { const [all, setAll] = useState(false); return <Page><Head /><div class="body"><h1>{t('src.title')}</h1><div class="rows">{SRC.map(([n, l, u]) => <Row title={n} sub={l} onClick={() => openUrl(u)} key={n} />)}</div><Btn kind="sand" onClick={() => setAll(!all)}>Open Source</Btn>{all && <pre class="lic">{notices}</pre>}</div></Page>; }
export function Welcome() {
  const [i, setI] = useState(0), [doc, setDoc] = useState<Doc | null>(null), n = i + 1; if (doc) return <main class="page"><header class="head"><Round icon="back" label={t('back')} onClick={() => setDoc(null)} /></header><Text doc={doc} /></main>;
  return <main class={`welcome w${n}`}>{i === 0 && <div class="wl"><LangSelect /></div>}<div class="art" aria-hidden="true"><Icon n={(['map', 'bike', 'shield'] as const)[i]} s={220} w={.55} /></div><div class="wt"><h1>{t(`on.${n}`)}</h1><p>{t(`on.${n}s`)}</p>{n === 3 && <><p class="small">{t('on.safety')}</p><p class="small">{t('on.accept')} <button type="button" class="link" onClick={() => setDoc('terms')}>{t('set.terms')}</button><button type="button" class="link" onClick={() => setDoc('privacy')}>{t('set.legal')}</button></p></>}<div class="wd" aria-hidden="true">{[0, 1, 2].map((k) => <i class={k === i ? 'on' : ''} key={k} />)}</div><Btn kind="sand" class="full" onClick={() => n < 3 ? setI(n) : set({ onboarded: true, terms: '2026-12-27' })}>{t(n < 3 ? 'on.next' : 'on.go')}</Btn></div></main>;
}
