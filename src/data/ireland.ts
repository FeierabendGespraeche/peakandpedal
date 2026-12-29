import { request } from '../lib/net';
import { landAt } from './land';
import type { Trail } from '../types';

/** The National Trails Register of Ireland: every trail in it was inspected by Sport Ireland. CC BY 4.0, credit "Get Ireland Active - Sport Ireland 2023". */
export const IRISH = 'Get Ireland Active - Sport Ireland 2023';
const URL_ = 'https://services-eu1.arcgis.com/CltcWyRoZmdwaB7T/ArcGIS/rest/services/GetIrelandActiveTrailRoutes/FeatureServer/0/query?', FIELDS = 'OBJECTID,Name,TrailActivity,TrailType,LengthKm,AscentMetres,DogsAllowed,Notes,Website';
type Box = [number, number, number, number];
export function toIrish(p: any): Trail | null {
  const kind = p?.TrailType === 'Mountain Biking Trail' ? 'mtb' : /^Cycling/.test(p?.TrailActivity ?? '') ? 'bicycle' : p?.TrailActivity === 'Walking' ? 'hiking' : null; if (!kind || !p.Name) return null; const km = Number(p.LengthKm), up = parseFloat(p.AscentMetres ?? '');
  return { id: `ie:${p.OBJECTID}`, name: String(p.Name).trim(), kind, network: p.TrailType === 'Long Distance Waymarked Way' ? 'nwn' : 'lwn', ...(km > 0 ? { distance: km * 1000 } : {}), ...(up > 0 ? { up } : {}), source: IRISH, fit: kind === 'hiking' ? ['hike'] : kind === 'mtb' ? ['mtb'] : p.TrailActivity === 'Cycling On Road' ? ['road', 'gravel'] : ['gravel', 'mtb'],
    ...(p.DogsAllowed === 'No' ? { noDogs: true } : {}), ...(String(p.Notes ?? '').trim() ? { note: String(p.Notes).trim() } : {}), ...(/^https:\/\/www\.sportireland\.ie\//.test(p.Website ?? '') ? { web: p.Website } : {}) };
}
const inIreland = ([w, s, e, n]: Box) => [[(w + e) / 2, (s + n) / 2], [w, s], [w, n], [e, s], [e, n]].some(([x, y]) => landAt(x, y) === 'IE');
/** Never fails: without an answer the list simply holds what OpenStreetMap knows. */
export async function irishTrails(b: Box): Promise<Trail[]> {
  if (!inIreland(b)) return []; try { const j = await request<any>(URL_ + new URLSearchParams({ where: '1=1', geometry: b.map((v) => v.toFixed(3)).join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', outFields: FIELDS, returnGeometry: 'false', resultRecordCount: '200', f: 'json' }), { timeout: 12000, tries: 1 }); return (j?.features ?? []).map((f: any) => toIrish(f.attributes)).filter((x: Trail | null): x is Trail => !!x); } catch { return []; }
}
export async function irishLines(id: string): Promise<number[][][]> { const j = await request<any>(URL_ + new URLSearchParams({ objectIds: id.slice(3), outFields: 'OBJECTID', outSR: '4326', maxAllowableOffset: '0.00003', geometryPrecision: '6', f: 'geojson' }), { timeout: 20000, tries: 2 }), g = j?.features?.[0]?.geometry; return g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : []; }

export const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(the|way|walk|walking|trail|loop|looped|route|national|of|and|sli|cycle|greenway)\b/g, ' ').match(/[a-z0-9]{2,}/g)?.join(' ') ?? '';
/** A trail that both know appears once: with the course and the ground from OpenStreetMap and the notes of the register. */
export function join(osm: Trail[], irish: Trail[]): Trail[] {
  const out = osm.slice(), group = (t: Trail) => t.kind === 'bicycle' || t.kind === 'mtb';
  for (const x of irish) { const n = plain(x.name), i = out.findIndex((o) => { if (o.source || group(o) !== group(x)) return false; const m = plain(o.name); if (!n || !m) return false; const near = !o.distance || !x.distance || Math.abs(o.distance - x.distance) < x.distance * .2; return m === n || near && (m.includes(n) || n.includes(m)); }); if (i < 0) out.push(x); else out[i] = { ...out[i], ...(x.note ? { note: x.note } : {}), ...(x.web ? { web: x.web } : {}), ...(x.noDogs ? { noDogs: true } : {}) }; }
  return out;
}
