import { useEffect, useMemo, useState } from 'preact/hooks';
import * as db from '../lib/db';
import type { PhotoMeta, Route, Tour, TrackPoint, Waypoint } from '../types';
import { Btn, Head, Page, Toggle } from '../ui/kit';
import { fail, say } from '../ui/nav';
import { t } from '../lib/i18n';
import { distance, height, hours, join } from '../lib/units';
import { climb, cumulative, duration, snap, trimEnds } from '../lib/geo';
import { settings } from '../lib/settings';
import { fileName, writeGpx } from '../lib/formats';
import { shareFiles } from '../lib/device';
import { snapshot } from '../map/pmap';
import { upload } from '../data/strava';

const TRIM = 500;
/** What leaves the phone. Hidden ends are cut out of the track, the photos and the picture alike. */
export function outgoing(pts: TrackPoint[], photos: PhotoMeta[], o: { trim: boolean; heart: boolean; photos: boolean }): { points: TrackPoint[]; photos: PhotoMeta[]; via: Waypoint[] } {
  const p = (o.trim ? trimEnds(pts, TRIM) : pts).map((x) => o.heart ? x : ({ lng: x.lng, lat: x.lat, ...(x.ele !== undefined ? { ele: x.ele } : {}), ...(x.gap ? { gap: true } : {}) })), cum = cumulative(p);
  const ph = !o.photos ? [] : photos.filter((f) => { if (!o.trim) return true; if (f.lng === undefined || f.lat === undefined || p.length < 2) return false; const s = snap(p, cum, { lng: f.lng, lat: f.lat }); return !!s && s.distance < 200 && s.along > 5 && s.along < cum[cum.length - 1] - 5; });
  return { points: p, photos: ph, via: ph.filter((f) => f.lng !== undefined).map((f, i) => ({ lng: f.lng!, lat: f.lat!, name: `${t('photo')} ${i + 1}` })) };
}
export async function poster(name: string, pts: TrackPoint[], line: string): Promise<Blob | null> {
  const W = 1080, H = 1350, MH = 1010, m = await snapshot(pts, 540, 505, { ratio: 2, pad: 46 }), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!; await document.fonts?.ready; g.fillStyle = '#0e1110'; g.fillRect(0, 0, W, H); if (m) g.drawImage(m, 0, 0, W, MH); else { g.fillStyle = '#d8cfbe'; g.fillRect(0, 0, W, MH); }
  const F = '"Instrument Sans Variable", system-ui, sans-serif'; g.fillStyle = 'rgba(237,235,233,.88)'; g.font = `500 20px ${F}`; const a = '© OpenStreetMap, OpenFreeMap, OpenMapTiles, Mapterhorn', aw = g.measureText(a).width; g.fillRect(24, MH - 58, aw + 28, 38); g.fillStyle = '#313124'; g.fillText(a, 38, MH - 32);
  let s = 92; g.fillStyle = '#edebe9'; do { g.font = `650 ${s}px ${F}`; s -= 4; } while (g.measureText(name).width > W - 128 && s > 44); let n = name; while (g.measureText(n).width > W - 128 && n.length > 4) n = `${n.slice(0, -2).trimEnd()}…`; g.fillText(n, 64, MH + 138); g.font = `500 42px ${F}`; g.fillStyle = '#d8cfbe'; g.fillText(line, 64, MH + 212); g.font = `600 32px ${F}`; g.fillStyle = '#ac997c'; g.fillText('Peak & Pedal', 64, MH + 286);
  return new Promise((ok) => c.toBlob(ok, 'image/jpeg', .9));
}
export function SharePage({ tour, route }: { tour?: string; route?: string }) {
  const [x, setX] = useState<Tour | Route | null>(null), [photos, setPhotos] = useState<PhotoMeta[]>([]), [o, setO] = useState({ trim: true, photos: true, heart: false }), [busy, setBusy] = useState(''), [img, setImg] = useState(''); const isTour = !!tour;
  useEffect(() => { (async () => { const r = tour ? await db.get('tours', tour) : await db.get('routes', route!); setX(r ?? null); if (tour) setPhotos((await db.photosOf(tour)).map((p) => p)); })(); }, []);
  const long = useMemo(() => { const c = cumulative(x?.points ?? []); return (c[c.length - 1] ?? 0) > TRIM * 2 + 300; }, [x]), out = useMemo(() => x ? outgoing(x.points, photos, { ...o, trim: isTour && o.trim && long }) : null, [x, photos, o, long]);
  const line = useMemo(() => { if (!x) return ''; if ('stats' in x) return [join(distance(x.stats.distance)), join(height(x.stats.ascent)), `${hours(x.stats.moving)} h`].join('  ·  '); const c = climb(x.points), cum = cumulative(x.points), d = cum[cum.length - 1] ?? 0; return [join(distance(d)), join(height(c.up)), `${hours(duration(d, c.up, c.down, x.sport, settings.value.fitness))} h`].join('  ·  '); }, [x]);
  useEffect(() => { if (!out || !x || out.points.length < 2) return; let on = true, u = ''; const k = setTimeout(async () => { const b = await poster(x.name, out.points, line).catch(() => null); if (b && on) { u = URL.createObjectURL(b); setImg(u); } }, 150); return () => { on = false; clearTimeout(k); if (u) URL.revokeObjectURL(u); }; }, [x, o.trim, long]);
  if (!x || !out) return <Page><Head title={t('share.title')} /></Page>; const file = fileName(x.name), run = async (k: string, f: () => Promise<unknown>) => { setBusy(k); try { await f(); } catch (e) { fail(e); } setBusy(''); };
  const gpx = () => run('gpx', async () => { const files = [{ name: `${file}.gpx`, blob: new Blob([writeGpx({ name: x.name, points: out.points, via: isTour ? out.via : (x as Route).via, note: undefined, sport: x.sport, times: isTour && o.heart, heart: isTour && o.heart })], { type: 'application/gpx+xml' }) }]; if (isTour) for (const [i, p] of out.photos.entries()) { const b = await db.get('blobs', p.id); if (b) files.push({ name: `${file}-foto-${i + 1}.jpg`, blob: b.blob }); } await shareFiles(files, x.name); });
  const pic = () => run('img', async () => { const b = await poster(x.name, out.points, line); if (b) await shareFiles([{ name: `${file}.jpg`, blob: b }], x.name); });
  return <Page><Head /><div class="body"><h1>{t('share.title')}</h1><div class="post">{img ? <img src={img} alt={`${x.name}, ${line}`} /> : <i class="spin" />}</div>
    {isTour && <div class="rows"><Toggle title={t('share.trim')} sub={long ? t('share.trimSub') : t('share.tooShort')} on={o.trim && long} onChange={(trim) => long && setO({ ...o, trim })} />{photos.length > 0 && <Toggle title={t('share.photos')} sub={t('share.photosSub', { n: out.photos.length || photos.length })} on={o.photos} onChange={(v) => setO({ ...o, photos: v })} />}<Toggle title={t('share.heart')} sub={t('share.heartSub')} on={o.heart} onChange={(heart) => setO({ ...o, heart })} /></div>}
    <div class="col"><Btn icon="file" busy={busy === 'gpx'} onClick={gpx}>{t('share.gpx')}</Btn><Btn kind="sand" icon="image" busy={busy === 'img'} onClick={pic}>{t('share.image')}</Btn>{isTour && settings.value.stravaId && (x as Tour).source !== 'strava' && <Btn kind="sand" icon="up" busy={busy === 'str'} onClick={() => run('str', async () => { await upload(x as Tour); say(t('dev.stravaSent')); })}>{t('dev.stravaPut')}</Btn>}</div><p class="mut">{t('share.device')}</p></div></Page>;
}
