import { request } from '../lib/net';
import * as db from '../lib/db';

export interface Hour { t: number; temp: number; rainP: number; rain: number; code: number; gust: number }
export interface Forecast { t: number; hours: Hour[]; elevation: number }
export const isStorm = (code: number) => code >= 95;
export function parseForecast(r: any): Forecast {
  const h = r?.hourly; if (!Array.isArray(h?.time)) throw new Error('net.format');
  return { t: Date.now(), elevation: r.elevation, hours: h.time.map((t: number, i: number) => ({ t: t * 1000, temp: h.temperature_2m[i], rainP: h.precipitation_probability?.[i] ?? 0, rain: h.precipitation?.[i] ?? 0, code: h.weather_code?.[i] ?? 0, gust: h.wind_gusts_10m?.[i] ?? 0 })) };
}
/** Hourly forecast for one place, corrected to its real altitude. Cached for an hour. */
export async function forecast(lng: number, lat: number, ele?: number, force = false): Promise<Forecast> {
  const key = `wx:${lng.toFixed(2)},${lat.toFixed(2)},${Math.round((ele ?? 0) / 200)}`, c = await db.kv.get<Forecast>(key); if (c && !force && Date.now() - c.t < 3600e3) return c;
  try {
    const f = parseForecast(await request(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}${ele !== undefined ? `&elevation=${Math.round(ele)}` : ''}&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_gusts_10m&forecast_days=7&timezone=auto&timeformat=unixtime`)); await db.kv.set(key, f); return f;
  } catch (e) { if (c) return c; throw e; }
}
export type Risk = { kind: 'storm' | 'gust' | 'rain'; t: number; value: number };
/** First relevant danger in a time window. Storm beats wind beats rain. */
export function risk(f: Forecast, from: number, to: number): Risk | null {
  const h = f.hours.filter((x) => x.t + 3600e3 > from && x.t <= to), s = h.find((x) => isStorm(x.code)); if (s) return { kind: 'storm', t: s.t, value: s.code };
  const g = h.find((x) => x.gust >= 60); if (g) return { kind: 'gust', t: g.t, value: g.gust }; const r = h.find((x) => x.rainP >= 60 && x.rain >= 0.5); return r ? { kind: 'rain', t: r.t, value: r.rainP } : null;
}
export const at = (f: Forecast, t: number): Hour | undefined => f.hours.find((x) => t >= x.t && t < x.t + 3600e3);
