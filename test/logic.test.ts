import { describe, expect, it, vi } from 'vitest';
import { accept, fresh, type Fix } from '../src/rec/track';
import { etaAt, prepare, start, step, turnKind } from '../src/rec/nav';
import { plan, stops, headings } from '../src/rec/flight';
import { placeOnTrack } from '../src/rec/photos';
import { BIVOUAC, cellAt, cellBox, cellsIn, forNight, isOld, isRefuge, kindOf, query, RULES, tidy, toPlace, waterState, webOf } from '../src/data/places';
import worker, { boxOf } from '../server/bilder/worker.js';
import { drawing, sceneOf, SCENES } from '../src/ui/art';
import { bestView, beside, fileOf, mapillary, previewOf, showsKind, speaksOf } from '../src/data/photo';
import { along, longestGap } from '../src/data/along';
import { group, parseBrouter, shapeCues, url } from '../src/data/routing';
import { parseCoords, parsePhoton, placeOf } from '../src/data/search';
import { parseForecast, risk } from '../src/data/weather';
import { duplicateOf, merge } from '../src/data/tours';
import { applyHeart, sportOf } from '../src/data/health';
import { fromStreams } from '../src/data/strava';
import { ideaScore, kindOfRoute, partsOf, stitch, suits, timeOf, toTrail } from '../src/data/trails';
import { outgoing } from '../src/screens/Share';
import { planArea, tilesFor } from '../src/map/tiles';
import { tourStats } from '../src/lib/geo';
import { landAt, landsNear, NUMBERS, numbersAt } from '../src/data/land';
import { empty } from '../src/map/tiles';
import { aerialCredit, aerialName, aerialUrls, hasOwnAerial, neighbours } from '../src/map/aerial';
import { startCenter } from '../src/lib/start';
import type { Place, Tour, TrackPoint } from '../src/types';

const M = 1 / 111195, T0 = Date.UTC(2026, 8, 19, 7), at = (i: number, x = 0): TrackPoint => ({ lng: 13.78 + x * M / Math.cos(47.3 * Math.PI / 180), lat: 47.3 + i * M, ele: 1000 + i * .1, t: T0 + i * 1000 });
const north = (n: number, d = 10) => Array.from({ length: n }, (_, i) => at(i * d));
const fx = (i: number, t: number, o: Partial<Fix> = {}): Fix => ({ ...at(i), acc: 5, t: T0 + t * 1000, ...o } as Fix);

