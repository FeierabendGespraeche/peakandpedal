import type { Sport } from '../types';

/** Upper edges of the slope zones in percent. What is steep on foot is far beyond steep on a bike. */
export const LIMITS = { foot: [3, 10, 20, 30], bike: [2, 5, 8, 12] } as const;
export const limitsFor = (s: Sport): readonly number[] => ['mtb', 'gravel', 'road'].includes(s) ? LIMITS.bike : LIMITS.foot;
/** 0 is flat, 1 to 4 climbs, -1 to -4 descends. */
export function zone(percent: number, limits: readonly number[]): number { const a = Math.abs(percent), n = a < limits[0] ? 0 : a < limits[1] ? 1 : a < limits[2] ? 2 : a < limits[3] ? 3 : 4; return percent < 0 ? -n || 0 : n; }
export const zoneClass = (z: number) => z > 0 ? `u${z}` : z < 0 ? `d${-z}` : 's0';
/** Neighbouring columns of one zone as runs [from, to, zone]. Single stray columns join their neighbour. */
export function runs(z: number[]): [number, number, number][] {
  const v = z.slice(); for (let i = 1; i < v.length - 1; i++) if (v[i - 1] === v[i + 1]) v[i] = v[i - 1]; const out: [number, number, number][] = [];
  v.forEach((x, i) => { const l = out[out.length - 1]; if (l && l[2] === x) l[1] = i + 1; else out.push([i, i + 1, x]); }); return out;
}
