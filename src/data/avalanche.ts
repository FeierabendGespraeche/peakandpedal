import { GO_BETWEEN, request } from '../lib/net';
import { kv } from '../lib/db';
import { lang } from '../lib/i18n';
import { landAt } from './land';

/**
 * Avalanche danger from the official bulletins, only where their licence allows it (CC BY 4.0):
 * Switzerland and Liechtenstein: SLF. Tyrol, Carinthia, South Tyrol, Trentino: lawinen.report. Vorarlberg: lawinen-warnung.eu.
 * Norway: varsom.no (NLOD). It asks to leave nothing out by own judgement, so the main message, every problem and all advice appear in its own words.
 * France: Météo-France (Licence Ouverte 2.0) through our own go-between, because the service wants a key. Its own words in French.
 * The app shows an excerpt and always links to the bulletin. Nothing is shown once its time is over.
 */
export interface Problem { type: string; aspects: string[]; from?: string; to?: string; /** The service's own words, where they are shown instead of ours. */ name?: string; text?: string }
export interface Danger { region: string; level: number; sub?: string; /** Different danger above and below this height. */ split?: { at: string; low: number; high: number }; problems: Problem[]; start: number; end: number; by: string; url: string; /** Licence, CC BY 4.0 if missing. */ lic?: string; say?: string; advice?: string[]; /** Parts of the route lie where the app has no bulletin. */ partial?: boolean }
const LEVEL: Record<string, number> = { low: 1, moderate: 2, considerable: 3, high: 4, very_high: 5 }, SUB: Record<string, string> = { minus: '−', neutral: '=', plus: '+' };
type Ring = number[]; interface Area { ids: string[]; /** The name of each warning region. */ names?: Record<string, string>; rings?: Ring[]; d: Danger } interface Stored { t: number; areas: Area[] }
/** Rings hold thousandths of a degree, each point as the step from the one before. */
export function inRing(r: Ring, lng: number, lat: number): boolean { const x = lng * 1e3, y = lat * 1e3; let px = r[0], py = r[1], hit = false; const sx = px, sy = py; for (let i = 2; i <= r.length; i += 2) { const nx = i < r.length ? px + r[i] : sx, ny = i < r.length ? py + r[i + 1] : sy; if (py > y !== ny > y && x < (nx - px) * (y - py) / (ny - py) + px) hit = !hit; px = nx; py = ny; } return hit; }
const pack = (c: number[][]): Ring => { const o: Ring = []; let px = 0, py = 0; for (const [a, b] of c) { const x = Math.round(a * 1e3), y = Math.round(b * 1e3); if (o.length && x === px && y === py) continue; o.push(o.length ? x - px : x, o.length ? y - py : y); px = x; py = y; } return o; };