describe('recording', () => {
  const run = (fs: Fix[], o = { autoPause: true, max: 9 }) => fs.reduce((a, f) => { const r = accept(a.s, f, o); return { s: r.s, n: a.n + (r.point ? 1 : 0), gaps: a.gaps + (r.point?.gap ? 1 : 0) }; }, { s: fresh(), n: 0, gaps: 0 });
  it('adds up a walk', () => { const r = run(Array.from({ length: 101 }, (_, i) => fx(i * 5, i * 4))); expect(r.s.distance).toBeCloseTo(500, 0); expect(r.s.moving).toBeCloseTo(400, 0); });
  it('ignores trembling GPS at a break', () => { const r = run([fx(0, 0), fx(10, 8), ...Array.from({ length: 60 }, (_, i) => fx(10 + (i % 2), 10 + i * 5))]); expect(r.s.distance).toBeCloseTo(10, 0); expect(r.s.auto).toBe(true); expect(r.s.moving).toBeLessThan(12); });
  it('drops one stray fix and inaccurate ones', () => { const r = run([fx(0, 0), fx(6, 5), fx(4000, 7), fx(12, 10), fx(18, 15, { acc: 90 }), fx(24, 20)]); expect(r.s.distance).toBeCloseTo(24, 0); });
  it('starts anew when the first position was wrong', () => { const r = run([fx(0, 0), ...Array.from({ length: 10 }, (_, i) => fx(3000 + i * 6, 3 + i * 5))]); expect(r.gaps).toBe(1); expect(r.s.distance).toBeLessThan(40); });
  it('does not join a pause with a straight line', () => { const a = accept(fresh(), fx(0, 0)), b = accept(a.s, fx(900, 999), { autoPause: true, gap: true }); expect(b.point?.gap).toBe(true); expect(b.s.distance).toBe(0); });
});
describe('navigation', () => {
  const p = prepare(north(200), [{ i: 100, turn: 90 }]), o = { sport: 'hike' as const, offDist: 40, fitness: 1 }, pos = (i: number, x: number, t: number) => ({ ...at(i, x), acc: 5, t: T0 + t * 1000 });
  it('announces a turn once', () => { let s = start(), said = 0; for (let i = 0; i < 180; i++) { const r = step(p, s, pos(i * 10, 0, i * 8), o); s = r.s; said += r.events.filter((e) => e.type === 'turn').length; } expect(said).toBe(1); });
  it('warns after a few seconds beside the route, not at once', () => { let r = step(p, start(), pos(100, 0, 0), o); r = step(p, r.s, pos(110, 90, 3), o); expect(r.events).toEqual([]); r = step(p, r.s, pos(120, 90, 12), o); expect(r.events[0].type).toBe('off'); r = step(p, r.s, pos(130, 0, 20), o); expect(r.events[0].type).toBe('on'); });
  it('notices the wrong direction and the finish', () => { let s = step(p, start(), pos(1000, 0, 0), o).s, w = false; for (let i = 1; i < 14; i++) { const r = step(p, s, pos(1000 - i * 10, 0, i * 8), o); s = r.s; w ||= r.events.some((e) => e.type === 'wrong'); } expect(w).toBe(true); s = { ...start(), along: 1950, index: 194 }; expect(step(p, s, pos(1985, 0, 0), o).s.finished).toBe(true); });
  it('stays on its own strand of a there-and-back route', () => { const back = prepare([...north(100), ...north(100).reverse().map((q, i) => ({ ...q, lng: q.lng + 1e-6, t: T0 + i }))]); let s = start(); for (let i = 0; i < 90; i++) s = step(back, s, pos(i * 10, 0, i * 8), o).s; expect(s.along).toBeCloseTo(890, -1); });
  it('estimates arrival', () => { const s = step(p, start(), pos(0, 0, 0), o).s, t = etaAt(p, s, 990, T0, o); expect(t - T0).toBeGreaterThan(6 * 60e3); expect(t - T0).toBeLessThan(30 * 60e3); });
  it('names turns', () => { expect([0, -35, 90, 140, -175].map(turnKind)).toEqual(['straight', 'slightLeft', 'right', 'sharpRight', 'back']); });
});
describe('flight', () => {
  it('stops at each photo and comes back to every distance', () => { const st = stops([{ id: 'a', at: 1000 }, { id: 'b', at: 1050 }, { id: 'c', at: 6000 }, { id: 'd' }], 10000); expect(st.map((s) => s.ids)).toEqual([['a', 'b'], ['c']]); const f = plan(10000, st); expect(f.frame(0).phase).toBe('rise'); expect(f.frame(1)).toMatchObject({ phase: 'land', d: 10000 }); for (const d of [500, 3000, 9000]) expect(f.frame(f.find(d)).d).toBeCloseTo(d, 0); let last = 0; for (let i = 0; i <= 100; i++) { const d = f.frame(i / 100).d; expect(d).toBeGreaterThanOrEqual(last); last = d; } });
  it('keeps the view calm on switchbacks', () => { const h = headings(Array.from({ length: 200 }, (_, i) => at(i * 10, i % 2 ? 15 : -15))); for (let d = 100; d < 1900; d += 50) expect(Math.abs(h(d))).toBeLessThan(25); });
});
describe('photos', () => {
  it('uses the capture time', () => { const q = placeOnTrack(north(100), { t: T0 + 505e3 })!; expect(q.at).toBeCloseTo(505, 0); });
  it('uses its own position when that is on the way', () => { expect(placeOnTrack(north(100), { t: 5, ...at(300, 20) })!.at).toBeCloseTo(300, 0); });
  it('leaves foreign photos unplaced', () => { expect(placeOnTrack(north(100), { t: T0 - 9e7 })).toBeNull(); });
  it('hides start and finish in everything that is shared', () => { const pts = north(300).map((p) => ({ ...p, h: 120 })), ph = [100, 1500, 2950].map((m, i) => ({ id: String(i), tourId: 't', t: 1, ...at(m) })), o = outgoing(pts, ph as any, { trim: true, heart: false, photos: true }); expect(o.photos.map((p) => p.id)).toEqual(['1']); expect(o.via).toHaveLength(1); expect(o.points.every((p) => p.t === undefined && p.h === undefined)).toBe(true); expect(o.points[0].lat).toBeGreaterThan(at(495).lat); });
});
describe('places', () => {
  it('sorts what OpenStreetMap knows', () => { expect(kindOf({ tourism: 'alpine_hut' })).toBe('hut'); expect(kindOf({ tourism: 'wilderness_hut' })).toBe('shelter'); expect(kindOf({ amenity: 'shelter', shelter_type: 'public_transport' })).toBeNull(); expect(kindOf({ amenity: 'shelter', access: 'private' })).toBeNull(); expect(kindOf({ natural: 'spring', drinking_water: 'no' })).toBe('water'); expect(kindOf({ shop: 'bicycle' })).toBe('bike'); });
  it('sorts comfort, bike service, nature and signs', () => {
    const k = (x: Record<string, string>) => kindOf(x); expect([k({ amenity: 'toilets' }), k({ amenity: 'shower' }), k({ tourism: 'camp_site' }), k({ tourism: 'picnic_site' }), k({ leisure: 'firepit' }), k({ amenity: 'bicycle_repair_station' }), k({ amenity: 'compressed_air' }), k({ waterway: 'waterfall' }), k({ natural: 'cave_entrance', name: 'Lurgrotte' }), k({ highway: 'via_ferrata', name: 'Haidsteig' }), k({ information: 'guidepost', tourism: 'information', name: 'Seewiesen' }), k({ information: 'office', tourism: 'information' }), k({ natural: 'saddle', name: 'Trawiessattel' }), k({ mountain_pass: 'yes', name: 'Großer Sankt Bernhard' }), k({ shop: 'bakery' }), k({ highway: 'emergency_access_point', ref: 'GAP-112' })]).toEqual(['toilet', 'toilet', 'camp', 'camp', 'camp', 'bike', 'bike', 'nature', 'nature', 'nature', 'guide', 'guide', 'peak', 'peak', 'food', 'medical']);
    for (const t of [{ amenity: 'charging_station' }, { amenity: 'toilets', access: 'private' }, { information: 'guidepost' }, { natural: 'cave_entrance' }, { natural: 'saddle' }, { highway: 'emergency_access_point' }, { tourism: 'camp_site', disused: 'yes' }]) expect(k(t as any), JSON.stringify(t)).toBeNull();
    expect(toPlace({ type: 'node', id: 3, lat: 47, lon: 13, tags: { highway: 'emergency_access_point', ref: 'GAP-112' } })!.name).toBe('GAP-112');
    const f = (id: number, name: string, lat: number) => toPlace({ type: 'way', id, center: { lat, lon: 15.7 }, tags: { highway: 'via_ferrata', name } })!; expect(tidy([f(1, 'Haidsteig', 47.7), f(2, 'Haidsteig', 47.701), f(3, 'Haidsteig', 47.9), f(4, 'Königschusswandsteig', 47.7)]).map((p) => p.id)).toEqual(['w1', 'w3', 'w4']);
  });
  it('knows bivouacs and winter rooms under every name', () => {
    for (const n of ['Biwakschachtel Jägerrast', 'Bivacco Città di Clusone', 'Bivouac du Dolent', 'Schalijochbiwak', 'Reißkofelbiwak', 'Robijev bivak', 'Refugio Libre', 'Refugio vivac Siete Estrellas', 'Winterraum Pfitscherjochhaus', 'Abri ouvert non gardé', 'Refuge non gardé du Lac', 'Útulňa Ďurková', 'Autiotupa', 'Koidanvaara laavu', 'Raststuga', 'Vindskydd Norra', 'Gapahuk', "Refuge d'hiver"]) { expect(BIVOUAC.test(n), n).toBe(true); expect(kindOf({ building: 'yes', name: n }), n).toBe('shelter'); expect(kindOf({ tourism: 'alpine_hut', name: n }), n).toBe('shelter'); }
    for (const n of ['Vivaldi', 'Ristorante Vivace', 'Hut met bivakeerterrein', 'Schutzhütte Peilstein', 'Olivier']) expect(BIVOUAC.test(n), n).toBe(false);
    expect(kindOf({ amenity: 'restaurant', name: 'Le Bivouac', building: 'yes' })).toBe('food'); expect(kindOf({ tourism: 'lean_to' })).toBe('shelter'); expect(kindOf({ shelter_type: 'basic_hut', building: 'yes' })).toBe('shelter'); expect(kindOf({ amenity: 'shelter', shelter_type: 'picnic_shelter', name: 'Mjölktanden vindskydd' })).toBe('shelter');
    for (const t of [{ ruins: 'yes' }, { disused: 'yes' }, { access: 'private' }, { access: 'no' }, { building: 'ruins' }]) expect(kindOf({ tourism: 'wilderness_hut', ...t } as any)).toBeNull(); for (const k of ['sun_shelter', 'parking', 'bicycle_parking', 'dugout', 'smoking']) expect(kindOf({ amenity: 'shelter', shelter_type: k })).toBeNull();
  });
  it('shows staffed huts with a winter room as a refuge too', () => { const h = (tags: any) => ({ kind: 'hut' as const, name: '', tags }); expect(isRefuge(h({}))).toBe(false); expect(isRefuge(h({ winter_room: 'no' }))).toBe(false); expect(isRefuge(h({ winter_room: '12' }))).toBe(true); expect(isRefuge(h({ 'capacity:winter_room': '20' }))).toBe(true); expect(forNight({ kind: 'shelter', name: '', tags: { amenity: 'shelter', shelter_type: 'gazebo' } })).toBe(false); expect(forNight({ kind: 'shelter', name: '', tags: { tourism: 'wilderness_hut' } })).toBe(true); });
  it('finds every kind of water and says honestly what is known', () => {
    const w = (tags: any) => { const p = toPlace({ type: 'node', id: 1, lat: 47, lon: 13, tags }); return p?.kind === 'water' ? waterState(p) : p?.kind ?? null; };
    expect(w({ amenity: 'drinking_water' })).toBe('yes'); expect(w({ amenity: 'drinking_water', emergency: 'fire_hydrant' })).toBe('yes'); expect(w({ amenity: 'fountain', drinking_water: 'yes' })).toBe('yes'); expect(w({ amenity: 'fountain', fountain: 'nasone' })).toBe('yes'); expect(w({ amenity: 'toilets', drinking_water: 'yes' })).toBe('yes'); expect(w({ name: 'Gaisalmbründl', drinking_water: 'yes' })).toBe('yes');
    expect(w({ amenity: 'watering_place' })).toBe('unknown'); expect(w({ man_made: 'water_tap' })).toBe('unknown'); expect(w({ man_made: 'water_well', pump: 'manual' })).toBe('unknown'); expect(w({ amenity: 'water_point' })).toBe('unknown'); expect(w({ natural: 'spring', drinking_water: 'no' })).toBe('no');
    for (const t of [{ amenity: 'fountain' }, { amenity: 'fountain', drinking_water: 'no' }, { man_made: 'water_tap', drinking_water: 'no' }, { amenity: 'watering_place', natural: 'water' }, { man_made: 'water_well' }, { shop: 'convenience', drinking_water: 'yes', disused: 'yes' }]) expect(w(t), JSON.stringify(t)).toBeNull(); expect(w({ tourism: 'camp_site', drinking_water: 'yes' })).toBe('camp'); expect(w({ amenity: 'toilets', drinking_water: 'yes', access: 'customers' })).toBe('toilet');
  });
  it('reads stored places again once when the rules have grown', () => { expect(isOld({ t: Date.now() })).toBe(true); expect(isOld({ t: Date.now(), rules: RULES })).toBe(false); expect(isOld({ t: Date.now() - 8 * 864e5, rules: RULES })).toBe(true); });
  it('suggests local routes that use the time there is', () => { const r = (name: string, distance: number, network = 'lwn') => ({ id: name, name, kind: 'hiking' as const, network, distance, fit: [] }), xs = [r('12', 9000), r('Kurzweg', 1500), r('Seerunde', 9500), r('Fernweg', 9500, 'iwn'), r('Kammweg', 14800)]; expect(xs.sort((a, b) => ideaScore(a, 15000, true) - ideaScore(b, 15000, true)).map((x) => x.name)).toEqual(['Seerunde', 'Fernweg', '12', 'Kammweg', 'Kurzweg']); });
  it('takes only pictures that speak of the place', () => {
    expect(fileOf('File:Hochgolling Nord.jpg')).toBe('File:Hochgolling Nord.jpg'); expect(fileOf('https://commons.wikimedia.org/wiki/File:A_b%C3%BC.jpg')).toBe('File:A bü.jpg'); expect(fileOf('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Foo_1.jpg/800px-Foo_1.jpg')).toBe('File:Foo_1.jpg'); expect(fileOf('https://example.com/a.jpg')).toBeUndefined(); expect(fileOf('Category:Huts')).toBeUndefined();
    expect(speaksOf('File:Greifenberg (Schladminger Tauern).jpg', 'Greifenberg')).toBe(true); expect(speaksOf('File:Blick vom Greifenberg nach Süden.jpg', 'Greifenberg')).toBe(false); expect(speaksOf('File:Kirche St. Nikolaus.jpg', 'Greifenberg')).toBe(false); expect(speaksOf('File:Bivacco Gervasutti 2019.jpg', 'Bivacco Gervasutti')).toBe(true); expect(speaksOf('File:Bivacco Fiorio.jpg', 'Bivacco Gervasutti')).toBe(false); expect(speaksOf('File:Grosser Brunnen.jpg', 'Brunnen')).toBe(false); expect(speaksOf('File:Łucki Wierch.jpg', 'Łucki')).toBe(true); expect(speaksOf('File:Tenno, chiesa di San Pietro.jpg', 'Rifugio San Pietro')).toBe(false); expect(beside('File:Triglav.jpg', 'Triglav')).toBeLessThan(beside('File:Kralj Peter II. na Triglavu.jpg', 'Triglav'));
  });
  it('finds the photo of a website and leaves logos alone', () => {
    const b = 'https://gasthof.at/start/'; expect(previewOf('<meta property="og:image" content="/img/haus.jpg?a=1&amp;b=2">', b)).toBe('https://gasthof.at/img/haus.jpg?a=1&b=2'); expect(previewOf("<meta content='http://x.at/a.webp' name='twitter:image'>", b)).toBe('https://x.at/a.webp');
    expect(previewOf('<meta property="og:image" content=""><img src="/logo.jpg"><img src="klein.jpg" width="90"><img srcset="a-800.jpg 800w, a-1200.jpg 1200w, a-3000.jpg 3000w" src="a.jpg">', b)).toBe('https://gasthof.at/start/a-1200.jpg'); expect(previewOf('<div style="background-image:url(\'/hero.jpg\')">', b)).toBe('https://gasthof.at/hero.jpg'); expect(previewOf('<meta property="og:image" content="javascript:alert(1)"><img src="data:image/png;base64,x">', b)).toBeNull(); expect(previewOf('nichts', b)).toBeNull();
  });
  it('takes the street photo that looks at the place', () => {
    const p = { lng: 13, lat: 47 }, f = (id: string, dLat: number, az: number, fov = 70) => ({ id, geometry: { coordinates: [13, 47 + dLat / 111195] }, properties: { 'view:azimuth': az, 'pers:interior_orientation': { field_of_view: fov }, license: 'CC-BY-SA-4.0', 'geovisio:producer': 'Eva' }, assets: { sd: { href: `https://x.org/${id}.jpg` } } });
    expect(bestView(p, [f('weg', -10, 180), f('hin', -12, 5), f('fern', -60, 0)])).toMatchObject({ url: 'https://x.org/hin.jpg', by: 'Eva', lic: 'CC BY-SA 4.0', away: 12, src: 'street' }); expect(bestView(p, [f('weg', -10, 180)])).toBeNull(); expect(bestView(p, [f('rund', -10, 90, 360)])!.view).toBeCloseTo(.25, 2); expect(bestView(p, [])).toBeNull();
  });
  it('has a drawing for every kind of place', () => {
    const p = (kind: any, tags: any, name = '') => sceneOf({ kind, tags, name }); expect([p('water', { natural: 'spring' }), p('water', { amenity: 'fountain' }), p('bike', { shop: 'bicycle' }), p('food', { amenity: 'cafe' }), p('medical', { emergency: 'defibrillator' }), p('medical', { amenity: 'hospital' }), p('transit', { aerialway: 'station' }), p('transit', { highway: 'bus_stop' }), p('peak', {}), p('view', {}), p('hut', {}), p('view', { pp: 'point', place: 'village' }), p('view', { pp: 'point' })]).toEqual(['spring', 'fountain', 'bicycle', 'cafe', 'defi', 'hospital', 'lift', 'bus', 'peak', 'view', 'hut', 'town', 'point']);
    for (const k of SCENES) for (const id of ['n1', 'w77', 'r123456']) { const x = drawing(k, id); expect(x).toBe(drawing(k, id)); expect(x).not.toMatch(/NaN|undefined/); expect(new DOMParser().parseFromString(x, 'image/svg+xml').querySelector('parsererror')).toBeNull(); }
  });
  it('turns a search hit into a place with the right pin', () => { const h = { id: 'n5', name: 'Café Rad', detail: 'Graz', lng: 15, lat: 47 }; expect(placeOf({ ...h, tag: ['amenity', 'cafe'] })).toMatchObject({ kind: 'food', tags: { pp: 'point', amenity: 'cafe' } }); expect(placeOf({ ...h, tag: ['natural', 'peak'] }).kind).toBe('peak'); expect(placeOf({ ...h, tag: ['place', 'city'] }).kind).toBe('view'); });
  it('takes any direction for a picture from the summit itself', () => { const p = { lng: 13, lat: 47 }, f = { id: 'a', geometry: { coordinates: [13, 47] }, properties: { 'view:azimuth': 90, 'pers:interior_orientation': { field_of_view: 70 } }, assets: { sd: { href: 'https://x.org/a.jpg' } } }; expect(bestView(p, [f], 40, true)).toMatchObject({ here: true, away: 0 }); expect(bestView(p, [f], 40)).toBeNull(); });
  it('asks for Mapillary pictures only through our own server', async () => {
    const p = { id: 'n1', kind: 'food' as const, name: 'Laden', tags: {}, lng: 13, lat: 47 }, seen: string[] = [], get = vi.spyOn(globalThis, 'fetch').mockImplementation(async (u: any) => { seen.push(String(u)); return Response.json({ data: [{ id: '77', at: [13, 47 - 14 / 111195], dir: 4, pano: false, by: 'eva' }, { id: '78', at: [13, 47 - 10 / 111195], dir: 180, pano: false, by: 'max' }] }); });
    const x = await mapillary(p); get.mockRestore(); expect(seen).toHaveLength(1); expect(seen[0]).toMatch(/^https:\/\/peak-and-pedal-bilder\..+\/near\?box=/); expect(boxOf(new URL(seen[0]).searchParams.get('box'))).toBeTruthy();
    expect(x).toMatchObject({ src: 'mapillary', by: 'eva, Mapillary', away: 14, lic: 'CC BY-SA 4.0', page: 'https://www.mapillary.com/app/?pKey=77&focus=photo' }); expect(x!.url).toMatch(/peak-and-pedal-bilder\..+\/pic\/77$/);
  });
  it('passes nothing about the phone on to Meta', async () => {
    const sent: string[] = [], get = vi.spyOn(globalThis, 'fetch').mockImplementation(async (u: any, o: any) => { sent.push(JSON.stringify([String(u), o])); const x = String(u); return x.includes('/images?') ? Response.json({ data: [] }) : x.includes('graph.') ? Response.json({ thumb_1024_url: 'https://scontent-a.xx.fbcdn.net/a.jpg' }) : new Response('x', { headers: { 'Content-Type': 'image/jpeg', 'Set-Cookie': 'a=b' } }); });
    const ask = (path: string) => worker.fetch(new Request(`https://x.example${path}`, { headers: { 'CF-Connecting-IP': '203.0.113.9', 'User-Agent': 'Pixel 11', 'Accept-Language': 'de-AT', 'X-Forwarded-For': '203.0.113.9' } }), { MAPILLARY_TOKEN: 'MLY|1|a' });
    expect((await ask('/near?box=16.3695,48.208,16.3705,48.2087')).status).toBe(200); const pic = await ask('/pic/123456'); expect(pic.status).toBe(200); expect(pic.headers.get('Set-Cookie')).toBeNull(); expect((await ask('/near?box=16,48,17,49')).status).toBe(400); expect((await ask('/pic/../x')).status).toBe(404); get.mockRestore();
    expect(sent).toHaveLength(3); expect(sent.join()).not.toMatch(/203\.0\.113|Pixel|de-AT/);
  });
  it('knows a tap or a defibrillator by what the title says', () => {
    const w = { kind: 'water' as const, tags: {} }, d = { kind: 'medical' as const, tags: { emergency: 'defibrillator' } }; expect(showsKind('File:Trinkbrunnen Prater.jpg', w)).toBe(true); expect(showsKind('File:Cloudy spring day in Annecy.jpg', w)).toBe(false); expect(showsKind('File:Tierpark Hellabrunn Stall.jpg', w)).toBe(false); expect(showsKind('File:Krankenhaus Nord.jpg', d)).toBe(false); expect(showsKind('File:Defibrillator Rathaus.jpg', d)).toBe(true);
    expect(speaksOf('File:Wegkapelle Leonhardiberggasse.jpg', 'Leonhardiberg')).toBe(false); expect(speaksOf('File:Hochstubaihuette.JPG', 'Hochstubaihütte')).toBe(true); expect(speaksOf('File:TschenglserHochwand.JPG', 'Tschenglser Hochwand')).toBe(true); expect(speaksOf('File:Na Triglavu.jpg', 'Triglav')).toBe(true);
  });
  it('never calls an unchecked spring drinkable', () => { const p = toPlace({ type: 'node', id: 1, lat: 47, lon: 13, tags: { natural: 'spring' } })!; expect(waterState(p)).toBe('unknown'); });
  it('opens only web addresses', () => { const w = (website: string) => webOf({ tags: { website } } as any); expect(w('www.huette.at')).toBe('https://www.huette.at/'); expect(w('javascript:alert(1)') ?? '').not.toMatch(/^javascript/); });
  it('cuts the map into cells', () => { const c = cellAt(13.78, 47.3), b = cellBox(c); expect(b[0]).toBeLessThanOrEqual(13.78); expect(b[3]).toBeGreaterThan(47.3); expect(cellsIn([13, 47, 13.4, 47.4], 9)).toHaveLength(4); expect(cellsIn([5, 40, 20, 50], 9)).toEqual([]); expect(query(c)).toContain('(47.25,13.75,47.5,14)'); });
  it('lists places by distance and finds the longest gap', () => { const pl = (id: string, m: number, x = 0): Place => ({ id, kind: 'hut', name: id, tags: {}, lng: at(m, x).lng, lat: at(m, x).lat }), a = along(north(500), [pl('b', 3000), pl('a', 1000), pl('far', 2000, 900)]); expect(a.map((x) => x.place.id)).toEqual(['a', 'b']); expect(longestGap(4990, a, ['hut'])).toMatchObject({ from: expect.closeTo(1000, 0), to: expect.closeTo(3000, 0) }); });
});
describe('servers', () => {
  const g = { features: [{ geometry: { coordinates: [[13, 47, 900], [13.001, 47, 910], [13.001, 47.001, 920]] }, properties: { voicehints: [[1, 2, 0, 100, -90]], messages: [['Longitude', 'Distance', 'WayTags'], ['1', '300', 'highway=path sac_scale=alpine_hiking'], ['1', '700', 'highway=tertiary surface=asphalt']] } }] };
  it('reads a BRouter answer', () => { const r = parseBrouter(g); expect(r.points[2].ele).toBe(920); expect(r.cues[0]).toEqual({ i: 1, turn: -90 }); expect(r.sac).toBe(4); expect(r.surface.paved).toBe(700); expect(r.parts.map((x) => x[1])).toEqual(['path', 'paved']); expect(r.parts[0][0] / r.parts[1][0]).toBeCloseTo(.3, 5); expect(() => parseBrouter({})).toThrow(); });
  it('stays off difficult paths unless asked', () => { const v = [{ lng: 13, lat: 47 }, { lng: 13.1, lat: 47 }]; expect(url(v, 'hiking-mountain')).not.toContain('SAC'); expect(url(v, 'hiking-mountain', true)).toContain('profile:SAC_scale_limit=5'); expect(url(v, 'trekking', true)).not.toContain('SAC'); });
  it('groups surfaces', () => { expect(group({ highway: 'track', surface: 'gravel' })).toBe('gravel'); });
  it('finds turns in a line from a file', () => { const l = [...north(30), ...Array.from({ length: 30 }, (_, i) => at(290, (i + 1) * 10))]; expect(shapeCues(l).some((c) => c.turn > 60)).toBe(true); });
  it('understands typed coordinates', () => { expect(parseCoords('47.3, 13.78')).toEqual({ lat: 47.3, lng: 13.78 }); expect(parseCoords("47° 17.193' N 13° 46.776' E")!.lat).toBeCloseTo(47.28655, 4); expect(parseCoords('Gollinghütte')).toBeNull(); expect(parseCoords('147, 13')).toBeNull(); });
  it('reads search results', () => { expect(parsePhoton({ features: [{ geometry: { coordinates: [13, 47] }, properties: { name: 'X', osm_id: 1, osm_type: 'N' } }] })[0]).toMatchObject({ name: 'X', lng: 13 }); });
  it('puts a storm before wind and rain', () => { const f = parseForecast({ elevation: 1, hourly: { time: [0, 3600, 7200], temperature_2m: [1, 1, 1], precipitation_probability: [90, 0, 0], precipitation: [2, 0, 0], weather_code: [61, 3, 95], wind_gusts_10m: [10, 80, 10] } }); expect(risk(f, 0, 9e6)?.kind).toBe('storm'); expect(risk(f, 0, 3.6e6)?.kind).toBe('gust'); expect(risk(f, 9e8, 9e9)).toBeNull(); });
  it('knows which sport a marked trail suits', () => {
    const g = (paved: number, gravel: number, path: number) => ({ ground: { paved, gravel, path, other: 50 }, sac: 1, distance: 8000, up: 200 });
    expect(suits('bicycle')).toEqual([]); expect(suits('bicycle', g(98, 2, 0))[0]).toBe('road'); expect(suits('bicycle', g(50, 50, 0))[0]).toBe('gravel'); expect(suits('bicycle', g(20, 30, 50))[0]).toBe('mtb'); expect(suits('mtb', g(10, 90, 0))).toEqual(['mtb', 'gravel']); expect(suits('mtb', g(0, 20, 80))).toEqual(['mtb']);
    expect(suits('hiking', g(0, 0, 9))).toEqual(['hike', 'run']); expect(suits('hiking', { ...g(0, 0, 9), sac: 3 })).toEqual(['hike']); expect(suits('ski')).toEqual(['ski']); expect(suits('running')[0]).toBe('run');
    expect(kindOfRoute({ route: 'piste', 'piste:type': 'downhill' })).toBeNull(); expect(kindOfRoute({ route: 'piste', 'piste:type': 'skitour' })).toBe('ski'); expect(kindOfRoute({ route: 'piste', 'piste:type': 'hike' })).toBe('hiking');
  });
  it('reads length and climb of a marked trail', () => { const e = (tags: object) => toTrail({ type: 'r', id: 5, tags: { route: 'hiking', name: 'A', ...tags } })!; expect(e({ _len: '17650.606' }).distance).toBe(17650.606); expect(e({ distance: '33,7', ascent: '1142', _len: '1' })).toMatchObject({ distance: 33700, up: 1142 }); expect(e({ distance: '850 m' }).distance).toBe(850); expect(e({ distance: '12 km' }).distance).toBe(12000); expect(e({ _len: '0' }).distance).toBeUndefined(); expect(toTrail({ id: 1, tags: { route: 'hiking' } })).toBeNull(); expect(timeOf(e({ _len: '4000' }))).toBeUndefined(); expect(timeOf(e({ _len: '4000', ascent: '300' }))).toBeGreaterThan(3600); });
  it('keeps the ground of every way when joining', () => { const s = stitch([[[13, 47, 'paved'], [13.001, 47, 'paved']], [[13.002, 47, 'path'], [13.001, 47, 'path']]]), q = partsOf(s); expect(q.map((x) => x[1])).toEqual(['paved', 'path']); expect(q[1][0]).toBeCloseTo(q[0][0] * 2, 3); });
  it('joins the ways of a trail', () => { const s = stitch([[[13, 47], [13.001, 47]], [[13.002, 47], [13.001, 47]], [[13.002, 47], [13.003, 47]]]); expect(s.map((p) => p.lng)).toEqual([13, 13.001, 13.002, 13.003]); });
});
describe('several devices', () => {
  const T = (id: string, s: number, n: number, h?: number): Tour => { const points = north(n).map((p) => ({ ...p, t: p.t! + s * 1000, ...(h ? { h } : {}) })); return { id, name: id, sport: 'hike', points, start: points[0].t!, end: points.at(-1)!.t!, stats: tourStats(points), rests: [], photoIds: [], source: 'import' }; };
  it('recognises the same tour from watch and phone', () => { expect(duplicateOf([T('a', 0, 200)], T('b', 20, 190))?.id).toBe('a'); expect(duplicateOf([T('a', 0, 200)], T('c', 9000, 200))).toBeUndefined(); });
  it('takes the heart rate from the watch', () => { const m = merge(T('a', 0, 200), T('b', 5, 190, 130)); expect(m.id).toBe('a'); expect(m.points[50].h).toBe(130); expect(m.stats.hrAvg).toBe(130); });
  it('matches health samples by time', () => { const p = applyHeart(north(10), [{ t: T0, v: 100 }, { t: T0 + 40e3, v: 140 }, { t: T0, v: 999 }]); expect(p[0].h).toBe(100); expect(p[4].h).toBe(140); expect(sportOf('Hiking')).toBe('hike'); expect(sportOf('indoorCycling')).toBeNull(); });
  it('reads a Strava activity', () => { const x = fromStreams({ id: 5, name: 'R', start_date: '2026-09-19T07:00:00Z', elapsed_time: 100, moving_time: 90, distance: 400, sport_type: 'GravelRide' }, { latlng: { data: [[47, 13], [47.001, 13]] }, time: { data: [0, 100] } }); expect(x).toMatchObject({ id: 's-5', sport: 'gravel' }); expect(x.points[1].t).toBe(Date.parse('2026-09-19T07:01:40Z')); });
});
describe('countries', () => {
  const AT: [string, number, number][] = [['AT', 13.785, 47.28], ['DE', 10.985, 47.421], ['CH', 7.98, 46.58], ['IT', 12.302, 46.62], ['FR', 6.89, 45.98], ['SI', 13.84, 46.38], ['HR', 14.98, 44.81], ['CZ', 15.7, 50.734], ['PL', 20.07, 49.2], ['ES', .02, 42.66], ['PT', -7.61, 40.32], ['LI', 9.55, 47.1], ['SM', 12.45, 43.94], ['AD', 1.55, 42.55]];
  it.each(AT)('knows %s', (c, lng, lat) => { expect(landAt(lng, lat)).toBe(c); expect(NUMBERS[c as 'AT'].some((l) => l.num === '112')).toBe(true); });
  it('puts the right number first', () => { const first = (c: Parameters<typeof numbersAt>[0]) => numbersAt(c, 0, 0)[0].num; expect(first('AT')).toBe('140'); expect(first('CH')).toBe('1414'); expect(first('PL')).toBe('985'); for (const c of ['DE', 'IT', 'FR', 'SI', 'HR', 'CZ', 'ES', 'PT'] as const) expect(first(c)).toBe('112'); expect(first(null)).toBe('112'); });
  it('notices a border and the open sea', () => { expect(landsNear(10.985, 47.421)).toContain('AT'); expect(landsNear(13.785, 47.28)).toEqual([]); expect(landAt(4, 41)).toBeNull(); expect(numbersAt('FR', 6.89, 45.98).some((l) => l.key === 'pghm')).toBe(true); expect(numbersAt('FR', 2.3, 48.8).some((l) => l.key === 'pghm')).toBe(false); });
  it('takes the official aerial image of the country or German state', () => {
    const key = (lng: number, lat: number, z = 15) => { const n = 2 ** z, r = lat * Math.PI / 180; return [z, Math.floor((lng + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)].map(String) as [string, string, string]; }, url = (lng: number, lat: number) => aerialUrls(...key(lng, lat))[0];
    for (const [lng, lat, host] of [[10.98, 47.42, 'geoservices.bayern.de'], [8.0, 47.87, 'owsproxy.lgl-bw.de'], [9.94, 50.5, 'gds-srv.hessen.de'], [14.07, 50.92, 'geodienste.sachsen.de'], [7.4, 50.2, 'service24.rlp.de'], [10.4, 51.75, 'lgln.niedersachsen.de'], [15.74, 50.7, 'ags.cuzk.gov.cz'], [14.1, 46.3, 'ipi.eprostor.gov.si']] as const) expect(url(lng, lat), host).toContain(host);
    expect(url(13.4, 52.52)).toBeUndefined(); expect(hasOwnAerial(13.4, 52.52)).toBe(false); expect(aerialName(10.98, 47.42)).toContain('Bayerische');
    const u = new URL(url(10.98, 47.42)), b = u.searchParams.get('BBOX')!.split(',').map(Number), x = 10.98 * 20037508.342789244 / 180; expect(b[0] <= x && x <= b[2]).toBe(true); expect(b[2] - b[0]).toBeCloseTo(b[3] - b[1], 1);
  });
  it('fills the land beyond a border and names only what is in view', () => {
    const key = (lng: number, lat: number, z = 15) => { const n = 2 ** z, r = lat * Math.PI / 180; return [z, Math.floor((lng + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)].map(String) as [string, string, string]; };
    expect(neighbours(...key(10.98, 47.42)).join(' ')).toContain('wien.gv.at'); expect(neighbours(...key(15.74, 50.736))).toContain(''); expect(neighbours(...key(11.57, 48.14))).toEqual([]); expect(neighbours(...key(13.4, 52.52))).toEqual([]);
    expect([...empty(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 0, 240, 250, 255, 255]))]).toEqual([1, 1, 0]);
    const c = aerialCredit([11.5, 48.1, 11.6, 48.2], 14); expect(c).toContain('geodaten.bayern.de'); expect(c).not.toMatch(/EOX|swisstopo/); expect(aerialCredit([10.975, 47.415, 10.995, 47.43], 14.6)).toMatch(/basemap\.at/); expect(aerialCredit([11.5, 48.1, 11.6, 48.2], 6)).toMatch(/^<a[^>]+>EOxCloudless/);
  });
  it('picks aerial images by country', () => { const key = (lng: number, lat: number, z = 12) => { const n = 2 ** z, r = lat * Math.PI / 180; return [z, Math.floor((lng + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)].map(String) as [string, string, string]; }; expect(aerialUrls(...key(7.98, 46.58))[0]).toContain('geo.admin.ch'); expect(aerialUrls(...key(6.89, 45.98))[0]).toContain('geopf.fr'); expect(aerialUrls(...key(.02, 42.66))[0]).toContain('ign.es'); expect(aerialUrls(...key(12.3, 46.62))).toHaveLength(1); expect(aerialUrls(...key(12.3, 46.62, 16))).toEqual([]); });
  it('opens at home', () => { expect(startCenter('Europe/Ljubljana')![1]).toBeCloseTo(46.38); expect(startCenter('America/New_York')).toBeUndefined(); for (const z of ['Berlin', 'Zurich', 'Rome', 'Paris', 'Zagreb', 'Prague', 'Warsaw', 'Madrid', 'Lisbon']) expect(startCenter(`Europe/${z}`)).toBeDefined(); });
});
describe('offline', () => {
  it('stays within the limits of the map service', () => { const p = planArea([13.6, 47.2, 13.95, 47.4]); expect(p.ok).toBe(true); expect(p.tiles).toBeLessThanOrEqual(3000); expect(planArea([9, 46, 17, 49]).ok).toBe(false); expect(tilesFor([13.7, 47.2, 13.8, 47.3], 14, 14).every((k) => k.startsWith('v/14/'))).toBe(true); });
});
