import { request } from '../lib/net';
import { landAt } from './land';
import { irishLines, irishTrails } from './ireland';
import type { Trail } from '../types';

/** Trails of public bodies that OpenStreetMap does not have. The Irish ones come live, the others from small files on our website that are built once a week (`scripts/build-wege.mjs`). */
export const MAKERS: Record<string, { name: string; url: string }> = {
  ie: { name: 'Sport Ireland', url: 'https://www.sportireland.ie/outdoors' }, se: { name: 'Naturvårdsverket', url: 'https://www.naturvardsverket.se' }, sco: { name: 'Spatial Hub Scotland', url: 'https://data.spatialhub.scot/dataset/core_paths-is' }, pne: { name: 'Parc national des Écrins', url: 'https://www.ecrins-parcnational.fr' }
};
export const makerOf = (x: Trail) => MAKERS[x.id.split(':')[0]] ?? (x.web ? MAKERS.ie : undefined);
type Box = [number, number, number, number]; interface Row { id: string; name: string; kind: Trail['kind']; len: number; up?: number; mark?: string; note?: string; box: Box; line: string[] }
const BASE = 'https://feierabendgespraeche.github.io/peakandpedal/wege', cells = new Map<string, Promise<Row[]>>(), courses = new Map<string, string[]>();
/** Reads the short form of a line: differences in steps of a hundred-thousandth of a degree. */
export function unpack(s: string): number[][] { const out: number[][] = []; let i = 0, x = 0, y = 0; const next = () => { let v = 0, k = 0, b: number; do { b = s.charCodeAt(i++) - 63; v |= (b & 31) << k; k += 5; } while (b >= 32); return v & 1 ? ~(v >> 1) : v >> 1; }; while (i < s.length) { y += next(); x += next(); out.push([x / 1e5, y / 1e5]); } return out; }
const covered = ([w, s, e, n]: Box) => (w < 6.7 && e > 5.8 && s < 45.2 && n > 44.4) || [[(w + e) / 2, (s + n) / 2], [w, s], [w, n], [e, s], [e, n]].some(([x, y]) => landAt(x, y) === 'SE' || y > 54.6 && landAt(x, y) === 'GB');
const cell = (k: string) => { let c = cells.get(k); if (!c) { c = request<Row[]>(`${BASE}/${k}.json`, { timeout: 12000, tries: 1 }).then((r) => Array.isArray(r) ? r : []); c.catch((e) => { if (e?.status !== 404) cells.delete(k); }); cells.set(k, c); if (cells.size > 24) cells.delete(cells.keys().next().value!); } return c.catch(() => []); };
async function filed(b: Box): Promise<Trail[]> {
  if (!covered(b) || b[2] - b[0] > 4 || b[3] - b[1] > 3) return []; const ks: string[] = []; for (let x = Math.floor(b[0]); x <= Math.floor(b[2]); x++) for (let y = Math.floor(b[1]); y <= Math.floor(b[3]); y++) ks.push(`${x}_${y}`);
  const seen = new Map<string, Row>(); for (const r of (await Promise.all(ks.map(cell))).flat()) if (r.box[0] <= b[2] && r.box[2] >= b[0] && r.box[1] <= b[3] && r.box[3] >= b[1]) seen.set(r.id, r);
  return [...seen.values()].map((r) => { courses.set(r.id, r.line); return { id: r.id, name: r.name, kind: r.kind, network: 'lwn', distance: r.len, ...(r.up ? { up: r.up } : {}), source: MAKERS[r.id.split(':')[0]]?.name, fit: r.kind === 'hiking' ? ['hike'] : r.kind === 'mtb' ? ['mtb'] : ['gravel', 'mtb'], ...(r.mark || r.note ? { note: [r.mark, r.note].filter(Boolean).join(' · ') } : {}) }; });
}
/** Never fails: without an answer the list simply holds what OpenStreetMap knows. */
export const officialTrails = async (b: Box): Promise<Trail[]> => (await Promise.all([irishTrails(b), filed(b)])).flat();
export const officialLines = async (id: string): Promise<number[][][]> => id.startsWith('ie:') ? irishLines(id) : (courses.get(id) ?? []).map(unpack);
