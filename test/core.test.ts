import { beforeEach, describe, expect, it } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import * as db from '../src/lib/db';
import { climb, cumulative, dist, duration, findRests, pointAt, simplify, snap, tourStats, trimEnds, turn } from '../src/lib/geo';
import { fileName, guessSport, parseFile, writeGpx } from '../src/lib/formats';
import { clean, CODES, DEFAULTS, settings } from '../src/lib/settings';
import { coordinates, distance, height, speed, span, temperature, utm } from '../src/lib/units';
import { makeBackup, readBackup } from '../src/lib/backup';
import { locked, seal, unseal } from '../src/lib/seal';
import { fill, html } from '../src/lib/legal';
import { merge, reversed, split, sums as groundSums } from '../src/lib/surface';
import { limitsFor, runs, zone } from '../src/lib/slope';
import { locale, t } from '../src/lib/i18n';
import { landName } from '../src/data/land';
import who from '../rechtliches.json';
import { de } from '../src/i18n/de';
import type { Tour, TrackPoint } from '../src/types';

const buf = (s: string | Uint8Array) => { const u = typeof s === 'string' ? strToU8(s) : s; return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer; };
/** North from the Riesachfall car park, 10 m apart, one point every ten seconds. */
const walk = (n: number, o: Partial<TrackPoint> = {}, t0 = Date.UTC(2026, 8, 19, 7)): TrackPoint[] => Array.from({ length: n }, (_, i) => ({ lng: 13.78, lat: 47.3 + i * 10 / 111195, ele: 1000 + i, t: t0 + i * 10e3, ...o }));
beforeEach(async () => { settings.value = { ...DEFAULTS, lang: 'de' }; await db.clear('routes', 'tours', 'photos', 'blobs', 'messages', 'areas', 'tiles', 'cells', 'live', 'kv'); });

