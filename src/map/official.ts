import { landAt, type Land } from '../data/land';
import { inRing } from '../data/avalanche';
import states from '../data/bundeslaender.json';
import { place, wms } from './aerial';
import { GO_BETWEEN } from '../lib/net';

/** Official topographic maps of the national survey offices, drawn as pictures. Where none exists, the app's own map shows through. */
export interface Sheet { url: (z: string, x: string, y: string) => string; credit: string; min: number; /** Deepest zoom the office draws. Closer in, the last picture is enlarged. */ max: number; /** White beyond the border: the neighbour's map or the app's own fills it. */ blank?: boolean; /** The office does not want copies kept. */ loose?: boolean }
const link = (u: string, s: string) => `<a href="${u}">${s}</a>`, CC = ', CC BY 4.0';
const SHEETS: Partial<Record<Land | 'DE-BY', Sheet>> = {
  AT: { min: 9, max: 16, credit: link('https://www.bev.gv.at', '© BEV') + CC, url: (z, x, y) => `https://maps.bev.gv.at/tiles/karte/${z}/${x}/${y}.png` },
  CH: { min: 9, max: 18, credit: link('https://www.swisstopo.admin.ch', '© swisstopo'), url: (z, x, y) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/${z}/${x}/${y}.jpeg` },
  DE: { min: 9, max: 18, credit: link('https://www.bkg.bund.de', `© BKG (${new Date().getFullYear()})`) + ` ${link('https://www.govdata.de/dl-de/by-2-0', 'dl-de/by-2-0')}, ${link('https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_topplusopen.html', 'Datenquellen')}`, url: (z, x, y) => `https://sgx.geodatenzentrum.de/wmts_topplus_open/tile/1.0.0/web/default/WEBMERCATOR/${z}/${y}/${x}.png` },
  'DE-BY': { min: 14, max: 17, blank: true, credit: `Datenquelle: Bayerische Vermessungsverwaltung – ${link('https://www.geodaten.bayern.de', 'www.geodaten.bayern.de')}${CC}`, url: wms('https://geoservices.bayern.de/od/wms/dtk/v1/dtk25', 'by_dtk25', 'png') },
  FR: { min: 9, max: 18, credit: link('https://www.ign.fr', '© IGN France') + ', Licence Ouverte 2.0', url: (z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}` },
  ES: { min: 9, max: 17, credit: link('https://www.ign.es', 'MTN CC BY 4.0 ign.es'), url: (z, x, y) => `https://www.ign.es/wmts/mapa-raster?service=WMTS&request=GetTile&version=1.0.0&layer=MTN&style=default&tilematrixset=GoogleMapsCompatible&format=image/jpeg&tilematrix=${z}&tilerow=${y}&tilecol=${x}` },
  NO: { min: 9, max: 18, blank: true, loose: true, credit: link('https://www.kartverket.no', '© Kartverket'), url: (z, x, y) => `https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/${z}/${y}/${x}.png` },
  CZ: { min: 9, max: 18, blank: true, credit: link('https://www.cuzk.gov.cz', '© ČÚZK') + CC, url: (z, x, y) => `https://ags.cuzk.gov.cz/arcgis1/rest/services/ZTM_WM/MapServer/tile/${z}/${y}/${x}` },
  FI: { min: 9, max: 16, blank: true, credit: link('https://www.maanmittauslaitos.fi/en', '© Maanmittauslaitos') + CC, url: (z, x, y) => `${GO_BETWEEN}/karte/fi/${z}/${x}/${y}` },
  DK: { min: 12, max: 17, blank: true, credit: `Indeholder data fra ${link('https://www.klimadatastyrelsen.dk', 'Klimadatastyrelsen')}, DTK25`, url: (z, x, y) => `${GO_BETWEEN}/karte/dk/${z}/${x}/${y}` },
  US: { min: 9, max: 16, credit: link('https://www.usgs.gov/programs/national-geospatial-program/national-map', 'USGS The National Map'), url: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/${z}/${y}/${x}` },
  CA: { min: 10, max: 17, credit: `${link('https://natural-resources.canada.ca', 'Natural Resources Canada')}, ${link('https://open.canada.ca/en/open-government-licence-canada', 'Open Government Licence – Canada')}`, url: wms('https://maps.geogratis.gc.ca/wms/toporama_en', 'WMS-Toporama', 'png') }
};
SHEETS.LI = SHEETS.CH;
const bavaria = (lng: number, lat: number) => (states as Record<string, number[][]>)['DE-BY'].some((r) => inRing(r, lng, lat));
export function sheetAt(lng: number, lat: number, z = 15): Sheet | undefined { const c = landAt(lng, lat); if (!c) return undefined; const s = c === 'DE' && z >= SHEETS['DE-BY']!.min && bavaria(lng, lat) ? SHEETS['DE-BY'] : SHEETS[c]; return s && z >= s.min ? s : undefined; }
export const hasSheet = (lng: number, lat: number) => !!sheetAt(lng, lat);
/** The map for a tile first, then the ones across the border when the tile is close to it. The outlines are good to some 2 km. */
export function sheets(z: number, x: number, y: number): Sheet[] {
  const [lng, lat] = place(String(z), x + .5, y + .5), half = 180 / 2 ** z, dx = Math.max(half, .025), dy = Math.max(half * Math.cos(lat * Math.PI / 180), .018), out = new Set<Sheet>(), own = sheetAt(lng, lat, z); if (own) out.add(own);
  if (!own || own.blank) for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const s = sheetAt(lng + a * dx, lat + b * dy, z); if (s) out.add(s); } return [...out];
}
/** Names the offices whose maps are in view. */
export function sheetCredit([w, s, e, n]: [number, number, number, number], zoom: number): string { const out = new Set<string>(), z = Math.min(18, Math.ceil(zoom)); for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const x = sheetAt(w + (e - w) * i / 6, s + (n - s) * j / 6, z); if (x) out.add(x.credit); } return [...out].join(' · '); }

/** The empty part of a tile beyond the border: white areas without any drawing that cover an eighth of it or more. Small white spots are part of the map, and so are large ones inside the country: `outside` tells for a pixel. */
export function beyond(d: Uint8ClampedArray, size: number, outside: (x: number, y: number) => boolean = () => true): Uint8Array {
  const n = size * size, white = new Uint8Array(n), out = new Uint8Array(n), queue = new Int32Array(n); for (let i = 0; i < n; i++) { const k = i * 4; if (d[k + 3] < 128 || (d[k] > 252 && d[k + 1] > 252 && d[k + 2] > 252)) white[i] = 1; }
  for (let i = 0; i < n; i++) { if (white[i] !== 1) continue; let a = 0, b = 0; queue[b++] = i; white[i] = 2; while (a < b) { const p = queue[a++], x = p % size; for (const q of [x ? p - 1 : -1, x < size - 1 ? p + 1 : -1, p - size, p + size]) if (q >= 0 && q < n && white[q] === 1) { white[q] = 2; queue[b++] = q; } } if (b < n / 8) continue; let far = 0; for (let j = 0; j < 12; j++) { const p = queue[Math.floor(b * j / 12)]; if (outside(p % size, Math.floor(p / size))) far++; } if (far >= 4) for (let j = 0; j < b; j++) out[queue[j]] = 1; } return out;
}
const S = 256;
/** One tile: the picture as it comes, cut out of a coarser one when the office draws no closer, and put together at a border. */
export async function sheet(z: number, x: number, y: number, load: (u: string) => Promise<Blob | null>): Promise<{ data: ArrayBuffer; keep: boolean } | null> {
  const list = sheets(z, x, y); if (!list.length) return null; const get = async (s: Sheet): Promise<{ b: Blob; cut: [number, number, number] } | null> => { const d = Math.max(0, z - s.max), n = 2 ** d, b = await load(s.url(String(z - d), String(Math.floor(x / n)), String(Math.floor(y / n)))).catch(() => null); return b && { b, cut: [x % n / n, y % n / n, 1 / n] }; };
  const first = await get(list[0]), keep = !list.some((s) => s.loose), whole = first && first.cut[2] === 1; if (typeof OffscreenCanvas === 'undefined' || (whole && !list[0].blank)) return first && whole ? { data: await first.b.arrayBuffer(), keep } : null;
  const cv = new OffscreenCanvas(S, S), g = cv.getContext('2d', { willReadFrequently: true })!, read = async (p: { b: Blob; cut: [number, number, number] }) => { const im = await createImageBitmap(p.b); g.clearRect(0, 0, S, S); g.drawImage(im, p.cut[0] * im.width, p.cut[1] * im.height, p.cut[2] * im.width, p.cut[2] * im.height, 0, 0, S, S); im.close(); return g.getImageData(0, 0, S, S); };
  // another country, not the sea: along a coast the map goes on
  const abroad = (s: Sheet) => (px: number, py: number) => { const [lng, lat] = place(String(z), x + px / S, y + py / S), c = landAt(lng, lat); return c !== null && sheetAt(lng, lat, z) !== s; };
  const out = g.createImageData(S, S), open = new Uint8Array(S * S).fill(1); let left = S * S;
  for (const [i, s] of list.entries()) { if (!left) break; const p = i ? await get(s) : first; if (!p) continue; const px = await read(p), hole = s.blank ? beyond(px.data, S, abroad(s)) : null; for (let k = 0; k < open.length; k++) if (open[k] && !hole?.[k] && px.data[k * 4 + 3] > 127) { open[k] = 0; left--; for (let c = 0; c < 4; c++) out.data[k * 4 + c] = px.data[k * 4 + c]; } }
  if (left === S * S) return null; g.putImageData(out, 0, 0); return { data: await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer(), keep };
}
