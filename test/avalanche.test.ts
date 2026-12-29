import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dangerAt, dangerOn, forget, inRing, parseBulletin, parseVarsom } from '../src/data/avalanche';
import { kv } from '../src/lib/db';
import regions from '../src/data/lawinenregionen.json';

const T = Date.parse('2027-01-10T10:00:00Z'), valid = { startTime: '2027-01-09T16:00:00Z', endTime: '2027-01-10T16:00:00Z' };
const bulletin = (ids: string[], ratings: any[], time = valid) => ({ validTime: time, regions: ids.map((regionID) => ({ regionID, name: `Region ${regionID}` })), dangerRatings: ratings, avalancheProblems: [{ problemType: 'wind_slab', aspects: ['N', 'E'], elevation: { lowerBound: '2000' } }] });
const answer = (body: any) => vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json(body));
afterEach(async () => { forget(); vi.restoreAllMocks(); for (const k of ['ch:de', 'ch:en', 'e:de', 'v:de', 'e:en', 'v:en']) await kv.del?.(`av:${k}`); });
describe('avalanche danger', () => {
  it('reads levels, heights and problems', () => {
    expect(parseBulletin(bulletin(['AT-07-01'], [{ mainValue: 'moderate', elevation: { upperBound: '2200' } }, { mainValue: 'considerable', elevation: { lowerBound: '2200' } }]), 'x', 'u')).toMatchObject({ level: 3, split: { at: '2200', low: 2, high: 3 }, problems: [{ type: 'wind_slab', aspects: ['N', 'E'], from: '2000' }] });
    expect(parseBulletin(bulletin(['CH-1'], [{ mainValue: 'high', customData: { CH: { subdivision: 'plus' } } }]), 'x', 'u')).toMatchObject({ level: 4, sub: '+' }); expect(parseBulletin(bulletin(['CH-1'], []), 'x', 'u')).toBeNull(); expect(parseBulletin(bulletin(['CH-1'], [{ mainValue: 'no_rating' }]), 'x', 'u')).toBeNull(); expect(parseBulletin({}, 'x', 'u')).toBeNull();
  });
  it('finds the region of a place', () => {
    const at = (lng: number, lat: number) => Object.entries(regions as Record<string, number[][]>).filter(([, rs]) => rs.some((r) => inRing(r, lng, lat))).map(([k]) => k); expect(at(11.38, 47.31)[0]).toMatch(/^AT-07/); expect(at(12.69, 47.07)[0]).toMatch(/^AT-0[27]/); expect(at(9.98, 47.13)[0]).toMatch(/^AT-08/); expect(at(11.75, 46.53)[0]).toMatch(/^IT-32/); expect(at(16.37, 48.2)).toEqual([]);
  });
  it('shows the danger for Tyrol and never an old bulletin', async () => {
    const id = Object.keys(regions).find((k) => (regions as any)[k].some((r: number[]) => inRing(r, 11.38, 47.31)))!; answer({ bulletins: [bulletin(['AT-07-99', id], [{ mainValue: 'considerable' }])] });
    expect(await dangerAt(11.38, 47.31, T)).toMatchObject({ level: 3, region: `Region ${id}`, by: 'Lawinenwarndienst des Landes Tirol' }); expect(await dangerAt(11.38, 47.31, T + 864e5)).toBe('link'); expect(await dangerAt(11.38, 47.31, Date.parse('2027-07-10T10:00:00Z'))).toBeNull();
  });
  it('reads the Swiss outlines', async () => {
    answer({ features: [{ properties: bulletin(['CH-1234'], [{ mainValue: 'low' }]), geometry: { type: 'MultiPolygon', coordinates: [[[[7.5, 46.3], [8.2, 46.3], [8.2, 46.8], [7.5, 46.8], [7.5, 46.3]]]] } }] }); expect(await dangerAt(7.98, 46.55, T)).toMatchObject({ level: 1, by: 'SLF' }); expect(await dangerAt(9.8, 46.8, T)).toBeNull();
  });
  it('only links where the app may not show the bulletin', async () => { const f = answer({}); expect(await dangerAt(14.9, 47.6, T)).toBe('link'); expect(await dangerAt(6.87, 45.83, T)).toBe('link'); expect(await dangerAt(14.9, 47.6, Date.parse('2027-07-10T10:00:00Z'))).toBeNull(); expect(await dangerAt(2.35, 60, T)).toBeNull(); expect(f).not.toHaveBeenCalled(); });
  it('takes the highest danger on a route', async () => { vi.useFakeTimers({ now: T, toFake: ['Date'] }); const s = (n: string, w: number, e: number, v: string) => ({ properties: bulletin([n], [{ mainValue: v }]), geometry: { type: 'Polygon', coordinates: [[[w, 46.3], [e, 46.3], [e, 46.8], [w, 46.8], [w, 46.3]]] } }); answer({ features: [s('CH-1', 7.5, 7.9, 'moderate'), s('CH-2', 7.9, 8.3, 'high')] }); expect(await dangerOn(Array.from({ length: 200 }, (_, i) => ({ lng: 7.6 + i * .003, lat: 46.55 })))).toMatchObject({ level: 4 }); vi.useRealTimers(); });
  it('offers the official page when the bulletin cannot be loaded', async () => { vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('offline')); expect(await dangerAt(7.98, 46.55, T)).toBe('link'); });
  it('shows Norwegian warnings in full and only while they are valid', async () => {
    const w = { RegionName: 'Jotunheimen', DangerLevel: '3', ValidFrom: '2027-01-10T00:00:00', ValidTo: '2027-01-10T23:59:59', MainText: 'Avoid avalanche  terrain.', EmergencyWarning: 'Not given', AvalancheProblems: [{ AvalancheProblemTypeName: 'Wind drifted snow', ValidExpositions: '11110001', ExposedHeight1: 900, ExposedHeight2: 900, ExposedHeightFill: 1, TriggerSenitivityPropagationDestuctiveSizeText: 'Easy to trigger.' }], AvalancheAdvices: [{ Text: 'Avoid terrain traps. ' }] };
    expect(parseVarsom(w, 'u')).toMatchObject({ level: 3, say: 'Avoid avalanche terrain.', advice: ['Avoid terrain traps.'], lic: 'NLOD', start: Date.parse('2027-01-09T23:00:00Z'), end: Date.parse('2027-01-10T22:59:59Z'), problems: [{ name: 'Wind drifted snow', text: 'Easy to trigger.', aspects: ['N', 'NE', 'E', 'SE', 'NW'], from: '900' }] });
    expect(parseVarsom({ ...w, ValidTo: '2027-06-10T23:59:59' }, 'u')!.end).toBe(Date.parse('2027-06-10T21:59:59Z')); expect(parseVarsom({ ...w, DangerLevel: '0' }, 'u')).toBeNull(); expect(parseVarsom({ ...w, EmergencyWarning: 'Extreme' }, 'u')!.say).toMatch(/^Extreme/);
    const f = answer([w]); expect(await dangerAt(8.312, 61.636, T)).toMatchObject({ level: 3, region: 'Jotunheimen' }); expect(String(f.mock.calls[0][0])).toContain('/61.64/8.31/'); expect(await dangerAt(18.52, 67.9, T)).toBe('link'); expect(await dangerAt(-5, 56.8, T)).toBe('link');
  });
});
