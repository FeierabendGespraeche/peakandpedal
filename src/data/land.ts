import shapes from './laender.json';
import { lang } from '../lib/i18n';

/** Which country is this? Works without reception. Borders: Natural Earth (public domain), simplified to about 500 m. */
export type Land = keyof typeof shapes;
const DEC = new Map<string, { box: number[]; p: number[] }[]>();
function rings(c: Land) { let r = DEC.get(c); if (!r) { r = (shapes[c] as number[][]).map((d) => { const p = d.slice(), box = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 2) { if (i) { p[i] += p[i - 2]; p[i + 1] += p[i - 1]; } box[0] = Math.min(box[0], p[i]); box[1] = Math.min(box[1], p[i + 1]); box[2] = Math.max(box[2], p[i]); box[3] = Math.max(box[3], p[i + 1]); } return { box, p }; }); DEC.set(c, r); } return r; }
// small countries first: they lie inside or beside the simplified outline of a large one
const ORDER: Land[] = ['LI', 'MC', 'SM', 'AD', 'LU', ...(Object.keys(shapes) as Land[]).filter((c) => !['LI', 'MC', 'SM', 'AD', 'LU'].includes(c))];
export function landAt(lng: number, lat: number): Land | null {
  const x = lng * 1000, y = lat * 1000; for (const c of ORDER) for (const { box, p } of rings(c)) { if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) continue; let inside = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside; if (inside) return c; } return null;
}
/** Neighbours within about `km`: near a border the phone may be in the other country's network. */
export function landsNear(lng: number, lat: number, km = 5): Land[] { const own = landAt(lng, lat), out = new Set<Land>(); for (const f of [.5, 1]) for (let a = 0; a < 12; a++) { const r = km * f / 111.2, c = landAt(lng + Math.cos(a * Math.PI / 6) * r / Math.cos(lat * Math.PI / 180), lat + Math.sin(a * Math.PI / 6) * r); if (c && c !== own) out.add(c); } return [...out]; }
export const landName = (c: Land) => lang() === 'mi' && c === 'NZ' ? 'Aotearoa' : new Intl.DisplayNames([lang(), 'en'], { type: 'region' }).of(c) ?? c;

export interface Line { num: string; dial?: string; key: 'call' | 'mountain' | 'rega' | 'regaAbroad' | 'ambulance' | 'eu' | 'guardia' | 'pghm' }
const L = (key: Line['key'], num: string, dial?: string): Line => ({ key, num, ...(dial ? { dial } : {}) }), EU = L('eu', '112');
/**
 * Emergency numbers, first one first. Checked on 27 December 2026 against the Alpine clubs' and rescue services' own lists:
 * alpenverein.de (AT, DE, CH, LI, FR, IT, SI), topr.pl and krnap.cz (PL, CZ), gov.hr and the ICAR list (HR, ES).
 * On 29 December 2026: sdir.no and helsenorge.no (NO), polisen.se (SE), intermin.fi (FI), borger.dk (DK), scottishmountainrescue.org and Ordnance Survey (GB), coillte.ie and gov.ie (IE).
 * Also 911.gov (US), crtc.gc.ca and bcsara.com (CA), police.govt.nz and mountainsafety.org.nz (NZ).
 * 112 works in every European country here and always stays on their page.
 */
export const NUMBERS: Record<Land, Line[]> = {
  AT: [L('mountain', '140'), EU, L('ambulance', '144')], DE: [EU], CH: [L('rega', '1414'), L('regaAbroad', '+41 333 333 333'), L('ambulance', '144'), EU], LI: [L('mountain', '144'), EU],
  IT: [EU, L('ambulance', '118')], SM: [EU, L('ambulance', '118')], FR: [EU, L('ambulance', '15'), L('pghm', '+33 450 53 16 89')], MC: [EU], AD: [EU], ES: [EU, L('guardia', '062')], PT: [EU], SI: [EU], HR: [EU], CZ: [EU, L('mountain', '1210'), L('ambulance', '155')],
  PL: [L('mountain', '985'), L('mountain', '+48 601 100 300'), EU, L('ambulance', '999')], SK: [L('mountain', '18 300'), EU, L('ambulance', '155')], HU: [EU], BE: [EU], LU: [EU], NL: [EU], BA: [EU], RS: [EU], ME: [EU],
  NO: [EU, L('ambulance', '113')], SE: [EU], FI: [EU], DK: [EU], GB: [L('call', '999'), EU], IE: [EU, L('call', '999')],
  US: [L('call', '911')], CA: [L('call', '911')], NZ: [L('call', '111')]
};
/** Where the police send out the mountain rescue teams and callers have to ask for them. */
export const POLICE_FIRST: Land[] = ['GB', 'IE', 'CA', 'NZ'];
/** The Chamonix number is only useful around Mont Blanc. */
export const numbersAt = (c: Land | null, lng: number, lat: number): Line[] => (c ? NUMBERS[c] : [EU]).filter((l) => l.key !== 'pghm' || (lat > 45.7 && lat < 46.2 && lng > 6.4 && lng < 7.15));

