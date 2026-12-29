import { afterEach, describe, expect, it, vi } from 'vitest';
import { irishLines, irishTrails, join, toIrish } from '../src/data/ireland';
import { nameOf, toTrail } from '../src/data/trails';
import { namedTrails, usesNames, waysQuery } from '../src/data/named';
import { makerOf, officialLines, officialTrails, unpack } from '../src/data/official';
import type { Trail } from '../src/types';
const osm = (id: string, name: string, distance?: number, kind: Trail['kind'] = 'hiking'): Trail => ({ id, name, distance, kind, fit: ['hike'] });
const reg = (OBJECTID: number, Name: string, LengthKm: number, more = {}) => ({ OBJECTID, Name, LengthKm, TrailActivity: 'Walking', TrailType: 'Walking Trail', AscentMetres: '90', DogsAllowed: 'Yes', ...more });
afterEach(() => { vi.unstubAllGlobals(); });
describe('names of marked trails', () => {
  it('keeps a real name', () => expect(nameOf({ name: 'Höhenweg', ref: '5', from: 'A', to: 'B' })).toBe('Höhenweg'));
  it('says where a nameless trail leads, with the number on the signs', () => { expect(nameOf({ from: 'Wassen', to: 'Göschenen' })).toBe('Wassen – Göschenen'); expect(nameOf({ ref: '712', from: '(Raggal)', to: 'Plazera' })).toBe('712, Raggal – Plazera'); expect(nameOf({ ref: 'jot-4711-x', from: 'Gjendebu', to: 'Leirvassbu' })).toBe('Gjendebu – Leirvassbu'); expect(nameOf({ from: 'Alm', to: 'Alm' })).toBe('Alm'); });
  it('uses the ends of a list of stops, else number or short description', () => { expect(nameOf({ destinations: 'Karolinka;žst.;Frňovské sedlo' })).toBe('Karolinka – Frňovské sedlo'); expect(nameOf({ ref: '14' })).toBe('14'); expect(nameOf({ description: 'x'.repeat(80) })).toBeUndefined(); expect(toTrail({ id: 1, tags: { route: 'hiking', 'osmc:symbol': 'red' } })).toBeNull(); });
});
describe('Irish trails register', () => {
  it('reads trails on foot and by bike, not those on water', () => {
    expect(toIrish(reg(7, 'Paradise Hill Loop', 7.2, { DogsAllowed: 'No', Notes: ' Harvesting works ', Website: 'https://www.sportireland.ie/outdoors/x' }))).toMatchObject({ id: 'ie:7', kind: 'hiking', distance: 7200, up: 90, noDogs: true, note: 'Harvesting works', web: 'https://www.sportireland.ie/outdoors/x', fit: ['hike'] });
    expect(toIrish(reg(8, 'Greenway', 40, { TrailActivity: 'Cycling Off Road', TrailType: 'Greenway' }))).toMatchObject({ kind: 'bicycle', fit: ['gravel', 'mtb'] }); expect(toIrish(reg(9, 'Blueway', 5, { TrailActivity: 'Paddling' }))).toBeNull(); expect(toIrish(reg(9, 'X', 5, { Website: 'http://elsewhere.example' }))).not.toHaveProperty('web');
  });
  it('shows a trail both sources know only once', () => {
    const irish = [reg(1, 'The Paradise Hill Loop', 7.2, { Notes: 'Closed' }), reg(2, 'Castle Cross Loop', 1.5), reg(3, 'Kerry Way', 200)].map(toIrish) as Trail[], out = join([osm('11', 'Paradise Hill', 7000), osm('12', 'Castle Cross Loop', 1500, 'bicycle'), osm('13', 'Slí Chiarraí Kerry Way', 40000)], irish);
    expect(out.map((x) => x.id)).toEqual(['11', '12', '13', 'ie:2', 'ie:3']); expect(out[0]).toMatchObject({ name: 'Paradise Hill', note: 'Closed' }); expect(out[0].source).toBeUndefined();
  });
  it('asks only in Ireland and stays quiet without an answer', async () => {
    const f = vi.fn(async (_: string) => new Response(JSON.stringify({ features: [{ attributes: reg(5, 'A', 3) }] }), { headers: { 'content-type': 'application/json' } })); vi.stubGlobal('fetch', f);
    expect(await irishTrails([13.3, 47.4, 13.5, 47.6])).toEqual([]); expect(f).not.toHaveBeenCalled(); expect((await irishTrails([-9.7, 51.95, -9.5, 52.05])).map((x) => x.id)).toEqual(['ie:5']); expect(String(f.mock.calls[0][0])).toContain('geometry=-9.700%2C51.950%2C-9.500%2C52.050');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 400 }))); expect(await irishTrails([-9.7, 51.95, -9.5, 52.05])).toEqual([]);
  });
  it('reads single and split courses', async () => { for (const [g, n] of [[{ type: 'LineString', coordinates: [[-9, 52], [-9, 52.1]] }, 1], [{ type: 'MultiLineString', coordinates: [[[-9, 52], [-9, 52.1]], [[-9, 52.1], [-9, 52.2]]] }, 2]] as const) { vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ features: [{ geometry: g }] })))); expect(await irishLines('ie:5')).toHaveLength(n); } });
});
describe('trails made of named paths', () => {
  const view: [number, number, number, number] = [-105.7, 40.3, -105.6, 40.35], w = (id: number, name: string, b: number[], len: number, more = {}) => [{ type: 'way', id, tags: { highway: 'path', name, ...more }, bounds: { minlon: b[0], minlat: b[1], maxlon: b[2], maxlat: b[3] } }, { type: 'w', id, tags: { _len: String(len) } }];
  const all = [...w(5, 'Gem Lake Trail', [-105.65, 40.31, -105.64, 40.32], 900), ...w(3, 'Gem Lake Trail', [-105.64, 40.32, -105.63, 40.33], 700), ...w(9, 'Gem Lake Trail', [-105.61, 40.31, -105.608, 40.312], 500), ...w(10, 'Fall River Road', [-105.65, 40.31, -105.64, 40.32], 900), ...w(11, 'Tiny Trail', [-105.65, 40.31, -105.649, 40.311], 90), ...w(12, 'Far Trail', [-105.56, 40.31, -105.55, 40.32], 900), ...w(13, 'Long Trail', [-105.8, 40.2, -105.62, 40.33], 9000), ...w(14, 'The Loop Trail', [-105.65, 40.31, -105.64, 40.32], 900), ...w(15, 'Old Logging', [-105.65, 40.31, -105.64, 40.32], 900, { highway: 'track' }), ...w(17, 'Snake Dike Approach', [-105.65, 40.31, -105.64, 40.32], 900), ...w(18, 'North Peak', [-105.65, 40.31, -105.64, 40.32], 900, { sac_scale: 'difficult_alpine_hiking' }), ...w(16, 'Flow', [-105.65, 40.31, -105.64, 40.32], 900, { 'mtb:scale': '2' })];
  it('joins paths with the same name that touch', () => { const x = namedTrails(all, view, [osm('1', 'Loop Trail Old')]); expect(x.map((t) => [t.id, t.distance, t.kind, !!t.open])).toEqual([['w:3', 1600, 'hiking', false], ['w:9', 500, 'hiking', false], ['w:13', undefined, 'hiking', true], ['w:14', 900, 'hiking', false], ['w:16', 900, 'mtb', false]]); expect(x[0].ways).toEqual([5, 3]); });
  it('leaves out what is a marked route already', () => expect(namedTrails(all, view, [osm('1', 'Gem Lake')]).map((t) => t.name)).not.toContain('Gem Lake Trail'));
  it('works where trails are recorded that way', () => { expect(usesNames(view)).toBe(true); expect(usesNames([13.6, 47.3, 13.8, 47.4])).toBe(false); expect(waysQuery({ ...osm('w:3', 'A "B"'), ways: [3, 5], open: true })).toContain('["name"="A \\"B\\""]'); });
});
describe('trails from our own files', () => {
  it('reads the short form of a line', () => expect(unpack('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]]));
  it('loads only the fields in view and hands out the course', async () => {
    const f = vi.fn(async (u: string) => u.includes('/13_57.json') ? new Response(JSON.stringify([{ id: 'se:1_led', name: 'Blå stigen', kind: 'hiking', len: 1700, mark: 'Blå', note: 'Lätt.', box: [13.1, 57.1, 13.2, 57.2], line: ['_p~iF~ps|U_ulLnnqC'] }, { id: 'se:2', name: 'Annan', kind: 'hiking', len: 1700, box: [13.8, 57.8, 13.9, 57.9], line: [] }]), { headers: { 'content-type': 'application/json' } }) : new Response('', { status: 404 })); vi.stubGlobal('fetch', f);
    const x = await officialTrails([13.05, 57.05, 13.25, 57.25]); expect(x).toHaveLength(1); expect(x[0]).toMatchObject({ id: 'se:1_led', source: 'Naturvårdsverket', note: 'Blå · Lätt.', distance: 1700 }); expect(await officialLines('se:1_led')).toEqual([[[-120.2, 38.5], [-120.95, 40.7]]]); expect(f).toHaveBeenCalledTimes(1); expect(makerOf(x[0])?.name).toBe('Naturvårdsverket');
    expect(await officialTrails([13.6, 47.3, 13.8, 47.4])).toEqual([]); expect(f).toHaveBeenCalledTimes(1);
  });
});
