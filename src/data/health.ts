import { Capacitor } from '@capacitor/core';
import * as db from '../lib/db';
import { set } from '../lib/settings';
import { t } from '../lib/i18n';
import { tourStats } from '../lib/geo';
import type { Sport, Tour, TrackPoint } from '../types';
import { addTour } from './tours';

/** Apple Health and Health Connect. Read only: the app asks for heart rate, workouts and their distance, nothing else. */
const api = async () => (await import('@capgo/capacitor-health')).Health;
export const healthName = () => Capacitor.getPlatform() === 'ios' ? t('dev.health') : t('dev.connect');
export async function available(): Promise<boolean> { if (!Capacitor.isNativePlatform()) return false; try { return (await (await api()).isAvailable()).available; } catch { return false; } }
export async function connect(): Promise<void> { const r = await (await api()).requestAuthorization({ read: ['heartRate', 'workouts', 'distance'], write: [] }); if (Capacitor.getPlatform() === 'android' && !r.readAuthorized.length) throw new Error('health.denied'); set({ health: true }); }
export function applyHeart(points: TrackPoint[], xs: { t: number; v: number }[]): TrackPoint[] { const s = xs.filter((x) => x.v > 25 && x.v < 240).sort((a, b) => a.t - b.t); let j = 0; return points.map((p) => { if (!p.t || !s.length) return p; while (j < s.length - 1 && Math.abs(s[j + 1].t - p.t) <= Math.abs(s[j].t - p.t)) j++; return Math.abs(s[j].t - p.t) <= 90e3 ? { ...p, h: Math.round(s[j].v) } : p; }); }
/** Adds the heart rate a watch recorded during the tour. */
export async function heartFor(tour: Tour, weight: number): Promise<Tour | null> {
  const H = await api(), xs: { t: number; v: number }[] = []; let from = tour.start - 60e3; const to = tour.end + 60e3;
  for (let i = 0; i < 40; i++) { const r = await H.readSamples({ dataType: 'heartRate', startDate: new Date(from).toISOString(), endDate: new Date(to).toISOString(), limit: 5000, ascending: true } as any); for (const s of r.samples) xs.push({ t: Date.parse(s.startDate), v: s.value }); if (r.samples.length < 5000) break; const last = Math.max(...r.samples.map((s) => Date.parse(s.startDate))); if (last <= from) break; from = last + 1; }
  if (!xs.length) return null; const points = applyHeart(tour.points, xs), st = tourStats(points, { weight, sport: tour.sport }), v = xs.map((x) => x.v).filter((x) => x > 25 && x < 240), n: Tour = { ...tour, points, stats: { ...tour.stats, hrAvg: st.hrAvg ?? Math.round(v.reduce((a, b) => a + b, 0) / v.length), hrMax: st.hrMax ?? Math.round(v.reduce((a, b) => Math.max(a, b), 0)) } }; await db.put('tours', n); return n;
}
export function sportOf(w: string): Sport | null { const s = w.toLowerCase(); if (/hik/.test(s)) return 'hike'; if (/run/.test(s)) return 'run'; if (/mountain.*bik/.test(s)) return 'mtb'; if (/cycl|bik/.test(s) && !/stationary|indoor/.test(s)) return 'road'; if (/ski|snowshoe/.test(s)) return 'ski'; return null; }
export async function importWorkouts(days = 30): Promise<{ added: number; duplicates: number }> {
  const H = await api(); let anchor: string | undefined, added = 0, duplicates = 0;
  do { const r = await H.queryWorkouts({ startDate: new Date(Date.now() - days * 864e5).toISOString(), endDate: new Date().toISOString(), limit: 50, anchor } as any); anchor = r.anchor;
    for (const w of r.workouts) { const sport = sportOf(w.workoutType); if (!sport || (w.totalDistance ?? 0) < 500) continue; const start = Date.parse(w.startDate), end = Date.parse(w.endDate), distance = w.totalDistance!, tour: Tour = { id: `h-${w.platformId ?? start}`, name: t(`tour.name.${sport}`), sport, points: [], start, end, rests: [], photoIds: [], source: 'health', sourceName: w.sourceName, stats: { distance, ascent: 0, descent: 0, moving: w.duration, elapsed: (end - start) / 1000, paused: Math.max(0, (end - start) / 1000 - w.duration), avgSpeed: w.duration ? distance / w.duration : 0, maxSpeed: 0, ...(w.totalEnergyBurned ? { kcal: Math.round(w.totalEnergyBurned) } : {}) } }; (await addTour(tour)) === 'added' ? added++ : duplicates++; }
  } while (anchor); return { added, duplicates };
}
