import type { Place } from '../types';
import { request } from '../lib/net';
import { dist } from '../lib/geo';
import { landAt } from './land';

/** New Zealand's Department of Conservation knows its huts and campsites best: facilities, booking and a page with current alerts. CC BY 3.0 NZ. */
export interface Doc { name: string; facilities: string; bookable?: boolean; url: string }
const S = 'https://services1.arcgis.com/3JjYDyG3oajxU6HO/ArcGIS/rest/services', word = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]{3,}/g)?.filter((w) => !['hut', 'huts', 'shelter', 'biv', 'bivvy', 'campsite', 'camp', 'the'].includes(w)) ?? [];
/** The nearest entry that is really meant: the same name within 600 m, or anything within 80 m. */
export function choose(p: { lng: number; lat: number; name?: string }, fs: any[]): Doc | null {
  const w = word(p.name ?? ''), hit = fs.map((f) => ({ f, d: dist(p, { lng: f.geometry?.coordinates?.[0], lat: f.geometry?.coordinates?.[1] }) })).filter(({ f, d }) => d < 80 || d < 600 && word(f.properties?.name ?? '').some((x) => w.includes(x))).sort((a, b) => a.d - b.d)[0]; if (!hit) return null;
  const q = hit.f.properties; return { name: q.name, facilities: String(q.facilities ?? '').replace(/<[^>]*>/g, ''), bookable: q.bookable === 'Yes' ? true : q.bookable === 'No' ? false : undefined, url: /^https:\/\/www\.doc\.govt\.nz\//.test(q.staticLink ?? '') ? q.staticLink : 'https://www.doc.govt.nz/' };
}
export async function docOf(p: Place): Promise<Doc | null> {
  if (!['hut', 'shelter', 'camp'].includes(p.kind) || landAt(p.lng, p.lat) !== 'NZ') return null; const layer = p.kind === 'camp' ? 'DOC_Campsites' : 'DOC_Huts';
  const j = await request<any>(`${S}/${layer}/FeatureServer/0/query?where=1%3D1&geometry=${p.lng.toFixed(4)},${p.lat.toFixed(4)}&geometryType=esriGeometryPoint&inSR=4326&distance=600&units=esriSRUnit_Meter&outFields=name,facilities,bookable,staticLink&f=geojson`, { timeout: 12000, tries: 1 }); return choose(p, j?.features ?? []);
}
