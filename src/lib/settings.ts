import { effect, signal } from '@preact/signals';
import { startCenter } from './start';

export const CODES = ['de', 'en', 'fr', 'it', 'es', 'pt', 'nl', 'pl', 'cs', 'sk', 'sl', 'hr', 'hu', 'tr', 'da', 'sv', 'nb', 'fi', 'mi'] as const;
export type Lang = (typeof CODES)[number];
export interface Settings {
  lang: 'auto' | Lang; dist: 'km' | 'mi'; high: 'm' | 'ft'; temp: 'c' | 'f'; speed: 'speed' | 'pace'; mass: 'kg' | 'lb'; clock: '24' | '12'; coords: 'dm' | 'dd' | 'utm';
  theme: 'auto' | 'light' | 'dark'; text: 'normal' | 'large'; map: 'topo' | 'grey' | 'night' | 'aerial' | 'official'; mode: 'foot' | 'bike';
  voice: boolean; offAlarm: boolean; offDist: number; autoPause: boolean; saver: boolean; awake: boolean; photosToGallery: boolean;
  notifyStorm: boolean; notifyUpdate: boolean; hidden: string[]; trails: boolean; ideaBy: 'time' | 'dist'; ideaTime: number; ideaDist: number;
  weight: number; fitness: number; alpine: boolean; contacts: { name: string; phone: string }[]; autoUpdate: boolean; wifiOnly: boolean;
  health: boolean; stravaId: string; onboarded: boolean; terms: string; lastBackup: number; center: [number, number, number];
}
const region = typeof navigator !== 'undefined' ? (navigator.language ?? '') : '';
const us = /-(US|LR|MM)$/i.test(region);
export const METRIC = { dist: 'km', high: 'm', temp: 'c', mass: 'kg' } as const;
export const IMPERIAL = { dist: 'mi', high: 'ft', temp: 'f', mass: 'lb' } as const;
export const DEFAULTS: Settings = {
  lang: 'auto', ...(us ? IMPERIAL : METRIC), speed: 'speed', clock: us ? '12' : '24', coords: 'dm', theme: 'auto', text: 'normal', map: 'topo', mode: 'foot',
  voice: true, offAlarm: true, offDist: 40, autoPause: true, saver: false, awake: false, photosToGallery: true, notifyStorm: true, notifyUpdate: true, hidden: [], trails: true, ideaBy: 'time', ideaTime: 4, ideaDist: 4,
  weight: 75, fitness: 1, alpine: false, contacts: [], autoUpdate: true, wifiOnly: true, health: false, stravaId: '', onboarded: false, terms: '', lastBackup: 0, center: startCenter() ?? [13.785, 47.3, 11.5]
};
const KEY = 'pp.settings';
/** Unknown or damaged values from an old backup fall back to the default instead of breaking the app. */
export function clean(raw: unknown): Settings {
  const o = { ...DEFAULTS } as any, r = (raw && typeof raw === 'object' ? raw : {}) as any;
  for (const k of Object.keys(DEFAULTS)) { const d = (DEFAULTS as any)[k], v = r[k]; if (v !== undefined && v !== null && typeof v === typeof d && Array.isArray(v) === Array.isArray(d)) o[k] = v; }
  const pick = (k: keyof Settings, xs: string[]) => { if (!xs.includes(o[k])) o[k] = DEFAULTS[k]; };
  pick('dist', ['km', 'mi']); pick('high', ['m', 'ft']); pick('temp', ['c', 'f']); pick('mass', ['kg', 'lb']); pick('speed', ['speed', 'pace']); pick('clock', ['24', '12']); pick('coords', ['dm', 'dd', 'utm']); pick('theme', ['auto', 'light', 'dark']); pick('map', ['topo', 'grey', 'night', 'aerial', 'official']); pick('lang', ['auto', ...CODES]); pick('mode', ['foot', 'bike']); pick('text', ['normal', 'large']); pick('ideaBy', ['time', 'dist']); for (const k of ['ideaTime', 'ideaDist']) o[k] = Math.min(9, Math.max(0, Math.round(o[k])));
  o.offDist = Math.min(200, Math.max(20, o.offDist)); o.weight = Math.min(300, Math.max(20, o.weight)); o.fitness = Math.min(1.6, Math.max(0.6, o.fitness));
  o.contacts = o.contacts.filter((c: any) => c && typeof c.phone === 'string').map((c: any) => ({ name: String(c.name ?? ''), phone: c.phone }));
  if (o.center.length !== 3 || o.center.some((x: any) => typeof x !== 'number' || !Number.isFinite(x))) o.center = DEFAULTS.center;
  return o;
}
function load(): Settings { try { return clean(JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { return { ...DEFAULTS }; } }
export const settings = signal<Settings>(load());
export const set = (p: Partial<Settings>) => { settings.value = clean({ ...settings.value, ...p }); };
effect(() => { const s = JSON.stringify(settings.value); try { localStorage.setItem(KEY, s); } catch { /* storage full or blocked */ } });
