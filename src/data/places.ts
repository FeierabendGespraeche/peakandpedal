import type { Place, PlaceKind } from '../types';
import * as db from '../lib/db';
import { request } from '../lib/net';
import { degrees, walk } from '../lib/geo';

/**
 * Huts, shelters, water, food and transit come from OpenStreetMap.
 * First choice is the weekly feed built by this repository (one download for everybody),
 * then a public Overpass server. Every cell is stored with its age and refreshed by itself.
 */
export const CELL = 0.25;
export const FEED = (import.meta.env?.VITE_FEED_URL ?? '').replace(/\/$/, '');
const OVERPASS = (import.meta.env?.VITE_OVERPASS_URLS ?? 'https://overpass-api.de/api/interpreter,https://overpass.private.coffee/api/interpreter,https://overpass.openstreetmap.fr/api/interpreter').split(',');
export const FRESH = 7 * 864e5;
export type Cell = { x: number; y: number };
export const cellKey = (c: Cell) => `p:${c.x}_${c.y}`;
export const cellAt = (lng: number, lat: number): Cell => ({ x: Math.floor(lng / CELL), y: Math.floor(lat / CELL) });
export const cellBox = (c: Cell): [number, number, number, number] => [c.x * CELL, c.y * CELL, (c.x + 1) * CELL, (c.y + 1) * CELL];
export function cellsIn([w, s, e, n]: [number, number, number, number], max = 6): Cell[] {
  const a = cellAt(w, s), b = cellAt(e, n), out: Cell[] = []; if ((b.x - a.x + 1) * (b.y - a.y + 1) > max) return [];
  for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) out.push({ x, y }); return out;
}
/** Raise this when the query or the sorting below changes: phones then refresh their stored cells once, and keep the old ones until that worked. */
export const RULES = 6;
/** What a bivouac is called where people walk. Many are entered as a plain hut or building, and only the name tells. */
export const BIVOUAC = /(^|[^\p{L}])(\p{L}*biwak(schachtel|hütte|huette)?|\p{L}*winterraum|bivacc(o|hi)|bivouac|bivak(i|je)?|bivouak|vivac|vivak|winterräume|(local|refuge|salle|abri) d['’]hiver|locale invernale|ricovero invernale|refugio (libre|no guardado|invernal)|refugi lliure|(refuge|cabane|abri) (ouverte? )?non gardée?|abri non gardé|zimska soba|zimovnik|útulňa|útulna|autiotupa|varaustupa|päivätupa|avotupa|laavu|raststuga|rastskydd|vindskydd|nødbu|nödbu|gapahuk)(?![\p{L}])/iu;
const BIV = 'biwak|bivacc|bivou|bivak|vivac|winterr|hiver|invernal|libre|lliure|non gard|zimsk|zimovnik|útul|tupa|laavu|raststuga|rastskydd|vindskydd|nødbu|gapahuk';
/** Car parks where a walk starts. Marked as such, or the name tells: ordinary car parks would drown the map. */
export const START_PARKING = /(^|[^\p{L}])(\p{L}*wander\p{L}*|naturpark\p{L}*|\p{L}*(hütte|huette|klamm|joch|sattel|gipfel|alm|alpe)|hik(ing|ers?)|trail(head)?s?|randonn\p{L}*|sentiers?|escursion\p{L}*|sender(o|os|ismo|isme)|turist(ický|ické|ična|ično|parkering)|turparkering|refuge|rifugio|refugio|refugi|malga|koč[ae]|chat[ay]|schronisk\p{L}*)(?![\p{L}])/iu;
const PARKNAMES = 'wander|naturpark|hütte|huette|klamm|joch|sattel|gipfel|alm( |$)|alpe( |$)|hiking|hiker|trail|randonn|sentier|escursion|sender|turist|turpark|refug|rifug|malga|koča|chat[ay]|schronisk';
/** Overpass filters for one area: a box, or a whole country in scripts/pruefe-orte.mjs. */
export const SHELTERS = (b: string) => `nwr["tourism"~"^(alpine_hut|wilderness_hut|lean_to)$"]${b};nwr["amenity"="shelter"]${b};nwr["shelter_type"~"^(basic_hut|lean_to|weather_shelter|rock_shelter)$"]${b};nwr["name"~"${BIV}",i]["building"]${b};`;
export const WATER = (b: string) => `nwr["amenity"~"^(drinking_water|water_point|watering_place)$"]${b};nwr["amenity"="fountain"]["drinking_water"]${b};nwr["amenity"="fountain"]["fountain"~"drink|bottle|nasone|toret|wolf"]${b};nwr["natural"="spring"]${b};nwr["man_made"~"^(water_tap|water_well|drinking_fountain|spring_box)$"]${b};nwr["drinking_water"="yes"]${b};`;
/** Comfort, bike service, sights and signs. Guideposts only with a name: the others tell nothing. */
export const MORE = (b: string) => `nwr["amenity"~"^(toilets|shower|bicycle_repair_station|compressed_air|ranger_station)$"]${b};nwr["amenity"="charging_station"]["bicycle"~"^(yes|designated)$"]${b};nwr["tourism"~"^(camp_site|picnic_site)$"]${b};nwr["leisure"~"^(firepit|bathing_place|swimming_area)$"]${b};nwr["natural"="beach"]["name"]${b};nwr["waterway"="waterfall"]${b};node["natural"="cave_entrance"]["name"]${b};way["highway"="via_ferrata"]["name"]${b};node["tourism"="information"]["information"="guidepost"]["name"]${b};nwr["tourism"="information"]["information"~"^(office|visitor_centre)$"]${b};node["natural"="saddle"]["name"]${b};node["mountain_pass"="yes"]["name"]${b};node["emergency"="access_point"]${b};node["highway"="emergency_access_point"]${b};node["highway"="trailhead"]["name"]${b};node["ford"~"^(yes|stepping_stones)$"]${b};nwr["amenity"="atm"]${b};nwr["amenity"="parking"]["hiking"="yes"]${b};nwr["amenity"="parking"]["name"~"${PARKNAMES}",i]${b};`;
/** The cells a line runs through, with `m` metres on both sides, in the order they are met. */
export function cellsAlong(line: { lng: number; lat: number }[], m: number): Cell[] {
  const out = new Map<string, Cell>(); for (const p of walk(line, 1500)) { const [dx, dy] = degrees(m, p.lat), a = cellAt(p.lng - dx, p.lat - dy), b = cellAt(p.lng + dx, p.lat + dy); for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) out.set(`${x}_${y}`, { x, y }); } return [...out.values()];
}
const inside = (p: Place, [w, s, e, n]: [number, number, number, number]) => p.lng >= w && p.lng < e && p.lat >= s && p.lat < n;
/** Places that belong to a saved route or area. They stay when their cell was never loaded or is gone. */
let kept: Promise<Place[]> | null = null;
export const keptPlaces = (): Promise<Place[]> => kept ??= db.starting('cells', 'r:').then((l) => [...new Map(l.flatMap((c) => c.places ?? []).map((p) => [p.id, p])).values()]).catch(() => { kept = null; return []; });
export async function keep(id: string, places: Place[]): Promise<number> { await db.put('cells', { key: `r:${id}`, t: Date.now(), rules: RULES, places }); kept = null; return new Blob([JSON.stringify(places)]).size; }
export const placesOf = async (id: string): Promise<Place[]> => (await db.get('cells', `r:${id}`))?.places ?? [];
export const forgetKept = () => { kept = null; };
export const query = (c: Cell) => queryBox(cellBox(c));
export function queryBox([w, s, e, n]: [number, number, number, number], timeout = 25): string {
  const b = `(${s},${w},${n},${e})`;
  return `[out:json][timeout:${timeout}];(${SHELTERS(b)}${WATER(b)}nwr["tourism"="viewpoint"]${b};nwr["amenity"~"^(restaurant|cafe|biergarten|pharmacy|hospital)$"]${b};node["natural"="peak"]${b};node["emergency"~"^(phone|defibrillator|mountain_rescue)$"]${b};nwr["shop"~"^(supermarket|convenience|bicycle|farm|bakery)$"]${b};${MORE(b)}node["highway"="bus_stop"]["name"]${b};nwr["railway"~"^(station|halt)$"]${b};nwr["aerialway"="station"]["name"]${b};);out center tags qt;`;
}
const KEEP = ['name:de', 'name:en', 'ele', 'phone', 'contact:phone', 'website', 'contact:website', 'email', 'opening_hours', 'operator', 'capacity', 'beds', 'winter_room', 'capacity:winter_room', 'self_service', 'locked', 'drinking_water', 'fireplace', 'shelter_type', 'access', 'fee', 'reservation', 'seasonal', 'intermittent', 'internet_access', 'cuisine', 'shop', 'amenity', 'tourism', 'natural', 'emergency', 'highway', 'railway', 'aerialway', 'man_made', 'fountain', 'building', 'check_date', 'description', 'wheelchair', 'dog', 'leisure', 'waterway', 'information', 'mountain_pass', 'ref', 'via_ferrata_scale', 'backcountry', 'bicycle', 'service:bicycle:pump', 'addr:street', 'addr:housenumber', 'addr:city', 'wikidata', 'wikipedia', 'wikimedia_commons', 'image', 'ford', 'depth', 'parking', 'maxstay'];
type Tags = Record<string, string>;
/** Roofs that help nobody on a mountain. */
const NO_SHELTER = /^(public_transport|picnic_shelter|changing_rooms|field_shelter|sun_shelter|pergola|parking.*|bicycle.*|bike.*|carport|dug-?out|shopping_cart|trolley.*|smoking|umbrella|parasol|fuel_station|wildlife_hide|animal.*|game_feeding|waste.*|remise|residential|porch|no)$/;
const gone = (t: Tags) => t.ruins === 'yes' || t.disused === 'yes' || t.abandoned === 'yes' || t.demolished === 'yes' || t.building === 'ruins' || t.historic === 'ruins' || t.access === 'private' || t.access === 'no';
/** Open without staff, all year or in winter: also shown when only emergency shelters are switched on. */
export const winterRoom = (t: Tags) => !!(t['capacity:winter_room'] && t['capacity:winter_room'] !== '0') || !!(t.winter_room && t.winter_room !== 'no');
export const isRefuge = (p: Pick<Place, 'kind' | 'tags'>) => p.kind === 'shelter' || (p.kind === 'hut' && (winterRoom(p.tags) || p.tags.self_service === 'yes'));
/** A place to spend a night, not just a roof against rain. */
export const forNight = (p: Pick<Place, 'kind' | 'tags' | 'name'>) => p.kind === 'hut' || (p.kind === 'shelter' && (/^(wilderness_hut|alpine_hut|lean_to)$/.test(p.tags.tourism ?? '') || /^(basic_hut|lean_to)$/.test(p.tags.shelter_type ?? '') || BIVOUAC.test(p.name)));
function waterOf(t: Tags): boolean {
  const dw = t.drinking_water, no = dw === 'no'; if (t.natural === 'spring') return true; if (no) return false;
  if (t.amenity === 'drinking_water' || t.amenity === 'water_point') return true;
  if (t.amenity === 'watering_place') return t.natural !== 'water' || dw === 'yes' || !!t.name; // nameless ponds for cattle are not a water stop
  if (t.amenity === 'fountain') return dw === 'yes' || /drink|bottle|nasone|toret|wolf/.test(t.fountain ?? '');
  if (t.man_made === 'water_tap' || t.man_made === 'drinking_fountain') return true;
  if (t.man_made === 'spring_box') return dw === 'yes';
  if (t.man_made === 'water_well') return dw === 'yes' || (!!t.pump && t.pump !== 'no') || t.emergency === 'drinking_water';
  // anything else marked as drinking water, as long as nobody has to be a guest there
  return dw === 'yes' && !t.shop && !t.office && !t.club && (!t.leisure || t.leisure === 'picnic_table') && (!t.tourism || /^(picnic_site|information|artwork|viewpoint)$/.test(t.tourism)) && (!t.amenity || (/^(toilets|parking|bench|bbq|bicycle_repair_station)$/.test(t.amenity) && t.access !== 'customers'));
}
export function kindOf(t: Tags): PlaceKind | null {
  if (gone(t) && t.natural !== 'peak') return null; const biv = BIVOUAC.test(t.name ?? '');
  if (t.tourism === 'alpine_hut') return biv && !winterRoom(t) ? 'shelter' : 'hut';
  if (t.tourism === 'wilderness_hut' || t.tourism === 'lean_to') return 'shelter';
  if (t.amenity === 'shelter') return NO_SHELTER.test(t.shelter_type ?? '') && !(biv && t.shelter_type === 'picnic_shelter') ? null : 'shelter';
  if (/^(basic_hut|lean_to|weather_shelter|rock_shelter)$/.test(t.shelter_type ?? '') && !t.amenity && !t.leisure && t.historic !== 'archaeological_site') return 'shelter';
  if (biv && t.building && !t.amenity && !t.shop && !t.office && !t.tourism && !t.leisure) return 'shelter';
  if (waterOf(t)) return 'water';
  if (/^(phone|defibrillator|mountain_rescue)$/.test(t.emergency ?? '') || t.amenity === 'pharmacy' || t.amenity === 'hospital') return 'medical';
  if (t.emergency === 'access_point' || t.highway === 'emergency_access_point') return t.ref || t.name ? 'medical' : null;
  if (t.natural === 'peak' || t.natural === 'saddle' || t.mountain_pass === 'yes') return t.name ? 'peak' : null;
  if (t.tourism === 'viewpoint') return 'view';
  if (t.highway === 'bus_stop' || t.railway || t.aerialway) return 'transit';
  if (t.shop === 'bicycle' || t.amenity === 'bicycle_repair_station' || t.amenity === 'compressed_air' || (t.amenity === 'charging_station' && /^(yes|designated)$/.test(t.bicycle ?? ''))) return 'bike';
  if (t.shop || ['restaurant', 'cafe', 'biergarten'].includes(t.amenity)) return 'food';
  if (t.amenity === 'toilets' || t.amenity === 'shower') return 'toilet';
  if (t.tourism === 'camp_site' || t.tourism === 'picnic_site' || t.leisure === 'firepit') return 'camp';
  if (/^(yes|stepping_stones)$/.test(t.ford ?? '')) return 'nature';
  if (t.amenity === 'atm') return 'guide';
  if (t.amenity === 'parking') return !/^(customers|permit|employees|residents|delivery)$/.test(t.access ?? '') && !/^(multi-storey|underground|rooftop|garage_boxes|carports|sheds)$/.test(t.parking ?? '') && (t.hiking === 'yes' || START_PARKING.test(t.name ?? '')) ? 'guide' : null;
  if (t.waterway === 'waterfall' || t.leisure === 'bathing_place' || t.leisure === 'swimming_area' || (t.name && (t.natural === 'cave_entrance' || t.natural === 'beach' || t.highway === 'via_ferrata'))) return 'nature';
  if (t.amenity === 'ranger_station' || /^(office|visitor_centre)$/.test(t.information ?? '') || ((t.information === 'guidepost' || t.highway === 'trailhead') && t.name)) return 'guide';
  return null;
}
/** Water that must be treated: springs, troughs, taps and wells without an explicit "drinking water" tag. */
export const waterState = (p: Place): 'yes' | 'no' | 'unknown' => p.tags.drinking_water === 'no' ? 'no' : p.tags.amenity === 'drinking_water' || p.tags.drinking_water === 'yes' || p.tags.man_made === 'drinking_fountain' || (p.tags.amenity === 'fountain' && !!p.tags.fountain && /drink|bottle|nasone|toret|wolf/.test(p.tags.fountain)) ? 'yes' : 'unknown';
export const phoneOf = (p: Place) => (p.tags.phone ?? p.tags['contact:phone'])?.split(';')[0].trim();
export function webOf(p: Place): string | undefined { const w = (p.tags.website ?? p.tags['contact:website'])?.split(';')[0].trim(); if (!w) return undefined; const u = /^https?:\/\//i.test(w) ? w : `https://${w}`; try { return new URL(u).href; } catch { return undefined; } }
export const osmUrl = (p: Place) => `https://www.openstreetmap.org/${{ n: 'node', w: 'way', r: 'relation' }[p.id[0]]}/${p.id.slice(1)}`;

export function toPlace(e: any): Place | null {
  const t = e.tags ?? {}, kind = kindOf(t), lng = e.lon ?? e.center?.lon, lat = e.lat ?? e.center?.lat; if (!kind || typeof lng !== 'number' || typeof lat !== 'number') return null;
  const tags: Record<string, string> = {}; for (const k of KEEP) if (t[k]) tags[k] = String(t[k]).slice(0, 300);
  const ele = parseFloat(t.ele), p: Place = { id: `${e.type[0]}${e.id}`, kind, lng: +lng.toFixed(6), lat: +lat.toFixed(6), name: t.name ?? (kind === 'medical' && t.ref && !t.amenity ? t.ref : ''), tags }; if (Number.isFinite(ele)) p.ele = Math.round(ele); if (t.check_date) p.checked = t.check_date; return p;
}
/** A via ferrata is drawn in many pieces: one pin per name is enough. */
export function tidy(ps: Place[]): Place[] { const seen: Place[] = []; return ps.filter((p) => { if (p.tags.highway !== 'via_ferrata') return true; if (seen.some((q) => q.name === p.name && Math.abs(q.lat - p.lat) < .015 && Math.abs(q.lng - p.lng) < .02)) return false; seen.push(p); return true; }); }
let queue: Promise<unknown> = Promise.resolve(), blockedUntil = 0;
/** One Overpass request at a time, and a pause after the server says it is busy. */
async function overpass(q: string): Promise<any> {
  const run = async () => { if (Date.now() < blockedUntil) throw new Error('net.busy'); let last: unknown; for (const u of OVERPASS) { try { return await request(u.trim(), { method: 'POST', body: `data=${encodeURIComponent(q)}`, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 40000, tries: 1 }); } catch (e) { last = e; } } blockedUntil = Date.now() + 60e3; throw last; };
  const p = queue.then(run, run); queue = p.catch(() => undefined); return p;
}
export { overpass };

async function fetchCell(c: Cell): Promise<{ places: Place[]; t: number }> {
  if (FEED) try { const r = await request<{ t: number; rules?: number; places: Place[] }>(`${FEED}/places/${c.x}_${c.y}.json`, { tries: 1 }); if (Array.isArray(r.places) && r.rules === RULES) return { places: r.places, t: r.t }; } catch { /* not in the feed: ask Overpass */ }
  const r = await overpass(query(c)); if (!Array.isArray(r?.elements)) throw new Error('net.format'); if (r.remark && !r.elements.length) throw new Error('net.busy');
  return { places: tidy(r.elements.map(toPlace).filter(Boolean) as Place[]), t: Date.now() };
}
/** Older than a week, or stored by an app that knew fewer places. */
export const isOld = (c: { t: number; rules?: number }) => Date.now() - c.t > FRESH || (c.rules ?? 1) < RULES;
const running = new Map<string, Promise<Place[]>>();
/** Stored places at once; fetches when they are missing or older than a week. A failed update keeps the old data. */
export async function placesIn(c: Cell, opts: { force?: boolean; onUpdate?: (p: Place[]) => void } = {}): Promise<{ places: Place[]; t: number; stale: boolean; /** Only what was saved for a route, not all there is. */ part?: boolean }> {
  const k = cellKey(c), have = await db.get('cells', k), old = !have || isOld(have);
  const load = () => { let p = running.get(k); if (!p) { p = fetchCell(c).then(async (r) => { await db.put('cells', { key: k, t: Date.now(), rules: RULES, places: r.places }); return r.places; }).finally(() => running.delete(k)); running.set(k, p); } return p; };
  if (!have || opts.force) { try { const places = await load(); return { places, t: Date.now(), stale: false }; } catch (e) { if (have) return { places: have.places ?? [], t: have.t, stale: true }; const own = (await keptPlaces()).filter((p) => inside(p, cellBox(c))); if (own.length && !opts.force) return { places: own, t: 0, stale: true, part: true }; throw e; } }
  if (old) load().then((p) => opts.onUpdate?.(p)).catch(() => undefined);
  return { places: have.places ?? [], t: have.t, stale: old };
}
/** Places along a route within `m` metres, sorted by the distance walked. Used by planning and navigation. */
export async function storedPlaces(bbox: [number, number, number, number]): Promise<{ places: Place[]; missing: Cell[] }> {
  const cs = cellsIn(bbox, 40), out: Place[] = [], missing: Cell[] = []; for (const c of cs) { const h = await db.get('cells', cellKey(c)); if (h) out.push(...(h.places ?? [])); else { missing.push(c); out.push(...(await keptPlaces()).filter((p) => inside(p, cellBox(c)))); } }
  return { places: out.filter((p) => p.lng >= bbox[0] && p.lng <= bbox[2] && p.lat >= bbox[1] && p.lat <= bbox[3]), missing };
}
/** The same for the squares along a line, so that a long route is not too large a rectangle. */
export async function storedAlong(line: { lng: number; lat: number }[], m: number): Promise<{ places: Place[]; missing: Cell[] }> {
  const out: Place[] = [], missing: Cell[] = []; for (const c of cellsAlong(line, m)) { const h = await db.get('cells', cellKey(c)); if (h) out.push(...(h.places ?? [])); else { missing.push(c); out.push(...(await keptPlaces()).filter((p) => inside(p, cellBox(c)))); } } return { places: out, missing };
}
export async function refreshStored(limit = 12): Promise<number> {
  const old = (await db.all('cells')).filter((c) => c.key.startsWith('p:') && isOld(c)).sort((a, b) => a.t - b.t).slice(0, limit); let n = 0;
  for (const o of old) { const [x, y] = o.key.slice(2).split('_').map(Number); const r = await placesIn({ x, y }, { force: true }).catch(() => null); if (!r || r.stale) break; n++; }
  return n;
}
