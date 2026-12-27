import { settings, type Settings } from './settings';
import { locale } from './i18n';

const M = 1609.344, FT = 3.280839895;
type U = Pick<Settings, 'dist' | 'high' | 'temp' | 'speed' | 'mass' | 'clock' | 'coords'>;
const n = (v: number, d = 0) => v.toLocaleString(locale(), { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: Math.abs(v) >= 10000 });
export type Pair = [string, string];
export const join = (p: Pair) => p[1] ? `${p[0]}\u00a0${p[1]}` : p[0];

export function distance(m: number, u: U = settings.value): Pair {
  if (!Number.isFinite(m)) return ['–', ''];
  if (u.dist === 'mi') { const mi = m / M; if (mi < 0.19) return [n(Math.round(m * FT / 10) * 10), 'ft']; return [n(mi, mi < 100 ? 1 : 0), 'mi']; }
  if (m < 995) return [n(m < 100 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10), 'm'];
  return [n(m / 1000, m < 99950 ? 1 : 0), 'km'];
}
export const height = (m: number | undefined, u: U = settings.value): Pair => m === undefined || !Number.isFinite(m) ? ['–', ''] : u.high === 'ft' ? [n(Math.round(m * FT)), 'ft'] : [n(Math.round(m)), 'm'];
export const temperature = (c: number, u: U = settings.value): Pair => [n(Math.round(u.temp === 'f' ? c * 9 / 5 + 32 : c)), u.temp === 'f' ? '°F' : '°C'];
export const mass = (kg: number, u: U = settings.value): Pair => [n(Math.round(u.mass === 'lb' ? kg * 2.20462262 : kg)), u.mass];
export const toKg = (v: number, u: U = settings.value) => u.mass === 'lb' ? v / 2.20462262 : v;
export function speed(ms: number, u: U = settings.value): Pair {
  const per = u.dist === 'mi' ? M : 1000, unit = u.dist === 'mi' ? 'mi' : 'km';
  if (u.speed === 'pace') { if (ms < 0.2) return ['–', `min/${unit}`]; let s = Math.round(per / ms); return [`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, `min/${unit}`]; }
  return [n(ms * 3600 / per, 1), u.dist === 'mi' ? 'mph' : 'km/h'];
}
/** 9:05 from seconds. */
export const hours = (s: number) => { const m = Math.round(Math.max(0, s) / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
export function span(s: number): string { const m = Math.round(Math.max(0, s) / 60); if (m < 60) return `${m}\u00a0min`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h}\u00a0h ${r}\u00a0min` : `${h}\u00a0h`; }
export const time = (t: number | Date, u: U = settings.value) => new Date(t).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit', hour12: u.clock === '12' });
export const day = (t: number | Date, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date(t).toLocaleDateString(locale(), o);
/** Local calendar date, not UTC. */
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function bytes(b: number): string { return b < 1e6 ? `${n(Math.max(b ? 1 : 0, b / 1e3))}\u00a0kB` : b < 1e9 ? `${n(b / 1e6, b < 1e7 ? 1 : 0)}\u00a0MB` : `${n(b / 1e9, 1)}\u00a0GB`; }

export function coordinates(lat: number, lng: number, kind = settings.value.coords): [string, string] {
  const ns = lat < 0 ? 'S' : 'N', ew = lng < 0 ? 'W' : 'E'; // never "O": in Italy, France, Spain and Portugal that means west
  if (kind === 'dd') return [`${Math.abs(lat).toFixed(5)}° ${ns}`, `${Math.abs(lng).toFixed(5)}° ${ew}`];
  if (kind === 'utm') { const u = utm(lat, lng); return [`${u.zone}${u.band} ${u.e}`, `${u.n}`]; }
  const f = (v: number) => { v = Math.abs(v); let d = Math.floor(v), m = Math.round((v - d) * 60000) / 1000; if (m >= 60) { d++; m = 0; } return `${d}° ${m.toFixed(3).padStart(6, '0').replace('.', locale().startsWith('de') ? ',' : '.')}'`; };
  return [`${f(lat)} ${ns}`, `${f(lng)} ${ew}`];
}
/** WGS84 to UTM (Snyder), good to well under a metre. */
export function utm(lat: number, lng: number) {
  let zone = Math.floor((lng + 180) / 6) + 1; if (lat >= 56 && lat < 64 && lng >= 3 && lng < 12) zone = 32; if (lat >= 72 && lng >= 0 && lng < 42) zone = lng < 9 ? 31 : lng < 21 ? 33 : lng < 33 ? 35 : 37;
  const a = 6378137, e2 = 0.00669437999014, k0 = 0.9996, r = Math.PI / 180, p = lat * r, l0 = ((zone - 1) * 6 - 177) * r, ep = e2 / (1 - e2);
  const N = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), T = Math.tan(p) ** 2, C = ep * Math.cos(p) ** 2, A = Math.cos(p) * (lng * r - l0);
  const Mm = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - 35 * e2 ** 3 / 3072 * Math.sin(6 * p));
  const e = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5 / 120) + 500000;
  let n_ = k0 * (Mm + N * Math.tan(p) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6 / 720)); if (lat < 0) n_ += 1e7;
  return { zone, band: 'CDEFGHJKLMNPQRSTUVWXX'[Math.min(20, Math.max(0, Math.floor((lat + 80) / 8)))], e: Math.round(e), n: Math.round(n_) };
}
