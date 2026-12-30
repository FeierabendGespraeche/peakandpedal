import { landAt, type Land } from '../data/land';
import { inRing } from '../data/avalanche';
import { GO_BETWEEN } from '../lib/net';
import states from '../data/bundeslaender.json';

/** Official aerial images where a country, a German state or South Tyrol offers them freely, a satellite mosaic everywhere else. */
interface Own { url: (z: string, x: string, y: string) => string; name: string; /** Deepest zoom, where the service stops early. */ max?: number; /** What the licence wants to read on the map. */ credit: string }
export const R = 20037508.342789244, wms = (base: string, layer: string, format = 'jpeg') => (z: string, x: string, y: string) => { const s = 2 * R / 2 ** +z, w = -R + +x * s, n = R - +y * s; return `${base}?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${layer}&STYLES=&CRS=EPSG:3857&BBOX=${[w, n - s, w + s, n].map((v) => v.toFixed(2)).join(',')}&WIDTH=256&HEIGHT=256&FORMAT=image/${format}`; };
export const OWN: Partial<Record<Land | keyof typeof states, Own>> = {
  AT: { name: 'basemap.at', credit: '<a href="https://basemap.at">basemap.at</a>', url: (z, x, y) => `https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/${z}/${y}/${x}.jpeg` },
  CH: { name: 'swisstopo', credit: '<a href="https://www.swisstopo.admin.ch">© swisstopo</a>', url: (z, x, y) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg` },
  FR: { name: 'IGN France', credit: '<a href="https://www.ign.fr">© IGN France</a>', url: (z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}` },
  ES: { name: 'PNOA CC BY 4.0 scne.es', credit: '<a href="https://www.scne.es">PNOA CC BY 4.0 scne.es</a>', url: (z, x, y) => `https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}` },
  CZ: { name: 'ČÚZK', credit: '<a href="https://www.cuzk.gov.cz">© ČÚZK, CC BY 4.0</a>', url: (z, x, y) => `https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/${z}/${y}/${x}` },
  SI: { name: 'GURS', credit: '<a href="https://www.e-prostor.gov.si">© GURS, CC BY 4.0</a>', url: wms('https://ipi.eprostor.gov.si/wms-si-gurs-dts/wms', 'SI.GURS.ZPDZ:DOF025') },
  US: { name: 'USGS The National Map', max: 16, credit: '<a href="https://www.usgs.gov/programs/national-geospatial-program/national-map">USGS The National Map: Orthoimagery</a>', url: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}` },
  FI: { name: 'Maanmittauslaitos, CC BY 4.0', max: 17, credit: '<a href="https://www.maanmittauslaitos.fi/en">© Maanmittauslaitos</a>, CC BY 4.0', url: (z, x, y) => `${GO_BETWEEN}/luft/fi/${z}/${x}/${y}` },
  DK: { name: 'GeoDanmark, Klimadatastyrelsen', max: 19, credit: 'Indeholder data fra <a href="https://www.klimadatastyrelsen.dk">Klimadatastyrelsen</a>, GeoDanmark Ortofoto', url: (z, x, y) => `${GO_BETWEEN}/luft/dk/${z}/${x}/${y}` },
  'IT-BZ': { name: 'Provinz Bozen – Südtirol, CC BY 4.0', credit: '<a href="https://geoportal.buergernetz.bz.it">© Autonome Provinz Bozen – Südtirol</a>, CC BY 4.0', url: wms('https://geoservices.buergernetz.bz.it/mapproxy/service', 'p_bz-Orthoimagery:Aerial-2023-RGB') },
  'DE-BY': { name: 'Bayerische Vermessungsverwaltung – www.geodaten.bayern.de', credit: 'Datenquelle: Bayerische Vermessungsverwaltung – <a href="https://www.geodaten.bayern.de">www.geodaten.bayern.de</a>, CC BY 4.0', url: wms('https://geoservices.bayern.de/od/wms/dop/v1/dop20', 'by_dop20c') },
  'DE-BW': { name: 'LGL, www.lgl-bw.de, dl-de/by-2-0', credit: 'Datenquelle: LGL, <a href="https://www.lgl-bw.de">www.lgl-bw.de</a>, <a href="https://www.govdata.de/dl-de/by-2-0">dl-de/by-2-0</a>', url: wms('https://owsproxy.lgl-bw.de/owsproxy/ows/WMS_LGL-BW_ATKIS_DOP_20_C', 'IMAGES_DOP_20_RGB') },
  'DE-HE': { name: 'HVBG', credit: '<a href="https://hvbg.hessen.de">HVBG</a>', url: wms('https://www.gds-srv.hessen.de/cgi-bin/lika-services/ogc-free-images.ows', 'he_dop_rgb') },
  'DE-SN': { name: 'GeoSN, dl-de/by-2-0', credit: 'Quelle: <a href="https://www.geosn.sachsen.de">GeoSN</a>, <a href="https://www.govdata.de/dl-de/by-2-0">dl-de/by-2-0</a>', url: wms('https://geodienste.sachsen.de/wms_geosn_dop-rgb/guest', 'sn_dop_020') },
  'DE-RP': { name: 'GeoBasis-DE / LVermGeoRP, dl-de/by-2-0', credit: '<a href="https://lvermgeo.rlp.de">© GeoBasis-DE / LVermGeoRP</a>, <a href="https://www.govdata.de/dl-de/by-2-0">dl-de/by-2-0</a>', url: wms('https://geo4.service24.rlp.de/wms/rp_dop20.fcgi', 'rp_dop20') },
  'DE-NI': { name: 'GeoBasis-DE/LGLN, CC BY 4.0', credit: '<a href="https://www.lgln.niedersachsen.de">© GeoBasis-DE/LGLN</a>, CC BY 4.0', url: wms('https://opendata.lgln.niedersachsen.de/doorman/noauth/dop_wms', 'ni_dop20') }
};
function ownAt(lng: number, lat: number): Own | undefined { const c = landAt(lng, lat); if (!c) return undefined; if (c !== 'DE' && c !== 'IT') return OWN[c]; for (const [k, rs] of Object.entries(states)) if (k.startsWith(c) && (rs as number[][]).some((r) => inRing(r, lng, lat))) return OWN[k as keyof typeof states]; return undefined; }
export const satellite = (z: string, x: string, y: string) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`;
export const place = (z: string, x: number, y: number): [number, number] => { const n = 2 ** +z; return [x / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI]; };
/** Best source first. The satellite mosaic ends at zoom 14; beyond that the map enlarges it. */
export function aerialUrls(z: string, x: string, y: string): string[] {
  const o = +z >= 9 ? ownAt(...place(z, +x + .5, +y + .5)) : undefined, own = o && +z <= (o.max ?? 22) ? o.url(z, x, y) : undefined; return [...(own ? [own] : []), ...(+z <= 14 ? [satellite(z, x, y)] : [])];
}
/** The other sources close to a tile. A service leaves the land beyond its border white or empty, and the neighbour fills it. The outlines are only good to some 2 km. */
export function neighbours(z: string, x: string, y: string): string[] {
  if (+z < 9) return []; const [lng, lat] = place(z, +x + .5, +y + .5), half = 180 / 2 ** +z, dx = Math.max(half, .025), dy = Math.max(half * Math.cos(lat * Math.PI / 180), .018), me = ownAt(lng, lat), out = new Set<Own | undefined>();
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) out.add(ownAt(lng + a * dx, lat + b * dy)); out.delete(me); return [...out].map((o) => o && +z <= (o.max ?? 22) ? o.url(z, x, y) : '').sort((a, b) => +!a - +!b);
}
const EOX = '<a href="https://cloudless.eox.at">EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2020)</a>';
/** Names exactly the sources that the map shows right now, a border strip included. */
export function aerialCredit([w, so, e, n]: [number, number, number, number], zoom: number): string {
  w -= .025; e += .025; so -= .018; n += .018; const out = new Set<string>(); for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) out.add(zoom >= 8 ? ownAt(w + (e - w) * i / 6, so + (n - so) * j / 6)?.credit ?? EOX : EOX); return [...out].sort((a, b) => +(a === EOX) - +(b === EOX)).join(' · ');
}
/** Whose picture the ground shows at a place. */
export const aerialName = (lng: number, lat: number) => ownAt(lng, lat)?.name ?? 'EOxCloudless (Copernicus Sentinel 2020)';
export const hasOwnAerial = (lng: number, lat: number) => !!ownAt(lng, lat);