describe('geometry', () => {
  it('measures distance', () => { expect(dist({ lng: 13.78, lat: 47.3 }, { lng: 13.78, lat: 47.31 })).toBeCloseTo(1112, 0); });
  it('turns the short way round', () => { expect(turn(350, 10)).toBe(20); expect(turn(10, 350)).toBe(-20); });
  it('ignores small height noise', () => { expect(climb(Array.from({ length: 100 }, (_, i) => ({ lng: 13, lat: 47, ele: 1000 + (i % 2) * 3 }))).up).toBe(0); expect(climb(walk(101)).up).toBeGreaterThanOrEqual(90); });
  it('does not count a paused gap as distance', () => { const p = walk(20); p.push({ ...p[19], lat: 47.4, gap: true }); expect(cumulative(p).at(-1)).toBeCloseTo(190, 0); });
  it('finds the nearest place on a line', () => { const p = walk(50), s = snap(p, cumulative(p), { lng: 13.781, lat: p[20].lat })!; expect(s.along).toBeCloseTo(200, 0); expect(s.distance).toBeGreaterThan(70); });
  it('interpolates', () => { const p = walk(3); expect(pointAt(p, cumulative(p), 15).ele).toBeCloseTo(1001.5, 1); });
  it('simplifies without losing the ends', () => { const p = walk(500), s = simplify(p, 2); expect(s.length).toBeLessThan(5); expect(s[0]).toEqual(p[0]); expect(s.at(-1)).toEqual(p.at(-1)); });
  it('recognises a break and a night', () => { const a = walk(30), t = a[29].t!, stay = [10, 20].map((m) => ({ ...a[29], t: t + m * 60e3 })), b = walk(30, {}, t + 40 * 60e3).map((p) => ({ ...p, lat: p.lat + .01 })); expect(findRests([...a, ...stay, ...b]).map((r) => r.kind)).toEqual(['rest']); expect(findRests([...a, { ...a[29], t: t + 9 * 3600e3 }])[0].kind).toBe('night'); });
  it('sums up a tour', () => { const s = tourStats(walk(361, { h: 120 }), { weight: 80, sport: 'hike' }); expect(s.distance).toBeCloseTo(3600, -1); expect(s.moving).toBe(3600); expect(s.hrAvg).toBe(120); expect(s.kcal).toBeGreaterThan(200); });
  it('walks at a plausible pace', () => { const h = duration(21100, 1620, 1620, 'hike') / 3600; expect(h).toBeGreaterThan(8); expect(h).toBeLessThan(12); });
  it('trims both ends', () => { const p = walk(301), t = trimEnds(p, 500), c = cumulative(t); expect(dist(t[0], p[0])).toBeGreaterThan(495); expect(dist(t.at(-1)!, p.at(-1)!)).toBeGreaterThan(495); expect(c.at(-1)).toBeCloseTo(2000, -1); });
});
describe('files', () => {
  it('writes and reads GPX without loss', async () => { const p = walk(10, { h: 111 }); p[5].gap = true; const r = await parseFile('x.gpx', buf(writeGpx({ name: 'Höh & <Tief>', points: p, sport: 'hike', heart: true, via: [{ lng: 13.7, lat: 47.3, name: 'Hütte' }] }))); expect(r.name).toBe('Höh & <Tief>'); expect(r.points).toHaveLength(10); expect(r.points[5].gap).toBe(true); expect(r.points[3]).toMatchObject({ ele: 1003, h: 111, t: p[3].t }); expect(r.via[0].name).toBe('Hütte'); expect(r.sport).toBe('hike'); expect(r.timed).toBe(true); });
  it('keeps times and heart rate out when asked', () => { const x = writeGpx({ name: 'a', points: walk(3, { h: 99 }), times: false }); expect(x).not.toContain('<time>'); expect(x).not.toContain('hr>'); });
  it('reads a route-only GPX', async () => { expect((await parseFile('r', buf('<gpx><rte><name>R</name><rtept lat="47" lon="13"/><rtept lat="47.1" lon="13"/></rte></gpx>'))).points).toHaveLength(2); });
  it('reads KML and KMZ', async () => { const k = '<kml><Document><name>K</name><Placemark><LineString><coordinates>13,47,900 13.1,47.1,950</coordinates></LineString></Placemark></Document></kml>'; expect((await parseFile('a.kml', buf(k))).points[1]).toMatchObject({ lng: 13.1, ele: 950 }); expect((await parseFile('a.kmz', buf(zipSync({ 'doc.kml': strToU8(k) })))).points).toHaveLength(2); });
  it('reads TCX', async () => { const tp = (i: number) => `<Trackpoint><Time>2026-09-19T07:0${i}:00Z</Time><Position><LatitudeDegrees>47.${i}</LatitudeDegrees><LongitudeDegrees>13</LongitudeDegrees></Position><AltitudeMeters>90${i}</AltitudeMeters><HeartRateBpm><Value>12${i}</Value></HeartRateBpm></Trackpoint>`; const r = await parseFile('a.tcx', buf(`<TrainingCenterDatabase><Activities><Activity Sport="Biking"><Lap><Track>${tp(1)}${tp(2)}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`)); expect(r.points[0]).toMatchObject({ lat: 47.1, ele: 901, h: 121 }); expect(guessSport('Biking')).toBeTruthy(); });
  it('says what is wrong', async () => { await expect(parseFile('a.pdf', buf('%PDF-1.7'))).rejects.toThrow('file.unknown'); await expect(parseFile('a.gpx', buf('<gpx></gpx>'))).rejects.toThrow('file.empty'); });
  it('makes safe file names', () => { expect(fileName('Große Tour: Süd/Nord?')).toBe('Grosse-Tour-SudNord'); expect(fileName('???')).toBe('tour'); });
});
describe('settings and units', () => {
  it('repairs damaged settings', () => { const c = clean({ dist: 'parsec', offDist: 9999, weight: 'x', contacts: [{ phone: 1 }, { phone: '+43 1' }], center: [1] }); expect(c.dist).toBe(DEFAULTS.dist); expect(c.offDist).toBe(200); expect(c.weight).toBe(75); expect(c.contacts).toEqual([{ name: '', phone: '+43 1' }]); expect(c.center).toEqual(DEFAULTS.center); });
  it('converts', () => { const us = { ...DEFAULTS, dist: 'mi', high: 'ft', temp: 'f', mass: 'lb' } as const; expect(distance(16093, us)[1]).toBe('mi'); expect(height(1000, us)[0].replace(/\D/g, '')).toBe('3281'); expect(temperature(0, us)).toEqual(['32', '°F']); expect(speed(1.25, { ...DEFAULTS, dist: 'km', speed: 'pace' })[0]).toBe('13:20'); expect(span(5400)).toBe('1\u00a0h 30\u00a0min'); });
  it('writes coordinates for the rescue service', () => { expect(coordinates(47.28655, 13.7796, 'dm')).toEqual(["47° 17,193' N", "13° 46,776' E"]); expect(coordinates(47.28655, 13.7796, 'dd').join(' ')).toMatch(/47[.,]28655/); const u = JSON.stringify(utm(47.28655, 13.7796)); expect(u).toContain('33'); });
});
describe('ground and slope', () => {
  const p = walk(101), parts: [number, string][] = [[300, 'paved'], [305, 'paved'], [700, 'gravel'], [1000, 'path']];
  it('cuts a line where the ground changes', () => { const x = split(p, merge(parts)); expect(x.map((y) => y.s)).toEqual(['paved', 'gravel', 'path']); for (let i = 1; i < 3; i++) expect(x[i].points[0].lat).toBeCloseTo(x[i - 1].points.at(-1)!.lat, 9); const len = x.map((y) => cumulative(y.points).at(-1)!); expect(len[0]).toBeCloseTo(305, 0); expect(len[1]).toBeCloseTo(395, 0); expect(split(p)).toEqual([{ s: '', points: p }]); });
  it('keeps the shares when turned round', () => { const m = merge(parts), r = reversed(m); expect(r).toEqual([[300, 'path'], [695, 'gravel'], [1000, 'paved']]); expect(groundSums(r)).toEqual(groundSums(m)); });
  it('sorts slopes into zones, up and down', () => { const f = limitsFor('hike'), b = limitsFor('road'); expect([0, 2.9, 3, 12, 25, 40].map((x) => zone(x, f))).toEqual([0, 0, 1, 2, 3, 4]); expect([-1, -5, -15, -25, -60].map((x) => zone(x, f))).toEqual([0, -1, -2, -3, -4]); expect(zone(9, b)).toBe(3); expect(runs([1, 1, 2, 1, 1, -1, -1])).toEqual([[0, 5, 1], [5, 7, -1]]); });
});
describe('languages', () => {
  const all = import.meta.glob('../src/i18n/*.ts', { eager: true }) as Record<string, Record<string, Record<string, string>>>, ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const l of CODES) it(`${l} has every text with the same placeholders`, () => { const x = all[`../src/i18n/${l}.ts`][l]; expect(Object.keys(x)).toEqual(Object.keys(de)); for (const k of Object.keys(de) as (keyof typeof de)[]) { expect(ph(x[k]), k).toEqual(ph(de[k])); expect(x[k].trim().length, k).toBeGreaterThan(0); expect(x[k], k).not.toMatch(/ {2}|\|/); } });
  it('knows every key the code uses', () => { const src = import.meta.glob('../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>; for (const [f, s] of Object.entries(src)) for (const m of s.matchAll(/\bt\('([\w.]+)'/g)) expect(m[1] in de, `${f}: ${m[1]}`).toBe(true); });
  it('switches at once and speaks the right language', () => { const old = settings.value; for (const l of CODES) { settings.value = { ...old, lang: l }; expect(t('tab.more')).toBe(all[`../src/i18n/${l}.ts`][l]['tab.more']); expect(locale().startsWith(l)).toBe(true); expect(landName('AT').length).toBeGreaterThan(3); } expect(new Set(CODES.map((l) => { settings.value = { ...old, lang: l }; return landName('DE'); })).size).toBeGreaterThan(9); settings.value = old; expect(clean({ lang: 'xx' }).lang).toBe('auto'); expect(clean({ lang: 'tr' }).lang).toBe('tr'); });
});
describe('legal texts', () => {
  const raw = import.meta.glob('../docs/recht/**/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>, SRC = { privacy: 'datenschutz', terms: 'nutzungsbedingungen', imprint: 'impressum', help: 'hilfe' }, EN = { privacy: 'privacy', terms: 'terms', imprint: 'imprint', help: 'support' };
  const doc = (l: string, d: keyof typeof SRC) => raw[`../docs/recht/${l === 'de' ? SRC[d] : l === 'en' ? EN[d] : `${l}/${d}`}.md`];
  for (const l of CODES) it(`${l} is complete`, () => { const old = settings.value; settings.value = { ...old, lang: l };
    for (const d of Object.keys(SRC) as (keyof typeof SRC)[]) { const x = doc(l, d); expect(x, d).toBeTruthy(); expect(x.match(/^## /gm)?.length, d).toBe(doc('de', d).match(/^## /gm)?.length); for (const m of x.matchAll(/\{\{t:([\w.]+)\}\}/g)) expect(m[1] in de, m[1]).toBe(true); expect(fill(x, l, t), d).not.toMatch(/\{\{|@@|undefined/); if (d !== 'terms') expect(x).toContain('{{EMAIL}}'); }
    for (const x of ['OpenFreeMap', 'Mapterhorn', 'basemap.at', 'swisstopo', 'IGN France', 'IGN España', 'EOX', 'Overpass', 'BRouter', 'Open-Meteo', 'Photon', 'Strava', 'Health Connect', 'iCloud', 'dsb.gv.at']) expect(doc(l, 'privacy')).toContain(x); settings.value = old; });
  it('leave out an empty street and link the e-mail address only', () => { const x = fill('A {{NAME}}, {{STRASSE}}, {{ORT}}.\n\n{{NAME}}  \n{{STRASSE}}  \n{{ORT}}, {{LAND}}  \n{{EMAIL}}', 'de'); if (!who.strasse) { expect(x).toContain(`A ${who.name}, ${who.ort}.`); expect(x.split('\n').filter((l) => !l.trim())).toHaveLength(1); } expect(html('Wien, Österreich  \na.b@c.at')).toBe('<p>Wien, Österreich<br><a href="mailto:a.b@c.at">a.b@c.at</a></p>'); });
  it('never inject HTML', () => { expect(html('# A <b>\n\n- x & y')).toBe('<h1>A &lt;b></h1>\n<ul><li>x &amp; y</li></ul>'); });
});
describe('backup', () => {
  const tour = (id: string): Tour => ({ id, name: 'Runde', sport: 'hike', points: walk(20), start: walk(1)[0].t!, end: walk(20)[19].t!, stats: tourStats(walk(20)), rests: [], source: 'recorded', photoIds: ['p1'] });
  it('restores everything on another phone and never twice', async () => {
    await db.put('tours', tour('a')); await db.put('routes', { id: 'r', name: 'R', sport: 'run', points: walk(5), via: [], origin: 'planned', created: 1, updated: 2 }); await db.put('photos', { id: 'p1', tourId: 'a', t: 1 }); await db.put('blobs', { id: 'p1', blob: new Blob([new Uint8Array([1, 2, 3])]) }); settings.value = { ...settings.value, dist: 'mi', stravaId: 'geheim' };
    // fake-indexeddb cannot clone jsdom blobs, so the picture is checked in the browser tests
    const pw = 'Drei Hütten im Nebel', b = await (await makeBackup(pw, { photos: false })).arrayBuffer(), plain = await unseal(b, pw), files = unzipSync(new Uint8Array(plain)); expect(Object.keys(files).some((f) => /^touren\/2026-09-19-Runde\.gpx$/.test(f))).toBe(true); expect(strFromU8(files['data.json'])).not.toContain('geheim');
    await db.clear('tours', 'routes', 'photos', 'blobs'); settings.value = { ...DEFAULTS }; expect(await readBackup(b, pw)).toEqual({ tours: 1, routes: 1, photos: 0 }); expect((await db.get('tours', 'a'))!.points).toHaveLength(20); expect(settings.value.dist).toBe('mi'); expect(await readBackup(b, pw)).toEqual({ tours: 0, routes: 0, photos: 0 });
    await db.clear('tours', 'routes'); expect(await readBackup(plain)).toEqual({ tours: 1, routes: 1, photos: 0 }); // plain zips from earlier versions
  });
  it('is unreadable without the password', async () => {
    const pw = 'Drei Hütten im Nebel', raw = new TextEncoder().encode('data.json touren/Runde.gpx 47.123'), a = await (await seal(raw, pw)).arrayBuffer(), b = await (await seal(raw, pw)).arrayBuffer(), text = new TextDecoder('latin1').decode(a);
    expect(locked(a)).toBe(true); expect(text).not.toMatch(/PK\x03\x04|data\.json|Runde|47\.123/); expect(new Uint8Array(a)).not.toEqual(new Uint8Array(b));
    expect(new TextDecoder().decode(await unseal(a, 'Drei Hu\u0308tten im Nebel'))).toContain('Runde'); for (const no of ['', 'drei Hütten im Nebel', pw + ' ']) await expect(unseal(a, no)).rejects.toThrow('backup.wrong');
    for (const i of [15, 30, 45, a.byteLength - 1]) { const x = new Uint8Array(a.slice(0)); x[i] ^= 1; await expect(unseal(x.buffer, pw)).rejects.toThrow('backup.wrong'); }
    const v = new Uint8Array(a.slice(0)); v[8] = 2; await expect(unseal(v.buffer, pw)).rejects.toThrow('backup.newer'); await expect(unseal(a.slice(0, 30), pw)).rejects.toThrow('backup.broken'); await expect(seal(raw, 'kurz')).rejects.toThrow('backup.short');
  });
  it('opens with the documented format, independent of the app', async () => {
    const { pbkdf2Sync, createDecipheriv } = await import('node:crypto'), b = Buffer.from(await (await seal(new TextEncoder().encode('Gipfel'), 'Gipfelbuch 2026')).arrayBuffer()), key = pbkdf2Sync('Gipfelbuch 2026', b.subarray(13, 29), b.readUInt32BE(9), 32, 'sha256'), d = createDecipheriv('aes-256-gcm', key, b.subarray(29, 41)); d.setAAD(b.subarray(0, 41)); d.setAuthTag(b.subarray(-16));
    expect(b.readUInt32BE(9)).toBe(600000); expect(Buffer.concat([d.update(b.subarray(41, -16)), d.final()]).toString()).toBe('Gipfel');
  });
  it('refuses foreign and newer files', async () => { await expect(readBackup(buf('nope'))).rejects.toThrow('backup.broken'); await expect(readBackup(buf(zipSync({ 'data.json': strToU8('{"app":"peakandpedal","version":9,"tours":[],"routes":[]}') })))).rejects.toThrow('backup.newer'); });
  it('keeps recorded points through a crash', async () => { for (const p of walk(5)) await db.appendLive(p); expect(await db.live()).toEqual(walk(5)); });
});
