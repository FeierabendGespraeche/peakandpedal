import { useEffect, useMemo, useState } from 'preact/hooks';
import { useSignalEffect } from '@preact/signals';
import type { Sport, TrackPoint, Waypoint } from '../types';
import { mainMap } from '../map/main';
import { iconSvg, pinEl } from '../map/pmap';
import { Btn, Num, Round, Sheet, Toggle } from '../ui/kit';
import { Icon, sportIcon } from '../ui/icons';
import { KindChips, LineSample } from '../ui/parts';
import { MarkBtn, MarkMode } from '../ui/marking';
import { Ideas } from '../ui/ideas';
import { Search } from '../ui/search';
import { Profile, type Mark } from '../ui/profile';
import { ask, fail, go, say } from '../ui/nav';
import { t } from '../lib/i18n';
import { distance, height, hours, isoDay, join, span, temperature, time } from '../lib/units';
import { climb, cumulative, duration, pointAt } from '../lib/geo';
import { set, settings } from '../lib/settings';
import { longestGap } from '../data/along';
import { steep } from '../data/avalanche';
import { Avalanche } from '../ui/avalanche';
import { Mountain } from '../ui/mountain';
import { Warnings } from '../ui/warnings';
import { at, forecast, risk, type Forecast } from '../data/weather';
import { highest, riskText, window_ } from '../data/upkeep';
import { askNotify } from '../lib/device';
import { fix, position, problem } from '../rec/recorder';
import { startTour } from './GoTab';
import { facts, title } from './Place';
import * as plan from './planner';

export const SPORTS: Sport[] = ['hike', 'run', 'mtb', 'gravel', 'road', 'ski'];
export const Sports = ({ value, onChange }: { value: Sport; onChange: (s: Sport) => void }) => <div class="chips sp" role="radiogroup" aria-label={t('go.title')}>{SPORTS.map((s) => <button type="button" class="chip big" role="radio" aria-checked={s === value} onClick={() => onChange(s)} key={s}><Icon n={sportIcon(s)} s={19} />{t(`sport.${s}`)}</button>)}</div>;
const pad = (h: number) => ({ top: 130, bottom: h + 30, left: 44, right: 44 });

