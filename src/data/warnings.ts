import { NetError, request } from '../lib/net';
import { lang } from '../lib/i18n';
import { landAt, type Land } from './land';
import { GO_BETWEEN } from './photo';

/**
 * Official weather warnings in their own words. Only services whose licence allows it and that answer the phone directly:
 * USA: National Weather Service (free for any use). Canada: Environment and Climate Change Canada (the text must stay unchanged).
 * Austria: GeoSphere Austria (CC BY 4.0). It warns for settled land only, so the page says that the high mountains are not covered.
 * Germany: Deutscher Wetterdienst (GeoNutzV: free, the source must be named), German only, each municipality on its own.
 * Most other countries of Europe: MeteoAlarm (like CC BY 4.0; time of issue, a link and a note about delays must be shown), through our server like Norway.
 * Norway: MET Norway (CC BY 4.0). It wants apps to ask through a server of their own: ours fetches the list for the whole country, the phone looks up the place itself.
 */
type Color = 'yellow' | 'orange' | 'red' | 'violet';
const COLORS: Color[] = ['yellow', 'orange', 'red'];
export interface Warning { id: string; name: string; /** 1 minor, 2 moderate, 3 severe, 4 extreme. */ level: 1 | 2 | 3 | 4; /** Only where the service itself warns in colours. */ color?: Color; area: string; text: string; start?: number; end?: number; /** Time of issue. */ sent?: number; by: string; url: string; /** Came through MeteoAlarm, which wants a note about delays. */ relay?: true }
const clean = (s: unknown) => String(s ?? '').replace(/\r/g, '').replace(/([^\n])\n(?!\n|[*-])/g, '$1 ').replace(/ {2,}/g, ' ').trim(), at = (s: unknown) => { const t = Date.parse(String(s ?? '')); return Number.isFinite(t) ? t : undefined; };
export function parseNws(f: any): Warning | null { const p = f?.properties; if (!p?.event || p.status !== 'Actual' || p.messageType === 'Cancel') return null; return { id: String(p.id), name: p.event, level: p.severity === 'Extreme' || p.severity === 'Severe' ? 3 : p.severity === 'Moderate' || p.severity === 'Unknown' ? 2 : 1, area: clean(p.areaDesc), text: [clean(p.description), clean(p.instruction)].filter(Boolean).join('\n\n'), start: at(p.onset ?? p.effective), end: at(p.ends ?? p.expires), by: p.senderName || 'National Weather Service', url: 'https://www.weather.gov/' }; }
export function parseCanada(f: any, l: 'en' | 'fr' = 'en'): Warning | null { const p = f?.properties; if (!p || p.status_en === 'ended') return null; const c = p.risk_colour_en; return { id: String(f.id), name: String(p[`alert_name_${l}`]), level: c === 'red' || c === 'orange' ? 3 : c === 'yellow' || p.alert_type === 'warning' ? 2 : 1, ...(COLORS.includes(c) ? { color: c } : {}), area: clean(p[`feature_name_${l}`]), text: clean(p[`alert_text_${l}`]), start: at(p.validity_datetime), end: at(p.event_end_datetime ?? p.expiration_datetime), by: l === 'fr' ? 'Environnement et Changement climatique Canada' : 'Environment and Climate Change Canada', url: l === 'fr' ? 'https://meteo.gc.ca/' : 'https://weather.gc.ca/' }; }
/** One entry of GeoSphere's getWarningsForCoords. Times come as seconds; the readable ones are Vienna time without a zone. */
export function parseAustria(w: any, area = ''): Warning | null { const p = w?.properties, n = Number(p?.warnstufeid), end = Number(p?.rawinfo?.end) * 1000, start = Number(p?.rawinfo?.start) * 1000; if (!(n >= 1 && n <= 3) || !p.text || !(end > 0)) return null; return { id: `at${p.warnid}.${p.verlaufid ?? 0}`, name: clean(p.text).split(/ (?:von|from) /)[0], level: n as 1 | 2 | 3, color: COLORS[n - 1], area: clean(area), text: [p.meteotext, p.auswirkungen, p.empfehlungen].map(clean).filter(Boolean).join('\n\n'), ...(start > 0 ? { start } : {}), end, by: 'GeoSphere Austria, CC BY 4.0', url: 'https://warnungen.zamg.at/' }; }
export function parseNorway(f: any): Warning | null { const p = f?.properties, c = String(p?.riskMatrixColor ?? '').toLowerCase() as Color, i = COLORS.indexOf(c); if (!p?.title || i < 0 || p.status !== 'Actual' || p.type === 'Cancel' || p.geographicDomain === 'marine') return null; const [start, end] = f.when?.interval ?? []; return { id: `no${p.id}`, name: String(p.title).split(', ').slice(0, 2).join(', '), level: (i + 1) as 1 | 2 | 3, color: c, area: clean(p.area), text: [p.description, p.consequences, p.instruction].map(clean).filter(Boolean).join('\n\n'), start: at(start), end: at(p.eventEndingTime ?? end), by: 'MET Norway, CC BY 4.0', url: 'https://www.met.no/' }; }
const DWD: Record<string, [1 | 2 | 3 | 4, Color]> = { Minor: [1, 'yellow'], Moderate: [2, 'orange'], Severe: [3, 'red'], Extreme: [4, 'violet'] };
export function parseGermany(f: any): Warning | null { const p = f?.properties, d = DWD[p?.SEVERITY]; if (!d || !p.HEADLINE || p.STATUS !== 'Actual' || p.MSGTYPE === 'Cancel') return null; return { id: `de${p.IDENTIFIER}`, name: clean(p.HEADLINE), level: d[0], color: d[1], area: clean(p.NAME ?? p.AREADESC), text: [p.DESCRIPTION, p.INSTRUCTION].map(clean).filter(Boolean).join('\n\n'), start: at(p.ONSET), end: at(p.EXPIRES), sent: at(p.SENT), by: 'Deutscher Wetterdienst', url: 'https://www.dwd.de/warnungen' }; }
export function parseEurope(w: any): Warning | null { const i = Math.min(w?.level, 4) - 2; if (!(i >= 0) || !w.name) return null; return { id: `ma${w.id}`, name: clean(w.name), level: (i + 1) as 1 | 2 | 3, color: COLORS[i], area: [...new Set((w.areas ?? []).map((a: any) => clean(a.name)))].join(', '), text: (w.text ?? []).map(clean).filter(Boolean).join('\n\n'), start: at(w.start), end: at(w.end), sent: at(w.sent), by: `${clean(w.by)}, EUMETNET – MeteoAlarm`, url: 'https://meteoalarm.org/en/live/', relay: true }; }
/** Outlines of the regions, loaded per country. They are rough, so a place within some 2 km of a border belongs to both sides. Sources: scripts/warnregionen.py. */
type Regions = Map<string, number[][][]>; const FILES = import.meta.glob<{ r: Record<string, number[][]>; a: Record<string, string> }>('./warn/*.json', { import: 'default' }), LOADED = new Map<string, Regions>();
async function regions(land: string): Promise<Regions> {
  const known = LOADED.get(land); if (known) return known; const f = await FILES[`./warn/${land}.json`]?.(), out: Regions = new Map();
  if (f) { for (const [c, v] of Object.entries(f.r)) out.set(c, v.map((d) => { let a = 0, b = 0; const o: number[][] = []; for (let i = 0; i < d.length; i += 2) o.push([(a += d[i]) / 1000, (b += d[i + 1]) / 1000]); return o; })); for (const [k, c] of Object.entries(f.a)) out.set(k, out.get(c)!); }
  LOADED.set(land, out); return out;
}
function inRegion(r: number[][][], x: number, y: number) { for (let k = -1; k < 8; k++) { const a = k * Math.PI / 4, d = k < 0 ? 0 : 1; if (r.some((o) => crosses(o, x + d * .026 * Math.cos(a), y + d * .018 * Math.sin(a)))) return true; } return false; }
/** Areas come as codes of regions or as "lat,lng lat,lng …". One that has neither is shown rather than lost. */
const within = (a: any, x: number, y: number, g: Regions) => { const s: string[] = a.shapes ?? [], c: string[] = a.codes ?? []; return !s.length && !c.length || s.some((o) => crosses(o.trim().split(/\s+/).map((q) => q.split(',').map(Number).reverse()), x, y)) || c.some((v) => inRegion(g.get(v) ?? [], x, y)); };
const covers = (g: any, lng: number, lat: number): boolean => (g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []).some((poly: number[][][]) => poly.reduce((hit, ring) => hit !== crosses(ring, lng, lat), false));
function crosses(r: number[][], x: number, y: number) { let hit = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) hit = !hit; return hit; }