/** One bulletin in the European CAAML 6 format. Null without a danger level. */
export function parseBulletin(b: any, by: string, url: string): Danger | null {
  const rs: { l: number; sub?: string; low?: string; up?: string }[] = (b?.dangerRatings ?? []).map((r: any) => ({ l: LEVEL[r.mainValue] ?? 0, sub: SUB[r.customData?.CH?.subdivision], low: r.elevation?.lowerBound, up: r.elevation?.upperBound })).filter((r: any) => r.l > 0), start = Date.parse(b?.validTime?.startTime), end = Date.parse(b?.validTime?.endTime); if (!rs.length || !Number.isFinite(end)) return null;
  const top = rs.reduce((x, y) => y.l > x.l ? y : x), max = (f: (r: typeof rs[number]) => boolean) => Math.max(0, ...rs.filter(f).map((r) => r.l)), at = rs.find((r) => r.low ?? r.up), h = at?.low ?? at?.up, high = max((r) => !r.up), low = max((r) => !r.low);
  return { region: b.regions?.[0]?.name ?? '', level: top.l, sub: top.sub, ...(h && high && low && high !== low ? { split: { at: h, low, high } } : {}), problems: (b.avalancheProblems ?? []).slice(0, 4).map((p: any) => ({ type: String(p.problemType), aspects: p.aspects ?? [], from: p.elevation?.lowerBound, to: p.elevation?.upperBound })), start, end, by, url };
}
const L = (): string => ['de', 'fr', 'it', 'en'].includes(lang()) ? lang() : 'en';
const memo = new Map<string, Stored>();
/** For tests. */
export const forget = () => memo.clear();
async function source(key: string, load: () => Promise<Area[]>): Promise<Area[]> {
  const m = memo.get(key); if (m && Date.now() - m.t < 45 * 60e3) return m.areas; const k = `av:${key}`, c = await kv.get<Stored>(k).catch(() => undefined); if (c && Date.now() - c.t < 45 * 60e3) { memo.set(key, c); return c.areas; }
  try { const areas = await load(); memo.set(key, { t: Date.now(), areas }); await kv.set(k, { t: Date.now(), areas }).catch(() => undefined); return areas; } catch (e) { if (c) return c.areas; throw e; }
}
const swiss = () => source(`ch:${L()}`, async () => {
  const j = await request<any>(`https://aws.slf.ch/api/bulletin/caaml/${L()}/geojson`, { timeout: 25000, tries: 1 }), out: Area[] = [];
  for (const f of j?.features ?? []) { const d = parseBulletin(f.properties, 'SLF', `https://www.slf.ch/${L()}/`), g = f.geometry; if (d && g) out.push({ ids: [], rings: (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((p: any) => pack(p[0])), d }); } return out;
});
const BY: [RegExp, string][] = [[/^AT-07/, 'Lawinenwarndienst des Landes Tirol'], [/^AT-02/, 'Lawinenwarndienst Kärnten, Amt der Kärntner Landesregierung'], [/^IT-32-BZ/, 'Lawinenwarndienst der Autonomen Provinz Bozen'], [/^IT-32-TN/, 'Lawinenwarndienst der Autonomen Provinz Trient'], [/^AT-08/, 'Lawinenwarndienst Vorarlberg']];
const caaml = (key: string, url: string, page: string) => source(key, async () => { const j = await request<any>(url, { timeout: 15000, tries: 1 }), out: Area[] = []; for (const b of j?.bulletins ?? []) { const d = parseBulletin(b, '', page); if (d) out.push({ ids: (b.regions ?? []).map((r: any) => String(r.regionID)), names: Object.fromEntries((b.regions ?? []).map((r: any) => [String(r.regionID), String(r.name ?? '')])), d }); } return out; });
/** Norway, France and Spain give local time without a zone, the same in all three. */
export const oslo = (s: string) => { const t = Date.parse(`${s}Z`); if (!Number.isFinite(t)) return NaN; const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Oslo', hour: '2-digit', hourCycle: 'h23' }).format(t), d = (h - new Date(t).getUTCHours() + 24) % 24; return t - d * 36e5; };
const SIDES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], tidy = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim();
/** One warning of the Norwegian service. Null when the area is not assessed (level 0). */
export function parseVarsom(w: any, url: string): Danger | null {
  const level = +w?.DangerLevel, end = oslo(w?.ValidTo), extra = tidy(w?.EmergencyWarning); if (!(level > 0) || !Number.isFinite(end)) return null;
  return { region: tidy(w.RegionName), level, problems: (w.AvalancheProblems ?? []).map((p: any) => { const a = String(p.ExposedHeight1 ?? ''), b = String(p.ExposedHeight2 ?? ''), f = p.ExposedHeightFill; return { type: 'varsom', name: tidy(p.AvalancheProblemTypeName), text: tidy(p.TriggerSenitivityPropagationDestuctiveSizeText), aspects: SIDES.filter((_, i) => p.ValidExpositions?.[i] === '1'), ...(f === 1 || f === 3 ? { from: a } : f === 4 ? { from: b } : {}), ...(f === 2 ? { to: a } : f === 3 ? { to: b } : f === 4 ? { to: a } : {}) }; }),
    say: [/^(not given|ikke gitt)?$/i.test(extra) ? '' : extra, tidy(w.MainText)].filter(Boolean).join(' '), advice: (w.AvalancheAdvices ?? []).map((x: any) => tidy(x.Text)).filter(Boolean), start: oslo(w.ValidFrom), end, by: 'Varsler fra Snøskredvarslingen i Norge og www.varsom.no', url, lic: 'NLOD' };
}
/** By coordinates, rounded to about a kilometre. */
const norway = (lng: number, lat: number, now: number) => { const no = lang() === 'nb', p = `${lat.toFixed(2)}/${lng.toFixed(2)}`, d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Oslo' }).format(now), page = no ? 'https://www.varsom.no/snoskred/varsling/' : 'https://www.varsom.no/en/avalanches/avalanche-warnings/'; return source(`no:${no ? 1 : 2}:${p}:${d}`, async () => { const j = await request<any>(`https://api01.nve.no/hydrology/forecast/avalanche/v6.3.2/api/AvalancheWarningByCoordinates/Detail/${p}/${no ? 1 : 2}/${d}/${d}`, { timeout: 15000, tries: 1 }), x = parseVarsom(j?.[0], page); return x ? [{ ids: [], d: x }] : []; }); };
/** A French bulletin as the go-between hands it on. Two dangers can differ by height or by side of the mountain; the latter only stands in the text. */
export function parseFrance(b: any): Danger | null {
  const level = +b?.max || Math.max(+b?.low || 0, +b?.high || 0), end = oslo(b?.to), start = oslo(b?.from), h = String(b?.height ?? ''), split = b?.low && b?.high && b.low !== b.high && /^</.test(b.lowAt ?? '') && /^\d+$/.test(h); if (!(level >= 1 && level <= 5) || !Number.isFinite(end) || !Number.isFinite(start)) return null;
  const words = [tidy(b.skiers), tidy(b.natural)].filter(Boolean), aspects = b.aspects ?? [];
  return { region: tidy(b.massif), level, ...(split ? { split: { at: h, low: b.low, high: b.high } } : {}), problems: words.map((name: string, i: number) => ({ type: 'france', name, aspects: i ? [] : aspects })), say: [tidy(b.notice), tidy(b.say), ...(b.changes ?? []).map(tidy), tidy(b.slope)].filter(Boolean).join(' '), advice: b.next?.length ? [`J+1 : ${b.next.map(tidy).join('. ').replace(/\.\. /g, '. ')}`] : [], start, end, by: 'Météo-France', url: 'https://meteofrance.com/meteo-montagne', lic: 'Licence Ouverte 2.0' };
}
let massifs: Promise<Record<string, { n: string; r: Ring[] }>> | null = null;
/** The phone finds the massif by itself, so only its number leaves it. */
async function france(lng: number, lat: number, now: number): Promise<Danger | null> {
  const all = await (massifs ??= import('./lawine-fr.json').then((m) => m.default as any)), hit = (x: number, y: number) => Object.keys(all).find((k) => all[k].r.some((r: Ring) => inRing(r, x, y))), ids = [...new Set([[0, 0], [.004, 0], [-.004, 0], [0, .003], [0, -.003]].map(([x, y]) => hit(lng + x, lat + y)).filter((k): k is string => !!k))]; if (!ids.length) return null;
  // right at the border between two massifs the higher danger counts
  const ds = (await Promise.all(ids.map((k) => source(`fr:${k}`, async () => { const d = parseFrance(await request<any>(`${GO_BETWEEN}/lawine/fr/${k}`, { timeout: 15000, tries: 1 })); return d ? [{ ids: [k], d: { ...d, region: all[k].n } }] : []; })))).flat().filter((a) => valid(a.d, now)); return ds.reduce<Danger | null>((x, y) => !x || y.d.level > x.level ? y.d : x, null);
}
let regions: Promise<Record<string, Ring[]>> | null = null;
const loadRegions = () => regions ??= import('./lawinenregionen.json').then((m) => m.default as Record<string, Ring[]>);
const valid = (d: Danger, t: number) => t < d.end && t > d.start - 12 * 36e5;
/** High enough for avalanches? In the north the slopes start close to the sea. Scotland and the Swedish fells only, the rest of both countries has no bulletin. */
/** Where these countries have bulletins: the west of North America and Mount Washington. */
const snowy = (c: string | null, lng: number, lat: number) => c === 'US' ? lng < -104.5 || lng > -71.9 && lng < -70.9 && lat > 43.9 && lat < 44.7 : c === 'CA' ? lng < -113.5 : c === 'GB' ? lat >= 55.9 : c === 'SE' ? lat >= 61 : !['IE', 'DK', 'FI'].includes(c ?? '');
/** The southern winter lies in the middle of the year. */
const winter = (c: string | null, now: number) => { const m = new Date(now).getMonth(); return c === 'NZ' ? m >= 5 && m <= 10 : m >= 10 || m <= 4; };
export function steep(lng: number, lat: number, ele?: number): boolean { const c = landAt(lng, lat); if (!snowy(c, lng, lat)) return false; return (ele ?? 0) >= (c === 'NO' || c === 'SE' || c === 'GB' ? 300 : 900); }
export type Answer = Danger | 'link' | null;
/** `link`: there is a bulletin for this country, but the app may not show it. Then a link to the official page is all it offers. */
export async function dangerAt(lng: number, lat: number, now = Date.now()): Promise<Answer> { try { return await find(lng, lat, now); } catch { return winter(landAt(lng, lat), now) ? 'link' : null; } }
async function find(lng: number, lat: number, now: number): Promise<Answer> {
  const land = landAt(lng, lat), season = winter(land, now);
  if (land === 'CH' || land === 'LI') { const a = (await swiss()).find((x) => valid(x.d, now) && x.rings!.some((r) => inRing(r, lng, lat))); return a?.d ?? null; }
  if (land === 'FR') return await france(lng, lat, now) ?? (season && snowy(land, lng, lat) ? 'link' : null);
  if (land === 'NO') return (await norway(lng, lat, now)).find((x) => valid(x.d, now))?.d ?? (season ? 'link' : null);
  if (land === 'AT' || land === 'IT') {
    const all = await loadRegions(), hit = (x: number, y: number) => Object.keys(all).find((k) => all[k].some((r) => inRing(r, x, y))), id = hit(lng, lat);
    if (id) { const v = id.startsWith('AT-08'), l = L(), list = await (v ? caaml(`v:${l}`, `https://static.lawinen-warnung.eu/bulletins/latest/AT-08_${l === 'en' ? 'en' : 'de'}_CAAMLv6.json`, 'https://lawinen.at/') : caaml(`e:${l}`, `https://static.avalanche.report/bulletins/latest/EUREGIO_${l}_CAAMLv6.json`, ({ de: 'https://lawinen.report/', it: 'https://valanghe.report/' } as Record<string, string>)[l] ?? 'https://avalanche.report/')), near = [id, ...[[.004, 0], [-.004, 0], [0, .003], [0, -.003]].map(([x, y]) => hit(lng + x, lat + y))].filter((k, n, ks): k is string => !!k && ks.indexOf(k) === n), of = (k: string) => list.find((x) => valid(x.d, now) && x.ids.some((i) => i === k || k.startsWith(`${i}-`) || i.startsWith(`${k}-`)));
      // The outlines are simplified to some 250 m. Right at a border the higher danger of both sides counts.
      const own = of(id), a = own && near.map(of).reduce<Area>((x, y) => y && y.d.level > x.d.level ? y : x, own); return a && own ? { ...a.d, region: own.names?.[id] ?? own.names?.[own.ids.find((i) => id.startsWith(`${i}-`) || i.startsWith(`${id}-`)) ?? ''] ?? '', by: BY.find(([r]) => r.test(id))![1] } : season ? 'link' : null; }
  }
  return season && snowy(land, lng, lat) && ['AT', 'DE', 'IT', 'FR', 'SI', 'SK', 'PL', 'CZ', 'ES', 'AD', 'SE', 'GB', 'US', 'CA', 'NZ'].includes(land ?? '') ? 'link' : null;
}
export const officialPage = (lng: number, lat: number) => ({ AT: 'https://lawinen.at/', CH: 'https://www.slf.ch/', LI: 'https://www.slf.ch/', NO: 'https://www.varsom.no/', SE: 'https://www.lavinprognoser.se/', GB: 'https://www.sais.gov.uk/', US: 'https://avalanche.org/', CA: 'https://avalanche.ca/', NZ: 'https://www.avalanche.net.nz/', FR: 'https://meteofrance.com/meteo-montagne' } as Record<string, string>)[landAt(lng, lat) ?? ''] ?? 'https://www.avalanches.org/';
/** The highest danger on a route. Points every kilometre are enough, warning regions are large. */
export async function dangerOn(pts: { lng: number; lat: number; ele?: number }[]): Promise<Answer> {
  const n = Math.min(landAt(pts[0].lng, pts[0].lat) === 'NO' ? 5 : 24, Math.max(1, Math.round(pts.length / 40))), xs = Array.from({ length: n + 1 }, (_, i) => pts[Math.round((pts.length - 1) * i / n)]).filter(Boolean); let best: Answer = null, gap = false;
  for (const p of xs) { const d = await dangerAt(p.lng, p.lat); if (d && d !== 'link' && (!best || best === 'link' || d.level > best.level)) best = d; else if (d === 'link') { gap = true; best ??= d; } } return best && best !== 'link' && gap ? { ...best, partial: true } : best;
}
