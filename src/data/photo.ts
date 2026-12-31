import { GO_BETWEEN, request } from '../lib/net';
export { GO_BETWEEN };
import { kv } from '../lib/db';
import { native } from '../lib/device';
import { bearing, dist } from '../lib/geo';
import { webOf } from './places';
import type { Place, PlaceKind } from '../types';

/**
 * One picture of a place. Only asked for when somebody opens the place or saves it with a route and photos, never for the map.
 * 1. what the OpenStreetMap entry names itself: file, Wikidata, Wikipedia, category  2. a Commons picture taken right there that speaks of it
 * 3. the preview picture of the place's own website, as messengers show it  4. a street photo from Panoramax that looks at the place
 * 5. the same from Mapillary (Meta), only when all others have nothing, and only through our own go-between
 */
export type Source = 'commons' | 'near' | 'wide' | 'web' | 'street' | 'mapillary';
/** `view` and `away` belong to street photos: direction inside a 360° picture (0 to 1) and metres to the place. */
export interface Photo { url: string; by: string; lic: string; page: string; src: Source; view?: number; away?: number; /** Taken on the summit or viewpoint itself. */ here?: boolean }
const COMMONS = 'https://commons.wikimedia.org/w/api.php', INFO = 'prop=imageinfo&iiprop=url|extmetadata|mime|size&iiextmetadatafilter=Artist|LicenseShortName|Restrictions';
const api = (base: string, q: string) => request<any>(`${base}?format=json&formatversion=2&origin=*&${encodeURI(q).replace(/%25/g, '%')}`, { timeout: 9000, tries: 1 });
const enc = encodeURIComponent;
/** "File:Name.jpg" from a tag that holds a file name or an address at Commons. Other websites are left alone. */
export function fileOf(v?: string): string | undefined {
  if (!v) return undefined; const m = v.split(';')[0].trim().match(/^(?:https?:\/\/(?:commons\.wikimedia\.org\/wiki\/|\w+\.wikipedia\.org\/wiki\/))?((?:File|Datei|Fichier|Archivo|Ficheiro|Immagine|Plik|Soubor|Slika|Fájl|Dosya|Bestand):[^?#]+)$/i), u = v.match(/^https?:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?\w\/\w\w\/([^/?#]+)/);
  try { if (u) return `File:${decodeURIComponent(u[1])}`; return m ? `File:${decodeURIComponent(m[1]).replace(/^[^:]+:/, '').replaceAll('_', ' ')}` : undefined; } catch { return undefined; }
}
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').replace(/ł/g, 'l').toLowerCase();
const COMMON = /^(hutte|haus|huette|berghaus|schutzhutte|alpenvereins\w*|refuge|refugio|refugi|rifugio|bivacco|bivouac|biwak\w*|bivak\w*|capanna|cabane|cabana|koca|dom|dum|chata|chatka|schronisko|monte|mont|mount|monti|pico|punta|pointe|spitze|cima|piz|berg|kogel|horn|vrh|quelle|brunnen|brunnl\w*|fontana|fontaine|fuente|fonte|source|sorgente|izvir|zdroj|pramen\w*|prame\w*|studna|studanka|nord|sud|west|east|ost|grosse\w?|grosser|kleine\w?|kleiner|gran|grand|grande|petit|petite|velik\w*|maly|mala|male|vysoka|della|delle|dello|degli|from|view|laavu|autiotupa)$/;
const words = (title: string) => ` ${plain(title.replace(/^[^:]+:|\.\w+$/g, '').replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')).replace(/[^\p{L}\d]+/gu, ' ')} `;
const FROM = / (vom|von der|von dem|aussicht|ausblick|panorama|view|vue|vista|veduta|widok|pogled|vyhled|kilatas|map|karte|carte|mappa|schild|sign|dal|dalla|depuis|desde) /, OTHER = / (kirche|kapelle|church|chapel|chiesa|cappella|eglise|chapelle|iglesia|ermita|igreja|capela|kosciol|kostel|kostol|cerkev|crkva|templom|bahnhof|station|stazione|gare) /;
/** A tap or a defibrillator mostly has no name. Then the title must say what it is, and the picture must be taken right there. */
const WATER = /brunnen|brunnl|\bfountain|fontan|fontain|fuente|\bfonte\b|quelle|sorgente|\bizvir|zdroj|pramen|studn|trinkwasser|drinking|abbeverat|cesma|kasna|napajedl|wasserstelle/, WHAT: Partial<Record<PlaceKind, RegExp>> = {
  water: WATER, shelter: /biwak|bivacc|bivou|bivak|vivac|schutzhutt|shelter|unterstand|cabane|refug|rifug|utuln|laavu|autiotupa|wiata|koliba|zavetis|winterraum/, hut: /hutte|huette|refug|rifug|\bkoca\b|planinski dom|chata|schronisk|capanna/,
  transit: /haltestelle|bahnhof|bus ?stop|station|stazione|\bgare\b|\barret\b|zastavk|seilbahn|bergbahn|gondel|cable car|funivia|telepherique/, view: /aussichts|belvedere|warte\b|lookout/
};
const HELP: Record<string, RegExp> = { defibrillator: /defibrill|\baed\b/, phone: /notruf|emergency (phone|telephone)|sos/, mountain_rescue: /bergrettung|bergwacht|mountain rescue|soccorso alpino|gorska/, pharmacy: /apotheke|pharmac|farmac/, hospital: /spital|krankenhaus|hospital|klinik|hopital|ospedale/ };
const SIGHT: Record<string, RegExp> = { waterfall: /wasserfall|waterfall|cascata|cascade|cascada|\bslap\b|vodopad|wodospad|wodogrzmoty|\bfall\b/, cave_entrance: /hohle|cave|grotta|grotte|cueva|\bjama\b|jaskyna|jaskinia|jeskyne|spilja|barlang/ };
const whatOf = (p: Pick<Place, 'kind' | 'tags'>) => p.kind === 'medical' ? HELP[p.tags.emergency ?? p.tags.amenity] : p.kind === 'nature' ? SIGHT[p.tags.waterway ?? p.tags.natural] : p.kind === 'camp' && p.tags.tourism === 'camp_site' ? /camping|campsite|campeggio|\bkemp\b/ : WHAT[p.kind];
export const showsKind = (title: string, p: Pick<Place, 'kind' | 'tags'>) => { const a = words(title); return !!whatOf(p)?.test(a) && !FROM.test(a); };
/** ü and ue are the same letter in two spellings. */
const fold = (x: string) => x.replace(/([aou])e/g, '$1');
/** Does a file title really speak of this place? Views *from* it do not count. */
export function speaksOf(title: string, name: string, kind?: PlaceKind): boolean {
  const a = words(title), w = plain(name).split(/[^\p{L}\d]+/u).filter((x) => x.length > 3), own = w.filter((x) => !COMMON.test(x));
  if (FROM.test(a) || (kind !== 'transit' && OTHER.test(a))) return false;
  // whole words only: "Leonhardiberg" is not "Leonhardiberggasse"; a case ending such as Triglavu is fine
  const has = fold(a).trim().split(' '), hit = (x: string) => has.some((y) => y === fold(x) || (y.startsWith(fold(x)) && y.length - fold(x).length < 3));
  return own.length ? own.every(hit) : w.length > 1 && w.every(hit);
}
/** Words in the title beyond the name: "Triglav.jpg" is a better guess than "King Peter on Triglav.jpg". */
export const beside = (title: string, name: string) => { const n = plain(name); return plain(title.replace(/^[^:]+:|\.\w+$/g, '').replace(/panoramio/i, '')).split(/[^\p{L}]+/u).filter((x) => x.length > 1 && !n.includes(x)).length; };
/** Pictures at their real shape; plans, logos and scans of maps are mostly not JPEG. */
const good = (p: any) => { const i = p?.imageinfo?.[0]; return i && !/(^|[^a-z])(map|karte|mapa|mappa|carte|relief|locator|wappen|coat of arms|stemma|blason|logo|herb|grb)([^a-z]|$)/i.test(String(p.title).replaceAll('_', ' ')) && /^image\/(jpeg|webp)$/.test(i.mime) && i.thumburl && i.width >= 400 && i.height / i.width < 2.2; };
const text = (h?: string) => (h ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&quot;|&nbsp;/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
function photo(p: any): Photo | null {
  if (!good(p)) return null; const i = p.imageinfo[0], m = i.extmetadata ?? {}; if (!/^https:\/\/(upload|thumb|commons)\.wikimedia\.org\//.test(i.thumburl) || !/^https:\/\/commons\.wikimedia\.org\//.test(i.descriptionurl)) return null;
  return { url: i.thumburl.split('?')[0], by: text(m.Artist?.value) || 'Wikimedia Commons', lic: text(m.LicenseShortName?.value), page: i.descriptionurl, src: 'commons' };
}
/** 960 and 500 are sizes Wikimedia keeps ready, so nothing has to be computed for us. */
const width = () => (navigator as any).connection?.saveData || /2g/.test((navigator as any).connection?.effectiveType ?? '') ? 500 : 960;
const byFile = async (f: string) => photo((await api(COMMONS, `action=query&titles=${enc(f)}&${INFO}&iiurlwidth=${width()}`)).query?.pages?.[0]);

/** What the entry itself points to. */
export async function tagged(p: Place): Promise<Photo | null> {
  const a = p.tags, f = fileOf(a.wikimedia_commons) ?? fileOf(a.image); let x: Photo | null = null;
  if (f && (x = await byFile(f))) return x;
  if (/^Q\d+$/.test(a.wikidata ?? '')) { const c = ((await api('https://www.wikidata.org/w/api.php', `action=wbgetclaims&entity=${a.wikidata}&property=P18`)).claims?.P18 ?? []).filter((y: any) => y.rank !== 'deprecated'), b = c.find((y: any) => y.rank === 'preferred') ?? c[0], v = b?.mainsnak?.datavalue?.value; if (v && (x = await byFile(`File:${v}`))) return x; }
  const w = a.wikipedia?.match(/^([a-z-]{2,12}):(.+)$/); if (w) { const v = (await api(`https://${w[1]}.wikipedia.org/w/api.php`, `action=query&prop=pageimages&piprop=name&pilicense=free&redirects=1&titles=${enc(w[2])}`)).query?.pages?.[0]?.pageimage; if (v && (x = await byFile(`File:${v}`))) return x; }
  const cat = a.wikimedia_commons?.match(/^Category:.+/i)?.[0]; if (cat) { const l = (await api(COMMONS, `action=query&generator=categorymembers&gcmtitle=${enc(cat)}&gcmtype=file&gcmlimit=8&${INFO}&iiurlwidth=${width()}`)).query?.pages ?? []; for (const y of l) if ((x = photo(y))) return x; }
  return null;
}
/** A Commons picture taken here whose title carries the name, or at least says "fountain" within a few steps of the fountain. */
export async function near(p: Place): Promise<Photo | null> {
  const named = p.name.length > 3, r = p.kind === 'peak' ? 1200 : named ? 300 : 60; if (!named && !whatOf(p)) return null;
  const l: any[] = (await api(COMMONS, `action=query&generator=geosearch&ggscoord=${p.lat.toFixed(5)}|${p.lng.toFixed(5)}&ggsradius=${r}&ggslimit=50&ggsnamespace=6&${INFO.replace('prop=imageinfo', 'prop=imageinfo|coordinates&colimit=max')}&iiurlwidth=${width()}`)).query?.pages ?? [];
  const rate = l.map((y) => { const c = y.coordinates?.[0], m = c ? dist(p, { lng: c.lon, lat: c.lat }) : r, b = beside(y.title, p.name); return { y, s: named && speaksOf(y.title, p.name, p.kind) && b < 8 && (p.kind !== 'transit' || showsKind(y.title, p)) ? b : p.kind !== 'transit' && showsKind(y.title, p) && m < 35 ? 20 + m : 99 }; }).filter((v) => v.s < 99).sort((c, d) => c.s - d.s);
  for (const { y } of rate) { const x = photo(y); if (x) return { ...x, src: 'near' }; } return null;
}
/** A mountain is photographed from far away. So look further around, but only for files and entries that carry its name. */
export const wide = { commons: async (p: Place): Promise<Photo | null> => {
  if (p.name.replace(/\P{L}/gu, '').length < 7) return null; const r = p.kind === 'peak' ? 15 : 4, l: any[] = (await api(COMMONS, `action=query&generator=search&gsrnamespace=6&gsrlimit=30&gsrsearch=${enc(`intitle:"${p.name.replace(/"/g, '')}" nearcoord:${r}km,${p.lat.toFixed(4)},${p.lng.toFixed(4)}`)}&${INFO}&iiurlwidth=${width()}`)).query?.pages ?? [];
  for (const y of l.filter((x) => speaksOf(x.title, p.name, p.kind)).sort((a, b) => beside(a.title, p.name) - beside(b.title, p.name))) { const x = photo(y); if (x) return { ...x, src: 'wide' }; } return null;
}, wikidata: async (p: Place): Promise<Photo | null> => {
  const l: any[] = (await api('https://www.wikidata.org/w/api.php', `action=query&list=search&srlimit=3&srsearch=${enc(`inlabel:"${p.name.replace(/"/g, '')}" haswbstatement:P18 nearcoord:${p.kind === 'peak' || p.tags.place ? 3 : 1}km,${p.lat.toFixed(4)},${p.lng.toFixed(4)}`)}`)).query?.search ?? [];
  for (const y of l) { const x = /^Q\d+$/.test(y.title) ? await tagged({ ...p, tags: { wikidata: y.title } }) : null; if (x) return { ...x, src: 'wide' }; } return null;
} };
const further = async (p: Place) => ['peak', 'hut', 'shelter', 'view', 'nature'].includes(p.kind) && p.name.length > 3 && !/\d/.test(p.name) ? await wide.commons(p) ?? await wide.wikidata(p) : null;
const NOT_OWN = /(^|\.)(facebook|instagram|tiktok|x|twitter|youtube|linktr|booking|tripadvisor|google|goo|airbnb|yelp|lieferando|foodora|wolt|mjam|wikipedia|wikimedia|openstreetmap)\.[a-z.]+$/i, DULL = /logo|icon|teaser|banner|marketing|angebot|aktion|xmas|flyer|gutschein|android-chrome|apple-touch|favicon|placeholder|default|sprite|avatar|blank|pixel|wappen|\.svg(\?|$)|\.gif(\?|$)/i;
const plainText = (s: string) => s.replace(/&amp;/g, '&').replace(/&#x2F;/gi, '/').replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').trim();
/** The picture a website offers for link previews (og:image), or else the first real photo on the page. */
export function previewOf(html: string, base: string): string | null {
  const h = html.slice(0, 600_000), use = (v?: string) => { if (!v?.trim()) return null; try { const u = new URL(plainText(v), base); if (u.protocol === 'http:') u.protocol = 'https:'; if (u.hostname === 'static.wixstatic.com') u.pathname = u.pathname.replace(/\/v1\/.*/, ''); return u.protocol === 'https:' && u.pathname.length > 4 && !DULL.test(u.pathname) ? u.href : null; } catch { return null; } };
  const attr = (tag: string, n: string) => { const m = tag.match(new RegExp(`\\s${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i')); return m?.[1] ?? m?.[2]; };
  for (const [tag] of h.matchAll(/<meta\b[^>]*>/gi)) if (/^(og:image(:secure_url|:url)?|twitter:image(:src)?)$/i.test(attr(tag, 'property') ?? attr(tag, 'name') ?? attr(tag, 'itemprop') ?? '')) { const u = use(attr(tag, 'content')); if (u) return u; }
  for (const [tag] of h.matchAll(/<img\b[^>]*>/gi)) {
    if (+(attr(tag, 'width') ?? 999) < 400 || DULL.test(`${attr(tag, 'class') ?? ''} ${attr(tag, 'alt') ?? ''}`)) continue; const set = (attr(tag, 'srcset') ?? attr(tag, 'data-srcset') ?? '').split(/,\s+/).map((x) => x.trim().split(/\s+/)).filter((x) => /^\d+w$/.test(x[1] ?? '') && parseInt(x[1]) <= 1600).sort((x, y) => parseInt(y[1]) - parseInt(x[1]))[0]?.[0];
    for (const v of [set, attr(tag, 'data-src'), attr(tag, 'data-lazy-src'), attr(tag, 'src')]) { const u = use(v); if (u && /\.(jpe?g|webp)(\?|$)/i.test(u)) return u; }
  }
  const bg = h.match(/background(?:-image)?\s*:\s*url\(\s*(?:&quot;|["'])?([^"')&]+\.(?:jpe?g|webp))/i); return use(bg?.[1]);
}
/** Only in the installed app: a browser may not read other websites. */
export async function website(p: Place, force = false): Promise<Photo | null> {
  const w = webOf(p); if (!w || !(force || native()) || !['hut', 'food', 'medical', 'view', 'camp', 'bike', 'nature', 'guide'].includes(p.kind)) return null; const u = new URL(w); u.protocol = 'https:'; if (NOT_OWN.test(u.hostname)) return null;
  const img = previewOf(await request<string>(u.href, { text: true, timeout: 7000, tries: 1, headers: { Accept: 'text/html' } }), u.href); return img ? { url: img, by: u.hostname.replace(/^www\./, ''), lic: '', page: u.href, src: 'web' } : null;
}
/** Of all street photos around, the one that looks at the place best: right direction first, then a good distance. */
export function bestView(p: { lng: number; lat: number }, fs: any[], reach = 25, here = false): Photo | null {
  let best: { s: number; x: Photo } | null = null;
  for (const f of fs) {
    const c = f.geometry?.coordinates, q = f.properties ?? {}, url = f.assets?.sd?.href; if (!c || typeof url !== 'string' || !url.startsWith('https://') || typeof q['view:azimuth'] !== 'number') continue;
    const at = { lng: c[0], lat: c[1] }, d = dist(at, p); if ((d < 2.5 && !here) || d > reach) continue; const fov = q['pers:interior_orientation']?.field_of_view ?? 60, off = ((bearing(at, p) - q['view:azimuth'] + 540) % 360) - 180, round = fov > 300; if (!here && !round && Math.abs(off) > Math.min(fov, 120) * .36) continue;
    const s = (here ? d : Math.abs(d - 9) + (round ? 9 : Math.abs(off) / 3)) + (q.malus ?? 0), lic = String(q.license ?? '').replace(/^CC-/, 'CC ').replace(/-(\d)/, ' $1'); if (!best || s < best.s) best = { s, x: { url, by: String(q['geovisio:producer'] ?? 'Panoramax').slice(0, 60), lic: lic || 'Panoramax', page: `https://api.panoramax.xyz/?focus=pic&pic=${f.id}`, src: 'street', away: Math.round(d), ...(here ? { here } : {}), ...(round ? { view: here ? .5 : (off + 180) / 360 } : {}) } };
  } return best?.x ?? null;
}
/** On a summit or a viewpoint a picture taken right there is the one people want. Anything else has to be looked at from outside. */
const HERE: PlaceKind[] = ['peak', 'view'], here = (p: Place) => HERE.includes(p.kind) && (!p.tags.pp || p.kind === 'peak' || p.tags.tourism === 'viewpoint'), REACH: Partial<Record<PlaceKind, number>> = { peak: 60, view: 30, hut: 60, shelter: 45, food: 40, medical: 40, bike: 40, camp: 60, nature: 60, toilet: 35, guide: 20, transit: 40 };
const around = (p: Place) => { const r = REACH[p.kind] ?? 30, a = r / 111_195, b = a / Math.cos(p.lat * Math.PI / 180); return { r, box: [p.lng - b, p.lat - a, p.lng + b, p.lat + a].map((v) => v.toFixed(6)).join(',') }; };
export async function street(p: Place): Promise<Photo | null> {
  const { r, box } = around(p), j = await request<any>(`https://api.panoramax.xyz/api/search?bbox=${box}&limit=100`, { timeout: 9000, tries: 1 }); return bestView(p, j?.features ?? [], r, here(p));
}
export async function mapillary(p: Place): Promise<Photo | null> {
  if (!GO_BETWEEN) return null; const { r, box } = around(p), l: any[] = (await request<any>(`${GO_BETWEEN}/near?box=${box}`, { timeout: 15000, tries: 1 }))?.data ?? [];
  const fs = l.filter((m) => /^\d+$/.test(m.id)).map((m) => ({ id: m.id, geometry: { coordinates: m.at }, assets: { sd: { href: `${GO_BETWEEN}/pic/${m.id}${m.pano ? '?s=2048' : ''}` } }, properties: { 'view:azimuth': m.dir, 'pers:interior_orientation': { field_of_view: m.pano ? 360 : 68 }, license: 'CC-BY-SA-4.0', 'geovisio:producer': `${text(m.by) || '?'}, Mapillary`, malus: (1 - (m.q ?? .6)) * 12 + Math.min(8, Math.max(0, (Date.now() - (m.t ?? 0)) / 3.156e10) * .6) } }));
  const b = bestView(p, fs, r, here(p)); return b && { ...b, src: 'mapillary', page: `https://www.mapillary.com/app/?pKey=${b.page.split('pic=')[1]}&focus=photo` };
}
const ORDER: [Source, (p: Place) => Promise<Photo | null>][] = [['commons', tagged], ['near', near], ['wide', further], ['web', website], ['street', street], ['mapillary', mapillary]];
const KEEP = 60 * 864e5, RETRY = 7 * 864e5;
/** Null when there is none. Throws nothing: a missing picture must never disturb the page. `after` asks for the next source, when a picture turned out to be missing or a mere logo. */
const asking = new Map<string, Promise<Photo | null>>();
/** The card on the map and the page behind it share one search. */
export function photoOf(p: Place, after?: Source): Promise<Photo | null> { const k = `${p.id}${p.tags.pp ?? ''}${after ?? ''}`; let x = asking.get(k); if (!x) { x = find(p, after).then((y) => y ?? null).finally(() => asking.delete(k)); asking.set(k, x); } return x; }
/** Undefined when a source could not be asked, so nobody takes that for "there is none". With `note` off the answer is not remembered, and `own` off leaves the website of the place alone. */
export async function find(p: Place, after?: Source, note = true, own = true): Promise<Photo | null | undefined> {
  const k = `photo4:${p.tags.pp ? 'pp' : ''}${p.id}:${p.name.slice(0, 40)}`; let failed = false;
  if (!after) { const h = await kv.get<{ t: number; p: Photo | null }>(k).catch(() => undefined); if (h && Date.now() - h.t < (h.p ? KEEP : RETRY) && (own || h.p?.src !== 'web')) return h.p; }
  const l = ORDER.slice(after ? ORDER.findIndex((o) => o[0] === after) + 1 : 0).filter((o) => own || o[0] !== 'web'), run = new Map<Source, Promise<Photo | null>>(), start = ([n, f]: typeof ORDER[number]) => { let x = run.get(n); if (!x) { x = f(p); x.catch(() => undefined); run.set(n, x); } return x; };
  for (const o of l) {
    // the three in the middle ask at the same time, the better source still wins; Mapillary only when nobody else has one
    if (o[0] !== 'commons' && o[0] !== 'mapillary') l.filter((y) => y[0] !== 'commons' && y[0] !== 'mapillary').forEach(start);
    try { const x = await start(o); if (x) { if (note) kv.set(k, { t: Date.now(), p: x }).catch(() => undefined); return x; } } catch { failed ||= o[0] !== 'web'; }
  }
  if (failed || navigator.onLine === false) return undefined; if (note) kv.set(k, { t: Date.now(), p: null }).catch(() => undefined); return null;
}
