import { landAt, type Land } from '../data/land';

/** Official aerial images where a country offers them freely, a satellite mosaic everywhere else. */
const OWN: Partial<Record<Land, (z: string, x: string, y: string) => string>> = {
  AT: (z, x, y) => `https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/${z}/${y}/${x}.jpeg`,
  CH: (z, x, y) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg`,
  FR: (z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`,
  ES: (z, x, y) => `https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default&FORMAT=image/jpeg&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`
};
export const satellite = (z: string, x: string, y: string) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`;
/** Best source first. The satellite mosaic ends at zoom 14; beyond that the map enlarges it. */
export function aerialUrls(z: string, x: string, y: string): string[] {
  const n = 2 ** +z, lng = (+x + .5) / n * 360 - 180, lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (+y + .5) / n))) * 180 / Math.PI, own = +z >= 9 ? OWN[landAt(lng, lat) as Land]?.(z, x, y) : undefined; return [...(own ? [own] : []), ...(+z <= 14 ? [satellite(z, x, y)] : [])];
}
export const AERIAL_CREDIT = '<a href="https://basemap.at">basemap.at</a> · <a href="https://www.swisstopo.admin.ch">© swisstopo</a> · <a href="https://www.ign.fr">© IGN France</a> · <a href="https://www.scne.es">PNOA CC BY 4.0 scne.es</a> · <a href="https://cloudless.eox.at">EOxCloudless by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2020)</a>';
const NAMES: Partial<Record<Land, string>> = { AT: 'basemap.at', CH: 'swisstopo', FR: 'IGN France', ES: 'PNOA CC BY 4.0 scne.es' };
/** Whose picture the ground shows at a place. */
export const aerialName = (lng: number, lat: number) => NAMES[landAt(lng, lat) as Land] ?? 'EOxCloudless (Copernicus Sentinel 2020)';
export const hasOwnAerial = (lng: number, lat: number) => !!OWN[landAt(lng, lat) as Land];
