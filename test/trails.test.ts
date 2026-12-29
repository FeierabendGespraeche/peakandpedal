import { afterEach, describe, expect, it, vi } from 'vitest';
import { irishLines, irishTrails, join, toIrish } from '../src/data/ireland';
import { nameOf, toTrail } from '../src/data/trails';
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
