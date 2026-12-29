import type { ButtonHTMLAttributes, ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Icon, type IconName } from './icons';
import { back, closeDialog, dialog, toast } from './nav';
import { MIN_PASSWORD } from '../lib/seal';
import { LANGS, t } from '../lib/i18n';
import { CODES, set, settings, type Lang } from '../lib/settings';
import type { Pair } from '../lib/units';

type Kids = { children?: ComponentChildren };
export const Btn = ({ icon, kind = 'dark', children, busy, ...p }: { icon?: IconName; kind?: 'dark' | 'sand' | 'plain' | 'red'; busy?: boolean } & Kids & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'icon'> & { class?: string }) => <button type="button" {...p} class={`btn ${kind} ${p.class ?? ''}`} aria-busy={busy || undefined} disabled={p.disabled || busy}>{busy ? <i class="spin" /> : icon && <Icon n={icon} s={20} />}{children && <span>{children}</span>}</button>;
export const Round = ({ icon, label, kind = '', ...p }: { icon: IconName; label: string; kind?: string; onClick?: (e: MouseEvent) => void; disabled?: boolean; pressed?: boolean }) => <button type="button" class={`round ${kind}`} aria-label={label} title={label} aria-pressed={p.pressed} disabled={p.disabled} onClick={p.onClick}><Icon n={icon} /></button>;
export const Num = ({ v, label, big }: { v: Pair | string; label?: string; big?: boolean }) => { const [a, b] = typeof v === 'string' ? [v, ''] : v; return <div class={`num ${big ? 'big' : ''}`}><strong>{a}{b && <small>{b}</small>}</strong>{label && <span>{label}</span>}</div>; };
export const Seg = <T extends string>({ value, items, onChange, label, wide }: { value: T; items: [T, string][]; onChange: (v: T) => void; label: string; wide?: boolean }) => <div class={`seg ${wide ? 'wide' : ''} ${items.length > 4 ? 'many' : ''}`} role="radiogroup" aria-label={label}>{items.map(([k, x]) => <button type="button" role="radio" aria-checked={k === value} onClick={() => onChange(k)} key={k}>{x}</button>)}</div>;
export const Row = ({ title, sub, children, onClick, icon, value }: { title: ComponentChildren; sub?: ComponentChildren; onClick?: () => void; icon?: IconName; value?: ComponentChildren } & Kids) => {
  const c = <>{icon && <i class="ric"><Icon n={icon} s={20} /></i>}<span class="rt"><b>{title}</b>{sub && <em>{sub}</em>}</span>{value !== undefined && <span class="rv">{value}</span>}{children}{onClick && !children && <Icon n="next" s={17} />}</>; return onClick ? <button type="button" class="row" onClick={onClick}>{c}</button> : <div class="row">{c}</div>;
};
export const Toggle = ({ title, sub, on, onChange }: { title: string; sub?: string; on: boolean; onChange: (v: boolean) => void }) => <label class="row tog"><span class="rt"><b>{title}</b>{sub && <em>{sub}</em>}</span><input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.currentTarget.checked)} /></label>;
export const Head = ({ title, right, tone = '' }: { title?: string; right?: ComponentChildren; tone?: string }) => <header class={`head ${tone}`}><Round icon="back" label={t('back')} onClick={() => { back(); }} />{title && <h1>{title}</h1>}<span class="sp" />{right}</header>;
export const Page = ({ children, class: c = '' }: Kids & { class?: string }) => { const r = useRef<HTMLElement>(null); useEffect(() => { r.current?.focus({ preventScroll: true }); }, []); return <main ref={r} tabIndex={-1} class={`page ${c}`}>{children}</main>; };
export const Empty = ({ icon, children, action }: Kids & { icon: IconName; action?: ComponentChildren }) => <div class="empty"><Icon n={icon} s={34} w={1.5} /><p>{children}</p>{action}</div>;

