import { NetError, request } from '../lib/net';
import { lang } from '../lib/i18n';
import { landAt, type Land } from './land';
import { GO_BETWEEN } from './photo';

/**
 * Official weather warnings in their own words. Only services whose licence allows it and that answer the phone directly:
 * USA: National Weather Service (free for any use). Canada: Environment and Climate Change Canada (the text must stay unchanged).
 * Austria: GeoSphere Austria (CC BY 4.0). It warns for settled land only, so the page says that the high mountains are not covered.
 * Norway: MET Norway (CC BY 4.0). It wants apps to ask through a server of their own: ours fetches the list for the whole country, the phone looks up the place itself.
 */
type Color = 'yellow' | 'orange' | 'red';
const COLORS: Color[] = ['yellow', 'orange', 'red'];
export interface Warning { id: string; name: string; /** 1 minor, 2 moderate, 3 severe. */ level: 1 | 2 | 3; /** Only where the service itself warns in colours. */ color?: Color; area: string; text: string; start?: number; end?: number; by: string; url: string }
const clean = (s: unknown) => String(s ?? '').replace(/\r/g, '').replace(/([^\n])\n(?!\n|[*-])/g, '$1 ').replace(/ {2,}/g, ' ').trim(), at = (s: unknown) => { const t = Date.parse(String(s ?? '')); return Number.isFinite(t) ? t : undefined; };
export function parseNws(f: any): Warning | null { const p = f?.properties; if (!p?.event || p.status !== 'Actual' || p.messageType === 'Cancel') return null; return { id: String(p.id), name: p.event, level: p.severity === 'Extreme' || p.severity === 'Severe' ? 3 : p.severity === 'Moderate' || p.severity === 'Unknown' ? 2 : 1, area: clean(p.areaDesc), text: [clean(p.description), clean(p.instruction)].filter(Boolean).join('\n\n'), start: at(p.onset ?? p.effective), end: at(p.ends ?? p.expires), by: p.senderName || 'National Weather Service', url: 'https://www.weather.gov/' }; }
export function parseCanada(f: any, l: 'en' | 'fr' = 'en'): Warning | null { const p = f?.properties; if (!p || p.status_en === 'ended') return null; const c = p.risk_colour_en; return { id: String(f.id), name: String(p[`alert_name_${l}`]), level: c === 'red' || c === 'orange' ? 3 : c === 'yellow' || p.alert_type === 'warning' ? 2 : 1, ...(COLORS.includes(c) ? { color: c } : {}), area: clean(p[`feature_name_${l}`]), text: clean(p[`alert_text_${l}`]), start: at(p.validity_datetime), end: at(p.event_end_datetime ?? p.expiration_datetime), by: l === 'fr' ? 'Environnement et Changement climatique Canada' : 'Environment and Climate Change Canada', url: l === 'fr' ? 'https://meteo.gc.ca/' : 'https://weather.gc.ca/' }; }
/** One entry of GeoSphere's getWarningsForCoords. Times come as seconds; the readable ones are Vienna time without a zone. */
export function parseAustria(w: any, area = ''): Warning | null { const p = w?.properties, n = Number(p?.warnstufeid), end = Number(p?.rawinfo?.end) * 1000, start = Number(p?.rawinfo?.start) * 1000; if (!(n >= 1 && n <= 3) || !p.text || !(end > 0)) return null; return { id: `at${p.warnid}.${p.verlaufid ?? 0}`, name: clean(p.text).split(/ (?:von|from) /)[0], level: n as 1 | 2 | 3, color: COLORS[n - 1], area: clean(area), text: [p.meteotext, p.auswirkungen, p.empfehlungen].map(clean).filter(Boolean).join('\n\n'), ...(start > 0 ? { start } : {}), end, by: 'GeoSphere Austria, CC BY 4.0', url: 'https://warnungen.zamg.at/' }; }
export function parseNorway(f: any): Warning | null { const p = f?.properties, c = String(p?.riskMatrixColor ?? '').toLowerCase() as Color, i = COLORS.indexOf(c); if (!p?.title || i < 0 || p.status !== 'Actual' || p.type === 'Cancel' || p.geographicDomain === 'marine') return null; const [start, end] = f.when?.interval ?? []; return { id: `no${p.id}`, name: String(p.title).split(', ').slice(0, 2).join(', '), level: (i + 1) as 1 | 2 | 3, color: c, area: clean(p.area), text: [p.description, p.consequences, p.instruction].map(clean).filter(Boolean).join('\n\n'), start: at(start), end: at(p.eventEndingTime ?? end), by: 'MET Norway, CC BY 4.0', url: 'https://www.met.no/' }; }
const covers = (g: any, lng: number, lat: number): boolean => (g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []).some((poly: number[][][]) => poly.reduce((hit, ring) => hit !== crosses(ring, lng, lat), false));
function crosses(r: number[][], x: number, y: number) { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit; }

