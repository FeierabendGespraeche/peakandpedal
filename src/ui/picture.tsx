import { useEffect, useRef, useState } from 'preact/hooks';
import type { Place } from '../types';
import { photoOf, type Photo, type Source } from '../data/photo';
import { savedPhoto } from '../data/pack';
import { BIVOUAC } from '../data/places';
import { kv } from '../lib/db';
import { t } from '../lib/i18n';
import { distance, join } from '../lib/units';
import { openUrl } from '../lib/device';
import { aerialName } from '../map/aerial';
import { scene } from '../map/scene';
import { drawing, sceneOf } from './art';
import { Icon } from './icons';

/** The drawing for a place. Shown at once, without a network. */
export const Drawing = ({ p }: { p: Pick<Place, 'id' | 'kind' | 'tags' | 'name'> }) => <span class="dr" dangerouslySetInnerHTML={{ __html: drawing(sceneOf(p, p.kind === 'shelter' && isBivouac(p)), p.id) }} />;
export const isBivouac = (p: Pick<Place, 'name' | 'tags'>) => /_hut$/.test(p.tags.tourism ?? '') || p.tags.shelter_type === 'basic_hut' || (BIVOUAC.test(p.name) && p.tags.shelter_type !== 'lean_to');

const KEEP = 60, hasScene = (p: Place) => (p.kind === 'peak' || (p.kind === 'view' && !p.tags.pp));
const fresh = new Map<string, Promise<string | null>>();
/** The computed view of a summit or viewpoint. The last ones stay on the phone. */
function sceneUrl(p: Place): Promise<string | null> {
  const id = `scene:${p.id}`; let x = fresh.get(id); if (x) return x;
  x = (async () => {
    const old = await kv.get<Blob>(id).catch(() => undefined); if (old) return URL.createObjectURL(old); const r = await scene(p, 412, 340); if (!r) { fresh.delete(id); return null; } const b = r.blob;
    // a view that was not finished in time is shown, but not kept
    if (r.done) kv.set(id, b).then(async () => { const l = [id, ...((await kv.get<string[]>('scenes')) ?? []).filter((k) => k !== id)]; for (const k of l.splice(KEEP)) await kv.set(k, undefined); await kv.set('scenes', l); }).catch(() => undefined); return URL.createObjectURL(b);
  })().catch(() => { fresh.delete(id); return null; }); fresh.set(id, x); return x;
}
export interface Shown { pic: Photo | null; view: string | null; /** the photo is loaded */ seen: boolean; busy: boolean; load: () => void; fail: () => void }
/** Drawing first, then a real photo, else for mountains the view computed from the terrain. `wait` keeps quick taps on the map from asking. */
export function usePicture(p: Place, wait = 0): Shown {
  const [pic, setPic] = useState<Photo | null>(null), [view, setView] = useState<string | null>(null), [seen, setSeen] = useState(false), [busy, setBusy] = useState(true), on = useRef(true), asked = useRef(false), own = useRef('');
  const mountain = () => { if (asked.current || !hasScene(p)) return Promise.resolve(); asked.current = true; return sceneUrl(p).then((u) => { if (on.current && u) setView(u); }); };
  // a picture saved with a route comes first: it is there without a network, and costs nothing with one
  const saved = async () => { const s = await savedPhoto(p); if (!s || !on.current) return null; own.current = URL.createObjectURL(s.blob); return { ...s.photo, url: own.current }; };
  const next = async (after?: Source) => { setBusy(true); setSeen(false); const x = (after || own.current ? null : await saved()) ?? await photoOf(p, after); if (!on.current) return; setPic(x); if (!x) { await mountain(); if (on.current) setBusy(false); } };
  useEffect(() => { on.current = true; const a = setTimeout(() => next(), wait), b = setTimeout(mountain, wait + 3500); return () => { on.current = false; clearTimeout(a); clearTimeout(b); if (own.current) URL.revokeObjectURL(own.current); }; }, []);
  return { pic, view, seen, busy, load: () => { setSeen(true); setBusy(false); }, fail: () => { if (pic) next(pic.src); } };
}
export function Picture({ p, v, alt = '' }: { p: Place; v: Shown; alt?: string }) {
  const { pic } = v; return <span class="pi"><Drawing p={p} />{v.view && <img class="on" src={v.view} alt="" />}{pic && <img src={pic.url} alt={v.seen ? alt : ''} decoding="async" class={`${pic.view !== undefined ? 'round360' : ''} ${v.seen ? 'on' : ''}`} style={pic.view !== undefined ? { objectPosition: `${inRound(pic.view)}% 50%` } : undefined} onError={v.fail}
    onLoad={(e) => { const i = e.currentTarget, w = i.naturalWidth, h = i.naturalHeight; if (pic.src === 'web' && (w < 500 || h < 250 || w / h > 3.2 || h / w > 1.8)) v.fail(); else v.load(); }} />}</span>;
}
/** A 360° picture is shown about 95° wide. Its edges cannot be centred, so the view stops there. */
const inRound = (v: number) => { const w = .26; return Math.round(Math.max(0, Math.min(1, (v - w / 2) / (1 - w))) * 100); };
/** What the picture is, in few words. A drawing must never pass for the real place. */
export const kindOfPicture = (v: Shown) => v.pic && v.seen ? `© ${v.pic.by}` : v.busy && !v.view ? t('photo.search') : t(v.view ? 'photo.scene' : 'photo.art');
/** Mapillary asks for its logo next to its pictures. Unchanged from simple-icons. */
const MAPILLARY = 'M.362 11.812c-.564-.305-.46-1.099.25-1.302.602-.17 5.495-1.81 6.975-2.308a.897.897 0 0 0 .565-.558L10.528.671C10.75.02 11.555.017 11.884.65c.117.224 4.546 8.25 4.7 8.591.154.341.055.718-.295.935-.35.218-.918.544-1.117.667-.36.223-.704.068-.869-.277-.163-.346-1.427-2.577-1.942-3.525-.258-.472-1.033-.654-1.295.111-.187.553-.627 1.842-.857 2.514a.93.93 0 0 1-.567.564l-2.582.855c-.509.168-.756.948-.069 1.277.144.07 3.24 1.73 3.56 1.882.32.152.497.59.31.9-.255.425-.582.962-.7 1.138a.728.728 0 0 1-.948.224c-.34-.179-8.651-4.584-8.853-4.692zm22.528 11.91c-.334-.18-10.918-5.78-11.355-6.003-.436-.222-.542-.606-.308-1.021.118-.211.376-.633.586-.972.288-.467.709-.468.946-.33.238.138 3.598 1.906 3.816 2.025.512.284 1.27-.363.93-.93-.163-.27-1.579-2.853-2.03-3.705-.203-.387-.147-.736.31-.968a17.5 17.5 0 0 0 .98-.568c.357-.216.834-.052 1.028.27.193.325 5.926 10.887 6.109 11.215.362.651-.343 1.348-1.011.988';
export function Credit({ p, v }: { p: Place; v: Shown }) {
  const { pic } = v; if (!pic || !v.seen) return <p class="by">{v.busy && !v.view ? t('photo.search') : v.view ? `${t('photo.sceneLong')} © Mapterhorn, ${aerialName(p.lng, p.lat)}` : t('photo.artLong')}</p>;
  return <button type="button" class="by" onClick={() => openUrl(pic.page)}>{pic.src === 'mapillary' && <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d={MAPILLARY} /></svg>}{pic.here ? t('photo.here', { a: pic.by }) : pic.src === 'street' || pic.src === 'mapillary' ? t('photo.street', { a: pic.by, d: join(distance(pic.away ?? 0)) }) : t('photo.by', { a: pic.by })}{pic.lic && `, ${pic.lic}`}</button>;
}
/** Picture on top of the card that opens when a pin is tapped. */
export function CardPicture({ p }: { p: Place }) { const v = usePicture(p, 350); return <span class="cp"><Picture p={p} v={v} /><i class="kb"><Icon n={p.kind} s={18} /></i><em class="pb">{kindOfPicture(v)}</em></span>; }