type Stop = 'low' | 'half' | 'full';
const stops = new Map<string, Stop>();
/** Bottom sheet with three heights: a low bar with the key figures, half and full. It stays where it is left, also after a visit to another page. */
export function Sheet({ children, half = 52, name, onHeight, foot }: Kids & { half?: number; name: string; onHeight?: (px: number) => void; foot?: ComponentChildren }) {
  const [at, setAt] = useState<Stop>(stops.get(name) ?? 'half'), [drag, setDrag] = useState<number | null>(null), [low, setLow] = useState(170), from = useRef(0), el = useRef<HTMLElement>(null), inner = useRef<HTMLDivElement>(null);
  const to = (s: Stop) => { stops.set(name, s); setAt(s); if (s === 'low') inner.current?.scrollTo(0, 0); };
  // low bar: as tall as the title and, once there is a route, its figures
  useLayoutEffect(() => { const i = inner.current, e = i?.querySelector<HTMLElement>(':scope > .nums') ?? i?.querySelector<HTMLElement>(':scope > h1'); if (!i || !e || !el.current) return; const h = Math.min(innerHeight * .5, Math.round(e.offsetTop + e.offsetHeight + parseFloat(getComputedStyle(el.current).paddingBottom) + 12)); if (Math.abs(h - low) > 1) setLow(h); });
  const px = (s: Stop) => s === 'low' ? low : innerHeight * (s === 'full' ? 88 : half) / 100, css = at === 'low' ? `${low}px` : `${at === 'full' ? 88 : half}dvh`, order: Stop[] = ['low', 'half', 'full'];
  useEffect(() => { onHeight?.(px(at)); }, [at, half, low]);
  const end = (y: number) => { const d = y - from.current; setDrag(null); if (Math.abs(d) < 6) return to(at === 'half' ? 'full' : 'half'); if (Math.abs(d) < 30) return;
    const h = px(at) - d, near = order.reduce((a, b) => Math.abs(px(b) - h) < Math.abs(px(a) - h) ? b : a), i = order.indexOf(at); to(near === at ? order[Math.max(0, Math.min(2, i + (d < 0 ? 1 : -1)))] : near); };
  const step = (n: number) => to(order[Math.max(0, Math.min(2, order.indexOf(at) + n))]);
  return <section ref={el} class={`sheet ${at} ${drag !== null ? 'drag' : ''}`} style={{ height: `clamp(${Math.min(low, 110)}px, calc(${css} - ${drag ?? 0}px), 88dvh)` }}>
    <button type="button" class="grip" aria-label={t(at === 'full' ? 'close' : 'more')} aria-expanded={at !== 'low'} onPointerDown={(e) => { from.current = e.clientY; setDrag(0); e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (drag !== null) setDrag(e.clientY - from.current); }} onPointerUp={(e) => end(e.clientY)} onPointerCancel={() => setDrag(null)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); to(at === 'half' ? 'full' : 'half'); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); step(e.key === 'ArrowUp' ? 1 : -1); } }}><i /></button>
    <div class="inner" ref={inner} inert={at === 'low'}>{children}</div>{foot && at !== 'low' && <div class="foot">{foot}</div>}
  </section>;
}
export function Dialogs() {
  const d = dialog.value, r = useRef<HTMLDialogElement>(null), i = useRef<HTMLInputElement>(null), j = useRef<HTMLInputElement>(null), [err, setErr] = useState(''), [show, setShow] = useState(false);
  const secret = () => { const v = i.current!.value; if (d!.secret === 'new') { if (v.length < MIN_PASSWORD) return setErr(t('backup.short')); if (v !== j.current!.value) return setErr(t('backup.differ')); } if (v) closeDialog(v); };
  useEffect(() => { setErr(d?.error ?? ''); setShow(false); if (d && !r.current!.open) { r.current!.showModal(); i.current?.select(); } else if (!d && r.current?.open) r.current.close(); }, [d]);
  return <dialog ref={r} onCancel={(e) => { e.preventDefault(); closeDialog(null); }} onClick={(e) => { if (e.target === r.current) closeDialog(null); }} aria-label={d?.title}>{d && <form method="dialog" onSubmit={(e) => { e.preventDefault(); if (d.secret) return secret(); closeDialog(d.input !== undefined ? i.current!.value.trim() || d.input : 'ok'); }}>
    <h2>{d.title}</h2>{d.text && <p>{d.text}</p>}{d.input !== undefined && <input ref={i} class="field" defaultValue={d.input} aria-label={d.inputLabel ?? d.title} maxLength={120} />}
    {d.secret && <><label class="pw">{t('backup.pw')}<input ref={i} class="field" type={(show ? 'text' : 'password') as 'password'} autocomplete={d.secret === 'new' ? 'new-password' : 'current-password'} autocapitalize="off" spellcheck={false} /></label>{d.secret === 'new' && <label class="pw">{t('backup.again')}<input ref={j} class="field" type={(show ? 'text' : 'password') as 'password'} autocomplete="new-password" autocapitalize="off" spellcheck={false} /></label>}<label class="pws"><input type="checkbox" checked={show} onChange={(e) => setShow(e.currentTarget.checked)} />{t('backup.show')}</label>{err && <p class="bad" role="alert">{err}</p>}</>}
    <div class="acts"><button type="submit" class={`btn ${d.danger ? 'red' : 'dark'}`}><span>{d.ok}</span></button>{d.second && <Btn kind="sand" onClick={() => closeDialog('second')}>{d.second}</Btn>}<Btn kind="plain" onClick={() => closeDialog(null)}>{t('cancel')}</Btn></div></form>}</dialog>;
}
export const Toasts = () => <div class="toasts" role="status" aria-live="polite">{toast.value && <div class="toast"><span>{toast.value.text}</span>{toast.value.action && <button type="button" onClick={() => { toast.value?.run?.(); toast.value = null; }}>{toast.value.action}</button>}</div>}</div>;
/** Names stay in their own language, so everyone finds theirs whatever is set now. */
export const LangSelect = () => <select class="field ls" aria-label={`${t('set.lang')} / Language`} value={settings.value.lang} onChange={(e) => set({ lang: e.currentTarget.value as Lang | 'auto' })}><option value="auto">{t('set.auto')}</option>{CODES.map((l) => <option value={l} lang={l} key={l}>{LANGS[l][0]}</option>)}</select>;
