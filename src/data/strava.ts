import * as db from '../lib/db';
import { request, NetError } from '../lib/net';
import { set } from '../lib/settings';
import { findRests, tourStats } from '../lib/geo';
import { guessSport, writeGpx } from '../lib/formats';
import { openUrl } from '../lib/device';
import type { Tour, TrackPoint } from '../types';
import { addTour } from './tours';

/** Uses the person's own Strava API access. ID and secret stay in the app's database and are never part of a backup. */
interface Auth { id: string; secret: string; access?: string; refresh?: string; expires?: number; state?: string }
const REDIRECT = 'peakandpedal://localhost/strava', A = 'https://www.strava.com/api/v3';
export async function connect(id: string, secret: string) { const state = db.uid(); await db.kv.set('strava', { id: id.trim(), secret: secret.trim(), state } satisfies Auth); await openUrl(`https://www.strava.com/oauth/mobile/authorize?client_id=${encodeURIComponent(id.trim())}&redirect_uri=${encodeURIComponent(REDIRECT)}&response_type=code&approval_prompt=auto&scope=read,activity:read_all,activity:write&state=${state}`); }
export async function callback(url: string): Promise<boolean> {
  if (!url.startsWith(REDIRECT)) return false; const q = new URL(url.replace('peakandpedal://', 'https://')).searchParams, a = await db.kv.get<Auth>('strava'), code = q.get('code'); if (!a || !code || q.get('state') !== a.state) throw new Error('strava.auth');
  await token(a, { code, grant_type: 'authorization_code' }); set({ stravaId: a.id }); return true;
}
async function token(a: Auth, p: Record<string, string>): Promise<Auth> { try { const r = await request('https://www.strava.com/oauth/token', { method: 'POST', body: new URLSearchParams({ client_id: a.id, client_secret: a.secret, ...p }).toString(), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, tries: 1 }); const n: Auth = { id: a.id, secret: a.secret, access: r.access_token, refresh: r.refresh_token, expires: r.expires_at * 1000 }; await db.kv.set('strava', n); return n; } catch (e) { if (e instanceof NetError && e.code === 'server') throw new Error('strava.auth'); throw e; } }
async function headers() { let a = await db.kv.get<Auth>('strava'); if (!a?.refresh) throw new Error('strava.none'); if (!a.expires || a.expires < Date.now() + 60e3) a = await token(a, { refresh_token: a.refresh, grant_type: 'refresh_token' }); return { Authorization: `Bearer ${a.access}` }; }
export async function disconnect() { await db.kv.del('strava'); set({ stravaId: '' }); }
export function fromStreams(a: any, s: any): Tour {
  const start = Date.parse(a.start_date), ll = s.latlng?.data ?? [], points: TrackPoint[] = ll.map((c: number[], i: number) => ({ lat: c[0], lng: c[1], ...(s.altitude ? { ele: s.altitude.data[i] } : {}), ...(s.time ? { t: start + s.time.data[i] * 1000 } : {}), ...(s.heartrate ? { h: s.heartrate.data[i] } : {}) })), sport = guessSport(a.sport_type ?? a.type) ?? 'hike', own = points.length > 1 ? tourStats(points, { sport }) : null;
  return { id: `s-${a.id}`, name: a.name, sport, points, start, end: start + a.elapsed_time * 1000, rests: points.length ? findRests(points) : [], photoIds: [], source: 'strava', sourceName: 'Strava', stats: { distance: a.distance, ascent: a.total_elevation_gain ?? own?.ascent ?? 0, descent: own?.descent ?? 0, moving: a.moving_time, elapsed: a.elapsed_time, paused: a.elapsed_time - a.moving_time, max: a.elev_high ?? own?.max, min: a.elev_low ?? own?.min, avgSpeed: a.average_speed ?? 0, maxSpeed: a.max_speed ?? 0, ...(a.average_heartrate ? { hrAvg: Math.round(a.average_heartrate), hrMax: Math.round(a.max_heartrate) } : {}) } };
}
export async function importRecent(n = 20): Promise<{ added: number; duplicates: number }> {
  const h = await headers(), list = await request<any[]>(`${A}/athlete/activities?per_page=${n}`, { headers: h }), have = new Set((await db.all('tours')).map((t) => t.id)); let added = 0, duplicates = 0;
  for (const a of list) { if (have.has(`s-${a.id}`)) { duplicates++; continue; } if (!guessSport(a.sport_type ?? a.type)) continue; const s = await request(`${A}/activities/${a.id}/streams?keys=latlng,altitude,time,heartrate&key_by_type=true`, { headers: h }).catch(() => ({})); (await addTour(fromStreams(a, s))) === 'added' ? added++ : duplicates++; } return { added, duplicates };
}
export async function upload(t: Tour): Promise<void> {
  const h = await headers(), b = `----pp${Date.now()}`, gpx = writeGpx({ ...t, heart: true }), part = (n: string, v: string, x = '') => `--${b}\r\nContent-Disposition: form-data; name="${n}"${x}\r\n\r\n${v}\r\n`;
  await request(`${A}/uploads`, { method: 'POST', headers: { ...h, 'Content-Type': `multipart/form-data; boundary=${b}` }, body: `${part('data_type', 'gpx')}${part('name', t.name)}${part('external_id', t.id)}${part('file', gpx, '; filename="tour.gpx"\r\nContent-Type: application/gpx+xml')}--${b}--\r\n`, tries: 1, timeout: 60000 });
}
