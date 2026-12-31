import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as db from '../src/lib/db';
import { dist } from '../src/lib/geo';
import { along, within } from '../src/data/along';
import { cellAt, cellKey, cellsAlong, keptPlaces, placesIn, storedAlong } from '../src/data/places';
import { areaFor, choose, drop, lineOf, load, PHOTO_MAX, savedPhoto, settle } from '../src/data/pack';
import { keysOf, planArea, planLine, tilesAlong, tilesFor } from '../src/map/tiles';
import type { LngLat, Place, TrackPoint } from '../src/types';

const straight = (a: LngLat, b: LngLat, n = 200): TrackPoint[] => Array.from({ length: n + 1 }, (_, i) => ({ lng: a[0] + (b[0] - a[0]) * i / n, lat: a[1] + (b[1] - a[1]) * i / n }));
const place = (id: string, lng: number, lat: number, kind: Place['kind'] = 'hut', tags: Record<string, string> = {}): Place => ({ id, kind, lng, lat, name: id, tags });
const xy = (k: string) => k.split('/').slice(1).map(Number), inTile = (p: { lng: number; lat: number }, z: number) => { const n = 2 ** z, r = p.lat * Math.PI / 180; return `${z}/${Math.floor((p.lng + 180) / 360 * n)}/${Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)}`; };

