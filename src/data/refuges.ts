import type { Place } from '../types';
import { request } from '../lib/net';
import { dist } from '../lib/geo';
import { landAt } from './land';

/** refuges.info: hikers in the Alps and the Pyrenees note what an unstaffed hut really offers. CC BY-SA 2.0. Only yes, no and numbers are taken, everything else is one tap away. */
export interface Refuge { name: string; url: string; beds?: number; stove?: boolean; fire?: boolean; blankets?: boolean; water?: boolean; /** One side is open to the weather. */ open?: boolean; /** Closed, destroyed, key needed: in the words of the source, French. */ state?: string }
const COMMON = new Set(['refuge', 'cabane', 'abri', 'chalet', 'hiver', 'bivouac', 'bivacco', 'rifugio', 'refugio', 'refugi', 'cabana', 'hutte', 'winterraum', 'biwak', 'ancien', 'capanna', 'local', 'des', 'les', 'del', 'della', 'dell', 'sur', 'col']), word = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]{3,}/g)?.filter((w) => !COMMON.has(w)) ?? [];
const yes = (v: any): boolean | undefined => v?.valeur === 'Oui' ? true : v?.valeur === 'Non' ? false : undefined;
/** The same name within 400 m, or anything within 60 m. For a shelter the unstaffed entry (7) counts first, for a hut the staffed one (10). */
export function pick(p: Pick<Place, 'lng' | 'lat' | 'name' | 'kind'>, fs: any[]): Refuge | null {
  const w = word(p.name), first = p.kind === 'shelter' ? 7 : 10, hit = fs.filter((f) => [7, 9, 10].includes(f.properties?.type?.id)).map((f) => ({ f, d: dist(p, { lng: f.geometry?.coordinates?.[0], lat: f.geometry?.coordinates?.[1] }) })).filter(({ f, d }) => d < 60 || d < 400 && word(f.properties.nom ?? '').some((x) => w.includes(x))).sort((a, b) => +(b.f.properties.type.id === first) - +(a.f.properties.type.id === first) || a.d - b.d)[0]; if (!hit) return null;
  const q = hit.f.properties, i = q.info_comp ?? {}, beds = Number(q.places?.valeur), state = String(q.etat?.valeur ?? '').trim();
  return { name: String(q.nom), url: /^https:\/\/www\.refuges\.info\//.test(q.lien ?? '') ? q.lien : 'https://www.refuges.info/', ...(beds > 0 ? { beds } : {}), stove: yes(i.poele), fire: yes(i.cheminee), blankets: yes(i.couvertures), water: yes(i.eau), open: yes(i.manque_un_mur), ...(state ? { state } : {}) };
}
export async function refugeOf(p: Place): Promise<Refuge | null> {
  if (p.kind !== 'hut' && p.kind !== 'shelter' || !['FR', 'IT', 'CH', 'ES', 'AD'].includes(landAt(p.lng, p.lat) ?? '')) return null; const dx = .006, dy = .004;
  const j = await request<any>(`https://www.refuges.info/api/bbox?bbox=${[p.lng - dx, p.lat - dy, p.lng + dx, p.lat + dy].map((v) => v.toFixed(4)).join(',')}&type_points=7,9,10&nb_points=20&format=geojson&format_texte=texte&detail=simple`, { timeout: 12000, tries: 1 }); return pick(p, j?.features ?? []);
}