export function PlanTab() {
  const m = mainMap.value, via = plan.via.value, goal = plan.goal.value, [find, setFind] = useState<plan.Slot | null>(null), pts = plan.points.value, sums = plan.sums.value, way = plan.onWay.value, [sheet, setSheet] = useState(innerHeight * .5), [hover, setHover] = useState<number | null>(null), cum = useMemo(() => cumulative(pts), [pts]);
  useSignalEffect(() => { const M = mainMap.value; if (!M) return; const v = plan.via.value; M.setLine('route', plan.points.value, plan.info.value.parts); M.setMarks([...v.map((w, i) => { const last = i === v.length - 1 && i > 0, el = pinEl(i === 0 ? 'start' : last ? 'end' : 'via', i === 0 ? iconSvg('go') : last ? iconSvg('check') : String(i)); el.setAttribute('aria-label', t(i === 0 ? 'plan.start' : last ? 'plan.end' : 'plan.via')); return { ...w, el, drag: (l: [number, number]) => plan.movePoint(i, { lng: l[0], lat: l[1] }) }; }), ...(plan.goal.value ? [{ ...plan.goal.value, el: Object.assign(pinEl('end', iconSvg('check')), { ariaLabel: t('plan.end') }), drag: (l: [number, number]) => { plan.goal.value = { lng: l[0], lat: l[1] }; } }] : []), ...(plan.fixed.value ? [{ ...plan.points.value[0], el: pinEl('start', iconSvg('go')) }, { ...plan.points.value[plan.points.value.length - 1], el: pinEl('end', iconSvg('check')) }] : [])]); });
  useEffect(() => { if (m && pts.length > 1) m.fit(pts, pad(Math.min(sheet, innerHeight * .6))); }, [pts, m]);
  useEffect(() => { if (!m || pts.length < 2) return; if (hover === null) m.setLine('done', []); else { const q = pointAt(pts, cum, hover), i = Math.max(1, cum.findIndex((c) => c >= hover)); m.setLine('done', [...pts.slice(0, i), q]); } }, [hover]);
  useEffect(() => () => { mainMap.value?.setMarks([]); mainMap.value?.setLine('route', []); mainMap.value?.setLine('done', []); }, []);
  const where = async () => { if (!fix.value) say(t('rec.wait')); const f = await position(); if (!f) { say(t(problem.value === 'denied' ? 'rec.denied' : 'rec.gpsOff')); return null; } return { lng: f.lng, lat: f.lat, name: t('plan.here') }; };
  const here = async () => { const w = await where(); if (w) plan.addStart(w); };
  const put = (s: plan.Slot, w: Waypoint) => { plan.setPoint(s, w); setFind(null); const all = [...plan.via.value, ...(plan.goal.value ? [plan.goal.value] : [])]; if (all.length > 1) m?.fit(all, pad(Math.min(sheet, innerHeight * .6))); else m?.map.easeTo({ center: [w.lng, w.lat], zoom: Math.max(12.5, m.map.getZoom()), offset: [0, -Math.min(sheet, innerHeight * .6) / 2 + 40], duration: 700 }); };
  const slotName = (s: plan.Slot) => t(s === 'start' || s === 0 ? 'plan.start' : s === 'end' || s === via.length - 1 ? 'plan.end' : 'plan.via');
  const rows: { w: Waypoint | null; slot: plan.Slot }[] = [...(via.length ? via.map((w, i) => ({ w, slot: i })) : [{ w: null, slot: 'start' as const }]), ...(via.length < 2 ? [{ w: goal, slot: 'end' as const }] : [])];
  const save = async () => { const n = await ask({ title: t('plan.nameAsk'), input: plan.current().name, inputLabel: t('name'), ok: t('save') }); if (!n) return; try { await plan.save(n); say(t('plan.saved')); if (plan.date.value) askNotify(); } catch (e) { fail(e); } };
  const has = pts.length > 1, stops = way.filter((x) => ['hut', 'shelter', 'water', 'food', 'peak', 'transit'].includes(x.place.kind)), food = has ? longestGap(sums.d, way, ['hut', 'food']) : null, water = has ? longestGap(sums.d, way, ['water', 'hut', 'food']) : null, foot = ['hike', 'run', 'ski'].includes(plan.sport.value), gapT = food ? part(food.from, food.to) : 0;
  function part(a: number, b: number) { const i = Math.max(0, cum.findIndex((c) => c >= a)), j = cum.findIndex((c) => c >= b), c = climb(pts.slice(i, j < 0 ? undefined : j + 1)); return duration(b - a, c.up, c.down, plan.sport.value, settings.value.fitness); }
  const marks: Mark[] = stops.filter((x) => x.place.kind === 'hut' || x.place.kind === 'shelter').map((x) => ({ at: x.at, label: title(x.place), kind: 'spot' }));
  const surf = Object.entries(plan.info.value.surface).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]), all = surf.reduce((a, [, v]) => a + v, 0);
  if (plan.marking.value) return <MarkMode />;
  return <div class="over"><div class="top right">{has && <Btn icon="mark" onClick={() => { plan.marking.value = 'plan'; }}>{t('off.mark')}{plan.marks.value.length > 0 && ` (${plan.marks.value.length})`}</Btn>}{has ? <Round icon="import" kind="dark" label={t('plan.import')} onClick={() => go({ id: 'import' })} /> : <Btn icon="import" onClick={() => go({ id: 'import' })}>{t('plan.import')}</Btn>}</div><KindChips />
    <Sheet name="plan" screen top={has} onHeight={setSheet} foot={has ? <div class="pair"><Round icon="share" label={t('share')} kind="sand" onClick={async () => { try { const r = await plan.save(); go({ id: 'share', route: r.id }); } catch (e) { fail(e); } }} /><Btn kind="sand" onClick={save}>{t('save')}</Btn><Btn icon="go" onClick={() => startTour(plan.current())}>{t('plan.start.go')}</Btn></div> : undefined}>
      <h1>{plan.name.value || t('plan.title')}</h1>
      {!has && !via.length && !goal && <p class="lead">{t('plan.hint')}</p>}
      {has && <div class="nums"><Num v={distance(sums.d)} label={t('set.dist')} /><Num v={height(sums.up)} label={t('plan.up')} /><Num v={height(sums.down)} label={t('plan.down')} /><Num v={[hours(sums.t), 'h']} label={t('plan.time')} /></div>}
      {!plan.fixed.value && <><ol class="via">{rows.map(({ w, slot }, i) => <li key={w ? `${i}-${w.lng}` : slot}><i class={i === 0 ? 'a' : i === rows.length - 1 ? 'z' : ''} /><button type="button" class="vp" onClick={() => setFind(slot)}><em>{slotName(slot)}</em>{w ? <b>{w.name || t('one.point')}</b> : <span>{t('plan.find')}</span>}</button>{w && slot !== 'end' && i > 0 && <Round icon="up" label={t('plan.moveUp')} kind="ghost" onClick={() => plan.raisePoint(i)} />}{w ? <Round icon="close" label={t('plan.remove')} kind="ghost" onClick={() => slot === 'end' ? (plan.goal.value = null) : plan.removePoint(i)} /> : <Icon n="search" s={20} />}</li>)}</ol>
        {via.length > 1 && <button type="button" class="addv" onClick={() => setFind('stop')}><Icon n="plus" s={19} />{t('plan.via')}</button>}</>}
      <Sports value={plan.sport.value} onChange={plan.setSport} />
      {foot && !plan.fixed.value && via.length > 0 && <Toggle title={t('plan.alpine')} sub={t(settings.value.alpine ? 'plan.alpineOn' : 'plan.alpineOff')} on={settings.value.alpine} onChange={(alpine) => { set({ alpine }); plan.recalc(); }} />}
      {plan.busy.value && <p class="wait" role="status"><i class="spin" />{t('plan.calc')}</p>}
      {plan.error.value && <div class="warnbox" role="alert"><Icon n="warn" /><div><b>{plan.error.value}</b>{via.length > 1 && <button type="button" class="link" onClick={() => plan.drawDirect()}>{t('plan.direct')}</button>}<button type="button" class="link" onClick={plan.recalc}>{t('retry')}</button></div></div>}
      {plan.isDirect.value && <div class="warnbox"><Icon n="warn" /><b>{t('plan.isDirect')}</b></div>}
      {(has || via.length > 0 || goal) && <div class="acts2">{!plan.fixed.value && <button type="button" onClick={here}><Icon n="locate" s={19} />{t('plan.here')}</button>}{has && <button type="button" onClick={plan.reverse}><Icon n="swap" s={19} />{t('plan.reverse')}</button>}{via.length > 1 && <button type="button" onClick={plan.closeLoop}><Icon n="loop" s={19} />{t('plan.loop')}</button>}<button type="button" onClick={plan.clear}><Icon n="trash" s={19} />{t('plan.clear')}</button></div>}
      {!has && via.length < 2 && <Ideas sport={plan.sport.value} />}
      {has && <>
        <h2>{t('plan.profile')}</h2><Profile points={pts} marks={marks} onPick={setHover} sport={plan.sport.value} zones />
        {all > 0 && <><h2>{t('plan.surface')}</h2><div class="surf" aria-hidden="true">{surf.map(([k, v]) => <i class={k} style={{ flex: v }} key={k} />)}</div><ul class="leg gl">{surf.map(([k, v]) => <li key={k}><i class={k} /><LineSample s={k} />{t(`surface.${k}`)} {Math.round(v / all * 100)} %</li>)}</ul></>}
        {(plan.info.value.sac ?? 0) > 0 && foot && <p class={`grade g${plan.info.value.sac}`}><Icon n="peak" s={20} />{t(`sac.${plan.info.value.sac}`)}</p>}{plan.info.value.ropes && <div class="warnbox"><Icon n="warn" /><b>{t('plan.ropes')}</b></div>}
        <Hurdles />
        {food && food.to - food.from > (foot ? 6000 : 25000) && !plan.wayMissing.value && <p class="tipb"><Icon n="food" s={20} />{t('plan.gapFood', { d: join(distance(food.to - food.from)), t: span(gapT) })}</p>}
        {water && water.to - water.from > (foot ? 6000 : 25000) && !plan.wayMissing.value && <p class="tipb"><Icon n="water" s={20} />{t('plan.gapWater', { d: join(distance(water.to - water.from)) })}</p>}
        <Weather />
        <Warnings route={pts} />
        <Peak pts={pts} />
        {pts.some((p, i) => i % 10 === 0 && steep(p.lng, p.lat, p.ele)) && <Avalanche route={pts} />}
        {stops.length > 0 && <><h2>{t('plan.along')}</h2><ol class="way">{stops.slice(0, 60).map((x) => <li key={x.place.id}><button type="button" onClick={() => go({ id: 'place', place: x.place })}><i class={x.place.kind} /><span><b>{title(x.place)}</b><em>{facts(x.place).join(', ')}</em></span><span class="nm"><b>{join(distance(x.at))}</b><em>{span(part(0, x.at))}</em></span></button><MarkBtn p={x.place} /></li>)}</ol></>}
        {plan.wayMissing.value && <p class="mut">{t('plan.unknownArea')}</p>}
        <Btn kind="sand" class="full" icon="download" onClick={() => go({ id: 'offline' })}>{t('plan.offline')}</Btn>
      </>}
    </Sheet>{find !== null && <Search title={slotName(find)} hint={t('plan.find')} onClose={() => setFind(null)} onTake={(h) => put(find, { lng: h.lng, lat: h.lat, name: h.name })} onHere={async () => { const w = await where(); if (w) put(find, w); }} />}</div>;
}
/** Where one has to stop, push or carry the bike. On foot only fords matter. */
function Hurdles() {
  const foot = ['hike', 'run', 'ski'].includes(plan.sport.value), xs = (plan.info.value.hurdles ?? []).filter((h) => !foot || h.kind === 'ford'), kinds = [...new Set(xs.map((h) => h.kind))]; if (!xs.length) return null;
  return <><h2>{t('plan.hurdles')}</h2><ul class="hd">{kinds.map((k) => { const l = xs.filter((h) => h.kind === k), len = l.reduce((a, h) => a + (h.len ?? 0), 0); return <li key={k}><b>{t(`hurdle.${k}`)}{l.length > 1 && ` × ${l.length}`}{len >= 20 && `, ${join(distance(len))}`}</b><em>{l.slice(0, 8).map((h) => join(distance(h.at))).join(' · ')}{l.length > 8 && ' …'}</em></li>; })}</ul></>;
}
/** Mountain weather for the highest point of the route on the planned day. */
function Peak({ pts }: { pts: TrackPoint[] }) { const top = highest({ points: pts }); return top ? <Mountain lng={top.lng} lat={top.lat} ele={top.ele} date={plan.date.value} /> : null; }
function Weather() {
  const p = plan.points.value, [f, setF] = useState<Forecast | null | 'none'>(null), top = highest({ points: p }), d = plan.date.value; useEffect(() => { let on = true; forecast(top.lng, top.lat, top.ele).then((r) => on && setF(r)).catch(() => on && setF('none')); return () => { on = false; }; }, [top.lng, top.lat]);
  const w = d ? window_(plan.current(), settings.value.fitness) : null, far = w && w[0] > Date.now() + 6.8 * 864e5, r = w && f && f !== 'none' && !far ? risk(f, w[0], w[1]) : null, steps = w && f && f !== 'none' && !far ? Array.from({ length: 6 }, (_, i) => at(f, w[0] + (w[1] - w[0]) * i / 5)).filter((x, i, a) => !!x && a.indexOf(x) === i) : [];
  return <><h2>{t('plan.weather')}</h2><label class="row tog"><span class="rt"><b>{t('plan.date')}</b></span><input class="field dt" type="datetime-local" value={d} min={`${isoDay()}T00:00`} onChange={(e) => { plan.date.value = e.currentTarget.value; if (plan.id.value) plan.save().catch(fail); }} /></label>
    {d && (f === 'none' ? <p class="mut">{t('wx.none')}</p> : far ? <p class="mut">{t('wx.far')}</p> : <>{f && <p class={`grade ${r && r.kind !== 'rain' ? 'g5' : r ? 'g3' : ''}`}><Icon n={r?.kind === 'storm' ? 'storm' : r ? 'warn' : 'check'} s={20} />{r ? riskText(r) : t('wx.fine')}</p>}<div class="wx">{steps.map((h) => h && <div class={h.code >= 95 ? 'bad' : ''} key={h.t}><span>{time(h.t)}</span><strong>{join(temperature(h.temp))}</strong><em>{h.code >= 95 ? <Icon n="storm" s={17} /> : `${Math.round(h.rainP)} %`}</em></div>)}</div><p class="mut">{t('wx.top')}{top.ele !== undefined ? `, ${join(height(top.ele))}` : ''}. {t('wx.source')}</p></>)}</>;
}
