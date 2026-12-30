import { describe, expect, it } from 'vitest';
import { beyond, hasSheet, sheetAt, sheetCredit, sheets } from '../src/map/official';
const xy = (lng: number, lat: number, z: number) => { const n = 2 ** z, r = lat * Math.PI / 180; return [z, Math.floor((lng + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)] as const; };
describe('official maps', () => {
  it('takes the map of the country, in Bavaria the finer one from close up', () => {
    const url = (lng: number, lat: number, z = 15) => { const [, x, y] = xy(lng, lat, z); return sheetAt(lng, lat, z)?.url(String(z), String(x), String(y)); };
    expect(url(13.7, 47.35)).toContain('maps.bev.gv.at'); expect(url(7.75, 45.98)).toContain('pixelkarte'); expect(url(9.55, 47.14)).toContain('pixelkarte'); expect(url(11, 47.5)).toContain('by_dtk25'); expect(url(11, 47.5)).toContain('image/png'); expect(url(11, 47.5, 12)).toContain('topplus'); expect(url(10.6, 51.8)).toContain('topplus');
    expect(url(6.88, 45.93)).toContain('PLANIGN'); expect(url(-4.85, 43.2)).toContain('MTN'); expect(url(8.3, 61.63)).toContain('kartverket'); expect(url(15.74, 50.7)).toContain('ZTM_WM'); expect(url(-105.6, 40.3)).toContain('USGSTopo'); expect(url(-116.2, 51.41)).toContain('Toporama');
    expect(hasSheet(12.3, 42)).toBe(false); expect(hasSheet(0, 40.5 - 60)).toBe(false); expect(sheetAt(13.7, 47.35, 6)).toBeUndefined();
  });
  it('knows the borders the empty parts belong to', () => { expect(sheetAt(24.0, 65.8, 13)).toBeUndefined(); expect(sheetAt(24.6, 65.8, 13)?.blank).toBe(true); });
  it('asks a neighbour only where the own map ends in white', () => { expect(sheets(...xy(11.0, 47.4, 15)).length).toBeGreaterThan(1); expect(sheets(...xy(13.7, 47.35, 15))).toHaveLength(1); expect(sheets(...xy(11.6, 48.14, 15))).toHaveLength(1); });
  it('names whose map is in view', () => { expect(sheetCredit([13.6, 47.3, 13.8, 47.4], 13)).toBe('<a href="https://www.bev.gv.at">© BEV</a>, CC BY 4.0'); expect(sheetCredit([12, 42, 12.2, 42.2], 13)).toBe(''); });
  it('tells empty land beyond the border from white spots on the map', () => {
    const s = 16, d = new Uint8ClampedArray(s * s * 4).fill(255); const ink = (x: number, y: number) => { const k = (y * s + x) * 4; d[k] = d[k + 1] = d[k + 2] = 40; }; for (let x = 0; x < s; x++) for (let y = 8; y < s; y++) if (!(x > 3 && x < 6 && y > 10 && y < 13)) ink(x, y);
    const o = beyond(d, s); expect(o[0]).toBe(1); expect(o[7 * s + 5]).toBe(1); expect(o[11 * s + 4]).toBe(0); expect(o[9 * s]).toBe(0); expect(o.reduce((a, b) => a + b, 0)).toBe(128); expect(beyond(d, s, () => false).reduce((a, b) => a + b, 0)).toBe(0);
  });
});
