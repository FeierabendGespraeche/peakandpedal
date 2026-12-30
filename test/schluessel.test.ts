import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { bulletin } from '../server/bilder/worker.js';
import { dangerAt, forget, parseFrance } from '../src/data/avalanche';
import { aerialUrls } from '../src/map/aerial';
import { sheetAt } from '../src/map/official';
const xml = (risk: string, extra = '') => `<?xml version="1.0"?><BULLETINS_NEIGE_AVALANCHE TYPEBULLETIN="BRA" ID="3" MASSIF="Mont-Blanc" DATEBULLETIN="2026-12-29T16:00:00" DATEECHEANCE="2026-12-30T18:00:00" DATEVALIDITE="2026-12-30T18:00:00"><CARTOUCHERISQUE><RISQUE ${risk}/><PENTE NE="true" E="true" SE="false" S="false" SW="false" W="false" NW="true" N="true" COMMENTAIRE=""/><ACCIDENTEL><![CDATA[Nouvelles plaques  à vent.]]></ACCIDENTEL><NATUREL><![CDATA[Quelques départs.]]></NATUREL><RisqueJ2><![CDATA[Indice de risque marqué]]></RisqueJ2><CommentaireRisqueJ2><![CDATA[En augmentation.]]></CommentaireRisqueJ2>${extra || '<AVIS/>'}</CARTOUCHERISQUE></BULLETINS_NEIGE_AVALANCHE>`;
const HIGH = 'RISQUE1="1" EVOLURISQUE1="" LOC1="&lt;2300" ALTITUDE="2300" RISQUE2="3" EVOLURISQUE2="" LOC2="&gt;2300" RISQUEMAXI="3" COMMENTAIRE="Au-dessus de 2300m."', KEYS = { METEOFRANCE_KEY: ' geheim-mf\n', MML_KEY: 'geheim-fi', DATAFORDELER_KEY: 'geheim+dk' };
const ask = (path: string, env: object = KEYS) => worker.fetch(new Request(`https://x.example${path}`, { headers: { 'CF-Connecting-IP': '203.0.113.9', 'User-Agent': 'Pixel 11' } }), env as any);
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); forget(); });
describe('services with a key', () => {
  it('fetches tiles of Finland and Denmark only, and says nothing about the phone', async () => {
    const seen: [string, any][] = []; vi.spyOn(globalThis, 'fetch').mockImplementation(async (u: any, o: any) => { seen.push([String(u), o]); return new Response('x', { headers: { 'Content-Type': 'image/png' } }); });
    const r = await ask('/karte/fi/14/9421/4037'); expect(r.status).toBe(200); expect(r.headers.get('Access-Control-Allow-Origin')).toBe('*'); expect(seen[0][0]).toContain('/maastokartta/default/WGS84_Pseudo-Mercator/14/4037/9421.png?api-key=geheim-fi'); expect(JSON.stringify(seen[0][1].headers)).not.toMatch(/Pixel|203\.0/);
    expect((await ask('/luft/dk/14/8632/5042')).status).toBe(200); expect(seen[1][0]).toContain('apikey=geheim%2Bdk'); expect((await ask('/karte/fi/14/8700/5700')).status).toBe(404); expect((await ask('/karte/dk/3/4/2')).status).toBe(400); expect((await ask('/karte/se/14/8700/5700')).status).not.toBe(200); expect(seen).toHaveLength(2);
    expect((await ask('/karte/fi/14/9421/4037', {})).status).toBe(503);
  });
  it('never hands on what a service answers when something is wrong', async () => { vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('Invalid api-key=geheim-fi', { status: 401 })); const r = await ask('/karte/fi/14/9421/4037'); expect(r.status).toBe(502); expect(await r.text()).toBe(''); });
  it('reads a French bulletin', async () => {
    let head: any; vi.spyOn(globalThis, 'fetch').mockImplementation(async (_: any, o: any) => { head = o.headers; return new Response(xml(HIGH)); }); const b = await (await ask('/lawine/fr/3')).json() as any; expect(head.apikey).toBe('geheim-mf'); expect(b).toMatchObject({ massif: 'Mont-Blanc', max: 3, low: 1, high: 3, lowAt: '<2300', aspects: ['N', 'NE', 'E', 'NW'], skiers: 'Nouvelles plaques à vent.' });
    const d = parseFrance(b)!; expect(d).toMatchObject({ level: 3, split: { at: '2300', low: 1, high: 3 }, say: 'Au-dessus de 2300m.', lic: 'Licence Ouverte 2.0' }); expect(new Date(d.end).toISOString()).toBe('2026-12-30T17:00:00.000Z'); expect(d.problems.map((p) => p.name)).toEqual(['Nouvelles plaques à vent.', 'Quelques départs.']); expect(d.advice![0]).toContain('En augmentation.');
  });
  it('shows a difference between two sides of the mountain only in words', () => { const b = bulletin(xml('RISQUE1="2" LOC1="E" ALTITUDE="" RISQUE2="3" LOC2="O" RISQUEMAXI="3" COMMENTAIRE="Est limité, ouest marqué."', '<AVIS>fort risque</AVIS>')), d = parseFrance(b)!; expect(d.split).toBeUndefined(); expect(d.level).toBe(3); expect(d.say).toBe('fort risque Est limité, ouest marqué.'); expect(parseFrance(bulletin(xml('RISQUE1="" RISQUEMAXI=""')))).toBeNull(); });
  it('sends the number of the massif, no coordinates', async () => {
    const seen: string[] = [], b = bulletin(xml(HIGH)); vi.stubGlobal('fetch', vi.fn(async (u: any) => { seen.push(String(u)); return new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } }); })); const d = await dangerAt(6.87, 45.88, Date.parse('2026-12-30T08:00:00Z')); expect(d).toMatchObject({ level: 3, region: 'Mont-Blanc', by: 'Météo-France' }); expect(seen).toHaveLength(1); expect(seen[0]).toMatch(/\/lawine\/fr\/3$/); expect(await dangerAt(6.87, 45.88, Date.parse('2026-12-31T08:00:00Z'))).toBe('link');
  });
  it('takes the pictures of both countries from the go-between', () => { expect(sheetAt(27, 68, 14)!.url('14', '9421', '4037')).toMatch(/workers\.dev\/karte\/fi\/14\/9421\/4037$/); expect(sheetAt(9.67, 56.11, 14)!.url('14', '1', '2')).toContain('/karte/dk/'); expect(aerialUrls('14', '9421', '4037')[0]).toContain('/luft/fi/'); });
});
