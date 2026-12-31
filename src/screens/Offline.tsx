import { useEffect, useMemo, useState } from 'preact/hooks';
import { signal } from '@preact/signals';
import * as db from '../lib/db';
import type { OfflineArea, Place, PlaceKind } from '../types';
import { Btn, Empty, Head, Num, Page, Round, Row, Seg, Toggle } from '../ui/kit';
import { Icon } from '../ui/icons';
import { fail, go, replace } from '../ui/nav';
import { locale, t } from '../lib/i18n';
import { bytes, day, distance, join } from '../lib/units';
import { freeSpace } from '../lib/device';
import { KINDS } from '../ui/parts';
import { areaFor, cellsFor, choose, lineOf, PHOTO_BYTES, PHOTO_SHARE, REACHES, STRIP } from '../data/pack';
import { placesIn } from '../data/places';
import { keysOf, weigh } from '../map/tiles';
import { start } from './Maps';
import { facts, title } from './Place';
import * as plan from './planner';

/** Kept while people go back to the map to pick places. */
const reach = signal(2000), photos = signal(false);
/** So much has to stay free: a phone without room stops working long before it is full. */
const SPARE = 300e6;
const two = (b: number) => bytes(b).split('\u00a0') as [string, string];

/** What a route takes along when there is no reception, how much room that needs, and whether it fits. */
export function OfflinePage() {
  const pts = plan.points.value, marks = plan.marks.value, r = reach.value, ph = photos.value, line = useMemo(() => lineOf(pts), [pts]);
  const [known, setKnown] = useState<Place[]>([]), [cells, setCells] = useState({ n: 0, of: 0, bad: 0 }), [round, setRound] = useState(0), [map, setMap] = useState<number | null>(null), [free, setFree] = useState<number>(), [old, setOld] = useState<OfflineArea | null>(null), [busy, setBusy] = useState(false);
  const area = useMemo(() => pts.length > 1 ? areaFor({ id: 'x', name: '', route: '', line, pack: { reach: 0, marks: [], photos: false } }) : null, [line]);
  useEffect(() => { freeSpace().then(setFree); db.all('areas').then((l) => setOld(l.find((a) => a.route && a.route === plan.id.value) ?? null)); }, []);
  useEffect(() => { if (!area) return; let on = true; setMap(area.bytes || null); weigh(keysOf(area)).then((n) => on && setMap(n)).catch(() => undefined); return () => { on = false; }; }, [area]);
  // counts what is stored at once, and asks for the squares that are missing one after the other
  useEffect(() => {
    let on = true; const cs = cellsFor(line, r), all: Place[] = []; let bad = 0; setCells({ n: 0, of: cs.length, bad: 0 }); (async () => {
      const later = []; for (const c of cs) { const h = await db.get('cells', `p:${c.x}_${c.y}`); if (h) all.push(...(h.places ?? [])); else later.push(c); } if (!on) return; setKnown([...all]); setCells({ n: cs.length - later.length, of: cs.length, bad });
      for (const [i, c] of later.entries()) { try { const x = await placesIn(c); if (x.part) bad++; else all.push(...x.places); } catch { bad++; } if (!on) return; setKnown([...all]); setCells({ n: cs.length - later.length + i + 1, of: cs.length, bad }); }
    })(); return () => { on = false; };
  }, [line, r, round]);
  const got = useMemo(() => choose(line, known, { reach: r, marks, photos: true }), [line, known, r, marks]), text = useMemo(() => new Blob([JSON.stringify(got.places)]).size, [got]);
  if (!area) return <Page><Head /><div class="body"><h1>{t('plan.offline')}</h1><Empty icon="plan">{t('plan.hint')}</Empty></div></Page>;
  const pics = got.pictures.length, most = pics * PHOTO_BYTES, own = (map ?? 0) + text, total = own + (ph ? most * PHOTO_SHARE : 0), tight = free !== undefined && own + (ph ? most : 0) + SPARE > free, counting = cells.n < cells.of;
  const kinds = KINDS.map((k): [PlaceKind, number] => [k, got.places.filter((p) => p.kind === k).length]).filter((x) => x[1]);
  const save = async () => { setBusy(true); try { const x = await plan.save(); start(areaFor({ id: db.uid(), name: x.name, route: x.id, line, pack: { reach: r, marks, photos: ph } })); replace({ id: 'maps' }); } catch (e) { fail(e); setBusy(false); } };
  return <Page class="offl"><Head /><div class="body"><h1>{t('plan.offline')}</h1><p class="lead">{plan.current().name}</p>
    <div class="nums" aria-live="polite"><Num v={map === null ? '…' : two(total)} label={t('off.total')} />{free !== undefined && <Num v={two(free)} label={t('off.free')} />}</div>
    {tight ? <div class="warnbox" role="alert"><Icon n="warn" /><b>{t('off.full')}</b></div> : free !== undefined && map !== null && <p class="grade"><Icon n="check" s={20} />{t('off.fits')}</p>}
    {old && <p class="mut">{t('off.again', { d: day(old.updated || old.created), b: bytes(old.bytes) })}</p>}
    <div class="rows"><Row icon="map" title={t('off.map')} sub={t(area.maxzoom < 14 ? 'off.coarse' : 'off.mapSub', { d: join(distance(STRIP)) })} value={map === null ? '…' : bytes(map)} /></div>
    <h2>{t('off.reach')}</h2><Seg wide label={t('off.reach')} value={String(r)} items={REACHES.map((m) => [String(m), m ? join(distance(m)).replace(/[.,]0(?=\u00a0)/, '') : t('off.none')])} onChange={(v) => { reach.value = +v; }} />
    <div class="rows"><Row icon="hut" title={`${t('off.places')}: ${got.places.length.toLocaleString(locale())}`} sub={counting ? <><i class="spin" /> {t('off.count', { a: cells.n, b: cells.of })}</> : kinds.map(([k, n]) => `${t(`kind.${k}`)} ${n}`).join(', ')} value={bytes(text)} /></div>
    {!counting && cells.bad > 0 && <div class="warnbox"><Icon n="warn" /><div><b>{t('miss.cells', { n: cells.bad })}</b><button type="button" class="link" onClick={() => setRound(round + 1)}>{t('retry')}</button></div></div>}
    <h2>{t('off.marks')}</h2>{marks.length ? <ul class="mks">{marks.map((p) => <li key={p.id}><button type="button" onClick={() => go({ id: 'place', place: p })}><b>{title(p)}</b><em>{facts(p).join(', ')}</em></button><Round icon="close" kind="ghost" label={`${t('delete')}: ${title(p)}`} onClick={() => plan.toggleMark(p)} /></li>)}</ul> : <p class="mut">{t('off.marksSub')}</p>}
    <Btn kind="sand" class="full" icon="mark" onClick={() => { plan.marking.value = 'offline'; go({ id: 'plan' }); }}>{t('off.pick')}</Btn>
    <div class="rows gap"><Toggle title={t('off.photos')} sub={t('off.photosSub', { n: pics, b: bytes(most * PHOTO_SHARE) })} on={ph} onChange={(v) => { photos.value = v; }} /></div>
    <Btn class="full" icon="download" busy={busy} disabled={tight} onClick={save}>{t('save')}</Btn><p class="mut">{t('off.not')}</p></div></Page>;
}
