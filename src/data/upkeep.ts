import { signal } from '@preact/signals';
import * as db from '../lib/db';
import { settings } from '../lib/settings';
import { t } from '../lib/i18n';
import { height, speed, time } from '../lib/units';
import { climb, cumulative, duration } from '../lib/geo';
import { cancelNotify, notify } from '../lib/device';
import type { Message, Route } from '../types';
import { mayUpdate } from '../map/tiles';
import { load, settle } from './pack';
import { refreshStored } from './places';
import { forecast, risk, type Risk } from './weather';

export const inbox = signal<Message[]>([]);
export const loadInbox = async () => { inbox.value = (await db.all('messages')).sort((a, b) => b.t - a.t).slice(0, 100); };
export async function post(m: Omit<Message, 'id' | 't' | 'read'> & { id?: string }) { const id = m.id ?? db.uid(), h = await db.get('messages', id); if (h && h.body === m.body) return false; await db.put('messages', { ...m, id, t: Date.now(), read: false }); await loadInbox(); return true; }
export async function readAll() { await db.put('messages', inbox.value.filter((m) => !m.read).map((m) => ({ ...m, read: true }))); await loadInbox(); }

export const riskText = (r: Risk) => r.kind === 'storm' ? t('wx.storm', { t: time(r.t) }) : r.kind === 'gust' ? t('wx.gust', { v: speed(r.value / 3.6, { ...settings.value, speed: 'speed' }).join('\u00a0'), t: time(r.t) }) : t('wx.rain', { t: time(r.t) });
/** Time window of a dated route: from the start until the expected end plus a quarter for breaks. */
export function window_(r: Route, fitness: number): [number, number] | null { if (!r.date) return null; const from = +new Date(r.date), c = climb(r.points), cum = cumulative(r.points); if (!Number.isFinite(from)) return null; return [from, from + duration(cum[cum.length - 1] ?? 0, c.up, c.down, r.sport, fitness) * 1250]; }
export const highest = (r: Pick<Route, 'points'>) => r.points.reduce((a, p) => (p.ele ?? -1e9) > (a.ele ?? -1e9) ? p : a, r.points[0]);
const noteId = (id: string) => 1000 + [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 90000, 7);

/** Thunderstorm check for planned routes. The notification is scheduled for the evening before and the morning. */
export async function checkRoutes(): Promise<number> {
  if (!settings.value.notifyStorm || !navigator.onLine) return 0; let n = 0;
  for (const r of await db.all('routes')) {
    const w = window_(r, settings.value.fitness); if (!w || w[1] < Date.now() || w[0] > Date.now() + 6.5 * 864e5 || r.points.length < 2) continue; const p = highest(r), id = noteId(r.id);
    try { const x = risk(await forecast(p.lng, p.lat, p.ele), w[0], w[1]); if (!x || x.kind === 'rain') { await cancelNotify(id); continue; } const body = t('msg.stormBody', { name: r.name, risk: riskText(x) }), isNew = await post({ id: `wx-${r.id}`, kind: 'storm', title: x.kind === 'storm' ? t('msg.storm') : t('set.storm'), body, link: `plan:${r.id}` }); if (isNew) { n++; const eve = new Date(w[0]); eve.setDate(eve.getDate() - 1); eve.setHours(19, 0, 0, 0); await notify({ id, title: t('msg.storm'), body, link: `plan:${r.id}`, ...(+eve > Date.now() + 6e4 ? { at: eve } : {}) }); } } catch { /* next time */ }
  } return n;
}
/** Weekly refresh of huts, water and saved map areas. Runs when the app opens, at most every six hours. */
export async function upkeep(force = false): Promise<number> {
  const last = await db.kv.get<number>('upkeep') ?? 0; if (!force && (Date.now() - last < 6 * 3600e3 || !(await mayUpdate()))) return 0; await db.kv.set('upkeep', Date.now());
  let n = await refreshStored(force ? 40 : 12); for (const a of await settle()) if (a.status !== 'loading' && Date.now() - a.updated > (force ? 864e5 : 30 * 864e5)) { const r = await load(a, () => undefined, true).catch(() => null); if (r?.status === 'ready') n++; }
  if (n && !force && settings.value.notifyUpdate) await post({ id: 'update', kind: 'update', title: t('msg.update'), body: t('msg.updateBody', { n }), link: 'maps' }); await db.trimTiles(); return n;
}
export const eleText = (m?: number) => height(m).join('\u00a0');
