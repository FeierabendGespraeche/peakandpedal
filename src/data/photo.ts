import { request } from '../lib/net';
import { kv } from '../lib/db';
import type { Place } from '../types';

/**
 * One free picture of a place, from Wikimedia Commons. Only asked for when somebody opens the place, never for the map.
 * Order: what the OpenStreetMap entry names itself (file, Wikidata, Wikipedia, category), then a picture taken right there whose title carries the name.
 */
export interface Photo { url: string; by: string; lic: string; page: string }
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
/** Does a file title really speak of this place? Views *from* it do not count. */
export function speaksOf(title: string, name: string): boolean {
  const a = ` ${plain(title.replace(/^[^:]+:|\.\w+$/g, '')).replace(/[^\p{L}\d]+/gu, ' ')} `, w = plain(name).split(/[^\p{L}\d]+/u).filter((x) => x.length > 3), own = w.filter((x) => !COMMON.test(x));
  if (/ (vom|von der|von dem|aussicht|ausblick|panorama|view|vue|vista|veduta|widok|pogled|vyhled|kilatas|map|karte|carte|mappa|schild|sign|dal|dalla|depuis|desde) /.test(a) || / (kirche|kapelle|church|chapel|chiesa|cappella|eglise|chapelle|iglesia|ermita|igreja|capela|kosciol|kostel|kostol|cerkev|crkva|templom|bahnhof|station|stazione|gare) /.test(a)) return false;
  return own.length ? own.every((x) => a.includes(x)) : w.length > 1 && w.every((x) => a.includes(x));
}
/** Words in the title beyond the name: "Triglav.jpg" is a better guess than "King Peter on Triglav.jpg". */
export const beside = (title: string, name: string) => { const n = plain(name); return plain(title.replace(/^[^:]+:|\.\w+$/g, '').replace(/panoramio/i, '')).split(/[^\p{L}]+/u).filter((x) => x.length > 1 && !n.includes(x)).length; };
/** Pictures at their real shape; plans, logos and scans of maps are mostly not JPEG. */
const good = (p: any) => { const i = p?.imageinfo?.[0]; return i && !/(^|[^a-z])(map|karte|mapa|mappa|carte|relief|locator|wappen|coat of arms|stemma|blason|logo|herb|grb)([^a-z]|$)/i.test(String(p.title).replaceAll('_', ' ')) && /^image\/(jpeg|webp)$/.test(i.mime) && i.thumburl && i.width >= 400 && i.height / i.width < 2.2; };
const text = (h?: string) => (h ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&quot;|&nbsp;/g, ' ').replace(/&\w+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
function photo(p: any): Photo | null {
  if (!good(p)) return null; const i = p.imageinfo[0], m = i.extmetadata ?? {}; if (!/^https:\/\/(upload|thumb|commons)\.wikimedia\.org\//.test(i.thumburl) || !/^https:\/\/commons\.wikimedia\.org\//.test(i.descriptionurl)) return null;
  return { url: i.thumburl.split('?')[0], by: text(m.Artist?.value) || 'Wikimedia Commons', lic: text(m.LicenseShortName?.value), page: i.descriptionurl };
}
/** 960 and 500 are sizes Wikimedia keeps ready, so nothing has to be computed for us. */
const width = () => (navigator as any).connection?.saveData || /2g/.test((navigator as any).connection?.effectiveType ?? '') ? 500 : 960;
const byFile = async (f: string) => photo((await api(COMMONS, `action=query&titles=${enc(f)}&${INFO}&iiurlwidth=${width()}`)).query?.pages?.[0]);

export async function look(p: Place): Promise<Photo | null> {
  const a = p.tags, f = fileOf(a.wikimedia_commons) ?? fileOf(a.image); let x: Photo | null = null;
  if (f && (x = await byFile(f))) return x;
  if (/^Q\d+$/.test(a.wikidata ?? '')) { const c = ((await api('https://www.wikidata.org/w/api.php', `action=wbgetclaims&entity=${a.wikidata}&property=P18`)).claims?.P18 ?? []).filter((y: any) => y.rank !== 'deprecated'), b = c.find((y: any) => y.rank === 'preferred') ?? c[0], v = b?.mainsnak?.datavalue?.value; if (v && (x = await byFile(`File:${v}`))) return x; }
  const w = a.wikipedia?.match(/^([a-z-]{2,12}):(.+)$/); if (w) { const v = (await api(`https://${w[1]}.wikipedia.org/w/api.php`, `action=query&prop=pageimages&piprop=name&pilicense=free&redirects=1&titles=${enc(w[2])}`)).query?.pages?.[0]?.pageimage; if (v && (x = await byFile(`File:${v}`))) return x; }
  const cat = a.wikimedia_commons?.match(/^Category:.+/i)?.[0]; if (cat) { const l = (await api(COMMONS, `action=query&generator=categorymembers&gcmtitle=${enc(cat)}&gcmtype=file&gcmlimit=8&${INFO}&iiurlwidth=${width()}`)).query?.pages ?? []; for (const y of l) if ((x = photo(y))) return x; }
  if (p.name.length < 4) return null;
  const l: any[] = (await api(COMMONS, `action=query&generator=geosearch&ggscoord=${p.lat.toFixed(5)}|${p.lng.toFixed(5)}&ggsradius=${p.kind === 'peak' ? 1200 : 300}&ggslimit=50&ggsnamespace=6&${INFO}&iiurlwidth=${width()}`)).query?.pages ?? [];
  for (const y of l.filter((y) => speaksOf(y.title, p.name) && beside(y.title, p.name) < 8).sort((c, d) => beside(c.title, p.name) - beside(d.title, p.name) || (c.index ?? 0) - (d.index ?? 0))) if ((x = photo(y))) return x;
  return null;
}
const KEEP = 60 * 864e5, RETRY = 14 * 864e5, KINDS = ['hut', 'shelter', 'water', 'peak', 'view'];
/** Null when there is none. Throws nothing: a missing picture must never disturb the page. */
export async function photoOf(p: Place): Promise<Photo | null> {
  if (!KINDS.includes(p.kind)) return null; const k = `photo:${p.id}:${p.name.slice(0, 40)}`;
  try { const h = await kv.get<{ t: number; p: Photo | null }>(k); if (h && Date.now() - h.t < (h.p ? KEEP : RETRY)) return h.p; const x = await look(p); await kv.set(k, { t: Date.now(), p: x }); return x; } catch { return null; }
}
