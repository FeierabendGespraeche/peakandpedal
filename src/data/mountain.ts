import { GO_BETWEEN, NetError, request } from '../lib/net';
import { kv } from '../lib/db';
import { oslo } from './avalanche';
import { landAt, landsNear } from './land';

/**
 * Mountain forecast of the Spanish weather service AEMET. It may be used and passed on when AEMET is named as the author.
 * The phone finds the area by itself, so only the area and the day leave it. The text stays in Spanish, exactly as written.
 */
export interface Spot { name: string; ele?: number; min: number | null; max: number | null; feelMin: number | null; feelMax: number | null }
export interface Report { start: number; end: number; made: number; say: [string, string][]; zero: string; winds: [number, string][]; spots: Spot[] }
export interface Area { id: string; name: string }
/** West, south, east, north. AEMET draws no exact borders, so its name of the area always stands next to the text. */
const AREAS: [string, string, number, number, number, number][] = [
  ['peu1', 'Picos de Europa', -5.2, 43, -4.5, 43.35], ['nav1', 'Pirineo Navarro', -1.75, 42.65, -.73, 43.15], ['arn1', 'Pirineo Aragonés', -.73, 42.3, .72, 42.95], ['cat1', 'Pirineo Catalán', .72, 42.05, 3.2, 42.9], ['rio1', 'Ibérica Riojana', -3.2, 41.95, -2.2, 42.35],
  ['arn2', 'Ibérica Aragonesa', -1.95, 41.65, -1.6, 41.9], ['arn2', 'Ibérica Aragonesa', -1.2, 40, -.3, 40.75], ['arn2', 'Ibérica Aragonesa', -1.9, 40.3, -1.4, 40.6], ['mad2', 'Sierras de Guadarrama y Somosierra', -4.3, 40.55, -3.4, 41.2], ['gre1', 'Sierra de Gredos', -5.9, 40.1, -4.4, 40.45], ['nev1', 'Sierra Nevada', -3.6, 36.9, -2.6, 37.25],
];
/** From 800 m on, peaks right on the border included. Down in the valley the normal forecast fits better. */
export function areaAt(lng: number, lat: number, ele?: number): Area | null { if ((ele ?? 0) < 800) return null; const a = AREAS.find(([, , w, s, e, n]) => lng >= w && lng < e && lat >= s && lat < n); return a && (landAt(lng, lat) === 'ES' || landsNear(lng, lat, 1.5).includes('ES')) ? { id: a[0], name: a[1] } : null; }
/** The calendar day in Spain, as 20261230. */
export const dayIn = (t: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(t).replace(/-/g, '');
export const noon = (d: string) => Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6), 11);
/** Today and the next three days. In the evening the next day matters more. */
export const days = (now = Date.now()) => [0, 1, 2, 3].map((i) => dayIn(noon(dayIn(now)) + i * 864e5));
export const firstDay = (now = Date.now()) => days(now)[+new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(now) >= 18 ? 1 : 0];
/** `3.100 m` as a number. Undefined when AEMET writes a sentence instead. */
export const metres = (s: string) => { const m = s.match(/^(\d[\d.]*) ?m$/)?.[1].replace(/\./g, ''); return m ? +m : undefined; };
/** Only a report whose own date is the day we asked for. */
export function parseReport(j: any, d: string): Report | null {
  const start = oslo(j?.from), end = oslo(j?.to); if (!Number.isFinite(start) || !Number.isFinite(end) || String(j.from).slice(0, 10).replace(/-/g, '') !== d || !j.say?.length) return null;
  return { start, end, made: oslo(j.made), say: j.say, zero: String(j.free?.isocero ?? ''), winds: ([[1500, j.free?.v1500], [3000, j.free?.v3000]] as [number, string | undefined][]).filter((w): w is [number, string] => !!w[1]), spots: (j.places ?? []).map((p: any) => ({ ...p, ele: metres(String(p.ele ?? '')) })) };
}
type Kept = Record<string, { t: number; r: Report | null }>;
/** Null: AEMET has no report for this day yet. */
export async function reportFor(area: string, d: string): Promise<Report | null> {
  const k = `mt:${area}`, all: Kept = await kv.get<Kept>(k).catch(() => undefined) ?? {}, c = all[d]; if (c && Date.now() - c.t < (c.r ? 60 : 15) * 60e3) return c.r; let r: Report | null;
  try { r = parseReport(await request<any>(`${GO_BETWEEN}/berg/es/${area}/${d}`, { timeout: 15000, tries: 1 }), d); } catch (e) { if (e instanceof NetError && e.status === 404) r = null; else if (c) return c.r; else throw e; }
  const now = await kv.get<Kept>(k).catch(() => undefined) ?? {}, today = dayIn(Date.now()); await kv.set(k, { ...Object.fromEntries(Object.entries(now).filter(([x]) => x >= today)), [d]: { t: Date.now(), r } }).catch(() => undefined); return r;
}