const memo = new Map<string, { t: number; v: any }>(), FRESH = 10 * 60e3;
async function kept<T>(k: string, now: number, get: () => Promise<T>): Promise<T> { const m = memo.get(k); if (m && now - m.t <= FRESH) return m.v; const v = await get(); memo.set(k, { t: now, v }); return v; }
const ask = (url: string) => request<any>(url, { timeout: 15000, tries: 1 });
/** Close to the border the rounded place can lie abroad, where GeoSphere knows no municipality: then the other corners of the same square are tried. */
async function austria(lng: number, lat: number): Promise<Warning[]> {
  const r = (v: number, f: (x: number) => number) => (f(v * 100) / 100).toFixed(2), tried = new Set<string>(); let last: unknown;
  for (const [fx, fy] of [[Math.round, Math.round], [Math.floor, Math.floor], [Math.ceil, Math.floor], [Math.floor, Math.ceil], [Math.ceil, Math.ceil]]) {
    const q = `lon=${r(lng, fx)}&lat=${r(lat, fy)}`; if (tried.has(q)) continue; tried.add(q);
    try { const p = (await ask(`https://warnungen.zamg.at/wsapp/api/getWarningsForCoords?${q}&lang=${lang() === 'de' ? 'de' : 'en'}`))?.properties; if (!Array.isArray(p?.warnings)) throw new NetError('format'); return p.warnings.map((w: any) => parseAustria(w, p.location?.properties?.name)).filter(Boolean); } catch (e) { last = e; if (!(e instanceof NetError && e.status === 404)) throw e; }
  } throw last;
}
const FROM: Partial<Record<Land, (lng: number, lat: number, now: number) => Promise<Warning[]>>> = {
  AT: (x, y, now) => kept(`at${x.toFixed(2)},${y.toFixed(2)},${lang() === 'de'}`, now, () => austria(x, y)),
  NO: async (x, y, now) => { const l = lang() === 'nb' ? 'no' : 'en', all = await kept(`no${l}`, now, async () => { const j = await ask(`${GO_BETWEEN}/warn/no?lang=${l}`); if (!Array.isArray(j?.features)) throw new NetError('format'); return j.features as any[]; }); return all.filter((f) => covers(f.geometry, x, y)).map(parseNorway).filter((w): w is Warning => !!w); },
  US: (x, y, now) => kept(`us${x.toFixed(2)},${y.toFixed(2)}`, now, async () => ((await ask(`https://api.weather.gov/alerts/active?point=${y.toFixed(2)},${x.toFixed(2)}`))?.features ?? []).map(parseNws).filter(Boolean)),
  CA: (x, y, now) => { const l = lang() === 'fr' ? 'fr' : 'en', a = +x.toFixed(2), b = +y.toFixed(2), d = .005; return kept(`ca${a},${b},${l}`, now, async () => ((await ask(`https://api.weather.gc.ca/collections/weather-alerts/items?f=json&limit=20&bbox=${[a - d, b - d, a + d, b + d].map((v) => v.toFixed(3)).join(',')}`))?.features ?? []).map((f: any) => parseCanada(f, l)).filter(Boolean)); }
};
export async function warningsAt(lng: number, lat: number, now = Date.now()): Promise<Warning[]> { const land = landAt(lng, lat), get = land && FROM[land]; return get ? (await get(lng, lat, now)).filter((v) => !v.end || v.end > now).sort((a, b) => b.level - a.level) : []; }
/** Start, finish and the highest point: warning areas are as large as counties. */
export async function warningsOn(pts: { lng: number; lat: number; ele?: number }[]): Promise<Warning[]> { const top = pts.reduce((a, b) => (b.ele ?? 0) > (a.ele ?? 0) ? b : a), out = new Map<string, Warning>(); for (const p of new Set([pts[0], top, pts[pts.length - 1]])) for (const w of await warningsAt(p.lng, p.lat)) { const o = out.get(w.id); out.set(w.id, o && !o.area.includes(w.area) ? { ...o, area: `${o.area}, ${w.area}` } : o ?? w); } return [...out.values()].sort((a, b) => b.level - a.level); }
export const hasWarnings = (lng: number, lat: number) => { const c = landAt(lng, lat); return !!c && !!FROM[c]; };
