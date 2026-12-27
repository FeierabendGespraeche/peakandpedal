import type { BrowserContext } from '@playwright/test';

/** Small stand-ins for the public servers, so the tests are fast, repeatable and put no load on them. */
const HUTS = [
  { type: 'node', id: 1, lat: 47.306, lon: 13.7802, tags: { tourism: 'alpine_hut', name: 'Testhütte', ele: '1641', phone: '+43 1 234567', capacity: '37' } },
  { type: 'node', id: 2, lat: 47.303, lon: 13.7802, tags: { natural: 'spring', name: 'Testquelle' } },
  { type: 'node', id: 3, lat: 47.312, lon: 13.782, tags: { amenity: 'shelter', shelter_type: 'basic_hut', name: 'Testbiwak' } }
];
export async function fakeServers(c: BrowserContext, o: { route?: 'ok' | 'fail' } = {}) {
  const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) }), none = { status: 204, headers: { 'Access-Control-Allow-Origin': '*' } };
  await c.route(/^https:\/\//, (r) => {
    const u = new URL(r.request().url()), body = decodeURIComponent(r.request().postData() ?? '');
    if (u.hostname.includes('openfreemap') && u.pathname === '/planet') return r.fulfill(json({ tiles: ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'] }));
    if (u.hostname.includes('overpass')) return r.fulfill(json({ elements: body.includes('out tags') ? [] : HUTS }));
    if (u.hostname.includes('brouter')) {
      if (o.route === 'fail') return r.fulfill(json({}, 400)); const v = u.searchParams.get('lonlats')!.split('|').map((p) => p.split(',').map(Number)), a = v[0], b = v.at(-1)!;
      return r.fulfill(json({ features: [{ geometry: { type: 'LineString', coordinates: Array.from({ length: 101 }, (_, i) => [a[0] + (b[0] - a[0]) * i / 100, a[1] + (b[1] - a[1]) * i / 100, 1000 + i * 3]) }, properties: { voicehints: [[50, 5, 0, 100, 90]], messages: [['Longitude', 'Distance', 'WayTags'], ['1', '900', 'highway=path sac_scale=mountain_hiking']] } }] }));
    }
    if (u.hostname.includes('open-meteo')) { const t = Math.floor(Date.now() / 864e5) * 86400, h = Array.from({ length: 168 }, (_, i) => i); return r.fulfill(json({ elevation: 1500, hourly: { time: h.map((i) => t + i * 3600), temperature_2m: h.map(() => 9), precipitation_probability: h.map(() => 20), precipitation: h.map(() => 0), weather_code: h.map(() => 95), wind_gusts_10m: h.map(() => 20) } })); }
    if (u.hostname.includes('photon')) return r.fulfill(json({ features: [{ properties: { osm_type: 'N', osm_id: 9, osm_value: 'peak', name: 'Greifenberg', country: 'Österreich' }, geometry: { coordinates: [13.79, 47.28] } }] }));
    return r.fulfill(none);
  });
}
export const settings = (c: BrowserContext, s: object = {}) => c.addInitScript((v) => { if (!localStorage.getItem('pp.settings')) localStorage.setItem('pp.settings', v); }, JSON.stringify({ onboarded: true, center: [13.78, 47.305, 13], ...s }));
export const gpx = (name = 'Klafferkessel', n = 360) => { const t0 = Date.UTC(2026, 8, 19, 6); return Buffer.from(`<?xml version="1.0"?><gpx version="1.1" creator="Garmin Connect"><trk><name>${name}</name><type>hiking</type><trkseg>${Array.from({ length: n }, (_, i) => `<trkpt lat="${(47.3 + i * 9e-5).toFixed(6)}" lon="13.78"><ele>${1000 + i}</ele><time>${new Date(t0 + i * 10e3).toISOString()}</time></trkpt>`).join('')}</trkseg></trk></gpx>`); };
