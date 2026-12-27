import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import * as db from '../lib/db';
import type { PhotoMeta, Tour } from '../types';
import { Btn, Head, Num, Page, Round, Row } from '../ui/kit';
import { Icon } from '../ui/icons';
import { Profile, type Mark } from '../ui/profile';
import { ask, back, fail, go, say } from '../ui/nav';
import { locale, t } from '../lib/i18n';
import { day, distance, height, hours, isoDay, join, span, speed, time } from '../lib/units';
import { cumulative, pointAt, snap } from '../lib/geo';
import { settings } from '../lib/settings';
import { canMap, iconSvg, pinEl, PMap } from '../map/pmap';
import { addToTour, photoTick, photoUrl, pick, placeOnTrack, remove } from '../rec/photos';
import { healthName, heartFor } from '../data/health';
import { openLine } from './planner';

export const dates = (x: Tour) => { const two = isoDay(new Date(x.start)) !== isoDay(new Date(x.end)); return two ? `${day(x.start, { day: 'numeric', month: 'long' })} – ${day(x.end)}` : day(x.start); };
export function Photo({ id, thumb, alt }: { id: string; thumb?: boolean; alt: string }) { const [u, setU] = useState(''); useEffect(() => { let on = true; photoUrl(id, thumb).then((x) => on && setU(x)); return () => { on = false; }; }, [id]); return u ? <img src={u} alt={alt} loading="lazy" /> : <i class="ph0" />; }
const GAP = 150;
export function TourPage({ id }: { id: string }) {
  const [x, setX] = useState<Tour | null | undefined>(undefined), [photos, setPhotos] = useState<PhotoMeta[]>([]), [hover, setHover] = useState<number | null>(null), [open, setOpen] = useState<number | null>(null), [busy, setBusy] = useState(''), box = useRef<HTMLDivElement>(null), map = useRef<PMap | null>(null), tick = photoTick.value;
  useEffect(() => { db.get('tours', id).then((r) => setX(r ?? null)); }, [id]); useEffect(() => { db.photosOf(id).then(setPhotos); }, [id, tick]);
  const cum = useMemo(() => cumulative(x?.points ?? []), [x]), total = cum[cum.length - 1] ?? 0;
  const spots = useMemo(() => photos.map((p) => { if (!x?.points.length) return { p, at: undefined as number | undefined }; if (p.at !== undefined) return { p, at: p.at }; const q = placeOnTrack(x.points, p); return { p, at: q?.at, lng: q?.lng, lat: q?.lat }; }).map((s) => ({ ...s, lng: s.p.lng ?? (s as any).lng, lat: s.p.lat ?? (s as any).lat })), [photos, x]);
  useEffect(() => {
    if (!box.current || !x || x.points.length < 2 || !canMap()) return; const m = map.current = new PMap(box.current, { box: bb(x.points) as any, pad: { top: 90, bottom: 60, left: 50, right: 50 }, look: settings.value.map === 'night' ? 'night' : 'topo' }); m.map.scrollZoom.disable(); m.setLine('track', []); m.setLine('route', x.points); return () => { m.remove(); map.current = null; };
  }, [x?.id, x?.points.length]);
  useEffect(() => { const m = map.current; if (!m || !x) return; let off = false; (async () => { const xs: Parameters<PMap['setMarks']>[0] = [{ ...x.points[0], el: pinEl('start sm', iconSvg('go', 13)) }]; for (const r of x.rests) if (r.end - r.start > 15 * 60e3 || r.kind === 'night') { const e = pinEl('rest', `${iconSvg(r.kind === 'night' ? 'moon' : 'cup', 14)}<span></span>`); e.querySelector('span')!.textContent = r.kind === 'night' ? t('rev.nightLabel') : span((r.end - r.start) / 1000); xs.push({ lng: r.lng, lat: r.lat, el: e, anchor: 'left' }); }
    for (const [i, s] of spots.entries()) if (s.lng !== undefined) { const u = await photoUrl(s.p.id, true), e = pinEl('photo', '', `${t('rev.photo1')}, ${time(s.p.t)}`); e.style.backgroundImage = `url(${u})`; e.addEventListener('click', (ev) => { ev.stopPropagation(); setOpen(i); }); xs.push({ lng: s.lng, lat: s.lat, el: e }); } if (!off && map.current === m) m.setMarks(xs); })(); return () => { off = true; }; }, [spots, x]);
  useEffect(() => { const m = map.current; if (!m || !x) return; m.position(hover === null ? null : pointAt(x.points, cum, hover)); }, [hover]);
  if (x === undefined) return <Page><Head /></Page>; if (x === null) { return <Page><Head /><p class="empty">{t('err.unknown')}</p></Page>; }
  const s = x.stats, has = x.points.length > 1, hr = x.points.some((p) => p.h), night = x.rests.some((r) => r.kind === 'night'), upd = async (p: Partial<Tour>) => { const n = { ...x, ...p }; await db.put('tours', n); setX(n); };
  const marks: Mark[] = spots.map((q, i) => ({ at: q.at ?? -1, label: `${t('rev.photo1')}, ${time(q.p.t)}`, kind: 'photo' as const, onClick: () => setOpen(i) })).filter((m) => m.at >= 0);
  const add = async () => { setBusy('photo'); try { const b = await pick(); if (b.length) { const r = await addToTour(x, b); const n = await db.get('tours', x.id); if (n) setX(n); say([t('rev.added', { n: r.added - r.unplaced }), r.unplaced && t('rev.unplaced', { n: r.unplaced })].filter(Boolean).join('. ')); } } catch (e) { fail(e); } setBusy(''); };
  return <Page class="tour"><div class={`maph ${has ? '' : 'none'}`}><div ref={box} class="mapbox" /><Head tone="light" right={<Round icon="share" label={t('share')} onClick={() => go({ id: 'share', tour: x.id })} />} /></div>
    <div class="body up"><h1>{x.name}</h1><p class="mut">{dates(x)}, {t(`sport.${x.sport}`)}{x.sourceName ? `, ${x.sourceName}` : ''}</p>
      {has ? <Btn icon="play" class="full" onClick={() => go({ id: 'fly', tour: x.id })}>{t('rev.stand')}</Btn> : <p class="mut">{t('rev.noTrack')}</p>}
      <Num big v={distance(s.distance)} /><div class="grid2"><Num v={[hours(s.moving), 'h']} label={t('rev.moving')} />{s.paused > 60 && <Num v={[hours(night ? x.rests.filter((r) => r.kind !== 'night').reduce((a, r) => a + r.end - r.start, 0) / 1000 : s.paused), 'h']} label={`${t('rev.paused')}${night ? `, ${t('rev.night')}` : ''}`} />}<Num v={height(s.ascent)} label={t('rev.up')} />{s.descent > 0 && <Num v={height(s.descent)} label={t('rev.down')} />}{s.max !== undefined && <Num v={height(s.max)} label={t('rev.max')} />}<Num v={speed(s.avgSpeed)} label={t('rev.avg')} />{s.hrAvg && <Num v={String(s.hrAvg)} label={t('rev.hr', { n: s.hrMax ?? '–' })} />}{s.kcal && <Num v={[s.kcal.toLocaleString(), 'kcal']} label={t('rev.kcal')} />}</div>
      {has && <><h2>{t(marks.length ? 'rev.where' : 'rev.profile')}</h2><Profile points={x.points} marks={marks} onPick={setHover} h={170} sport={x.sport} zones /></>}
      {hr && <Heart x={x} cum={cum} total={total} />}
      {!hr && settings.value.health && has && <Btn kind="sand" icon="heart" busy={busy === 'hr'} onClick={async () => { setBusy('hr'); try { const n = await heartFor(x, settings.value.weight); if (n) setX(n); else say(t('rev.noHr')); } catch (e) { fail(e); } setBusy(''); }}>{t('rev.getHr', { s: healthName() })}</Btn>}
      <h2>{photos.length ? t(photos.length === 1 ? 'rev.photo1' : 'rev.photos', { n: photos.length }) : ((s) => s[0].toLocaleUpperCase(locale()) + s.slice(1))(t('data.photos'))}</h2>{!photos.length && has && <p class="mut">{t('rev.noPhotos')}</p>}
      <div class="gal">{spots.map((q, i) => <button type="button" onClick={() => setOpen(i)} key={q.p.id} aria-label={`${t('rev.photo1')} ${i + 1}`}><Photo id={q.p.id} thumb alt="" /><span>{q.at !== undefined ? `${marks.findIndex((m) => m.at === q.at) + 1}` : '–'}</span></button>)}</div>
      <Btn kind="sand" icon="image" class="full" busy={busy === 'photo'} onClick={add}>{t('rev.addPhotos')}</Btn>
      {x.rests.length > 0 && <><h2>{t('rev.rests')}</h2><div class="rows">{x.rests.map((r) => { const q = snap(x.points, cum, r); return <Row icon={r.kind === 'night' ? 'moon' : 'cup'} title={r.kind === 'night' ? t('rev.nightLabel') : t('rev.rest')} sub={`${time(r.start)} – ${time(r.end)}${q ? `, ${join(distance(q.along))}` : ''}`} value={span((r.end - r.start) / 1000)} key={r.start} />; })}</div></>}
      <h2>{t('rev.note')}</h2><textarea class="field" rows={3} placeholder={t('rev.noteHint')} aria-label={t('rev.note')} defaultValue={x.note ?? ''} maxLength={4000} onBlur={(e) => { const note = e.currentTarget.value.trim(); if (note !== (x.note ?? '')) upd({ note: note || undefined }); }} />
      <div class="acts2"><button type="button" onClick={async () => { const n = await ask({ title: t('rev.rename'), input: x.name, inputLabel: t('name'), ok: t('save') }); if (n) upd({ name: n }); }}><Icon n="edit" s={19} />{t('rev.rename')}</button>{has && <button type="button" onClick={async () => { await openLine(x.name, x.points, x.sport, 'tour'); go({ id: 'plan' }); }}><Icon n="loop" s={19} />{t('rev.again')}</button>}<button type="button" onClick={async () => { if (await ask({ title: t('rev.deleteAsk'), text: t('rev.deleteSub'), ok: t('delete'), danger: true })) { await db.removeTour(x.id); await db.kv.del(`thumb:${x.id}`); back(); } }}><Icon n="trash" s={19} />{t('delete')}</button></div>
    </div>
    {open !== null && spots[open] && <Viewer list={spots} i={open} set={setOpen} onDelete={async (p) => { setOpen(null); await remove(p); await upd({ photoIds: x.photoIds.filter((k) => k !== p.id) }); }} />}
  </Page>;
}
export const bb = (p: { lng: number; lat: number }[]) => { let a = 180, b = 90, c = -180, d = -90; for (const q of p) { a = Math.min(a, q.lng); c = Math.max(c, q.lng); b = Math.min(b, q.lat); d = Math.max(d, q.lat); } return [a, b, c, d]; };
function Viewer({ list, i, set, onDelete }: { list: { p: PhotoMeta; at?: number }[]; i: number; set: (i: number | null) => void; onDelete: (p: PhotoMeta) => void }) {
  const d = useRef<HTMLDialogElement>(null), x0 = useRef(0), x = list[i]; useEffect(() => { d.current?.showModal(); return () => d.current?.close(); }, []); const mv = (n: number) => { const k = i + n; if (k >= 0 && k < list.length) set(k); };
  return <dialog ref={d} class="viewer" aria-label={`${t('rev.photo1')} ${i + 1}`} onCancel={(e) => { e.preventDefault(); set(null); }} onKeyDown={(e) => { if (e.key === 'ArrowRight') mv(1); if (e.key === 'ArrowLeft') mv(-1); }} onPointerDown={(e) => { x0.current = e.clientX; }} onPointerUp={(e) => { const dx = e.clientX - x0.current; if (Math.abs(dx) > 60) mv(dx < 0 ? 1 : -1); }}>
    <Photo id={x.p.id} alt={`${time(x.p.t)}`} key={x.p.id} /><div class="vt"><Round icon="close" label={t('close')} onClick={() => set(null)} /><span class="sp" /><Round icon="trash" label={t('rev.photoDel')} onClick={() => onDelete(x.p)} /></div><div class="vb"><Round icon="back" label={t('back')} disabled={i === 0} onClick={() => mv(-1)} /><p>{day(x.p.t, { day: 'numeric', month: 'long' })}, {time(x.p.t)}{x.at !== undefined && `, ${join(distance(x.at))}`}</p><Round icon="next" label={t('on.next')} disabled={i === list.length - 1} onClick={() => mv(1)} /></div></dialog>;
}
function Heart({ x, cum, total }: { x: Tour; cum: number[]; total: number }) {
  const v = x.points.map((p, i) => [cum[i], p.h] as const).filter((q): q is readonly [number, number] => !!q[1]), lo = Math.min(...sample(v)), hi = Math.max(...sample(v)), y = (h: number) => 96 - (h - lo) / Math.max(1, hi - lo) * 92; let d = '', last = -1e9; const st = Math.max(1, Math.floor(v.length / 500)); v.forEach(([m, h], i) => { if (i % st) return; d += `${m - last > Math.max(GAP * 3, total / 60) ? 'M' : 'L'}${(m / total * 1000).toFixed(1)} ${y(h).toFixed(1)}`; last = m; });
  const mx = Math.max(hi, 170), z = [0, 0, 0, 0]; x.points.forEach((p, i) => { if (!p.h || !i || !p.t || !x.points[i - 1].t) return; const s = Math.min(60, (p.t - x.points[i - 1].t!) / 1000), r = p.h / mx; z[r < .65 ? 0 : r < .77 ? 1 : r < .88 ? 2 : 3] += s; }); const all = z.reduce((a, b) => a + b, 0);
  return <><h2>{t('rev.hrTitle')}</h2><svg class="heart" viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label={`${lo} – ${hi}`}><path d={d} vector-effect="non-scaling-stroke" /></svg>{all > 0 && <><div class="surf hr" aria-hidden="true">{z.map((q, i) => q > 0 && <i class={`z${i}`} style={{ flex: q }} key={i} />)}</div><ul class="leg">{z.map((q, i) => q > 0 && <li key={i}><i class={`z${i}`} />{t(`zone.${i + 1}`)} {Math.round(q / all * 100)} %</li>)}</ul></>}</>;
}
const sample = (v: (readonly [number, number])[]) => v.filter((_, i) => i % Math.max(1, Math.floor(v.length / 5000)) === 0).map((q) => q[1]);