const memo = new Map<string, { t: number; v: any }>(), FRESH = 4 * 60e3;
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
const SQUARE = .005; // half of what the rounding to about one kilometre can miss, so the true place always lies inside
async function germany(x: number, y: number): Promise<Warning[]> {
  const a = +x.toFixed(2), b = +y.toFixed(2), c = [[-1, -1], [-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, j]) => `${(b + i * SQUARE).toFixed(3)} ${(a + j * SQUARE).toFixed(3)}`).join(','), j = await ask(`https://maps.dwd.de/geoserver/dwd/ows?${new URLSearchParams({ service: 'WFS', version: '2.0.0', request: 'GetFeature', outputFormat: 'application/json', typeName: 'dwd:Warnungen_Gemeinden', count: '60', propertyName: 'NAME,IDENTIFIER,SENT,STATUS,MSGTYPE,SEVERITY,ONSET,EXPIRES,HEADLINE,DESCRIPTION,INSTRUCTION', CQL_FILTER: `INTERSECTS(THE_GEOM,POLYGON((${c})))` })}`);
  if (!Array.isArray(j?.features)) throw new NetError('format'); return merge(j.features.map(parseGermany).filter((w: Warning | null): w is Warning => !!w));
}
/** One warning often holds for several municipalities: it is shown once, with all their names. */
function merge(all: Warning[]) { const out = new Map<string, Warning>(); for (const w of all) { const o = out.get(w.id); out.set(w.id, o && !o.area.split(', ').includes(w.area) ? { ...o, area: `${o.area}, ${w.area}` } : o ?? w); } return [...out.values()].sort((a, b) => b.level - a.level); }
const europe = (land: string) => async (x: number, y: number, now: number) => { const l = lang(), g = await regions(land), all = await kept(`${land}${l}`, now, async () => { const j = await ask(`${GO_BETWEEN}/warn/${land}?lang=${l}`); if (!Array.isArray(j?.warnings)) throw new NetError('format'); return j.warnings as any[]; }); return all.map((w) => ({ ...w, areas: (w.areas ?? []).filter((a: any) => within(a, x, y, g)) })).filter((w) => w.areas.length).map(parseEurope).filter((w): w is Warning => !!w); };
const FROM: Partial<Record<Land, (lng: number, lat: number, now: number) => Promise<Warning[]>>> = {
  AT: (x, y, now) => kept(`at${x.toFixed(2)},${y.toFixed(2)},${lang() === 'de'}`, now, () => austria(x, y)),
  DE: (x, y, now) => kept(`de${x.toFixed(2)},${y.toFixed(2)}`, now, () => germany(x, y)),
  LI: europe('ch'), ...Object.fromEntries((['AD', 'BA', 'BE', 'CH', 'CZ', 'DK', 'ES', 'FI', 'FR', 'GB', 'HR', 'HU', 'IE', 'IT', 'LU', 'ME', 'PL', 'PT', 'RS', 'SE', 'SI', 'SK'] as Land[]).map((c) => [c, europe(c.toLowerCase())])),
  NO: async (x, y, now) => { const l = lang() === 'nb' ? 'no' : 'en', all = await kept(`no${l}`, now, async () => { const j = await ask(`${GO_BETWEEN}/warn/no?lang=${l}`); if (!Array.isArray(j?.features)) throw new NetError('format'); return j.features as any[]; }); return all.filter((f) => covers(f.geometry, x, y)).map(parseNorway).filter((w): w is Warning => !!w); },
  US: (x, y, now) => kept(`us${x.toFixed(2)},${y.toFixed(2)}`, now, async () => ((await ask(`https://api.weather.gov/alerts/active?point=${y.toFixed(2)},${x.toFixed(2)}`))?.features ?? []).map(parseNws).filter(Boolean)),
  CA: (x, y, now) => { const l = lang() === 'fr' ? 'fr' : 'en', a = +x.toFixed(2), b = +y.toFixed(2), d = .005; return kept(`ca${a},${b},${l}`, now, async () => ((await ask(`https://api.weather.gc.ca/collections/weather-alerts/items?f=json&limit=20&bbox=${[a - d, b - d, a + d, b + d].map((v) => v.toFixed(3)).join(',')}`))?.features ?? []).map((f: any) => parseCanada(f, l)).filter(Boolean)); }
};
export async function warningsAt(lng: number, lat: number, now = Date.now()): Promise<Warning[]> { const land = landAt(lng, lat), get = land && FROM[land]; return get ? (await get(lng, lat, now)).filter((v) => !v.end || v.end > now).sort((a, b) => b.level - a.level) : []; }
/** Start, finish and the highest point: warning areas are as large as counties. A route can cross a border, so one silent service must not hide the other's warnings. */
export async function warningsOn(pts: { lng: number; lat: number; ele?: number }[]): Promise<{ w: Warning[]; failed: boolean }> { const top = pts.reduce((a, b) => (b.ele ?? 0) > (a.ele ?? 0) ? b : a), all: Warning[] = []; let failed = false; for (const p of new Set([pts[0], top, pts[pts.length - 1]])) try { all.push(...await warningsAt(p.lng, p.lat)); } catch { failed = true; } return { w: merge(all), failed }; }