describe('a strip along a route', () => {
  const pts = straight([13.6, 47.2], [14.6, 47.5]), line = lineOf(pts);
  it('covers everything within its width, and far less than the rectangle', () => {
    const own = new Set(tilesAlong(line, 500, 6, 14)); for (const p of pts) for (const [dx, dy] of [[0, 0], [.0055, 0], [-.0055, 0], [0, .0042], [0, -.0042]]) for (const z of [8, 12, 14]) expect(own.has(`v/${inTile({ lng: p.lng + dx, lat: p.lat + dy }, z)}`)).toBe(true);
    expect(own.size).toBeLessThan(tilesFor([13.6, 47.2, 14.6, 47.5], 6, 14).length / 4); expect([...own].some((k) => k.startsWith('d/14/'))).toBe(false); expect([...own].filter((k) => k.startsWith('d/13/')).length).toBeGreaterThan(5);
  });
  it('keeps full detail for 300 km and gives up detail before it gives up the route', () => {
    const long = planLine(lineOf(straight([13.43, 48.57], [16.37, 48.2])), 500); expect(long.maxzoom).toBe(14); expect(long.ok).toBe(true); expect(long.tiles).toBeLessThan(1500);
    const huge = planLine(lineOf(straight([6, 45], [24, 52], 2000)), 500); expect(huge.maxzoom).toBeLessThan(14); expect(huge.maxzoom).toBeGreaterThanOrEqual(11);
  });
  it('orders coarse tiles before fine ones', () => { const z = keysOf(areaFor({ id: 'a', name: '', route: '', line, pack: { reach: 0, marks: [], photos: false } })).filter((k) => k[0] !== 'g').map((k) => xy(k)[0]); expect(z).toEqual([...z].sort((a, b) => a - b)); });
  it('knows the size of a rectangle', () => { const p = planArea([13.6, 47.2, 13.95, 47.4]); expect(p.bytes).toBeGreaterThan(5e6); expect(p.bytes).toBeLessThan(9e7); });
  it('visits every square the route crosses, also where the rectangle would be too large', () => {
    const cs = cellsAlong(pts, 2000); for (const p of pts) expect(cs).toContainEqual(cellAt(p.lng, p.lat)); expect(cellsAlong(straight([6, 45], [24, 52], 2000), 500).length).toBeGreaterThan(70);
  });
});
describe('places beside a route', () => {
  const pts = straight([13.7, 47.3], [13.9, 47.3]), line = lineOf(pts), N = (m: number) => 47.3 + m / 111195;
  it('measures the distance to the line, not to its corners', () => {
    const r = within(line.map(([lng, lat]) => ({ lng, lat })), [place('a', 13.8, N(400)), place('b', 13.8, N(1900)), place('c', 13.8, N(2200)), place('d', 13.69, 47.3)], 2000); expect(r.map((x) => x.place.id)).toEqual(['a', 'd', 'b']); expect(r[0].off).toBeCloseTo(400, -1); expect(r[1].off).toBeCloseTo(dist({ lng: 13.7, lat: 47.3 }, { lng: 13.69, lat: 47.3 }), -1);
  });
  it('stays quick with thirty thousand places on 300 km', () => { const l = straight([13.43, 48.57], [16.37, 48.2], 9000), ps = Array.from({ length: 30000 }, (_, i) => place(`p${i}`, 13.4 + (i % 173) / 173 * 3, 48.1 + (i % 211) / 211 * .6)), t = performance.now(); expect(within(l, ps, 2000).length).toBeGreaterThan(1000); expect(along(l, ps).length).toBeGreaterThan(50); expect(performance.now() - t).toBeLessThan(4000); });
  it('takes marked places along whatever the distance, and never twice', () => {
    const known = [place('near', 13.8, N(100)), place('far', 13.8, N(900)), place('bus', 13.75, N(50), 'transit')], out = place('out', 13.8, N(9000), 'food'), old = { ...known[0], name: 'old name' };
    const a = choose(line, known, { reach: 500, marks: [out, old], photos: true }); expect(a.places.map((p) => p.id)).toEqual(['out', 'near', 'bus']); expect(a.places[1].name).toBe('near'); expect(a.pictures.map((p) => p.id)).toEqual(['out', 'near']);
    expect(choose(line, known, { reach: 0, marks: [out], photos: false })).toEqual({ places: [out], pictures: [] });
    expect(choose(line, Array.from({ length: 900 }, (_, i) => place(`h${i}`, 13.8, N(i / 2))), { reach: 2000, marks: [], photos: true }).pictures).toHaveLength(PHOTO_MAX);
  });
});
describe('saving a route', () => {
  const pts = straight([13.76, 47.3], [13.8, 47.31]), line = lineOf(pts), hut = { type: 'node', id: 7, lat: 47.306, lon: 13.78, tags: { tourism: 'alpine_hut', name: 'Testhütte', wikidata: 'Q1' } }, bus = { type: 'node', id: 8, lat: 47.305, lon: 13.781, tags: { highway: 'bus_stop', name: 'Halt' } };
  // after a failed question Overpass is left alone for a minute, so every test starts later than the one before
  let bad: RegExp | null = null, asked: string[] = [], late = 0; const now = Date.now.bind(Date);
  const json = (x: unknown) => new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } });
  beforeEach(async () => {
    late += 120e3; const l = late; vi.spyOn(Date, 'now').mockImplementation(() => now() + l); bad = null; asked = []; await db.clear('areas', 'tiles', 'cells', 'kv'); await drop('none');
    vi.stubGlobal('fetch', vi.fn(async (u: string) => {
      u = decodeURIComponent(String(u)); asked.push(u); if (bad?.test(u)) throw new TypeError('down'); if (u.endsWith('/planet')) return json({ tiles: ['https://tiles.openfreemap.org/t/{z}/{x}/{y}.pbf'] }); if (/interpreter/.test(u)) return json({ elements: [hut, bus] });
      if (u.includes('www.wikidata.org')) return json({ claims: { P18: [{ rank: 'normal', mainsnak: { datavalue: { value: 'T.jpg' } } }] } }); if (u.includes('commons.wikimedia.org/w/api')) return json({ query: { pages: [{ title: 'File:T.jpg', imageinfo: [{ mime: 'image/jpeg', width: 1600, height: 1067, thumburl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/T.jpg/960px-T.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:T.jpg', extmetadata: { Artist: { value: 'Anna Berg' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] }] } });
      return new Response(new Uint8Array(1000));
    }));
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const area = (id: string, photos = false) => areaFor({ id, name: 'Test', route: 'r1', line, pack: { reach: 2000, marks: [], photos } });
  it('puts map, places and pictures on the phone and finds them again without a network', async () => {
    const a = await load(area('one', true), () => undefined); expect(a.status).toBe('ready'); expect(a.missing).toEqual({ tiles: 0, cells: 0, photos: 0 }); expect(a.places).toBe(2); expect(a.photos).toBe(1); expect(a.bytes).toBeGreaterThan(20000); expect(await db.count('tiles')).toBe(keysOf(a).length + 1);
    const c = cellAt(13.78, 47.305); await db.del('cells', cellKey(c)); bad = /./; const r = await placesIn(c); expect(r.part).toBe(true); expect(r.places.map((p) => p.name)).toEqual(['Halt', 'Testhütte']); expect((await storedAlong(pts, 700)).places).toHaveLength(2);
    const s = await savedPhoto(r.places[1]); expect(s?.photo.by).toBe('Anna Berg'); expect(s?.blob.size).toBe(1000);
    await drop('one'); expect(await db.count('tiles')).toBe(0); expect(await keptPlaces()).toEqual([]);
  });
  it('loads nothing twice', async () => { await load(area('one'), () => undefined); asked = []; const b = await load(area('two'), () => undefined); expect(b.status).toBe('ready'); expect(asked).toEqual([]); await drop('one'); expect(await db.count('tiles')).toBe(keysOf(b).length); });
  it('says what is missing, and completes it later', async () => {
    bad = /mapterhorn/; let a = await load(area('one'), () => undefined, false, 1); expect(a.status).toBe('partial'); expect(a.missing!.tiles).toBeGreaterThan(5); expect(a.missing!.cells).toBe(0);
    bad = /interpreter/; a = await load(a, () => undefined, false, 1); expect(a.missing).toEqual({ tiles: 0, cells: 0, photos: 0 }); // the square is stored from the first time
    await db.clear('cells'); a = await load(area('two', true), () => undefined, false, 1); expect(a.missing!.cells).toBe(cellsAlong(pts, 2000).length); expect(a.status).toBe('partial');
  });
  it('tells a picture that could not be asked for from one that does not exist', async () => { bad = /wikidata|wikimedia|panoramax|workers\.dev/; const a = await load(area('one', true), () => undefined, false, 1); expect(a.missing!.photos).toBe(1); expect(a.photos).toBe(0); });
  it('keeps the old places when they cannot be renewed', async () => { let a = await load(area('one'), () => undefined); await db.del('cells', cellKey(cellAt(13.78, 47.305))); bad = /interpreter|tiles/; a = await load(a, () => undefined, true, 1); expect(a.places).toBe(2); expect(a.missing!.tiles).toBe(0); });
  it('does not show a download as running after a restart', async () => { await db.put('areas', { ...area('one'), status: 'loading' }); expect((await settle())[0].status).toBe('error'); });
});
