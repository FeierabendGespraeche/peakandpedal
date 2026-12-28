import { useEffect, useRef, useState } from 'preact/hooks';
import { DASH, PIN } from '../map/pmap';
import { Icon, sportIcon } from './icons';
import { t } from '../lib/i18n';
import { set, settings } from '../lib/settings';
import { distance, height, hours, join } from '../lib/units';
import { facts, LONG, timeOf, wantsFacts } from '../data/trails';
import type { Sport, Trail } from '../types';

export const KINDS = ['hut', 'shelter', 'water', 'food', 'transit', 'peak', 'view', 'medical', 'toilet', 'camp', 'bike', 'nature', 'guide'] as const;
/** Shows and hides places on the map. The first button does it for all of them at once. */
export function KindChips() {
  const h = settings.value.hidden, all = !KINDS.some((k) => h.includes(k)), none = KINDS.every((k) => h.includes(k));
  return <div class="chips" role="group" aria-label={t('plan.along')}><button type="button" class="chip all" aria-pressed={all} onClick={() => set({ hidden: all ? [...KINDS] : [] })}><Icon n={none ? 'eyeoff' : 'eye'} s={18} />{t('kind.all')}</button>{KINDS.map((k) => <button type="button" class="chip" aria-pressed={!h.includes(k)} onClick={() => set({ hidden: h.includes(k) ? h.filter((x) => x !== k) : [...h, k] })} key={k}><i style={{ background: PIN[k] }} />{t(`kind.${k}`)}</button>)}</div>;
}
/** The line exactly as the map draws it on this ground. */
export const LineSample = ({ s, color = '#c8371f' }: { s: string; color?: string }) => <svg class="lsm" width="40" height="8" viewBox="0 0 40 8" aria-hidden="true"><path d="M3 4h34" stroke={color} stroke-width="4" stroke-linecap="round" stroke-dasharray={DASH[s]?.map((x) => x * 4).join(' ')} /></svg>;

/** Length, climb and time with small symbols. */
export function TrailFacts({ x, busy }: { x: Trail; busy?: boolean }) {
  const d = timeOf(x); return <span class="tf">{!!x.distance && <span><Icon n="length" s={15} />{join(distance(x.distance))}</span>}{x.up !== undefined && <span><Icon n="rise" s={15} />{join(height(x.up))}</span>}{d !== undefined && <span><Icon n="clock" s={15} />{`${hours(d)} h`}</span>}{busy && wantsFacts(x) && <i class="spin" />}</span>;
}
export const TrailIcon = ({ x }: { x: Trail }) => <i class="ric" role="img" aria-label={t(x.fit[0] ? `sport.${x.fit[0]}` : 'map.bike')}><Icon n={x.fit[0] ? sportIcon(x.fit[0]) : 'bike'} s={23} /></i>;
const BIKES: Sport[] = ['road', 'gravel', 'mtb'], ORDER: Sport[] = ['hike', 'run', 'mtb', 'gravel', 'road', 'ski'];
const suit = (x: Trail, s: Sport) => x.fit.length ? x.fit.includes(s) : BIKES.includes(s);
/** Marked trails nearby. Climb and time of the rows in view are worked out while people read. */
export function TrailList({ list, onChange, onPick }: { list: Trail[]; onChange: (l: Trail[]) => void; onPick: (x: Trail) => void }) {
  const [only, setOnly] = useState<Sport | ''>(''), [busy, setBusy] = useState(false), box = useRef<HTMLUListElement>(null), now = useRef(list), run = useRef(false), off = useRef(false), failed = useRef(new Set<string>()); now.current = list;
  const work = async () => {
    if (run.current) return; run.current = true; setBusy(true);
    while (!off.current) {
      const b = box.current?.parentElement?.getBoundingClientRect(); if (!b) break; const seen = [...box.current!.querySelectorAll<HTMLElement>('li[data-id]')].filter((e) => { const r = e.getBoundingClientRect(); return r.bottom > b.top && r.top < b.bottom + 120; }).map((e) => e.dataset.id!);
      const next: Trail[] = []; let sum = 0; for (const x of now.current) if (seen.includes(x.id) && wantsFacts(x) && !failed.current.has(x.id) && next.length < 6 && (!next.length || sum + x.distance! < LONG * 1.5)) { next.push(x); sum += x.distance!; } if (!next.length) break;
      try { const got = new Map((await facts(next)).map((x) => [x.id, x])); if (off.current) return; onChange(now.current.map((x) => got.get(x.id) ?? x)); await new Promise((ok) => setTimeout(ok, 50)); } catch { next.forEach((x) => failed.current.add(x.id)); }
    }
    run.current = false; if (!off.current) setBusy(false);
  };
  useEffect(() => { work(); }, [only]); useEffect(() => () => { off.current = true; }, []);
  useEffect(() => { const p = box.current?.parentElement; let x: ReturnType<typeof setTimeout>; const f = () => { clearTimeout(x); x = setTimeout(work, 250); }; p?.addEventListener('scroll', f, { passive: true }); return () => { clearTimeout(x); p?.removeEventListener('scroll', f); }; }, []);
  const there = ORDER.filter((s) => list.some((x) => suit(x, s))), rows = only ? list.filter((x) => suit(x, only)) : list;
  return <>{there.length > 1 && <div class="chips sp tight" role="radiogroup" aria-label={t('go.title')}><button type="button" class="chip big" role="radio" aria-checked={!only} onClick={() => setOnly('')}>{t('kind.all')}</button>{there.map((s) => <button type="button" class="chip big" role="radio" aria-checked={only === s} onClick={() => setOnly(s)} key={s}><Icon n={sportIcon(s)} s={19} />{t(`sport.${s}`)}</button>)}</div>}
    <ul ref={box}>{rows.map((x) => <li key={x.id} data-id={x.id}><button type="button" class="tr" onClick={() => onPick(x)}><TrailIcon x={x} /><span class="rt"><b>{x.name}</b><TrailFacts x={x} busy={busy && !failed.current.has(x.id)} /></span>{x.fit.length > 1 && <span class="also">{x.fit.slice(1).map((s) => <i role="img" aria-label={t(`sport.${s}`)} key={s}><Icon n={sportIcon(s)} s={18} /></i>)}</span>}</button></li>)}</ul></>;
}
