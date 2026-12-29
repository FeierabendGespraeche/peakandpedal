import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Place } from '../types';
import { Btn, Head, Page, Row } from '../ui/kit';
import { Icon } from '../ui/icons';
import { go } from '../ui/nav';
import { t } from '../lib/i18n';
import { coordinates, distance, height, join, span } from '../lib/units';
import { dist } from '../lib/geo';
import { settings } from '../lib/settings';
import { fix, showPosition } from '../rec/recorder';
import { forNight, storedPlaces } from '../data/places';
import { landAt, landName, landsNear, NUMBERS, numbersAt, POLICE_FIRST } from '../data/land';
import { elevation } from '../map/tiles';
import { awake, call, sms } from '../lib/device';
import { facts, title } from './Place';

export function SosPage() {
  const f = fix.value, [ele, setEle] = useState<number | undefined>(f?.ele), [near, setNear] = useState<Place[] | null>(null), [sig, setSig] = useState(false), [now, setNow] = useState(Date.now());
  useEffect(() => { showPosition(); awake(true); const x = setInterval(() => setNow(Date.now()), 5000); return () => { clearInterval(x); awake(false); }; }, []);
  const key = f ? `${f.lng.toFixed(3)},${f.lat.toFixed(3)}` : ''; useEffect(() => { if (!f) return; elevation(f.lng, f.lat).then((e) => setEle(e ?? f.ele)).catch(() => setEle(f.ele)); const d = .16; storedPlaces([f.lng - d * 1.45, f.lat - d, f.lng + d * 1.45, f.lat + d]).then((r) => r.places.filter((p) => p.kind === 'hut' || p.kind === 'shelter' || p.tags.emergency === 'phone').sort((a, b) => dist(f, a) - dist(f, b))).then((all) => { const night = all.filter((p) => p.kind !== 'shelter' || forNight(p)).slice(0, 5), roof = all.filter((p) => !night.includes(p) && p.kind === 'shelter' && !forNight(p)).slice(0, 2); setNear([...night, ...roof].sort((a, b) => dist(f, a) - dist(f, b))); }); }, [key]);
  const co = f ? coordinates(f.lat, f.lng) : null, body = f ? t('sos.smsText', { coords: coordinates(f.lat, f.lng, 'dd').join(' '), ele: join(height(ele)), url: `https://www.openstreetmap.org/?mlat=${f.lat}&mlon=${f.lng}#map=16/${f.lat}/${f.lng}` }) : '';
  const c = settings.value.center, at_ = f ?? { lng: c[0], lat: c[1] }, land = useMemo(() => landAt(at_.lng, at_.lat), [key]), lines = numbersAt(land, at_.lng, at_.lat), main = lines[0], near_ = useMemo(() => f ? landsNear(f.lng, f.lat).filter((x) => NUMBERS[x][0].num !== main.num) : [], [key]), name = land ? landName(land) : '';
  return <Page class="sos"><div class="red"><Head tone="light" /><p>{t(main.key === 'eu' ? 'num.call' : `num.${main.key}`)}</p><button type="button" class={`n140 ${main.num.length > 4 ? 'xl' : main.num.length > 3 ? 'l' : ''}`} onClick={() => call(main.dial ?? main.num)} aria-label={`${t(`num.${main.key}`)}: ${main.num}`}><strong>{main.num}</strong><i><Icon n="phone" s={28} /></i></button><p>{!land ? t('sos.unknown') : f ? t('sos.in', { land: name }) : t('sos.guess', { land: name })}</p>{(main.key === 'eu' || main.key === 'call') && land && <p class="small">{t(POLICE_FIRST.includes(land) ? 'sos.police' : 'sos.say112')}</p>}
    {lines.length > 1 && <div class="pair">{lines.slice(1).map((l) => <button type="button" class="btn deep" onClick={() => call(l.dial ?? l.num)} key={l.num}><span>{t(`num.${l.key}`)}<br /><b class="nm">{l.num}</b></span></button>)}</div>}{near_.map((x) => <p class="small" key={x}>{t('sos.border', { land: landName(x), num: NUMBERS[x][0].num })}</p>)}</div>
    <div class="body"><p class="mut">{t('sos.say')}</p>{co ? <><p class="coord nm">{co[0]}{co[1] && <><br />{co[1]}</>}</p><p>{ele !== undefined && <b>{join(height(ele))}. </b>}{t(now - f!.t < 60e3 ? 'sos.now' : 'sos.age', { t: span((now - f!.t) / 1000), d: join(distance(f!.acc)) })}</p></> : <p class="coord wait"><i class="spin" />{t('sos.noFix')}</p>}
      <div class="col"><Btn kind="sand" icon="message" disabled={!f} onClick={() => sms(settings.value.contacts.map((c) => c.phone), body)}>{t('sos.sms')}</Btn><Btn icon="light" onClick={() => setSig(true)}>{t('sos.signal')}</Btn></div><p class="mut">{t('sos.signalText')}</p>
      <h2>{t('sos.near')}</h2>{near && !near.length && <p class="mut">{t('sos.none')}</p>}<div class="rows">{near?.map((p) => <Row icon={p.kind === 'hut' ? 'hut' : p.kind === 'shelter' ? 'shelter' : 'phone'} title={title(p)} sub={facts(p).slice(0, 2).join(', ')} value={<span class="nm">{f && join(distance(dist(f, p)))}<br /><small>{t('sos.straight')}</small></span>} onClick={() => go({ id: 'place', place: p })} key={p.id} />)}</div></div>
    {sig && <Signal onStop={() => setSig(false)} />}</Page>;
}
/** Alpine distress signal: six times a minute, then a minute of rest. */
function Signal({ onStop }: { onStop: () => void }) {
  const [on, setOn] = useState(false), b = useRef<HTMLButtonElement>(null);
  useEffect(() => { b.current?.focus(); let ctx: AudioContext | null = null; try { ctx = new AudioContext(); } catch { /* light only */ } const t0 = Date.now(), beep = () => { if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 2700; g.gain.value = .9; o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 1.6); }; let last = -1; const tick = () => { const s = (Date.now() - t0) / 1000 % 120, k = Math.floor(s / 10), lit = s < 60 && s % 10 < 1.6; setOn(lit); if (lit && k !== last) { last = k; beep(); } if (s >= 60) last = -1; }; tick(); const x = setInterval(tick, 100); return () => { clearInterval(x); ctx?.close(); }; }, []);
  return <div class={`signal ${on ? 'lit' : ''}`} role="alertdialog" aria-label={t('sos.signal')}><button ref={b} type="button" class="btn sand" onClick={onStop}><span>{t('sos.stop')}</span></button></div>;
}
