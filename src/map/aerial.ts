import { landAt, type Land } from '../data/land';
import { inRing } from '../data/avalanche';
import states from '../data/bundeslaender.json';

/** Official aerial images where a country or a German state offers them freely, a satellite mosaic everywhere else. */
interface Own { url: (z: string, x: string, y: string) => string; name: string }
const R = 20037508.342789244, wms = (base: string, layer: string) => (z: string, x: string, y: string) => { const s = 2 * R / 2 ** +z, w = -R + +x * s, n = R - +y * s; return `${base}?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${layer}&STYLES=&CRS=EPSG:3857&BBOX=${[w, n - s, w + s, n].map((v) => v.toFixed(2)).join(',')}&WIDTH=256&HEIGHT=256&FORMAT=image/jpeg`; };
export const OWN: Partial<Record<Land | keyof typeof states, Own>> = {
  AT: { name: 'basemap.at', url: (z, x, y) => `https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/${z}/${y}/${x}.jpeg` },
  CH: { name: 'swisstopo', url: (z, x, y) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg` },
  FR: { name: 'IGN France', url: (z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}` },
  ES: { name: 'PNOA CC BY 4.0 scne.es', url: (z, x, y) => `https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}` },
  CZ: { name: 'ČÚZK', url: (z, x, y) => `https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/${z}/${y}/${x}` },
  SI: { name: 'GURS', url: wms('https://ipi.eprostor.gov.si/wms-si-gurs-dts/wms', 'SI.GURS.ZPDZ:DOF025') },
  'DE-BY': { name: 'Bayerische Vermessungsverwaltung – www.geodaten.bayern.de', url: wms('https://geoservices.bayern.de/od/wms/dop/v1/dop20', 'by_dop20c') },
  'DE-BW': { name: 'LGL, www.lgl-bw.de, dl-de/by-2-0', url: wms('https://owsproxy.lgl-bw.de/owsproxy/ows/WMS_LGL-BW_ATKIS_DOP_20_C', 'IMAGES_DOP_20_RGB') },
  'DE-HE': { name: 'HVBG', url: wms('https://www.gds-srv.hessen.de/cgi-bin/lika-services/ogc-free-images.ows', 'he_dop_rgb') },
  'DE-SN': { name: 'GeoSN, dl-de/by-2-0', url: wms('https://geodienste.sachsen.de/wms_geosn_dop-rgb/guest', 'sn_dop_020') },
  'DE-RP': { name: 'GeoBasis-DE / LVermGeoRP, dl-de/by-2-0', url: wms('https://geo4.service24.rlp.de/wms/rp_dop20.fcgi', 'rp_dop20') },
  'DE-NI': { name: 'GeoBasis-DE/LGLN, CC BY 4.0', url: wms('https://opendata.lgln.niedersachsen.de/doorman/noauth/dop_wms', 'ni_dop20') }
};
function ownAt(lng: number, lat: number): Own | undefined { const c = landAt(lng, lat); if (!c) return undefined; if (c !== 'DE') return OWN[c]; for (const [k, rs] of Object.entries(states)) if ((rs as number[][]).some((r) => inRing(r, lng, lat))) return OWN[k as keyof typeof states]; return undefined; }
export const satellite = (z: string, x: string, y: string) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`;
/** Best source first. The satellite mosaic ends at zoom 14; beyond that the map enlarges it. */
export function aerialUrls(z: string, x: string, y: string): string[] {
  const n = 2 ** +z, lng = (+x + .5) / n * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (+y + .5) / n))) * 180 / Math.PI, own = +z >= 9 ? ownAt(lng, lat)?.url(z, x, y) : undefined; return [...(own ? [own] : []), ...(+z <= 14 ? [satellite(z, x, y)] : [])];
}
export const AERIAL_CREDIT = '<a href="https://basemap.at">basemap.at</a> · <a href="https://www.swisstopo.admin.ch">© swisstopo</a> · <a href="https://www.ign.fr">© IGN France</a> · <a href="https://www.scne.es">PNOA CC BY 4.0 scne.es</a> · <a href="https://www.geodaten.bayern.de">Datenquelle: Bayerische Vermessungsverwaltung – www.geodaten.bayern.de</a> · Datenquelle: LGL, www.lgl-bw.de, dl-de/by-2-0 · HVBG · Quelle: GeoSN, dl-de/by-2-0 · © GeoBasis-DE / LVermGeoRP, dl-de/by-2-0 · © GeoBasis-DE/LGLN, CC BY 4.0 · © ČÚZK · © GURS · <a href="https://cloudless.eox.at">EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2020)</a>';
/** Whose picture the ground shows at a place. */
export const aerialName = (lng: number, lat: number) => ownAt(lng, lat)?.name ?? 'EOxCloudless (Copernicus Sentinel 2020)';
export const hasOwnAerial = (lng: number, lat: number) => !!ownAt(lng, lat);
