import type { BrowserContext } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** Small stand-ins for the public servers, so the tests are fast, repeatable and put no load on them. */
const HUTS = [
  { type: 'node', id: 1, lat: 47.306, lon: 13.7802, tags: { tourism: 'alpine_hut', name: 'Testhütte', ele: '1641', phone: '+43 1 234567', capacity: '37', winter_room: 'yes', 'capacity:winter_room': '8', wikidata: 'Q1' } },
  { type: 'node', id: 2, lat: 47.303, lon: 13.7802, tags: { natural: 'spring', name: 'Testquelle' } },
  { type: 'node', id: 3, lat: 47.312, lon: 13.782, tags: { amenity: 'shelter', shelter_type: 'basic_hut', name: 'Testbiwak' } }
];
const TRAILS = [['hiking', 'Testweg', 21, 3300], ['bicycle', 'Testradweg', 22, 3300], ['mtb', 'Testtrail', 23, 3300], ['hiking', 'Weitweg', 24, 400000]].map(([route, name, id, l]) => ({ type: 'r', id, tags: { route, name, _len: String(l), ...(id === 21 ? { ascent: '240' } : {}) } }));
const way = (ref: number, a: number, b: number) => ({ type: 'way', ref, role: '', geometry: Array.from({ length: 12 }, (_, i) => ({ lat: a + (b - a) * i / 11, lon: 13.78 })) });
const SHAPES = [...[21, 22, 23].map((id) => ({ type: 'relation', id, tags: {}, members: [way(1, 47.295, 47.305), way(id === 22 ? 1 : 2, 47.305, 47.315), way(id === 22 ? 1 : 3, 47.315, 47.325)] })), { type: 'way', id: 1, tags: { highway: 'residential', surface: 'asphalt' } }, { type: 'way', id: 2, tags: { highway: 'track' } }, { type: 'way', id: 3, tags: { highway: 'path', sac_scale: 'mountain_hiking' } }];
/** A map view of less than about 2 km holds no marked route, so the wider search is tested too. */
const narrow = (q: string) => { const m = q.match(/\(([\d.]+),([\d.]+),([\d.]+),([\d.]+)\)\(if/); return !!m && +m[4] - +m[2] < .025; };
export async function fakeServers(c: BrowserContext, o: { route?: 'ok' | 'fail'; street?: boolean; warn?: object[] } = {}) {
  const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) }), none = { status: 204, headers: { 'Access-Control-Allow-Origin': '*' } };
  await c.route(/^https:\/\//, (r) => {
    const u = new URL(r.request().url()), body = decodeURIComponent(r.request().postData() ?? '');
    if (u.hostname.includes('openfreemap') && u.pathname === '/planet') return r.fulfill(json({ tiles: ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'] }));
    if (u.hostname.includes('overpass')) return r.fulfill(json({ elements: body.includes('convert w') ? [{ type: 'way', id: 501, tags: { highway: 'path', name: 'Pine Ridge Trail' }, bounds: { minlon: -105.65, minlat: 40.3, maxlon: -105.65, maxlat: 40.33 } }, { type: 'w', id: 501, tags: { _len: '3300' } }] : body.includes('way(id:501)') ? [{ type: 'way', id: 501, tags: { highway: 'path', name: 'Pine Ridge Trail' }, geometry: Array.from({ length: 12 }, (_, i) => ({ lat: 40.3 + i * .0027, lon: -105.65 })) }] : body.includes('convert') ? (u.hostname === 'overpass-api.de' && body.includes('length()>800') && narrow(body) ? [] : TRAILS) : body.includes('out geom') ? SHAPES : HUTS }));
    if (u.hostname === 'services-eu1.arcgis.com') return r.fulfill(json({ features: u.searchParams.get('objectIds') ? [{ geometry: { type: 'LineString', coordinates: Array.from({ length: 12 }, (_, i) => [-9.5, 52 + i * .003]) } }] : [['Testweg', 1, { Notes: 'Track closed on Mondays' }], ['Oak Wood Loop', 2, { Notes: 'Harvesting works, please follow the signs', DogsAllowed: 'No' }]].map(([Name, OBJECTID, x]) => ({ attributes: { OBJECTID, Name, TrailActivity: 'Walking', TrailType: 'Walking Trail', LengthKm: 3.6, ...(x as object) } })) }));
    if (u.hostname === 'maps.bev.gv.at') return r.fulfill({ contentType: 'image/jpeg', headers: { 'Access-Control-Allow-Origin': '*' }, body: readFileSync('e2e/fotos/1.jpg') });
    if (u.hostname.includes('brouter')) {
      if (o.route === 'fail') return r.fulfill(json({}, 400)); const v = u.searchParams.get('lonlats')!.split('|').map((p) => p.split(',').map(Number)), a = v[0], b = v.at(-1)!;
      return r.fulfill(json({ features: [{ geometry: { type: 'LineString', coordinates: Array.from({ length: 101 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 100, a[1] + (b[1] - a[1]) * i / 100, 1000 + i * 3]) }, properties: { voicehints: [[50, 5, 0, 100, 90]], messages: [['Longitude', 'Distance', 'WayTags', 'NodeTags'], ['1', '900', 'highway=path sac_scale=mountain_hiking', 'ford=yes'], ['1', '100', 'highway=track', 'barrier=cycle_barrier']] } }] }));
    }
    if (u.hostname.includes('open-meteo')) { const t = Math.floor(Date.now() / 864e5) * 86400, h = Array.from({ length: 168 }, (_, i) => i); return r.fulfill(json({ elevation: 1500, hourly: { time: h.map((i) => t + i * 3600), temperature_2m: h.map(() => 9), precipitation_probability: h.map(() => 20), precipitation: h.map(() => 0), weather_code: h.map(() => 95), wind_gusts_10m: h.map(() => 20) } })); }
    if (u.hostname === 'warnungen.zamg.at') return r.fulfill(json({ type: 'Feature', properties: { location: { type: 'Municipal', properties: { name: 'Schladming' } }, warnings: (o.warn ?? []).map((properties) => ({ type: 'Warning', properties })) } }));
    if (u.hostname === 'www.wikidata.org') return r.fulfill(json({ claims: { P18: [{ rank: 'normal', mainsnak: { datavalue: { value: 'Testhütte.jpg' } } }] } }));
    if (u.hostname === 'commons.wikimedia.org') return r.fulfill(json({ query: { pages: u.searchParams.get('titles') ? [{ title: 'File:Testhütte.jpg', imageinfo: [{ mime: 'image/jpeg', width: 1600, height: 1067, thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/T.jpg/960px-T.jpg?utm_source=x', descriptionurl: 'https://commons.wikimedia.org/wiki/File:T.jpg', extmetadata: { Artist: { value: '<a href="x">Anna Berg</a>' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] }] : [] } }));
    if (u.hostname === 'api.panoramax.xyz') return r.fulfill(json({ features: u.searchParams.get('bbox')!.includes('47.302') ? [{ id: 'p1', geometry: { coordinates: [13.7802, 47.30292] }, properties: { 'view:azimuth': 0, 'pers:interior_orientation': { field_of_view: 360 }, license: 'CC-BY-SA-4.0', 'geovisio:producer': 'Eva Steig' }, assets: { sd: { href: 'https://panoramax.example.org/p1.jpg' } } }] : [] }));
    if (u.pathname.startsWith('/warn/')) return r.fulfill(json({ warnings: o.warn ?? [], features: [] }));
    if (u.hostname === 'maps.dwd.de' && u.searchParams.get('request') === 'GetFeature') return r.fulfill(json({ features: [] }));
    if (u.hostname.startsWith('peak-and-pedal-bilder')) return u.pathname === '/near' ? r.fulfill(json({ data: o.street && u.searchParams.get('box')!.includes('47.31') ? [{ id: '123456', at: [13.782, 47.31188], dir: 0, pano: false, by: 'ein_ziemlich_langer_name' }] : [] })) : r.fulfill({ contentType: 'image/jpeg', body: readFileSync('e2e/fotos/2.jpg') });
    if (u.hostname === 'panoramax.example.org') return r.fulfill({ contentType: 'image/jpeg', body: readFileSync('e2e/fotos/2.jpg') });
    if (u.hostname === 'thumb.wikimedia.org') return r.fulfill({ contentType: 'image/jpeg', body: readFileSync('e2e/fotos/1.jpg') });
    if (u.hostname.includes('photon') && u.searchParams.get('q')!.startsWith('Dorf')) return r.fulfill(json({ features: [{ properties: { osm_type: 'W', osm_id: 8, osm_value: 'house', street: 'Dorfstraße', housenumber: '5', city: 'Testdorf', country: 'Österreich' }, geometry: { coordinates: [13.775, 47.295] } }] }));
    if (u.hostname.includes('photon')) return r.fulfill(json({ features: [{ properties: { osm_type: 'N', osm_id: 9, osm_value: 'peak', name: 'Greifenberg', country: 'Österreich' }, geometry: { coordinates: [13.79, 47.28] } }] }));
    return r.fulfill(none);
  });
}
export const settings = (c: BrowserContext, s: object = {}) => c.addInitScript((v) => { if (!localStorage.getItem('pp.settings')) localStorage.setItem('pp.settings', v); }, JSON.stringify({ onboarded: true, center: [13.78, 47.305, 13], ...s }));
export const gpx = (name = 'Klafferkessel', n = 360) => { const t0 = Date.UTC(2026, 8, 19, 6); return Buffer.from(`<?xml version="1.0"?><gpx version="1.1" creator="Garmin Connect"><trk><name>${name}</name><type>hiking</type><trkseg>${Array.from({ length: n }, (_, i) => `<trkpt lat="${(47.3 + i * 9e-5).toFixed(6)}" lon="13.78"><ele>${1000 + i}</ele><time>${new Date(t0 + i * 10e3).toISOString()}</time></trkpt>`).join('')}</trkseg></trk></gpx>`); };
